# 更新日志（Changelog）

本项目遵循“重要变更均记录”的原则；版本号采用语义化版本。尚未发布到 npm 与创建 Git tag 的条目会明确标注“预发布/未发布”。

## [0.2.0] — 2026-12-31（预发布，尚未打包发布）

### Added

- **骗术雷达（Scam Radar）核心引擎**（`@exposure-radar/core` 的 `message/` 与 `message-ai.ts`）：18 条确定性文字规则、风险等级（high/medium/low/unknown）、固定 0–100 风险指数（越高越可疑；≥60 high、16–59 medium、1–15 low、unknown 信息不足）；逐条命中的原文证据片段与 3 动作方向（停手/核实/应急）；7 个全虚构示例（链接仅用 `.invalid` 保留域）。
- **链接静态检查**：只对消息中的 URL/域名做字面解析（短链、IP 直连、可疑 TLD、诱导词与敏感参数等），不访问、不请求、不生成可点击超链接；高风险 ≥20 / 中 ≥10 / 低 >0。
- **消息 AI 白名单**：`buildMessageAiPayload(report)` 只包含风险等级/分数/标签、渠道、自称、汇总计数、发现类别/严重度/标题/分值与行动标题；不发送消息原文、证据片段、完整域名/URL、电话/验证码/密码、个人信息或 Key；输出为严格 Zod 校验的 JSON。**仅通过模拟测试，真实 DeepSeek 成功调用仍待验证。**
- **CLI**：新增 `exposure-radar check-message [text]`（省略或 `-` 读 stdin），支持 `--channel`、`--identity`、`--ai`、`--json`、`--md`、`--out <file>`；打印中文风险报告或 Markdown/JSON，`--ai` 仅发白名单摘要；CLI/包版本升至 `0.2.0`。
- **本地 HTTP API**：新增 `POST /api/message/check` 与 `POST /api/message/ai/explain`；与既有接口共用回环监听、Origin 校验、1MB 请求体上限、`no-store` 与安全头；A 模块既有 API 保持兼容。
- **本地 Web 骗术雷达（`/#scam`）**：输入区（5000 字上限、渠道/自称下拉、7 个示例卡）、报告页（风险指数、立即行动两栏、发现列表、链接静态卡、应急指引、可选消息 AI）、Markdown/JSON 本地导出；导航与首页加入 B 入口。
- **真正离线页（`check.html`）**：独立入口将纯规则 `analyzeMessage` 直接打进浏览器，不使用本地 API、Key 输入或模型；CSP `connect-src 'none'`、零网络请求；与只读演示 `index.html` 双向链接，明示“未命中不等于安全”。
- **静态演示双入口**：`apps/web/vite.config.ts` 配置 `demo.html`（A 只读演示）与 `check.html`（B 离线工具）；构建后 `demo.html` 重命名为 `index.html`；两者共享视觉资源但只加载各自所需组件。
- **测试与审计**：新增消息引擎、URL 静态检查、消息呈现、消息 AI 白名单与 CLI/Server 测试；总测试 **13 个文件、109 项**全部通过；`scripts/verify-static-demo.mjs` 升级为双入口审计（**120 项检查**）；离线页/本地页 E2E 实测无外部请求、无 console/page error。
- **素材**：新增 `docs/assets/08-scam-workbench.png`、`09-scam-report.png`、`10-offline-tool.png`、`11-offline-report.png`、`12-mobile-scam-workbench.png`、`13-mobile-scam-report.png`；重拍 `01-home.png`、`02-report-overview.png`、`03-top3-actions.png`、`04-ai-redacted.png`、`05-share-card.png`、`06-mobile-home.png`、`07-mobile-report.png` 以包含 v0.2 入口/状态；并同步更新 `demo.gif`、`social-preview.png`、`before-after-1280x640.png` 与两张演示分享卡（版本标记 `v0.2.0`）；截图与 GIF 示例全部使用内置虚构数据。
- **文档**：中英文 README、PRD、PRIVACY、THREAT_MODEL、SECURITY、CONTRIBUTING、LAUNCH_PLAYBOOK、GOOD_FIRST_ISSUES 与本文件同步 v0.2 范围、数据流、AI 状态与限制；明确区分“体检 AI 已真实验证 / 骗术雷达消息 AI 仍待真实成功验证”。

### Changed

