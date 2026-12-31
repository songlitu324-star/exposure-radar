#!/usr/bin/env node
import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";
import {
  analyzeMessage,
  explainMessageWithDeepSeek,
  explainReportWithDeepSeek,
  MESSAGE_CHANNEL_LABELS,
  MESSAGE_CLAIMED_IDENTITY_LABELS,
  normalizeScanInput,
  performDemoScan,
  performScan,
  type ClaimedIdentity,
  type MessageChannel,
  type MessageReport,
  type Report
} from "@exposure-radar/core";
import { Command, InvalidArgumentError, Option } from "commander";
import {
  resolveOutputFormat,
  serializeMessageReport,
  serializeReport,
  type OutputFlags,
  type OutputFormat
} from "./export";
import { renderMessageReport } from "./message-render";
import { readPasswordHidden } from "./prompt";
import { renderReport } from "./render";
import { DEFAULT_PORT, startServer, WEB_DIST_DIR } from "./server";
import { APP_NAME, VERSION } from "./version";

interface ScanCliOptions extends OutputFlags {
  username: string[];
  gravatar?: boolean;
  github?: boolean;
  checkPassword?: boolean;
  hibpKey?: string;
  ai?: boolean;
}

type DemoCliOptions = OutputFlags;

interface MessageCliOptions extends OutputFlags {
  channel: MessageChannel;
  identity: ClaimedIdentity;
  ai?: boolean;
}

interface ServeCliOptions {
  port: number;
  open?: boolean;
}

function collectUsername(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function parsePort(value: string): number {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new InvalidArgumentError("端口必须是 1–65535 之间的整数。");
  }
  const port = Number(trimmed);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new InvalidArgumentError("端口必须是 1–65535 之间的整数。");
  }
  return port;
}

function useColor(): boolean {
  return Boolean(process.stdout.isTTY) && !process.env.NO_COLOR && process.env.TERM !== "dumb";
}

async function emitReport(
  report: Report,
  flags: OutputFlags,
  format: OutputFormat,
  color: boolean
): Promise<void> {
  if (format === "human") {
    process.stdout.write(renderReport(report, { color }));
    return;
  }

  const content = serializeReport(report, format);
  const out = flags.out?.trim();
  if (out) {
    const target = path.resolve(out);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
    process.stderr.write(`已保存报告：${target}\n`);
    return;
  }
  process.stdout.write(content);
}

async function finalizeReport(
  report: Report,
  flags: OutputFlags,
  format: OutputFormat,
  aiRequested: boolean,
  color: boolean
): Promise<void> {
  let outputReport = report;
  if (aiRequested) {
    // AI 失败只给 stderr 警告，不改变退出码，也不丢弃已完成本地规则报告。
    const result = await explainReportWithDeepSeek(report, {
      apiKey: process.env.DEEPSEEK_API_KEY?.trim() || undefined
    });
    if (result.ok) {
      outputReport = { ...report, ai: result.explanation };
    } else {
      process.stderr.write(`警告：AI 解读未生成：${result.error}\n`);
    }
  }
  await emitReport(outputReport, flags, format, color);
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8"));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function emitMessageReport(
  report: MessageReport,
  flags: OutputFlags,
  format: OutputFormat,
  color: boolean
): Promise<void> {
  if (format === "human") {
    process.stdout.write(renderMessageReport(report, { color }));
    return;
  }

  const content = serializeMessageReport(report, format);
  const out = flags.out?.trim();
  if (out) {
    const target = path.resolve(out);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content, "utf8");
    process.stderr.write(`已保存报告：${target}\n`);
    return;
  }
  process.stdout.write(content);
}

async function runMessageCommand(textArg: string | undefined, options: MessageCliOptions): Promise<void> {
  const format = resolveOutputFormat(options);
  let text = textArg;
  if (text === undefined || text === "-") {
    if (process.stdin.isTTY) {
      process.stderr.write(
        "请粘贴要鉴别的消息文本，然后按 Ctrl+Z 回车（Windows）或 Ctrl+D（macOS / Linux）结束输入：\n"
      );
    }
    text = await readStdin();
  }
  const report = analyzeMessage({
    text,
    channel: options.channel,
    claimedIdentity: options.identity
  });

  let outputReport = report;
  if (options.ai) {
    // 与体检命令一致：AI 失败只给 stderr 警告，不改变退出码，不丢弃本地规则结果。
    const result = await explainMessageWithDeepSeek(report, {
      apiKey: process.env.DEEPSEEK_API_KEY?.trim() || undefined
    });
    if (result.ok) {
      outputReport = { ...report, ai: result.explanation };
    } else {
      process.stderr.write(`警告：AI 解读未生成：${result.error}\n`);
    }
  }
  await emitMessageReport(outputReport, options, format, useColor());
}

async function runScanCommand(email: string, options: ScanCliOptions): Promise<void> {
  const format = resolveOutputFormat(options);
  const usernames = options.username ?? [];
  // 先校验邮箱与用户名，避免输入有误时还让用户白输一次密码。
  normalizeScanInput({ email, usernames });

  let password: string | undefined;
  if (options.checkPassword) {
    password = await readPasswordHidden("请输入待检测密码（输入不回显，仅发送 SHA-1 前缀）：");
    if (!password) process.stderr.write("提示：未读取到密码，已跳过密码检查。\n");
  }

  const report = await performScan(
    { email, usernames, password },
    {
      hibpApiKey: options.hibpKey?.trim() || process.env.HIBP_API_KEY?.trim() || undefined,
      checkGravatar: options.gravatar !== false,
      checkGithub: options.github !== false
    }
  );
  await finalizeReport(report, options, format, Boolean(options.ai), useColor());
}

