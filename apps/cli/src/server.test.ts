import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  analyzeMessage,
  DEMO_REPORT_ID,
  MESSAGE_SAMPLES,
  performDemoScan,
  type AIExplanation,
  type AiErrorCode,
  type ExplainOptions,
  type MessageAiExplainOptions,
  type MessageAiExplanation,
  type MessageReport,
  type Report,
  type ScanProviderSet
} from "@exposure-radar/core";
import {
  MAX_BODY_BYTES,
  startServer,
  type ExplainMessageFn,
  type ExplainReportFn,
  type RunningServer,
  type ServerOptions
} from "./server";

interface TestResponse {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
  json: any;
}

interface SendOptions {
  headers?: Record<string, string>;
  body?: string;
}

const INDEX_HTML =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>exposure-radar test</title></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>';
const ASSET_SOURCE = 'console.log("ok");\n';

let primary!: RunningServer;
let tempRoot = "";
let webDist = "";
let emptyWebDist = "";
let demoReport: Report;
const hibpKeys: Array<string | undefined> = [];
const explainCalls: Array<{ report: Report; options?: ExplainOptions }> = [];
const messageExplainCalls: Array<{ report: MessageReport; options?: MessageAiExplainOptions }> = [];

const fakeProviders: Partial<ScanProviderSet> = {
  leakCheck: async () => ({
    status: "ok",
    message: "fake leakcheck",
    data: {
      found: 2,
      fields: ["email", "password"],
      sources: [{ name: "Example Breach" }],
      totalSources: 1,
      sourcesTruncated: false
    },
    attribution: { label: "Powered by LeakCheck", url: "https://leakcheck.io/" }
  }),
  xposedOrNot: async () => ({ status: "empty", message: "fake xposedornot: none" }),
  hibp: async (_email, apiKey) => {
    hibpKeys.push(apiKey);
    return { status: "empty", message: "fake hibp: none" };
  },
  pwnedPasswords: async (password) =>
    password
      ? {
          status: "ok",
          message: "fake pwned passwords: found",
          data: { found: true, count: 42 },
          attribution: { label: "Pwned Passwords (Have I Been Pwned)", url: "https://haveibeenpwned.com/" }
        }
      : { status: "empty", message: "fake pwned passwords: none" },
  gravatar: async () => ({ status: "empty", message: "fake gravatar: none" }),
  github: async () => ({ status: "empty", message: "fake github: none" })
};

const fakeExplain: ExplainReportFn = async (report, options) => {
  explainCalls.push({ report, options });
  const explanation: AIExplanation = {
    status: "ok",
    provider: "deepseek",
    model: "deepseek-chat",
    summary: "本地规则已完成判断；以下是基于脱敏摘要的补充解读。",
    riskHighlights: ["优先处理密码暴露。"],
    actionPlan: ["今天先更换密码并开启两步验证。"],
    generatedAt: "2026-12-30T00:00:00.000Z"
  };
  return { ok: true, explanation };
};

const fakeMessageExplain: ExplainMessageFn = async (report, options) => {
  messageExplainCalls.push({ report, options });
  const explanation: MessageAiExplanation = {
    status: "ok",
    provider: "deepseek",
    model: "deepseek-chat",
    summary: "本地规则已给出可疑判断；以下是基于脱敏摘要的补充说明。",
    riskHighlights: ["不要向对方转账或提供验证码。"],
    actionPlan: ["先停止操作，再通过自行找到的官方渠道核实。"],
    generatedAt: "2026-12-31T00:00:00.000Z"
  };
  return { ok: true, explanation };
};

function jsonHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { "Content-Type": "application/json", ...extra };
}

