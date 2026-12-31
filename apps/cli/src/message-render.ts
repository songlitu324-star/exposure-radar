import {
  formatDateTime,
  MESSAGE_CATEGORY_LABELS,
  MESSAGE_CHANNEL_LABELS,
  MESSAGE_CLAIMED_IDENTITY_LABELS,
  MESSAGE_LINK_RISK_LABELS,
  MESSAGE_SEVERITY_LABELS,
  type MessageLink,
  type MessageReport
} from "@exposure-radar/core";
import pc from "picocolors";
import { wrapLines, wrapPlain, type RenderOptions } from "./render";
import { APP_NAME, VERSION } from "./version";

type Palette = ReturnType<typeof pc.createColors>;
type Painter = (text: string) => string;

function riskPainter(c: Palette, level: MessageReport["risk"]["level"]): Painter {
  switch (level) {
    case "high":
      return c.redBright;
    case "medium":
      return c.yellow;
    case "low":
      return c.green;
    default:
      return c.gray;
  }
}

function severityPainter(c: Palette, severity: MessageReport["findings"][number]["severity"]): Painter {
  switch (severity) {
    case "high":
      return c.red;
    case "medium":
      return c.yellow;
    default:
      return c.cyan;
  }
}

function linkRiskPainter(c: Palette, risk: MessageLink["risk"]): Painter {
  switch (risk) {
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

/** 生成终端版“骗术雷达”摘要；不访问链接，也不回显输入原文。 */
export function renderMessageReport(report: MessageReport, options: RenderOptions = {}): string {
  const c = pc.createColors(Boolean(options.color));
  const lines: string[] = [];
  const paintRisk = riskPainter(c, report.risk.level);

  lines.push(c.bold(c.cyan(`${APP_NAME} v${VERSION} · 骗术雷达 · 可疑信息鉴别报告`)));
  lines.push("");
  lines.push(c.bold(report.risk.headline));
  const scoreText = report.risk.value === null ? "— / 100" : `${report.risk.value} / 100`;
  lines.push(
    `${c.dim("风险指数")}  ${paintRisk(c.bold(scoreText))} · ${paintRisk(report.risk.label)}`
  );
  lines.push(...wrapPlain(report.risk.explanation, 86, "      "));
  lines.push("");
  lines.push(
    `${c.dim("来源渠道")}  ${MESSAGE_CHANNEL_LABELS[report.context.channel]} · ${c.dim("对方自称")}  ${MESSAGE_CLAIMED_IDENTITY_LABELS[report.context.claimedIdentity]}`
  );
  lines.push(`${c.dim("消息长度")}  ${report.textLength} 个字符`);
  lines.push(`${c.dim("生成时间")}  ${formatDateTime(report.generatedAt)}`);
  lines.push(c.dim("提示：仅分析文本与链接字面特征，不会访问链接、查询号码或账号。"));

  lines.push("");
  lines.push(c.bold(c.cyan(`可疑信号（${report.findings.length}）`)));
  if (report.findings.length === 0) {
    lines.push("  未命中内置可疑特征。");
  }
  for (const finding of report.findings) {
    const paintSeverity = severityPainter(c, finding.severity);
    lines.push(
      `  [${paintSeverity(MESSAGE_SEVERITY_LABELS[finding.severity])}] ${c.bold(finding.title)}  ${c.dim(`+${finding.score} 分 · ${MESSAGE_CATEGORY_LABELS[finding.category]}`)}`
    );
    lines.push(...wrapPlain(finding.summary, 84, "      "));
    for (const evidence of finding.evidence) {
      lines.push(...wrapLines(evidence, 86, "      · ", "        "));
    }
  }

  if (report.links.length > 0) {
    lines.push("");
    lines.push(c.bold(c.cyan(`链接静态检查（${report.links.length} 条，未访问）`)));
    for (const link of report.links) {
      const paintLink = linkRiskPainter(c, link.risk);
      const reserved = link.reserved ? "（保留示例域名，仅用于测试）" : "";
      lines.push(
        `  - [${paintLink(MESSAGE_LINK_RISK_LABELS[link.risk] ?? link.risk)}] ${c.bold(link.domain)}${c.dim(reserved)}`
      );
      if (link.flags.length > 0) {
        for (const flag of link.flags) {
          lines.push(...wrapLines(flag, 86, "      · ", "        "));
        }
      }
    }
  }

  lines.push("");
  lines.push(c.bold(c.cyan("建议行动")));
  const actionSection = (title: string, actions: MessageReport["actions"]["verify"]): void => {
    lines.push(`  ${c.bold(title)}`);
    for (const action of actions) {
      lines.push(`    - ${c.bold(action.title)}`);
      lines.push(...wrapPlain(action.detail, 84, "        "));
    }
  };
  actionSection("先停止", report.actions.stop);
  actionSection("先核实", report.actions.verify);
  actionSection("紧急情况", report.actions.emergency);

  if (report.ai) {
    lines.push("");
    lines.push(c.bold(c.cyan(`AI 鉴别解读（DeepSeek · ${report.ai.model}）`)));
    lines.push(...wrapPlain(report.ai.summary, 86, "  "));
    lines.push("  值得注意的信号：");
    for (const item of report.ai.riskHighlights) {
      lines.push(...wrapLines(item, 86, "    · ", "      "));
    }
    lines.push("  建议下一步：");
    report.ai.actionPlan.forEach((item, index) => {
      lines.push(...wrapLines(item, 86, `    ${index + 1}. `, "       "));
    });
    lines.push(c.dim("  AI 内容为可选补充解释，可能出错；请以本地规则、官方渠道与原有联系方式核实为准。"));
  }

  lines.push("");
  lines.push(c.dim("说明"));
  lines.push(...wrapPlain(report.disclaimer, 86, "  "));
  lines.push(...wrapPlain("未命中内置规则不等于绝对安全；请勿仅凭本报告向任何人转账或提供验证码。", 86, "  "));
  return `${lines.join("\n")}\n`;
}
