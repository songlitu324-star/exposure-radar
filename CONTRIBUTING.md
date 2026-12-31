# 参与贡献（Contributing）

## English summary

Thanks for helping! Requirements: Node.js ≥ 22, pnpm 11.28.5. Run `pnpm install`, then `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm --filter @exposure-radar/web build:demo`, and `node scripts/verify-static-demo.mjs` before opening a PR. Keep pull requests focused, add tests for behavior changes, and follow the existing TypeScript and UI conventions. Never include real API keys, real personal data, or unverified claims (for example, AI real-call status). The current baseline is 13 test files / 109 tests; v0.2 adds Scam Radar (message rules, local `/#scam` workbench, and the offline `check.html` page). The exposure-check AI's real success call was verified on 2026-12-31; the Scam Radar message AI has only mock tests so far and its real success call is still pending. Changes touching providers, data sent to third parties, message rules, AI fields, CSP, scoring, or privacy promises must update `docs/PRIVACY.md`, `docs/THREAT_MODEL.md`, the READMEs, and tests as needed. By contributing, you agree your work is licensed under the MIT License; there is no CLA. Security issues go through `SECURITY.md`, not public issues. Full details are in Chinese below.

## 先读这些

- [`README.md`](./README.md) / [`README.en.md`](./README.en.md)：产品范围、启动方式、数据源说明。
- [`docs/PRIVACY.md`](./docs/PRIVACY.md) 与 [`docs/THREAT_MODEL.md`](./docs/THREAT_MODEL.md)：数据流与信任边界。
- [`docs/PRD.md`](./docs/PRD.md)：当前版本目标、验收记录与限制。
- [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)：协作行为准则。
- 安全问题请走私密渠道，见 [`SECURITY.md`](./SECURITY.md)。

## 环境与常用命令

要求 **Node.js ≥ 22**（本地验证使用 Node 24）与 **pnpm 11.28.5**。如果 `node -v` 满足要求但 `pnpm` 未安装，可用 `corepack enable`，或直接用 `npx pnpm@11.28.5`。

```bash
pnpm install
pnpm dev                 # 本地 Web + API 开发模式
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @exposure-radar/web build:demo
node scripts/verify-static-demo.mjs
pnpm demo                # 离线演示报告
pnpm fixture:demo        # 修改 performDemoScan() 后重新生成静态演示 fixture
```

> 修改 `packages/core` 的演示扫描逻辑后，必须重新运行 `pnpm fixture:demo`、重建 demo 并更新截图/GIF/分享卡素材；否则文档与产品不一致。修改骗术雷达规则、示例或链接解析后，必须更新/新增对应单元测试，重新构建 `dist-demo` 并运行 `node scripts/verify-static-demo.mjs`，必要时更新素材与 PRD/PRIVACY。

## 目录速览

| 路径 | 作用 |
| --- | --- |
| `packages/core/src` | 报告 schema、数据源适配器、评分/行动规则、AI 白名单、Markdown 渲染；`message/` 为骗术雷达纯规则/链接静态检查/schema/fixtures，`message-ai.ts` 为消息 AI 白名单 |
| `apps/cli/src` | CLI、本地 HTTP 服务、静态托管与前端资源路由 |
| `apps/web/src` | 本地 Web UI（`HomePage`、`ReportPage`、`components/message/` 骗术雷达工作台与报告）、静态演示入口（`StaticDemoApp`）、离线入口（`OfflineCheckApp`/`check-main.tsx`）、fixture |
| `apps/web/check.html` | v0.2 骗术雷达真正离线页入口（构建到 `dist-demo/check.html`） |
| `apps/web/scripts` | 演示 fixture 生成脚本 |
| `scripts/` | 发布前审计脚本 |
| `docs/` | PRD、隐私、威胁模型、发布手册、素材与多语言 README |

## 开发约定

