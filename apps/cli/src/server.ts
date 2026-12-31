import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse
} from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeMessage,
  explainMessageWithDeepSeek,
  explainReportWithDeepSeek,
  InputValidationError,
  messageAiRequestSchema,
  messageCheckRequestSchema,
  performDemoScan,
  performScan,
  reportSchema,
  type AiErrorCode,
  type ScanProviderSet
} from "@exposure-radar/core";
import { z } from "zod";
import { VERSION } from "./version";

export const DEFAULT_PORT = 4318;
export const LOCAL_HOST = "127.0.0.1";
export const MAX_BODY_BYTES = 1024 * 1024;
export const WEB_DIST_DIR = fileURLToPath(new URL("../../web/dist", import.meta.url));

export type ExplainReportFn = typeof explainReportWithDeepSeek;
export type ExplainMessageFn = typeof explainMessageWithDeepSeek;

export interface ServerOptions {
  port?: number;
  openBrowser?: boolean;
  webDistDir?: string;
  env?: NodeJS.ProcessEnv;
  /** 测试或嵌入时注入数据源；正常 CLI 不传，使用真实公开数据源。 */
  providers?: Partial<ScanProviderSet>;
  /** 测试或嵌入时注入 AI 调用；正常 CLI 不传，使用真实 DeepSeek 调用。 */
  explainReport?: ExplainReportFn;
  /** 测试或嵌入时注入“消息鉴别”的 AI 调用；正常 CLI 不传，使用真实 DeepSeek 调用。 */
  explainMessage?: ExplainMessageFn;
}

export interface RunningServer {
  server: Server;
  url: string;
  port: number;
  close: () => Promise<void>;
}

interface RequestContext {
  env: NodeJS.ProcessEnv;
  webDistDir: string;
  providers?: Partial<ScanProviderSet>;
  explainReport: ExplainReportFn;
  explainMessage: ExplainMessageFn;
}

const BASE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY"
} as const;

const HTML_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "connect-src 'self'",
  "font-src 'self' data:"
].join("; ");

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8"
};

const scanRequestSchema = z
  .object({
    email: z.string().max(254),
    usernames: z.array(z.string()).max(10).optional(),
    password: z.string().max(1024).optional(),
    options: z
      .object({
        hibpApiKey: z.string().max(512).optional(),
        checkGravatar: z.boolean().optional(),
        checkGithub: z.boolean().optional()
      })
      .strict()
      .optional()
  })
  .strict();

const aiRequestSchema = z
  .object({
    report: reportSchema,
    // 可选：当服务端未配置 DEEPSEEK_API_KEY 时，界面可以让用户只在内存中提供 Key。
    apiKey: z.string().max(512).optional()
  })
  .strict();

const AI_ERROR_STATUS: Record<AiErrorCode, number> = {
  missing_key: 400,
  invalid_key: 400,
  rate_limited: 429,
  upstream_error: 502,
  invalid_response: 502,
  network_error: 502
};

class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.writableEnded) return;
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    ...BASE_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": String(Buffer.byteLength(body))
  });
  res.end(body);
}

function parseBody<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field =
      issue && issue.path.length > 0 ? `（${issue.path.map((part) => String(part)).join(".")}）` : "";
    throw new HttpError(400, `请求参数不符合接口要求${field}。`);
  }
  return result.data;
}

function readRawBody(req: IncomingMessage): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;

    const settle = (callback: () => void): void => {
      if (settled) return;
      settled = true;
      callback();
    };

    req.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buffer = typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
      size += buffer.length;
      if (size > MAX_BODY_BYTES) {
        chunks.length = 0;
        settle(() => reject(new HttpError(413, "请求体过大（上限 1MB）。")));
        // 继续排空请求，避免客户端在读到 413 之前遭遇连接被重置。
        req.resume();
        return;
      }
      chunks.push(buffer);
    });
    req.on("end", () => settle(() => resolve(Buffer.concat(chunks).toString("utf8"))));
    req.on("error", (error) => settle(() => reject(error)));
    req.on("aborted", () => settle(() => reject(new Error("请求已中止。"))));
  });
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const text = await readRawBody(req);
  if (!text.trim()) throw new HttpError(400, "请求体不能为空，请提供 JSON 数据。");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, "请求体不是有效的 JSON。");
  }
}

function isLocalOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * 只对非只读方法校验 Origin：无 Origin（curl/脚本等非浏览器客户端）允许；
 * 浏览器跨站写请求的 Origin 不是本机地址时一律 403。不发送任何 CORS 许可头。
 */
function assertAllowedOrigin(req: IncomingMessage, method: string): void {
  if (method === "GET" || method === "HEAD") return;
  const origin = req.headers.origin;
  if (origin && !isLocalOrigin(origin)) {
    throw new HttpError(403, "仅允许来自本机页面的请求。");
  }
}

