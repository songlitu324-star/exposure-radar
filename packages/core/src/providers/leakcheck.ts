import { sanitizeExternalText } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestJson } from "./http";
import type { ProviderOutcome, RequestOptions } from "./types";

export interface LeakCheckSource {
  name: string;
  date?: string;
}

export interface LeakCheckData {
  found: number;
  fields: string[];
  sources: LeakCheckSource[];
  totalSources: number;
  sourcesTruncated: boolean;
}

interface RawLeakCheckResponse {
  success?: unknown;
  found?: unknown;
  fields?: unknown;
  sources?: unknown;
  error?: unknown;
}

const ATTRIBUTION: Attribution = {
  label: "Powered by LeakCheck",
  url: "https://leakcheck.io/"
};

const ENDPOINT = "https://leakcheck.io/api/public";
const MAX_STORED_SOURCES = 500;

function toCount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  return null;
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  if (typeof value === "string") {
    return value.split(/[,;]/).map((item) => item.trim());
  }
  return [];
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function emptyData(): LeakCheckData {
  return { found: 0, fields: [], sources: [], totalSources: 0, sourcesTruncated: false };
}

/**
 * LeakCheck Public API：无需 Key，1 req/s。返回命中的记录数、字段类别与来源名称，
 * 不返回泄露的具体密码或其他字段值。使用该数据源时必须保留 LeakCheck 署名链接。
 */
export async function checkLeakCheck(
  email: string,
  options: RequestOptions = {}
): Promise<ProviderOutcome<LeakCheckData>> {
  const url = `${ENDPOINT}?check=${encodeURIComponent(email.trim().toLowerCase())}`;
  try {
    const response = await requestJson<RawLeakCheckResponse>(
      url,
      { method: "GET", headers: { Accept: "application/json" } },
      options
    );

    if (response.status === 429) {
      return {
        status: "error",
        message: "LeakCheck 请求过于频繁（公共接口约 1 次/秒），请稍后再试。",
        attribution: ATTRIBUTION
      };
    }
    if (!response.ok) {
      return {
        status: response.status === 403 || response.status >= 500 ? "unavailable" : "error",
        message: `LeakCheck 返回 HTTP ${response.status}，本次未能完成查询。`,
        attribution: ATTRIBUTION
      };
    }
    if (!response.data || typeof response.data !== "object") {
      return {
        status: "error",
        message: "LeakCheck 返回了无法解析的数据。",
        attribution: ATTRIBUTION
      };
    }

    const payload = response.data;
    if (payload.success === true) {
      const found = toCount(payload.found) ?? 0;
      const fields = dedupeStrings(
        toStringList(payload.fields)
          .map((field) => sanitizeExternalText(field, 80))
          .filter(Boolean)
      );

      const rawSources = Array.isArray(payload.sources) ? payload.sources : [];
      const uniqueNames = new Set<string>();
      const stored = new Map<string, LeakCheckSource>();
      for (const item of rawSources) {
        let name = "";
        let date = "";
        if (typeof item === "string") {
          name = item;
        } else if (item && typeof item === "object") {
          const record = item as Record<string, unknown>;
          name =
            typeof record.name === "string"
              ? record.name
              : typeof record.domain === "string"
                ? record.domain
                : "";
          date = typeof record.date === "string" ? record.date : "";
        }
        const cleanName = sanitizeExternalText(name, 80);
        if (!cleanName) continue;
        const key = cleanName.toLowerCase();
        uniqueNames.add(key);
        const cleanDate = sanitizeExternalText(date, 20);
        const existing = stored.get(key);
        if (!existing && stored.size < MAX_STORED_SOURCES) {
          stored.set(key, cleanDate ? { name: cleanName, date: cleanDate } : { name: cleanName });
        } else if (existing && !existing.date && cleanDate) {
          existing.date = cleanDate;
        }
      }

      const sources = [...stored.values()];
      const data: LeakCheckData = {
        found,
        fields,
        sources,
        totalSources: uniqueNames.size,
        sourcesTruncated: uniqueNames.size > sources.length
      };

      if (found > 0 || sources.length > 0 || fields.length > 0) {
        return {
          status: "ok",
          message: `LeakCheck 发现 ${found.toLocaleString("zh-CN")} 条公开泄露记录，涉及 ${uniqueNames.size} 个来源。`,
          data,
          attribution: ATTRIBUTION
        };
      }
      return {
        status: "empty",
        message: "未在 LeakCheck 公开索引中发现该邮箱。",
        data,
        attribution: ATTRIBUTION
      };
    }

    if (payload.success === false) {
      if (typeof payload.error === "string" && /not\s*found/i.test(payload.error)) {
        return {
          status: "empty",
          message: "未在 LeakCheck 公开索引中发现该邮箱。",
          data: emptyData(),
          attribution: ATTRIBUTION
        };
      }
      return {
        status: "error",
        message: "LeakCheck 未能完成查询，请稍后再试。",
        attribution: ATTRIBUTION
      };
    }

    return {
      status: "error",
      message: "LeakCheck 返回了无法识别的响应。",
      attribution: ATTRIBUTION
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "unavailable",
        message: "LeakCheck 请求超时，请稍后再试。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "unavailable",
      message: "LeakCheck 网络不可达或服务暂时不可用。",
      attribution: ATTRIBUTION
    };
  }
}
