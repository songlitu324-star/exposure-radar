import {
  CATEGORY_LABELS,
  DATA_QUALITY_LABELS,
  formatDateTime,
  PASSWORD_STATUS_LABELS,
  SEVERITY_LABELS,
  SOURCE_STATUS_LABELS,
  TIMEFRAME_LABELS,
  type Report,
  type SourceStatusValue
} from "@exposure-radar/core";
import pc from "picocolors";
import { APP_NAME, VERSION } from "./version";

export interface RenderOptions {
  /** 只在终端摘要且输出是 TTY 时为 true；管道/重定向输出必须保持纯文本。 */
  color?: boolean;
}

type Palette = ReturnType<typeof pc.createColors>;
type Painter = (text: string) => string;

function scorePainter(c: Palette, level: Report["score"]["level"]): Painter {
  switch (level) {
    case "critical":
      return c.redBright;
    case "high":
      return c.red;
    case "medium":
      return c.yellow;
    case "low":
      return c.green;
    default:
      return c.gray;
  }
}

function severityPainter(c: Palette, severity: Report["findings"][number]["severity"]): Painter {
  switch (severity) {
    case "critical":
      return c.redBright;
    case "high":
      return c.red;
    case "medium":
      return c.yellow;
    case "low":
      return c.cyan;
    default:
      return c.gray;
  }
}

function sourcePainter(c: Palette, status: SourceStatusValue): Painter {
  switch (status) {
    case "ok":
      return c.green;
    case "empty":
    case "skipped":
      return c.gray;
    case "partial":
      return c.yellow;
    case "error":
      return c.redBright;
    default:
      return c.red;
  }
}

function sourceMark(status: SourceStatusValue): string {
  switch (status) {
    case "ok":
      return "+";
    case "empty":
      return "-";
    case "skipped":
      return "~";
    case "partial":
      return "!";
    case "error":
      return "x";
    default:
      return "?";
  }
}

const OPENING_PUNCTUATION = new Set(["（", "《", "【", "「", "『", "“", "‘"]);
const CLOSING_PUNCTUATION = new Set(["，", "。", "、", "；", "：", "！", "？", "）", "》", "】", "」", "』", "”", "’", "…"]);
const ASCII_TOKEN_CHAR = /[\x21-\x7e]/;

function tokenize(paragraph: string): string[] {
  const tokens: string[] = [];
  let word = "";
  const flush = (): void => {
    if (word) {
      tokens.push(word);
      word = "";
    }
  };
  for (const char of paragraph) {
    if (char === " " || char === "\t") {
      flush();
      tokens.push(" ");
    } else if (ASCII_TOKEN_CHAR.test(char)) {
      word += char;
    } else {
      flush();
      tokens.push(char);
    }
  }
  flush();
  return tokens;
}

function splitOverflow(result: string[], line: string, width: number): string {
  let current = line;
  while (current.length > width) {
    result.push(current.slice(0, width));
    current = current.slice(width);
  }
  return current;
}

/** 按显示宽度换行：中文逐字可断，英文单词、域名与 URL 尽量整体保留；返回不含行前缀的行。 */
function wrapContent(text: string, width: number): string[] {
  const result: string[] = [];
  const paragraphs = text.replace(/\r\n?/g, "\n").split("\n");
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      result.push("");
      continue;
    }
    let line = "";
    for (const token of tokenize(paragraph)) {
      if (token === " ") {
        if (line && line.length + 1 <= width) line += " ";
        else if (line) {
          result.push(line.trimEnd());
          line = "";
        }
        continue;
      }
      if (line && line.length + token.length > width) {
        const lastChar = line.slice(-1);
        if (OPENING_PUNCTUATION.has(lastChar)) {
          result.push(line.slice(0, -1).trimEnd());
          line = splitOverflow(result, lastChar + token, width);
        } else if (CLOSING_PUNCTUATION.has(token)) {
          // 行尾标点允许略微超出宽度，避免下一行以标点开头。
          line += token;
        } else {
          result.push(line.trimEnd());
          line = splitOverflow(result, token, width);
        }
      } else {
        line = splitOverflow(result, line + token, width);
      }
    }
    if (line.trim()) result.push(line.trimEnd());
  }
  return result.length > 0 ? result : [""];
}

/** 每行都带相同缩进（用于段落与说明）。width 是包含缩进的总宽度。 */
export function wrapPlain(text: string, width = 86, indent = ""): string[] {
  return wrapContent(text, Math.max(10, width - indent.length)).map((line) => (line ? `${indent}${line}` : ""));
}

/** 第一行与续行使用不同的悬挂缩进前缀（用于列表项）。width 是包含前缀的总宽度。 */
export function wrapLines(text: string, width: number, firstPrefix: string, nextPrefix: string): string[] {
  const prefixWidth = Math.max(firstPrefix.length, nextPrefix.length);
  return wrapContent(text, Math.max(10, width - prefixWidth)).map(
    (line, index) => `${index === 0 ? firstPrefix : nextPrefix}${line}`
  );
}

