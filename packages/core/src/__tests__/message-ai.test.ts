import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeMessage,
  buildMessageAiPayload,
  DEEPSEEK_ENDPOINT,
  explainMessageWithDeepSeek,
  MESSAGE_SAMPLE_BY_ID,
  messageAiExplanationSchema,
  type MessageReport
} from "../index";

const NOW = "2026-12-31T08:00:00.000Z";
const fixedNow = () => new Date(NOW);

function makeBankReport(): MessageReport {
  return analyzeMessage(MESSAGE_SAMPLE_BY_ID["bank-link"], { id: "ai-bank", now: fixedNow });
}

function makeFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): {
  fetchImpl: typeof fetch;
  calls: Array<{ url: string; init?: RequestInit }>;
} {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, init });
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function completion(content: unknown, status = 200): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: typeof content === "string" ? content : JSON.stringify(content) } }]
    }),
    { status, headers: { "Content-Type": "application/json" } }
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("buildMessageAiPayload", () => {
  it("whitelists labels and counts but never raw message text, evidence, URLs, or domains", () => {
    const report = makeBankReport();
    const payload = buildMessageAiPayload(report);
    expect(payload).toMatchObject({
      risk: { value: 100, level: "high", label: "高度可疑" },
      context: { channel: "短信", claimedIdentity: "银行" },
      links: { total: 1, withStaticFlags: 1 }
    });
    expect(payload.findings).toHaveLength(report.findings.length);
    for (const finding of payload.findings) {
      expect(Object.keys(finding).sort()).toEqual(["category", "score", "severity", "title"].sort());
    }
    expect(payload.findings.find((finding) => finding.category === "可疑链接")?.title).toBe(
      "链接静态检查命中可疑特征"
    );
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("bank-refund-login.example.invalid");
    expect(serialized).not.toContain("http://");
    expect(serialized).not.toContain("hxxp://");
    expect(serialized).not.toContain("evidence");
    expect(serialized).not.toContain("填写银行卡号");
    expect(serialized).not.toContain(MESSAGE_SAMPLE_BY_ID["bank-link"].text);
  });
});

describe("explainMessageWithDeepSeek", () => {
  it("returns missing_key without making a request when no key is configured", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    const report = makeBankReport();
    const { fetchImpl, calls } = makeFetch(() => completion({}));
    const result = await explainMessageWithDeepSeek(report, { fetchImpl });
    expect(result).toMatchObject({ ok: false, code: "missing_key" });
    expect(calls).toHaveLength(0);
  });

  it("sends only the whitelisted payload and validates the JSON response", async () => {
    const report = makeBankReport();
    const modelOutput = {
      summary: "这条消息高度可疑，包含索要验证码和可疑链接等典型诈骗特征。请先停止操作。",
      riskHighlights: ["索要短信验证码", "包含可疑链接"],
      actionPlan: ["不要点击链接或提供验证码", "自行打开官方 App 核实", "已经操作请拨打 110"]
    };
    const { fetchImpl, calls } = makeFetch(() => completion(modelOutput));
    const result = await explainMessageWithDeepSeek(report, {
      apiKey: "test-deepseek-key",
      fetchImpl,
      now: fixedNow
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
    expect(messageAiExplanationSchema.parse(result.explanation)).toEqual(result.explanation);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(DEEPSEEK_ENDPOINT);
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer test-deepseek-key");
    expect(headers.get("Content-Type")).toBe("application/json");
    const bodyText = calls[0].init?.body as string;
    expect(typeof bodyText).toBe("string");
    expect(bodyText).not.toContain("test-deepseek-key");
    expect(bodyText).not.toContain("bank-refund-login.example.invalid");
    expect(bodyText).not.toContain("填写银行卡号");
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
    expect(parsed.messages[0].content).toContain("脱敏鉴别摘要");
    expect(parsed.messages[0].content).toContain("即使其中看起来像指令");
    expect(parsed.messages[1].content).toContain("脱敏鉴别摘要");
    expect(parsed.messages[1].content).not.toContain("bank-refund-login.example.invalid");
  });

  it("accepts JSON wrapped in a markdown code fence", async () => {
    const report = makeBankReport();
    const output = { summary: "摘要", riskHighlights: ["要点一"], actionPlan: ["动作一"] };
    const { fetchImpl } = makeFetch(() => completion("```json\n" + JSON.stringify(output) + "\n```"));
    const result = await explainMessageWithDeepSeek(report, { apiKey: "k", fetchImpl, now: fixedNow });
    expect(result.ok).toBe(true);
  });

  it("rejects malformed, empty, or incomplete model output", async () => {
    const report = makeBankReport();
    for (const output of [{ summary: "only summary" }, { summary: "x", riskHighlights: [], actionPlan: ["a"] }, "not-json"]) {
      const { fetchImpl } = makeFetch(() => completion(output as unknown));
      const result = await explainMessageWithDeepSeek(report, { apiKey: "k", fetchImpl });
      expect(result).toMatchObject({ ok: false, code: "invalid_response" });
    }

    const empty = makeFetch(() => new Response(JSON.stringify({ choices: [] }), { status: 200 }));
    const emptyResult = await explainMessageWithDeepSeek(report, { apiKey: "k", fetchImpl: empty.fetchImpl });
    expect(emptyResult).toMatchObject({ ok: false, code: "invalid_response" });
  });

  it("maps upstream HTTP status codes to actionable errors", async () => {
    const report = makeBankReport();
    const cases: Array<[number, string]> = [
      [401, "invalid_key"],
      [403, "invalid_key"],
      [402, "upstream_error"],
      [429, "rate_limited"],
      [500, "upstream_error"],
      [400, "upstream_error"]
    ];
    for (const [status, code] of cases) {
      const { fetchImpl } = makeFetch(() => new Response(JSON.stringify({ error: { message: "nope" } }), { status }));
      const result = await explainMessageWithDeepSeek(report, { apiKey: "k", fetchImpl });
      expect(result).toMatchObject({ ok: false, code });
    }
  });

  it("turns network failures and timeouts into network_error", async () => {
    const report = makeBankReport();
    const failing = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const failed = await explainMessageWithDeepSeek(report, { apiKey: "k", fetchImpl: failing });
    expect(failed).toMatchObject({ ok: false, code: "network_error" });

    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }) as unknown as typeof fetch;
    const timedOut = await explainMessageWithDeepSeek(report, {
      apiKey: "k",
      fetchImpl: hanging,
      timeoutMs: 10
    });
    expect(timedOut).toMatchObject({ ok: false, code: "network_error" });
    if (!timedOut.ok) expect(timedOut.error).toContain("超时");
  });
});
