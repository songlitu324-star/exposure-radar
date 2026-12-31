# 威胁模型（Threat Model）

> 适用范围：暴露面雷达 v0.1.0（本地 Web、CLI、本地服务、静态演示页）与 v0.2.0（新增「骗术雷达」本地 Web / 离线页）。  
> 方法：按资产 → 信任边界 → 威胁 → 缓解 → 残余风险 组织；不声称“绝对安全”。

## English summary

Primary assets are the user's raw identifiers (email, password, usernames, API keys), pasted suspicious-message text and its evidence/link data, the local service on `127.0.0.1:4318`, exported reports/share cards, and user trust in what is sent to third parties. Key mitigations: loopback-only binding, Origin validation for non-read-only API calls, no CORS, 1 MB body limit, CSP and security headers, no telemetry or persistence, React text escaping, external-text sanitization, k-anonymous password lookup, a report that is masked by construction, and a strict AI payload whitelist with manual opt-in. Scam Radar (v0.2) adds two text-only modes: the loopback rule API (`/#scam`) and a separate offline page (`check.html`) that bundles the pure rule engine with `connect-src 'none'`. It never opens/parses links, never queries phone/social databases, and its optional message-AI payload excludes the raw message, evidence excerpts, and full domains/URLs. The real DeepSeek success path was verified end-to-end for the exposure-check AI by the maintainer on 2026-12-31 (model `deepseek-chat`); the Scam Radar message-AI real success path is still pending real verification, and error handling is covered mainly by mocked tests. Residual risks include local malware/browser extensions, other processes on the same machine calling the unauthenticated local API, upstream providers logging query identifiers, third-party AI processing, rule-based false positives/false negatives, and supply-chain risk in npm dependencies. The local API has no Host-header allowlist and no endpoint authentication; never expose port 4318 beyond loopback.

## 1. 资产

| 资产 | 说明 | 敏感度 |
| --- | --- | --- |
| 原始邮箱、待检密码、GitHub 用户名 | 用户在页面/CLI 输入；密码明文仅存在于浏览器或 CLI 进程内存及一次请求中 | 高 |
| HIBP Key、DeepSeek API Key | 用户填写或环境变量提供；用于代表用户调用第三方 | 高 |
| 本地报告（内存） | 含打码邮箱、打码用户名、泄露来源名称、暴露字段类型、证据摘要与行动项 | 中 |
| 导出文件与分享卡 | Markdown/JSON 含证据原文（如有）；PNG 分享卡只含打码信息与汇总，不含用户名/证据/AI | 中 / 低 |
| 可疑消息原文、链接字面量与证据片段 | v0.2 骗术雷达输入；可能包含个人信息、账号线索、验证码、联系人或链接参数；只应在本地分析 | 高 |
| 骗术雷达本地报告与导出文件 | 含风险等级/分数、命中规则、原文片段与链接字面量；导出 JSON/MD 可能含敏感片段 | 中 / 高（取决于用户粘贴内容） |
| 本地服务 `127.0.0.1:4318` | 提供扫描、配置状态、AI 代理与静态页面；无鉴权 | 中 |
| 用户信任与项目声誉 | 隐私承诺、素材真实性、AI 状态是否如实披露 | 高 |

## 2. 信任边界与数据流

```text
[用户浏览器: 本地 Web UI] --HTTP(loopback)--> [本地 Node 服务 127.0.0.1:4318]
        |                                              |
        | 仅页面内存                                    +--> [公开数据源 LeakCheck / XposedOrNot / HIBP /
        | 页面内导出（Markdown/JSON/PNG）                    Pwned Passwords / Gravatar / GitHub]
        |                                              |
        | 手动点击 AI                                   +--> [DeepSeek API]（仅打码邮箱 + 白名单摘要）
        |
        +--(构建期生成 fixture)--> [静态演示页 apps/web/dist-demo] --> GitHub Pages
```

信任边界：

