import { describe, expect, it } from "vitest";
import {
  analyzeMessage,
  MESSAGE_DISCLAIMER,
  MESSAGE_SAMPLE_BY_ID,
  messageReportToMarkdown,
  messageReportSchema
} from "../index";

const NOW = "2026-12-31T08:00:00.000Z";
const fixedNow = () => new Date(NOW);

function report(sampleId: keyof typeof MESSAGE_SAMPLE_BY_ID) {
  return analyzeMessage(MESSAGE_SAMPLE_BY_ID[sampleId], { id: `md-${sampleId}`, now: fixedNow });
}

describe("messageReportToMarkdown", () => {
  it("renders a structured report with static link evidence and never repeats the full source", () => {
    const sample = MESSAGE_SAMPLE_BY_ID["bank-link"];
    const markdown = messageReportToMarkdown(report("bank-link"));

    expect(markdown).toContain("# 骗术雷达 · 可疑信息鉴别报告");
    expect(markdown).toContain("**高度可疑**（风险指数 100/100）");
    expect(markdown).toContain("风险指数越高越危险");
    expect(markdown).toContain("## 消息中的链接（仅静态检查，未访问）");
    expect(markdown).toContain("| 域名 | 风险 | 静态发现 |");
    expect(markdown).toContain("bank-refund-login.example.invalid（保留示例域名）");
    expect(markdown).toContain("hxxp://bank-refund-login[.]example[.]invalid/verify?account=88291");
    expect(markdown).not.toContain("http://bank-refund-login");
    expect(markdown).not.toContain(sample.text.trim());
    expect(markdown).not.toContain("## AI 辅助解读");
    expect(markdown).toContain("先不要做");
    expect(markdown).toContain("安全核实");
    expect(markdown).toContain("如果已经操作 / 转账");
    expect(markdown).toContain(MESSAGE_DISCLAIMER);
    expect(markdown.trim().endsWith("不打开或访问消息中的任何链接，也不收集原文。")).toBe(true);
  });

  it("renders an honest low-risk report without a link table", () => {
    const markdown = messageReportToMarkdown(report("normal-code"));
    expect(markdown).toContain("**暂未发现明显特征**（风险指数 0/100）");
    expect(markdown).toContain("本地规则未发现明显诈骗特征。");
    expect(markdown).not.toContain("## 消息中的链接");
  });

  it("omits a numeric index for insufficient information", () => {
    const markdown = messageReportToMarkdown(report("short"));
    expect(markdown).toContain("**信息不足**");
    expect(markdown).not.toContain("风险指数 null");
    expect(markdown).not.toContain("信息不足（风险指数");
  });

  it("includes optional AI interpretation only when present and marks it as generated", () => {
    const base = report("refund");
    const withAi = messageReportSchema.parse({
      ...base,
      ai: {
        status: "ok",
        provider: "deepseek",
        model: "deepseek-chat",
        summary: "示例 AI 总述：请先停止操作并通过官方渠道核实。",
        riskHighlights: ["对方要求屏幕共享", "对方自称客服办理退款"],
        actionPlan: ["不要开启屏幕共享", "自行打开官方 App 核实"],
        generatedAt: NOW
      }
    });
    const markdown = messageReportToMarkdown(withAi);
    expect(markdown).toContain("## AI 辅助解读（可选，由 DeepSeek 生成）");
    expect(markdown).toContain("AI 只解释已算好的本地规则结果，不参与判定、不改变分数");
    expect(markdown).toContain("示例 AI 总述");
    expect(markdown).toContain("### 值得注意的信号");
    expect(markdown).toContain("### AI 给出的行动建议（仅供参考）");
    expect(markdown).toContain("1. 不要开启屏幕共享");
  });
});
