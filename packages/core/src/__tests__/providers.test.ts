import { describe, expect, it } from "vitest";
import {
  checkGravatar,
  checkGitHub,
  checkHibp,
  checkLeakCheck,
  checkPwnedPassword,
  checkXposedOrNot,
  md5Hex
} from "../index";

interface FetchCall {
  url: string;
  init?: RequestInit;
}

function makeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): {
  fetchImpl: typeof fetch;
  calls: FetchCall[];
} {
  const calls: FetchCall[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

describe("checkPwnedPassword", () => {
  it("queries only the SHA-1 prefix and matches the suffix", async () => {
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    const { fetchImpl, calls } = makeFetch(() =>
      new Response(
        "1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\n0000000000000000000000000000000000:3\r\n",
        { status: 200 }
      )
    );
    const result = await checkPwnedPassword("password", { fetchImpl });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.pwnedpasswords.com/range/5BAA6");
    expect(calls[0].url).not.toContain("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
    expect(new Headers(calls[0].init?.headers).get("Add-Padding")).toBe("true");
    expect(result.status).toBe("ok");
    expect(result.data).toEqual({ found: true, count: 3861493 });
    expect(result.message).toContain("3,861,493");
  });

  it("returns empty when the suffix is absent and skips empty passwords", async () => {
    const { fetchImpl } = makeFetch(() => new Response("00DEADBEEF:2\r\n", { status: 200 }));
    const missing = await checkPwnedPassword("password", { fetchImpl });
    expect(missing.status).toBe("empty");
    expect(missing.data).toEqual({ found: false, count: 0 });

    const skipped = await checkPwnedPassword("", { fetchImpl });
    expect(skipped.status).toBe("skipped");
  });

  it("degrades gracefully on timeout without leaking the password", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("The operation was aborted", "AbortError"))
        );
      });
    }) as unknown as typeof fetch;
    const result = await checkPwnedPassword("super-secret-password", {
      fetchImpl: hanging,
      timeoutMs: 10
    });
    expect(result.status).toBe("unavailable");
    expect(result.message).toContain("超时");
    expect(result.message).not.toContain("super-secret-password");
    expect(result.message).not.toContain("2F2");
  });
});

describe("checkLeakCheck", () => {
  it("normalizes found records, fields, sources and attribution", async () => {
    const { fetchImpl, calls } = makeFetch(() =>
      jsonResponse({
        success: true,
        found: 12,
        fields: ["email", "password", "phone"],
        sources: [
          { name: "ExampleBreach", date: "2025-01" },
          { name: "OtherLeak" }
        ]
      })
    );
    const result = await checkLeakCheck("Alice@Example.com", { fetchImpl });
    expect(calls[0].url).toBe("https://leakcheck.io/api/public?check=alice%40example.com");
    expect(result.status).toBe("ok");
    expect(result.data).toEqual({
      found: 12,
      fields: ["email", "password", "phone"],
      sources: [
        { name: "ExampleBreach", date: "2025-01" },
        { name: "OtherLeak" }
      ],
      totalSources: 2,
      sourcesTruncated: false
    });
    expect(result.attribution).toEqual({
      label: "Powered by LeakCheck",
      url: "https://leakcheck.io/"
    });
  });

  it("caps stored source names while keeping the total count", async () => {
    const sources = Array.from({ length: 502 }, (_value, index) => ({ name: `Breach-${index}` }));
    const { fetchImpl } = makeFetch(() => jsonResponse({ success: true, found: 999, fields: [], sources }));
    const result = await checkLeakCheck("alice@example.com", { fetchImpl });
    expect(result.status).toBe("ok");
    expect(result.data?.sources).toHaveLength(500);
    expect(result.data?.totalSources).toBe(502);
    expect(result.data?.sourcesTruncated).toBe(true);
  });

  it("handles not-found, rate-limit and blocked responses", async () => {
    const notFound = await checkLeakCheck("a@example.com", {
      fetchImpl: makeFetch(() => jsonResponse({ success: false, error: "Not found" }, 200)).fetchImpl
    });
    expect(notFound.status).toBe("empty");

    const limited = await checkLeakCheck("a@example.com", {
      fetchImpl: makeFetch(() => jsonResponse({ success: false, error: "rate limit" }, 429)).fetchImpl
    });
    expect(limited.status).toBe("error");

    const blocked = await checkLeakCheck("a@example.com", {
      fetchImpl: makeFetch(() => new Response("Just a moment...", { status: 403 })).fetchImpl
    });
    expect(blocked.status).toBe("unavailable");
  });
});

describe("checkXposedOrNot", () => {
  it("returns breach names and attribution", async () => {
    const { fetchImpl, calls } = makeFetch(() => jsonResponse({ breaches: ["BreachA", "BreachB"] }));
    const result = await checkXposedOrNot("a@example.com", { fetchImpl });
    expect(calls[0].url).toBe("https://api.xposedornot.com/v1/check-email/a%40example.com");
    expect(result.status).toBe("ok");
    expect(result.data?.breaches).toEqual(["BreachA", "BreachB"]);
    expect(result.attribution?.label).toContain("XposedOrNot");
  });

  it("reports Cloudflare blocks as unavailable and 404 as empty", async () => {
    const blocked = await checkXposedOrNot("a@example.com", {
      fetchImpl: makeFetch(() => new Response("<html>Just a moment...</html>", { status: 403 })).fetchImpl
    });
    expect(blocked.status).toBe("unavailable");
    expect(blocked.message).toContain("Cloudflare");

    const notFound = await checkXposedOrNot("a@example.com", {
      fetchImpl: makeFetch(() => new Response("", { status: 404 })).fetchImpl
    });
    expect(notFound.status).toBe("empty");
    expect(notFound.data?.breaches).toEqual([]);
  });
});

