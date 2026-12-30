import { sanitizeExternalText } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestJson } from "./http";
import { skipped, type ProviderOutcome, type RequestOptions } from "./types";

export interface HibpBreach {
  name: string;
  title: string;
  domain: string;
  breachDate?: string;
  pwnCount?: number;
  dataClasses: string[];
  verified?: boolean;
}

export interface HibpData {
  breaches: HibpBreach[];
  totalBreaches: number;
}

const ATTRIBUTION: Attribution = {
  label: "Have I Been Pwned",
  url: "https://haveibeenpwned.com/"
};

const ENDPOINT = "https://haveibeenpwned.com/api/v3/breachedaccount";

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : undefined;
}

function mapBreach(raw: unknown): HibpBreach | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const name = sanitizeExternalText(record.Name, 80);
  if (!name) return null;
  const title = sanitizeExternalText(record.Title, 80) || name;
  const domain = sanitizeExternalText(record.Domain, 80);
  const dataClasses = [
    ...new Set(
      toStringList(record.DataClasses)
        .map((item) => sanitizeExternalText(item, 80))
        .filter(Boolean)
    )
  ];
  const breachDate = sanitizeExternalText(record.BreachDate, 20);
  const pwnCount = toCount(record.PwnCount);
  const verified = typeof record.IsVerified === "boolean" ? record.IsVerified : undefined;
  return {
    name,
    title,
    domain,
    dataClasses,
    ...(breachDate ? { breachDate } : {}),
    ...(pwnCount !== undefined ? { pwnCount } : {}),
    ...(verified !== undefined ? { verified } : {})
  };
}

/**
 * Have I Been Pwned API v3：可选增强来源，需要 API Key。
 * 无 Key 时返回 skipped，不计为数据完整性失败。
 */
export async function checkHibp(
  email: string,
  apiKey: string | undefined,
  options: RequestOptions = {}
): Promise<ProviderOutcome<HibpData>> {
  const key = apiKey?.trim();
  if (!key) {
    return skipped<HibpData>("未提供 HIBP API Key，已跳过（可选增强数据源）。");
  }

  const url = `${ENDPOINT}/${encodeURIComponent(email.trim().toLowerCase())}?truncateResponse=false`;
  try {
    const response = await requestJson<unknown>(
      url,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          "hibp-api-key": key
        }
      },
      options
    );

    if (response.status === 404) {
      return {
        status: "empty",
        message: "未在 Have I Been Pwned 中发现该邮箱。",
        data: { breaches: [], totalBreaches: 0 },
        attribution: ATTRIBUTION
      };
    }
    if (response.status === 401) {
      return {
        status: "error",
        message: "HIBP API Key 无效或已过期，请检查 HIBP_API_KEY。",
        attribution: ATTRIBUTION
      };
    }
    if (response.status === 429) {
      return {
        status: "error",
        message: "HIBP 请求过于频繁，请稍后再试。",
        attribution: ATTRIBUTION
      };
    }
    if (!response.ok) {
      return {
        status: response.status === 403 || response.status >= 500 ? "unavailable" : "error",
        message: `HIBP 返回 HTTP ${response.status}，本次未能完成查询。`,
        attribution: ATTRIBUTION
      };
    }
    if (!Array.isArray(response.data)) {
      return {
        status: "error",
        message: "HIBP 返回了无法解析的数据。",
        attribution: ATTRIBUTION
      };
    }

    const breaches = response.data
      .map(mapBreach)
      .filter((breach): breach is HibpBreach => breach !== null);
    if (breaches.length === 0) {
      return {
        status: "empty",
        message: "未在 Have I Been Pwned 中发现该邮箱。",
        data: { breaches, totalBreaches: 0 },
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "ok",
      message: `HIBP 发现 ${breaches.length} 个相关泄露事件。`,
      data: { breaches, totalBreaches: breaches.length },
      attribution: ATTRIBUTION
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "unavailable",
        message: "HIBP 请求超时，本次未能完成查询。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "unavailable",
      message: "HIBP 网络不可达或服务暂时不可用。",
      attribution: ATTRIBUTION
    };
  }
}
