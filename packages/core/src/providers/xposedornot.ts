import { sanitizeExternalText } from "../mask";
import type { Attribution } from "../schema";
import { isAbortError, requestJson } from "./http";
import type { ProviderOutcome, RequestOptions } from "./types";

export interface XposedOrNotData {
  breaches: string[];
}

const ATTRIBUTION: Attribution = {
  label: "XposedOrNot API",
  url: "https://xposedornot.com/"
};

const ENDPOINT = "https://api.xposedornot.com/v1/check-email";

function readBreachName(item: unknown): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    const record = item as Record<string, unknown>;
    for (const key of ["breach", "name", "breach_name", "title", "Breach"]) {
      const value = record[key];
      if (typeof value === "string") return value;
    }
  }
  return "";
}

function parseBreachNames(data: unknown): string[] {
  let raw: unknown = null;
  if (Array.isArray(data)) {
    raw = data;
  } else if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    raw =
      record.breaches ??
      record.Breaches ??
      record.exposedBreaches ??
      record.exposed_breaches ??
      null;
  }

  let names: string[] = [];
  if (Array.isArray(raw)) {
    names = raw.map(readBreachName);
  } else if (typeof raw === "string") {
    names = raw.split(/[,;]/);
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    const clean = sanitizeExternalText(name, 80);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

/**
 * XposedOrNot 免费 API：无需 Key，作为邮箱泄露查询的次级/冗余来源。
 * 其上游可能触发 Cloudflare 质询；失败时只返回 unavailable/error，不做绕过。
 */
export async function checkXposedOrNot(
  email: string,
  options: RequestOptions = {}
): Promise<ProviderOutcome<XposedOrNotData>> {
  const url = `${ENDPOINT}/${encodeURIComponent(email.trim().toLowerCase())}`;
  try {
    const response = await requestJson<unknown>(
      url,
      { method: "GET", headers: { Accept: "application/json" } },
      options
    );

    if (response.status === 404) {
      return {
        status: "empty",
        message: "未在 XposedOrNot 中发现该邮箱的泄露记录。",
        data: { breaches: [] },
        attribution: ATTRIBUTION
      };
    }
    if (!response.ok) {
      return {
        status:
          response.status === 403 || response.status === 429 || response.status >= 500
            ? "unavailable"
            : "error",
        message:
          response.status === 403
            ? "XposedOrNot 返回 403（可能触发了 Cloudflare 质询），本次未能完成查询。"
            : `XposedOrNot 返回 HTTP ${response.status}，本次未能完成查询。`,
        attribution: ATTRIBUTION
      };
    }
    if (response.data === null) {
      return {
        status: "error",
        message: "XposedOrNot 返回了无法解析的数据。",
        attribution: ATTRIBUTION
      };
    }

    const breaches = parseBreachNames(response.data);
    if (breaches.length === 0) {
      return {
        status: "empty",
        message: "未在 XposedOrNot 中发现该邮箱的泄露记录。",
        data: { breaches },
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "ok",
      message: `XposedOrNot 发现 ${breaches.length} 个相关泄露来源。`,
      data: { breaches },
      attribution: ATTRIBUTION
    };
  } catch (error) {
    if (isAbortError(error)) {
      return {
        status: "unavailable",
        message: "XposedOrNot 请求超时，本次未能完成查询。",
        attribution: ATTRIBUTION
      };
    }
    return {
      status: "unavailable",
      message: "XposedOrNot 网络不可达或服务暂时不可用。",
      attribution: ATTRIBUTION
    };
  }
}