describe("checkHibp", () => {
  it("skips without a key and sends the key only when present", async () => {
    const skipped = await checkHibp("a@example.com", undefined);
    expect(skipped.status).toBe("skipped");

    const { fetchImpl, calls } = makeFetch(() =>
      jsonResponse([
        {
          Name: "LinkedIn",
          Title: "LinkedIn",
          Domain: "linkedin.com",
          BreachDate: "2012-05-05",
          PwnCount: 164611595,
          DataClasses: ["Email addresses", "Passwords"],
          IsVerified: true
        }
      ])
    );
    const result = await checkHibp("a@example.com", "test-hibp-key", { fetchImpl });
    expect(calls[0].url).toBe("https://haveibeenpwned.com/api/v3/breachedaccount/a%40example.com?truncateResponse=false");
    expect(new Headers(calls[0].init?.headers).get("hibp-api-key")).toBe("test-hibp-key");
    expect(result.status).toBe("ok");
    expect(result.data?.breaches).toHaveLength(1);
    expect(result.data?.breaches[0].name).toBe("LinkedIn");
    expect(result.message).not.toContain("test-hibp-key");
  });

  it("maps 404, 401 and 429 to the right statuses", async () => {
    const empty = await checkHibp("a@example.com", "key", {
      fetchImpl: makeFetch(() => new Response("", { status: 404 })).fetchImpl
    });
    expect(empty.status).toBe("empty");

    const unauthorized = await checkHibp("a@example.com", "bad-key", {
      fetchImpl: makeFetch(() => jsonResponse({ message: "bad key" }, 401)).fetchImpl
    });
    expect(unauthorized.status).toBe("error");
    expect(unauthorized.message).toContain("HIBP API Key");

    const limited = await checkHibp("a@example.com", "key", {
      fetchImpl: makeFetch(() => jsonResponse({ message: "rate limited" }, 429)).fetchImpl
    });
    expect(limited.status).toBe("error");
  });
});

describe("checkGravatar", () => {
  it("queries the hash endpoint with d=404 and never returns profile content", async () => {
    const okFetch = makeFetch(() => new Response("binary-image", { status: 200 }));
    const found = await checkGravatar("Test@Example.com", { fetchImpl: okFetch.fetchImpl });
    expect(okFetch.calls[0].url).toBe(
      `https://secure.gravatar.com/avatar/${md5Hex("test@example.com")}?d=404&s=1`
    );
    expect(found.status).toBe("ok");
    expect(found.data).toEqual({ hasProfile: true });
    expect(found.attribution?.label).toBe("Gravatar");

    const notFound = await checkGravatar("test@example.com", {
      fetchImpl: makeFetch(() => new Response("", { status: 404 })).fetchImpl
    });
    expect(notFound.status).toBe("empty");
    expect(notFound.data).toEqual({ hasProfile: false });
  });
});

describe("checkGitHub", () => {
  const record = {
    login: "OctoCat",
    name: "The Octocat",
    company: "@github",
    location: "San Francisco",
    blog: "https://octocat.example",
    bio: "Secret bio value",
    twitter_username: "octocat_tw",
    email: "octocat@example.com"
  };

  it("records only masked login and visible field categories", async () => {
    const { fetchImpl, calls } = makeFetch((url) => {
      if (url.endsWith("/OctoCat")) return jsonResponse(record);
      return jsonResponse({ login: "bob" });
    });
    const result = await checkGitHub(["OctoCat", "bob"], { fetchImpl });
    expect(calls.length).toBe(2);
    expect(result.status).toBe("ok");
    expect(result.data?.profiles).toHaveLength(2);
    expect(result.data?.profiles[0]).toEqual({
      usernameMasked: "Oc***t",
      visibleFields: [
        "真实姓名",
        "公司/组织",
        "所在地",
        "个人网站/博客",
        "个人简介",
        "X（Twitter）账号",
        "公开邮箱"
      ]
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("The Octocat");
    expect(serialized).not.toContain("Secret bio value");
    expect(serialized).not.toContain("octocat@example.com");
    expect(serialized).not.toContain("octocat.example");
  });

  it("distinguishes empty, unavailable and partial outcomes", async () => {
    const empty = await checkGitHub(["nobody"], {
      fetchImpl: makeFetch(() => new Response("", { status: 404 })).fetchImpl
    });
    expect(empty.status).toBe("empty");

    const unavailable = await checkGitHub(["a", "b"], {
      fetchImpl: makeFetch(() => jsonResponse({ message: "rate limit" }, 403)).fetchImpl
    });
    expect(unavailable.status).toBe("unavailable");
    expect(unavailable.data).toBeUndefined();

    const partial = await checkGitHub(["OctoCat", "bob"], {
      fetchImpl: makeFetch((url) => {
        if (url.endsWith("/OctoCat")) return jsonResponse(record);
        return jsonResponse({ message: "rate limit" }, 403);
      }).fetchImpl
    });
    expect(partial.status).toBe("partial");
    expect(partial.data).toMatchObject({ checked: 2, failed: 1 });
    expect(partial.data?.profiles).toHaveLength(1);
  });
});
