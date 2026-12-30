import { describe, expect, it } from "vitest";
import { performDemoScan, type Report } from "@exposure-radar/core";
import { renderReport } from "./render";

const ANSI_PATTERN = /\u001b\[/;

describe("renderReport", () => {
  it("renders a readable plain-text summary without ANSI by default", async () => {
    const report = await performDemoScan();
    const text = renderReport(report, { color: false });

    expect(text).not.toMatch(ANSI_PATTERN);
    expect(text).toContain("暴露面雷达 v0.1.0");
    expect(text).toContain("演示数据");
    expect(text).toContain("92 / 100");
    expect(text).toContain("xi***@example.com");
    expect(text).not.toContain("xiaoyu.demo@example.com");
    expect(text).not.toContain("xiaoyu-dev");
    expect(text).toContain("优先行动（Top 3）");
    expect(text).toContain("更换已经泄露的密码");
    expect(text).toContain("排查账号是否已被他人登录");
    expect(text).toContain("给重要账号开启两步验证");
    expect(text).toContain("后续行动");
    expect(text).toContain("体检发现（4）");
    expect(text).toContain("发现公开泄露记录");
    expect(text).toContain("数据源与完整性");
    expect(text).toContain("Powered by LeakCheck");
    expect(text).toContain(report.disclaimer);
    expect(text.endsWith("\n")).toBe(true);
  });

  it("colors the summary only when color is explicitly enabled", async () => {
    const report = await performDemoScan();
    const plain = renderReport(report, { color: false });
    const colored = renderReport(report, { color: true });

    expect(plain).not.toMatch(ANSI_PATTERN);
    expect(colored).toMatch(ANSI_PATTERN);
    expect(colored.replace(/\u001b\[[0-9;]*m/g, "")).toBe(plain);
  });

  it("wraps long evidence with a hanging indent instead of repeating bullets or splitting domains", async () => {
    const report = await performDemoScan();
    const text = renderReport(report, { color: false });

    const bulletLines = text.split("\n").filter((line) => /^ {6}· /.test(line));
    const evidenceCount = report.findings.reduce((total, finding) => total + finding.evidence.length, 0);
    expect(bulletLines).toHaveLength(evidenceCount);
    // 演示数据中的长域名必须保持完整；旧实现会在行尾把 TravelMate.example 拆成两段。
    expect(text).toContain("TravelMate.example");
    expect(text).not.toContain("· elMate");
  });

  it("renders the optional AI interpretation section when present", async () => {
    const report = await performDemoScan();
    const withAi: Report = {
      ...report,
      ai: {
        status: "ok",
        provider: "deepseek",
        model: "deepseek-chat",
        summary: "本地规则已完成判断；以下是基于脱敏摘要的补充解读。",
        riskHighlights: ["优先更换已暴露的密码。"],
        actionPlan: ["今天先处理密码和两步验证。"],
        generatedAt: report.generatedAt
      }
    };
    const text = renderReport(withAi, { color: false });
    expect(text).toContain("AI 深度解读（DeepSeek · deepseek-chat）");
    expect(text).toContain("本地规则已完成判断");
    expect(text).toContain("优先更换已暴露的密码");
    expect(text).toContain("今天先处理密码和两步验证");
  });
});
