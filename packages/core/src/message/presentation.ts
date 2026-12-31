import type {
  ClaimedIdentity,
  MessageCategory,
  MessageChannel,
  MessageReport,
  MessageRiskLevel,
  MessageSeverity
} from "./schema";

export const MESSAGE_RISK_LABELS: Record<MessageRiskLevel, string> = {
  high: "高度可疑",
  medium: "存在可疑点",
  low: "暂未发现明显特征",
  unknown: "信息不足"
};

export const MESSAGE_SEVERITY_LABELS: Record<MessageSeverity, string> = {
  high: "高",
  medium: "中",
  low: "低"
};

export const MESSAGE_CATEGORY_LABELS: Record<MessageCategory, string> = {
  impersonation: "身份冒充",
  credential: "索要敏感信息",
  money: "资金诱导",
  link: "可疑链接",
  script: "高风险话术",
  urgency: "施压紧迫感"
};

export const MESSAGE_CHANNEL_LABELS: Record<MessageChannel, string> = {
  sms: "短信",
  wechat: "微信 / 聊天",
  email: "邮件",
  phone: "电话 / 语音转文字",
  other: "其他",
  unknown: "未说明"
};

export const MESSAGE_CLAIMED_IDENTITY_LABELS: Record<ClaimedIdentity, string> = {
  unknown: "未说明",
  bank: "银行",
  police: "公检法",
  customer_service: "客服 / 售后",
  courier: "快递 / 物流",
  friend: "朋友 / 同学",
  boss: "领导 / 老板",
  investment: "投资 / 理财",
  recruiter: "招聘 / 兼职",
  other: "其他"
};

export const MESSAGE_LINK_RISK_LABELS: Record<string, string> = {
  high: "高",
  medium: "中",
  low: "低",
  none: "未发现明显风险"
};

function wrapMarkdown(value: string, width: number, firstPrefix: string, nextPrefix: string): string {
  // Chinese text has no spaces, so a simple character budget keeps exported
  // Markdown readable without reflowing evidence into strange fragments.
  const chars = Array.from(value.replace(/\s+/g, " ").trim());
  const lines: string[] = [];
  let index = 0;
  while (index < chars.length) {
    const prefix = lines.length === 0 ? firstPrefix : nextPrefix;
    const budget = Math.max(12, width - prefix.length);
    let end = Math.min(chars.length, index + budget);
    if (end < chars.length) {
      // Prefer breaking near a space or punctuation when possible.
      for (let cursor = end; cursor > index + Math.floor(budget * 0.6); cursor -= 1) {
        if (/[\s，。；；、：！？）]/.test(chars[cursor - 1] ?? "")) {
          end = cursor;
          break;
        }
      }
    }
    lines.push(`${prefix}${chars.slice(index, end).join("")}`);
    index = end;
  }
  return lines.length > 0 ? lines.join("\n") : firstPrefix;
}

export function messageReportToMarkdown(report: MessageReport): string {
  const lines: string[] = [];
  const push = (...items: string[]): void => {
    lines.push(...items);
  };
  push(
    "# 骗术雷达 · 可疑信息鉴别报告",
    "",
    `- 生成时间：${report.generatedAt}`,
    `- 数据性质：${report.demo ? "虚构示例（演示数据）" : "本次本地分析结果"}`,
    `- 源消息长度：${report.textLength} 个字符（报告不复述原文）`,
    `- 来源渠道：${MESSAGE_CHANNEL_LABELS[report.context.channel]}；对方自称：${MESSAGE_CLAIMED_IDENTITY_LABELS[report.context.claimedIdentity]}`,
    ""
  );
  push("## 风险结论", "");
  push(`**${report.risk.label}**${report.risk.value === null ? "" : `（风险指数 ${report.risk.value}/100）`}`, "");
  push(`> ${report.risk.headline}`, ">", `> ${report.risk.explanation}`, "");
  push("> 风险指数越高越危险；“暂未发现明显特征”不等于安全保证。", "");

  push("## 命中的风险信号", "");
  if (report.findings.length === 0) {
    push("本地规则未发现明显诈骗特征。");
  } else {
    for (const finding of report.findings) {
      push(
        `### ${finding.title}`,
        "",
        `- 类别：${MESSAGE_CATEGORY_LABELS[finding.category]}；严重度：${MESSAGE_SEVERITY_LABELS[finding.severity]}；权重：+${finding.score} 分`,
        mapSummary(finding.summary)
      );
      for (const evidence of finding.evidence) {
        push(`  - 证据：${quoteInline(evidence)}`);
      }
      push("");
    }
  }
  push("");

  if (report.links.length > 0) {
    push("## 消息中的链接（仅静态检查，未访问）", "");
    push("| 域名 | 风险 | 静态发现 |", "| --- | --- | --- |");
    for (const link of report.links) {
      push(`| ${link.domain}${link.reserved ? "（保留示例域名）" : ""} | ${MESSAGE_LINK_RISK_LABELS[link.risk] ?? link.risk} | ${link.flags.join("；") || "—"} |`);
    }
    push("");
  }

  const actionSection = (title: string, actions: MessageReport["actions"]["verify"]): void => {
    push(`## ${title}`, "");
    actions.forEach((action, index) => {
      push(`${index + 1}. **${action.title}**`);
      push(mapSummary(action.detail, "   "));
    });
    push("");
  };
  actionSection("先不要做", report.actions.stop);
  actionSection("安全核实", report.actions.verify);
  actionSection("如果已经操作 / 转账", report.actions.emergency);

  if (report.ai) {
    push("## AI 辅助解读（可选，由 DeepSeek 生成）", "");
    push(`- 模型：${report.ai.model}；生成时间：${report.ai.generatedAt}`);
    push("- 说明：AI 只解释已算好的本地规则结果，不参与判定、不改变分数。");
    push("");
    push(mapSummary(report.ai.summary), "");
    push("### 值得注意的信号", "");
    for (const item of report.ai.riskHighlights) {
      push(`- ${item}`);
    }
    push("", "### AI 给出的行动建议（仅供参考）", "");
    report.ai.actionPlan.forEach((item, index) => push(`${index + 1}. ${item}`));
    push("");
  }
  push("## 报告说明", "", report.disclaimer, "");
  push("本报告由 `暴露面雷达 · 骗术雷达` 本地规则生成，不打开或访问消息中的任何链接，也不收集原文。");
  return lines.join("\n");
}

function mapSummary(text: string, indent = ""): string {
  return wrapMarkdown(text, 88, indent, indent).replace(/^\s+/, "").split("\n").join(`\n${indent}`);
}

function quoteInline(value: string): string {
  const single = value.replace(/\s+/g, " ").replace(/\|/g, "｜");
  const fence = single.includes("`") ? "``" : "`";
  return `${fence}${single}${fence}`.replace(/\n/g, " ");
}
