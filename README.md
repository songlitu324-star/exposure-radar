<div align="center">
  <img src="./docs/assets/logo.svg" width="96" height="96" alt="暴露面雷达 Logo" />
  <h1>暴露面雷达</h1>
  <p><strong>暴露体检 × 骗术雷达：先看清暴露，再决定加固；先别点，先看清这句话。</strong></p>
  <p>本地优先的个人安全自查工具：发现公开泄露与公开资料痕迹；可疑短信、聊天消息、邮件和电话话术先在本地做规则鉴别。</p>
  <p>
    <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2dd4bf.svg" /></a>
    <img alt="Version: 0.2.0" src="https://img.shields.io/badge/version-0.2.0-60a5fa.svg" />
    <img alt="Node.js >= 22" src="https://img.shields.io/badge/node-%E2%89%A522-3c873a.svg" />
    <a href="./docs/PRIVACY.md"><img alt="Local-first" src="https://img.shields.io/badge/local--first-yes-2dd4bf.svg" /></a>
    <img alt="Telemetry: none" src="https://img.shields.io/badge/telemetry-none-94a3b8.svg" />
    <a href="https://github.com/songlitu324-star/exposure-radar/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/songlitu324-star/exposure-radar/actions/workflows/ci.yml/badge.svg" /></a>
  </p>
  <p><a href="./README.en.md">English</a> · 简体中文</p>
</div>

> **演示数据声明**  
> 本 README 中的截图、GIF 与分享卡全部来自静态演示页或内置虚构数据（`performDemoScan()`），不含任何真实个人数据。内置演示报告为 **92/100 · 严重**：**7 个泄露来源 / 14 条泄露记录 / 10 类暴露信息 / 2 处公开资料痕迹**，打码邮箱为 `xi***@example.com`，数据源状态为 **5 个正常 + 1 个跳过**，AI 字段为空（`ai: null`）。

![暴露面雷达 15 秒演示 GIF，全部来自内置虚构数据](./docs/assets/demo.gif)

## 新增：骗术雷达（v0.2）

**先别点，先看清这句话。** 把可疑短信、微信/聊天消息、邮件或电话话术贴进来，本地确定性规则会检查身份冒充、索取验证码/密码、转账诱导、刷单投资、紧急施压和可疑链接的字面特征，给出 0–100 的风险指数（越高越危险）、可疑信号、先停手清单和核实步骤。

![骗术雷达本地工作台：粘贴消息原文，或载入 7 个虚构示例](./docs/assets/08-scam-workbench.png)

![骗术雷达本地规则报告：仿冒银行链接示例，100/100 高度可疑](./docs/assets/09-scam-report.png)

