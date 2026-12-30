import { DEFAULT_TIMEOUT_MS, DEFAULT_USER_AGENT, type RequestOptions } from "./types";

export interface TextResponse {
  status: number;
  ok: boolean;
  text: string;
}

export interface JsonResponse<T> {
  status: number;
  ok: boolean;
  data: T | null;
}

export function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

function buildHeaders(input: NonNullable<RequestInit["headers"]> | undefined): Headers {
  const headers = new Headers(input);
  if (!headers.has("User-Agent")) headers.set("User-Agent", DEFAULT_USER_AGENT);
  return headers;
}

async function requestWithTimeout(
  url: string,
  init: RequestInit | undefined,
  options: RequestOptions
): Promise<{ status: number; ok: boolean; text: string }> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      ...init,
      headers: buildHeaders(init?.headers),
      signal: controller.signal
    });
    const text = await response.text();
    return { status: response.status, ok: response.ok, text };
  } finally {
    clearTimeout(timer);
  }
}

export async function requestText(
  url: string,
  init: RequestInit | undefined,
  options: RequestOptions = {}
): Promise<TextResponse> {
  return requestWithTimeout(url, init, options);
}

export async function requestJson<T>(
  url: string,
  init: RequestInit | undefined,
  options: RequestOptions = {}
): Promise<JsonResponse<T>> {
  const response = await requestWithTimeout(url, init, options);
  if (!response.text.trim()) {
    return { status: response.status, ok: response.ok, data: null };
  }
  try {
    return {
      status: response.status,
      ok: response.ok,
      data: JSON.parse(response.text) as T
    };
  } catch {
    return { status: response.status, ok: response.ok, data: null };
  }
}
