import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Report } from "@exposure-radar/core";
import { RotateCcw } from "lucide-react";
import {
  ApiError,
  createScan,
  fetchConfig,
  fetchDemo,
  normalizeApiError,
  type AppConfig,
  type ScanInput
} from "./api";
import { AiSection } from "./components/AiSection";
import { HomePage } from "./components/HomePage";
import { LoadingOverlay } from "./components/LoadingOverlay";
import { RadarMark } from "./components/RadarMark";
import { ReportPage } from "./components/ReportPage";

type LoadingMode = "scan" | "demo";
type ServerStatus = "checking" | "ready" | "offline";

function scrollToTop(): void {
  // 页面切换时跳过全局平滑滚动，避免移动端先在新报告上播放一段滚动动画。
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

export function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus>("checking");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState<LoadingMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadConfig = useCallback(async (): Promise<void> => {
    setServerStatus("checking");
    try {
      const nextConfig = await fetchConfig();
      setConfig(nextConfig);
      setServerStatus("ready");
      setError(null);
    } catch {
      setConfig(null);
      setServerStatus("offline");
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const reportId = report?.id ?? null;
  useLayoutEffect(() => {
    scrollToTop();
  }, [reportId]);

  useEffect(() => {
    const cleanUrl = window.location.pathname + window.location.search;
    if (window.location.hash === "#report") {
      window.history.replaceState({ exposureRadarView: "home" }, "", cleanUrl);
    }

    function handlePopState(): void {
      setReport((current) => {
        if (!current) {
          if (window.location.hash === "#report") {
            window.history.replaceState(
              { exposureRadarView: "home" },
              "",
              window.location.pathname + window.location.search
            );
          }
          return current;
        }
        return window.location.hash === "#report" ? current : null;
      });
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  async function handleScan(input: ScanInput): Promise<void> {
    setLoading("scan");
    setError(null);
    try {
      const nextReport = await createScan(input);
      setReport(nextReport);
      window.history.pushState({ exposureRadarView: "report" }, "", "#report");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 0) {
        setServerStatus("offline");
      }
      setError(normalizeApiError(caught));
    } finally {
      setLoading(null);
    }
  }

  async function handleDemo(): Promise<void> {
    setLoading("demo");
    setError(null);
    try {
      const demoReport = await fetchDemo();
      setReport(demoReport);
      window.history.pushState({ exposureRadarView: "report" }, "", "#report");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 0) {
        setServerStatus("offline");
      }
      setError(normalizeApiError(caught));
    } finally {
      setLoading(null);
    }
  }

  function handleReset(): void {
    setReport(null);
    setError(null);
    window.history.replaceState(
      { exposureRadarView: "home" },
      "",
      window.location.pathname + window.location.search
    );
  }

  function handleBrandClick(): void {
    if (report) {
      handleReset();
    } else {
      scrollToTop();
    }
  }

  const demoDisabled = serverStatus !== "ready" || loading !== null;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <div className="bg-aurora" aria-hidden="true" />
      <div className="bg-noise" aria-hidden="true" />

      <header className="site-header">
        <div className="site-header-inner">
          <button
            type="button"
            className="brand"
            onClick={handleBrandClick}
            aria-label={report ? "暴露面雷达 · 返回首页" : "暴露面雷达 · 回到顶部"}
          >
            <RadarMark size={38} />
            <span className="brand-copy">
              <strong>暴露面雷达</strong>
              <span>反开盒体检 · v0.1</span>
            </span>
          </button>

          {report ? (
            <nav className="top-actions" aria-label="报告操作">
              <span className="top-context">个人暴露面体检报告</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleReset}
              >
                <RotateCcw size={15} aria-hidden="true" />
                重新体检
              </button>
            </nav>
          ) : (
            <nav className="top-actions" aria-label="页面导航">
              <a className="top-link" href="#capabilities">
                能做什么
              </a>
              <a className="top-link" href="#privacy">
                隐私边界
              </a>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void handleDemo()}
                disabled={demoDisabled}
              >
                先看演示
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className="site-main" id="main-content">
        {report ? (
          <ReportPage
            key={report.id}
            report={report}
            onReset={handleReset}
            aiSection={
              <AiSection
                report={report}
                serverConfigured={config?.deepseekConfigured ?? false}
                onUpdate={(nextReport) => setReport(nextReport)}
              />
            }
          />
        ) : (
          <HomePage
            config={config}
            serverStatus={serverStatus}
            loading={loading !== null}
            error={error}
            onRetryConfig={loadConfig}
            onScan={handleScan}
            onDemo={handleDemo}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <RadarMark size={24} spin={false} />
            <span>暴露面雷达</span>
            <span className="footer-sep">·</span>
            <span>反开盒体检</span>
          </div>
          <p className="footer-legal">
            仅用于查询你本人或已获授权的信息。启发式自查不构成安全保证。
          </p>
          <p className="footer-meta mono">v0.1.0 · MIT License · 本地优先</p>
        </div>
      </footer>

      {loading && <LoadingOverlay mode={loading} />}
    </div>
  );
}