async function handleApi(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  route: string,
  ctx: RequestContext
): Promise<void> {
  assertAllowedOrigin(req, method);
  const env = ctx.env;

  if (route === "/api/health") {
    if (method !== "GET") throw new HttpError(405, "请求方法不支持。");
    sendJson(res, 200, { ok: true, version: VERSION });
    return;
  }

  if (route === "/api/config") {
    if (method !== "GET") throw new HttpError(405, "请求方法不支持。");
    sendJson(res, 200, {
      hibpConfigured: Boolean(env.HIBP_API_KEY?.trim()),
      deepseekConfigured: Boolean(env.DEEPSEEK_API_KEY?.trim())
    });
    return;
  }

  if (route === "/api/scan") {
    if (method !== "POST") throw new HttpError(405, "请求方法不支持。");
    const payload = await readJson(req);
    const request = parseBody(scanRequestSchema, payload);
    const options = request.options;
    try {
      const report = await performScan(
        {
          email: request.email,
          ...(request.usernames !== undefined ? { usernames: request.usernames } : {}),
          ...(request.password !== undefined ? { password: request.password } : {})
        },
        {
          hibpApiKey: options?.hibpApiKey?.trim() || env.HIBP_API_KEY?.trim() || undefined,
          ...(options?.checkGravatar !== undefined ? { checkGravatar: options.checkGravatar } : {}),
          ...(options?.checkGithub !== undefined ? { checkGithub: options.checkGithub } : {}),
          ...(ctx.providers ? { providers: ctx.providers } : {})
        }
      );
      sendJson(res, 200, report);
    } catch (error) {
      if (error instanceof InputValidationError) throw new HttpError(400, error.message);
      throw error;
    }
    return;
  }

  if (route === "/api/demo") {
    if (method !== "POST") throw new HttpError(405, "请求方法不支持。");
    // 演示端点不需要请求体，但仍拒绝超大请求体，保持统一的上限。
    await readRawBody(req);
    const report = await performDemoScan();
    sendJson(res, 200, report);
    return;
  }

  if (route === "/api/ai/explain") {
    if (method !== "POST") throw new HttpError(405, "请求方法不支持。");
    const payload = await readJson(req);
    const request = parseBody(aiRequestSchema, payload);
    const apiKey = request.apiKey?.trim() || env.DEEPSEEK_API_KEY?.trim() || undefined;
    const model = env.DEEPSEEK_MODEL?.trim() || undefined;
    const result = await ctx.explainReport(request.report, {
      // 传空字符串而不是 undefined，避免核心函数回退到与当前服务无关的 process.env。
      apiKey: apiKey ?? "",
      model: model ?? ""
    });
    if (!result.ok) {
      sendJson(res, AI_ERROR_STATUS[result.code] ?? 502, {
        ok: false,
        error: result.error,
        code: result.code
      });
      return;
    }
    sendJson(res, 200, { ok: true, explanation: result.explanation });
    return;
  }

  if (route === "/api/message/check") {
    if (method !== "POST") throw new HttpError(405, "请求方法不支持。");
    const payload = await readJson(req);
    const request = parseBody(messageCheckRequestSchema, payload);
    try {
      const report = analyzeMessage({
        text: request.text,
        ...(request.channel !== undefined ? { channel: request.channel } : {}),
        ...(request.claimedIdentity !== undefined
          ? { claimedIdentity: request.claimedIdentity }
          : {})
      });
      sendJson(res, 200, report);
    } catch (error) {
      if (error instanceof InputValidationError) throw new HttpError(400, error.message);
      throw error;
    }
    return;
  }

  if (route === "/api/ai/message-explain") {
    if (method !== "POST") throw new HttpError(405, "请求方法不支持。");
    const payload = await readJson(req);
    const request = parseBody(messageAiRequestSchema, payload);
    const apiKey = request.apiKey?.trim() || env.DEEPSEEK_API_KEY?.trim() || undefined;
    const model = env.DEEPSEEK_MODEL?.trim() || undefined;
    const result = await ctx.explainMessage(request.report, {
      // 与体检 AI 路由一致：空字符串表示“本次请求没有可用 Key”，避免回退到无关 env。
      apiKey: apiKey ?? "",
      model: model ?? ""
    });
    if (!result.ok) {
      sendJson(res, AI_ERROR_STATUS[result.code] ?? 502, {
        ok: false,
        error: result.error,
        code: result.code
      });
      return;
    }
    sendJson(res, 200, { ok: true, explanation: result.explanation });
    return;
  }

  throw new HttpError(404, "接口不存在。");
}

