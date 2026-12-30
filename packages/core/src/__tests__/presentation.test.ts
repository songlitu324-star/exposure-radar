import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEMO_FIXTURE,
  DEMO_REPORT_ID,
  formatDateTime,
  performDemoScan,
  reportSchema,
  reportToMarkdown
} from "../index";

const NOW = "2026-12-30T09:00:00.000Z";
const fixedNow = () => new Date(NOW);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("performDemoScan", () => {
  it("produces the complete offline demo fixture", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const report = await performDemoScan({ now: fixedNow });
    expect(fetchSpy).not.toHaveBeenCalled();

    expect(reportSchema.parse(report)).toBeTruthy();
    expect(report.id).toBe(DEMO_REPORT_ID);
    expect(report.demo).toBe(true);
    expect(report.generatedAt).toBe(NOW);
    expect(report.subject).toEqual({
      emailMasked: "xi***@example.com",
      usernamesMasked: ["xi***v"]
    });
    expect(report.score).toMatchObject({ value: 92, level: "critical", label: "严重" });
    expect(report.summary).toEqual({
      breachSources: 7,
      breachRecords: 14,
      exposedFieldTypes: 10,
      passwordStatus: "pwned",
      publicProfiles: 2
    });
    expect(report.dataQuality).toEqual({ status: "complete" });
    expect(report.findings.map((finding) => [finding.id, finding.severity, finding.scoreImpact])).toEqual([
      ["breach-exposure", "high", 55],
      ["password-pwned", "critical", 28],
      ["public-gravatar", "low", 5],
      ["public-github", "low", 4]
    ]);
    expect(report.actionPlan.map((action) => action.id)).toEqual([
      "rotate-passwords",
      "check-account-activity",
      "enable-2fa",
      "protect-financial",
      "review-public-profile",
      "guard-against-phishing",
      "adopt-password-manager",
      "use-email-alias",
      "recheck-exposure"
    ]);
    expect(report.actionPlan[0].findingIds).toEqual(["breach-exposure", "password-pwned"]);
    expect(report.findings[1].recommendationIds).toContain("rotate-passwords");
    expect(report.sources.map((source) => [source.id, source.status])).toEqual([
      ["leakcheck", "ok"],
      ["xposedornot", "ok"],
      ["hibp", "skipped"],
      ["pwnedpasswords", "ok"],
      ["gravatar", "ok"],
      ["github", "ok"]
    ]);
    expect(report.ai).toBeNull();

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain(DEMO_FIXTURE.email);
    expect(serialized).not.toContain(DEMO_FIXTURE.password);
    expect(serialized).not.toContain("xiaoyu-dev");
    expect(serialized).not.toContain("demo-placeholder-password");
  });

  it("accepts a custom id but falls back for blank ids", async () => {
    const custom = await performDemoScan({ id: " shared-card-1 ", now: fixedNow });
    expect(custom.id).toBe("shared-card-1");
    const blank = await performDemoScan({ id: "   ", now: fixedNow });
    expect(blank.id).toBe(DEMO_REPORT_ID);
  });
});

describe("reportToMarkdown", () => {
  it("renders all sections and redacts the raw demo inputs", async () => {
    const report = await performDemoScan({ now: fixedNow });
    const markdown = reportToMarkdown(report);
    for (const expected of [
      "# 暴露面雷达 · 体检报告",
      "演示数据（虚构）",
      "xi***@example.com",
      "xi***v",
      "92/100（严重）",
      "## 优先行动 Top 3",
      "1. 更换已经泄露的密码",
      "## 后续计划",
      "## 体检发现",
      "## 数据源状态",
      "Powered by LeakCheck",
      "## 免责声明",
      "MIT License"
    ]) {
      expect(markdown).toContain(expected);
    }
    expect(markdown).not.toContain("AI 深度解读");
    expect(markdown).not.toContain(DEMO_FIXTURE.email);
    expect(markdown).not.toContain("xiaoyu-dev");
    expect(markdown).not.toContain(DEMO_FIXTURE.password);
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("includes the AI section only when an explanation exists", async () => {
    const report = await performDemoScan({ now: fixedNow });
    const withAi = reportSchema.parse({
      ...report,
      ai: {
        status: "ok",
        provider: "deepseek",
        model: "deepseek-chat",
        summary: "AI 生成的总结",
        riskHighlights: ["要点一"],
        actionPlan: ["建议一", "建议二"],
        generatedAt: NOW
      }
    });
    const markdown = reportToMarkdown(withAi);
    expect(markdown).toContain("## AI 深度解读");
    expect(markdown).toContain("AI 生成的总结");
    expect(markdown).toContain("- 要点一");
    expect(markdown).toContain("- 建议一");
    expect(markdown).toContain("检测、评分与行动优先级均由本地规则完成");
  });
});

describe("formatDateTime", () => {
  it("renders local time for a given timezone and tolerates bad input", () => {
    expect(formatDateTime(NOW, "Asia/Shanghai")).toMatch(/2026.*12.*30.*17:00/);
    expect(formatDateTime("not-a-date")).toBe("not-a-date");
  });
});
