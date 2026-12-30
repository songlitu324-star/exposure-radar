import { randomUUID } from "node:crypto";
import { buildActionPlan } from "./actions";
import {
  assessBreachSeverity,
  computeBreachImpact,
  FIELD_LABELS,
  normalizeFields,
  type FieldCategory
} from "./fields";
import {
  InputValidationError,
  isValidEmail,
  isValidGitHubUsername,
  maskEmail,
  maskUsername,
  MAX_USERNAMES,
  sanitizeExternalText
} from "./mask";
import { checkGitHub, type GitHubData } from "./providers/github";
import { checkGravatar, type GravatarData } from "./providers/gravatar";
import { checkHibp, type HibpData } from "./providers/hibp";
import { checkLeakCheck, type LeakCheckData } from "./providers/leakcheck";
import { checkPwnedPassword, type PwnedPasswordData } from "./providers/pwnedpasswords";
import type { ProviderOutcome, RequestOptions } from "./providers/types";
import { checkXposedOrNot, type XposedOrNotData } from "./providers/xposedornot";
import {
  DISCLAIMER,
  reportSchema,
  SCHEMA_VERSION,
  type DataQuality,
  type Evidence,
  type Finding,
  type PasswordStatus,
  type Report,
  type ReportSummary,
  type Score,
  type Severity,
  type SourceId,
  type SourceStatus
} from "./schema";

export interface ScanInput {
  email: string;
  usernames?: string[];
  password?: string;
}

export interface NormalizedScanInput {
  email: string;
  lookupEmail: string;
  usernames: string[];
  password?: string;
}

export interface ScanProviderSet {
  leakCheck: (email: string, options: RequestOptions) => Promise<ProviderOutcome<LeakCheckData>>;
  xposedOrNot: (email: string, options: RequestOptions) => Promise<ProviderOutcome<XposedOrNotData>>;
  hibp: (
    email: string,
    apiKey: string | undefined,
    options: RequestOptions
  ) => Promise<ProviderOutcome<HibpData>>;
  pwnedPasswords: (
    password: string,
    options: RequestOptions
  ) => Promise<ProviderOutcome<PwnedPasswordData>>;
  gravatar: (email: string, options: RequestOptions) => Promise<ProviderOutcome<GravatarData>>;
  github: (usernames: string[], options: RequestOptions) => Promise<ProviderOutcome<GitHubData>>;
}

export const defaultProviders: ScanProviderSet = {
  leakCheck: checkLeakCheck,
  xposedOrNot: checkXposedOrNot,
  hibp: checkHibp,
  pwnedPasswords: checkPwnedPassword,
  gravatar: checkGravatar,
  github: checkGitHub
};

export interface ScanOptions {
  hibpApiKey?: string;
  checkGravatar?: boolean;
  checkGithub?: boolean;
  providers?: Partial<ScanProviderSet>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
  id?: string;
  /** 仅供演示 fixture 使用：标记报告为虚构数据。 */
  demo?: boolean;
}

export const SOURCE_LABELS: Record<SourceId, string> = {
  leakcheck: "LeakCheck Public API",
  xposedornot: "XposedOrNot API",
  hibp: "Have I Been Pwned (HIBP)",
  pwnedpasswords: "Pwned Passwords",
  gravatar: "Gravatar",
  github: "GitHub 公开资料"
};

const BREACH_SOURCE_NAMES: Partial<Record<SourceId, string>> = {
  leakcheck: "LeakCheck",
  xposedornot: "XposedOrNot",
  hibp: "HIBP"
};

