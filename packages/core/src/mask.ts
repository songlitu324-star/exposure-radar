import { createHash } from "node:crypto";

export const MAX_USERNAMES = 3;
export const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

/** 用户输入不合法时抛出；message 可直接展示给用户。 */
export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputValidationError";
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  if (typeof email !== "string") return false;
  const trimmed = email.trim();
  return trimmed.length > 0 && trimmed.length <= 254 && EMAIL_RE.test(trimmed);
}

export function isValidGitHubUsername(username: string): boolean {
  return typeof username === "string" && GITHUB_USERNAME_RE.test(username.trim());
}

/**
 * 清理外部文本中的控制字符、双向控制符并截断长度。
 * 只用于展示/写报告前，不改变中英文正常内容。
 */
export function sanitizeExternalText(value: unknown, maxLength = 80): string {
  if (typeof value !== "string") return "";
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLength - 1))}…`;
}

/** 报告与界面里的邮箱一律打码：保留域名，隐藏本地部分的大部分字符。 */
export function maskEmail(email: string): string {
  const normalized = email.trim();
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return "***";
  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

/** 报告里的用户名打码：保留前 2 与后 1 个字符（短用户名只保留首字符）。 */
export function maskUsername(username: string): string {
  const trimmed = username.trim();
  if (!trimmed) return "***";
  if (trimmed.length <= 2) return `${trimmed.slice(0, 1)}***`;
  return `${trimmed.slice(0, 2)}***${trimmed.slice(-1)}`;
}

export function sha1Hex(value: string): string {
  return createHash("sha1").update(value, "utf8").digest("hex");
}

export function md5Hex(value: string): string {
  return createHash("md5").update(value, "utf8").digest("hex");
}
