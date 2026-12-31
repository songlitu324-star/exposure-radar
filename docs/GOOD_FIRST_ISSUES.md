# Good First Issues（可直接发布的入门任务）

> 使用方式：仓库已创建，但以下 Issue 尚未创建；维护者可按每个任务的标题、标签与正文逐条创建 Issue，并加上仓库中已有的 `good first issue` 标签。每个任务都应能在 1–3 小时内完成或拆成更小 PR；创建前请确认尚未被实现。
>
> 统一提醒：仅使用内置虚构演示数据或测试夹具；不要提交真实 Key、真实邮箱、真实消息原文或真实扫描报告；涉及截图必须来自静态演示/离线页/虚构数据。v0.2 已实现「骗术雷达」；以下 Issue 仍待维护者创建，领取前请先在仓库 issue 区确认是否已被实现。

## 1. 补全两份隐私文档的英文版本

**标签**：`good first issue`, `documentation`, `i18n`  
**正文**：

`docs/PRIVACY.md` 与 `docs/THREAT_MODEL.md` 目前以中文为主，顶部只有英文摘要。英文读者难以完整了解数据流与残余风险。

**要做的事**

- 在不改变中文原文含义的前提下，为两份文档提供完整英文版本（可新增 `docs/PRIVACY.en.md`、`docs/THREAT_MODEL.en.md`，并在中英文文档顶部互链）。
- 必须保留精确事实：风险指数越高越危险；AI 仅手动触发；发送字段包含打码邮箱；体检 AI 状态为“mock tests passed; real DeepSeek success call verified on 2026-12-31”（错误分支仍主要由模拟测试覆盖）；骗术雷达消息 AI 仅为 mock tests，真实成功调用仍待验证；离线页不调用模型、零网络请求；本地服务无 Host 头白名单、无鉴权，仅绑定回环地址。
- 更新 `README.en.md` 的链接指向英文文档。

**验收标准**

- 新增英文文档链接有效，中文文档的 English summary 可引导到完整英文版。
- 不新增未经验证的隐私承诺（不要写“完全离线”“零数据外发”）。
- `pnpm typecheck && pnpm test` 不受影响。

**参考位置**：`docs/PRIVACY.md`、`docs/THREAT_MODEL.md`、`README.en.md`。

---

## 2. 在 README 增加“常见问题（FAQ）”

**标签**：`good first issue`, `documentation`  
**正文**：

新读者最常问的边界问题散落在 README 不同章节；需要一份中英文对照、能快速扫完的 FAQ。

**要做的事**

- 在 `README.md` 与 `README.en.md` 各增加“常见问题 / FAQ”一节，至少回答：
  - 本地优先是不是完全离线？（不是，上游数据源会收到必要标识符）
  - 为什么默认要查 LeakCheck / XposedOrNot？XposedOrNot 返回 403 怎么办？
  - 我的报告会被保存吗？如何删除？
  - 为什么风险指数 92 是“严重”而不是高分？
  - “修复后 18 分”是产品复测出来的吗？（不是，是示意，产品不会自动复测降分）
  - 为什么不查询手机号、证件号或国内社交平台？
  - AI 解读现在能真实调用吗？（体检 AI 可以：2026-12-31 已完成维护者本机真实 DeepSeek 成功调用验证，仅手动触发、需要用户自备 Key；骗术雷达消息 AI 目前仅通过模拟测试，真实成功调用仍待验证；静态演示与离线页不调用模型）
  - 骗术雷达会打开我粘贴的链接、查询手机号或上传原文吗？（不会；链接只做字面分析且不可点击，本地 Web 只用回环规则接口、不写日志/数据库，离线页 CSP `connect-src 'none'` 且零网络请求）
- 内容与 `docs/PRIVACY.md`、`docs/THREAT_MODEL.md` 保持一致，并加中文/英文互相跳转锚点。

**验收标准**

- 两文 FAQ 事实一致、链接/锚点可用；无夸张营销或不实承诺。
- 不改变既有数据源表的真实内容。

**参考位置**：`README.md`、`README.en.md`、`docs/PRIVACY.md`、`docs/THREAT_MODEL.md`。

---

## 3. 为文档增加本地相对链接检查脚本并接入 CI

**标签**：`good first issue`, `docs`, `ci`  
**正文**：

README 与文档数量增多后，文件名/锚点变更可能悄悄产生坏链；需要一个轻量本地检查脚本。

**要做的事**

- 新增 `scripts/check-doc-links.mjs`：扫描根目录与 `docs/` 下的 Markdown 文件，验证相对文件链接存在；对 `#anchor` 锚点做基础校验（GitHub 风格 slug，大小写/标点规则需写明限制）；忽略 `http(s)://`、`mailto:` 与代码块中的示例链接。
- 不依赖新 npm 包；Node 标准库实现；输出清晰的失败文件与行号，失败时退出码非 0。
- 在 `.github/workflows/ci.yml` 中加入该脚本步骤，并更新 `CONTRIBUTING.md` 的验证命令。

**验收标准**

- `node scripts/check-doc-links.mjs` 对当前仓库通过。
- 临时删除一个被引用文件或引入一个不存在链接时脚本能报错（请在 PR 中说明手工验证过程，并恢复文件）。
- CI 仍通过 `pnpm typecheck && pnpm test && pnpm build` 等既有步骤。

**参考位置**：`scripts/`、`.github/workflows/ci.yml`、`docs/`。