export function normalizeScanInput(input: ScanInput): NormalizedScanInput {
  if (!input || typeof input !== "object") {
    throw new InputValidationError("请求参数不正确。");
  }
  const rawEmail = typeof input.email === "string" ? input.email.trim() : "";
  if (!rawEmail) throw new InputValidationError("请输入邮箱地址。");
  if (rawEmail.length > 254) throw new InputValidationError("邮箱长度不能超过 254 个字符。");
  if (!isValidEmail(rawEmail)) throw new InputValidationError("邮箱格式不正确，请检查后重试。");

  const usernames: string[] = [];
  if (input.usernames !== undefined) {
    if (!Array.isArray(input.usernames)) {
      throw new InputValidationError("GitHub 用户名格式不正确。");
    }
    const seen = new Set<string>();
    for (const item of input.usernames) {
      if (typeof item !== "string") {
        throw new InputValidationError("GitHub 用户名格式不正确。");
      }
      const trimmed = item.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      if (!isValidGitHubUsername(trimmed)) {
        throw new InputValidationError(
          "GitHub 用户名只能包含字母、数字和连字符，且不能以连字符开头或结尾（最长 39 个字符）。"
        );
      }
      seen.add(key);
      usernames.push(trimmed);
    }
    if (usernames.length > MAX_USERNAMES) {
      throw new InputValidationError(`最多填写 ${MAX_USERNAMES} 个 GitHub 用户名。`);
    }
  }

  let password: string | undefined;
  if (input.password !== undefined) {
    if (typeof input.password !== "string") {
      throw new InputValidationError("待检测密码格式不正确。");
    }
    if (input.password.length > 1024) {
      throw new InputValidationError("待检测密码过长（最多 1024 个字符）。");
    }
    if (input.password.length > 0) password = input.password;
  }

  return {
    email: rawEmail,
    lookupEmail: rawEmail.toLowerCase(),
    usernames,
    ...(password !== undefined ? { password } : {})
  };
}

interface Executed<T> {
  source: SourceStatus;
  data?: T;
}

async function timed<T>(
  id: SourceId,
  label: string,
  fn: () => Promise<ProviderOutcome<T>>
): Promise<Executed<T>> {
  const started = Date.now();
  try {
    const outcome = await fn();
    const source: SourceStatus = {
      id,
      label,
      status: outcome.status,
      message:
        sanitizeExternalText(outcome.message, 400) || `${label} 返回了空状态。`,
      durationMs: Math.max(0, Date.now() - started),
      ...(outcome.attribution ? { attribution: outcome.attribution } : {})
    };
    return {
      source,
      ...(outcome.data !== undefined ? { data: outcome.data } : {})
    };
  } catch {
    return {
      source: {
        id,
        label,
        status: "error",
        message: `${label} 查询过程中出现意外错误。`,
        durationMs: Math.max(0, Date.now() - started)
      }
    };
  }
}

function skipSource<T>(id: SourceId, label: string, message: string): Executed<T> {
  return {
    source: { id, label, status: "skipped", message }
  };
}

function formatNumber(value: number): string {
  return value.toLocaleString("zh-CN");
}

function dedupeSourceIds(values: SourceId[]): SourceId[] {
  return [...new Set(values)];
}

/**
 * 执行一次本地体检：并行查询已启用的数据源，全部评分/行动/脱敏均在本地完成。
 * 报告里只包含打码后的主体信息；原始输入只存在于本次函数调用的内存中。
 * 所有上游失败都会反映在 sources/dataQuality 中，不会伪造成功。
 */
