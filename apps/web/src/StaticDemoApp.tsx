import { useEffect, useState } from "react";
import type { Report } from "@exposure-radar/core";
import { formatDateTime } from "@exposure-radar/core/presentation";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Database,
  Eye,
  KeyRound,
  LockKeyhole,
  RotateCcw,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import demoReportJson from "./fixtures/demo-report.json";
import { RadarMark } from "./components/RadarMark";
import { ReportPage } from "./components/ReportPage";
import { StaticDemoAiSection } from "./components/StaticDemoAiSection";

const REPO_URL = "https://github.com/songlitu324-star/exposure-radar";
const demoReport = demoReportJson as unknown as Report;

function scrollToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

function isReportHash(): boolean {
  return window.location.hash === "#report";
}

function DemoLanding({ onOpen }: { onOpen: () => void }) {
  const okSources = demoReport.sources.filter((source) => source.status === "ok").length;
  const skippedSources = demoReport.sources.filter((source) => source.status === "skipped").length;
  const topCount = Math.min(3, demoReport.actionPlan.length);
  const remainingCount = Math.max(0, demoReport.actionPlan.length - topCount);

  return (
    <div className="home-page static-demo-home">
      <section className="hero" aria-labelledby="demo-hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="pulse-dot" aria-hidden="true" />
            静态演示 · STATIC DEMO
          </p>
          <h1 id="demo-hero-title">
            先看清暴露，
            <br />
            <span className="text-gradient">再决定加固。</span>
          </h1>
          <p className="hero-lead">
            这是暴露面雷达的静态演示页面：只读展示一份由本机规则引擎生成的虚构体检报告，用来预览界面、行动清单与分享卡。
            真实扫描请在本机运行开源版本。
          </p>
          <ul className="trust-list" aria-label="静态演示特性">
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              只读演练
            </li>
            <li>
              <ShieldCheck size={15} aria-hidden="true" />
              零网络请求
            </li>
            <li>
              <KeyRound size={15} aria-hidden="true" />
              无 Key 输入
            </li>
            <li>
              <CircleCheck size={15} aria-hidden="true" />
              虚构数据
            </li>
          </ul>
          <p className="hero-privacy-note">
            <LockKeyhole size={15} aria-hidden="true" />
            页面内容全部来自构建产物；不收集、不传输、不保存任何真实信息。
          </p>
        </div>

        <div className="scan-card-wrap">
          <section className="scan-card glass-panel static-demo-card" aria-labelledby="demo-card-title">
            <div className="scan-card-head">
              <div>
                <p className="eyebrow eyebrow-small">BUILT-IN DEMO REPORT</p>
                <h2 id="demo-card-title">在线体验内置演示报告</h2>
                <p className="scan-subtitle">本页不连接任何 API，也不会发起扫描。</p>
              </div>
              <span className="local-badge">
                <Server size={13} aria-hidden="true" />
                只读演示
              </span>
            </div>

            <ul className="static-demo-points">
              <li>
                <CircleCheck size={18} aria-hidden="true" />
                <span>
                  <strong>数据与真实演示输出一致</strong>
                  <small>
                    风险指数 {demoReport.score.value ?? "无法评估"}/100（{demoReport.score.label}），
                    {demoReport.summary.breachSources} 个泄露来源、{demoReport.summary.breachRecords ?? "—"} 条泄露记录、
                    {demoReport.summary.exposedFieldTypes} 类暴露信息、{demoReport.summary.publicProfiles} 处公开资料痕迹。
                  </small>
                </span>
              </li>
              <li>
                <Eye size={18} aria-hidden="true" />
                <span>
                  <strong>它不是实时扫描</strong>
                  <small>
                    报告由 performDemoScan() 在构建期生成，含 {demoReport.findings.length} 条发现、
                    {topCount} 项今日行动与 {remainingCount} 项后续计划；页面没有任何真实输入控件。
                  </small>
                </span>
              </li>
              <li>
                <Sparkles size={18} aria-hidden="true" />
                <span>
                  <strong>AI 面板只展示边界</strong>
                  <small>
                    不展示已生成解读，不含 Key 输入框，也不调用模型；已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证。
                  </small>
                </span>
              </li>
            </ul>

            <button type="button" className="btn btn-primary scan-submit" onClick={onOpen}>
              <span className="btn-label">
                <ScanSearch size={18} aria-hidden="true" />
                查看演示报告
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <p className="form-privacy-note">
              <LockKeyhole size={14} aria-hidden="true" />
              演示邮箱为 {demoReport.subject.emailMasked}（虚构）；构建产物不含真实扫描逻辑与 API 客户端。
            </p>

            <div className="demo-strip static-demo-strip">
              <div>
                <p className="demo-title">
                  <ShieldCheck size={15} aria-hidden="true" />
                  演示数据状态
                </p>
                <p className="demo-desc">
                  {okSources} 个数据源正常 + {skippedSources} 个跳过 · 生成于 {formatDateTime(demoReport.generatedAt)}
                </p>
              </div>
              <a
                className="static-demo-repo-link"
                href={REPO_URL}
                target="_blank"
                rel="noreferrer noopener"
              >
                源码与本地运行
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </section>
        </div>
      </section>

      <section className="section" id="demo-notes" aria-labelledby="demo-notes-title">
        <div className="section-heading">
          <p className="eyebrow">WHAT THIS DEMO IS</p>
          <h2 id="demo-notes-title">一份可点击的报告快照</h2>
          <p>不是实时扫描，也不假装是。</p>
        </div>
        <div className="capability-grid">
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon">
                <ScanSearch size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">01</span>
            </div>
            <h3>真实规则输出</h3>
            <p>
              报告不是手写样例：它由 performDemoScan() 在构建期生成，包含 {demoReport.findings.length} 条发现、
              {demoReport.actionPlan.length} 项行动（{topCount} 项今日行动 + {remainingCount} 项后续计划）。
            </p>
          </article>
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon capability-icon-blue">
                <ShieldCheck size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">02</span>
            </div>
            <h3>只读且不联网</h3>
            <p>
              页面通过独立入口构建，只加载这份 fixture 与展示组件。CSP 设置 connect-src 'none'，浏览器不允许页面发起任何网络连接。
            </p>
          </article>
          <article className="capability-card glass-panel">
            <div className="capability-top">
              <span className="capability-icon capability-icon-violet">
                <Sparkles size={22} aria-hidden="true" />
              </span>
              <span className="capability-index mono">03</span>
            </div>
            <h3>AI 只展示边界</h3>
            <p>
              AI 面板展示手动触发方式与脱敏说明，不展示已生成结果，也不包含 Key 输入框。当前状态：已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证。
            </p>
          </article>
        </div>
      </section>

      <section className="section privacy-section" id="privacy" aria-labelledby="demo-privacy-title">
        <div className="privacy-copy">
          <p className="eyebrow">PRIVACY BY CONSTRUCTION</p>
          <h2 id="demo-privacy-title">只读快照，不连接任何服务。</h2>
          <p className="privacy-lead">
            静态演示不运行本地服务。它只读取构建产物里的内置虚构数据；真实版本的数据流与发送边界见仓库 README、docs/PRIVACY.md
            与 docs/THREAT_MODEL.md。
          </p>
          <ul className="privacy-list">
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>只读 fixture。</strong>报告、行动清单与来源状态在构建时固定，浏览器里不执行扫描。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>零外部连接。</strong>CSP 的 connect-src 'none' 禁止 fetch/XHR/WebSocket；页面不加载远程字体、脚本或图片。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>交互只在当前标签页。</strong>勾选进度与导出的 Markdown/JSON/PNG 都留在本机内存或下载目录，刷新即清空。
              </span>
            </li>
            <li>
              <CircleCheck size={18} aria-hidden="true" />
              <span>
                <strong>AI 面板不调用模型。</strong>静态产物不包含 DeepSeek 客户端，没有 Key 输入框，也不展示已生成解读。
              </span>
            </li>
          </ul>
        </div>

        <div className="privacy-panel glass-panel">
          <div className="panel-heading">
            <h3>静态演示的数据边界</h3>
            <span className="pill pill-soft">零网络请求</span>
          </div>
          <ul className="flow-list">
            <li className="flow-row">
              <span className="flow-icon">
                <Server size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>内置 fixture → 页面</strong>
                <p>由 performDemoScan() 生成的固定 JSON 在构建时打包进页面。</p>
              </div>
              <span className="flow-tag">构建期</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-blue">
                <Eye size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>点击「查看演示报告」→ 报告视图</strong>
                <p>只切换当前页面状态，不查询上游数据源，也不调用本地 API。</p>
              </div>
              <span className="flow-tag">只读</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-violet">
                <LockKeyhole size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>勾选与展开 → 当前标签页内存</strong>
                <p>不写数据库、localStorage 或 Cookie；刷新页面即恢复初始状态。</p>
              </div>
              <span className="flow-tag">不保存</span>
            </li>
            <li className="flow-row">
              <span className="flow-icon flow-icon-green">
                <Database size={18} aria-hidden="true" />
              </span>
              <div>
                <strong>导出 Markdown / JSON / 分享卡</strong>
                <p>全部在浏览器本地生成并下载；CSP 禁止页面把数据发往任何网络地址。</p>
              </div>
              <span className="flow-tag">不联网</span>
            </li>
          </ul>
          <div className="honesty-note">
            <Sparkles size={17} aria-hidden="true" />
            <p>
              <strong>边界说明：</strong>
              静态演示只用于预览界面与传播；本页只读、不调用模型，因此不展示生成结果。真实版本的 AI 解读已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证。
            </p>
          </div>
          <p className="source-strip">
            演示数据：{okSources} 个数据源正常 + {skippedSources} 个跳过 · 0 次真实网络请求 · 打码邮箱 {demoReport.subject.emailMasked}
          </p>
        </div>
      </section>

      <section className="section message-promo-section" aria-labelledby="demo-scam-title">
        <div className="message-promo glass-panel">
          <div className="message-promo-copy">
            <p className="eyebrow">NEW · 骗术雷达 · v0.2</p>
            <h2 id="demo-scam-title">可疑短信与链接？试试零网络的离线鉴别工具。</h2>
            <p>
              这是一个可以在浏览器里直接使用的真实离线工具：把可疑短信、聊天记录或邮件文字贴进来，规则引擎在本页完成字面分析、说明命中片段并给出止损步骤。它不发起网络请求，不调用模型，也不访问消息中的链接。
            </p>
            <ul className="message-promo-points">
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                真实可交互，但全程零网络请求
              </li>
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                不接收真实凭证，不保存消息原文
              </li>
              <li>
                <CircleCheck size={16} aria-hidden="true" />
                页面内附 7 条虚构示例，链接均为 .example.invalid
              </li>
            </ul>
          </div>
          <div className="message-promo-actions">
            <a className="btn btn-primary" href="./check.html">
              <ScanSearch size={17} aria-hidden="true" />
              打开骗术雷达离线版
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <span className="message-promo-note">
              <ShieldCheck size={14} aria-hidden="true" />
              当前页仍是只读报告快照；鉴别工具在独立页面运行
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

export function StaticDemoApp() {
  const [showReport, setShowReport] = useState<boolean>(() => isReportHash());

  useEffect(() => {
    function handlePopState(): void {
      setShowReport(isReportHash());
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    scrollToTop();
  }, [showReport]);

  function openReport(): void {
    window.history.pushState({ exposureRadarView: "report" }, "", "#report");
    setShowReport(true);
  }

  function resetToLanding(): void {
    window.history.replaceState(
      { exposureRadarView: "home" },
      "",
      window.location.pathname + window.location.search
    );
    setShowReport(false);
  }

  function handleBrandClick(): void {
    if (showReport) {
      resetToLanding();
    } else {
      scrollToTop();
    }
  }

  return (
    <div className="app-shell static-demo-app">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div className="bg-aurora" aria-hidden="true" />
      <div className="bg-noise" aria-hidden="true" />

      <div className="static-demo-banner" role="note">
        <strong>STATIC DEMO</strong>
        <span>当前为静态演示模式 · 内置虚构报告 + 离线规则工具 · 零网络请求 · 零追踪脚本</span>
      </div>

      <header className="site-header">
        <div className="site-header-inner">
          <button
            type="button"
            className="brand"
            onClick={handleBrandClick}
            aria-label={showReport ? "暴露面雷达 · 返回静态演示说明" : "暴露面雷达 · 回到顶部"}
          >
            <RadarMark size={38} />
            <span className="brand-copy">
              <strong>暴露面雷达</strong>
              <span>反开盒体检 · 骗术雷达 · 静态演示</span>
            </span>
          </button>

          {showReport ? (
            <nav className="top-actions" aria-label="演示报告操作">
              <span className="top-context">内置演示报告</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetToLanding}>
                <RotateCcw size={15} aria-hidden="true" />
                重新查看说明
              </button>
            </nav>
          ) : (
            <nav className="top-actions" aria-label="页面导航">
              <a className="top-link module-link" href="#demo-notes">
                演示说明
              </a>
              <a className="top-link" href="./check.html">
                骗术雷达离线版
              </a>
              <a className="top-link" href="#privacy">
                隐私边界
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={openReport}>
                查看演示
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className="site-main" id="main-content">
        {showReport ? (
          <ReportPage
            report={demoReport}
            onReset={resetToLanding}
            demoWatermark
            aiSection={<StaticDemoAiSection />}
          />
        ) : (
          <DemoLanding onOpen={openReport} />
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <RadarMark size={24} spin={false} />
            <span>暴露面雷达</span>
            <span className="footer-sep">·</span>
            <span>反开盒体检 · 骗术雷达</span>
          </div>
          <p className="footer-legal">
            静态演示页：报告为内置虚构数据；离线鉴别工具只在浏览器本地运行规则，不发起网络请求、不调用模型。规则未命中不等于消息一定安全。
          </p>
          <p className="footer-meta mono">v0.2.0 · MIT License · 静态演示</p>
        </div>
      </footer>
    </div>
  );
}
