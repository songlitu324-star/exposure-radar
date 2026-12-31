import { describe, expect, it } from "vitest";
import { MESSAGE_SAMPLES, analyzeMessage, performDemoScan } from "@exposure-radar/core";
import {
  OutputFormatError,
  resolveOutputFormat,
  serializeMessageReport,
  serializeReport
} from "./export";

describe("resolveOutputFormat", () => {
  it("defaults to the human terminal summary", () => {
    expect(resolveOutputFormat({})).toBe("human");
  });

  it("uses explicit --json and --md flags", () => {
    expect(resolveOutputFormat({ json: true })).toBe("json");
    expect(resolveOutputFormat({ md: true })).toBe("markdown");
  });

  it("rejects conflicting --json and --md flags", () => {
    expect(() => resolveOutputFormat({ json: true, md: true })).toThrow(OutputFormatError);
  });

  it("detects the format from .json and .md file extensions", () => {
    expect(resolveOutputFormat({ out: "report.json" })).toBe("json");
    expect(resolveOutputFormat({ out: "reports/REPORT.JSON" })).toBe("json");
    expect(resolveOutputFormat({ out: "report.md" })).toBe("markdown");
    expect(resolveOutputFormat({ out: "report.MD" })).toBe("markdown");
  });

  it("uses an explicit flag when --out has an unknown extension", () => {
    expect(resolveOutputFormat({ out: "report.txt", json: true })).toBe("json");
    expect(resolveOutputFormat({ out: "report.txt", md: true })).toBe("markdown");
  });

  it("rejects an unknown --out extension without a format flag", () => {
    expect(() => resolveOutputFormat({ out: "report.txt" })).toThrow(/无法从 --out/);
  });

  it("rejects conflicting extension and flag combinations", () => {
    expect(() => resolveOutputFormat({ out: "report.json", md: true })).toThrow(/参数冲突/);
    expect(() => resolveOutputFormat({ out: "report.md", json: true })).toThrow(/参数冲突/);
    expect(() => resolveOutputFormat({ out: "   " })).toThrow(/输出文件路径/);
    expect(() => resolveOutputFormat({ out: "report.txt", json: true, md: true })).toThrow(
      /不能同时使用/
    );
  });
});

describe("serializeReport", () => {
  it("produces pure JSON with a trailing newline", async () => {
    const report = await performDemoScan();
    const text = serializeReport(report, "json");
    expect(text.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(text) as { id: string; demo: boolean; score: { value: number } };
    expect(parsed.id).toBe("demo-report-0001");
    expect(parsed.demo).toBe(true);
    expect(parsed.score.value).toBe(92);
  });

  it("produces Markdown ending with exactly one newline", async () => {
    const report = await performDemoScan();
    const text = serializeReport(report, "markdown");
    expect(text.endsWith("\n")).toBe(true);
    expect(text.endsWith("\n\n")).toBe(false);
    expect(text).toContain("# 暴露面雷达 · 体检报告");
    expect(text).toContain("演示数据（虚构）");
  });
});

describe("serializeMessageReport", () => {
  const sample = MESSAGE_SAMPLES.find((item) => item.id === "authority")!;
  const report = analyzeMessage({
    text: sample.text,
    channel: sample.channel,
    claimedIdentity: sample.claimedIdentity
  });

  it("produces pure JSON with a trailing newline", () => {
    const text = serializeMessageReport(report, "json");
    expect(text.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(text) as { module: string; risk: { level: string } };
    expect(parsed.module).toBe("message-check");
    expect(parsed.risk.level).toBe("high");
  });

  it("produces Markdown with the message report title and exactly one trailing newline", () => {
    const text = serializeMessageReport(report, "markdown");
    expect(text.endsWith("\n")).toBe(true);
    expect(text.endsWith("\n\n")).toBe(false);
    expect(text).toContain("# 骗术雷达 · 可疑信息鉴别报告");
    expect(text).toContain("风险指数 100/100");
  });
});
