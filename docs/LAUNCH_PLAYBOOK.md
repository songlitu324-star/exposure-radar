# 上线准备与发布全案（Launch Playbook）

> 适用仓库：`exposure-radar` · 账号：`songlitu324-star`（涂松利）  
> 仓库地址：<https://github.com/songlitu324-star/exposure-radar>  
> 在线体验（2027-01-01 更新）：[体检静态演示](https://songlitu324-star.github.io/exposure-radar/)（A 只读快照，含 v0.2 入口与更新后的演示页） · [骗术雷达离线版](https://songlitu324-star.github.io/exposure-radar/check.html)（B，浏览器离线规则工具）<br>
> 状态时间：2027-01-01（v0.2 已提交推送 `bc6e191`；CI run `#52996600605` 与 Pages run `#52996600625` 成功；线上 `/` 与 `/check.html` 双入口验收通过；**B 消息 AI 真实成功调用仍待验证**）。**凡涉及 GitHub 远端、Pages、社交发布的项目，只有实际完成后才能勾选 `[x]`。**

## 0. 一句话与基准事实

- 中文定位：**暴露面雷达** — 反开盒体检 + 骗术雷达。先看清公开泄露与公开资料暴露了什么，再按优先级加固；收到可疑信息时“先别点，先看清这句话。”
- 英文定位：**Exposure Radar** — a local-first personal exposure checker.
- 主标语：**先看清暴露，再决定加固。** v0.2 新模块标语：**先别点，先看清这句话。**
- 内置演示报告（`performDemoScan()`）：**风险指数 92/100 · 严重（越高越危险）**；7 个泄露来源 / 14 条泄露记录 / 10 类暴露信息 / 2 处公开资料痕迹；打码邮箱 `xi***@example.com`；数据源 5 个正常 + 1 个跳过；`ai: null`。
- 修复前后示意：Before 92/100 严重 → After **18/100 较低（示意）**。After 是完成清单后的示意，**不代表产品会自动复测并降分**；不使用与分级不符的“32/100 较低”（在当前引擎中 32 属于“20–44 中等”）。
- **骗术雷达（v0.2）基准**：本地 Web `/#scam` 与离线页 `check.html`；18 条确定性文字规则、7 个全虚构示例（URL 仅 `.invalid`）；风险分数 0–100 越高越可疑，≥60 高度可疑、16–59 存在可疑点、1–15 低风险、0 暂未发现、无法评估；链接只做字面分析不访问、不可点击；不查询手机号/社工库，不做图片/语音/OCR/实时拦截。
- **AI 对外统一表述（必须区分）**：**体检 AI** 已通过模拟测试，并于 2026-12-31 由维护者在本机使用真实 DeepSeek API Key 完成端到端成功调用验证（模型 `deepseek-chat`，成功路径；错误分支主要靠模拟测试）。**骗术雷达消息 AI 目前仅通过模拟测试，真实成功调用仍待验证。** 静态演示/离线页不调用模型、不展示生成结果。
- 隐私精确表述：**本地引擎只生成已打码的体检报告或本地消息报告；用户手动点击 AI 解读后，本地服务再按字段白名单裁剪出结构化摘要发送给模型。** 体检 AI 摘要包含打码邮箱与汇总/发现/行动字段，不含原始邮箱、用户名、密码、证据原文、泄露来源名称或 Key；**消息 AI 不发送消息原文、证据片段、完整域名/URL、电话/验证码/密码、个人信息或 Key**。本地优先不等于完全离线；骗术雷达离线页则完全在浏览器内运行且零网络请求。

## 1. 资产清单（均已落盘）

| 资产 | 路径 | 规格 / 说明 | 状态 |
| --- | --- | --- | --- |
| 品牌 Logo | `docs/assets/logo.svg` | 88×88 SVG 雷达标记 | [x] |
| 中文 README | `README.md` | 默认中文；互链 `./README.en.md` | [x] |
| 英文 README | `README.en.md` | English；互链 `./README.md` | [x] |
| 首页截图 | `docs/assets/01-home.png` | 1440×1978，本地 Web 首页（非演示数据输入页） | [x] |
| 报告总览截图 | `docs/assets/02-report-overview.png` | 1440×980，92/100 演示报告 | [x] |
| Top 3 行动截图 | `docs/assets/03-top3-actions.png` | 1440×980，今日三件事 + 后续计划开头 | [x] |
| AI 面板截图 | `docs/assets/04-ai-redacted.png` | 1440×980；**空 Key 输入框、无报错、无生成结果** | [x] |
| 分享卡截图 | `docs/assets/05-share-card.png` | 1360×1114，浏览器实际导出的演示分享卡（含 DEMO 水印） | [x] |
| 移动首页 | `docs/assets/06-mobile-home.png` | 780×1688（390×844 @2x） | [x] |
| 移动报告 | `docs/assets/07-mobile-report.png` | 780×1688，scrollY=0 | [x] |
| 骗术雷达工作台 | `docs/assets/08-scam-workbench.png` | 1440×980，本地 Web `/#scam` 输入页（v0.2） | [x] |
| 骗术雷达报告 | `docs/assets/09-scam-report.png` | 1440×980，100/100 高度可疑示例（v0.2） | [x] |
| 离线工具页 | `docs/assets/10-offline-tool.png` | 1440×980，`check.html` 离线输入页，顶栏标明零网络请求/不调用模型（v0.2） | [x] |
| 离线报告 | `docs/assets/11-offline-report.png` | 1440×980，浏览器离线分析报告（v0.2） | [x] |
| 移动骗术雷达 | `docs/assets/12-mobile-scam-workbench.png` | 780×1688（390×844 @2x），本地输入页 | [x] |
| 移动骗术雷达报告 | `docs/assets/13-mobile-scam-report.png` | 780×1688，scrollY=0 | [x] |
| 演示 GIF | `docs/assets/demo.gif` | 1280×720、15.0s、10fps 时间轴、21 个编码帧（相同画面合并延时）、255 色、3,025,589 字节（约 2.89MB）；6 场景：首页、骗术雷达工作台、本地规则报告、真离线页、AI 边界（无生成结果）、体检分享卡 | [x] |
| 社交预览图 | `docs/assets/social-preview.png` | 1280×640，v0.2；含骗术雷达 100/100 示例、“反开盒体检 × 骗术雷达”与本地/离线说明 | [x] |
| 修复前后示意 | `docs/assets/before-after-1280x640.png` | 1280×640，v0.2.0；仅体检评分示意 92 严重 → 18 较低 + 不自动复测免责声明 | [x] |
| 演示分享卡 3:4 | `docs/assets/share-card-demo-1080x1440.png` | 1080×1440；DEMO 水印、仅含演示数据、92 分风险构成、v0.2.0 标记 | [x] |
| 演示分享卡 9:16 | `docs/assets/share-card-demo-1080x1920.png` | 1080×1920；同上，竖屏备用、v0.2.0 标记 | [x] |

截图、GIF 与分享卡均来自**真实页面 + 内置虚构示例**，不含真实用户数据；分享卡只包含打码邮箱、风险等级、汇总数字与三件行动标题。01–07 已按 v0.2 入口重拍，08–13 为 v0.2 新增；GIF、社交预览、修复前后图与分享卡均已更新到 v0.2（其中修复前后图只展示体检评分示意，不涉及消息规则，也不代表产品自动复测）。GIF 为 1280×720，README 中用 Markdown 显示宽度 860；GIF 的 AI 场景只展示面板与脱敏说明，不展示生成结果。

## 2. 仓库与 GitHub 设置（已完成的远端步骤与待维护者执行项）

### 2.1 本地提交并推送（2026-12-31 已完成）

本目录已初始化为 Git 仓库并推送到公开仓库。仅在本仓库设置了 `user.name=涂松利` 与 GitHub noreply 邮箱（`249601143+songlitu324-star@users.noreply.github.com`），未改全局 Git 配置。首次提交为 `8602ed4`（`chore: initial public release v0.1.0`，103 个文件），`main` 已跟踪 `origin/main`；`.env`、`node_modules`、`apps/web/dist`、`apps/web/dist-demo`、本地 `.memsearch/` 与临时脚本均未入库。

```powershell
cd F:\个人ai安全防护助手
git status                      # main...origin/main，工作区干净
git remote -v                   # origin https://github.com/songlitu324-star/exposure-radar.git
```

首次推送时的网络记录：本机系统代理（VPN，`127.0.0.1:19828`）未自动用于 Git，直接推送出现连接重置；经该代理使用 `git -c http.proxy=http://127.0.0.1:19828 -c https.proxy=http://127.0.0.1:19828 push -u origin main` 成功，未持久化修改 Git 代理配置。若后续推送遇到连接问题，请先确认网络/代理再重试。

> 远端仓库为公开仓库 `songlitu324-star/exposure-radar`，默认分支 `main`。不要使用强制推送覆盖他人分支。

### 2.2 仓库页面设置

- [x] **About → Description**：实际设置为：`Local-first personal exposure check: breach lookup + public profile review → risk score and an actionable hardening plan. Optional AI explanation; redacted summaries only. TypeScript · MIT`
- [x] **Website**：`https://songlitu324-star.github.io/exposure-radar/`
- [ ] **Topics**：尚未设置（建议：`privacy`、`security`、`osint`、`self-hosted`、`personal-security`、`local-first`、`typescript`、`react`、`vite`、`ai`、`deepseek`）
- [ ] **Social preview**：尚未上传 `docs/assets/social-preview.png`（1280×640）
- [x] **Issues** 已开启
- [ ] **Discussions** 未开启（可选）
- [ ] **Security → Private vulnerability reporting** 尚未启用（2026-12-31 API 返回 `enabled: false`；启用前 `SECURITY.md` 使用维护者主页联系作为回退）
- [x] **Actions → General**：GitHub Actions 已允许并实际运行；Pages 部署所需权限已在工作流中声明（`pages: write`、`id-token: write`）
- [x] **Settings → Pages**：Source 为 **GitHub Actions**；`Deploy static demo to GitHub Pages` 已成功
- [ ] **Branches / Rulesets**（可选但推荐）：尚未保护 `main`
- [x] **Actions 实际运行**：v0.1 CI（run `#52792211682`）与 Pages（run `#52792211798`，第 2 次运行）成功（2026-12-31）；v0.2 CI（run `#52996600605`）与 Pages（run `#52996600625`）均成功（2027-01-01，commit `bc6e191`）。

> 已核对（2026-12-31，GitHub API 与设置查询）：`has_pages=true`、`pages.build_type=workflow`、`has_issues=true`、`has_discussions=false`、`has_projects=false`、`has_wiki=false`、`topics=[]`；`good first issue` 标签存在，但当前 Issue 数为 0。

### 2.3 Pages 验收（远程）

- [x] 页面标题与品牌正确；未登录 GitHub 的无头浏览器可见（2026-12-31 线上验收）
- [x] 首屏显示“静态演示 · 只读”与“内置演示报告”；不存在真实输入框、Key 输入框或“开始体检”按钮（0 个 input/textarea/select）
- [x] 仅加载本站静态资源；`outsideRequests=[]`、`failedRequests=[]`，CSP 为 `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'`
- [x] 打开演示报告；AI 面板按钮禁用，显示“已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证”，无 Key 输入、无生成结果
- [x] 分享卡有 DEMO 水印、“仅含演示数据”标签与“演示数据 · 高风险示例”；导出 PNG 成功（桌面 1,457,047 字节 / 移动 1,454,056 字节）
- [x] Console 无 CSP 报错（`consoleIssues=[]`、`pageErrors=[]`）

> 证据：2026-12-31 `smoke-online.mjs` 经本机代理对 <https://songlitu324-star.github.io/exposure-radar/> 执行桌面 1440×980 与移动 390×844（DPR2）验收：HTTP 200；标题“暴露面雷达 · 静态演示”；报告 92/100 严重、7 个泄露来源 / 14 条泄露记录 / 10 类暴露信息 / 2 处公开资料痕迹、4 个发现、3 项今日行动、6 项后续计划；返回首页 hash 清空；`scrollWidth === innerWidth`；Escape 关闭分享卡成功。  
> v0.2 线上验收（2027-01-01，commit `bc6e191`）：Pages run `#52996600625` 成功后，`smoke-online.mjs` 对 `/` 桌面/移动端复测通过（HTTP 200、0 个输入控件、92/100、4 个发现、3 项今日行动、体检 AI 真实验证文案保留、旧待验证文案不存在、0 外部请求、0 console error）；新增 `smoke-online-v02.mjs` 对 `/check.html` 桌面 1440×980 与移动 390×844（DPR2）验收通过（HTTP 200、标题“骗术雷达离线版 · 暴露面雷达”、CSP `connect-src 'none'`、`Referrer-Policy: no-referrer`、仿冒银行链接示例 100/100 高度可疑、5 项发现、1 个不可点击的 `bank-refund-login.example.invalid` 链接、AI 区 0 个输入且仅 1 个禁用按钮、明示“本页只做离线规则鉴别”以及“骗术雷达 AI 的真实成功调用仍待验证”、Markdown 导出 4,556 字节成功、无外部/失败请求、无 console/page error、无横向溢出、移动端 `scrollY=0`）。

## 3. 本地发布前验证（已执行与待执行）

### 已执行（2026-12-30 v0.1 本地验收；2026-12-31 更新至 v0.2）

- [x] `pnpm typecheck` 通过（v0.2）。
- [x] `pnpm test`：**13 个测试文件、109 个测试通过**（v0.2；A 原 65 项保持通过，新增消息引擎/URL/呈现/消息 AI/CLI 渲染/Server 共 44 项）。
- [x] `pnpm build` 与 `pnpm --filter @exposure-radar/web build:demo` 通过（v0.2）。
- [x] `node scripts/verify-static-demo.mjs` 通过：**120 项检查，0 失败**（双入口 `index.html` + `check.html`）：A fixture 事实（92/严重、7/14/10/2、5 正常+1 跳过、ai null）；两入口各自标题、CSP `connect-src 'none'`、`/exposure-radar/` 基路径；禁/必需字符串（`/api/`、Key 输入、原始标识符、Key 样式串、旧“真实调用待验证”文案；离线页含“骗术雷达 AI 的真实成功调用仍待验证”）；A 体检 AI 状态仍为 2026-12-31 已验证，B 消息 AI 未写为已验证。
- [x] `pnpm audit --audit-level high`（2026-12-31）：退出码 0，输出 `No known vulnerabilities found`。
- [x] v0.2 本地 E2E（无头 Edge/Playwright，1440×980 与 390×844 DPR2）：本地 `/#scam` 空提交校验；7 个虚构示例可填入；冒充公检法示例 100/100 高度可疑（6 项发现、0 链接、3 项先停手 + 3 项核实/应急）；假冒银行链接示例 100/100（5 项发现、1 个 `.invalid` 域名且不可点击）；正常验证码 0 分低风险；信息不足 unknown；本地消息 AI 空 Key 校验；MD/JSON 导出；桌面/移动端无横向溢出、移动报告 `scrollY=0`；无 console/page error。
- [x] v0.2 离线页 `check.html` E2E：CSP `connect-src 'none'`、`Referrer-Policy: no-referrer`、零外部/失败请求、0 个真实输入/Key 控件、仅一个禁用生成按钮、无 AI 生成结果；A/本地示例可分析并导出 MD/JSON；与 `index.html` 双向链接正常。
- [x] A 只读静态演示（`index.html`）回归：桌面 1440×900/移动 390×844 E2E 无横向溢出、无外部请求、无控制台/页面错误；0 个真实输入控件；AI 按钮禁用且无生成结果；分享卡带 DEMO 水印与“仅含演示数据”；导出 PNG 成功；Escape/焦点返回正常。
- [x] 本地 A 体检回归：演示报告 `demo-report-0001` 导出 MD/JSON/PNG；AI 空 Key 校验、模态框焦点/滚动锁定、移动端 `scrollY=0`；真实零 Key 扫描按设计 `partial` 并如实标注不可用源（v0.1 已测）。
- [x] 素材：01–07 已重拍（含 v0.2 入口/状态），08–13 为 v0.2 新增；GIF、社交预览、修复前后图与分享卡更新至 v0.2（GIF 6 场景、15.0s、3,025,589 字节，21 编码帧；社交预览主视觉为骗术雷达 100/100 示例；修复前后图仍仅说明体检评分）；全部使用内置虚构示例并通过抽帧/目检，无真实用户数据或 AI 生成结果。
- [x] **真实 DeepSeek 端到端成功调用（仅体检 AI，2026-12-31）**：维护者在本机页面填入自己的 Key 并点击生成，页面正常显示“AI 生成 · `deepseek-chat`”的总述、风险要点与行动建议；Key 未以明文写入仓库或素材。只验证成功路径，错误分支仍主要由模拟测试覆盖。**骗术雷达消息 AI 的真实成功调用尚未验证。**
- [x] **v0.2 远端部署与线上验收（2027-01-01）**：`bc6e191` 已推送，CI run `#52996600605` 与 Pages run `#52996600625` 成功；线上 `https://songlitu324-star.github.io/exposure-radar/` 与 `/check.html` 在桌面 1440×980、移动 390×844（DPR2）复测通过（详见 2.3 证据）。

### 仍需维护者本机执行

- [ ] 在本机分别冒烟 `pnpm dev` 与 `pnpm start`（历史已测生产模式与 E2E；开发双进程模式尚未复测）。
- [x] 2026-12-31 首次提交与 2026-12-31 文档同步前已人工检查 `git status` 与暂存清单：103 个首次提交文件中没有 `.env`、临时脚本、临时 Key、真实个人报告或未脱敏截图。
- [ ] 如希望骗术雷达消息 AI 对外宣称真实验证：维护者需自行用 Key 在本机手动调用一次，确认结果可用后仅声明成功路径；否则保持“仅模拟测试，真实成功调用待验证”。

### 本地验证命令（最终一轮）

```powershell
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @exposure-radar/web build:demo
node scripts/verify-static-demo.mjs
pnpm demo
```

> 若在 Windows 上 CI 脚本没有 `pnpm` 命令，请使用已安装的 Node 24 + pnpm 11.28.5；本机验证使用了独立 pnpm 入口，不改变仓库配置。

## 4. 真实 DeepSeek 验证记录（体检 AI，2026-12-31 已成功，仅本机）

1. 2026-12-31，维护者在本机页面填入自己的 DeepSeek API Key（仅显示为圆点，不写入仓库、不对外分享），点击“生成 AI 深度解读”。
2. 页面正常显示“AI 生成 · `deepseek-chat`”的总述、风险要点与行动建议；生成内容针对一份“数据质量部分完成、密码状态未检查”的低分报告，明确提示低分可能反映检查覆盖不完整，未据此宣称账号安全。
3. 本次只验证了真实成功路径与页面展示；401/402/429、超时、非法 JSON 等错误分支仍由自动化模拟测试覆盖。真实调用依赖用户自备 Key，成功调用可能产生少量 token 费用。
4. 已同步更新 README 中英文、PRD、PRIVACY、THREAT_MODEL、SECURITY、CHANGELOG、静态演示页文案与静态审计脚本；GIF 中的 AI 场景只展示手动触发、字段白名单与脱敏说明，不展示用户真实生成结果。v0.2 文档进一步明确：**本条验证仅适用于体检 AI；骗术雷达消息 AI 仅通过模拟测试，真实成功调用仍待验证。**
5. 复核要求：真实 Key 不得进入仓库、Issue、PR 或素材；如需再次截取真实结果，必须先确认不包含个人敏感数据并明确标注验证语境，不将单次输出包装成稳定效果承诺。

## 5. 发布日（T-0）操作清单

### T-1（发布前一天）

- [x] 创建公开仓库并首次推送 `main`；CI 与 Pages 工作流真实通过（2026-12-31：CI run `#52792211682`、Pages run `#52792211798`）。
- [ ] 设置 About、topics、social preview、Pages、私密漏洞报告：About/Description、Website、Issues 与 Pages 已完成；Topics、Social preview、Private vulnerability reporting 尚未设置。
- [x] 自动化验收：线上演示页可打开、GIF 本地可播放、桌面与移动端布局正常、PNG 导出成功（2026-12-31）。
- [ ] 在本地/朋友小范围体验并收集 3–5 条真实反馈，修复明显问题。
- [x] 复查没有 `[x]` 与事实不符：远端 CI/Pages 已实际成功并记录 run 链接；真实 DeepSeek 验证只声明成功路径，错误分支仍以模拟测试为主。
- [x] 检查链接：2026-12-31 文档同步后复核 README/文档中的 16 个文件相对链接、13 个素材与 Pages URL（线上 200）；无缺失占位符。

### T-0（发布当天）

- [ ] 发布 GitHub Release（标签 `v0.2.0`；备注说明预发布性质、AI 验证状态、已知限制；不要宣称已发布 npm 包，当前未发布）。
- [ ] 在 V2EX、即刻、少数派/知乎（择一长文）、小红书/ B 站（可选视频，可直接用 GIF 或录屏重剪）发布；建议先中文社区，间隔数小时再海外社区，避免同一模板刷屏。
- [ ] 海外：Show HN（在线至少 1–2 小时回复评论）、Reddit r/privacy 与 r/selfhosted（先读版规，接受自荐限制；不要同时重复贴相同文案）。
- [ ] 提交到适合的开源清单/周刊（HelloGitHub、awesome-privacy、awesome-selfhosted、awesome-security 等）；**逐个项目按其贡献规则提 PR**，不要群发垃圾邮件。
- [ ] 发布后 24 小时内回复每个有内容的 Issue/评论，把真实问题转为 `good first issue` 或修复 PR。
- [ ] 不购买 Star、不用机器人、不刷票、不冒充用户自夸；所有互动以真实问题与反馈为主。

### 可用的发布文案（严格按当前事实）

**V2EX（标题，节点：分享创造）**

> 做了个本地优先的开源「反开盒体检 + 骗术雷达」：查邮箱暴露，也看清可疑短信

正文要点：

- 动机：公开泄露数据与公开资料让定向诈骗/撞库更容易；想做个不用把更多个人数据交给第三方的体检工具。
- 做什么：本地 Web + CLI；零 Key 可用；体检聚合 LeakCheck、XposedOrNot、可选 HIBP、Pwned Passwords（k-匿名）、Gravatar、公开 GitHub 资料，输出风险指数（越高越危险）、Today Top 3 与 7 天加固清单；v0.2 新增骗术雷达，粘贴可疑短信/聊天话术后按 18 条确定性文字规则给风险信号、先停手动作与官方核实路径，链接只做字面分析不访问。
- 隐私：本地引擎生成已打码报告；Web 页面只连本机服务；无账号、无遥测、无持久化；AI 默认关闭，手动点击后只发白名单结构化摘要（含打码邮箱），详细发送表在 README/PRIVACY。
- 现状与限制：v0.2.0 预发布。体检 AI 为可选解释层，已于 2026-12-31 在本机用真实 DeepSeek API 成功调用验证（模型 `deepseek-chat`；仅成功路径已验证，错误分支主要靠模拟测试；需自备 Key、手动触发）；**骗术雷达消息 AI 目前仅通过模拟测试，真实成功调用仍待验证**。静态演示与离线页均不调用模型。骗术雷达不能识别图片/语音/二维码，未命中不等于安全，结果不替代 110/96110 或官方 App 核实。XposedOrNot 在某些网络会 403、Gravatar 可能超时，报告会如实标记“部分完成”；不查手机号/国内社媒、不做批量/他人查询，也不是杀毒软件或实时拦截器。
- 可直接体验：静态演示页（只读虚构数据，无真实扫描）与离线骗术雷达页 `check.html`（规则内置浏览器、零网络请求、无模型调用；上线状态以仓库实际部署为准）＋源码与 README 链接；欢迎拍砖与提 Issue。

**Show HN（标题）**

> Show HN: Exposure Radar – a local-first personal exposure checker

正文要点：作者自述；what it does — local-first exposure self-check plus v0.2 Scam Radar (18 deterministic text rules, link-literal analysis without opening links, local `/#scam` workbench, and a genuinely offline `check.html` page)；static read-only demo link（明确 fictional data, no real scanning in demo）；repo link；data sent to providers table summary；AI opt-in field whitelist and split status: the exposure-check AI's real DeepSeek success call was verified by the maintainer on 2026-12-31 (success path only; error paths mostly mocked), while the Scam Radar message AI has mock tests only and its real success call is still pending verification；known limitations (text-only, false positives/negatives, no image/voice/QR, not an official verification or blocking tool)；ask for feedback。注意：Show HN 允许作者在评论区参与，不要在标题加“vote for us”；确保你能回答技术问题。

**Reddit（r/privacy / r/selfhosted）**

- 标题方向：`Exposure Radar – local-first exposure self-check + offline Scam Radar (open source, no telemetry; demo is a fictional fixture)`
- 先查置顶规则与 self-promotion 要求；披露自己是作者；正文重点讲数据流、无遥测、数据源发送内容与当前限制；不要用夸大恐惧或“100% anonymous”措辞。

### 可选的内容选题（后续）

- 技术文：*“如何在不把邮箱交给大模型的前提下做 AI 解读”*——讲清打码、字段白名单、CSP 与零遥测。
- 复盘文：*“上线一周：我们收到的最有价值的三条批评”*——如实记录反馈与修复；不编造用户数据。
- 真实 DeepSeek 成功调用已于 2026-12-31 完成，可以客观介绍验证记录；但不得将单次输出包装成稳定效果承诺，仍应说明错误分支主要靠模拟测试、用户需自备 Key。

## 6. 发布文案事实校对表（逐项检查）

| 检查项 | 正确写法 | 避免 |
| --- | --- | --- |
| 风险指数 | 越高越危险；92/100 严重（演示） | 把 92 写成“成绩好”“安全度”；把 64→92 写成加固 |
| 演示数据 | 7 来源 / 14 记录 / 10 类 / 2 处；5 正常 + 1 跳过；`ai: null` | “2 条记录 / 1 处痕迹 / 3 正常 1 降级 / ex***@example.com” |
| 修复后 | 18/100 较低（示意），不自动复测降分 | 32/100 较低（与引擎分级不符）；暗示产品自动重扫描 |
| AI 状态 | 已通过模拟测试，并于 2026-12-31 由维护者本机完成真实 DeepSeek 成功调用验证（成功路径；错误分支主要靠模拟测试）；静态页不展示生成结果 | “所有情况下真实可用”“实时 AI 解读效果”“AI 已替你判断风险” |
| 骗术雷达 AI 状态（v0.2） | 仅通过模拟测试；真实成功调用仍待验证；离线页不调用模型、无生成结果 | “骗术雷达 AI 已真实验证”“离线也能调用模型” |
| 骗术雷达结果 | 文字规则启发式；未命中 ≠ 安全；unknown 仅表示信息不足；链接不访问不可点击；不替代官方核实/报警 | “100% 拦截诈骗”“保证识别所有骗局”“它会自动打开/拦截链接” |
| 离线页 | `check.html` 规则引擎内置浏览器、CSP `connect-src 'none'`、运行时零网络请求、无 Key/模型调用；首次加载静态资源来自 GitHub Pages | “完全不需要联网加载页面”“离线也能校验真实身份/链接” |
| 发送给 AI | 打码邮箱 + 白名单结构化摘要 | “什么都不发”“只发本地” |
| 数据源 | 本地优先 ≠ 完全离线；上游收到对应邮箱/哈希/用户名 | “完全离线”“100% 匿名” |
| Pages | 2026-12-31 已上线；只读静态演示页，无真实扫描；线上验收通过 | “在线体检”“网页直接查邮箱” |
| 未完成项 | 仍需手动：`pnpm dev` 双进程与 `pnpm start` 冒烟、社交发帖、GitHub Release、npm 发布/Git tag；仓库设置：Topics、Social preview、Private vulnerability reporting、分支保护；GOOD_FIRST_ISSUES 中的 Issue 尚未创建 | 提前标 `[x]` 或承诺已发布 npm |

## 7. 上线后指标与维护

- 观察 GitHub Stars / Forks / Issues / PR、Release 下载与讨论质量；不引入产品遥测来分析用户。
- 每 1–2 周整理高价值 Issue，更新 `docs/GOOD_FIRST_ISSUES.md`；优先修复误报/漏报、失败未如实标注、隐私或文档不一致。
- 上游 API、限速或条款变化时，同步更新适配器、测试、`PRIVACY.md`、`THREAT_MODEL.md` 与 README 数据源表。
- 若未来发布 npm 包或增加任何云端/遥测/持久化能力，先更新隐私与威胁模型文档并在 Release Notes 显著说明。

本次上线方案最后核对日期：2026-12-31
