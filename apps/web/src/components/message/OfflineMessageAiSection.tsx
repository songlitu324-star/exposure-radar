import { LockKeyhole, Sparkles } from "lucide-react";

/**
 * 离线页专用的 AI 边界说明：不包含 API 客户端、Key 输入框或模型调用。
 */
export function OfflineMessageAiSection() {
  return (
    <section className="report-section" id="message-ai" aria-labelledby="message-ai-title">
      <div className="section-heading section-heading-left">
        <p className="eyebrow">OPTIONAL AI READING</p>
        <h2 id="message-ai-title">让 AI 把可疑信号讲得更清楚</h2>
        <p>
          在本地完整版中，AI 只解释本地规则已经算出的风险，不参与判定、不改变分数，且必须由你手动触发。离线页不包含这部分能力。
        </p>
      </div>
      <div className="ai-card glass-panel">
        <div className="ai-card-head">
          <div className="ai-title-group">
            <span className="ai-icon" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <h3>DeepSeek 鉴别解读（本地版可选）</h3>
              <p>本页只做离线规则鉴别，不调用任何模型。</p>
            </div>
          </div>
          <div className="ai-badges">
            <span className="pill pill-ai">手动触发</span>
            <span className="pill pill-soft">仅脱敏摘要</span>
          </div>
        </div>
        <div className="ai-intro">
          <p>
            离线页把规则引擎和界面直接装进浏览器，CSP 设置 connect-src 'none'。这里没有密钥输入框、没有 API 客户端，也不会展示已生成的 AI 解读。
          </p>
          <ul className="ai-privacy-list">
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              离线页：消息文本只留在当前标签页内存，所有判断都在本机浏览器内完成。
            </li>
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              想要 AI 解读？请在电脑上运行开源的本地版本，并由你手动点击生成。
            </li>
          </ul>
        </div>
        <button type="button" className="btn btn-ai ai-generate" disabled>
          <Sparkles size={17} aria-hidden="true" />
          生成 AI 鉴别解读（离线页禁用）
        </button>
        <p className="ai-footnote">
          <LockKeyhole size={14} aria-hidden="true" />
          AI 解读是可选的解释层，可能出错，不替代专业反诈建议。骗术雷达 AI 已通过模拟测试；2026-12-31 完成的是体检 AI 的真实 DeepSeek 成功调用验证，骗术雷达 AI 的真实成功调用仍待验证。
        </p>
      </div>
    </section>
  );
}
