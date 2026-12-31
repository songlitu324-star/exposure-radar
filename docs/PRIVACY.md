# 隐私与数据边界（Privacy）

> 适用范围：暴露面雷达 v0.1.0（本地 Web + CLI）与 v0.2.0（新增「骗术雷达」）。  
> 一句话：**本地优先，不等于完全离线。** 数据不经过我们的云端，但查询公开数据源时，必要的标识符会直接发送给对应的第三方。

## English summary

Exposure Radar is local-first: there is no project-operated backend, account system, telemetry, or analytics. The enabled upstream providers (LeakCheck, XposedOrNot, optional HIBP, Pwned Passwords, Gravatar, GitHub) receive only the identifier required for that lookup, as listed in the table below. The optional DeepSeek explanation is sent **only after an explicit user click**, from the local service, and contains a masked email plus a whitelisted structured summary — never the raw email, usernames, password, full hash, breach source names, raw evidence, or API keys. v0.2 adds **Scam Radar**: pasted message text is analyzed either by the loopback rule service (`/#scam`) or entirely inside the browser (`check.html`, where the rule engine is bundled and `connect-src 'none'` blocks all network requests). It never opens links, never queries phone/social databases, and its optional message-AI request sends only a whitelisted summary (risk level/score/labels, channel, claimed identity, counts, finding categories/severity/titles/score impacts, and action titles) — never the original message, evidence excerpts, full domains/URLs, or API keys. The real DeepSeek success call was verified for the exposure-check AI on 2026-12-31; the Scam Radar message-AI real success path is still pending real verification. The static demo and offline page run read-only with built-in fictional data or local rules and a `connect-src 'none'` CSP. Reports stay in browser page memory; the local server stores no database and does not log request contents. "Local-first" does not mean fully offline: upstream queries still contact third parties. For full details, use the Chinese sections below or open an issue.

## 1. 核心承诺

- **无自建云端**：没有账号系统、没有项目方服务器、没有遥测脚本、没有分析 SDK、没有广告或数据出售。
- **只查本人或已获授权信息**：页面与 CLI 都提示仅用于本人自查；不提供批量查询、他人查询或身份关联拼接功能。
- **最小化发送与保存**：每个数据源只收到完成该查询所必需的标识符；报告只保留打码邮箱与汇总信息，不保存密码明文、密码完整哈希或原始证据文本。
- **如实降级**：数据源失败时显示“不可用/部分完成”，不会把失败伪装成“未发现”。

## 2. 一次体检的数据流

### 本地 Web 模式

1. 浏览器页面只与 `http://127.0.0.1:4318`（或 `pnpm dev` 时 Vite 代理的本地端口）通信，不直接请求任何上游 API。
2. 本地 Node 服务调用各数据源适配器，将结果汇总成 `Report` 后返回页面；**报告只保存在当前页面的内存中**，刷新或关闭页面即消失。
3. 本地服务不写数据库、不把报告写入服务器日志；只有你在页面主动点击导出时，文件才在浏览器本地生成并下载（Markdown、JSON、PNG 分享卡）。
4. 页面不会把邮箱、用户名、密码或报告写入 `localStorage`、Cookie 或 IndexedDB。填写的 DeepSeek Key 只保存在当前页面的 React 组件状态中，刷新即清空。
5. 页面 CSP 将默认/图片/脚本/连接来源限制为 `'self'`（样式允许 `'unsafe-inline'`），并设置 `base-uri 'self'`、`form-action 'self'`、`frame-ancestors 'none'`、`object-src 'none'`。

### CLI 模式

- `exposure-radar scan` 在终端运行，不加 `--out` 时不写文件；加 `--out <file>` 时由本地将 Markdown 或 JSON 写入你指定的路径。
- `--check-password` 以交互方式读取密码，不回显、不进入命令历史；只把 SHA-1 大写哈希的前 5 位发给 Pwned Passwords，返回的后缀哈希在本地比对，报告只存命中次数。
- `--ai` 同样只发送字段白名单内的摘要；Key 建议通过 `HIBP_API_KEY` / `DEEPSEEK_API_KEY` 环境变量提供，不建议写进命令行参数。

### 骗术雷达（v0.2）：本地 Web 与离线页