- 应用名称保留「暴露面雷达」，副标识更新为“暴露体检 · 骗术雷达 · v0.2”；首页 Hero 与只读演示页新增“新增 · 骗术雷达”入口，原反开盒体检流程不变。
- 离线页 AI 区为纯说明（不含 Key 输入/模型调用）；本地 Web 消息 AI 需手动点击并有 Key 校验；静态页 E2E 要求“仅一个禁用按钮、无生成结果”。
- 修复本地 Web 移动端进入报告后停在半页的问题：消息报告切换使用 `useLayoutEffect` 立即 `scrollToTop({behavior:"instant"})`，390×844 下实测 `scrollY=0`。
- A 体检 AI 真实成功调用验证与状态更新仅适用于体检 AI；本轮没有执行或伪造骗术雷达消息 AI 的真实成功调用。
- **远端上线（2027-01-01）**：v0.2 提交 `bc6e191` 已推送到 `main`；GitHub Actions CI run `#52996600605` 与 Pages run `#52996600625` 均成功；线上 `/` 与 `/check.html` 在桌面 1440×980 与移动 390×844（DPR2）验收通过（B 离线报告 100/100、5 项发现、1 个不可点击链接、AI 区仅 1 个禁用按钮、MD 导出成功、无外部/失败请求与 console/page error；A 快照仍为 92/100 且体检 AI 状态正确）。
- **演示素材统一至 v0.2（2027-01-01）**：重生成 `demo.gif`（1280×720、15.0s、10fps 时间轴、21 个编码帧、255 色、3,025,589 字节，6 个场景）；更新 `social-preview.png`（1280×640，主视觉为骗术雷达 100/100 示例，文案标明 v0.2）；更新 `before-after-1280x640.png` 为 `v0.2.0` 标记（仍仅展示体检评分示意）；重生成两张 `share-card-demo-*.png` 并标记 `v0.2.0`；全部来自内置虚构示例，不含真实用户数据或 AI 生成结果。

### Known limitations

- **骗术雷达消息 AI 真实状态**：仅通过模拟测试；真实 DeepSeek 成功调用尚待维护者使用自己的 Key 手动验证。对外文案不得将其写为“已验证/真实可用”。
- 骗术雷达基于文字特征，不识别图片/语音/视频/二维码；不访问链接，不验证身份/号码/域名真实归属；可能误报或漏报，报告中的 `unknown` 仅表示信息不足，不代表安全。
- 本地 API 无鉴权、无速率限制，只应监听回环地址；不要把 4318 暴露到公网/共享网络。离线页首次加载静态资源仍来自 GitHub Pages，托管平台按规则记录常规访问日志。
- 仍需维护者手动执行：`pnpm dev` 双进程与 `pnpm start` 冒烟、社交平台发帖、GitHub Release、npm 发布/Git tag；仓库 Topics、Social preview、Private vulnerability reporting、分支保护与 GOOD_FIRST_ISSUES 中 Issue 的创建。

## [0.1.0] — 2026-12-30（预发布，尚未打包发布）

### Added

- **核心引擎（`@exposure-radar/core`）**：报告 Zod schema、输入校验与打码；风险评分与 0–100 风险指数（越高越危险）；Top 3 今日行动与分级加固计划；Markdown 报告渲染与 CLI 换行处理。
- **数据源适配器**：LeakCheck Public API（零 Key 默认）、XposedOrNot（零 Key，403 时如实降级）、Have I Been Pwned（可选 Key）、Pwned Passwords（k-匿名）、Gravatar（MD5）、GitHub 公开资料（仅字段名 + 打码用户名）；所有失败/跳过状态在报告中显式呈现，核心数据源不可用时评分置空。
- **CLI（`exposure-radar`）**：`scan`、`demo`、`serve` 命令；支持 JSON/Markdown 导出、交互式密码检测、可选 HIBP Key 与 `--ai`；默认离线 demo；`serve` 仅监听 `127.0.0.1`。
- **本地 Web（`@exposure-radar/web`）**：首页体检表单（邮箱、可选密码检测、GitHub 用户名、Gravatar/GitHub 开关、HIBP Key）、加载进度、体检测评报告页（风险指数、Top 3 行动、7 天计划、发现详情、数据源透明度、导出区域）。
- **可选 AI 解读**：通过字段白名单仅发送打码邮箱与结构化摘要；手动触发、默认关闭；Key 仅本地输入或环境变量；AI 结果标注为解释层，不参与评分；已通过模拟测试（含 401/402/429、超时、非法响应等错误路径）；2026-12-31 由维护者在本机完成真实 DeepSeek 成功路径调用验证（模型 `deepseek-chat`）。
- **分享与导出**：浏览器本地 Markdown、JSON、PNG 分享卡；分享卡含打码邮箱、风险等级、汇总数字与三件行动标题，不含用户名、AI 解读与证据原文；演示分享卡带 `DEMO` 水印与“仅含演示数据”标签。
- **静态演示页**：独立 `demo.html` 入口，仅加载 `performDemoScan()` 构建期生成的虚构 fixture；只读、无 Key 输入、AI 面板禁用；CSP `connect-src 'none'`；基于 `/exposure-radar/` 基路径构建；构建后自动将 `demo.html` 重命名为 `index.html`。
- **测试与审计**：8 个 Vitest 测试文件、65 个测试（覆盖核心、适配器、AI 白名单、Markdown/CLI 渲染）；`scripts/verify-static-demo.mjs` 构建产物审计；静态演示桌面/移动端 E2E 冒烟。
- **依赖审计**：2026-12-31 执行 `pnpm audit --audit-level high`，退出码 0，`No known vulnerabilities found`。
- **文档**：中文 `README.md` 与英文 `README.en.md`（互链）；`docs/PRD.md` 验收记录；`docs/PRIVACY.md`、`docs/THREAT_MODEL.md`、`SECURITY.md`、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`docs/LAUNCH_PLAYBOOK.md`、`docs/GOOD_FIRST_ISSUES.md`。
- **素材**：`docs/assets/` 下 Logo、7 张静态演示截图、15 秒 1280×720 GIF、1280×640 社交预览图、1280×640 修复前后示意、1080×1440 与 1080×1920 演示分享卡；全部使用内置虚构数据。
- **自动化**：GitHub Actions CI（typecheck、test、build、静态演示审计）与 GitHub Pages 部署工作流；Issue/PR 模板。
- **远端上线（2026-12-31）**：公开仓库 `songlitu324-star/exposure-radar` 已创建并推送 `main`（首次提交 `8602ed4`，`chore: initial public release v0.1.0`）；GitHub Actions CI（run #52792211682）与 Pages 部署（run #52792211798，第 2 次运行）均成功；线上静态演示 <https://songlitu324-star.github.io/exposure-radar/> 已用桌面 1440×980 与移动 390×844 无头浏览器验收：HTTP 200、92/100 演示报告、AI 禁用且不展示结果、DEMO 分享卡与 PNG 导出正常、无外部请求、无控制台/页面错误、无横向溢出。