async function isFile(filePath: string): Promise<boolean> {
  try {
    return (await fs.stat(filePath)).isFile();
  } catch {
    return false;
  }
}

async function serveStatic(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  pathname: string,
  webDistDir: string
): Promise<void> {
  void req;
  if (method !== "GET" && method !== "HEAD") throw new HttpError(405, "请求方法不支持。");

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, "请求路径不正确。");
  }
  if (decoded.includes("\0") || decoded.includes("\\")) {
    throw new HttpError(403, "禁止访问该路径。");
  }

  const root = path.resolve(webDistDir);
  const relative = decoded.replace(/^\/+/, "");
  const candidate = path.resolve(root, relative);
  if (candidate !== root && !candidate.startsWith(root + path.sep)) {
    throw new HttpError(403, "禁止访问该路径。");
  }

  const indexHtml = path.join(root, "index.html");
  if (!(await isFile(indexHtml))) {
    throw new HttpError(404, "Web 界面尚未构建。请先在项目根目录运行 pnpm build，然后重启服务。");
  }

  let filePath = candidate;
  try {
    const stat = await fs.stat(candidate);
    if (stat.isDirectory()) filePath = path.join(candidate, "index.html");
  } catch {
    if (path.extname(relative) === "") {
      filePath = indexHtml;
    } else {
      throw new HttpError(404, "页面或资源不存在。");
    }
  }
  if (filePath !== indexHtml && !filePath.startsWith(root + path.sep)) {
    throw new HttpError(403, "禁止访问该路径。");
  }

  let content: Buffer;
  try {
    content = await fs.readFile(filePath);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if ((code === "ENOENT" || code === "EISDIR") && path.extname(relative) === "") {
      content = await fs.readFile(indexHtml);
      filePath = indexHtml;
    } else if (code === "ENOENT" || code === "EISDIR") {
      throw new HttpError(404, "页面或资源不存在。");
    } else {
      throw error;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers: Record<string, string> = {
    ...BASE_HEADERS,
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
    "Content-Length": String(content.length),
    "Cache-Control": filePath.includes(`${path.sep}assets${path.sep}`)
      ? "public, max-age=31536000, immutable"
      : "no-cache"
  };
  if (ext === ".html") headers["Content-Security-Policy"] = HTML_CSP;
  res.writeHead(200, headers);
  if (method === "HEAD") res.end();
  else res.end(content);
}

async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  ctx: RequestContext
): Promise<void> {
  const method = (req.method ?? "GET").toUpperCase();
  let pathname: string;
  try {
    pathname = new URL(req.url ?? "/", `http://${LOCAL_HOST}`).pathname;
  } catch {
    throw new HttpError(400, "请求路径不正确。");
  }

  if (pathname === "/api" || pathname.startsWith("/api/")) {
    const route = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
    await handleApi(req, res, method, route, ctx);
    return;
  }
  await serveStatic(req, res, method, pathname, ctx.webDistDir);
}

function openInBrowser(url: string): void {
  let command: string;
  let args: string[];
  if (process.platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    command = "open";
    args = [url];
  } else {
    command = "xdg-open";
    args = [url];
  }
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // 打开浏览器失败不影响本地服务；用户可手动访问输出的地址。
  }
}

/**
 * 启动仅监听 127.0.0.1 的本地服务：/api/* 为 JSON API，其余 GET/HEAD 托管 apps/web/dist。
 * 不持久化任何扫描结果，不记录请求体或 Key。
 */
export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const port = options.port ?? DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("端口号必须是 0–65535 之间的整数。");
  }
  const ctx: RequestContext = {
    env: options.env ?? process.env,
    webDistDir: options.webDistDir ?? WEB_DIST_DIR,
    ...(options.providers ? { providers: options.providers } : {}),
    explainReport: options.explainReport ?? explainReportWithDeepSeek,
    explainMessage: options.explainMessage ?? explainMessageWithDeepSeek
  };

  const server = createServer((req, res) => {
    void handleRequest(req, res, ctx).catch((error: unknown) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (error instanceof HttpError) {
        sendJson(res, error.status, { ok: false, error: error.message });
        return;
      }
      sendJson(res, 500, { ok: false, error: "服务器内部错误，请稍后重试。" });
    });
  });

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error): void => {
      server.off("listening", onListening);
      reject(error);
    };
    const onListening = (): void => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, LOCAL_HOST);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("无法确定本地服务端口。");
  }
  const actualPort = (address as AddressInfo).port;
  const url = `http://${LOCAL_HOST}:${actualPort}`;
  const close = (): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

  const running: RunningServer = { server, url, port: actualPort, close };
  if (options.openBrowser) openInBrowser(url);
  return running;
}