- **本地 Web（`/#scam`）**：你粘贴的可疑消息原文、来源渠道与对方自称仅发送到当前本机 `127.0.0.1:4318` 的规则接口；本地服务只在内存中分析，不写日志、不写数据库、不落盘。报告只保存在当前页面内存，刷新或关闭即消失；刷新后不会保留输入或报告。
- **离线页（`check.html`）**：纯确定性规则引擎（`analyzeMessage` 等）直接打包进浏览器，不包含真实扫描 API 客户端、`AiSection`、Key 输入或模型调用；CSP 设置 `connect-src 'none'`，页面运行时不发起网络请求。消息文本只存在于当前标签页内存，刷新即清空。
- **链接只做字面分析**：不点击、不访问、不抓取、不解析消息里的任何链接或二维码；只提取并展示域名/URL 字面特征，域名以不可点击文本显示，不查询手机号、账号或社工库。
- **导出的消息报告**：Markdown/JSON 只在用户主动点击后由浏览器本地生成；可能包含命中的原文片段与链接字面量，请自行保管。

### 静态演示页与离线页（GitHub Pages，2026-12-31 已上线）

- 部署在 GitHub Pages 的页面是独立构建产物，只读取构建期生成的虚构 fixture（`apps/web/src/fixtures/demo-report.json`）。
- 不包含真实扫描 API 客户端、`HomePage` 表单、`AiSection` Key 输入框或真实查询逻辑；不提供任何可提交真实标识符的表单控件，报告页仅保留用于标记进度的勾选框（只存当前页面内存），AI 面板按钮为禁用状态。
- 页面 CSP 设置 `connect-src 'none'`，浏览器禁止页面发起任何网络请求（包括 fetch/XHR/WebSocket）；审计脚本 `scripts/verify-static-demo.mjs` 会检查构建产物中不存在 `/api/scan`、`/api/ai/explain`、`/api/config`、`/api/demo` 等字符串。
- 页面只读取构建产物内的数据，不接收、不传输、不保存任何真实信息。演示中的勾选进度与导出只保存在当前标签页内存 / 下载目录。
- 同一静态站点下的 `check.html` 是 v0.2 骗术雷达离线页：只加载内置规则引擎与展示组件，不包含 `api.ts`、`HomePage`、`AiSection` 或任何网络/模型调用；`scripts/verify-static-demo.mjs` 会分别审计只读演示入口与离线页的禁用字符串及 CSP。

## 3. 数据源 → 会发送什么

| 数据源 | 发送给该方的内容 | 触发条件与说明 |
| --- | --- | --- |
| LeakCheck Public API（`https://leakcheck.io/api/public`） | 待查询的**邮箱地址** | 每次体检都会查询；无需 Key；结果中展示 “Powered by LeakCheck” 归属与链接；上游限速约 1 req/s |
| XposedOrNot（`https://api.xposedornot.com/v1/check-email/{email}`） | 待查询的**邮箱地址** | 每次体检都会查询；无需 Key；若被 Cloudflare 拦截或网络不可达，结果标记为“不可用” |
| Have I Been Pwned（`https://haveibeenpwned.com/api/v3/breachedaccount/{email}`） | 待查询的**邮箱地址** + `hibp-api-key` 请求头 | 仅当配置了 HIBP Key（页面填写或 `HIBP_API_KEY` 环境变量）时查询；否则标记为“已跳过”；邮箱泄露查询需要有效的 HIBP 订阅 |
| Pwned Passwords（`https://api.pwnedpasswords.com/range/{prefix}`） | 密码 UTF-8 的 SHA-1 大写哈希**前 5 位** | 仅当启用密码检测且输入了密码时；明文密码和完整哈希永不离开本机；返回的后缀在本地比对；请求头 `Add-Padding: true` |
| Gravatar（`https://secure.gravatar.com/avatar/{md5}`） | 邮箱的小写去空格后的 **MD5 哈希** | 默认查询，可在“高级选项”中关闭；只判断是否返回公开头像/资料（HTTP 404 视为无）；报告不保存头像内容 |
| GitHub REST API（`https://api.github.com/users/{username}`） | 你填写的**公开 GitHub 用户名** | 仅在填写用户名时查询，最多 3 个，可在高级选项中关闭；不使用 Token；报告只保存打码后的用户名和公开字段名称（如“真实姓名/所在地”），不保存字段原始值；受 GitHub 匿名限速（约 60 次/小时/IP）影响 |
| 骗术雷达本地规则（v0.2） | 仅发送到本机 `127.0.0.1:4318` 或完全留在浏览器内（离线页） | **不查询任何第三方数据源**；不访问消息中的链接/二维码；不查询手机号/社工库；离线页无网络请求 |
| DeepSeek Chat Completions（可选，骗术雷达，v0.2） | 消息风险等级/分数/标签、渠道、对方自称、统计、发现类别/严重度/标题/分值、行动标题 | **仅当你在本地 Web 消息报告页手动点击“生成 AI 鉴别解读”时**；**不发送**消息原文、证据片段、完整域名/URL、电话/验证码/密码、个人信息或 Key；离线页不调用模型 |
| DeepSeek Chat Completions（`https://api.deepseek.com/chat/completions`） | 打码邮箱 + 字段白名单结构化摘要 | **仅当你手动点击“生成 AI 深度解读”或 CLI 使用 `--ai` 时**；见下一节 |