function send(
  port: number,
  method: string,
  requestPath: string,
  options: SendOptions = {}
): Promise<TestResponse> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string | number> = { ...options.headers };
    if (options.body !== undefined) {
      headers["Content-Length"] = Buffer.byteLength(options.body);
    }
    const req = httpRequest(
      { host: "127.0.0.1", port, method, path: requestPath, headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          let json: any = null;
          if (String(res.headers["content-type"] ?? "").includes("application/json")) {
            try {
              json = JSON.parse(body);
            } catch {
              json = null;
            }
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body, json });
        });
      }
    );
    req.on("error", reject);
    req.end(options.body);
  });
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(tmpdir(), "exposure-radar-server-test-"));
  webDist = path.join(tempRoot, "web-dist");
  emptyWebDist = path.join(tempRoot, "empty-web-dist");
  await mkdir(path.join(webDist, "assets"), { recursive: true });
  await mkdir(emptyWebDist, { recursive: true });
  await writeFile(path.join(webDist, "index.html"), INDEX_HTML, "utf8");
  await writeFile(path.join(webDist, "assets", "app.js"), ASSET_SOURCE, "utf8");
  demoReport = await performDemoScan();

  const options: ServerOptions = {
    port: 0,
    env: {
      HIBP_API_KEY: "env-hibp-key",
      DEEPSEEK_API_KEY: "env-deepseek-secret",
      DEEPSEEK_MODEL: "deepseek-chat"
    },
    webDistDir: webDist,
    providers: fakeProviders,
    explainReport: fakeExplain,
    explainMessage: fakeMessageExplain
  };
  primary = await startServer(options);
});

afterAll(async () => {
  await primary.close();
  await rm(tempRoot, { recursive: true, force: true });
});