1. **浏览器页面 ↔ 本地服务**：回环网络，无 TLS；页面 CSP 限制脚本/连接来源；本地服务无鉴权，依赖回环绑定 + Origin 校验。
2. **本地服务/CLI ↔ 第三方数据源**：HTTPS；第三方必然看到查询标识符，受其条款与隐私政策约束。
3. **本地服务 ↔ DeepSeek**：HTTPS；仅用户手动触发，且仅发送白名单摘要（含打码邮箱）。
4. **GitHub Pages 静态演示 ↔ 访客浏览器**：只读静态资源 + 虚构 fixture；CSP 禁止连接；不接收真实输入。
5. **v0.2 本地 Web 骗术雷达 ↔ 本地规则服务**：`/#scam` 的消息原文、渠道、对方自称只经回环 HTTP 发往 `127.0.0.1:4318` 的规则接口；服务只在内存分析、不写日志/数据库，返回报告；消息 AI 需手动点击，经同一本地服务按白名单转发 DeepSeek。
6. **v0.2 离线页 `check.html` ↔ 访客浏览器（纯本地）**：`analyzeMessage` 规则引擎与展示组件打包进静态 JS，不使用 `api.ts`、`AiSection`、Key 输入或模型调用；CSP `connect-src 'none'`；消息只留在标签页内存，无外部请求。
7. **消息内链接/二维码 ↔ 本工具**：不建立信任关系；骗术雷达只做 URL 字面分析，不发起任何 DNS/HTTP 请求，不扫描或解码二维码，不生成可点击超链接。
8. **本机其他进程/用户 ↔ 本地服务**：同机进程可访问回环端口；本工具不防御已被攻陷的本机。

## 3. 威胁与缓解