/** 生成终端摘要（非 Markdown、非 JSON）。报告中所有值均来自核心引擎的已清理字段。 */
export function renderReport(report: Report, options: RenderOptions = {}): string {
  const c = pc.createColors(Boolean(options.color));
  const lines: string[] = [];
  const paintScore = scorePainter(c, report.score.level);

  lines.push(c.bold(c.cyan(`${APP_NAME} v${VERSION} · 个人暴露面体检报告`)));
  if (report.demo) {
    lines.push(c.bold(c.yellow("【演示数据】以下内容完全虚构，不包含任何真实个人信息")));
  }
  lines.push("");
  lines.push(c.bold(report.headline));
  const scoreText = report.score.value === null ? "— / 100" : `${report.score.value} / 100`;
  lines.push(`${c.dim("风险指数")}  ${paintScore(c.bold(scoreText))} · ${paintScore(report.score.label)}`);
  lines.push(...wrapPlain(report.score.explanation, 86, "      "));
  lines.push("");
  lines.push(`${c.dim("邮箱")}  ${report.subject.emailMasked}`);
  if (report.subject.usernamesMasked.length > 0) {
    lines.push(`${c.dim("用户名")}  ${report.subject.usernamesMasked.join("、")}`);
  }
  lines.push(`${c.dim("生成时间")}  ${formatDateTime(report.generatedAt)}`);

  lines.push("");
  lines.push(c.bold("本次概览"));
  lines.push(
    `  泄露来源 ${report.summary.breachSources} 个 · 公开泄露记录 ${report.summary.breachRecords ?? "未知"} 条 · 暴露信息 ${report.summary.exposedFieldTypes} 类`
  );
  lines.push(
    `  密码状态：${PASSWORD_STATUS_LABELS[report.summary.passwordStatus]} · 公开资料 ${report.summary.publicProfiles} 处`
  );
  if (report.dataQuality.status !== "complete") {
    lines.push("");
    lines.push(
      c.yellow(
        `[数据完整性] ${DATA_QUALITY_LABELS[report.dataQuality.status]}：${report.dataQuality.message ?? "部分结果可能不完整。"}`
      )
    );
  }

  lines.push("");
  lines.push(c.bold(c.cyan("优先行动（Top 3）")));
  const topActions = report.actionPlan.slice(0, 3);
  const laterActions = report.actionPlan.slice(3);
  for (const [index, action] of topActions.entries()) {
    lines.push(
      `  [ ] ${index + 1}. ${c.bold(action.title)}  ${c.dim(`（${TIMEFRAME_LABELS[action.timeframe]}）`)}`
    );
    lines.push(...wrapPlain(action.description, 84, "        "));
    for (const step of action.steps) {
      lines.push(...wrapLines(step, 86, "        - ", "          "));
    }
  }
  if (laterActions.length > 0) {
    lines.push("");
    lines.push(c.bold("后续行动"));
    for (const action of laterActions) {
      lines.push(`  - [${TIMEFRAME_LABELS[action.timeframe]}] ${action.title}`);
    }
  }

  lines.push("");
  lines.push(c.bold(c.cyan(`体检发现（${report.findings.length}）`)));
  if (report.findings.length === 0) {
    lines.push("  暂未发现已知的暴露信号。");
  }
  for (const finding of report.findings) {
    const paintSeverity = severityPainter(c, finding.severity);
    lines.push(
      `  ${paintSeverity(`[${SEVERITY_LABELS[finding.severity]} · ${CATEGORY_LABELS[finding.category]}]`)} ${c.bold(finding.title)}  ${c.dim(`风险分 +${finding.scoreImpact}`)}`
    );
    lines.push(...wrapPlain(finding.summary, 86, "      "));
    for (const item of finding.evidence) {
      lines.push(...wrapLines(`${item.label}：${item.value}`, 86, "      · ", "        "));
    }
  }

  if (report.ai) {
    lines.push("");
    lines.push(c.bold(c.cyan(`AI 深度解读（DeepSeek · ${report.ai.model}）`)));
    lines.push(...wrapPlain(report.ai.summary, 86, "  "));
    lines.push(c.dim("  风险要点："));
    for (const highlight of report.ai.riskHighlights) {
      lines.push(...wrapLines(highlight, 86, "    - ", "      "));
    }
    lines.push(c.dim("  建议："));
    for (const suggestion of report.ai.actionPlan) {
      lines.push(...wrapLines(suggestion, 86, "    - ", "      "));
    }
  }

  lines.push("");
  lines.push(c.bold(c.cyan("数据源与完整性")));
  for (const source of report.sources) {
    const paintStatus = sourcePainter(c, source.status);
    const duration = source.durationMs !== undefined ? ` · ${source.durationMs} ms` : "";
    lines.push(
      `  ${paintStatus(`[${sourceMark(source.status)} ${SOURCE_STATUS_LABELS[source.status]}]`)} ${source.label}${c.dim(duration)}`
    );
    lines.push(...wrapPlain(source.message, 84, "      "));
    if (source.attribution) {
      lines.push(
        ...wrapPlain(
          `数据署名：${source.attribution.label}（${source.attribution.url}）`,
          84,
          "      "
        )
      );
    }
  }

  lines.push("");
  lines.push(c.dim(report.disclaimer));
  lines.push(c.dim("导出完整报告：使用 --md 或 --json；启动本地界面：exposure-radar serve"));
  return `${lines.join("\n")}\n`;
}