describe("local API server", () => {
  it("reports health and only booleans for configured integrations", async () => {
    const health = await send(primary.port, "GET", "/api/health");
    expect(health.status).toBe(200);
    expect(health.headers["content-type"]).toContain("application/json");
    expect(health.headers["cache-control"]).toBe("no-store");
    expect(health.json).toEqual({ ok: true, version: "0.2.0" });

    const config = await send(primary.port, "GET", "/api/config");
    expect(config.status).toBe(200);
    expect(config.json).toEqual({ hibpConfigured: true, deepseekConfigured: true });
    expect(config.body).not.toContain("env-hibp-key");
    expect(config.body).not.toContain("env-deepseek-secret");
  });

  it("serves the offline demo report", async () => {
    const res = await send(primary.port, "POST", "/api/demo");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.json.id).toBe(DEMO_REPORT_ID);
    expect(res.json.demo).toBe(true);
    expect(res.json.score.value).toBe(92);
    expect(res.json.subject.emailMasked).toBe("xi***@example.com");
  });

  it("runs a scan, masks the subject and never echoes secrets", async () => {
    hibpKeys.length = 0;
    const res = await send(primary.port, "POST", "/api/scan", {
      headers: jsonHeaders(),
      body: JSON.stringify({
        email: "Alice@Example.com",
        usernames: ["Alice-User"],
        password: "secret-password",
        options: { hibpApiKey: "request-hibp-key", checkGithub: false }
      })
    });
    expect(res.status).toBe(200);
    expect(res.json.demo).toBe(false);
    expect(res.json.subject.emailMasked).toBe("al***@example.com");
    expect(res.body).not.toContain("Alice@Example.com");
    expect(res.body).not.toContain("Alice-User");
    expect(res.body).not.toContain("alice-user");
    expect(res.body).not.toContain("secret-password");
    expect(res.body).not.toContain("request-hibp-key");
    expect(res.body).not.toContain("env-hibp-key");
    expect(res.json.findings.some((finding: { id: string }) => finding.id === "breach-exposure")).toBe(true);
    expect(res.json.findings.some((finding: { id: string }) => finding.id === "password-pwned")).toBe(true);
    expect(hibpKeys).toEqual(["request-hibp-key"]);
    const githubSource = res.json.sources.find((source: { id: string }) => source.id === "github");
    expect(githubSource.status).toBe("skipped");
  });

  it("falls back to the environment HIBP key and honours provider switches", async () => {
    hibpKeys.length = 0;
    const res = await send(primary.port, "POST", "/api/scan", {
      headers: jsonHeaders(),
      body: JSON.stringify({ email: "bob@example.com", options: { checkGravatar: false } })
    });
    expect(res.status).toBe(200);
    expect(hibpKeys).toEqual(["env-hibp-key"]);
    expect(res.json.subject.emailMasked).toBe("bo***@example.com");
    const gravatarSource = res.json.sources.find((source: { id: string }) => source.id === "gravatar");
    expect(gravatarSource.status).toBe("skipped");
  });

  it("rejects malformed or oversized scan requests", async () => {
    const invalidRequests: Array<{ name: string; options: SendOptions; error: RegExp }> = [
      {
        name: "empty body",
        options: { headers: jsonHeaders() },
        error: /请求体不能为空/
      },
      {
        name: "malformed JSON",
        options: { headers: jsonHeaders(), body: "{not json" },
        error: /不是有效的 JSON/
      },
      {
        name: "unknown field",
        options: { headers: jsonHeaders(), body: JSON.stringify({ email: "alice@example.com", evil: true }) },
        error: /请求参数不符合接口要求/
      },
      {
        name: "unknown nested option",
        options: {
          headers: jsonHeaders(),
          body: JSON.stringify({ email: "alice@example.com", options: { foo: 1 } })
        },
        error: /请求参数不符合接口要求/
      },
      {
        name: "invalid email",
        options: { headers: jsonHeaders(), body: JSON.stringify({ email: "not-an-email" }) },
        error: /邮箱格式不正确/
      }
    ];

    for (const invalid of invalidRequests) {
      const res = await send(primary.port, "POST", "/api/scan", invalid.options);
      expect(res.status, invalid.name).toBe(400);
      expect(res.json.ok, invalid.name).toBe(false);
      expect(res.json.error, invalid.name).toMatch(invalid.error);
    }

    const oversized = await send(primary.port, "POST", "/api/scan", {
      headers: jsonHeaders(),
      body: JSON.stringify({ email: "alice@example.com", padding: "x".repeat(MAX_BODY_BYTES) })
    });
    expect(oversized.status).toBe(413);
    expect(oversized.json.ok).toBe(false);
    expect(oversized.json.error).toMatch(/请求体过大/);

    const health = await send(primary.port, "GET", "/api/health");
    expect(health.status).toBe(200);
  });

  it("rejects AI requests with invalid reports before calling the provider", async () => {
    explainCalls.length = 0;
    const badReport = await send(primary.port, "POST", "/api/ai/explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: { ...demoReport, extra: true } })
    });
    expect(badReport.status).toBe(400);
    expect(badReport.json.ok).toBe(false);

    const badEnvelope = await send(primary.port, "POST", "/api/ai/explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: demoReport, extra: true })
    });
    expect(badEnvelope.status).toBe(400);
    expect(badEnvelope.json.ok).toBe(false);
    expect(explainCalls).toHaveLength(0);
  });

  it("forwards a request-level AI key, otherwise uses the environment key", async () => {
    explainCalls.length = 0;
    const first = await send(primary.port, "POST", "/api/ai/explain", {
      headers: jsonHeaders({ Origin: "http://localhost:5173" }),
      body: JSON.stringify({ report: demoReport, apiKey: "client-deepseek-secret" })
    });
    expect(first.status).toBe(200);
    expect(first.json.ok).toBe(true);
    expect(first.json.explanation).toMatchObject({ status: "ok", provider: "deepseek" });
    expect(explainCalls).toHaveLength(1);
    expect(explainCalls[0]!.options).toMatchObject({
      apiKey: "client-deepseek-secret",
      model: "deepseek-chat"
    });
    expect(explainCalls[0]!.report.id).toBe(demoReport.id);
    expect(first.body).not.toContain("client-deepseek-secret");
    expect(first.body).not.toContain("env-deepseek-secret");

    const second = await send(primary.port, "POST", "/api/ai/explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: demoReport })
    });
    expect(second.status).toBe(200);
    expect(explainCalls).toHaveLength(2);
    expect(explainCalls[1]!.options).toMatchObject({
      apiKey: "env-deepseek-secret",
      model: "deepseek-chat"
    });
  });

  it("allows only loopback browser origins for non-GET requests", async () => {
    const allowed = await send(primary.port, "POST", "/api/demo", {
      headers: { Origin: "http://127.0.0.1:5173" }
    });
    expect(allowed.status).toBe(200);

    for (const origin of ["https://evil.example", "http://localhost.evil.example", "null"]) {
      const blocked = await send(primary.port, "POST", "/api/demo", {
        headers: { Origin: origin }
      });
      expect(blocked.status, origin).toBe(403);
      expect(blocked.json.ok).toBe(false);
      expect(blocked.json.error).toContain("仅允许来自本机页面的请求");
    }
  });

  it("maps provider error codes to local API status codes", async () => {
    const errorCases: ReadonlyArray<{ code: AiErrorCode; status: number }> = [
      { code: "missing_key", status: 400 },
      { code: "invalid_key", status: 400 },
      { code: "rate_limited", status: 429 },
      { code: "upstream_error", status: 502 },
      { code: "invalid_response", status: 502 },
      { code: "network_error", status: 502 }
    ];
    let call = 0;
    const errorExplain: ExplainReportFn = async () => {
      const current = errorCases[call++]!;
      return { ok: false, code: current.code, error: `${current.code} 模拟失败` };
    };
    const server = await startServer({
      port: 0,
      env: {},
      webDistDir: emptyWebDist,
      providers: fakeProviders,
      explainReport: errorExplain
    });
    try {
      for (const current of errorCases) {
        const res = await send(server.port, "POST", "/api/ai/explain", {
          headers: jsonHeaders(),
          body: JSON.stringify({ report: demoReport })
        });
        expect(res.status, current.code).toBe(current.status);
        expect(res.json, current.code).toEqual({
          ok: false,
          error: `${current.code} 模拟失败`,
          code: current.code
        });
      }
    } finally {
      await server.close();
    }
  });

  it("reports a real missing-key error and an unbuilt web UI without failing the API", async () => {
    const server = await startServer({
      port: 0,
      env: {},
      webDistDir: emptyWebDist,
      providers: fakeProviders
    });
    try {
      const ai = await send(server.port, "POST", "/api/ai/explain", {
        headers: jsonHeaders(),
        body: JSON.stringify({ report: demoReport })
      });
      expect(ai.status).toBe(400);
      expect(ai.json).toMatchObject({ ok: false, code: "missing_key" });
      expect(ai.json.error).toMatch(/未配置 DeepSeek API Key/);

      const home = await send(server.port, "GET", "/");
      expect(home.status).toBe(404);
      expect(home.json).toMatchObject({ ok: false });
      expect(home.json.error).toMatch(/Web 界面尚未构建/);

      const health = await send(server.port, "GET", "/api/health");
      expect(health.status).toBe(200);
    } finally {
      await server.close();
    }
  });

  it("checks suspicious messages offline and never echoes the raw message", async () => {
    const text =
      "您的账户涉嫌洗钱，请马上把资金转入安全账户，并把验证码告诉我们。https://icbc-login-verify.example.invalid/login";
    const res = await send(primary.port, "POST", "/api/message/check", {
      headers: jsonHeaders(),
      body: JSON.stringify({ text, channel: "sms", claimedIdentity: "police" })
    });
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.json.module).toBe("message-check");
    expect(res.json.schemaVersion).toBe("0.2");
    expect(res.json.demo).toBe(false);
    expect(res.json.risk.level).toBe("high");
    expect(res.json.risk.value).toBeGreaterThanOrEqual(60);
    expect(res.json.findings.length).toBeGreaterThanOrEqual(2);
    expect(res.json.links).toHaveLength(1);
    expect(res.body).not.toContain(text);
    expect(res.body).not.toContain("https://icbc");
  });

  it("validates message check requests and rejects cross-origin writes", async () => {
    const invalidCases: Array<{ name: string; body: Record<string, unknown>; error: RegExp }> = [
      { name: "blank text", body: { text: "   " }, error: /请粘贴要鉴别的消息原文/ },
      { name: "oversized text", body: { text: "a".repeat(5001) }, error: /5000/ },
      {
        name: "unknown field",
        body: { text: "正常消息", extra: true },
        error: /请求参数不符合接口要求/
      },
      {
        name: "invalid channel",
        body: { text: "正常消息", channel: "carrier-pigeon" },
        error: /请求参数不符合接口要求/
      }
    ];
    for (const invalid of invalidCases) {
      const res = await send(primary.port, "POST", "/api/message/check", {
        headers: jsonHeaders(),
        body: JSON.stringify(invalid.body)
      });
      expect(res.status, invalid.name).toBe(400);
      expect(res.json.ok, invalid.name).toBe(false);
      expect(res.json.error, invalid.name).toMatch(invalid.error);
    }

    const blocked = await send(primary.port, "POST", "/api/message/check", {
      headers: jsonHeaders({ Origin: "https://evil.example" }),
      body: JSON.stringify({ text: "请把钱转到安全账户" })
    });
    expect(blocked.status).toBe(403);
    expect(blocked.json.ok).toBe(false);

    const wrongMethod = await send(primary.port, "GET", "/api/message/check");
    expect(wrongMethod.status).toBe(405);
  });

  it("forwards message AI keys, validates message reports and never echoes secrets", async () => {
    messageExplainCalls.length = 0;
    const sample = MESSAGE_SAMPLES.find((item) => item.id === "authority")!;
    const messageReport = analyzeMessage({
      text: sample.text,
      channel: sample.channel,
      claimedIdentity: sample.claimedIdentity
    });

    const badReport = await send(primary.port, "POST", "/api/ai/message-explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: { ...messageReport, extra: true } })
    });
    expect(badReport.status).toBe(400);
    expect(badReport.json.ok).toBe(false);
    const badEnvelope = await send(primary.port, "POST", "/api/ai/message-explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: messageReport, extra: true })
    });
    expect(badEnvelope.status).toBe(400);
    expect(messageExplainCalls).toHaveLength(0);

    const first = await send(primary.port, "POST", "/api/ai/message-explain", {
      headers: jsonHeaders({ Origin: "http://localhost:5173" }),
      body: JSON.stringify({ report: messageReport, apiKey: "client-message-secret" })
    });
    expect(first.status).toBe(200);
    expect(first.json.ok).toBe(true);
    expect(first.json.explanation).toMatchObject({ status: "ok", provider: "deepseek" });
    expect(messageExplainCalls).toHaveLength(1);
    expect(messageExplainCalls[0]!.options).toMatchObject({
      apiKey: "client-message-secret",
      model: "deepseek-chat"
    });
    expect(messageExplainCalls[0]!.report.id).toBe(messageReport.id);
    expect(first.body).not.toContain("client-message-secret");
    expect(first.body).not.toContain("env-deepseek-secret");

    const second = await send(primary.port, "POST", "/api/ai/message-explain", {
      headers: jsonHeaders(),
      body: JSON.stringify({ report: messageReport })
    });
    expect(second.status).toBe(200);
    expect(messageExplainCalls).toHaveLength(2);
    expect(messageExplainCalls[1]!.options).toMatchObject({
      apiKey: "env-deepseek-secret",
      model: "deepseek-chat"
    });
  });

  it("maps message AI error codes to local API status codes", async () => {
    const errorCases: ReadonlyArray<{ code: AiErrorCode; status: number }> = [
      { code: "missing_key", status: 400 },
      { code: "invalid_key", status: 400 },
      { code: "rate_limited", status: 429 },
      { code: "upstream_error", status: 502 },
      { code: "invalid_response", status: 502 },
      { code: "network_error", status: 502 }
    ];
    const sample = MESSAGE_SAMPLES.find((item) => item.id === "bank-link")!;
    const messageReport = analyzeMessage({
      text: sample.text,
      channel: sample.channel,
      claimedIdentity: sample.claimedIdentity
    });
    let call = 0;
    const errorExplainMessage: ExplainMessageFn = async () => {
      const current = errorCases[call++]!;
      return { ok: false, code: current.code, error: `${current.code} 模拟失败` };
    };
    const server = await startServer({
      port: 0,
      env: {},
      webDistDir: emptyWebDist,
      providers: fakeProviders,
      explainMessage: errorExplainMessage
    });
    try {
      for (const current of errorCases) {
        const res = await send(server.port, "POST", "/api/ai/message-explain", {
          headers: jsonHeaders(),
          body: JSON.stringify({ report: messageReport })
        });
        expect(res.status, current.code).toBe(current.status);
        expect(res.json, current.code).toEqual({
          ok: false,
          error: `${current.code} 模拟失败`,
          code: current.code
        });
      }
    } finally {
      await server.close();
    }
  });

  it("reports a real missing-key error for message AI while offline checks still work", async () => {
    const server = await startServer({
      port: 0,
      env: {},
      webDistDir: emptyWebDist,
      providers: fakeProviders
    });
    const sample = MESSAGE_SAMPLES.find((item) => item.id === "refund")!;
    try {
      const offline = await send(server.port, "POST", "/api/message/check", {
        headers: jsonHeaders(),
        body: JSON.stringify({ text: sample.text, channel: sample.channel, claimedIdentity: sample.claimedIdentity })
      });
      expect(offline.status).toBe(200);
      expect(offline.json.risk.level).toBe("high");

      const ai = await send(server.port, "POST", "/api/ai/message-explain", {
        headers: jsonHeaders(),
        body: JSON.stringify({ report: offline.json })
      });
      expect(ai.status).toBe(400);
      expect(ai.json).toMatchObject({ ok: false, code: "missing_key" });
      expect(ai.json.error).toMatch(/未配置 DeepSeek API Key/);
    } finally {
      await server.close();
    }
  });
});

