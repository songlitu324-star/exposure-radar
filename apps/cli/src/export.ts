import path from "node:path";
import {
  messageReportToMarkdown,
  reportToMarkdown,
  type MessageReport,
  type Report
} from "@exposure-radar/core";

export type OutputFormat = "human" | "json" | "markdown";

export interface OutputFlags {
  json?: boolean;
  md?: boolean;
  out?: string;
}

export class OutputFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OutputFormatError";
  }
}

/**
 * 决定输出格式。
 * - --out 的 .json / .md 扩展名优先决定文件格式；与另一个格式标志冲突时直接报错。
 * - 扩展名无法判断时，必须显式给出 --json 或 --md，否则报错（不猜测）。
 */
export function resolveOutputFormat(flags: OutputFlags): OutputFormat {
  if (flags.json && flags.md) {
    throw new OutputFormatError("--json 与 --md 不能同时使用。");
  }

  if (flags.out !== undefined) {
    const out = flags.out.trim();
    if (!out) throw new OutputFormatError("--out 需要提供输出文件路径。");
    const ext = path.extname(out).toLowerCase();

    if (ext === ".json") {
      if (flags.md) throw new OutputFormatError("参数冲突：--out 指向 .json 文件，但同时指定了 --md。");
      return "json";
    }
    if (ext === ".md") {
      if (flags.json) throw new OutputFormatError("参数冲突：--out 指向 .md 文件，但同时指定了 --json。");
      return "markdown";
    }
    if (flags.json) return "json";
    if (flags.md) return "markdown";
    throw new OutputFormatError(
      "无法从 --out 文件扩展名判断输出格式。请使用 .json 或 .md 文件，或同时指定 --json 或 --md。"
    );
  }

  if (flags.json) return "json";
  if (flags.md) return "markdown";
  return "human";
}

/** JSON 与 Markdown 的纯内容序列化；stdout 只应写入这里的返回值或终端渲染结果。 */
export function serializeReport(report: Report, format: Exclude<OutputFormat, "human">): string {
  if (format === "json") {
    return `${JSON.stringify(report, null, 2)}\n`;
  }
  return `${reportToMarkdown(report).replace(/\s+$/u, "")}\n`;
}

export function serializeMessageReport(
  report: MessageReport,
  format: Exclude<OutputFormat, "human">
): string {
  if (format === "json") {
    return `${JSON.stringify(report, null, 2)}\n`;
  }
  return `${messageReportToMarkdown(report).replace(/\s+$/u, "")}\n`;
}
