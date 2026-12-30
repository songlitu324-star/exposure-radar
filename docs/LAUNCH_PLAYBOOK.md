# 上线准备与发布全案（Launch Playbook）

> 适用仓库：`exposure-radar` · 账号：`songlitu324-star`（涂松利）  
> 仓库地址：<https://github.com/songlitu324-star/exposure-radar>  
> 静态演示（启用 Pages 后）：<https://songlitu324-star.github.io/exposure-radar/>  
> 状态时间：2026-12-31（更新依赖审计与真实 DeepSeek 成功调用验证）。**凡涉及 GitHub 远端、Pages、社交发布的项目，只有实际完成后才能勾选 `[x]`。**

## 0. 一句话与基准事实

- 中文定位：**暴露面雷达** — 反开盒体检。先看清公开泄露与公开资料暴露了什么，再按优先级加固。
- 英文定位：**Exposure Radar** — a local-first personal exposure checker.
- 主标语：**先看清暴露，再决定加固。**
- 内置演示报告（`performDemoScan()`）：**风险指数 92/100 · 严重（越高越危险）**；7 个泄露来源 / 14 条泄露记录 / 10 类暴露信息 / 2 处公开资料痕迹；打码邮箱 `xi***@example.com`；数据源 5 个正常 + 1 个跳过；`ai: null`。
- 修复前后示意：Before 92/100 严重 → After **18/100 较低（示意）**。After 是完成清单后的示意，**不代表产品会自动复测并降分**；不使用与分级不符的“32/100 较低”（在当前引擎中 32 属于“20–44 中等”）。
- AI 对外统一表述：**已通过模拟测试，并于 2026-12-31 由维护者在本机使用真实 DeepSeek API Key 完成端到端成功调用验证（模型 `deepseek-chat`）**。错误分支仍以模拟测试为主；静态素材只展示 AI 面板、手动触发与脱敏说明，不展示用户真实生成结果。
- 隐私精确表述：**本地引擎只生成已打码的报告；用户点击 AI 解读后，本地服务再按字段白名单裁剪出结构化摘要发送给模型。** 本地优先不等于完全离线；AI 摘要包含打码邮箱与汇总/发现/行动字段，不含原始邮箱、用户名、密码、证据原文、泄露来源名称或 Key。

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
| 演示 GIF | `docs/assets/demo.gif` | 1280×720、15.0s、25 帧、10fps、255 色、约 3.67MB（3,852,922 字节）；只含静态 AI 禁用面板，不含生成结果 | [x] |
| 社交预览图 | `docs/assets/social-preview.png` | 1280×640，含演示报告封面与“演示数据 · 92/100 高风险示例” | [x] |
| 修复前后示意 | `docs/assets/before-after-1280x640.png` | 1280×640；92 严重 → 18 较低（示意）+ 明确免责声明 | [x] |
| 演示分享卡 3:4 | `docs/assets/share-card-demo-1080x1440.png` | 1080×1440；DEMO 水印、仅含演示数据、92 分风险构成 | [x] |
| 演示分享卡 9:16 | `docs/assets/share-card-demo-1080x1920.png` | 1080×1920；同上，竖屏备用 | [x] |

截图与分享卡均来自**静态演示页 / 内置虚构 fixture**，不含真实用户数据；分享卡只包含打码邮箱、风险等级、汇总数字与三件行动标题。GIF 为 1280×720，README 中用 Markdown 显示宽度 860。

## 2. 仓库与 GitHub 设置（待维护者执行）

### 2.1 本地提交并推送

当前本地目录不是 Git 仓库；如本机尚未配置 Git 身份，请先设置你自己的 `user.name` 与 GitHub 邮箱/隐私邮箱，然后：

```powershell
cd F:\个人ai安全防护助手
git init -b main
git add .
git status                      # 确认没有 .env、真实 Key、node_modules、dist、临时文件
git commit -m "feat: initial Exposure Radar v0.1.0"
git remote add origin https://github.com/songlitu324-star/exposure-radar.git
git push -u origin main
```

