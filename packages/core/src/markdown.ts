import {
  CATEGORY_LABELS,
  DATA_QUALITY_LABELS,
  formatDateTime,
  PASSWORD_STATUS_LABELS,
  SEVERITY_LABELS,
  SOURCE_STATUS_LABELS,
  TIMEFRAME_LABELS
} from "./labels";
import type { ActionItem, Report } from "./schema";

function actionBlock(action: ActionItem, headingLevel: number): string[] {
  const hashes = "#".repeat(headingLevel);
  const lines: string[] = [
    `${hashes} ${action.title}`,
    "",
    `**时间窗口：** ${TIMEFRAME_LABELS[action.timeframe]} ｜ **优先级：** ${action.priority}`,
    "",
    action.description,
    ""
  ];
  for (const step of action.steps) lines.push(`- ${step}`);
  lines.push("");
  return lines;
}

function escapeTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

/** 把完整报告转成可读、可存档的 Markdown；不包含任何原始输入或密钥。 */
export function reportToMarkdown(report: Report): string {
  const lines: string[] = [];
  lines.push("# 暴露面雷达 · 体检报告", "");
  lines.push(
    `> 生成时间：${formatDateTime(report.generatedAt)}${report.demo ? " ｜ 演示数据（虚构）" : ""}`
  );
  lines.push("", `**${report.headline}**`, "");
  lines.push(`- 邮箱：\`${report.subject.emailMasked}\``);
  if (report.subject.usernamesMasked.length > 0) {
    lines.push(
      `- GitHub 用户名：${report.subject.usernamesMasked.map((name) => `\`${name}\``).join("、")}`
    );
  }
  lines.push(
    `- 暴露指数：${
      report.score.value === null ? "无法评估" : `${report.score.value}/100（${report.score.label}）`
    }`
  );
  lines.push("", report.score.explanation, "");

  lines.push("## 摘要", "");
  lines.push("| 指标 | 结果 |", "| --- | --- |");
  lines.push(`| 泄露来源 | ${report.summary.breachSources} 个 |`);
  lines.push(
    `| 公开泄露记录 | ${
      report.summary.breachRecords === null
        ? "未知"
        : `${report.summary.breachRecords.toLocaleString("zh-CN")} 条`
    } |`
  );
  lines.push(`| 暴露字段类型 | ${report.summary.exposedFieldTypes} 类 |`);
  lines.push(`| 密码检查 | ${PASSWORD_STATUS_LABELS[report.summary.passwordStatus]} |`);
  lines.push(`| 公开资料 | ${report.summary.publicProfiles} 个 |`);
  lines.push(`| 数据完整性 | ${DATA_QUALITY_LABELS[report.dataQuality.status]} |`);
  lines.push("");
  if (report.dataQuality.message) lines.push(`> 数据完整性说明：${report.dataQuality.message}`, "");

  const ordered = [...report.actionPlan].sort((a, b) => a.priority - b.priority);
  const top3 = ordered.slice(0, 3);
  const rest = ordered.slice(3);
  lines.push("## 优先行动 Top 3", "");
  top3.forEach((action, index) => {
    lines.push(...actionBlock(action, 3).map((line, lineIndex) => (lineIndex === 0 ? `${index + 1}. ${action.title}` : line)));
    if (index < top3.length - 1) lines.push("");
  });

  if (rest.length > 0) {
    const withinWeek = rest.filter((action) => action.timeframe === "today" || action.timeframe === "week");
    const later = rest.filter((action) => action.timeframe === "later");
    lines.push("## 后续计划", "");
    if (withinWeek.length > 0) {
      lines.push("### 7 天内", "");
      for (const action of withinWeek) lines.push(...actionBlock(action, 4));
    }
    if (later.length > 0) {
      lines.push("### 长期保持", "");
      for (const action of later) lines.push(...actionBlock(action, 4));
    }
  }

  lines.push("## 体检发现", "");
  if (report.findings.length === 0) {
    lines.push(
      "本次未在可访问的公开数据源中发现需要列出的暴露信号。这仅代表本次查询结果，不代表信息从未泄露。",
      ""
    );
  } else {
    for (const finding of report.findings) {
      lines.push(
        `### [${SEVERITY_LABELS[finding.severity]}] ${finding.title}`,
        "",
        `- 类别：${CATEGORY_LABELS[finding.category]} ｜ 影响分：+${finding.scoreImpact}`,
        "",
        finding.summary,
        ""
      );
      for (const item of finding.evidence) {
        lines.push(`- **${item.label}**：${item.value}`);
      }
      lines.push("");
    }
  }

  if (report.ai) {
    lines.push(
      "## AI 深度解读",
      "",
      `> 由 ${report.ai.provider}（${report.ai.model}）生成，仅供参考；检测、评分与行动优先级均由本地规则完成。`,
      "",
      report.ai.summary,
      "",
      "**风险要点**",
      ""
    );
    for (const item of report.ai.riskHighlights) lines.push(`- ${item}`);
    lines.push("", "**行动建议**", "");
    for (const item of report.ai.actionPlan) lines.push(`- ${item}`);
    lines.push("");
  }

  lines.push("## 数据源状态", "");
  lines.push("| 数据源 | 状态 | 耗时 | 说明 |", "| --- | --- | --- | --- |");
  for (const source of report.sources) {
    const duration = source.durationMs === undefined ? "—" : `${source.durationMs} ms`;
    let note = escapeTableCell(source.message);
    if (source.attribution) {
      note += `（[${escapeTableCell(source.attribution.label)}](${source.attribution.url})）`;
    }
    lines.push(
      `| ${escapeTableCell(source.label)} | ${SOURCE_STATUS_LABELS[source.status]} | ${duration} | ${note} |`
    );
  }
  lines.push("");
  lines.push("## 免责声明", "", report.disclaimer, "");
  lines.push("---", "", "由暴露面雷达 v0.2.0 生成 · 本地优先的个人暴露面自查 · MIT License");
  return `${lines.join("\n")}\n`;
}
