import { useState, type ReactNode } from "react";
import type { ActionItem, Finding, Report } from "@exposure-radar/core";
import {
  CATEGORY_LABELS,
  DATA_QUALITY_LABELS,
  PASSWORD_STATUS_LABELS,
  SEVERITY_LABELS,
  SOURCE_STATUS_LABELS,
  TIMEFRAME_LABELS,
  formatDateTime
} from "@exposure-radar/core/presentation";
import {
  ArrowUpRight,
  Braces,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Database,
  Eye,
  FileText,
  Image as ImageIcon,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  TriangleAlert
} from "lucide-react";
import { downloadReportJson, downloadReportMarkdown } from "../export";
import { ScoreRing } from "./ScoreRing";
import { ShareCardModal } from "./ShareCardModal";

interface ReportPageProps {
  report: Report;
  onReset: () => void;
  aiSection?: ReactNode;
  demoWatermark?: boolean;
}

const CATEGORY_ICON = {
  breach: Database,
  password: KeyRound,
  public: Eye
} as const;

function formatDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
}

function scrollToSection(id: string): void {
  const node = document.getElementById(id);
  if (!node) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  node.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

export function ReportPage({ report, onReset, aiSection, demoWatermark = false }: ReportPageProps) {
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [shareOpen, setShareOpen] = useState(false);

  const doneSet = new Set(doneIds);
  const orderedActions = [...report.actionPlan].sort((a, b) => a.priority - b.priority);
  const topActions = orderedActions.slice(0, 3);
  const remainingActions = orderedActions.slice(3);
  const doneTopCount = topActions.filter((action) => doneSet.has(action.id)).length;
  const progressPct = topActions.length > 0 ? Math.round((doneTopCount / topActions.length) * 100) : 0;
  const actionById = new Map(report.actionPlan.map((action) => [action.id, action]));

  const groupedTimeline: { key: ActionItem["timeframe"]; title: string; items: ActionItem[] }[] = [
    {
      key: "today",
      title: "今天（更多）",
      items: remainingActions.filter((action) => action.timeframe === "today")
    },
    {
      key: "week",
      title: TIMEFRAME_LABELS.week,
      items: remainingActions.filter((action) => action.timeframe === "week")
    },
    {
      key: "later",
      title: TIMEFRAME_LABELS.later,
      items: remainingActions.filter((action) => action.timeframe === "later")
    }
  ];
  const timelineGroups = groupedTimeline.filter((group) => group.items.length > 0);

  function toggleDone(id: string): void {
    setDoneIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  const stats = [
    { label: "泄露来源", value: String(report.summary.breachSources), suffix: "个" },
    {
      label: "泄露记录",
      value: report.summary.breachRecords === null ? "—" : String(report.summary.breachRecords),
      suffix: report.summary.breachRecords === null ? "" : "条"
    },
    { label: "暴露信息类型", value: String(report.summary.exposedFieldTypes), suffix: "类" },
    { label: "公开资料痕迹", value: String(report.summary.publicProfiles), suffix: "处" }
  ];

  return (
    <div className="report-page">
      <section className="report-hero glass-panel" aria-labelledby="report-headline">
        <div className="report-score-col">
          <p className="eyebrow eyebrow-small">EXPOSURE INDEX</p>
          <ScoreRing
            value={report.score.value}
            level={report.score.level}
            label={report.score.label}
            size={204}
          />
        </div>

        <div className="report-hero-copy">
          <div className="report-meta">
            {report.demo && <span className="pill pill-demo">演示数据</span>}
            <span>{formatDateTime(report.generatedAt)}</span>
            <span className="meta-dot" aria-hidden="true">
              ·
            </span>
            <span>{report.subject.emailMasked}</span>
            {report.subject.usernamesMasked.length > 0 && (
              <>
                <span className="meta-dot" aria-hidden="true">
                  ·
                </span>
                <span>GitHub：{report.subject.usernamesMasked.join(" / ")}</span>
              </>
            )}
          </div>
          <h1 id="report-headline">{report.headline}</h1>
          <p className="report-explanation">{report.score.explanation}</p>

          <div className="report-status-row">
            <span className={`status-chip chip-${report.summary.passwordStatus}`}>
              <KeyRound size={13} aria-hidden="true" />
              密码：{PASSWORD_STATUS_LABELS[report.summary.passwordStatus]}
            </span>
            <span className={`status-chip chip-quality-${report.dataQuality.status}`}>
              <Database size={13} aria-hidden="true" />
              数据质量：{DATA_QUALITY_LABELS[report.dataQuality.status]}
            </span>
          </div>

          <div className="stat-grid">
            {stats.map((stat) => (
              <div className="stat-tile" key={stat.label}>
                <span className="stat-value mono">
                  {stat.value}
                  {stat.suffix && <small>{stat.suffix}</small>}
                </span>
                <span className="stat-label">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {report.dataQuality.status !== "complete" && (
        <div
          className={`data-banner data-banner-${report.dataQuality.status}`}
          role="status"
          aria-live="polite"
        >
          {report.dataQuality.status === "unavailable" ? (
            <CircleAlert size={20} aria-hidden="true" />
          ) : (
            <TriangleAlert size={20} aria-hidden="true" />
          )}
          <div>
            <strong>数据质量：{DATA_QUALITY_LABELS[report.dataQuality.status]}</strong>
            <p>{report.dataQuality.message ?? "部分数据源未能完成查询，结果可能不完整。"}</p>
          </div>
        </div>
      )}

      <section className="report-section" id="priority" aria-labelledby="priority-title">
        <div className="section-heading-row">
          <div className="section-heading section-heading-left">
            <p className="eyebrow">TODAY'S TOP 3</p>
            <h2 id="priority-title">今天先做这三件事</h2>
            <p>不用一次修完所有问题；先处理最可能被利用的风险。</p>
          </div>
          {topActions.length > 0 && (
            <div className="top-progress" aria-live="polite">
              <span className="top-progress-label">
                今日进度{" "}
                <strong className="mono">
                  {doneTopCount}/{topActions.length}
                </strong>
              </span>
              <span
                className="progress-track"
                role="progressbar"
                aria-label="今日行动完成进度"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct}
              >
                <span style={{ width: `${progressPct}%` }} />
              </span>
            </div>
          )}
        </div>

        {topActions.length === 0 ? (
          <div className="empty-card glass-panel">
            <CircleCheck size={22} aria-hidden="true" />
            <div>
              <h3>暂时没有需要立即处理的事项</h3>
              <p>保持良好习惯，并在下次体检时复查。</p>
            </div>
          </div>
        ) : (
          <div className="action-grid">
            {topActions.map((action, index) => {
              const done = doneSet.has(action.id);
              return (
                <article
                  key={action.id}
                  className={`action-card glass-panel ${done ? "is-done" : ""}`}
                >
                  <div className="action-head">
                    <span className="action-rank mono" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="action-title-wrap">
                      <span className="pill pill-timeframe">
                        {TIMEFRAME_LABELS[action.timeframe]}
                      </span>
                      <h3>{action.title}</h3>
                    </div>
                    <label className="action-check">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleDone(action.id)}
                        aria-label={`标记「${action.title}」为已完成`}
                      />
                      <span className="action-check-box" aria-hidden="true">
                        <Check size={14} />
                      </span>
                    </label>
                  </div>
                  <p className="action-desc">{action.description}</p>
                  <ol className="action-steps">
                    {action.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  {done && (
                    <p className="done-note">
                      <CircleCheck size={14} aria-hidden="true" />
                      已标记完成（仅本次会话）
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {timelineGroups.length > 0 && (
        <section className="report-section" id="plan" aria-labelledby="plan-title">
          <div className="section-heading section-heading-left">
            <p className="eyebrow">THE 7-DAY PLAN</p>
            <h2 id="plan-title">接下来要做的加固</h2>
            <p>点击每一项查看具体步骤。这些行动同样只保存在本次会话的页面上。</p>
          </div>
          <div className="plan-groups">
            {timelineGroups.map((group) => (
              <div className="plan-group" key={group.key}>
                <h3 className="plan-group-title">
                  <span className={`plan-group-dot dot-${group.key}`} aria-hidden="true" />
                  {group.title}
                  <span className="plan-count mono">{group.items.length}</span>
                </h3>
                <div className="plan-list">
                  {group.items.map((action) => (
                    <details key={action.id} className="plan-item glass-panel">
                      <summary>
                        <span className="plan-summary-main">
                          <span className="plan-priority mono">P{action.priority}</span>
                          <span>{action.title}</span>
                        </span>
                        <span className="plan-summary-side">
                          <span className="pill pill-timeframe">
                            {TIMEFRAME_LABELS[action.timeframe]}
                          </span>
                          <ChevronDown size={17} className="plan-chevron" aria-hidden="true" />
                        </span>
                      </summary>
                      <div className="plan-body">
                        <p>{action.description}</p>
                        <ol className="action-steps">
                          {action.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="report-section" id="findings" aria-labelledby="findings-title">
        <div className="section-heading section-heading-left">
          <p className="eyebrow">FINDINGS</p>
          <h2 id="findings-title">体检发现</h2>
          <p>每一条都注明来源与证据；证据只用于本次本地报告展示。</p>
        </div>

        {report.findings.length === 0 ? (
          <div className="empty-card glass-panel">
            <CircleCheck size={22} aria-hidden="true" />
            <div>
              <h3>暂未发现已知的暴露信号</h3>
              <p>
                这不等于「完全没有风险」。继续使用独立密码与二次验证，并在重要账号变动后复查。
              </p>
            </div>
          </div>
        ) : (
          <div className="finding-list">
            {report.findings.map((finding: Finding) => {
              const Icon = CATEGORY_ICON[finding.category];
              const relatedActions = finding.recommendationIds
                .map((id) => actionById.get(id))
                .filter((action): action is ActionItem => Boolean(action));
              return (
                <article
                  key={finding.id}
                  className={`finding-card glass-panel finding-${finding.category}`}
                >
                  <div className="finding-head">
                    <span
                      className={`finding-icon finding-icon-${finding.category}`}
                      aria-hidden="true"
                    >
                      <Icon size={20} />
                    </span>
                    <div className="finding-title-wrap">
                      <div className="finding-badges">
                        <span className={`severity-badge sev-${finding.severity}`}>
                          {SEVERITY_LABELS[finding.severity]}
                        </span>
                        <span className="pill pill-soft">{CATEGORY_LABELS[finding.category]}</span>
                        <span className="finding-impact mono">+{finding.scoreImpact} 风险分</span>
                      </div>
                      <h3>{finding.title}</h3>
                    </div>
                  </div>
                  <p className="finding-summary">{finding.summary}</p>
                  <ul className="evidence-list">
                    {finding.evidence.map((item, index) => (
                      <li className="evidence-row" key={`${index}-${item.label}`}>
                        <span className="evidence-label">{item.label}</span>
                        <span className="evidence-value">{item.value}</span>
                      </li>
                    ))}
                  </ul>
                  {relatedActions.length > 0 && (
                    <div className="finding-actions">
                      <span className="finding-actions-label">相关行动</span>
                      {relatedActions.map((action) => (
                        <button
                          key={action.id}
                          type="button"
                          className="action-chip"
                          onClick={() => scrollToSection("priority")}
                        >
                          {action.title}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {aiSection}

      <section className="report-section" id="sources" aria-labelledby="sources-title">
        <div className="section-heading section-heading-left">
          <p className="eyebrow">TRANSPARENCY</p>
          <h2 id="sources-title">数据源与透明度</h2>
          <p>查询失败或跳过的数据源也会如实展示；状态不只依赖颜色。</p>
        </div>
        <div className="sources-card glass-panel">
          <ul className="source-list">
            {report.sources.map((source) => (
              <li className="source-row" key={source.id}>
                <span
                  className={`source-dot status-${source.status}`}
                  aria-hidden="true"
                />
                <div className="source-main">
                  <div className="source-title-line">
                    <strong>{source.label}</strong>
                    <span className={`source-status-text source-status-${source.status}`}>
                      {SOURCE_STATUS_LABELS[source.status]}
                    </span>
                  </div>
                  <p>{source.message}</p>
                  {source.attribution && (
                    <a
                      href={source.attribution.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="source-link"
                    >
                      {source.attribution.label}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
                <div className="source-side">
                  {typeof source.durationMs === "number" && (
                    <span className="source-duration mono">
                      {formatDuration(source.durationMs)}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="export-bar glass-panel" aria-labelledby="export-title">
        <div className="export-copy">
          <p className="eyebrow eyebrow-small">EXPORT</p>
          <h2 id="export-title">带走你的报告</h2>
          <p>导出只发生在你的浏览器里。报告包含证据原文，请自行妥善保管。</p>
        </div>
        <div className="export-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadReportMarkdown(report)}
          >
            <FileText size={17} aria-hidden="true" />
            导出 Markdown
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadReportJson(report)}
          >
            <Braces size={17} aria-hidden="true" />
            导出 JSON
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShareOpen(true)}
          >
            <ImageIcon size={17} aria-hidden="true" />
            生成分享卡
          </button>
          <button type="button" className="btn btn-ghost" onClick={onReset}>
            <RotateCcw size={16} aria-hidden="true" />
            重新体检
          </button>
        </div>
      </section>

      <aside className="report-disclaimer glass-panel">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>
          <strong>报告说明：</strong>
          {report.disclaimer}
        </p>
      </aside>

      {shareOpen && (
        <ShareCardModal
          report={report}
          demoWatermark={demoWatermark}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}