| 编号 | 威胁场景 | 现有缓解 | 残余风险 |
| --- | --- | --- | --- |
| T1 | 恶意网站对本地 API 发起跨站请求（CSRF/端口扫描） | 仅监听 `127.0.0.1`；非只读 API 校验 `Origin`（仅 localhost/127.0.0.1/::1/[::1] 的 http/https）；不发送 CORS 许可头；API 响应 `no-store`；无 Keep-Alive 跨域凭据 | 无 Origin 的本机脚本/CLI 可访问；`GET /api/health`、`/api/config` 跨站可读（仅健康状态与 `deepseekConfigured` 布尔值）；无 Host 头白名单 |
| T2 | DNS Rebinding 让攻击者域名指向 127.0.0.1 并绕过 SOP | POST 的 `Origin` 会是攻击者源，Origin 校验拒绝；无 CORS；解析请求体为 JSON | 若请求不带 Origin（部分旧客户端/插件）仍会被接受；本地服务只应运行在本机可信环境 |
| T3 | 恶意网页/同机进程诱导服务端发起额外请求（SSRF） | 所有上游 URL 为代码内常量，用户输入仅作为路径参数并 `encodeURIComponent`；不抓取用户提供的 URL | 本机进程可扫描/滥用本地 API，属于同机信任问题 |
| T4 | 路径穿越读取本机文件 | 静态服务只从固定根目录取文件；解码路径、拒绝 NUL 与反斜杠、检查 `relative` 不逃逸；不存在的非 `.html` 路径直接 404 | 本地文件系统权限或符号链接被本机攻击者利用不在范围内 |
| T5 | 恶意/超长上游字段注入页面（XSS、日志/界面污染） | 外部文本经 `sanitizeExternalText` 去除控制字符、双向控制符并截断；React 自动转义文本，不使用 `dangerouslySetInnerHTML`；上游字段通过白名单归一化；Zod 输出校验 | 新适配器若忘记清理可能引入风险；测试需覆盖新增数据源 |
| T6 | 报告过度保留原始标识符 | 报告主体构造即打码（`xi***@example.com`、打码用户名）；不保存密码明文/完整哈希/证据原始值；页面只在内存，刷新即清空；服务无 DB、无请求日志 | 导出的 Markdown/JSON 含证据原文（由用户主动触发并覆盖警告）；用户需自行保管导出文件 |
| T7 | 密码检测泄露明文 | 仅发送 SHA-1 大写哈希前 5 位到 Pwned Passwords；返回后缀本地比对；请求头 `Add-Padding: true`；报告只存命中次数；CLI 交互读取不回显、不进入历史 | 极短/常见密码仍有 k-匿名固有概率风险；不要在不可信机器输入 |
| T8 | API Key 泄露 | 页面填写的 Key 仅在 React 状态与一次回环请求/转发中存在，不进报告/仓库/日志；也支持环境变量；CSP 限制脚本来源，项目无第三方脚本/分析 SDK；错误消息不回显 Key | 本机恶意软件、浏览器扩展、调试工具、内存转储可读取；回环 HTTP 未加密；本地服务是 Key 的转发点；DeepSeek 端会收到 Key |
| T9 | AI 提示注入/越权/数据外泄 | AI 默认关闭且仅手动触发；只发送白名单摘要（打码邮箱 + 分数/汇总/发现标题摘要/行动标题），不发送证据原文、原始邮箱、用户名、来源名称；系统提示把摘要当作不可信数据并禁止指令执行；响应必须为 JSON 且经 Zod 校验与长度/条数限制；AI 不参与评分/行动排序 | 模型仍可能输出错误/不当内容；DeepSeek 按其政策处理请求；**成功路径已于 2026-12-31 由维护者本机真实验证（`deepseek-chat`）**，错误分支仍主要由模拟测试覆盖 |
| T10 | 数据源失败被误读为“安全” | 数据源状态枚举包含 unavailable/skipped/partial；`dataQuality` 在核心源不可用时评分置空并提示；UI 用文字状态而非仅颜色；README/PRD 如实说明 | 上游数据本身可能不完整、滞后或存在误报/漏报 |
| T11 | 演示内容被误认为真实扫描结果或泄露真实信息 | 演示使用虚构数据与 `xi***@example.com`；演示报告带“演示数据”标签，分享卡带 `DEMO` 水印与“仅含演示数据”，不展示 AI 生成结果；静态演示页只读、无 API 客户端、按钮禁用；CSP `connect-src 'none'`；`scripts/verify-static-demo.mjs` 审计产物 | 用户自行编辑或截图后去标；需在发布前与每次改演示 fixture 后重新生成素材并运行审计 |
| T12 | 本地服务被用于消耗第三方配额或 AI 额度 | 单次扫描有限数据源与超时；输入上限：1 个邮箱、最多 3 个 GitHub 用户名、密码最多 1024 字符；AI `max_tokens: 700`；无自动批量入口 | 本地 API 无鉴权/无限速，本机进程可反复调用；不要将端口暴露到公网或共享网络；DeepSeek Key 余额有限时请仅在本地小规模手动测试 |
| T13 | 请求体/慢请求耗尽服务资源 | `MAX_BODY_BYTES = 1MB`；JSON 解析后 Zod 校验；超时由适配器与 Node 默认机制处理；服务仅单机使用 | 本地恶意进程可发起连接洪泛；本机资源保护不在范围内 |
| T14 | 供应链依赖被投毒 | 依赖数量克制，使用 lockfile；CI 通过 `pnpm install --frozen-lockfile` 做 typecheck/test/build/静态审计；2026-12-31 `pnpm audit --audit-level high` 无已知漏洞 | npm 生态固有供应链风险；后续升级依赖时需重新审计；GitHub Actions 仍依赖上游 Action |
| T15 | 误用工具查询他人或做开盒/社工 | 产品仅面向本人/授权自查；默认不提供批量/批量导入、不查询手机号/证件号/国内社媒、不接入社工库；界面与 README 明确授权边界 | 技术无法验证邮箱归属；用户仍需遵守法律与第三方条款；滥用责任在使用者 |
| T16 | 静态托管或第三方外链泄露 Referer/隐私 | 页面 `Referrer-Policy: no-referrer`（本地与静态托管均由 meta/headers 设置）；静态页无分析脚本 | GitHub Pages 平台级访问日志不受控制；用户点击外部归属链接后适用对方政策 |
| T17 | 骗术雷达消息原文、证据片段或链接在本地服务/日志/磁盘泄露 | 本地 Web 消息只发回环规则接口，服务不写日志、不入库、不落盘；前端只在内存保存当前报告；离线页完全在浏览器内；无遥测、无外部字体/CDN | 同机恶意进程、被入侵的浏览器/扩展仍可能读取页面内存或回环流量；用户主动导出的 MD/JSON 会保留原文片段，需自行保管 |
| T18 | 工具诱导访问恶意链接/触发 SSRF/把用户引到钓鱼站 | 链接只做字面解析与打分，不 fetch/DNS/抓取页面，不调用外部链接情报 API；域名以不可点击 `<code>` 文本展示；不渲染可点击 href，不采集二维码 | 用户仍可能自行手动打开消息中的链接或二维码；规则无法验证站点真实归属、证书或内容 |
| T19 | 消息或链接文本触发 XSS/界面注入/日志污染 | React 默认转义，不使用 `dangerouslySetInnerHTML`；不渲染 HTML/Markdown，不展示二维码；输入限 5000 字符，规则/链接字面量按长度截断；Zod 严格校验请求与报告；AI 输出同样只作为纯文本渲染 | 新增渲染器若绕过转义、直接展示 HTML 或引入 `dangerouslySetInnerHTML` 会引入风险，须补测试与审计 |
| T20 | 骗术雷达消息 AI 提示注入或外泄原文/证据/完整域名 | AI 仅本地 Web 报告页手动点击触发，默认不调用；`buildMessageAiPayload` 只发风险等级/分数/标签、渠道、自称、统计、发现类别/严重度/标题/分值、行动标题；不发送原文、证据片段、完整 URL/域名、电话/验证码/密码/个人信息；系统提示把摘要当不可信数据；响应仅 JSON 并经 Zod 校验，不参与判定/分数/排序 | 模型输出仍可能出错或有不当建议；DeepSeek 按其政策处理请求；**B 消息 AI 真实成功调用仍待验证**；真实调用需自备 Key 并产生费用 |
| T21 | 规则误报/漏报、信息不足被误读为“安全”、恐吓式结果造成错误操作 | 18 条确定性命中规则与 7 个虚构示例；有效文本 <12 字且无命中判 `unknown`；每条发现带原文片段解释；报告固定显示“未命中不等于安全”的边界说明；优先建议停手并通过官方渠道核实；规则与链接解析有单元测试与 E2E 覆盖 | 文字规则不是概率模型，无法识别图片/语音/视频/二维码或上下文之外的社工手段；攻击者改写话术可绕过；可能误报或漏报，结果不构成安全保证 |
| T22 | 离线页被误引入网络/模型/Key 控件，或静态规则被篡改 | `check.html` 为独立入口，只导入纯规则引擎与展示组件；不引用 `api.ts`/`HomePage`/`AiSection`/`fetch/XHR/WebSocket`；CSP `connect-src 'none'`；审计脚本检查禁用/必需字符串、双入口标题与原始标识符；E2E 实测零外部请求、无 Key 输入、AI 按钮禁用 | 首次加载静态资源来自托管方，托管账号/供应链被攻陷可篡改页面；规则更新需重新部署；GitHub Pages 平台访问日志不受控制 |
| T23 | 超长消息/恶意输入消耗浏览器或本地服务资源 | 请求体总上限 1MB；消息文本 Zod 限制 ≤5000 字符，渠道/身份为枚举；前端 textarea 同样限制；规则分析为线性扫描；无正则灾难性回溯测试用例 | 单机恶意进程仍可对本地 API 发连接洪泛；本地服务无鉴权限速；仅在可信本机环境使用 |

