import type {
  DataQualityStatus,
  FindingCategory,
  PasswordStatus,
  Severity,
  SourceStatusValue,
  Timeframe
} from "./schema";

export const SEVERITY_LABELS: Record<Severity, string> = {
  critical: "严重",
  high: "高",
  medium: "中",
  low: "低",
  info: "提示"
};

export const CATEGORY_LABELS: Record<FindingCategory, string> = {
  breach: "泄露",
  password: "密码",
  public: "公开资料"
};

export const SOURCE_STATUS_LABELS: Record<SourceStatusValue, string> = {
  ok: "正常",
  empty: "未发现",
  skipped: "已跳过",
  error: "出错",
  unavailable: "不可用",
  partial: "部分完成"
};

export const TIMEFRAME_LABELS: Record<Timeframe, string> = {
  today: "今天",
  week: "7 天内",
  later: "长期保持"
};

export const PASSWORD_STATUS_LABELS: Record<PasswordStatus, string> = {
  pwned: "已出现在泄露库",
  not_pwned: "未发现",
  not_checked: "未检查",
  unavailable: "检查失败"
};

export const DATA_QUALITY_LABELS: Record<DataQualityStatus, string> = {
  complete: "完整",
  partial: "部分完成",
  unavailable: "不可用"
};

/** 把 ISO 时间格式化为可读的本地时间；非法输入原样返回。 */
export function formatDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      ...(timeZone ? { timeZone } : {})
    }).format(date);
  } catch {
    return iso;
  }
}
