import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { performDemoScan } from "@exposure-radar/core";

/**
 * 静态演示页只使用这一份构建期生成的虚构报告。
 * 时间固定为 2026-12-30 10:30（Asia/Shanghai），保证截图与发布素材稳定可复现。
 */
const FIXED_DEMO_TIME = "2026-12-30T02:30:00.000Z";
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const outputFile = resolve(scriptDirectory, "../src/fixtures/demo-report.json");

const report = await performDemoScan({ now: () => new Date(FIXED_DEMO_TIME) });
await mkdir(dirname(outputFile), { recursive: true });
await writeFile(outputFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");

console.log(
  `已生成静态演示 fixture：${outputFile}（风险指数 ${report.score.value ?? "无法评估"}，${report.findings.length} 条发现，${report.actionPlan.length} 项行动）`
);
