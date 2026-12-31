import { describe, expect, it } from "vitest";
import {
  analyzeMessage,
  InputValidationError,
  MESSAGE_DISCLAIMER,
  MESSAGE_SAMPLE_BY_ID,
  messageReportSchema,
  type MessageReport
} from "../index";

const NOW = "2026-12-31T08:00:00.000Z";
const fixedNow = () => new Date(NOW);

function run(sampleId: keyof typeof MESSAGE_SAMPLE_BY_ID): MessageReport {
  const sample = MESSAGE_SAMPLE_BY_ID[sampleId];
  if (!sample) throw new Error(`unknown sample: ${sampleId}`);
  return analyzeMessage(sample, { id: `sample-${sampleId}`, now: fixedNow });
}

describe("analyzeMessage fixtures", () => {
  it("returns schema-valid metadata without echoing the raw message", () => {
    const sample = MESSAGE_SAMPLE_BY_ID.authority;
    const report = run("authority");
    expect(report).toMatchObject({
      schemaVersion: "0.2",
      module: "message-check",
      id: "sample-authority",
      generatedAt: NOW,
      demo: false,
      ai: null,
      disclaimer: MESSAGE_DISCLAIMER
    });
    expect(report.textLength).toBe(sample.text.trim().length);
    expect(report.context).toEqual({ channel: "sms", claimedIdentity: "police" });
    expect(messageReportSchema.parse(report)).toEqual(report);
    expect(JSON.stringify(report)).not.toContain(sample.text.trim());
  });

  it("classifies every built-in sample consistently", () => {
    const expected: Array<[keyof typeof MESSAGE_SAMPLE_BY_ID, string, number | null, string[]]> = [
      [
        "authority",
        "high",
        100,
        [
          "impersonation-safe-account",
          "impersonation-authority",
          "impersonation-screen-share",
          "money-transfer-request",
          "script-secrecy",
          "script-urgency"
        ]
      ],
      [
        "bank-link",
        "high",
        100,
        [
          "credential-code",
          "credential-password",
          "link-bank-refund-login.example.invalid",
          "credential-card",
          "script-urgency"
        ]
      ],
      ["refund", "high", 70, ["impersonation-screen-share", "script-bank-operation", "script-refund"]],
      ["task", "high", 68, ["money-task-rebate", "money-advance-fee", "script-urgency"]],
      ["acquaintance", "high", 60, ["impersonation-acquaintance", "money-transfer-request", "script-secrecy"]],
      ["normal-code", "low", 0, []],
      ["short", "unknown", null, []]
    ];

    for (const [sampleId, level, value, findingIds] of expected) {
      const report = run(sampleId);
      expect(report.risk.level, sampleId).toBe(level);
      expect(report.risk.value, sampleId).toBe(value);
      expect(report.findings.map((finding) => finding.id), sampleId).toEqual(findingIds);
      for (const finding of report.findings) {
        expect(finding.evidence.length).toBeGreaterThan(0);
        expect(finding.evidence.length).toBeLessThanOrEqual(4);
        for (const excerpt of finding.evidence) {
          expect(excerpt.length).toBeLessThanOrEqual(77);
        }
      }
    }

    expect(run("normal-code").risk.explanation).toContain("不等于消息一定安全");
    expect(run("short").risk).toMatchObject({ level: "unknown", value: null, label: "信息不足" });
    expect(run("short").risk.explanation).toContain("无法可靠判断");
  });

  it("keeps findings ordered by weight and caps the aggregate score at 100", () => {
    const report = run("authority");
    const scores = report.findings.map((finding) => finding.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(scores.reduce((sum, score) => sum + score, 0)).toBeGreaterThan(100);
    expect(report.risk.value).toBe(100);
    expect(report.risk.headline).toContain("高度可疑");
  });

  it("describes links statically, defangs them, and never exposes raw URLs", () => {
    const sample = MESSAGE_SAMPLE_BY_ID["bank-link"];
    const report = run("bank-link");
    expect(report.links).toHaveLength(1);
    expect(report.links[0]).toMatchObject({
      domain: "bank-refund-login.example.invalid",
      reserved: true,
      risk: "high"
    });
    expect(report.links[0].flags.join("；")).toContain("保留示例域名");
    expect(report.links[0].flags.join("；")).toContain("金融/登录诱导词");

    const linkFinding = report.findings.find((finding) => finding.category === "link");
    expect(linkFinding).toBeTruthy();
    expect(linkFinding?.id).toBe("link-bank-refund-login.example.invalid");
    expect(linkFinding?.evidence[0]).toMatch(/^hxxp:\/\//);
    expect(linkFinding?.summary).toContain("工具没有访问该链接");
    expect(JSON.stringify(report)).not.toContain("http://bank-refund-login");
    expect(JSON.stringify(report)).not.toContain(sample.text);
  });

  it("builds matched stop and verify actions", () => {
    const bank = run("bank-link");
    expect(bank.actions.stop.map((action) => action.id)).toEqual(["stop-credentials", "stop-open-links"]);
    expect(bank.actions.verify.map((action) => action.id)).toEqual(["verify-official", "verify-trusted-person"]);

    const authority = run("authority");
    expect(authority.actions.stop.map((action) => action.id)).toEqual(
      expect.arrayContaining(["stop-money", "stop-screen-share", "stop-secrecy"])
    );
    expect(authority.actions.verify.map((action) => action.id)).toContain("verify-authority");

    const acquaintance = run("acquaintance");
    expect(acquaintance.actions.stop.map((action) => action.id)).toEqual(
      expect.arrayContaining(["stop-money", "stop-secrecy", "stop-unverified-transfer"])
    );
    expect(acquaintance.actions.verify.map((action) => action.id)).toContain("verify-person");

    const task = run("task");
    expect(task.actions.verify.map((action) => action.id)).toContain("verify-money-opportunity");

    const normal = run("normal-code");
    expect(normal.actions.stop.map((action) => action.id)).toEqual(["stop-unverified"]);
    expect(normal.actions.verify.map((action) => action.id)).toEqual([
      "verify-independent",
      "verify-trusted-person"
    ]);
    expect(normal.actions.emergency).toHaveLength(3);
    expect(normal.actions.emergency.map((action) => action.id)).toEqual([
      "emergency-stop-loss",
      "emergency-evidence",
      "emergency-report"
    ]);
  });
});

describe("analyzeMessage safety guards", () => {
  it("does not treat 'do not share your verification code' as a secrecy scam cue", () => {
    const advice = analyzeMessage({ text: "请勿将验证码告诉其他人，也不要向陌生人转账。" });
    expect(advice.findings.map((finding) => finding.id)).not.toContain("script-secrecy");
    expect(advice.risk.level).toBe("low");
    expect(advice.risk.value).toBe(0);
  });

  it("still flags real secrecy pressure when no credential advice is nearby", () => {
    const report = analyzeMessage({ text: "这是我们的秘密，先别告诉家人，马上把钱转过去。" });
    expect(report.findings.map((finding) => finding.id)).toContain("script-secrecy");
    expect(report.findings.map((finding) => finding.id)).toContain("script-urgency");
    expect(report.risk.level).toBe("medium");
    expect(report.risk.value).toBe(24);
    expect(report.actions.stop.map((action) => action.id)).toContain("stop-secrecy");
  });

  it("treats very short messages without signals as insufficient information", () => {
    const report = analyzeMessage({ text: "  在吗？回我一下。  " });
    expect(report.risk).toMatchObject({ level: "unknown", value: null, label: "信息不足" });
    expect(report.textLength).toBe("在吗？回我一下。".length);
    expect(report.risk.headline).toContain("信息不足");
  });
});

describe("analyzeMessage validation and options", () => {
  it("rejects empty or oversized input and invalid context values", () => {
    expect(() => analyzeMessage({ text: "" })).toThrowError(InputValidationError);
    expect(() => analyzeMessage({ text: "   \n\t " })).toThrowError("请粘贴要鉴别的消息原文。");
    expect(() => analyzeMessage({ text: "好".repeat(5001) })).toThrowError(/5000/);
    expect(() => analyzeMessage({ text: "普通消息", channel: "pigeon" })).toThrowError(/渠道/);
    expect(() => analyzeMessage({ text: "普通消息", claimedIdentity: "ceo" })).toThrowError(/身份/);
  });

  it("accepts a 5000-character message and applies defaults", () => {
    const report = analyzeMessage({ text: "好".repeat(5000) }, { id: "boundary", now: fixedNow });
    expect(report.id).toBe("boundary");
    expect(report.textLength).toBe(5000);
    expect(report.context).toEqual({ channel: "unknown", claimedIdentity: "unknown" });
    expect(report.risk.level).toBe("low");
    expect(report.risk.value).toBe(0);
  });
});
