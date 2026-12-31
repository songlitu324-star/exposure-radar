# 更新日志（Changelog）

本项目遵循“重要变更均记录”的原则；版本号采用语义化版本。尚未发布到 npm 与创建 Git tag 的条目会明确标注“预发布/未发布”。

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