async function runDemoCommand(options: DemoCliOptions): Promise<void> {
  const format = resolveOutputFormat(options);
  const report = await performDemoScan();
  await emitReport(report, options, format, useColor());
}

async function runServeCommand(options: ServeCliOptions): Promise<void> {
  let running: Awaited<ReturnType<typeof startServer>>;
  try {
    running = await startServer({
      port: options.port,
      openBrowser: options.open !== false
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === "EADDRINUSE") {
      throw new Error(
        `端口 ${options.port} 已被占用。请使用 --port 指定其他端口，或关闭占用该端口的程序。`
      );
    }
    throw error;
  }

  process.stdout.write(`${APP_NAME} v${VERSION} 本地服务已启动\n`);
  process.stdout.write(`访问地址：${running.url}\n`);
  process.stdout.write("仅监听本机 127.0.0.1，体检数据与消息文本不会上传；按 Ctrl+C 停止服务。\n");
  try {
    await fs.access(path.join(WEB_DIST_DIR, "index.html"));
  } catch {
    process.stdout.write("提示：尚未找到 Web 界面构建产物，请先在项目根目录运行 pnpm build（开发时请使用 pnpm dev）。\n");
  }
  if (options.open !== false) process.stdout.write("正在尝试打开默认浏览器……\n");
}

function buildProgram(): Command {
  const program = new Command();
  program
    .name("exposure-radar")
    .description("暴露面雷达 —— 本地优先的个人暴露面自查与可疑信息鉴别工具：发现泄露、识别骗术话术、给出可执行动作。")
    .version(VERSION, "-v, --version", "显示版本号")
    .showHelpAfterError("（使用 --help 查看用法）");

  program
    .command("scan")
    .description("体检一个邮箱的公开暴露面（请仅查询本人或已获授权的信息）")
    .argument("<email>", "要体检的邮箱地址")
    .option("--username <username>", "要检查的 GitHub 用户名（可重复，最多 3 个）", collectUsername, [] as string[])
    .option("--no-gravatar", "关闭 Gravatar 公开资料检查")
    .option("--no-github", "关闭 GitHub 公开资料检查")
    .option("--check-password", "检测一个密码是否出现在泄露库（不会回显、保存或原样发送密码）")
    .option("--hibp-key <key>", "HIBP API Key（可选；建议改用 HIBP_API_KEY 环境变量，避免出现在进程列表）")
    .option("--ai", "生成 DeepSeek 深度解读（需要 DEEPSEEK_API_KEY 环境变量）")
    .option("--json", "输出完整 JSON 报告")
    .option("--md", "输出 Markdown 报告")
    .option("--out <file>", "把报告写入文件（按 .json / .md 扩展名或 --json / --md 判断格式）")
    .action(async (email: string, options: ScanCliOptions) => {
      await runScanCommand(email, options);
    });

  const channelChoices = Object.keys(MESSAGE_CHANNEL_LABELS) as MessageChannel[];
  const identityChoices = Object.keys(MESSAGE_CLAIMED_IDENTITY_LABELS) as ClaimedIdentity[];
  const channelHelp = Object.entries(MESSAGE_CHANNEL_LABELS)
    .map(([value, label]) => `${value}=${label}`)
    .join("、");
  const identityHelp = Object.entries(MESSAGE_CLAIMED_IDENTITY_LABELS)
    .map(([value, label]) => `${value}=${label}`)
    .join("、");

  program
    .command("check-message")
    .description("鉴别一段可疑短信、聊天消息或邮件文本（本地离线规则，不访问链接、不查询号码）")
    .argument("[text]", "要鉴别的消息文本；省略或使用 - 时从标准输入读取")
    .addOption(
      new Option("--channel <channel>", `消息来源渠道：${channelHelp}`)
        .choices(channelChoices)
        .default("unknown")
    )
    .addOption(
      new Option("--identity <identity>", `对方自称身份：${identityHelp}`)
        .choices(identityChoices)
        .default("unknown")
    )
    .option("--ai", "生成 DeepSeek 补充解读（需要 DEEPSEEK_API_KEY 环境变量；默认不调用）")
    .option("--json", "输出完整 JSON 报告")
    .option("--md", "输出 Markdown 报告")
    .option("--out <file>", "把报告写入文件（按 .json / .md 扩展名或 --json / --md 判断格式）")
    .action(async (text: string | undefined, options: MessageCliOptions) => {
      await runMessageCommand(text, options);
    });

  program
    .command("demo")
    .description("使用内置虚构数据生成演示报告（不联网、不需要 Key）")
    .option("--json", "输出完整 JSON 报告")
    .option("--md", "输出 Markdown 报告")
    .option("--out <file>", "把报告写入文件（按 .json / .md 扩展名或 --json / --md 判断格式）")
    .action(async (options: DemoCliOptions) => {
      await runDemoCommand(options);
    });

  program
    .command("serve")
    .description("启动仅监听本机的本地 Web 界面")
    .option("--port <port>", "本地服务端口（默认 4318）", parsePort, DEFAULT_PORT)
    .option("--no-open", "不自动打开浏览器")
    .action(async (options: ServeCliOptions) => {
      await runServeCommand(options);
    });

  return program;
}

async function main(): Promise<void> {
  const program = buildProgram();
  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "命令执行失败。";
  process.stderr.write(`错误：${message}\n`);
  process.exitCode = 1;
});
