import { useEffect, useRef, useState } from "react";
import type { Report } from "@exposure-radar/core";
import { formatDateTime } from "@exposure-radar/core/presentation";
import { toPng } from "html-to-image";
import { Download, Image as ImageIcon, LoaderCircle, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { safeReportFilename } from "../export";
import { RadarMark } from "./RadarMark";
import { ScoreRing } from "./ScoreRing";

interface ShareCardModalProps {
  report: Report;
  onClose: () => void;
  demoWatermark?: boolean;
}

export function ShareCardModal({ report, onClose, demoWatermark = false }: ShareCardModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && !exporting) {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exporting, onClose]);

  const topActions = [...report.actionPlan]
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 3);

  async function handleExport(): Promise<void> {
    const node = cardRef.current;
    if (!node) return;
    setExporting(true);
    setExportError(null);
    try {
      await document.fonts?.ready;
      const dataUrl = await toPng(node, {
        pixelRatio: 2,
        backgroundColor: "#070B14",
        cacheBust: true
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `exposure-radar-card-${safeReportFilename(report.id)}.png`;
      link.click();
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "未知错误";
      setExportError(`生成分享卡失败：${detail}。可以改用 Markdown 或 JSON 导出。`);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <div
        ref={modalRef}
        className="modal share-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow eyebrow-small">SHARE CARD</p>
            <h2 id="share-modal-title">生成分享卡</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={exporting}
            aria-label="关闭分享卡预览"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="share-preview-scroll">
          <div className="share-preview-frame">
            <div className="share-card" ref={cardRef} id="share-card">
              <div className="share-card-glow" aria-hidden="true" />
              <div className="share-card-grid" aria-hidden="true" />
              {demoWatermark && (
                <div className="share-demo-watermark" aria-hidden="true">
                  DEMO
                </div>
              )}

              <header className="share-head">
                <div className="share-brand">
                  <RadarMark size={34} spin={false} />
                  <div>
                    <strong>暴露面雷达</strong>
                    <span>反开盒体检 · 个人暴露面自查</span>
                  </div>
                </div>
                <span className="share-tag">
                  {report.demo ? (demoWatermark ? "仅含演示数据" : "演示报告") : "我的体检结果"}
                </span>
              </header>

              <div className="share-hero">
                <div className="share-score">
                  <ScoreRing
                    value={report.score.value}
                    level={report.score.level}
                    label={report.score.label}
                    size={134}
                  />
                </div>
                <div className="share-headline">
                  <p className="share-kicker mono">EXPOSURE REPORT</p>
                  <h2>{report.headline}</h2>
                  <p className="share-subject">{report.subject.emailMasked}</p>
                  <p className="share-date">
                    {report.demo ? "演示数据 · 高风险示例 · " : ""}
                    {formatDateTime(report.generatedAt)}
                  </p>
                </div>
              </div>

              <div className="share-stats">
                <div className="share-stat">
                  <strong className="mono">{report.summary.breachSources}</strong>
                  <span>泄露来源</span>
                </div>
                <div className="share-stat">
                  <strong className="mono">{report.summary.exposedFieldTypes}</strong>
                  <span>暴露信息类型</span>
                </div>
                <div className="share-stat">
                  <strong className="mono">{report.summary.publicProfiles}</strong>
                  <span>公开资料痕迹</span>
                </div>
              </div>

              {topActions.length > 0 && (
                <div className="share-plan">
                  <p className="share-plan-title">今天先做这三件事</p>
                  <ol>
                    {topActions.map((action, index) => (
                      <li key={action.id}>
                        <span className="share-plan-num mono">{index + 1}</span>
                        <strong>{action.title}</strong>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <footer className="share-foot">
                <span className="share-foot-left">
                  <ShieldCheck size={14} aria-hidden="true" />
                  本地优先 · 开源可核查 · 不构成安全保证
                </span>
                <span className="mono">MIT · v0.1.0</span>
              </footer>
            </div>
          </div>
        </div>

        {exportError && (
          <div className="inline-error share-error" role="alert">
            <span>{exportError}</span>
          </div>
        )}

        <div className="share-modal-foot">
          <p className="share-privacy-note">
            <LockKeyhole size={14} aria-hidden="true" />
            {demoWatermark ? "仅含演示数据。" : ""}
            分享卡只包含打码邮箱、风险等级、汇总数字与三件行动标题，不含用户名、AI 解读和证据原文。
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={exporting}>
              关闭
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleExport()}
              disabled={exporting}
            >
              {exporting ? (
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
              ) : (
                <ImageIcon size={17} aria-hidden="true" />
              )}
              {exporting ? "正在生成图片…" : "保存 PNG 图片"}
              {!exporting && <Download size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
