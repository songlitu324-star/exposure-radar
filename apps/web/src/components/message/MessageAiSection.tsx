import { useState } from "react";
import type { MessageReport } from "@exposure-radar/core/message";
import { formatDateTime } from "@exposure-radar/core/presentation";
import {
  CircleAlert,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  Sparkles
} from "lucide-react";
import { explainMessage, normalizeApiError } from "../../api";

interface MessageAiSectionProps {
  report: MessageReport;
  serverConfigured: boolean;
  onUpdate: (report: MessageReport) => void;
}

export function MessageAiSection({ report, serverConfigured, onUpdate }: MessageAiSectionProps) {
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [showKeyField, setShowKeyField] = useState(!serverConfigured);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const explanation = report.ai;
  const keyFieldVisible = showKeyField || !serverConfigured;

  async function handleGenerate(): Promise<void> {
    const trimmedKey = apiKey.trim();
    if (!serverConfigured && !trimmedKey) {
      setError("请输入 DeepSeek API Key 后再生成解读。");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const next = await explainMessage(report, trimmedKey || undefined);
      onUpdate({ ...report, ai: next });
    } catch (caught) {
      setError(normalizeApiError(caught));
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="report-section" id="message-ai" aria-labelledby="message-ai-title">
      <div className="section-heading section-heading-left">
        <p className="eyebrow">OPTIONAL AI READING</p>
        <h2 id="message-ai-title">让 AI 把可疑信号讲得更清楚</h2>
        <p>
          它只解释本地规则已经算出的风险，不参与判定、不改变分数。只有你主动点击生成后，本机服务才会发送白名单脱敏摘要；消息原文、证据片段和链接域名不会发送给模型。
        </p>
      </div>

      <div className="ai-card glass-panel">
        <div className="ai-card-head">
          <div className="ai-title-group">
            <span className="ai-icon" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <h3>DeepSeek 鉴别解读</h3>
              <p>把风险结论改写为通俗说明与下一步行动建议。</p>
            </div>
          </div>
          <div className="ai-badges">
            <span className="pill pill-ai">手动触发</span>
            <span className="pill pill-soft">仅脱敏摘要</span>
          </div>
        </div>

        {!showKeyField && serverConfigured && (
          <div className="ai-key-configured">
            <span>
              <KeyRound size={15} aria-hidden="true" />
              本次将由本机服务使用已配置的 DeepSeek Key 发起调用。
            </span>
            <button type="button" className="link-button" onClick={() => setShowKeyField(true)}>
              改用我自己的 Key
            </button>
          </div>
        )}

        {keyFieldVisible && (
          <div className="field ai-key-field">
            <label htmlFor="message-deepseek-key">
              DeepSeek API Key
              <span className="label-optional">仅本次会话使用</span>
            </label>
            <div className="input-wrap has-action">
              <KeyRound size={17} className="input-icon" aria-hidden="true" />
              <input
                id="message-deepseek-key"
                name="message-deepseek-key"
                type={showApiKey ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder={serverConfigured ? "留空使用服务端已配置的 Key" : "sk-..."}
                value={apiKey}
                onChange={(event) => {
                  setApiKey(event.target.value);
                  setError(null);
                }}
                aria-describedby="message-deepseek-key-help"
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowApiKey((value) => !value)}
                aria-label={showApiKey ? "隐藏 DeepSeek API Key" : "显示 DeepSeek API Key"}
              >
                {showApiKey ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <p className="field-help" id="message-deepseek-key-help">
              仅发送到本机服务内存，不保存、不写入报告；单次请求在服务端超时。刷新页面即清空。
              {serverConfigured && (
                <>
                  {" "}
                  <button type="button" className="link-button" onClick={() => setShowKeyField(false)}>
                    使用服务端已配置的 Key
                  </button>
                </>
              )}
            </p>
          </div>
        )}

        {!explanation && (
          <div className="ai-intro">
            <p>
              生成后你会得到：一段总述、最多 6 条风险要点和一份行动建议。所有内容都会标明为 AI 生成，而不是鉴别结论本身。
            </p>
            <ul className="ai-privacy-list">
              <li>
                <LockKeyhole size={15} aria-hidden="true" />
                实际发送：风险等级与分数、来源渠道、对方自称、命中信号的类别/严重度/标题与分值，以及链接数量统计。
              </li>
              <li>
                <LockKeyhole size={15} aria-hidden="true" />
                不会发送：消息原文、证据片段、完整域名或 URL、验证码、密码或任何个人信息。
              </li>
            </ul>
          </div>
        )}

        {error && (
          <div className="inline-error" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          className="btn btn-ai ai-generate"
          onClick={() => void handleGenerate()}
          disabled={generating}
        >
          {explanation ? (
            <RefreshCw size={17} aria-hidden="true" className={generating ? "spin" : ""} />
          ) : (
            <Sparkles size={17} aria-hidden="true" />
          )}
          {generating ? "正在生成脱敏解读…" : explanation ? "重新生成 AI 解读" : "生成 AI 鉴别解读"}
        </button>

        {explanation && (
          <div className="ai-result" aria-live="polite">
            <div className="ai-result-head">
              <div>
                <span className="pill pill-ai">AI 生成</span>
                <span className="ai-model mono">{explanation.model}</span>
              </div>
              <span className="ai-time">{formatDateTime(explanation.generatedAt)}</span>
            </div>
            <p className="ai-summary">{explanation.summary}</p>
            <div className="ai-result-grid">
              <div>
                <h4>值得注意的信号</h4>
                <ul className="ai-highlight-list">
                  {explanation.riskHighlights.map((item, index) => (
                    <li key={`${index}-${item.slice(0, 12)}`}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4>接下来这样做</h4>
                <ol className="ai-plan-list">
                  {explanation.actionPlan.map((item, index) => (
                    <li key={`${index}-${item.slice(0, 12)}`}>{item}</li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        )}

        <p className="ai-footnote">
          <LockKeyhole size={14} aria-hidden="true" />
          AI 解读是可选的解释层，可能出错，不替代专业反诈建议；风险结论与行动清单始终来自本地确定性规则。当前状态：模拟测试已通过；骗术雷达 AI 的真实 DeepSeek 成功调用仍待验证（体检 AI 已于 2026-12-31 验证成功）。
        </p>
      </div>
    </section>
  );
}