- **本地 Web 模式**：`pnpm start` 后打开 `http://127.0.0.1:4318/#scam`。文本只发往本机 `127.0.0.1` 的规则服务，不写日志、不入库；默认不调用任何模型。
- **真正的离线浏览器页**：<https://songlitu324-star.github.io/exposure-radar/check.html>（也可以从仓库 `apps/web/dist-demo/check.html` 或静态演示首页的“骗术雷达离线版”进入）。规则引擎与服务端完全同源，直接打进浏览器；CSP 为 `connect-src 'none'`，零网络请求、不调用模型。
- **不碰你的账号，也不查库**：不访问消息里的任何链接或二维码，不查询手机号、账号或外部情报；链接只做字符串层面的静态检查，域名以不可点击文本展示；不做图片/语音真伪识别，也不替代杀毒软件或专业反诈判断。
- **可解释、可核实**：18 条确定性规则、7 个虚构示例（含正常验证码与信息不足对照），命中证据只截取输入文本的短片段；未命中规则不等于消息一定安全。
- **AI 只解释不判定**：本地版可选“DeepSeek 鉴别解读”，仅在手动点击后发送白名单摘要；消息原文、证据片段、完整域名/URL、验证码、密码与个人信息不发送给模型。**骗术雷达 AI 的真实成功调用仍待真实验证**，详见 [AI 的真实状态与边界](#ai-的真实状态与边界)。

在线体验入口：**总入口** <https://songlitu324-star.github.io/exposure-radar/> 是只读体检演示快照；**离线工具** <https://songlitu324-star.github.io/exposure-radar/check.html> 是 v0.2 的真离线骗术雷达。

## 为什么做这个

AI 让钓鱼、撞库和社工整理变得更便宜、更快，但个人安全工具不该因此变成新的信息收集器。暴露面雷达把“查一下我有没有泄露”变成一份能行动的体检报告：

- **看见暴露**：一个邮箱，汇总公开泄露索引、可选的 HIBP 结果，以及 Gravatar 与 GitHub 公开痕迹。
- **知道先修什么**：确定性规则计算风险指数（0–100，**越高越危险**），按优先级给出 Top 3 今日行动与 7 天加固计划。
- **解释，而不是接管**：可选的 DeepSeek 解读只接收脱敏后的结构化摘要，不参与判定、不改变分数。
- **如实降级**：查询失败或跳过的数据源会明确标注，不假装“什么都没发现”。

## 30 秒上手

环境要求：**Node.js ≥ 22**（开发与验证使用 Node 24）与 **pnpm 11.28.5**。项目尚未发布到 npm，请从仓库运行。

```bash
pnpm install

# 本地 Web 界面（Vite 开发地址 http://127.0.0.1:5173，本地 API 端口 4318）
pnpm dev

# 构建后启动生产模式，自动打开 http://127.0.0.1:4318
pnpm start

# 不联网、不需要 Key 的 CLI 演示报告
pnpm demo
```

在 Web 界面中也可以点击 **“查看演示报告”**，直接体验内置虚构数据；不需要邮箱、不需要 Key、不需要联网。

骗术雷达（v0.2）的本地 CLI：

```bash
pnpm --filter exposure-radar build
node apps/cli/dist/index.js check-message --channel sms --identity bank "【银行】您的账户异常，请点击 http://bank-refund-login.example.invalid 验证身份"
printf '%s\n' '【警方】请把短信验证码发给我们，否则账户将被冻结' | node apps/cli/dist/index.js check-message --json
```

完整选项见 `node apps/cli/dist/index.js check-message --help`（`--channel`、`--identity`、`--ai`、`--json`、`--md`、`--out`）。示例域名使用保留的 `.invalid`，不指向任何真实站点。

- **在线静态演示（2026-12-31 已上线）**：<https://songlitu324-star.github.io/exposure-radar/><br>
  这是只加载内置 fixture 的只读体检演示快照，不包含真实查询逻辑、API 客户端或 Key 输入框，CSP 为 `connect-src 'none'`。
- **在线离线工具（v0.2）**：<https://songlitu324-star.github.io/exposure-radar/check.html><br>
  真正的离线骗术雷达：规则引擎在内置浏览器包中运行，`connect-src 'none'`、零网络请求、不调用模型；页面同样不包含 Key 输入框或 API 客户端。体验说明、验收证据与仍需手动执行的发布步骤见 [发布手册](./docs/LAUNCH_PLAYBOOK.md)。
- **本地 CLI 体检**：

```bash
pnpm --filter exposure-radar build
node apps/cli/dist/index.js scan you@example.com --check-password
node apps/cli/dist/index.js scan you@example.com --hibp-key "$HIBP_API_KEY" --ai --md
```

> `--check-password` 会通过交互式提示读取密码（不会出现在命令历史里）。`--hibp-key` 仅建议临时使用；更推荐设置环境变量 `HIBP_API_KEY`。请只查询你本人或已获明确授权的信息。

## 数据源与会发送什么

**本地优先不等于完全离线。** 本地引擎只生成已打码的报告；用户点击 AI 解读后，本地服务再按字段白名单裁剪出结构化摘要发送给模型。Web 页面本身只与 `127.0.0.1:4318` 的本地服务通信，但查询上游数据源时必然要把对应标识符发给第三方：

| 数据源 | 会发送什么 | 何时发送 / 说明 |
| --- | --- | --- |
| LeakCheck Public API | 查询邮箱 | 每次体检；免 Key、有速率限制；结果旁展示 “Powered by LeakCheck” 署名与链接 |
| XposedOrNot | 查询邮箱 | 每次体检；免 Key；不可达或 403 时如实标记为“不可用” |
| Have I Been Pwned (HIBP) | 查询邮箱 + 可选的 `HIBP_API_KEY` | 仅配置 Key 时查询；否则标记“已跳过”；邮箱泄露查询需要 HIBP 订阅 |
| Pwned Passwords | 仅 SHA-1 哈希的**前 5 位** | 仅当你主动检测密码时；服务端返回后缀后在本地比对，密码明文与完整哈希不离开本机，报告只记录出现次数 |
| Gravatar | 邮箱地址的 **MD5 哈希** | 默认开启，可关闭；报告只记录是否存在公开资料 |
| GitHub 公开资料 | 你填写的公开用户名 | 仅当你填写用户名时；只读取公开字段名并展示打码用户名，不保存字段原值，不发送 Token |
| DeepSeek（可选） | 打码邮箱 + 脱敏的结构化摘要 | **仅当你点击“生成 AI 深度解读”时**；字段白名单见下 |
| 骗术雷达本地规则 | 你粘贴的消息文本 + 可选的来源渠道/对方自称 | 仅在本机 `127.0.0.1` 服务内处理（离线页则完全在浏览器内）；不访问链接、不查询任何数据源、不写日志/不入库 |
| DeepSeek（可选，骗术雷达） | 风险等级/分数、来源渠道、对方自称、命中信号的类别/严重度/标题/分值、链接数量统计 | **仅当你点击“生成 AI 鉴别解读”时**；字段白名单见下 |

**AI 请求的字段白名单**：打码邮箱（例如 `xi***@example.com`）、风险指数数值/等级/标签、汇总数字（泄露来源数、记录数、暴露类型数、公开资料数、密码状态）、数据质量状态、发现项的分类/严重度/标题/摘要/分值，以及行动项的标题与时间范围。**不发送**：原始邮箱、用户名、密码、完整哈希、泄露来源名称、证据原文、具体日期、服务地址或 Key。

**骗术雷达 AI 请求的字段白名单**：风险等级/分数/标签、来源渠道、对方自称、汇总数字、命中信号的类别/严重度/标题/分值，以及行动项标题。**不发送**：消息原文、命中的证据片段、完整域名/URL、电话号码、验证码、密码、个人信息、具体日期或 Key。

**存储**：Web 报告只保存在当前页面内存中，刷新即清空；本地服务不写数据库、不记录请求日志；CLI 只有显式 `--out` 时才写文件。项目没有遥测或统计脚本。

更完整的数据流、CSP 与第三方边界见 [隐私说明](./docs/PRIVACY.md) 与 [威胁模型](./docs/THREAT_MODEL.md)。

## AI 的真实状态与边界

- **体检 AI 当前状态：已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek API 端到端成功调用验证。** 验证由维护者在本机页面填入自己的 Key 手动完成（模型 `deepseek-chat`）。401/402/429、上游错误、超时、非法 JSON、字段越界等错误分支仍主要由模拟上游的自动化测试覆盖，不等于所有真实异常路径都已验证。
- **骗术雷达 AI 当前状态：已通过模拟测试（含白名单、错误映射与失败分支）；真实 DeepSeek 成功调用仍待验证。** 它复用同一套服务端调用与校验逻辑，但“体检 AI 真实验证成功”不等于“消息 AI 真实验证成功”；对外素材与文案不得把两者混在一起。
- 静态演示页、离线工具页与 GIF 中的 AI 场景只展示**手动触发方式、字段白名单与脱敏说明**，不展示生成结果；静态页与离线页按钮禁用，不包含 Key 输入框，也不调用模型。
- 真实版本的 AI 解读是**可选解释层**：需要你在本地页面或浏览器内存中填写自己的 Key（或让本地服务读取 `DEEPSEEK_API_KEY` 环境变量）。Key 不写入报告、不进入仓库、不出现在浏览器持久存储。
- 如需自行验证，请只在本地使用自己的 Key；不要把 Key 发到 Issue、讨论区或对话里。AI 输出可能出错，不改变本地规则得出的评分与行动排序。

## 风险指数怎么读

风险指数范围为 0–100，**数值越高表示风险越高**，由各发现项的分值相加并封顶 100：公开泄露暴露最多 55 分、密码出现在泄露库 28 分、公开资料痕迹最多 9 分（Gravatar 5 分；GitHub 按用户名数量 4–8 分）。没有发现项时为 0 分。

| 风险指数 | 等级 | 含义 |
| --- | --- | --- |
| 0–19 | 较低 | 暂未发现或仅发现少量低风险信号 |
| 20–44 | 中等 | 有值得处理的暴露信号 |
| 45–69 | 较高 | 存在高风险信号，建议尽快处理 |
| 70–100 | 严重 | 存在需要立即处理的暴露信号 |

**修复前后示意**（并非自动复测）：

![修复前后风险指数示意：92/100 严重 → 18/100 较低（示意）](./docs/assets/before-after-1280x640.png)

Before 来自内置演示报告（92/100，严重）。After 是“完成清单后的示意值”，**不代表产品会自动复测或自动降分**。按当前引擎阈值，32 分属于“中等”而不是“较低”，因此这里采用 **18/100 · 较低** 作为示意示例；图片中也明确标注了这一点。真正的复测需要你完成加固后自行重新运行体检。

> 如果核心邮箱数据源全部不可用，报告不会给出一个误导性的 0 分，而是显示“无法评估”，数据质量标为“不可用/部分完成”。

### 骗术雷达风险指数怎么读

骗术雷达同样使用 0–100 风险指数，**越高越危险**，由命中规则与可疑链接的分值相加并封顶 100：

| 风险指数 | 等级 | 含义 |
| --- | --- | --- |
| ≥ 60 | 高度可疑 | 命中多项典型诈骗特征，先停止操作再核实 |
| 16–59 | 存在可疑点 | 有需要警惕的信号，先别按对方指令操作 |
| 1–15 | 低风险 | 仅命中少量弱特征；仍需结合语境判断 |
| 0 | 暂未发现明显特征 | 规则未命中，不等于安全 |
| — | 无法评估（信息不足） | 有效文本少于 12 字且未命中任何规则时，不做猜测 |

链接静态检查的等级阈值为：高 ≥ 20 分、中 ≥ 10 分、低 > 0 分；它只分析 URL 字面特征，不访问、不解析页面内容。

## 它不做什么

- 不是杀毒软件、防火墙、浏览器实时拦截器或 24 小时监控服务。
- 不替你去除或删除已经泄露的数据；已公开的信息不会因为“体检”而消失，它只帮助你降低被利用的风险。
- 不查询手机号、身份证号或国内社交平台；v0.1/v0.2 不做批量查询、代查他人、撞库或任何开盒/社工库功能。
- 骗术雷达不访问或点开消息中的链接/二维码，不查手机号或账号，不做图片/语音真伪识别，也不保证 100% 识别诈骗；拿不准时请通过你自己找到的官方 App 或官方号码核实。
- 不保证绝对安全，也不构成法律、合规或专业安全意见。
- 演示数据、示意分值、测试结果都不应被当作对真实个人风险的承诺。

## 技术架构

```text
┌────────────────────┐      HTTP /api/*       ┌──────────────────────┐
│  本地 Web 界面      │ ─────────────────────▶ │  本地 Node 服务        │
│  React 19 + Vite   │ ◀───────────────────── │  apps/cli serve       │
└─────────┬──────────┘    127.0.0.1:4318      └──────────┬───────────┘
          │                                              │
          │ 内存中的报告、勾选进度、本地导出                 ▼
          │                                  ┌──────────────────────┐
          └─────────────────────────────────▶│   packages/core       │
                                             │  providers / 规则评分  │
                                             └──────────┬───────────┘
                                                        │
                       ┌────────────────────────────────┼──────────────────────────────┐
                       ▼                                ▼                              ▼
              公开泄露/资料查询                  可选 DeepSeek（手动）             本地规则与输出
    LeakCheck · XposedOrNot · HIBP      仅结构化脱敏摘要，不参与判定      报告 schema · 评分 · 行动清单
    Pwned Passwords · Gravatar · GitHub
```

静态演示页是独立的构建入口（`apps/web/demo.html` + `apps/web/src/StaticDemoApp.tsx`），**只导入内置 fixture、展示组件与 `html-to-image`**，不导入 `api.ts`、`HomePage.tsx` 或 `AiSection.tsx`；构建产物输出到 `apps/web/dist-demo`，部署到 GitHub Pages 时使用基础路径 `/exposure-radar/`。

v0.2 在同一静态产物中增加第二个入口 `apps/web/check.html` + `apps/web/src/OfflineCheckApp.tsx`：浏览器直接运行 `@exposure-radar/core/message` 的纯规则引擎与 `MessageWorkbench`，不含本地服务工作线程或 AI 调用；`demo.html` 随后被改名为 `index.html` 作为 Pages 根页，`check.html` 保持原名。本地 Web 模式则在 `/#scam` 提供同一工作台，并由 `127.0.0.1` 服务承担可选 AI 与本地规则 API。

### 仓库结构

```text
exposure-radar/
├── apps/
│   ├── cli/                 # CLI 入口、本地 HTTP 服务、静态托管、Markdown 渲染
│   └── web/                 # 本地 Web 界面 + 静态演示页 + 离线骗术雷达页 + 演示 fixture
├── packages/
│   └── core/                # 报告 schema、数据源适配器、评分、行动清单、骗术雷达规则引擎、AI 字段白名单
├── docs/
│   ├── assets/              # Logo、截图、GIF、社交预览、分享卡、前后对比图
│   ├── PRD.md               # 产品与验收记录
│   ├── PRIVACY.md           # 数据流与隐私边界
│   ├── THREAT_MODEL.md      # 威胁模型与信任边界
│   ├── LAUNCH_PLAYBOOK.md   # 发布手册与真实状态清单
│   └── GOOD_FIRST_ISSUES.md # 可直接发布的 good first issues
├── scripts/                 # 静态演示产物审计
├── .github/                 # Issue/PR 模板、CI、GitHub Pages 工作流
├── README.md                # 中文默认说明（本文件）
├── README.en.md             # English README
├── SECURITY.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── CHANGELOG.md
└── LICENSE                  # MIT
```

## 开发与测试

```bash
pnpm typecheck
pnpm test                 # 13 个测试文件，109 个通过（提交前请以实际输出为准）
pnpm build
pnpm --filter @exposure-radar/web build:demo
node scripts/verify-static-demo.mjs   # 120 项静态产物审计
pnpm audit --audit-level high # 2026-12-31 本地结果：No known vulnerabilities found
pnpm fixture:demo         # 由 performDemoScan() 重新生成静态演示 fixture
```

- **核心引擎**：`packages/core` 不依赖具体 UI；所有外部请求可注入 `fetchImpl`，测试覆盖输入校验、各数据源成功/降级、评分与行动排序、AI 字段白名单与错误映射、Markdown/CLI 渲染与换行；骗术雷达含 18 条消息规则、链接静态词法检查、7 个虚构示例与消息 AI 白名单/错误映射测试。
- **CLI / 本地服务**：`apps/cli` 使用 Node 原生 HTTP 服务，仅监听 `127.0.0.1`；响应带 CSP、`X-Content-Type-Options`、`Referrer-Policy`、`X-Frame-Options`；请求体上限 1MB，非只读 API 请求校验 Origin（仅允许本机页面），且不发送 CORS 许可头。v0.2 新增 `/api/message/check`、`/api/message/ai/explain` API 与 `check-message` 子命令（支持文本参数或 stdin）。
- **CI**：`.github/workflows/ci.yml` 在 push/PR 时运行安装、类型检查、测试、构建与静态产物审计（同时检查只读演示快照与离线骗术雷达页）。
- **GitHub Pages**：`.github/workflows/pages.yml` 仅构建并部署 `apps/web/dist-demo`，包含只读体检快照（根页）与离线骗术雷达（`/check.html`）；2026-12-31 已启用（Source 为 GitHub Actions），线上入口为 <https://songlitu324-star.github.io/exposure-radar/> 与 <https://songlitu324-star.github.io/exposure-radar/check.html>。v0.2 已于 2027-01-01 完成 CI/Pages 部署及线上桌面、移动端双入口验收。
- **真实 AI 调用**：2026-12-31 已由维护者在本地使用自己的 DeepSeek Key 完成一次体检 AI 的真实 `deepseek-chat` 成功调用；错误、限流与超时分支仍主要由模拟测试覆盖。**骗术雷达 AI 的真实成功调用尚未验证，当前只有模拟测试覆盖。**

## 素材与传播

- 静态演示与 v0.2 截图（共 13 张：体检 7 张、骗术雷达新增 6 张 08–13）、分享卡（3:4 与 9:16）、社交预览图（1280×640）、修复前后对比图（1280×640）与 15 秒 GIF 位于 [`docs/assets/`](./docs/assets/)。GIF 与社交预览均已更新至 v0.2：GIF 依次展示首页、骗术雷达工作台、本地规则报告、真离线页、AI 边界与体检分享卡；社交预览使用骗术雷达 100/100 示例；修复前后图仍只说明体检评分，不代表消息规则或自动复测。
- 素材中的截图来自真实页面与内置虚构数据；分享卡固定带 `DEMO` 水印与“仅含演示数据”标签，不包含用户名、原始邮箱、AI 解读或证据原文。
- 发布渠道、标题、检查清单与仍需手动执行的发布步骤见 [发布手册](./docs/LAUNCH_PLAYBOOK.md)。

<details>
<summary>分享卡示意（3:4，仅含演示数据）</summary>

![仅含演示数据的分享卡：92/100，7 个泄露来源，14 条记录，10 类暴露信息，2 处公开资料痕迹](./docs/assets/share-card-demo-1080x1440.png)

</details>

## 参与贡献

欢迎提交 Issue、改进文档或提交 Pull Request。开始前请阅读 [贡献指南](./CONTRIBUTING.md) 与 [行为准则](./CODE_OF_CONDUCT.md)；安全问题请不要公开贴出利用细节，按 [安全策略](./SECURITY.md) 私下报告。找不到切入点时，可以从 [Good First Issues](./docs/GOOD_FIRST_ISSUES.md) 里挑一个。

## 许可证与致谢

代码以 [MIT License](./LICENSE) 开源，Copyright © 2026 exposure-radar contributors。第三方数据与接口由各自服务提供并受其条款约束：LeakCheck（[leakcheck.io](https://leakcheck.io/)，本工具展示 “Powered by LeakCheck” 署名）、XposedOrNot、Have I Been Pwned / Pwned Passwords、Gravatar 与 GitHub REST API。本项目与这些服务提供方没有关联。
