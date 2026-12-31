import { analyzeMessage } from "@exposure-radar/core/message";
import {
  ArrowUpRight,
  LockKeyhole,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import { MessageWorkbench } from "./components/message/MessageWorkbench";
import { OfflineMessageAiSection } from "./components/message/OfflineMessageAiSection";
import { RadarMark } from "./components/RadarMark";

const REPO_URL = "https://github.com/songlitu324-star/exposure-radar";

/**
 * 静态离线工具页：只打包本地规则引擎和展示组件，不依赖本机服务。
 * 所有分析都在浏览器标签页内完成；页面 CSP 的 connect-src 为 'none'。
 */
export function OfflineCheckApp() {
  return (
    <div className="app-shell offline-tool-app">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div className="bg-aurora" aria-hidden="true" />
      <div className="bg-noise" aria-hidden="true" />

      <div className="offline-tool-banner" role="note">
        <strong>OFFLINE TOOL</strong>
        <span>骗术雷达离线版 · 规则引擎内置于浏览器 · 零网络请求 · 不调用模型</span>
      </div>

      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="./index.html" aria-label="暴露面雷达 · 返回静态演示">
            <RadarMark size={38} />
            <span className="brand-copy">
              <strong>暴露面雷达</strong>
              <span>骗术雷达 · 离线版</span>
            </span>
          </a>
          <nav className="top-actions" aria-label="相关页面">
            <a className="top-link module-link" href="./index.html">
              体检静态演示
            </a>
            <span className="local-badge offline-badge">
              <Server size={13} aria-hidden="true" />
              零网络工具
            </span>
          </nav>
        </div>
      </header>

      <main className="site-main" id="main-content">
        <MessageWorkbench
          mode="offline"
          onAnalyze={(input) => analyzeMessage(input)}
          renderAi={() => <OfflineMessageAiSection />}
        />

        <section className="section offline-info-section" aria-labelledby="offline-info-title">
          <div className="section-heading">
            <p className="eyebrow">OFFLINE BY DESIGN</p>
            <h2 id="offline-info-title">这个页面怎样做到零网络请求</h2>
            <p>打开一次页面后，规则、示例和界面都已在浏览器里；输入的消息不会去任何地方。</p>
          </div>
          <div className="offline-info-grid">
            <article className="offline-info-card glass-panel">
              <span className="capability-icon">
                <ScanSearch size={22} aria-hidden="true" />
              </span>
              <h3>规则在浏览器里运行</h3>
              <p>
                与本地版共用同一份 TypeScript 规则引擎。输入文本只参与当前标签页内的同步计算，不写入存储或 Cookie。
              </p>
            </article>
            <article className="offline-info-card glass-panel">
              <span className="capability-icon capability-icon-blue">
                <ShieldCheck size={22} aria-hidden="true" />
              </span>
              <h3>域名只读不点</h3>
              <p>
                链接只做静态字面检查并以不可点击文本展示；页面不访问、不解析、不截图消息中的任何网站。
              </p>
            </article>
            <article className="offline-info-card glass-panel">
              <span className="capability-icon capability-icon-violet">
                <Sparkles size={22} aria-hidden="true" />
              </span>
              <h3>AI 面板只展示边界</h3>
              <p>
                离线页不包含模型客户端或密钥输入，不生成 AI 解读，也不展示示例结果。本地版可在你主动点击后使用 DeepSeek 解读。
              </p>
            </article>
          </div>
          <div className="offline-info-actions">
            <span>
              <LockKeyhole size={15} aria-hidden="true" />
              页面 CSP 禁止 fetch/XHR/WebSocket，不加载远程字体、脚本或图片。
            </span>
            <a
              className="link-button static-demo-repo-link"
              href={REPO_URL}
              target="_blank"
              rel="noreferrer noopener"
            >
              查看开源代码
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <RadarMark size={24} spin={false} />
            <span>暴露面雷达</span>
            <span className="footer-sep">·</span>
            <span>骗术雷达离线版</span>
          </div>
          <p className="footer-legal">
            离线工具页：全部鉴别在浏览器本地完成，不发起网络请求、不调用模型、不保存消息原文。规则未命中不等于消息一定安全。
          </p>
          <p className="footer-meta mono">v0.2.0 · MIT License · 零网络离线工具</p>
        </div>
      </footer>
    </div>
  );
}
