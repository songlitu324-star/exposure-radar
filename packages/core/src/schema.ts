import { z } from "zod";

export const SCHEMA_VERSION = "0.1" as const;

export const severitySchema = z.enum(["critical", "high", "medium", "low", "info"]);
export type Severity = z.infer<typeof severitySchema>;

export const findingCategorySchema = z.enum(["breach", "password", "public"]);
export type FindingCategory = z.infer<typeof findingCategorySchema>;

export const sourceIdSchema = z.enum([
  "leakcheck",
  "xposedornot",
  "hibp",
  "pwnedpasswords",
  "gravatar",
  "github"
]);
export type SourceId = z.infer<typeof sourceIdSchema>;

export const sourceStatusValueSchema = z.enum([
  "ok",
  "empty",
  "skipped",
  "error",
  "unavailable",
  "partial"
]);
export type SourceStatusValue = z.infer<typeof sourceStatusValueSchema>;

export const timeframeSchema = z.enum(["today", "week", "later"]);
export type Timeframe = z.infer<typeof timeframeSchema>;

export const scoreLevelSchema = z.enum(["low", "medium", "high", "critical", "unknown"]);
export type ScoreLevel = z.infer<typeof scoreLevelSchema>;

export const passwordStatusSchema = z.enum([
  "pwned",
  "not_pwned",
  "not_checked",
  "unavailable"
]);
export type PasswordStatus = z.infer<typeof passwordStatusSchema>;

export const dataQualityStatusSchema = z.enum(["complete", "partial", "unavailable"]);
export type DataQualityStatus = z.infer<typeof dataQualityStatusSchema>;

export const attributionSchema = z.object({
  label: z.string().min(1).max(80),
  url: z.string().url()
});
export type Attribution = z.infer<typeof attributionSchema>;

export const sourceStatusSchema = z.object({
  id: sourceIdSchema,
  label: z.string().min(1).max(80),
  status: sourceStatusValueSchema,
  message: z.string().min(1).max(400),
  durationMs: z.number().int().nonnegative().optional(),
  attribution: attributionSchema.optional()
});
export type SourceStatus = z.infer<typeof sourceStatusSchema>;

export const evidenceSchema = z.object({
  label: z.string().min(1).max(80),
  value: z.string().min(1).max(800)
});
export type Evidence = z.infer<typeof evidenceSchema>;

export const findingSchema = z.object({
  id: z.string().min(1).max(80),
  category: findingCategorySchema,
  severity: severitySchema,
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(800),
  scoreImpact: z.number().int().min(0).max(100),
  evidence: z.array(evidenceSchema).max(20),
  recommendationIds: z.array(z.string().min(1).max(80)).max(20),
  sourceIds: z.array(sourceIdSchema).min(1).max(6)
});
export type Finding = z.infer<typeof findingSchema>;

export const actionItemSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(500),
  steps: z.array(z.string().min(1).max(300)).min(1).max(8),
  timeframe: timeframeSchema,
  priority: z.number().int().min(1).max(20),
  findingIds: z.array(z.string().min(1).max(80)).max(20)
});
export type ActionItem = z.infer<typeof actionItemSchema>;

export const scoreSchema = z.object({
  value: z.number().int().min(0).max(100).nullable(),
  level: scoreLevelSchema,
  label: z.string().min(1).max(20),
  explanation: z.string().min(1).max(500)
});
export type Score = z.infer<typeof scoreSchema>;

export const summarySchema = z.object({
  breachSources: z.number().int().nonnegative(),
  breachRecords: z.number().int().nonnegative().nullable(),
  exposedFieldTypes: z.number().int().nonnegative(),
  passwordStatus: passwordStatusSchema,
  publicProfiles: z.number().int().nonnegative()
});
export type ReportSummary = z.infer<typeof summarySchema>;

export const dataQualitySchema = z.object({
  status: dataQualityStatusSchema,
  message: z.string().min(1).max(500).optional()
});
export type DataQuality = z.infer<typeof dataQualitySchema>;

export const aiExplanationSchema = z.object({
  status: z.literal("ok"),
  provider: z.literal("deepseek"),
  model: z.string().min(1).max(80),
  summary: z.string().min(1).max(2000),
  riskHighlights: z.array(z.string().min(1).max(500)).min(1).max(6),
  actionPlan: z.array(z.string().min(1).max(500)).min(1).max(8),
  generatedAt: z.string().min(1).max(40)
});
export type AIExplanation = z.infer<typeof aiExplanationSchema>;

export const subjectSchema = z.object({
  emailMasked: z.string().min(1).max(254),
  usernamesMasked: z.array(z.string().min(1).max(80)).max(3)
});
export type ReportSubject = z.infer<typeof subjectSchema>;

export const reportSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: z.string().min(1).max(100),
    generatedAt: z.string().min(1).max(40),
    demo: z.boolean(),
    subject: subjectSchema,
    headline: z.string().min(1).max(200),
    score: scoreSchema,
    summary: summarySchema,
    dataQuality: dataQualitySchema,
    findings: z.array(findingSchema).max(30),
    actionPlan: z.array(actionItemSchema).min(1).max(15),
    sources: z.array(sourceStatusSchema).max(12),
    ai: aiExplanationSchema.nullable(),
    disclaimer: z.string().min(1).max(600)
  })
  .strict();
export type Report = z.infer<typeof reportSchema>;

export const DISCLAIMER =
  "本报告仅基于本次可访问的公开数据源与本地规则生成，用于个人自查，不构成安全保证或法律意见。请仅查询本人或已获授权的信息。";
