import { z } from "zod";

export const MESSAGE_SCHEMA_VERSION = "0.2";
export const MESSAGE_TEXT_MAX_CHARS = 5000;

export const MESSAGE_DISCLAIMER =
  "本结果由本地确定性规则生成，仅用于个人自查与风险提示，不代表官方认定，也不能保证消息绝对安全。";

export const messageRiskLevelSchema = z.enum(["high", "medium", "low", "unknown"]);
export type MessageRiskLevel = z.infer<typeof messageRiskLevelSchema>;

export const messageCategorySchema = z.enum([
  "impersonation",
  "credential",
  "money",
  "link",
  "script",
  "urgency"
]);
export type MessageCategory = z.infer<typeof messageCategorySchema>;

export const messageSeveritySchema = z.enum(["high", "medium", "low"]);
export type MessageSeverity = z.infer<typeof messageSeveritySchema>;

export const messageChannelSchema = z.enum([
  "sms",
  "wechat",
  "email",
  "phone",
  "other",
  "unknown"
]);
export type MessageChannel = z.infer<typeof messageChannelSchema>;

export const claimedIdentitySchema = z.enum([
  "unknown",
  "bank",
  "police",
  "customer_service",
  "courier",
  "friend",
  "boss",
  "investment",
  "recruiter",
  "other"
]);
export type ClaimedIdentity = z.infer<typeof claimedIdentitySchema>;

export const messageFindingSchema = z.object({
  id: z.string(),
  category: messageCategorySchema,
  severity: messageSeveritySchema,
  title: z.string(),
  summary: z.string(),
  score: z.number().int().min(0).max(100),
  evidence: z.array(z.string()).max(6)
});
export type MessageFinding = z.infer<typeof messageFindingSchema>;

export const messageLinkSchema = z.object({
  domain: z.string(),
  reserved: z.boolean(),
  risk: z.enum(["high", "medium", "low", "none"]),
  flags: z.array(z.string()).max(8)
});
export type MessageLink = z.infer<typeof messageLinkSchema>;

export const messageRiskSchema = z.object({
  value: z.number().int().min(0).max(100).nullable(),
  level: messageRiskLevelSchema,
  label: z.string(),
  headline: z.string(),
  explanation: z.string()
});
export type MessageRisk = z.infer<typeof messageRiskSchema>;

export const messageActionSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string()
});
export type MessageAction = z.infer<typeof messageActionSchema>;

export const messageActionsSchema = z.object({
  stop: z.array(messageActionSchema).min(1).max(8),
  verify: z.array(messageActionSchema).min(1).max(8),
  emergency: z.array(messageActionSchema).min(1).max(6)
});
export type MessageActions = z.infer<typeof messageActionsSchema>;

export const messageAiExplanationSchema = z.object({
  status: z.literal("ok"),
  provider: z.literal("deepseek"),
  model: z.string(),
  summary: z.string(),
  riskHighlights: z.array(z.string()).min(1).max(6),
  actionPlan: z.array(z.string()).min(1).max(8),
  generatedAt: z.string()
});
export type MessageAiExplanation = z.infer<typeof messageAiExplanationSchema>;

export const messageReportSchema = z
  .object({
    schemaVersion: z.literal(MESSAGE_SCHEMA_VERSION),
    module: z.literal("message-check"),
    id: z.string(),
    generatedAt: z.string(),
    demo: z.boolean(),
    textLength: z.number().int().min(0),
    context: z.object({
      channel: messageChannelSchema,
      claimedIdentity: claimedIdentitySchema
    }),
    risk: messageRiskSchema,
    findings: z.array(messageFindingSchema),
    links: z.array(messageLinkSchema),
    actions: messageActionsSchema,
    disclaimer: z.string(),
    ai: messageAiExplanationSchema.nullable()
  })
  .strict();
export type MessageReport = z.infer<typeof messageReportSchema>;

export const messageCheckRequestSchema = z
  .object({
    text: z.string(),
    channel: messageChannelSchema.optional(),
    claimedIdentity: claimedIdentitySchema.optional()
  })
  .strict();
export type MessageCheckRequest = z.infer<typeof messageCheckRequestSchema>;

export const messageAiRequestSchema = z
  .object({
    report: messageReportSchema,
    apiKey: z.string().max(512).optional()
  })
  .strict();
export type MessageAiRequest = z.infer<typeof messageAiRequestSchema>;