> Browser 页面自身不直接访问上述第三方；以上请求由本地 Node 服务或 CLI 发出。上游服务能看到你的出口 IP 及请求时间，并适用各自的隐私政策与服务条款。

## 4. AI 解读（可选）

**当前状态（v0.2.0）：** 暴露面体检 AI 已通过模拟测试，并于 2026-12-31 由维护者在本机使用自己的 Key 手动完成真实 DeepSeek API 端到端成功调用验证（模型 `deepseek-chat`），页面正常显示 AI 总述、风险要点与行动建议；验证过程中的 Key 未以明文写入报告或仓库。**骗术雷达消息 AI 目前仅通过模拟测试，真实成功调用仍待验证。** 自动化测试通过注入的模拟 `fetchImpl` 覆盖缺少 Key、401、402、429、上游错误、超时、非法 JSON、字段越界等分支；A 体检 AI 成功路径已真实验证，错误分支仍以模拟测试为主；B 消息 AI 的真实成功路径尚未验证。静态演示页、离线页与发布素材不调用模型、不展示已生成的 AI 解读结果，原因是只读/离线设计，而非功能未验证。

精确链路：

1. **本地引擎只生成已打码的报告**：报告主体只有 `xi***@example.com`、打码用户名、汇总数字、发现项与行动项，没有原始邮箱、密码或证据值。
2. 你点击“生成 AI 深度解读”后，浏览器把当前报告与该次填写的 Key（或由本地服务环境变量提供）发给本机 `127.0.0.1:4318`。
3. **本地服务再按字段白名单裁剪出结构化摘要发送给模型**。本地服务传入 `buildAiPayload(report)` 的结果，而不是整份报告。

`buildAiPayload` 发送的字段仅有：

- `subject.emailMasked`：**打码后的邮箱**（例如 `xi***@example.com`）
- `score`：风险指数数值、等级、标签
- `summary`：泄露来源数、泄露记录数、暴露信息类型数、密码状态、公开资料痕迹数
- `dataQuality.status`：数据质量状态（不含提示文本）
- `findings[]`：`id`、分类、严重度、标题、摘要、`scoreImpact`
- `actions[]`：`id`、标题、时间范围

**不会发送**：原始邮箱、GitHub 用户名（无论是否打码）、密码、密码完整哈希、泄露来源名称、证据原文、URL、具体日期、服务地址或 API Key。

DeepSeek 返回内容会被 Zod 校验（总述、最多 6 条要点、最多 8 条行动建议），裁剪后作为 `report.ai` 保留在当前页面内存中；前端明确标注“AI 生成、仅作解释”。此后若你主动导出报告（Markdown/JSON），AI 解读会随报告一并写入你本机下载的文件；原始模型响应不会被本地服务持久化或写入日志。AI 输出可能出错，不改变本地规则得出的评分与行动排序。

Key 处理：页面上填写的 Key 仅随请求发送到本机服务内存并转交 DeepSeek；不写入报告、不写入仓库、不进入服务器日志。推荐通过环境变量 `DEEPSEEK_API_KEY` 由本地服务读取。请勿在 Issue、群聊或截图中分享 Key。

### 骗术雷达消息 AI（v0.2，可选）

