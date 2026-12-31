import { describe, expect, it } from "vitest";
import {
  analyzeMessage,
  MESSAGE_SAMPLES,
  type MessageReport
} from "@exposure-radar/core";
import { renderMessageReport } from "./message-render";

const ANSI_PATTERN = /\u001b\[/;

function sampleReport(id: string): { report: MessageReport; text: string } {
  const sample = MESSAGE_SAMPLES.find((item) => item.id === id)!;
  return {
    text: sample.text,
    report: analyzeMessage({
      text: sample.text,
      channel: sample.channel,
      claimedIdentity: sample.claimedIdentity
    })
  };
}

describe("renderMessageReport", () => {
  it("renders a readable plain-text scam summary without echoing the raw message", () => {
    const { report, text: rawText } = sampleReport("authority");
    const text = renderMessageReport(report, { color: false });

    expect(text).not.toMatch(ANSI_PATTERN);
    expect(text).toContain("暴露面雷达 v0.2.0 · 骗术雷达 · 可疑信息鉴别报告");
    expect(text).toContain("高度可疑");
    expect(text).toContain("100 / 100");
    expect(text).toContain("可疑信号（6）");
    expect(text).toContain("冒充公检法");
    expect(text).toContain("建议行动");
    expect(text).toContain("先停止");
    expect(text).toContain("先核实");
    expect(text).toContain("紧急情况");
    expect(text).toContain("不会访问链接");
    expect(text).toContain(report.disclaimer);
    expect(text).not.toContain(rawText);
    expect(text.endsWith("\n")).toBe(true);
  });

  it("colors output only when color is explicitly enabled", () => {
    const { report } = sampleReport("authority");
    const plain = renderMessageReport(report, { color: false });
    const colored = renderMessageReport(report, { color: true });
    expect(plain).not.toMatch(ANSI_PATTERN);
    expect(colored).toMatch(ANSI_PATTERN);
    expect(colored.replace(/\u001b\[[0-9;]*m/g, "")).toBe(plain);
  });

  it("lists links statically without printing raw URLs", () => {
    const { report } = sampleReport("bank-link");
    const text = renderMessageReport(report, { color: false });
    expect(text).toContain("链接静态检查（1 条，未访问）");
    expect(text).not.toContain("http://");
    expect(text).not.toContain("https://");
    expect(text).toContain("示例域名");
  });

  it("renders the optional AI section when present", () => {
    const { report } = sampleReport("refund");
    const withAi: MessageReport = {
      ...report,
      ai: {
        status: "ok",
        provider: "deepseek",
        model: "deepseek-chat",
        summary: "本地规则已给出高度可疑判断；以下是基于脱敏摘要的补充说明。",
        riskHighlights: ["不要按对方要求共享屏幕或操作支付账户。"],
        actionPlan: ["马上停止操作，并通过自行找到的官方客服渠道核实。"],
        generatedAt: report.generatedAt
      }
    };
    const text = renderMessageReport(withAi, { color: false });
    expect(text).toContain("AI 鉴别解读（DeepSeek · deepseek-chat）");
    expect(text).toContain("本地规则已给出高度可疑判断");
    expect(text).toContain("不要按对方要求共享屏幕或操作支付账户");
    expect(text).toContain("马上停止操作");
    expect(text).toContain("AI 内容为可选补充解释");
  });
});
