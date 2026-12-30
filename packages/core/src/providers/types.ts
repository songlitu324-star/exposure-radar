import type { Attribution, SourceStatusValue } from "../schema";

export const DEFAULT_TIMEOUT_MS = 10_000;
export const DEFAULT_USER_AGENT = "exposure-radar/0.1.0 (local personal exposure check)";

export interface RequestOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * 单个数据源适配器的返回。
 * 适配器应自行捕获预期内的网络/解析错误，返回 error/unavailable 而不是抛出。
 */
export interface ProviderOutcome<T> {
  status: SourceStatusValue;
  message: string;
  data?: T;
  attribution?: Attribution;
}

export function skipped<T>(message: string): ProviderOutcome<T> {
  return { status: "skipped", message };
}
