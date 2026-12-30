#!/usr/bin/env node
/**
 * Release audit for the read-only GitHub Pages demo (apps/web/dist-demo).
 *
 * This is a static/string audit of build output plus the demo fixture. Runtime
 * network behavior (CSP enforcement, no key controls, no generated AI result)
 * is additionally covered by the browser E2E smoke test described in
 * docs/LAUNCH_PLAYBOOK.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(root, "apps/web/dist-demo");
const fixturePath = path.join(root, "apps/web/src/fixtures/demo-report.json");
const failures = [];
let checks = 0;

function check(name, condition, detail = "") {
  checks += 1;
  if (condition) {
    console.log(`  ok  ${name}`);
    return;
  }
  failures.push(detail ? `${name} (${detail})` : name);
  console.error(`FAIL  ${name}${detail ? ` (${detail})` : ""}`);
}

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

console.log("Static demo audit");
console.log(`  dist: ${path.relative(root, distDir)}`);
console.log(`  fixture: ${path.relative(root, fixturePath)}`);

if (!fs.existsSync(distDir)) {
  console.error("FAIL  dist-demo directory is missing; run pnpm --filter @exposure-radar/web build:demo first.");
  process.exit(1);
}

const indexPath = path.join(distDir, "index.html");
const assetsDir = path.join(distDir, "assets");
const html = fs.existsSync(indexPath) ? readText(indexPath) : "";
const fixture = JSON.parse(readText(fixturePath));

// --- Fixture truth, aligned with docs/PRD.md and README data notes --------
console.log("\nFixture facts");
check("demo report id is demo-report-0001", fixture.id === "demo-report-0001");
check("demo flag is true", fixture.demo === true);
check("derived from performDemoScan output (ai is null before user click)", fixture.ai === null);
check("risk index is 92 / critical", fixture.score?.value === 92 && fixture.score?.level === "critical");
check("masked email is xi***@example.com", fixture.subject?.emailMasked === "xi***@example.com");
check("7 breach sources / 14 records / 10 field types / 2 public traces",
  fixture.summary?.breachSources === 7 &&
  fixture.summary?.breachRecords === 14 &&
  fixture.summary?.exposedFieldTypes === 10 &&
  fixture.summary?.publicProfiles === 2);
check("4 findings", Array.isArray(fixture.findings) && fixture.findings.length === 4);
check("9 action items (3 today + 6 later)", Array.isArray(fixture.actionPlan) && fixture.actionPlan.length === 9);
check("first three action items are the today top 3",
  fixture.actionPlan?.slice(0, 3).every((item) => item.timeframe === "today") &&
  fixture.actionPlan?.length === 9);
check("data quality is complete", fixture.dataQuality?.status === "complete");
const statuses = (fixture.sources ?? []).map((source) => source.status);
check("5 sources ok + 1 skipped (HIBP), no failure statuses",
  statuses.filter((status) => status === "ok").length === 5 &&
  statuses.filter((status) => status === "skipped").length === 1 &&
  statuses.every((status) => status === "ok" || status === "skipped"));
check("source count is 6", fixture.sources?.length === 6);

// --- Built HTML and CSP ---------------------------------------------------
console.log("\nBuilt index.html");
check("dist-demo/index.html exists", fs.existsSync(indexPath));
check("demo.html was renamed to index.html (no demo.html left behind)", !fs.existsSync(path.join(distDir, "demo.html")));
check("title identifies the static demo", /<title>[^<]*静态演示[^<]*<\/title>/.test(html));
check("referrer policy meta is no-referrer", /<meta\s+name="referrer"\s+content="no-referrer"/.test(html));
const cspMatch = html.match(/http-equiv="Content-Security-Policy"[\s\S]*?content="([^"]+)"/);
const csp = cspMatch?.[1] ?? "";
check("CSP meta tag is present", Boolean(csp));
check("CSP default-src is 'self'", /default-src 'self'/.test(csp));
check("CSP connect-src is 'none'", /connect-src 'none'/.test(csp));
check("CSP script-src is 'self' only", /script-src 'self'/.test(csp) && !/script-src[^;]*unsafe/.test(csp));
check("CSP img-src stays self/data/blob", /img-src 'self' data: blob:/.test(csp));
check("assets use the GitHub Pages base path /exposure-radar/",
  html.includes("/exposure-radar/assets/") && !/<script[^>]+src="\/assets\//.test(html));
check("module script and stylesheet are linked",
  /<script[^>]+src="\/exposure-radar\/assets\/[^"]+\.js"/.test(html) &&
  /<link[^>]+href="\/exposure-radar\/assets\/[^"]+\.css"/.test(html));

// --- Built JS: no real scanning client, no key controls -------------------
console.log("\nJavaScript bundle");
check("assets directory exists", fs.existsSync(assetsDir));
const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
const jsFiles = assetFiles.filter((name) => name.endsWith(".js"));
check("demo build emitted at least one JS bundle", jsFiles.length > 0);

const forbiddenJs = [
  "/api/",
  "DeepSeek API Key",
  "deepseek-key",
  "deepseekApiKey",
  "DEEPSEEK_API_KEY",
  "真实调用待验证",
  "真实调用尚未验证",
  'type="password"',
  "type:\"password\"",
  "type:'password'",
  'placeholder="sk-',
  'placeholder:"sk-',
  "开始一次暴露面体检",
  "开始体检",
  "name@example.com"
];
const requiredJs = [
  "已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证",
  "仅含演示数据",
  "静态演示禁用",
  "xi***@example.com"
];

for (const file of jsFiles) {
  const source = readText(path.join(assetsDir, file));
  for (const needle of forbiddenJs) {
    check(`${file}: does not contain ${JSON.stringify(needle)}`, !source.includes(needle));
  }
  for (const needle of requiredJs) {
    check(`${file}: contains ${JSON.stringify(needle)}`, source.includes(needle));
  }
}

// --- No raw demo identifiers or secret material in any shipped text file ---
console.log("\nSensitive-material sweep");
const rawDemoIdentifiers = ["xiaoyu.demo@example.com", "xiaoyu-dev", "demo-placeholder-password"];
const textFiles = [];
function collectTextFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTextFiles(full);
    else if (/\.(html|js|css|json|svg|txt|map)$/.test(entry.name)) textFiles.push(full);
  }
}
collectTextFiles(distDir);
for (const file of textFiles) {
  const source = readText(file);
  for (const raw of rawDemoIdentifiers) {
    check(`${path.relative(distDir, file)}: does not contain raw demo identifier ${JSON.stringify(raw)}`, !source.includes(raw));
  }
  check(`${path.relative(distDir, file)}: has no real-looking DeepSeek key (sk-...)`,
    !/\bsk-[A-Za-z0-9]{20,}\b/.test(source));
}

console.log(`\n${checks} checks, ${failures.length} failure(s).`);
if (failures.length > 0) {
  console.error("Static demo audit failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("Static demo audit passed.");
console.log("Note: browser runtime checks (CSP enforcement, no external requests, no key input, no generated AI result) still require the E2E smoke test.");
