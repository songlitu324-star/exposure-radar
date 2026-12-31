import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { ScoreLevel } from "@exposure-radar/core";
import {
  MESSAGE_CATEGORY_LABELS,
  MESSAGE_CHANNEL_LABELS,
  MESSAGE_CLAIMED_IDENTITY_LABELS,
  MESSAGE_LINK_RISK_LABELS,
  MESSAGE_SAMPLES,
  MESSAGE_SEVERITY_LABELS,
  MESSAGE_TEXT_MAX_CHARS,
  type ClaimedIdentity,
  type MessageChannel,
  type MessageCheckInput,
  type MessageReport,
  type MessageRiskLevel,
  type MessageSample
} from "@exposure-radar/core/message";
import { formatDateTime } from "@exposure-radar/core/presentation";
import {
  ArrowRight,
  ArrowUpRight,
  Braces,
  CircleAlert,
  CircleCheck,
  Eye,
  FileText,
  ListChecks,
  LockKeyhole,
  RotateCcw,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles,
  TriangleAlert
} from "lucide-react";
import { downloadMessageJson, downloadMessageMarkdown } from "../../message-export";
import { ScoreRing } from "../ScoreRing";

interface MessageWorkbenchProps {
  mode: "local" | "offline";
  onAnalyze: (input: MessageCheckInput) => MessageReport | Promise<MessageReport>;
  renderAi?: (report: MessageReport, updateReport: (next: MessageReport) => void) => ReactNode;
}

function toScoreLevel(level: MessageRiskLevel): ScoreLevel {
  if (level === "high") return "critical";
  if (level === "medium") return "high";
  if (level === "low") return "low";
  return "unknown";
}

function scrollToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