- 使用 TypeScript 严格模式，不新增 `any`、`@ts-ignore` 来绕过类型检查；保持 `noUnusedLocals` / `noUnusedParameters` 通过。
- 不引入不必要的依赖；需要新的运行时依赖时，在 PR 描述中说明理由与体积影响。
- 保持 UI 的既有视觉语言（深色控制台、青绿主色、风险色语义固定）。**风险指数越高越危险**，不要用绿色/低分表达“高风险”，也不要让“修复后示意”看起来像产品会自动复测。
- 所有用户可见文本以中文为主；涉及 README 或对外隐私承诺的修改，应同步 `README.md` 与 `README.en.md`。
- 不要提交真实 Key、真实个人邮箱、真实报告、`.env`、临时截图或本地工具目录。
- 测试：行为改动需补对应测试；当前基线为 **13 个测试文件、109 个测试**（v0.2 消息引擎/链接/AI 白名单/CLI 渲染/Server 测试新增 44 项）。数据源/评分/AI 白名单/CLI 渲染/消息规则相关改动至少覆盖成功、失败（降级）与边界输入。改消息规则时同步检查 `packages/core/src/__tests__/message-*.test.ts` 与 `apps/cli/src/message-render.test.ts`。
- 静态演示与离线页：不得在 `StaticDemoApp` / `StaticDemoAiSection` / `OfflineCheckApp` / `StaticDemoMessageApp` / `OfflineMessageAiSection` 中引用 `api.ts`、`HomePage`、`AiSection`、`fetch`/XHR/WebSocket 或真实 Key 控件；Demo 与离线页的 CSP 均维持 `connect-src 'none'`。离线页只允许引入纯规则 `analyzeMessage` 与本地展示组件，不得引入模型调用。`scripts/verify-static-demo.mjs` 会同时审计两个入口。

## 新增或修改数据源

1. 先确认其条款允许本项目用途，并明确归属/署名要求与限速。
2. 在 `packages/core/src/providers` 实现适配器与单元测试（成功、空、404/429/403/5xx、超时、非法 JSON）。
3. 坚持最小发送：不要发送超过查询所需的标识符；不得发送密码明文/完整哈希。
4. 所有外部文本经 `sanitizeExternalText` 并做字段白名单归一化；更新报告 schema/Zod 校验。
5. 更新 `docs/PRIVACY.md` 的“数据源 → 会发送什么”表、中英文 README 数据源表、`THREAT_MODEL.md` 与演示 fixture（如演示需覆盖新源）。
6. 若改变发送字段、评分或持久化，必须评估是否影响 `buildAiPayload` 白名单与 QA 测试。

## AI 相关改动

- 不要扩大 `buildAiPayload`（体检 AI）或 `buildMessageAiPayload`（骗术雷达消息 AI）的发送范围；如需新增字段，先更新 PRIVACY/README 并补白名单测试。消息 AI 尤其不得加入消息原文、证据片段、完整域名/URL、电话号码、验证码、密码或个人信息。
- 保持 AI 手动触发、默认关闭、不改变分数与行动排序。
- AI 状态以 README / PRD / PRIVACY 的当前披露为准：**体检 AI** 已于 2026-12-31 由维护者在本机完成真实 DeepSeek 成功调用验证（模型 `deepseek-chat`，成功路径）；**骗术雷达消息 AI** 目前仅通过模拟测试，真实成功调用仍待验证。提交文档、截图、GIF 与 PR 时不得夸大或混合两者状态，不得把模拟测试写成真实全覆盖；静态演示与离线页仍不调用模型、不展示生成结果。
- 测试中一律使用模拟 `fetchImpl` 与虚构 Key/数据，不调用真实外部 API。

## 提交 Issue 与 Pull Request

- **先搜再提**：确认没有重复 Issue；功能类较大改动建议先开 Issue 对齐范围，避免一次性大 PR。
- **小步提交**：一个 PR 解决一件事；标题说清楚“改了什么 + 为什么”；PR 描述包含变更摘要、验证命令与结果、截图（纯演示数据）、是否影响隐私/数据源/素材。
- **Issue 模板**：Bug、功能建议、数据源新增分别使用仓库模板。安全漏洞不要走私密 Issue。
- **Good First Issues**：可从 [`docs/GOOD_FIRST_ISSUES.md`](./docs/GOOD_FIRST_ISSUES.md) 挑选；欢迎在 Issue 下留言认领。
- **Review**：维护者可能请求修改或补充测试；合并以通过 CI（typecheck、test、build、静态审计）为前提。
- **许可**：项目使用 MIT License；提交 PR 即表示你同意你的贡献按 MIT 许可发布。当前不要求签署 CLA；请保留第三方代码/数据的原有许可与署名。
- **AI 辅助声明**：欢迎使用 AI 工具辅助编写，但提交者需对结果负责，确保没有泄露密钥/个人数据、没有编造测试或 API 行为，并在 PR 中如实说明验证范围。

## 行为准则

参与本项目即视为同意遵守 [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md)。请专注于技术事实，尊重不同经验水平的贡献者，不发布真实个人数据、不索要或分享 Key、不进行骚扰或人身攻击。

最后更新：2026-12-31
