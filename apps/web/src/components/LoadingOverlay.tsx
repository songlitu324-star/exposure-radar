import { useEffect, useState } from "react";

interface LoadingOverlayProps {
  mode: "scan" | "demo";
}

const SCAN_MESSAGES = [
  "正在向公开数据源发起查询…",
  "正在比对已识别的信息类型…",
  "正在计算风险指数与行动优先级…",
  "正在生成脱敏报告…"
];

const DEMO_MESSAGES = [
  "正在加载虚构演示数据…",
  "正在整理优先行动与数据源清单…",
  "正在渲染演示报告…"
];

export function LoadingOverlay({ mode }: LoadingOverlayProps) {
  const messages = mode === "demo" ? DEMO_MESSAGES : SCAN_MESSAGES;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % messages.length);
    }, 1600);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  return (
    <div className="loading-overlay" role="status" aria-live="polite" aria-label="正在生成报告">
      <div className="loading-card">
        <div className="radar-loader" aria-hidden="true">
          <span className="radar-loader-ring ring-a" />
          <span className="radar-loader-ring ring-b" />
          <span className="radar-loader-ring ring-c" />
          <span className="radar-loader-sweep" />
          <span className="radar-loader-dot dot-a" />
          <span className="radar-loader-dot dot-b" />
        </div>
        <p className="loading-eyebrow mono">{mode === "demo" ? "DEMO REPORT" : "LOCAL SCAN"}</p>
        <h2>{mode === "demo" ? "正在加载演示报告" : "正在体检"}</h2>
        <p className="loading-text">{messages[index]}</p>
        <p className="loading-note">
          {mode === "demo"
            ? "演示数据完全虚构，不联网、不消耗任何额度。"
            : "查询只在本机服务与公开数据源之间进行，请稍候。"}
        </p>
      </div>
    </div>
  );
}
