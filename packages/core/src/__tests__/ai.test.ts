import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aiExplanationSchema,
  buildAiPayload,
  DEEPSEEK_ENDPOINT,
  DEMO_FIXTURE,
  explainReportWithDeepSeek,
  performDemoScan,
  type Report
} from "../index";

const NOW = "2026-12-30T09:00:00.000Z";

async function makeReport(): Promise<Report> {
  return performDemoScan({ now: () => new Date(NOW) });
}

function makeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): {
  fetchImpl: typeof fetch;
  calls: Array<{ url: string; init?: RequestInit }>;
} {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function completion(content: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({ choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }] }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("buildAiPayload", () => {
  it("whitelists only structured, already-masked fields", async () => {
    const report = await makeReport();
    const payload = buildAiPayload(report);
    expect(Object.keys(payload).sort()).toEqual(
      ["actions", "dataQuality", "findings", "score", "subject", "summary"].sort()
    );
    expect(Object.keys(payload.findings[0]).sort()).toEqual(
      ["category", "id", "scoreImpact", "severity", "summary", "title"].sort()
    );
    expect(Object.keys(payload.actions[0]).sort()).toEqual(["id", "timeframe", "title"].sort());
    expect(payload.dataQuality).toEqual({ status: "complete" });
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain(DEMO_FIXTURE.email);
    expect(serialized).not.toContain(DEMO_FIXTURE.password);
    expect(serialized).not.toContain("xiaoyu-dev");
    expect(serialized).not.toContain("BookNest.example");
    expect(serialized).not.toContain("evidence");
    expect(serialized).not.toContain("sources");
  });
});

describe("explainReportWithDeepSeek", () => {
  it("returns missing_key without making a request when no key is configured", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    const report = await makeReport();
    const { fetchImpl, calls } = makeFetch(() => completion({}));
    const result = await explainReportWithDeepSeek(report, { fetchImpl });
    expect(result).toMatchObject({ ok: false, code: "missing_key" });
    expect(calls).toHaveLength(0);
  });

  it("sends a minimal redacted payload and validates the JSON response", async () => {
    const report = await makeReport();
    const modelOutput = {
      summary: "你的邮箱出现在多个公开泄露来源中，且检测密码已泄露，建议今天完成关键账号加固。",
      riskHighlights: ["检测密码已在泄露库出现 23,000 次", "公开资料可能被用于定向钓鱼"],
      actionPlan: ["今天更换邮箱与支付账号密码", "7 天内清理公开资料"]
    };
    const { fetchImpl, calls } = makeFetch(() => completion(modelOutput));
    const result = await explainReportWithDeepSeek(report, {
      apiKey: "test-deepseek-key",
      fetchImpl,
      now: () => new Date(NOW)
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected ok");
    expect(result.explanation).toEqual({
      status: "ok",
      provider: "deepseek",
      model: "deepseek-chat",
      ...modelOutput,
      generatedAt: NOW
    });
    expect(aiExplanationSchema.parse(result.explanation)).toEqual(result.explanation);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(DEEPSEEK_ENDPOINT);
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-deepseek-key");
    expect(headers.get("Content-Type")).toBe("application/json");
    const body = calls[0].init?.body;
    expect(typeof body).toBe("string");
    const bodyText = body as string;
    expect(bodyText).not.toContain("test-deepseek-key");
    expect(bodyText).not.toContain(DEMO_FIXTURE.email);
    expect(bodyText).not.toContain(DEMO_FIXTURE.password);
    expect(bodyText).not.toContain("xiaoyu-dev");
    expect(bodyText).not.toContain("BookNest.example");
    expect(bodyText).not.toContain("evidence");
    const parsed = JSON.parse(bodyText) as {
      model: string;
      messages: Array<{ role: string; content: string }>;
      max_tokens: number;
      stream: boolean;
      response_format: { type: string };
      temperature: number;
    };
    expect(parsed.model).toBe("deepseek-chat");
    expect(parsed.max_tokens).toBe(700);
    expect(parsed.stream).toBe(false);
    expect(parsed.temperature).toBe(0.2);
    expect(parsed.response_format).toEqual({ type: "json_object" });
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.messages[1].content).toContain("xi***@example.com");
    expect(parsed.messages[1].content).toContain("以下是本次体检的脱敏摘要");
  });

  it("accepts JSON wrapped in a markdown code fence", async () => {
    const report = await makeReport();
    const output = {
      summary: "摘要",
      riskHighlights: ["要点一", "要点二"],
      actionPlan: ["动作一", "动作二", "动作三"]
    };
    const { fetchImpl } = makeFetch(() => completion("```json\n" + JSON.stringify(output) + "\n```"));
    const result = await explainReportWithDeepSeek(report, { apiKey: "k", fetchImpl, now: () => new Date(NOW) });
    expect(result.ok).toBe(true);
  });

  it("rejects malformed model output", async () => {
    const report = await makeReport();
    const { fetchImpl } = makeFetch(() => completion({ summary: "only summary" }));
    const result = await explainReportWithDeepSeek(report, { apiKey: "k", fetchImpl });
    expect(result).toMatchObject({ ok: false, code: "invalid_response" });
  });

  it("maps upstream HTTP status codes to actionable errors", async () => {
    const report = await makeReport();
    const cases: Array<[number, string]> = [
      [401, "invalid_key"],
      [402, "upstream_error"],
      [429, "rate_limited"],
      [500, "upstream_error"]
    ];
    for (const [status, code] of cases) {
      const { fetchImpl } = makeFetch(() => new Response(JSON.stringify({ error: { message: "nope" } }), { status }));
      const result = await explainReportWithDeepSeek(report, { apiKey: "k", fetchImpl });
      expect(result).toMatchObject({ ok: false, code });
    }
  });

  it("turns network failures and timeouts into network_error", async () => {
    const report = await makeReport();
    const failing = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const failed = await explainReportWithDeepSeek(report, { apiKey: "k", fetchImpl: failing });
    expect(failed).toMatchObject({ ok: false, code: "network_error" });

    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("The operation was aborted", "AbortError"))
        );
      });
    }) as unknown as typeof fetch;
    const timedOut = await explainReportWithDeepSeek(report, {
      apiKey: "k",
      fetchImpl: hanging,
      timeoutMs: 10
    });
    expect(timedOut).toMatchObject({ ok: false, code: "network_error" });
    if (!timedOut.ok) expect(timedOut.error).toContain("超时");
  });
});