提交前检查：`.env` 未入库；`apps/web/dist`、`apps/web/dist-demo` 与本地 `.memsearch/` 不入库（构建产物由 CI 生成）；`docs/assets/` 入库；`pnpm-lock.yaml` 入库。`git status` 中不应出现 `C:\Users\tuson\AppData\Local\Temp\...` 下的任何临时脚本。

> 远端仓库需先在 GitHub 创建为公开仓库 `songlitu324-star/exposure-radar`（空仓库，不初始化 README）。不要使用强制推送覆盖他人分支。

### 2.2 仓库页面设置

- [ ] **About → Description** 建议填写：`反开盒体检：本地优先的个人暴露面自查工具，看清公开泄露与公开资料暴露，今天先修什么。`（可附英文关键词）
- [ ] **Website**：`https://songlitu324-star.github.io/exposure-radar/`
- [ ] **Topics**：`privacy`、`security`、`osint`、`self-hosted`、`personal-security`、`local-first`、`typescript`、`react`、`vite`、`ai`、`deepseek`（GitHub topics 通常为小写连字符）
- [ ] **Social preview**：上传 `docs/assets/social-preview.png`（1280×640）
- [ ] **Issues** 开启；**Discussions** 可选
- [ ] **Security → Private vulnerability reporting** 开启（`SECURITY.md` 中的私密报告入口可用）
- [ ] **Actions → General**：允许 GitHub Actions；Pages 部署所需权限已在工作流中声明（`pages: write`、`id-token: write`）
- [ ] **Settings → Pages**：Source 选 **GitHub Actions**；首次等待 `Deploy static demo to GitHub Pages` 工作流成功，再打开上面的 Pages 地址
- [ ] **Branches / Rulesets**（可选但推荐）：保护 `main`，要求 `CI / Typecheck, test, build and static-demo audit` 通过、禁止强制推送
- [ ] 首次推送后查看 **Actions**：`CI` 与 `Deploy static demo to GitHub Pages` 均实际跑通（本地只验证了本地命令与脚本，远端 Actions 尚未运行）

### 2.3 Pages 验收（远程）

- [ ] 页面标题与品牌正确；登录非 GitHub 账号或无痕窗口可见
- [ ] 首屏显示“静态演示 · 只读”与“内置演示报告”；不存在真实输入框、Key 输入框或“开始体检”按钮
- [ ] DevTools Network 中只有本站静态资源；`fetch`/XHR/WebSocket 无请求
- [ ] 打开演示报告；AI 面板按钮禁用，显示“已通过模拟测试，并于 2026-12-31 完成真实 DeepSeek 调用验证”，无生成结果
- [ ] 分享卡有 DEMO 水印与“仅含演示数据”；导出 PNG 成功
- [ ] Console 无 CSP 报错（重点检查 `connect-src 'none'` 与资源路径）

## 3. 本地发布前验证（已执行与待执行）

### 已执行（2026-12-30 本地验收；2026-12-31 更新）

- [x] `pnpm typecheck` 通过。
- [x] `pnpm test`：8 个测试文件、65 个测试通过。
- [x] `pnpm build` 与 `pnpm --filter @exposure-radar/web build:demo` 通过。
- [x] `node scripts/verify-static-demo.mjs` 通过（60 项检查，0 失败）：fixture 事实（92/严重、7/14/10/2、5 正常+1 跳过、ai null）、CSP `connect-src 'none'`、`/exposure-radar/` 基路径、产物不含 `/api/` 与 Key 输入相关标识、无原始演示标识符与真实 Key 样式字符串，包含 2026-12-31 真实验证状态且不含旧“真实调用待验证”文案。
- [x] `pnpm audit --audit-level high`（2026-12-31）：退出码 0，输出 `No known vulnerabilities found`。
- [x] 静态演示桌面（1440×900）与移动（390×844）E2E：无横向溢出、无外部请求、无控制台/页面错误；无真实输入控件；AI 按钮禁用且无生成结果；分享卡带 DEMO 水印与“仅含演示数据”；导出 PNG 成功；Escape 与焦点返回正常。
- [x] 本地 Web 演示报告 E2E：`demo-report-0001` 导出 Markdown/JSON/PNG；AI 空 Key 校验、模态框焦点/滚动锁定、移动端 `scrollY=0`，无控制台错误。
- [x] 演示 fixture 由 `performDemoScan()` 在构建期生成，时间固定为 2026-12-30T02:30:00.000Z。
- [x] 截图、GIF、分享卡、社交预览图全部基于内置虚构数据；演示分享卡已统一加 DEMO 水印与“仅含演示数据”。
- [x] **真实 DeepSeek 端到端成功调用（2026-12-31）**：维护者在本机页面填入自己的 Key 并点击生成，页面正常显示“AI 生成 · `deepseek-chat`”的总述、风险要点与行动建议；Key 未以明文写入仓库或素材。本次只验证成功路径，错误分支仍主要由模拟测试覆盖。