export async function performScan(input: ScanInput, options: ScanOptions = {}): Promise<Report> {
  const normalized = normalizeScanInput(input);
  const providers: ScanProviderSet = { ...defaultProviders, ...(options.providers ?? {}) };
  const requestOptions: RequestOptions = {
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs
  };
  const hibpKey = options.hibpApiKey?.trim() || undefined;

  const leakCheckTask = timed("leakcheck", SOURCE_LABELS.leakcheck, () =>
    providers.leakCheck(normalized.lookupEmail, requestOptions)
  );
  const xposedTask = timed("xposedornot", SOURCE_LABELS.xposedornot, () =>
    providers.xposedOrNot(normalized.lookupEmail, requestOptions)
  );
  const hibpTask: Promise<Executed<HibpData>> = hibpKey
    ? timed("hibp", SOURCE_LABELS.hibp, () =>
        providers.hibp(normalized.lookupEmail, hibpKey, requestOptions)
      )
    : Promise.resolve(
        skipSource("hibp", SOURCE_LABELS.hibp, "未提供 HIBP API Key，已跳过（可选增强数据源）。")
      );
  const pwnedTask: Promise<Executed<PwnedPasswordData>> =
    normalized.password !== undefined
      ? timed("pwnedpasswords", SOURCE_LABELS.pwnedpasswords, () =>
          providers.pwnedPasswords(normalized.password as string, requestOptions)
        )
      : Promise.resolve(skipSource("pwnedpasswords", SOURCE_LABELS.pwnedpasswords, "未输入待检测密码，已跳过。"));
  const gravatarTask: Promise<Executed<GravatarData>> =
    options.checkGravatar === false
      ? Promise.resolve(skipSource("gravatar", SOURCE_LABELS.gravatar, "已关闭 Gravatar 公开资料检查，已跳过。"))
      : timed("gravatar", SOURCE_LABELS.gravatar, () =>
          providers.gravatar(normalized.lookupEmail, requestOptions)
        );
  const githubTask: Promise<Executed<GitHubData>> =
    options.checkGithub === false
      ? Promise.resolve(skipSource("github", SOURCE_LABELS.github, "已关闭 GitHub 公开资料检查，已跳过。"))
      : normalized.usernames.length === 0
        ? Promise.resolve(skipSource("github", SOURCE_LABELS.github, "未提供 GitHub 用户名，已跳过。"))
        : timed("github", SOURCE_LABELS.github, () =>
            providers.github(normalized.usernames, requestOptions)
          );

  const [leakCheck, xposed, hibp, pwned, gravatar, github] = await Promise.all([
    leakCheckTask,
    xposedTask,
    hibpTask,
    pwnedTask,
    gravatarTask,
    githubTask
  ]);

  const leak = leakCheck.data;
  const xposedData = xposed.data;
  const hibpData = hibp.data;
  const pwnedData = pwned.data;
  const gravatarData = gravatar.data;
  const githubData = github.data;

  const rawFields: string[] = [
    ...(leak?.fields ?? []),
    ...(hibpData?.breaches.flatMap((breach) => breach.dataClasses) ?? [])
  ];
  const fieldCategories: FieldCategory[] = normalizeFields(rawFields);

  const sourceNames = new Map<string, string>();
  const addSourceName = (raw: string): void => {
    const clean = sanitizeExternalText(raw, 80);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!sourceNames.has(key)) sourceNames.set(key, clean);
  };
  for (const source of leak?.sources ?? []) addSourceName(source.name);
  for (const breach of xposedData?.breaches ?? []) addSourceName(breach);
  for (const breach of hibpData?.breaches ?? []) addSourceName(breach.title || breach.name);

  const uniqueSourceCount = Math.max(
    sourceNames.size,
    leak?.totalSources ?? 0,
    xposedData?.breaches.length ?? 0,
    hibpData?.breaches.length ?? 0
  );
  const breachSourceNames = [...sourceNames.values()];
  const leakFound = leak?.found ?? null;
  const breachRecords: number | null = leakFound;

  const breachSourceIds: SourceId[] = [];
  if (leak && (leak.found > 0 || leak.fields.length > 0 || leak.totalSources > 0)) {
    breachSourceIds.push("leakcheck");
  }
  if (xposedData && xposedData.breaches.length > 0) breachSourceIds.push("xposedornot");
  if (hibpData && hibpData.breaches.length > 0) breachSourceIds.push("hibp");
  const contributingBreachSources = dedupeSourceIds(breachSourceIds);

  const baseFindings: Finding[] = [];

  if (fieldCategories.length > 0 || uniqueSourceCount > 0 || contributingBreachSources.length > 0) {
    const topNames = breachSourceNames.slice(0, 5);
    const nameSummary = topNames.length > 0
      ? `（${topNames.join("、")}${uniqueSourceCount > topNames.length ? " 等" : ""}）`
      : "";
    const lead =
      leak && leak.found > 0
        ? `在公开泄露索引中发现 ${formatNumber(leak.found)} 条相关记录`
        : "发现了公开泄露信号";
    const typeSummary =
      fieldCategories.length > 0 ? `、${fieldCategories.length} 类信息` : "";
    const sensitiveLabels = fieldCategories
      .filter((category) =>
        ["password", "financial", "government", "phone", "address", "dob", "identity"].includes(category)
      )
      .map((category) => FIELD_LABELS[category]);
    const sensitiveSentence =
      sensitiveLabels.length > 0
        ? `其中包括${sensitiveLabels.slice(0, 3).join("、")}等敏感信息。`
        : "暂未从来源获取到具体的字段类别，建议优先保护账号安全。";

    const evidence: Evidence[] = [];
    if (uniqueSourceCount > 0) {
      evidence.push({
        label: "泄露来源",
        value: `${uniqueSourceCount} 个${nameSummary}`
      });
    }
    if (leak) {
      evidence.push({
        label: "LeakCheck 记录数",
        value: `${formatNumber(leak.found)} 条（记录数不等同于独立泄露事件数）`
      });
    }
    if (fieldCategories.length > 0) {
      evidence.push({
        label: "暴露信息类型",
        value: fieldCategories.map((category) => FIELD_LABELS[category]).join("、")
      });
    }
    const providerNames = contributingBreachSources
      .map((id) => BREACH_SOURCE_NAMES[id])
      .filter((name): name is string => Boolean(name));
    if (providerNames.length > 0) {
      evidence.push({ label: "确认来源", value: providerNames.join("、") });
    }

    baseFindings.push({
      id: "breach-exposure",
      category: "breach",
      severity: assessBreachSeverity(fieldCategories, uniqueSourceCount),
      title: "发现公开泄露记录",
      summary: `${lead}，共涉及 ${uniqueSourceCount} 个公开泄露来源${typeSummary}。${sensitiveSentence}`,
      scoreImpact: computeBreachImpact(fieldCategories, uniqueSourceCount),
      evidence: evidence.map((item) => ({ ...item, value: item.value.slice(0, 800) })),
      recommendationIds: [],
      sourceIds: contributingBreachSources.length > 0 ? contributingBreachSources : (["leakcheck"] as SourceId[])
    });
  }

  if (pwnedData?.found) {
    baseFindings.push({
      id: "password-pwned",
      category: "password",
      severity: "critical",
      title: "检测的密码已出现在泄露密码库",
      summary: `你检测的密码在公开泄露密码库中出现过 ${formatNumber(pwnedData.count)} 次。如果其他账号仍在使用相同密码，攻击者可能用它尝试登录。`,
      scoreImpact: 28,
      evidence: [
        { label: "出现次数", value: `${formatNumber(pwnedData.count)} 次` },
        {
          label: "隐私保护",
          value: "仅发送 SHA-1 前 5 位，未发送或保存明文密码"
        }
      ],
      recommendationIds: [],
      sourceIds: ["pwnedpasswords"]
    });
  }

  if (gravatarData?.hasProfile) {
    baseFindings.push({
      id: "public-gravatar",
      category: "public",
      severity: "low",
      title: "邮箱关联公开的 Gravatar 资料",
      summary:
        "任何知道或猜到你的邮箱的人都可能看到与它关联的头像或公开资料。它本身不是泄露，但会增加账号被关联和定向钓鱼的风险。",
      scoreImpact: 5,
      evidence: [
        {
          label: "检测结果",
          value: "通过邮箱哈希检测到公开的 Gravatar 头像/资料（未读取或保存资料内容）"
        }
      ],
      recommendationIds: [],
      sourceIds: ["gravatar"]
    });
  }

  const profilesWithFields = (githubData?.profiles ?? []).filter(
    (profile) => profile.visibleFields.length > 0
  );
  if (profilesWithFields.length > 0) {
    const allVisibleFields = [
      ...new Set(profilesWithFields.flatMap((profile) => profile.visibleFields))
    ];
    baseFindings.push({
      id: "public-github",
      category: "public",
      severity: "low",
      title: "GitHub 公开资料透露了身份线索",
      summary: `你提供的 GitHub 用户名有公开资料，并显示了${allVisibleFields.join("、")}等字段。请确认这些信息是你愿意长期公开的。`,
      scoreImpact: Math.min(8, 4 + 2 * (profilesWithFields.length - 1)),
      evidence: profilesWithFields.map((profile) => ({
        label: `账号 ${profile.usernameMasked}`,
        value: `公开字段：${profile.visibleFields.join("、")}`
      })),
      recommendationIds: [],
      sourceIds: ["github"]
    });
  }

  const passwordPwned = pwnedData?.found === true;
  const actionPlan = buildActionPlan({
    findings: baseFindings,
    fieldCategories,
    passwordPwned
  });

  const recommendationMap = new Map<string, string[]>();
  for (const action of actionPlan) {
    for (const findingId of action.findingIds) {
      const current = recommendationMap.get(findingId) ?? [];
      if (!current.includes(action.id)) current.push(action.id);
      recommendationMap.set(findingId, current);
    }
  }
  const findings: Finding[] = baseFindings.map((finding) => ({
    ...finding,
    recommendationIds: recommendationMap.get(finding.id) ?? []
  }));

  const allSources: SourceStatus[] = [
    leakCheck.source,
    xposed.source,
    hibp.source,
    pwned.source,
    gravatar.source,
    github.source
  ];

  const emailSources: SourceStatus[] = [
    leakCheck.source,
    xposed.source,
    ...(hibp.source.status === "skipped" ? [] : [hibp.source])
  ];
  const emailAvailable = emailSources.some(
    (source) => source.status === "ok" || source.status === "empty"
  );

  let dataQuality: DataQuality;
  if (!emailAvailable) {
    dataQuality = {
      status: "unavailable",
      message: "核心邮箱泄露数据源均不可用，无法评估邮箱暴露情况；可稍后重试。"
    };
  } else {
    const problems = allSources.filter(
      (source) =>
        source.status === "error" || source.status === "unavailable" || source.status === "partial"
    );
    if (problems.length > 0) {
      dataQuality = {
        status: "partial",
        message: `部分数据源未能完成查询，结果可能不完整：${problems
          .map((source) => source.label)
          .join("、")}。`
      };
    } else {
      dataQuality = { status: "complete" };
    }
  }

  let passwordStatus: PasswordStatus;
  if (pwnedData) {
    passwordStatus = pwnedData.found ? "pwned" : "not_pwned";
  } else if (pwned.source.status === "skipped") {
    passwordStatus = "not_checked";
  } else {
    passwordStatus = "unavailable";
  }

  let score: Score;
  if (!emailAvailable) {
    score = {
      value: null,
      level: "unknown",
      label: "无法评估",
      explanation:
        "核心邮箱泄露数据源均不可用，本次无法给出完整的暴露指数；下方已成功获取的密码与公开资料结果仍可供参考。"
    };
  } else {
    const value = Math.min(
      100,
      Math.max(0, findings.reduce((sum, finding) => sum + finding.scoreImpact, 0))
    );
    if (value <= 19) {
      score = {
        value,
        level: "low",
        label: "较低",
        explanation:
          "基于本次可用的公开数据源，暂未发现需要立即处理的暴露信号。保持基础防护并定期复检即可。"
      };
    } else if (value <= 44) {
      score = {
        value,
        level: "medium",
        label: "中等",
        explanation: "发现了一些暴露信号，整体风险可控但值得处理。按下面的优先级逐项加固。"
      };
    } else if (value <= 69) {
      score = {
        value,
        level: "high",
        label: "较高",
        explanation:
          "发现了多项需要尽快处理的暴露信号。建议优先处理凭证与账号安全，再清理公开资料。"
      };
    } else {
      score = {
        value,
        level: "critical",
        label: "严重",
        explanation:
          "发现了高风险暴露信号，其中包含高度敏感的信息。建议今天就按优先级处理。"
      };
    }
  }

  const severityRank: Record<Severity, number> = {
    info: 0,
    low: 1,
    medium: 2,
    high: 3,
    critical: 4
  };
  const highestSeverity = findings.reduce<Severity>((highest, finding) => {
    return severityRank[finding.severity] > severityRank[highest] ? finding.severity : highest;
  }, "info");

  let headline: string;
  if (!emailAvailable) {
    headline = "核心邮箱数据源不可用，本次体检不完整";
  } else if (findings.length === 0) {
    headline = "暂未发现已知的暴露信号";
  } else if (highestSeverity === "critical") {
    headline = "发现了需要立即处理的暴露信号";
  } else if (highestSeverity === "high") {
    headline = "发现了需要尽快处理的暴露信号";
  } else if (highestSeverity === "medium") {
    headline = "发现了一些值得处理的暴露信号";
  } else {
    headline = "发现少量低风险信号";
  }

  const publicProfiles =
    (gravatarData?.hasProfile ? 1 : 0) + (githubData?.profiles.length ?? 0);
  const summary: ReportSummary = {
    breachSources: uniqueSourceCount,
    breachRecords,
    exposedFieldTypes: fieldCategories.length,
    passwordStatus,
    publicProfiles
  };

  const generatedAt = (options.now ? options.now() : new Date()).toISOString();
  const report: Report = {
    schemaVersion: SCHEMA_VERSION,
    id: options.id?.trim() || randomUUID(),
    generatedAt,
    demo: options.demo === true,
    subject: {
      emailMasked: maskEmail(normalized.lookupEmail),
      usernamesMasked: normalized.usernames.map((username) => maskUsername(username))
    },
    headline,
    score,
    summary,
    dataQuality,
    findings,
    actionPlan,
    sources: allSources,
    ai: null,
    disclaimer: DISCLAIMER
  };

  return reportSchema.parse(report);
}