## 4. 明确不在范围内

- 终端恶意软件、rootkit、键盘记录器、被入侵的浏览器/扩展、物理访问与肩窥。
- 本机其他用户/进程对回环端口、环境变量或页面内存的读取；如需多用户共用机器，请勿在其中填写真实 Key 或敏感邮箱。
- 网络链路上的中间人攻击（上游请求使用 HTTPS；本地回环不加密）。
- 第三方服务（LeakCheck、XposedOrNot、HIBP、Pwned Passwords、Gravatar、GitHub、DeepSeek、GitHub Pages）自身的安全与数据治理。
- 法律、合规或专业安全建议；评分是启发式规则，不是审计结论。
- 绝对方便性：如果需要“更省事”，本工具仍要求你自己判断上游数据可信度并对导出文件负责。
- v0.2 骗术雷达不做：图片/语音/视频/二维码内容识别、自动拦截或阻断链接/短信/电话、查询手机号/证件号/银行账户归属或社工库、验证对方身份真实性、金融转账拦截或报案代理、真实反诈系统联动。不要把完整密码、完整银行卡号等与判断无关的敏感信息粘贴到输入框。

## 5. 复核触发条件与发布前检查

出现以下变更时必须更新本文件并补测试：新增数据源或改变发送字段；改变评分/证据结构；增加持久化、账号、云端或遥测；开放非回环监听；新增会执行外部内容的渲染；把 AI 从“手动触发”改为自动/默认开启；调整 CSP 或 Origin 校验；新增/修改骗术雷达规则、链接解析、离线页入口或消息 AI 白名单；AI 验证状态变化时更新说明（2026-12-31 已完成体检 AI 的首次真实成功调用验证；骗术雷达消息 AI 仍待真实成功验证）。