### 仍需维护者本机执行

- [ ] 在本机分别冒烟 `pnpm dev` 与 `pnpm start`（历史已测生产模式与 E2E；开发双进程模式若改动端口/代理需复测）。
- [ ] 提交前运行 `git status` 并人工检查没有临时脚本、临时 Key、真实个人报告或未脱敏截图进入暂存区。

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

## 4. 真实 DeepSeek 验证记录（2026-12-31 已成功，仅本机）

1. 2026-12-31，维护者在本机页面填入自己的 DeepSeek API Key（仅显示为圆点，不写入仓库、不对外分享），点击“生成 AI 深度解读”。
2. 页面正常显示“AI 生成 · `deepseek-chat`”的总述、风险要点与行动建议；生成内容针对一份“数据质量部分完成、密码状态未检查”的低分报告，明确提示低分可能反映检查覆盖不完整，未据此宣称账号安全。
3. 本次只验证了真实成功路径与页面展示；401/402/429、超时、非法 JSON 等错误分支仍由自动化模拟测试覆盖。真实调用依赖用户自备 Key，成功调用可能产生少量 token 费用。
4. 已同步更新 README 中英文、PRD、PRIVACY、THREAT_MODEL、SECURITY、CHANGELOG、静态演示页文案与静态审计脚本；GIF 中的 AI 场景只展示手动触发、字段白名单与脱敏说明，不展示用户真实生成结果。
5. 复核要求：真实 Key 不得进入仓库、Issue、PR 或素材；如需再次截取真实结果，必须先确认不包含个人敏感数据并明确标注验证语境，不将单次输出包装成稳定效果承诺。

## 5. 发布日（T-0）操作清单

### T-1（发布前一天）

- [ ] 创建公开仓库并首次推送 `main`；CI 与 Pages 工作流真实通过。
- [ ] 设置 About、topics、social preview、Pages、私密漏洞报告。
- [ ] 在本地/朋友小范围体验：确认演示页能打开、GIF 能播放、移动端布局正常，收集 3–5 条真实反馈并修复明显问题。
- [ ] 复查没有 `[x]` 与事实不符：尤其是远端 CI/Pages、社交发帖；真实 DeepSeek 验证已有记录，但不得夸大为全部错误路径已验证。
- [ ] 检查链接：README 内相对链接、Pages URL、GitHub 作者主页、头像/海报都能打开。

### T-0（发布当天）

- [ ] 发布 GitHub Release（标签 `v0.1.0`；备注说明预发布性质、AI 验证状态、已知限制；不要宣称已发布 npm 包，当前未发布）。
- [ ] 在 V2EX、即刻、少数派/知乎（择一长文）、小红书/ B 站（可选视频，可直接用 GIF 或录屏重剪）发布；建议先中文社区，间隔数小时再海外社区，避免同一模板刷屏。
- [ ] 海外：Show HN（在线至少 1–2 小时回复评论）、Reddit r/privacy 与 r/selfhosted（先读版规，接受自荐限制；不要同时重复贴相同文案）。
- [ ] 提交到适合的开源清单/周刊（HelloGitHub、awesome-privacy、awesome-selfhosted、awesome-security 等）；**逐个项目按其贡献规则提 PR**，不要群发垃圾邮件。
- [ ] 发布后 24 小时内回复每个有内容的 Issue/评论，把真实问题转为 `good first issue` 或修复 PR。
- [ ] 不购买 Star、不用机器人、不刷票、不冒充用户自夸；所有互动以真实问题与反馈为主。