---

## 4. 报告页增加移动端“回到顶部”按钮

**标签**：`good first issue`, `enhancement`, `accessibility`, `ui`  
**正文**：

静态演示报告/本地报告在移动端很长（约 14,000 像素），读完后回到风险总览和导出区需要长距离滚动。本项目在切换报告时曾为“瞬时回顶”专门修复过平滑滚动错位，因此新按钮不能破坏该行为。

**要做的事**

- 新增一个独立小组件（如 `apps/web/src/components/BackToTop.tsx`），在报告页滚动超过约 600px 后显示，只出现在报告页；不遮挡底部导出按钮或模态框。
- 按钮有可读的无障碍名称（如 `aria-label="回到顶部"`），键盘可聚焦；滚动行为尊重 `prefers-reduced-motion`（无动画偏好时瞬时回顶）。
- 仅监听 `scroll`（`passive: true`），组件卸载时清理监听；不得修改“切换报告时 `scrollToTop()` 使用 `behavior: "instant"`”的既有逻辑。
- 外观沿用现有深色玻璃质感与青绿色 focus ring，不新增依赖。

**验收标准**

- 390×844 视口中：顶部不显示；滚动后出现；点击后回到顶部且焦点仍在合理位置；模态框打开时不显示在模态框之上。
- 桌面端同样可用（可在 `@media (min-width: 900px)` 调整位置/尺寸，但不要仅在桌面隐藏导致键盘用户无法使用）。
- `pnpm typecheck && pnpm test && pnpm --filter @exposure-radar/web build` 通过；附虚构演示数据截图（不提交真实数据）。

**参考位置**：`apps/web/src/components/ReportPage.tsx`、`apps/web/src/styles.css`、`apps/web/src/App.tsx`、`apps/web/src/StaticDemoApp.tsx`。

---

## 5. 为“核心邮箱源全部不可用”补 CLI 输出测试

**标签**：`good first issue`, `testing`, `cli`  
**正文**：

当 LeakCheck、XposedOrNot 与 HIBP 都不可用/未配置时，产品应显示“无法评估”而不是误导性的 0 分。请先检查 `packages/core/src/__tests__/engine.test.ts` 与 `apps/cli/src/*.test.ts` 是否已覆盖该场景；若已有则补充缺失的 CLI 层断言，若没有则新增。

**要做的事**

- 在 CLI 测试中（通过注入/模拟 provider 或本地测试服务，禁止真实外网请求）覆盖：没有 HIBP Key、邮箱核心源错误或不可用；
- 断言报告 `score.value === null`、`score.level === "unknown"`、`dataQuality.status === "unavailable"`，CLI 人类可读输出包含“无法评估”，不出现 `0` 分误导文本；
- 断言输出不包含原始密码/完整哈希等敏感值（沿用测试夹具）。

**验收标准**

- 新测试在 `pnpm test` 中稳定通过，无网络依赖。
- 不修改评分规则来“让测试通过”；测试反映现有产品语义。
- 若发现真实缺陷，请先开 Issue 说明或在同一 PR 中修复并补回归测试。

**参考位置**：`packages/core/src/__tests__/engine.test.ts`、`apps/cli/src/*.test.ts`、`apps/cli/src/render.ts`。

---

## 6. 为导出与复制反馈补全读屏状态

**标签**：`good first issue`, `accessibility`, `ui`  
**正文**：

报告页的“导出 Markdown / 导出 JSON / 生成分享卡 / 保存 PNG 图片”等操作依赖视觉按钮与下载行为；需要审计键盘与读屏用户能否得知操作结果。

**要做的事**

- 在本地 Web 与静态演示报告中审计导出/复制操作的反馈：按钮文本、图标 `aria-hidden`、可见焦点、下载/复制成功或失败提示。
- 如缺少状态反馈，增加 `role="status"` 或 `aria-live="polite"` 的非侵入式提示；不要自动移动焦点，也不要仅靠颜色表达成功/失败。
- 分享卡模态框已有焦点锁定、Escape 关闭与焦点返回，请勿回归；验证模态框打开时背景不可交互。
- 若使用了任何新文案，保持中文且不新增未经证实的隐私承诺。

**验收标准**

- 键盘 Tab 顺序可完成“生成分享卡 → 保存 PNG → 关闭 → 焦点回到触发按钮”。
- 读屏状态在操作后播报且不重复轰炸；`prefers-reduced-motion` 下无多余动画。
- `pnpm typecheck && pnpm test` 通过；在 PR 中写明已手工验证的浏览器与步骤。

**参考位置**：`apps/web/src/components/ReportPage.tsx`、`apps/web/src/components/ShareCardModal.tsx`、`apps/web/src/StaticDemoApp.tsx`、`apps/web/src/styles.css`。

---

## 领取与提交方式

1. 在对应 Issue 下评论“我想尝试这个任务”，等待维护者确认/补充范围（避免多人重复做同一项）。
2. Fork 仓库，从 `main` 创建分支（如 `docs/faq`、`feat/back-to-top`），按 `CONTRIBUTING.md` 开发与自测。
3. PR 描述中写清变更、验证命令与截图/输出；关联 `Closes #<issue>`。
4. 如果任务远超预期或有歧义，先在 Issue 里提问；把范围缩到更小的 PR 也可以。

维护者创建 Issue 时可直接复制各节标题与正文，并添加对应标签。
