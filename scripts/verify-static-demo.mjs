#!/usr/bin/env node
/**
 * Release audit for the static GitHub Pages site (apps/web/dist-demo).
 *
 * The site has two entries:
 *   - index.html: read-only 暴露面雷达 demo snapshot (renamed from demo.html)
 *   - check.html: 骗术雷达 offline rule tool (real local UI, no API client)
 *
 * This is a static/string audit of build output plus the demo fixture. Runtime
 * network behavior (CSP enforcement, no external requests) is additionally
 * covered by browser E2E tests described in docs/LAUNCH_PLAYBOOK.md.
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

function extractCsp(html) {
  const match = html.match(/http-equiv="Content-Security-Policy"[\s\S]*?content="([^"]+)"/);
  return match?.[1] ?? "";
}

function assetNames(html, extension) {
  const names = new Set();
  const pattern = new RegExp(`(?:src|href)="([^"]+\\.${extension})"`, "g");
  for (const match of html.matchAll(pattern)) {
    const value = match[1];
    const marker = "/assets/";
    const index = value.lastIndexOf(marker);
    if (index >= 0) names.add(value.slice(index + marker.length));
  }
  return [...names].sort();
}

console.log("Static site audit");
console.log(`  dist: ${path.relative(root, distDir)}`);
console.log(`  fixture: ${path.relative(root, fixturePath)}`);

if (!fs.existsSync(distDir)) {
  console.error("FAIL  dist-demo directory is missing; run pnpm --filter @exposure-radar/web build:demo first.");
  process.exit(1);
}

const indexPath = path.join(distDir, "index.html");
const checkPath = path.join(distDir, "check.html");
const assetsDir = path.join(distDir, "assets");
const html = fs.existsSync(indexPath) ? readText(indexPath) : "";
const checkHtml = fs.existsSync(checkPath) ? readText(checkPath) : "";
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
function auditHtml(entryFile, content, titlePattern) {
  check(`${entryFile} exists`, Boolean(content));
  check(`${entryFile}: title matches ${titlePattern}`, titlePattern.test(content));
  check(`${entryFile}: referrer policy meta is no-referrer`,
    /<meta\s+name="referrer"\s+content="no-referrer"/.test(content));
  const csp = extractCsp(content);
  check(`${entryFile}: CSP meta tag is present`, Boolean(csp));
  check(`${entryFile}: CSP default-src is 'self'`, /default-src 'self'/.test(csp));
  check(`${entryFile}: CSP connect-src is 'none'`, /connect-src 'none'/.test(csp));
  check(`${entryFile}: CSP script-src is 'self' only`,
    /script-src 'self'/.test(csp) && !/script-src[^;]*unsafe/.test(csp));
  check(`${entryFile}: CSP img-src stays self/data/blob`, /img-src 'self' data: blob:/.test(csp));
  const hasUnbasedAsset = /<(?:script|link)[^>]+(?:src|href)="\/(?!exposure-radar\/)[^"]*assets\//.test(content);
  check(`${entryFile}: assets use the GitHub Pages base path /exposure-radar/`,
    content.includes("/exposure-radar/assets/") && !hasUnbasedAsset);
  check(`${entryFile}: module script and stylesheet are linked`,
    /<script[^>]+src="\/exposure-radar\/assets\/[^"]+\.js"/.test(content) &&
    /<link[^>]+href="\/exposure-radar\/assets\/[^"]+\.css"/.test(content));
}

console.log("\nBuilt snapshot entry (index.html)");
check("demo.html was renamed to index.html (no demo.html left behind)",
  !fs.existsSync(path.join(distDir, "demo.html")));
auditHtml("index.html", html, /<title>[^<]*静态演示[^<]*<\/title>/);

console.log("\nBuilt offline tool entry (check.html)");
auditHtml("check.html", checkHtml, /<title>[^<]*骗术雷达[^<]*离线[^<]*<\/title>/);

// --- Built JS: no real scanning client or key controls on snapshot; offline
//     tool must contain the rule workbench but no API client or key control. --
console.log("\nJavaScript bundles");
check("assets directory exists", fs.existsSync(assetsDir));
const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
const jsFiles = assetFiles.filter((name) => name.endsWith(".js"));
check("build emitted at least one JS bundle", jsFiles.length > 0);

const snapshotJs = assetNames(html, "js");
const offlineJs = assetNames(checkHtml, "js");
check("index.html references its own JS entry", snapshotJs.length > 0, snapshotJs.join(", "));
check("check.html references its own JS entry", offlineJs.length > 0, offlineJs.join(", "));
check("snapshot and offline page do not share the same entry-only bundle list",
  snapshotJs.join(",") !== offlineJs.join(","));

function readBundleSources(names) {
  return names
    .filter((name) => jsFiles.includes(name))
    .map((name) => ({ name, source: readText(path.join(assetsDir, name)) }));
}

const snapshotSources = readBundleSources(snapshotJs);
const offlineSources = readBundleSources(offlineJs);
for (const { name } of snapshotSources) {
  check(`index entry references an emitted JS asset (${name})`, true);
}
for (const { name } of offlineSources) {
  check(`check entry references an emitted JS asset (${name})`, true);
}

const forbiddenShared = [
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
  'placeholder:"sk-'
];
const forbiddenSnapshot = [
  ...forbiddenShared,
  "开始一次暴露面体检",
  "开始体检",
  "name@example.com",
  // 骗术雷达 workbench markers must not be bundled into the read-only snapshot.
  "开始本地鉴别",
  "粘贴可疑消息原文",
  "浏览器离线运行",
  "规则引擎内置于浏览器"
];
const forbiddenOffline = [
  ...forbiddenShared,
  "开始一次暴露面体检",
  "开始体检",
  "name@example.com",
  // A's read-only fixture / share-card markers must not enter the offline tool.
  "仅含演示数据",
  "静态演示禁用",
  "demo-report-0001",
  "xi***@example.com",
  "按优先级告诉你先修什么"
];
const requiredSnapshot = [
  "并于 2026-12-31 完成真实 DeepSeek 调用验证",
  "仅含演示数据",
  "静态演示禁用",
  "xi***@example.com"
];
const requiredOffline = [
  "开始本地鉴别",
  "粘贴可疑消息原文",
  "浏览器离线运行",
  "规则引擎内置于浏览器",
  "零网络请求"
];

function auditBundleSet(label, sources, forbidden, required) {
  check(`${label} entry JS assets exist in dist`, sources.length > 0);
  const joined = sources.map(({ source }) => source).join("\n");
  for (const needle of forbidden) {
    check(`${label} JS: does not contain ${JSON.stringify(needle)}`, !joined.includes(needle));
  }
  for (const needle of required) {
    check(`${label} JS: contains ${JSON.stringify(needle)}`, joined.includes(needle));
  }
}

auditBundleSet("snapshot", snapshotSources, forbiddenSnapshot, requiredSnapshot);
auditBundleSet("offline", offlineSources, forbiddenOffline, requiredOffline);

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
    check(`${path.relative(distDir, file)}: does not contain raw demo identifier ${JSON.stringify(raw)}`,
      !source.includes(raw));
  }
  check(`${path.relative(distDir, file)}: has no real-looking DeepSeek key (sk-...)`,
    !/\bsk-[A-Za-z0-9]{20,}\b/.test(source));
}

console.log(`\n${checks} checks, ${failures.length} failure(s).`);
if (failures.length > 0) {
  console.error("Static site audit failed:");
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("Static site audit passed.");
console.log("Note: browser runtime checks (CSP enforcement, no external requests, offline workbench behavior) still require E2E tests.");
