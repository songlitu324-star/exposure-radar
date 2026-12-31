import type { AIExplanation, MessageAiExplanation, MessageReport, Report } from "@exposure-radar/core";
import type { MessageCheckInput } from "@exposure-radar/core/message";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface AppConfig {
  hibpConfigured: boolean;
  deepseekConfigured: boolean;
}

export interface ScanOptionsInput {
  hibpApiKey?: string;
  checkGravatar?: boolean;
  checkGithub?: boolean;
}

export interface ScanInput {
  email: string;
  usernames?: string[];
  password?: string;
  options?: ScanOptionsInput;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalizeApiError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "操作失败，请稍后重试。";
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("服务返回了无法解析的响应。", response.status);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(
      "无法连接本地服务。请确认暴露面雷达服务已启动后重试。",
      0
    );
  }
  const data = await readJson(response);
  if (!response.ok) {
    const record = isRecord(data) ? data : {};
    const message =
      typeof record.error === "string"
        ? record.error
        : `请求失败（HTTP ${response.status}）。`;
    throw new ApiError(
      message,
      response.status,
      typeof record.code === "string" ? record.code : undefined
    );
  }
  return data as T;
}

export function fetchConfig(): Promise<AppConfig> {
  return request<AppConfig>("/api/config", {
    headers: { Accept: "application/json" }
  });
}

export function createScan(input: ScanInput): Promise<Report> {
  return request<Report>("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input)
  });
}

export function fetchDemo(): Promise<Report> {
  return request<Report>("/api/demo", {
    method: "POST",
    headers: { Accept: "application/json" }
  });
}

export async function explainReport(
  report: Report,
  apiKey?: string
): Promise<AIExplanation> {
  const body = apiKey ? { report, apiKey } : { report };
  const data = await request<{ ok: true; explanation: AIExplanation }>(
    "/api/ai/explain",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    }
  );
  return data.explanation;
}

export function checkMessage(input: MessageCheckInput): Promise<MessageReport> {
  return request<MessageReport>("/api/message/check", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(input)
  });
}

export async function explainMessage(
  report: MessageReport,
  apiKey?: string
): Promise<MessageAiExplanation> {
  const body = apiKey ? { report, apiKey } : { report };
  const data = await request<{ ok: true; explanation: MessageAiExplanation }>(
    "/api/ai/message-explain",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    }
  );
  return data.explanation;
}
