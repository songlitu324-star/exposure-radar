import type { ClaimedIdentity, MessageChannel } from "./schema";

export interface MessageSample {
  id: string;
  label: string;
  hint: string;
  text: string;
  channel: MessageChannel;
  claimedIdentity: ClaimedIdentity;
}

export const MESSAGE_SAMPLES: MessageSample[] = [
  {
    id: "authority",
    label: "冒充公检法",
    hint: "安全账户 · 屏幕共享",
    channel: "sms",
    claimedIdentity: "police",
    text:
      "【紧急通知】您的银行账户涉嫌一起洗钱案件，请立即联系王警官配合调查。不要告诉任何人，按要求下载会议App并开启屏幕共享，将名下资金转入安全账户接受资金清查。否则将冻结您名下所有账户并追究法律责任。"
  },
  {
    id: "bank-link",
    label: "仿冒银行链接",
    hint: "域名诱导 · 索要验证码",
    channel: "sms",
    claimedIdentity: "bank",
    text:
      "【示例银行】您的信用卡有 980 元退款待领取，请点击 http://bank-refund-login.example.invalid/verify?account=88291 填写银行卡号、密码和短信验证码，逾期将自动作废。"
  },
  {
    id: "refund",
    label: "客服退款",
    hint: "共享屏幕 · 操作手机银行",
    channel: "wechat",
    claimedIdentity: "customer_service",
    text:
      "您好，我是某电商平台客服，您购买的订单存在质量问题，可为您办理三倍退款。请下载会议 App 并开启屏幕共享，打开手机银行完成验证，我们会把退款打到您的账户。"
  },
  {
    id: "task",
    label: "刷单返利",
    hint: "先垫付 · 连环单",
    channel: "wechat",
    claimedIdentity: "recruiter",
    text:
      "轻松兼职，在家做任务日结高薪！先垫付小额资金完成刷单任务，完成后立即返还本金并支付佣金。连续做完三单即可提现。"
  },
  {
    id: "acquaintance",
    label: "冒充领导",
    hint: "换新号 · 帮忙转账",
    channel: "sms",
    claimedIdentity: "boss",
    text:
      "我是你领导，这是我新号，最近不方便接电话。现在有笔紧急款需要你先帮我转给一个客户，明天就还你，先别告诉其他人。"
  },
  {
    id: "normal-code",
    label: "正常验证码",
    hint: "低风险对照",
    channel: "sms",
    claimedIdentity: "bank",
    text: "【示例银行】验证码 482913，用于登录验证，5 分钟内有效。请勿将验证码告诉任何人。"
  },
  {
    id: "short",
    label: "信息不足",
    hint: "短消息 · 无法判断",
    channel: "sms",
    claimedIdentity: "unknown",
    text: "在吗？有空回我一下。"
  }
];

export const MESSAGE_SAMPLE_BY_ID: Record<string, MessageSample> = Object.fromEntries(
  MESSAGE_SAMPLES.map((sample) => [sample.id, sample])
);