describe("static web serving", () => {
  it("serves the index, immutable assets, SPA fallback and HEAD requests", async () => {
    const home = await send(primary.port, "GET", "/");
    expect(home.status).toBe(200);
    expect(home.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(home.headers["cache-control"]).toBe("no-cache");
    expect(home.headers["x-content-type-options"]).toBe("nosniff");
    expect(home.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(home.body).toBe(INDEX_HTML);

    const asset = await send(primary.port, "GET", "/assets/app.js");
    expect(asset.status).toBe(200);
    expect(asset.headers["content-type"]).toBe("text/javascript; charset=utf-8");
    expect(asset.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(asset.body).toBe(ASSET_SOURCE);

    const spaRoute = await send(primary.port, "GET", "/report/demo");
    expect(spaRoute.status).toBe(200);
    expect(spaRoute.body).toBe(INDEX_HTML);

    const head = await send(primary.port, "HEAD", "/assets/app.js");
    expect(head.status).toBe(200);
    expect(head.body).toBe("");
    expect(head.headers["content-length"]).toBe(String(Buffer.byteLength(ASSET_SOURCE)));

    const missing = await send(primary.port, "GET", "/missing.js");
    expect(missing.status).toBe(404);
    expect(missing.json.ok).toBe(false);
    expect(missing.json.error).toMatch(/页面或资源不存在/);
  });

  it("blocks path traversal and reports unsupported static methods", async () => {
    const traversalPaths = [
      "/..%2f..%2fpackage.json",
      "/assets/..%2f..%2f..%2fpackage.json",
      "/%2e%2e%5c%2e%2e%5cpackage.json",
      "/..%5c..%5cpackage.json"
    ];
    for (const requestPath of traversalPaths) {
      const res = await send(primary.port, "GET", requestPath);
      expect(res.status, requestPath).toBe(403);
      expect(res.json.ok).toBe(false);
    }

    const postHome = await send(primary.port, "POST", "/", {
      headers: jsonHeaders(),
      body: "{}"
    });
    expect(postHome.status).toBe(405);
    expect(postHome.json.ok).toBe(false);
  });

  it("reports unknown API routes and wrong methods as JSON", async () => {
    const unknown = await send(primary.port, "GET", "/api/nope");
    expect(unknown.status).toBe(404);
    expect(unknown.json.ok).toBe(false);
    expect(unknown.headers["cache-control"]).toBe("no-store");

    const getScan = await send(primary.port, "GET", "/api/scan");
    expect(getScan.status).toBe(405);
    expect(getScan.json.ok).toBe(false);
  });
});