### Changed

- 评分语义统一为**风险指数（越高越危险）**；修复前后示意图采用 Before 92/100 严重 → After 18/100 较低（示意），并明确说明产品不会自动复测降分；不使用与分级不符的“32/100 较低”。
- README 与 AI 面板隐私文案精确化：明确“打码邮箱 + 白名单结构化摘要”会发送给 DeepSeek；原始邮箱、用户名、密码、证据原文等不发送；明确“本地优先 ≠ 完全离线”。
- 静态演示分享卡标签与说明改为“仅含演示数据”；演示分享卡统一加 `DEMO` 水印。
- CLI Markdown 渲染改为悬挂缩进的按词换行，避免证据项续行重复“· ”以及域名被截断。
- 本地服务 HTML CSP 的 `base-uri` 调整为 `'self'`，修复分享卡导出时浏览器报告的 CSP 控制台错误。
- 页面切换为瞬时回到顶部，修复移动端报告页因平滑滚动导致的错位；模态框改为即时显示，补全焦点循环、Esc 关闭与滚动锁定。
- PRD 更新为真实状态：第 1–5 步完成状态、验收记录与当时尚未执行事项分开列明（Git/Pages 远端发布已在 2026-12-31 完成，见 Added 中的“远端上线”条目）。
- **2026-12-31 真实 DeepSeek 成功调用已验证**：维护者在本机页面填入自己的 Key 并手动生成，界面正常显示“AI 生成 · deepseek-chat”的总述、风险要点与行动建议。README、PRD、PRIVACY、THREAT_MODEL、SECURITY、静态演示页文案与静态审计脚本已同步更新为“已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证”；错误分支仍以模拟测试为主，静态演示与发布素材仍不展示生成结果。

### Known limitations

- **真实 DeepSeek 验证边界**：成功路径已于 2026-12-31 由维护者在本机手动验证（模型 `deepseek-chat`）；401/402/429、超时、非法 JSON 等错误分支仍主要由模拟测试覆盖；AI 解读需要用户自备 Key，输出可能出错，不改变本地规则得出的评分与行动顺序；静态演示与发布素材仍不展示生成结果。
- XposedOrNot 在部分网络环境会被 Cloudflare 拦截（403）；Gravatar 可能超时；此时体检报告标记数据质量“部分完成”，核心邮箱数据源全部不可用时显示“无法评估”而非 0 分。
- 不查询手机号、证件号或国内社交平台；不支持批量或他人查询；评分使用启发式权重，结果不构成安全保证或法律意见。
- 本地 API 无鉴权，依赖仅监听回环与 Origin 校验；请勿将 4318 端口暴露到公网或共享网络。
- GitHub Pages 已于 2026-12-31 以 GitHub Actions 为 Source 启用并部署成功；仓库 About/Description、Website 与 Issues 已设置。仍待维护者手动执行：`pnpm dev` 双进程与 `pnpm start` 冒烟、社交平台发帖、GitHub Release、npm 发布/Git tag；仓库 Topics、Social preview、Private vulnerability reporting、分支保护，以及 `docs/GOOD_FIRST_ISSUES.md` 中的 Issue 创建。
- 2026-12-31 已完成维护者本机的真实 DeepSeek 成功调用验证，以及 GitHub 远端 CI 与 Pages 首次实测（CI run #52792211682、Pages run #52792211798）和线上桌面/移动端验收；后续依赖升级或站点改动后应重新运行 `pnpm audit`、相关测试与线上冒烟。