export function MessageWorkbench({ mode, onAnalyze, renderAi }: MessageWorkbenchProps) {
  const [text, setText] = useState("");
  const [channel, setChannel] = useState<MessageChannel>("unknown");
  const [claimedIdentity, setClaimedIdentity] = useState<ClaimedIdentity>("unknown");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [report, setReport] = useState<MessageReport | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const reportId = report?.id ?? null;
  useLayoutEffect(() => {
    if (reportId) scrollToTop();
  }, [reportId]);

  function resetAll(): void {
    setReport(null);
    setText("");
    setChannel("unknown");
    setClaimedIdentity("unknown");
    setFieldError(null);
    setRequestError(null);
    window.setTimeout(() => textRef.current?.focus(), 0);
  }

  function applySample(sample: MessageSample): void {
    setText(sample.text);
    setChannel(sample.channel);
    setClaimedIdentity(sample.claimedIdentity);
    setFieldError(null);
    setRequestError(null);
    setReport(null);
    window.setTimeout(() => textRef.current?.focus(), 0);
  }

  async function handleAnalyze(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setFieldError("请粘贴要鉴别的消息原文。");
      textRef.current?.focus();
      return;
    }
    if (trimmed.length > MESSAGE_TEXT_MAX_CHARS) {
      setFieldError(`消息过长，请控制在 ${MESSAGE_TEXT_MAX_CHARS} 个字符以内。`);
      textRef.current?.focus();
      return;
    }
    setFieldError(null);
    setRequestError(null);
    setAnalyzing(true);
    try {
      const next = await Promise.resolve(
        onAnalyze({ text: trimmed, channel, claimedIdentity })
      );
      setText(trimmed);
      setReport(next);
    } catch (caught) {
      setRequestError(
        caught instanceof Error && caught.message
          ? caught.message
          : mode === "offline"
            ? "本地规则分析失败，请检查输入后重试。"
            : "无法连接本机服务，请确认服务已启动后重试。"
      );
    } finally {
      setAnalyzing(false);
    }
  }

  if (report) {
    return (
      <MessageReportView
        report={report}
        mode={mode}
        onUpdateReport={setReport}
        onEdit={() => setReport(null)}
        onReset={resetAll}
        renderAi={renderAi}
      />
    );
  }

  return (
    <div className="message-page">
      <section className="message-intro" aria-labelledby="message-page-title">
        <div className="message-intro-copy">
          <p className="eyebrow">
            <span className="pulse-dot" aria-hidden="true" />
            骗术雷达 · {mode === "offline" ? "离线版" : "本地版"} · v0.2
          </p>
          <h1 id="message-page-title">
            先别点，
            <br />
            <span className="text-gradient">先看清这句话。</span>
          </h1>
          <p className="hero-lead">
            把可疑短信、微信或电话话术贴进来。本地确定性规则会检查身份冒充、索要验证码、转账诱导、紧急施压和可疑链接的字面特征，并告诉你先做什么、怎么核实。
          </p>
          <ul className="trust-list" aria-label="骗术雷达特性">
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              {mode === "offline" ? "零网络请求" : "原文只在本地"}
            </li>
            <li>
              <ShieldCheck size={15} aria-hidden="true" />
              不访问链接
            </li>
            <li>
              <ScanSearch size={15} aria-hidden="true" />
              纯规则可解释
            </li>
            <li>
              <Sparkles size={15} aria-hidden="true" />
              {mode === "offline" ? "不调用模型" : "AI 只读脱敏摘要"}
            </li>
          </ul>
          <p className="hero-privacy-note">
            <LockKeyhole size={15} aria-hidden="true" />
            {mode === "offline"
              ? "离线页把规则引擎直接装进浏览器；消息文本只留在当前标签页内存，刷新即清空。"
              : "文本只发往本机 127.0.0.1 规则服务；不写日志、不存数据库、不发送给 AI，除非你另行点击 AI 解读。"}
          </p>
        </div>

        <aside className="message-boundary glass-panel" aria-labelledby="message-boundary-title">
          <p className="eyebrow eyebrow-small">WHAT IT DOES NOT DO</p>
          <h2 id="message-boundary-title">它只读字面，不碰你的账号。</h2>
          <ul className="message-boundary-list">
            <li>
              <CircleCheck size={17} aria-hidden="true" />
              <span>不点击、不访问消息里的任何链接或二维码</span>
            </li>
            <li>
              <CircleCheck size={17} aria-hidden="true" />
              <span>不查询手机号、账号、社工库或外部情报</span>
            </li>
            <li>
              <CircleCheck size={17} aria-hidden="true" />
              <span>不把消息原文、证据片段或链接域名发给 AI</span>
            </li>
            <li>
              <CircleCheck size={17} aria-hidden="true" />
              <span>报告只留在当前页面内存，刷新即清空</span>
            </li>
          </ul>
          <div className="honesty-note message-honesty">
            <TriangleAlert size={17} aria-hidden="true" />
            <p>
              <strong>边界说明：</strong>
              未命中任何规则不等于消息一定安全。拿不准时，请通过你自己找到的官方 App 或官方号码核实。
            </p>
          </div>
        </aside>
      </section>

      <section className="message-compose glass-panel" aria-labelledby="message-compose-title">
        <div className="message-compose-head">
          <div>
            <p className="eyebrow eyebrow-small">PASTE THE MESSAGE</p>
            <h2 id="message-compose-title">粘贴可疑消息原文</h2>
            <p className="scan-subtitle">
              最多 {MESSAGE_TEXT_MAX_CHARS} 个字符。建议保留原话中的号码、金额和催促语气；不要在这里填写真实密码或完整银行卡号。
            </p>
          </div>
          <span className="local-badge">
            <Server size={13} aria-hidden="true" />
            {mode === "offline" ? "浏览器离线运行" : "仅本机服务"}
          </span>
        </div>

        {requestError && (
          <div className="form-alert" role="alert">
            <CircleAlert size={18} aria-hidden="true" />
            <span>{requestError}</span>
          </div>
        )}

        <form onSubmit={(event) => void handleAnalyze(event)} noValidate>
          <div className="message-form-grid">
            <div className="message-form-main">
              <div className="field">
                <label htmlFor="message-text">
                  消息文字
                  <span className="label-optional">必填</span>
                </label>
                <div className={`message-textarea-wrap ${fieldError ? "has-error" : ""}`}>
                  <textarea
                    ref={textRef}
                    id="message-text"
                    name="message-text"
                    rows={9}
                    maxLength={MESSAGE_TEXT_MAX_CHARS}
                    spellCheck={false}
                    placeholder="粘贴可疑短信、聊天记录或邮件文字……"
                    value={text}
                    onChange={(event) => {
                      setText(event.target.value);
                      if (fieldError) setFieldError(null);
                    }}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={fieldError ? "message-error" : "message-help"}
                  />
                </div>
                <div className="message-field-meta">
                  {fieldError ? (
                    <p className="field-error" id="message-error" role="alert">
                      {fieldError}
                    </p>
                  ) : (
                    <p className="field-help" id="message-help">
                      只分析文字与链接字面特征；不会点击或访问链接。
                    </p>
                  )}
                  <span className="message-char-count mono" aria-hidden="true">
                    {text.length}/{MESSAGE_TEXT_MAX_CHARS}
                  </span>
                </div>
              </div>

              <div className="message-form-row">
                <div className="field">
                  <label htmlFor="message-channel">
                    来源渠道
                    <span className="label-optional">可选</span>
                  </label>
                  <select
                    id="message-channel"
                    name="message-channel"
                    className="message-select"
                    value={channel}
                    onChange={(event) => setChannel(event.target.value as MessageChannel)}
                  >
                    {(Object.entries(MESSAGE_CHANNEL_LABELS) as Array<[MessageChannel, string]>).map(
                      ([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="message-identity">
                    对方自称
                    <span className="label-optional">可选</span>
                  </label>
                  <select
                    id="message-identity"
                    name="message-identity"
                    className="message-select"
                    value={claimedIdentity}
                    onChange={(event) =>
                      setClaimedIdentity(event.target.value as ClaimedIdentity)
                    }
                  >
                    {(
                      Object.entries(MESSAGE_CLAIMED_IDENTITY_LABELS) as Array<
                        [ClaimedIdentity, string]
                      >
                    ).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="message-submit-row">
                <button
                  type="submit"
                  className="btn btn-primary scan-submit message-submit"
                  disabled={analyzing}
                >
                  <span className="btn-label">
                    <ScanSearch size={18} aria-hidden="true" />
                    {analyzing ? "正在本地鉴别…" : "开始本地鉴别"}
                  </span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={resetAll}
                  disabled={analyzing}
                >
                  清空
                </button>
              </div>
              <p className="form-privacy-note">
                <LockKeyhole size={14} aria-hidden="true" />
                {mode === "offline"
                  ? "纯浏览器规则：文本只留在当前标签页内存，零网络请求、不调用模型。"
                  : "文本只会发往本机 127.0.0.1 的规则服务；不写日志、不入库；默认不调用 AI。"}
              </p>
            </div>

            <aside className="message-samples" aria-labelledby="message-samples-title">
              <h3 id="message-samples-title">不知道怎么写？试试虚构示例</h3>
              <p>以下示例均为虚构文本，链接使用保留域名 .invalid，不会指向真实网站。</p>
              <div className="message-sample-list">
                {MESSAGE_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="message-sample"
                    onClick={() => applySample(sample)}
                    title={`填入示例：${sample.label}`}
                  >
                    <span>
                      <strong>{sample.label}</strong>
                      <small>{sample.hint}</small>
                    </span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </aside>
          </div>
        </form>
      </section>

      <section className="message-steps" aria-label="使用步骤">
        <article className="message-step glass-panel">
          <span className="message-step-icon">
            <Eye size={20} aria-hidden="true" />
          </span>
          <h3>只做字面检查</h3>
          <p>匹配确定性规则：身份冒充、验证码、密码、转账、垫付、保密、屏幕共享等常见骗术信号。</p>
        </article>
        <article className="message-step glass-panel">
          <span className="message-step-icon message-step-icon-blue">
            <Server size={20} aria-hidden="true" />
          </span>
          <h3>链接不访问、不查库</h3>
          <p>域名只做静态字面分析并做防误触展示；不要求联网，也不查询手机号、账号或社工库。</p>
        </article>
        <article className="message-step glass-panel">
          <span className="message-step-icon message-step-icon-violet">
            <ListChecks size={20} aria-hidden="true" />
          </span>
          <h3>给动作，不替代判断</h3>
          <p>先停止操作、再独立核实；如果已经转账或泄露验证码，立即止损和保存证据。</p>
        </article>
      </section>
    </div>
  );
}

interface MessageReportViewProps {
  report: MessageReport;
  mode: "local" | "offline";
  onUpdateReport: (next: MessageReport) => void;
  onEdit: () => void;
  onReset: () => void;
  renderAi?: (report: MessageReport, updateReport: (next: MessageReport) => void) => ReactNode;
}

function MessageReportView({
  report,
  mode,
  onUpdateReport,
  onEdit,
  onReset,
  renderAi
}: MessageReportViewProps) {
  const channelLabel = MESSAGE_CHANNEL_LABELS[report.context.channel];
  const identityLabel = MESSAGE_CLAIMED_IDENTITY_LABELS[report.context.claimedIdentity];
  const riskValue = report.risk.value;
  const stats = [
    {
      label: "风险指数",
      value: riskValue === null ? "—" : String(riskValue),
      suffix: riskValue === null ? "" : "/100"
    },
    { label: "可疑信号", value: String(report.findings.length), suffix: "项" },
    { label: "静态检查链接", value: String(report.links.length), suffix: "条" },
    { label: "消息长度", value: String(report.textLength), suffix: "字符" }
  ];
  const cautious = report.risk.level === "low" || report.risk.level === "unknown";

  return (
    <div className={`message-page message-report-page message-risk-${report.risk.level}`}>
      <div className="message-report-toolbar">
        <div>
          <p className="eyebrow">
            <span className="pulse-dot" aria-hidden="true" />
            骗术雷达 · {mode === "offline" ? "浏览器离线分析报告" : "本地规则分析报告"}
          </p>
        </div>
        <div className="message-toolbar-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>
            <RotateCcw size={15} aria-hidden="true" />
            修改并重测
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            换一条消息
          </button>
        </div>
      </div>

      <section
        className={`report-hero glass-panel message-result-hero message-result-${report.risk.level}`}
        aria-labelledby="message-result-headline"
      >
        <div className="report-score-col">
          <p className="eyebrow eyebrow-small">MESSAGE RISK INDEX</p>
          <ScoreRing
            value={report.risk.value}
            level={toScoreLevel(report.risk.level)}
            label={report.risk.label}
            size={192}
          />
          <span className={`message-risk-chip message-risk-chip-${report.risk.level}`}>
            {report.risk.label}
          </span>
        </div>
        <div className="report-hero-copy">
          <div className="report-meta">
            <span className="pill pill-soft">
              {mode === "offline" ? "离线 · 零网络" : "本地规则"}
            </span>
            <span>{formatDateTime(report.generatedAt)}</span>
            <span className="meta-dot" aria-hidden="true">
              ·
            </span>
            <span>报告不复述消息原文</span>
          </div>
          <h1 id="message-result-headline">{report.risk.headline}</h1>
          <p className="report-explanation">{report.risk.explanation}</p>
          <div className="report-status-row">
            <span className="status-chip">
              <ScanSearch size={13} aria-hidden="true" />
              来源：{channelLabel}
            </span>
            <span className="status-chip">
              <ShieldCheck size={13} aria-hidden="true" />
              对方自称：{identityLabel}
            </span>
            <span className="status-chip">风险指数越高越危险</span>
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

      {cautious && (
        <div className="data-banner message-caution" role="note">
          <TriangleAlert size={20} aria-hidden="true" />
          <div>
            <strong>
              {report.risk.level === "unknown"
                ? "信息不足，无法判断这条消息"
                : "暂未发现明显特征，但这不等于安全"}
            </strong>
            <p>
              {report.risk.level === "unknown"
                ? "消息太短或有效内容不足。请提供完整原文；不要因为“无法判断”就轻信对方。"
                : "本地规则只能识别常见话术模式。只要涉及转账、验证码或个人信息，仍请通过自行找到的官方渠道核实。"}
            </p>
          </div>
        </div>
      )}

      <section className="report-section" aria-labelledby="message-actions-title">
        <div className="section-heading section-heading-left">
          <p className="eyebrow">ACT NOW</p>
          <h2 id="message-actions-title">先停一下，再核实</h2>
          <p>不要按对方给的链接、号码或步骤操作；先做下面这些。</p>
        </div>
        <div className="message-action-grid">
          <article className="message-action-panel glass-panel">
            <div className="message-action-head">
              <span className="message-action-icon message-action-icon-stop" aria-hidden="true">
                <CircleAlert size={20} />
              </span>
              <div>
                <h3>先不要做</h3>
                <p>把节奏慢下来，别让对方的话术推着你行动。</p>
              </div>
            </div>
            <ol className="message-action-list">
              {report.actions.stop.map((action) => (
                <li key={action.id}>
                  <strong>{action.title}</strong>
                  <span>{action.detail}</span>
                </li>
              ))}
            </ol>
          </article>
          <article className="message-action-panel glass-panel">
            <div className="message-action-head">
              <span className="message-action-icon message-action-icon-verify" aria-hidden="true">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h3>安全核实</h3>
                <p>用你自己找到的官方渠道，不回拨、不点对方给的链接。</p>
              </div>
            </div>
            <ol className="message-action-list">
              {report.actions.verify.map((action) => (
                <li key={action.id}>
                  <strong>{action.title}</strong>
                  <span>{action.detail}</span>
                </li>
              ))}
            </ol>
          </article>
        </div>
      </section>

      <section className="report-section" aria-labelledby="message-findings-title">
        <div className="section-heading section-heading-left">
          <p className="eyebrow">FINDINGS</p>
          <h2 id="message-findings-title">
            命中的风险信号
            {report.findings.length > 0 && (
              <span className="message-count-badge">{report.findings.length}</span>
            )}
          </h2>
          <p>每一条都说明触发了哪类话术、权重多少，以及命中的文字片段。片段仅用于解释判断依据。</p>
        </div>

        {report.findings.length === 0 ? (
          <div className="empty-card glass-panel">
            <CircleCheck size={22} aria-hidden="true" />
            <div>
              <h3>本地规则没有命中明显诈骗特征</h3>
              <p>
                这不等于「消息一定安全」。如果对方要求转账、提供验证码或个人信息，请通过自行找到的官方渠道核实。
              </p>
            </div>
          </div>
        ) : (
          <div className="message-finding-list">
            {report.findings.map((finding) => (
              <article
                key={finding.id}
                className={`finding-card glass-panel message-finding message-finding-${finding.severity}`}
              >
                <div className="message-finding-head">
                  <div className="finding-title-wrap">
                    <div className="finding-badges">
                      <span className={`severity-badge sev-${finding.severity}`}>
                        {MESSAGE_SEVERITY_LABELS[finding.severity]}风险
                      </span>
                      <span className="pill pill-soft">
                        {MESSAGE_CATEGORY_LABELS[finding.category]}
                      </span>
                      <span className="finding-impact mono">+{finding.score} 分</span>
                    </div>
                    <h3>{finding.title}</h3>
                  </div>
                </div>
                <p className="finding-summary">{finding.summary}</p>
                {finding.evidence.length > 0 && (
                  <div className="message-evidence">
                    <span className="evidence-label">命中的文字片段</span>
                    <div className="message-evidence-chips">
                      {finding.evidence.map((item, index) => (
                        <span className="message-evidence-chip" key={`${index}-${item}`}>
                          {item}
                        </span>
                      ))}
                    </div>
                    <p className="message-evidence-note">
                      片段只来自你输入的文本，用于说明触发原因；不会发送给 AI，也不会出现在分享素材中。
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {report.links.length > 0 && (
        <section className="report-section" aria-labelledby="message-links-title">
          <div className="section-heading section-heading-left">
            <p className="eyebrow">LINK CHECK · STATIC ONLY</p>
            <h2 id="message-links-title">链接静态检查</h2>
            <p>
              以下域名仅做字面分析，没有访问、没有解析页面内容。域名以不可点击文本展示，请勿手动打开。
            </p>
          </div>
          <div className="message-link-list">
            {report.links.map((link) => (
              <article
                key={link.domain}
                className={`message-link-card glass-panel message-link-${link.risk}`}
              >
                <div className="message-link-head">
                  <code className="message-link-domain">{link.domain}</code>
                  <div className="message-link-badges">
                    {link.reserved && <span className="pill pill-demo">保留示例域名</span>}
                    <span className={`message-link-risk message-link-risk-${link.risk}`}>
                      {MESSAGE_LINK_RISK_LABELS[link.risk] ?? link.risk}
                    </span>
                  </div>
                </div>
                {link.flags.length > 0 ? (
                  <ul className="message-link-flags">
                    {link.flags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="message-link-none">未发现明显的域名伪装或诱导词。未访问链接，也不保证页面安全。</p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="message-emergency glass-panel" aria-labelledby="message-emergency-title">
        <div className="message-action-head">
          <span className="message-action-icon message-action-icon-emergency" aria-hidden="true">
            <TriangleAlert size={20} />
          </span>
          <div>
            <p className="eyebrow">IF YOU ALREADY ACTED</p>
            <h2 id="message-emergency-title">如果已经转账、泄露验证码或安装了软件</h2>
            <p>先止损，再保存证据和举报；不要相信“再转一笔就能退款”。</p>
          </div>
        </div>
        <ol className="message-action-list message-emergency-list">
          {report.actions.emergency.map((action) => (
            <li key={action.id}>
              <strong>{action.title}</strong>
              <span>{action.detail}</span>
            </li>
          ))}
        </ol>
      </section>

      {renderAi?.(report, onUpdateReport)}

      <section className="export-bar glass-panel" aria-labelledby="message-export-title">
        <div className="export-copy">
          <p className="eyebrow eyebrow-small">EXPORT</p>
          <h2 id="message-export-title">带走这份鉴别报告</h2>
          <p>导出只在浏览器里生成。报告会包含命中的文字片段，请自行妥善保管，不要公开分享原文。</p>
        </div>
        <div className="export-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadMessageMarkdown(report)}
          >
            <FileText size={17} aria-hidden="true" />
            导出 Markdown
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadMessageJson(report)}
          >
            <Braces size={17} aria-hidden="true" />
            导出 JSON
          </button>
          <button type="button" className="btn btn-ghost" onClick={onEdit}>
            <RotateCcw size={16} aria-hidden="true" />
            修改并重测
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
      <p className="message-report-footnote">
        <LockKeyhole size={14} aria-hidden="true" />
        {mode === "offline"
          ? "离线页只做本地规则检查，不调用任何 API 或模型，也不访问消息中的链接。"
          : "本地规则检查不访问消息中的链接；AI 解读仅在你手动点击后发送白名单脱敏摘要。"}
      </p>
    </div>
  );
}