- **触发**：仅在本地 Web 消息报告页手动点击“生成 AI 鉴别解读”；`analyzeMessage` 的规则判定与离线页完全不调用模型。
- **白名单**：`buildMessageAiPayload(report)` 只发送风险等级/分数/标签、来源渠道、对方自称、消息长度与数量统计、发现项的类别/严重度/标题/分值、行动项标题；**不发送**消息原文、证据片段、完整域名/URL、电话号码、验证码、密码、个人信息、日期或 API Key。
- **提示注入防护**：模型输入不含消息原文与链接原文；系统提示将摘要视为不可信数据，模型输出必须为 JSON 并经 Zod 校验与长度/条数限制；模型不参与规则判定、风险分数或行动排序。
- **状态**：当前仅通过模拟测试，真实 DeepSeek 成功调用仍待验证；若验证后状态变化，将同步更新 README、PRD、PRIVACY、THREAT_MODEL 与静态页面/审计文案。Key 处理方式与体检 AI 一致，不写入报告、仓库或日志。

## 5. 数据保留与删除

- **Web 报告**：仅当前页面内存；刷新/关闭即清除。要删除已导出的文件，请删除你本机下载目录中的对应文件。
- **CLI**：默认不落盘；`--out` 文件由你自行管理。
- **本地服务**：不建立数据库，不持久化报告；进程重启不保留任何报告状态。`GET /api/health` 等接口不返回敏感内容。
- **骗术雷达本地 Web**：输入文本、渠道、自称与报告仅在当前页面内存及一次本地请求中存在；刷新/关闭即清除。服务端不落盘、不写请求日志。
- **骗术雷达离线页**：只在当前标签页内存中分析；关闭/刷新清除；不发送任何网络请求。
- **静态演示页**：只包含固定虚构 fixture，且托管于 GitHub Pages；GitHub 可能按平台规则记录常规访问日志（如 IP），这不属于本工具的功能，也不受本仓库控制。
- **DeepSeek**：调用后数据由 DeepSeek 按其隐私政策处理，本工具无法控制第三方保留策略。若不能接受该数据流，请保持 AI 关闭（默认）。

## 6. 安全措施与已知限制

已实现：只监听 `127.0.0.1`；1 MB 请求体上限；非只读 API 校验 Origin（仅允许本机页面）；不发送 CORS 许可头；CSP、`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`；API 响应 `no-store`；静态服务拒绝路径穿越；外部文本做控制字符/双向控制符清理与长度截断；错误消息不回显 Key；密码以 k-匿名方式查询。

仍需知晓：

- 上游服务会收到查询标识符；本工具不能阻止其日志记录或数据保留。
- 本机若已存在恶意软件、被入侵的浏览器扩展、调试器或物理访问者，本地内存/输入仍可能被窃取；本工具不是终端安全软件。
- 本地服务未做 Host 头白名单校验；防护依赖仅绑定回环地址、Origin 校验与不开启 CORS。请勿通过端口转发把 4318 暴露到公网或局域网。
- 本地服务通过未加密的 `http://127.0.0.1:4318` 通信。若有不可信的本机进程在监听/抓包，回环流量可能被读取；不要在公共电脑上输入 Key。
- 上游数据源可能变动、限速或阻止访问，结果可能不完整；工具会如实标注。
- AI 解释仅是可选辅助，可能出错或受提示注入影响；系统提示要求忽略摘要内的指令且只输出 JSON，但最终结果仍须结合本地规则判断。
- GitHub Pages 静态演示的“零网络请求”指页面运行时不发起应用网络请求；首次加载页面静态资源本身来自 GitHub Pages。
- **骗术雷达**：基于文字特征的确定性规则，不能覆盖图片、语音、视频、二维码内容或上下文之外的社工手段；未命中规则不等于消息安全，信息不足时会标记为“无法评估”。它不访问链接，也不验证对方身份、号码归属或银行账户真实性。
- **骗术雷达 AI 状态**：消息 AI 的真实成功调用仍待验证；AI 仅可作解释辅助，不能替代官方 App/电话核实、报警（110）或反诈专线（96110）等正式渠道。
- **离线页**：规则引擎随页面静态资源下发；页面运行时不联网，但首次加载静态资源来自托管方，且规则更新需要重新部署页面。不要把真实密码、完整银行卡号等无关敏感信息粘贴到任何文本框中。

## 7. 变更与联系

本政策随代码一起版本管理。若未来增加数据源、遥测或云端功能，将先在此文件与 README 数据源表中披露，并更新版本号。安全问题请按 [`SECURITY.md`](../SECURITY.md) 私下报告，不要公开张贴可利用细节。

最后更新：2026-12-31 · 适用版本 v0.2.0（含 v0.1.0 历史基线）