发布前检查：

- [x] 无遥测脚本、无分析 SDK、无第三方运行时脚本（代码核查）。
- [x] 本地服务仅监听 `127.0.0.1`；非只读 API 校验 Origin；请求体上限 1MB；安全响应头生效。
- [x] 报告 schema 严格校验且构造即打码；核心/CLI 测试覆盖密码不写入报告、AI 白名单不含原始标识符与证据。
- [x] 静态演示产物审计覆盖 API 字符串、Key 输入与 CSP；运行时 E2E 验证无外部请求、无真实输入控件。
- [x] README/PRIVACY/素材统一披露 AI 状态（2026-12-31 真实成功调用已验证），GIF 与静态页不展示生成结果。
- [x] 2026-12-31 本地完成 v0.2 骗术雷达：core 18 条规则/7 个虚构示例、链接字面分析不访问、消息 AI 白名单与模拟测试、本地 Web `/#scam`、离线 `check.html`、13 个测试文件 109 项通过、静态审计 120 项通过、桌面/移动 E2E 无外部请求且无控制台错误；README 已同步并明确区分“体检 AI 已验证 / 消息 AI 真实成功待验证”。
- [x] 2026-12-31 维护者使用自己的 DeepSeek Key 在本机完成真实成功调用验证并更新 AI 状态说明（Key 未分享/入库）；错误分支仍以模拟测试为主。
- [x] 2026-12-31 运行 `pnpm audit --audit-level high`：exit 0，`No known vulnerabilities found`。
- [x] 确认 GitHub Pages 已启用（2026-12-31 部署成功）、仓库 Description 与 Website 已设置；首次提交的 103 个文件中未包含 `.env`、真实 Key 或个人数据。
- [ ] 仓库 Topics、Social preview、Private vulnerability reporting 与分支保护尚未设置；`docs/GOOD_FIRST_ISSUES.md` 中的 Issue 尚未创建。
- [x] 2027-01-01 v0.2 提交 `bc6e191` 已推送 `main`；CI run `#52996600605` 与 Pages run `#52996600625` 成功；线上 `/` 与 `/check.html` 在桌面/移动端验收通过（HTTP 200、双入口无外部/失败请求、无 console/page error、无横向溢出，B 报告 100/100 与 5 项发现正确，B 消息 AI 仍未写为已验证）。

最后更新：2027-01-01 · 适用版本 v0.2.0（含 v0.1.0 历史基线）
