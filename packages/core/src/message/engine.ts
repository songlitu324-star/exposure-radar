import { InputValidationError } from "../mask";
import { MESSAGE_RULES } from "./rules";
import { messageReportSchema, type MessageAction, type MessageCategory, type MessageFinding, type MessageLink, type MessageReport, type MessageRiskLevel } from "./schema";
import { analyzeLinks, type LinkAnalysis } from "./url";
import { MESSAGE_SCHEMA_VERSION, MESSAGE_DISCLAIMER, MESSAGE_TEXT_MAX_CHARS, claimedIdentitySchema, messageChannelSchema } from "./schema";

export interface MessageCheckInput {
  text: string;
  channel?: string;
  claimedIdentity?: string;
}

export interface MessageScanOptions {
  now?: () => Date;
  id?: string;
  demo?: boolean;
}

const WARNING_PREFIX = /(?:请勿|切勿|不要|别|勿|千万(?:不要|别)?|不得|不能)\s*$/;
const CREDENTIAL_WORDS = /(?:验证码|动态码|校验码|短信码|密码)/;

function cleanExcerpt(value: string, maxLength = 76): string {
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength)}…` : cleaned;
}

function effectiveLength(text: string): number {
  return text.replace(/[\s\p{P}\p{S}]+/gu, "").length;
}

function ruleGuard(ruleId: string, text: string, matchStart: number, matchEnd: number, excerpt: string): boolean {
  const before = text.slice(Math.max(0, matchStart - 10), matchStart);
  const around = text.slice(Math.max(0, matchStart - 10), Math.min(text.length, matchEnd + 14));

  if (ruleId === "script-secrecy") {
    // Do not turn good advice ("don't tell anyone your verification code") into a scam signal.
    return CREDENTIAL_WORDS.test(around);
  }
  if (ruleId === "impersonation-authority" || ruleId === "script-prize") {
    // Some authority/prize rules are weak enough to appear in warnings; keep the
    // guard narrow to the credential/money rules where false positives matter most.
    return false;
  }
  if (WARNING_PREFIX.test(before) && !/^(?:请勿|切勿|不要|别|勿|千万|不得|不能)/.test(excerpt.trim())) {
    return true;
  }
  return false;
}

function buildActions(findings: MessageFinding[], links: MessageLink[]): MessageReport["actions"] {
  const hasCategory = (category: MessageCategory): boolean => findings.some((item) => item.category === category);
  const hasRule = (id: string): boolean => findings.some((item) => item.id === id);
  const flaggedLinks = links.filter((item) => item.risk !== "none" || item.flags.length > 0);
  const stop: MessageAction[] = [];
  const verify: MessageAction[] = [];
  const pushUnique = (list: MessageAction[], item: MessageAction): void => {
    if (!list.some((existing) => existing.id === item.id)) list.push(item);
  };

  if (findings.length === 0) {
    pushUnique(stop, {
      id: "stop-unverified",
      title: "先不要按消息指引操作",
      detail: "不要仅凭这条消息点击链接、转账或提供个人信息；如果对方催促或威胁，先停下来。"
    });
    if (links.length > 0) {
      pushUnique(stop, {
        id: "stop-open-links",
        title: "不要点击消息里的链接",
        detail: "链接可能跳转到仿冒页面或下载不明程序；确需办理业务时，请自己打开官方 App 或输入官方网址。"
      });
    }
  } else {
    if (hasCategory("credential") || hasRule("credential-code") || hasRule("credential-password")) {
      pushUnique(stop, {
        id: "stop-credentials",
        title: "不要提供验证码、密码或银行卡信息",
        detail: "短信验证码等同于一次性密码。任何人索要验证码、密码、身份证或银行卡信息，都应拒绝。"
      });
    }
    if (hasCategory("money")) {
      pushUnique(stop, {
        id: "stop-money",
        title: "不要转账、付款或垫付任何资金",
        detail: "无论对方说是保证金、解冻费、手续费、刷流水还是帮忙代付，都先停止操作。"
      });
    }
    if (flaggedLinks.length > 0 || hasCategory("link")) {
      pushUnique(stop, {
        id: "stop-open-links",
        title: "不要点击链接或扫描不明二维码",
        detail: "不要填写页面里的银行卡号、密码或验证码；确需办理业务时，请自己打开官方 App 或输入官方网址。"
      });
    }
    if (hasRule("impersonation-screen-share")) {
      pushUnique(stop, {
        id: "stop-screen-share",
        title: "不要开启屏幕共享或远程控制",
        detail: "不要安装对方指定的会议、远程或“安全”软件。已经安装的，先断开共享并卸载。"
      });
    }
    if (hasRule("script-secrecy")) {
      pushUnique(stop, {
        id: "stop-secrecy",
        title: "不要因为“保密”而瞒着家人",
        detail: "对方越要求你保密、不要挂电话或不要告诉警察，越应立刻停下并告诉可信任的人。"
      });
    }
    if (hasRule("impersonation-acquaintance")) {
      pushUnique(stop, {
        id: "stop-unverified-transfer",
        title: "不要在未核实前帮对方转账",
        detail: "不要只凭新号码或文字消息相信对方是熟人、领导；先通过原来保存的号码或当面核实。"
      });
    }
    if (stop.length === 0) {
      pushUnique(stop, {
        id: "stop-default",
        title: "先停下来，不要按对方要求做",
        detail: "先不要点击链接、不要回复、不要转账或提供任何敏感信息。"
      });
    }
  }

  if (hasRule("impersonation-authority") || hasRule("impersonation-safe-account")) {
    pushUnique(verify, {
      id: "verify-authority",
      title: "挂断电话，自行拨打 110 或前往派出所核实",
      detail:
        "公检法不会通过短信、聊天软件办案，也没有“安全账户”。不要拨打对方提供的“警官”或“专线”号码。"
    });
  }
  if (flaggedLinks.length > 0 || hasRule("script-refund") || hasRule("credential-password")) {
    pushUnique(verify, {
      id: "verify-official",
      title: "只通过官方 App 或自行找到的官方渠道核实",
      detail:
        "不要使用消息里的链接、二维码或电话号码。可以查看银行卡背面的客服电话、官方 App 内的客服入口，或自己输入官方网址。"
    });
  }
  if (hasRule("impersonation-acquaintance")) {
    pushUnique(verify, {
      id: "verify-person",
      title: "用原来保存的号码或当面确认",
      detail: "不要只凭这条消息相信“新号”身份；先打电话或视频确认，确认前不要转账。"
    });
  }
  if (hasRule("money-task-rebate") || hasRule("money-investment") || hasRule("money-loan")) {
    pushUnique(verify, {
      id: "verify-money-opportunity",
      title: "对“先交钱 / 高回报 / 秒放款”说不",
      detail: "正规兼职、投资和贷款不会要求先垫付、刷流水或交纳解冻费；任何高回报承诺都值得怀疑。"
    });
  }
  if (verify.length === 0) {
    pushUnique(verify, {
      id: "verify-independent",
      title: "通过官方渠道独立核实",
      detail: "不要回拨消息里的号码，也不要通过对方提供的链接或二维码核实；自己打开官方 App 或搜索官网。"
    });
  }
  pushUnique(verify, {
    id: "verify-trusted-person",
    title: "把情况告诉可信任的人",
    detail: "把消息给家人、朋友或同事看看，听听第二意见；拿不准时可拨打 96110 反诈专线咨询，或到就近银行网点、派出所询问。"
  });

  const emergency: MessageAction[] = [
    {
      id: "emergency-stop-loss",
      title: "已经转账或泄露验证码？立即拨打 110 并联系银行",
      detail: "尽快拨打 110，并联系银行官方客服申请止付、挂失或冻结账户，争取止损时间。不要相信对方“再转一笔就能退款”的说法。"
    },
    {
      id: "emergency-evidence",
      title: "保存聊天、转账和链接证据",
      detail: "不要删除聊天记录、短信、好友信息或转账凭证；记录对方账号、时间、金额和电话，不要继续与对方联系。"
    },
    {
      id: "emergency-report",
      title: "通过官方渠道举报并加固账号",
      detail: "可以通过国家反诈中心 App 或 96110 举报；如果个人信息或密码已泄露，尽快修改重要账号密码并开启两步验证。"
    }
  ];

  return { stop, verify, emergency };
}

function riskLabel(level: MessageRiskLevel): string {
  switch (level) {
    case "high":
      return "高度可疑";
    case "medium":
      return "存在可疑点";
    case "low":
      return "暂未发现明显特征";
    default:
      return "信息不足";
  }
}

function uniqueLinks(links: LinkAnalysis[]): MessageLink[] {
  return links.map((item) => ({
    domain: item.domain,
    reserved: item.reserved,
    risk: item.reserved && item.score === 0 ? "none" : item.risk,
    flags: item.flags.slice(0, 8)
  }));
}

export function analyzeMessage(input: MessageCheckInput, options: MessageScanOptions = {}): MessageReport {
  if (!input || typeof input.text !== "string") {
    throw new InputValidationError("请粘贴要鉴别的消息原文。");
  }
  const text = input.text.trim();
  if (!text) {
    throw new InputValidationError("请粘贴要鉴别的消息原文。");
  }
  if (text.length > MESSAGE_TEXT_MAX_CHARS) {
    throw new InputValidationError(`消息过长，请控制在 ${MESSAGE_TEXT_MAX_CHARS} 个字符以内。`);
  }
  const channelResult = messageChannelSchema.safeParse(input.channel ?? "unknown");
  if (!channelResult.success) {
    throw new InputValidationError("消息来源渠道无效。");
  }
  const identityResult = claimedIdentitySchema.safeParse(input.claimedIdentity ?? "unknown");
  if (!identityResult.success) {
    throw new InputValidationError("对方自称身份无效。");
  }

  const findings: MessageFinding[] = [];
  for (const rule of MESSAGE_RULES) {
    const evidence: string[] = [];
    for (const source of rule.patterns) {
      const flags = source.flags.includes("g") ? source.flags : `${source.flags}g`;
      const regex = new RegExp(source.source, flags);
      for (const match of text.matchAll(regex)) {
        const start = match.index ?? 0;
        const end = start + match[0].length;
        if (ruleGuard(rule.id, text, start, end, match[0])) continue;
        const excerpt = cleanExcerpt(match[0]);
        if (excerpt && !evidence.includes(excerpt)) evidence.push(excerpt);
        if (evidence.length >= 4) break;
      }
      if (evidence.length >= 4) break;
    }
    if (evidence.length > 0) {
      findings.push({
        id: rule.id,
        category: rule.category,
        severity: rule.severity,
        title: rule.title,
        summary: rule.summary,
        score: rule.score,
        evidence: evidence.slice(0, 4)
      });
    }
  }

  const analyzedLinks = analyzeLinks(text);
  const links = uniqueLinks(analyzedLinks);
  for (const link of analyzedLinks) {
    if (link.score <= 0) continue;
    const severity = link.risk === "high" ? "high" : link.risk === "medium" ? "medium" : "low";
    findings.push({
      id: `link-${link.domain.replace(/[^a-z0-9.-]/gi, "-")}`,
      category: "link",
      severity,
      title: `可疑链接：${link.domain}`,
      summary: `静态检查发现：${link.flags.join("；")}。工具没有访问该链接，也不会验证页面内容。`,
      score: link.score,
      evidence: [cleanExcerpt(link.defanged, 110)]
    });
  }

  findings.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const rawScore = findings.reduce((sum, item) => sum + item.score, 0);
  const meaningful = effectiveLength(text);
  let level: MessageRiskLevel;
  let value: number | null;
  if (findings.length === 0 && meaningful < 12) {
    level = "unknown";
    value = null;
  } else {
    value = Math.min(100, rawScore);
    level = rawScore >= 60 ? "high" : rawScore >= 16 ? "medium" : "low";
  }
  const topFinding = findings[0];
  const topTitles = findings.slice(0, 3).map((item) => item.title);
  let headline: string;
  let explanation: string;
  if (level === "unknown") {
    headline = "信息不足，无法判断";
    explanation = "消息太短或有效内容不足，无法可靠判断。请提供完整原文；不要因为无法判断就轻信对方。";
  } else if (level === "high") {
    headline = `高度可疑：${topFinding.title}`;
    explanation = `这条消息命中了多项典型诈骗特征（${topTitles.join("、")}）。请先停止操作，不要点击、转账或透露验证码，并通过官方渠道核实。`;
  } else if (level === "medium") {
    headline = `存在可疑点：${topFinding.title}`;
    explanation = `发现 ${findings.length} 项可疑信号。先不要按对方要求操作，通过你自行找到的官方渠道核实。`;
  } else if (findings.length > 0) {
    headline = `暂未发现明显特征（命中 ${findings.length} 项弱信号）`;
    explanation = "仅命中少量弱信号，未达到“存在可疑点”的阈值；如消息涉及资金、验证码或个人信息，仍建议通过官方渠道核实。";
  } else {
    headline = "暂未发现明显特征";
    explanation = "在本地规则范围内未发现明显诈骗特征，但这不等于消息一定安全；若涉及转账、验证码或个人信息，仍请通过官方渠道核实。";
  }

  const report = {
    schemaVersion: MESSAGE_SCHEMA_VERSION,
    module: "message-check" as const,
    id: options.id ?? globalThis.crypto.randomUUID(),
    generatedAt: (options.now?.() ?? new Date()).toISOString(),
    demo: options.demo ?? false,
    textLength: text.length,
    context: {
      channel: channelResult.data,
      claimedIdentity: identityResult.data
    },
    risk: {
      value,
      level,
      label: riskLabel(level),
      headline,
      explanation
    },
    findings,
    links,
    actions: buildActions(findings, links),
    disclaimer: MESSAGE_DISCLAIMER,
    ai: null
  };
  return messageReportSchema.parse(report);
}