### 可用的发布文案（严格按当前事实）

**V2EX（标题，节点：分享创造）**

> 做了个本地优先的开源「反开盒体检」：输入邮箱，看清公开泄露与先修什么

正文要点：

- 动机：公开泄露数据与公开资料让定向诈骗/撞库更容易；想做个不用把更多个人数据交给第三方的体检工具。
- 做什么：本地 Web + CLI；零 Key 可用；聚合 LeakCheck、XposedOrNot、可选 HIBP、Pwned Passwords（k-匿名）、Gravatar、公开 GitHub 资料；输出风险指数（越高越危险）、Today Top 3 与 7 天加固清单。
- 隐私：本地引擎生成已打码报告；Web 页面只连本机服务；无账号、无遥测、无持久化；AI 默认关闭，手动点击后只发白名单结构化摘要（含打码邮箱），详细发送表在 README/PRIVACY。
- 现状与限制：v0.1.0 预发布；AI 解读为可选解释层，已于 2026-12-31 在本机用真实 DeepSeek API 成功调用验证（模型 `deepseek-chat`；成功路径已验证，错误分支主要靠模拟测试；需自备 Key、手动触发；静态演示不调用模型）；XposedOrNot 在某些网络会 403、Gravatar 可能超时，报告会如实标记“部分完成”；不查手机号/国内社媒、不做批量/他人查询，也不是杀毒软件。
- 可直接体验：静态演示页（只读虚构数据，无真实扫描）＋源码与 README 链接；欢迎拍砖与提 Issue。

**Show HN（标题）**

> Show HN: Exposure Radar – a local-first personal exposure checker

正文要点：作者自述；what it does；static read-only demo link（明确 fictional data, no real scanning in demo）；repo link；data sent to providers table summary；AI opt-in field whitelist and current status: mock tests passed and a real DeepSeek success call was verified by the maintainer on 2026-12-31 (success path only; error paths mostly mocked)；known limitations；ask for feedback。注意：Show HN 允许作者在评论区参与，不要在标题加“vote for us”；确保你能回答技术问题。

**Reddit（r/privacy / r/selfhosted）**

- 标题方向：`Exposure Radar – local-first personal exposure self-check (open source, no telemetry; demo is a fictional fixture)`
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
| 发送给 AI | 打码邮箱 + 白名单结构化摘要 | “什么都不发”“只发本地” |
| 数据源 | 本地优先 ≠ 完全离线；上游收到对应邮箱/哈希/用户名 | “完全离线”“100% 匿名” |
| Pages | 只读静态演示页；启用后体验；无真实扫描 | “在线体检”“网页直接查邮箱” |
| 未完成项 | 远端 CI/Pages、`pnpm dev` 双进程冒烟、社交发帖/Release | 提前标 `[x]` 或承诺已发布 npm |

## 7. 上线后指标与维护

- 观察 GitHub Stars / Forks / Issues / PR、Release 下载与讨论质量；不引入产品遥测来分析用户。
- 每 1–2 周整理高价值 Issue，更新 `docs/GOOD_FIRST_ISSUES.md`；优先修复误报/漏报、失败未如实标注、隐私或文档不一致。
- 上游 API、限速或条款变化时，同步更新适配器、测试、`PRIVACY.md`、`THREAT_MODEL.md` 与 README 数据源表。
- 若未来发布 npm 包或增加任何云端/遥测/持久化能力，先更新隐私与威胁模型文档并在 Release Notes 显著说明。

本次上线方案最后核对日期：2026-12-31
