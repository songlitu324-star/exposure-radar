import { LockKeyhole, Sparkles } from "lucide-react";

/**
 * 静态演示页专用的 AI 面板占位。
 * 不引入 API 客户端，不提供 Key 输入框，也不会发起任何模型调用。
 */
export function StaticDemoAiSection() {
  return (
    <section className="report-section" id="ai" aria-labelledby="ai-title">
      <div className="section-heading section-heading-left">
        <p className="eyebrow">OPTIONAL AI READING</p>
        <h2 id="ai-title">让 AI 把结果讲得更像人话</h2>
        <p>
          它只负责解释已经算好的风险，不参与判定、不改变分数。仅发送打码邮箱与结构化摘要；原始邮箱、用户名、密码和证据原文不会发送给模型。
        </p>
      </div>

      <div className="ai-card glass-panel">
        <div className="ai-card-head">
          <div className="ai-title-group">
            <span className="ai-icon" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <h3>DeepSeek 深度解读</h3>
              <p>把风险摘要改写成个性化说明与行动建议。</p>
            </div>
          </div>
          <div className="ai-badges">
            <span className="pill pill-ai">手动触发</span>
            <span className="pill pill-soft">仅脱敏摘要</span>
          </div>
        </div>

        <div className="ai-intro">
          <p>
            真实版本中，只有你手动点击生成按钮后，本地服务才会按字段白名单裁剪出脱敏的结构化摘要发送给模型。
            当前页面是只读的静态演示，不包含 Key 输入框，也不会生成 AI 解读。
          </p>
          <ul className="ai-privacy-list">
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              实际发送：打码邮箱、汇总数字、问题分类、严重度、风险标题、分数与行动标题。
            </li>
            <li>
              <LockKeyhole size={15} aria-hidden="true" />
              不会发送：原始邮箱、用户名、密码、泄露来源明细与证据原文。
            </li>
          </ul>
        </div>

        <button type="button" className="btn btn-ai ai-generate" disabled>
          <Sparkles size={17} aria-hidden="true" />
          生成 AI 深度解读（静态演示禁用）
        </button>

        <p className="ai-footnote">
          <LockKeyhole size={14} aria-hidden="true" />
          AI 解读是可选的解释层，可能出错，不替代专业安全建议；当前状态：已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证。
        </p>
      </div>
    </section>
  );
}
