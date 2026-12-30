import { HIGH_RISK_FIELDS, PERSONAL_INFO_FIELDS, type FieldCategory } from "./fields";
import type { ActionItem, Finding, Timeframe } from "./schema";

export interface ActionContext {
  findings: Finding[];
  fieldCategories: FieldCategory[];
  passwordPwned: boolean;
}

interface ActionDraft {
  id: string;
  title: string;
  description: string;
  steps: string[];
  timeframe: Timeframe;
  findingIds: string[];
}

/**
 * 基于本地发现生成有优先级的行动方案。始终保留基础防护动作；
 * 前三项是报告页的「优先行动」，其余按 today/week/later 的自然时间窗口展示。
 */
export function buildActionPlan(context: ActionContext): ActionItem[] {
  const { findings, fieldCategories, passwordPwned } = context;
  const breachFindingIds = findings.filter((finding) => finding.category === "breach").map((finding) => finding.id);
  const passwordFindingIds = findings
    .filter((finding) => finding.category === "password")
    .map((finding) => finding.id);
  const publicFindingIds = findings
    .filter((finding) => finding.category === "public")
    .map((finding) => finding.id);
  const allFindingIds = findings.map((finding) => finding.id);

  const hasBreach = breachFindingIds.length > 0;
  const hasPasswordField = fieldCategories.includes("password");
  const hasCredential = hasPasswordField || passwordPwned;
  const hasHighRiskField = fieldCategories.some((category) => HIGH_RISK_FIELDS.includes(category));
  const hasPersonalInfo = fieldCategories.some((category) => PERSONAL_INFO_FIELDS.includes(category));

  const drafts: ActionDraft[] = [];

  if (hasCredential) {
    drafts.push({
      id: "rotate-passwords",
      title: "更换已经泄露的密码",
      description: passwordPwned
        ? "你检测的密码已经出现在公开泄露库中。如果其他账号仍在使用相同密码，攻击者可以拿它去撞库登录。"
        : "泄露记录显示密码字段已被公开。虽然看不到具体密码，但如果其他账号还在使用相同密码，攻击者可以尝试撞库。",
      steps: [
        "优先更换邮箱、网银、支付、社交账号的密码，不要继续使用曾出现在泄露库中的密码。",
        "每个账号使用不同密码，建议至少 16 位并交给密码管理器生成。",
        "改完密码后检查账号的登录设备与恢复方式，必要时让其他设备下线。"
      ],
      timeframe: "today",
      findingIds: [...breachFindingIds, ...passwordFindingIds]
    });
  }

  if (hasBreach || passwordPwned) {
    drafts.push({
      id: "check-account-activity",
      title: "排查账号是否已被他人登录",
      description: "先确认邮箱和重要账号没有异常登录、转发规则或陌生的恢复方式；越早发现，处置成本越低。",
      steps: [
        "检查邮箱的登录设备、登录历史、自动转发与收件规则，删除不认识的项目。",
        "检查银行、支付与社交账号的最近登录记录，移除陌生设备与第三方应用授权。",
        "确认恢复邮箱、恢复手机号和安全问题仍然由你控制。"
      ],
      timeframe: "today",
      findingIds: [...breachFindingIds, ...passwordFindingIds]
    });
  }

  drafts.push({
    id: "enable-2fa",
    title: "给重要账号开启两步验证",
    description: "即使密码再次泄露，第二道验证也能挡住大多数单纯依靠密码的登录尝试。",
    steps: [
      "优先为邮箱、网银/支付、社交账号开启两步验证。",
      "优先使用通行密钥（Passkey）或认证器 App，比短信验证码更安全。",
      "保存好恢复码，不要把验证码告诉任何人（包括自称客服或公检法的人）。"
    ],
    timeframe: "today",
    findingIds: allFindingIds
  });

  if (hasBreach && (hasHighRiskField || hasCredential)) {
    drafts.push({
      id: "protect-financial",
      title: "为财务与身份信息加一道锁",
      description: "泄露信息里出现了财务、证件或密码类内容，这些信息可能被用于撞库、冒充客服或精准诈骗。",
      steps: [
        "打开银行、支付账户的交易提醒与登录提醒，发现异常立即冻结/挂失并联系官方客服。",
        "如果怀疑银行卡信息外泄，考虑更换卡片并检查近期的自动扣款与授权。",
        "不要向任何人透露验证码、网银密码或屏幕共享；自称客服/公检法的来电请挂断后自行回拨官方号码。"
      ],
      timeframe: "today",
      findingIds: breachFindingIds
    });
  }

  if (publicFindingIds.length > 0) {
    drafts.push({
      id: "review-public-profile",
      title: "清理不必要的公开资料",
      description: "公开资料本身不一定危险，但真实姓名、所在地、公司等信息会让账号更容易被关联，也方便了定制化钓鱼。",
      steps: [
        "检查 Gravatar：如果不需要公开头像/资料，移除或改为不暴露个人身份的图片。",
        "检查 GitHub 公开资料里的姓名、公司、所在地、个人网站和简介，删掉不需要长期公开的内容。",
        "搜索自己的常用昵称，看看是否还有其他公开页面把多个账号关联在一起。"
      ],
      timeframe: "week",
      findingIds: publicFindingIds
    });
  }

  if (hasBreach && hasPersonalInfo) {
    drafts.push({
      id: "guard-against-phishing",
      title: "别让泄露信息变成精准诈骗的剧本",
      description: "当对方能说出你的姓名、住址、手机号或订单信息时，很容易获得信任。请记住：知道这些信息，不等于对方是官方。",
      steps: [
        "接到“退款、理赔、账户异常、公检法”来电时，挂断并通过官方 App 或官方电话核实。",
        "和家人约定一个只有你们知道的安全暗语，用于紧急求助时确认身份。",
        "不点击陌生短信/邮件里的链接，不安装对方要求的屏幕共享或远程控制软件。"
      ],
      timeframe: "week",
      findingIds: breachFindingIds
    });
  }

  drafts.push({
    id: "adopt-password-manager",
    title: "用密码管理器告别重复密码",
    description: "密码管理器的真正价值不是“记住密码”，而是让你能为每个网站生成独一无二的长密码。",
    steps: [
      "选择一个你信任的密码管理器，先为主密码开启两步验证。",
      "从邮箱、银行、支付账号开始，把重要账号逐个换成随机生成的长密码。",
      "不要直接把新密码明文保存在浏览器笔记、聊天记录或桌面上。"
    ],
    timeframe: "week",
    findingIds: [...breachFindingIds, ...passwordFindingIds]
  });

  drafts.push({
    id: "use-email-alias",
    title: "用邮箱别名隔离不同网站",
    description: "如果每个网站都使用独立邮箱别名，一家网站泄露后你更容易知道风险来自哪里，也能减少邮箱地址被拼凑利用。",
    steps: [
      "为购物、论坛、订阅等非核心网站使用专属别名邮箱。",
      "邮箱、银行、政务等重要账号保留主邮箱，并单独加强保护。",
      "收到泄露通知时，停用对应别名，而不是更换所有账号。"
    ],
    timeframe: "later",
    findingIds: breachFindingIds
  });

  drafts.push({
    id: "recheck-exposure",
    title: "把体检变成习惯",
    description: "新的泄露每天都在发生，单次体检只能反映查询时的公开数据。定期复查，才能在风险扩散前处理。",
    steps: [
      "每 3–6 个月复查一次邮箱、密码与公开资料。",
      "看到新的数据泄露新闻或收到服务商通知时，重点检查相关账号。",
      "如果再次发现暴露，先处理密码与两步验证，再考虑更换邮箱。"
    ],
    timeframe: "later",
    findingIds: []
  });

  return drafts.map((draft, index) => ({
    ...draft,
    priority: index + 1
  }));
}
