# 安全政策（Security Policy）

## English summary

Supported version: **v0.2.0** (pre-release; no backport policy yet; v0.1.0 is historical baseline). The repository is public. Private vulnerability reporting is not enabled yet; until the maintainer enables it in repository settings, do **not** post vulnerability details in a public issue — contact the maintainer via GitHub first to arrange a private channel. The intended private form is GitHub's “Report a vulnerability” on <https://github.com/songlitu324-star/exposure-radar/security/advisories/new>. Never include real API keys or other people's personal data. This policy covers this repository's code and documentation; it does not cover third-party providers (LeakCheck, XposedOrNot, HIBP, Pwned Passwords, Gravatar, GitHub, DeepSeek, GitHub Pages) or a compromised local machine. v0.2 adds Scam Radar: local message-rule analysis, an offline browser-only page, and an optional message-AI proxy with a whitelist. The exposure-check AI's real DeepSeek success call was verified on 2026-12-31; the Scam Radar message AI has only mock tests so far and its real success call is still pending verification. We aim to acknowledge reports within 5 business days, but this is a best-effort open-source project without a legal SLA. The full scope and checklist are in Chinese below.

## 支持的版本

| 版本 | 是否接收安全修复 |
| --- | --- |
| 0.2.x（预发布，含 v0.1.0 历史基线） | 是 |

## 如何私下报告

仓库已公开。私密漏洞报告入口尚未在仓库设置中启用；启用前请先通过维护者主页 <https://github.com/songlitu324-star> 所列的公开联系方式私信，并先只发送最小信息，不要在公开 Issue、Discussion 或群聊中张贴细节。启用后的目标入口为 GitHub 的私密漏洞报告：

<https://github.com/songlitu324-star/exposure-radar/security/advisories/new>

如果入口仍不可用，请同样通过维护者主页所列的公开联系方式私信，不要公开漏洞细节。

**请不要发送**：真实的 DeepSeek / HIBP API Key、他人的邮箱/个人信息、未经脱敏的扫描报告、可直接利用的完整攻击载荷到公开渠道。报告内容建议包含：

- 受影响的版本、操作系统与运行方式（本地 Web / CLI / 静态演示页 / 骗术雷达离线页）；
- 问题类别与影响（例如本地 API Origin 校验绕过、XSS、路径穿越、Key 泄露、静态演示页外联等）；
- 最小复现步骤（使用虚构测试数据）；
- 你认为可行的修复方向；
- 是否已公开或告知其他人。

## 响应预期

- 这是个人维护的开源项目，**没有商业 SLA**；我们会尽力在 5 个工作日内确认收到，并在评估后同步修复计划。
- 如确认问题，会在修复发布后于 GitHub Security Advisory 致谢（除非你希望匿名）。
- 在修复发布前，请避免公开披露细节。

## 范围

**在范围内**

- `packages/core`、`apps/cli`、`apps/web` 及静态演示页/离线页的代码与配置：Key 处理、报告脱敏、AI 字段白名单、消息规则与链接字面解析、CSP/Origin/路径校验、输入校验与输出转义、依赖与构建脚本。
- 文档/素材中可能导致用户隐私泄露、误导风险或违反已披露的 AI 验证状态等事实陈述的问题；当前状态必须区分：体检 AI 已于 2026-12-31 完成真实成功调用验证；骗术雷达消息 AI 仅通过模拟测试，真实成功调用仍待验证。
- 可能导致本地服务越权访问或拒绝服务的实现缺陷（前提是攻击向量不是“本机已被完全控制”）。

**不在范围内**

- 第三方服务自身的漏洞或数据泄露（LeakCheck、XposedOrNot、Have I Been Pwned、Pwned Passwords、Gravatar、GitHub、DeepSeek、GitHub Pages）。
- 需要本机恶意软件、浏览器扩展、调试器、物理访问或已被入侵的终端才能利用的问题。
- 仅因用户把本地端口暴露到公网/局域网、使用他人账号或提交真实 Key 到仓库导致的问题。
- 垃圾信息、纯理论风险且无法给出影响说明、对启发式评分的不同意见、AI 输出质量本身（但欢迎按普通 Issue 反馈）。
- 社会工程学攻击、钓鱼邮件或对维护者个人的骚扰。

## 安全使用提醒

- 只查本人或已明确授权的信息；不要将 `127.0.0.1:4318` 通过反向代理、端口转发或隧道暴露。
- 不要把 Key 写进命令历史、README、Issue 或截图；优先使用环境变量或页面内一次性输入。
- 暴露面体检的 DeepSeek 真实成功调用已于 2026-12-31 由维护者在本机验证（模型 `deepseek-chat`）；这只覆盖成功路径，错误处理仍主要通过模拟测试验证，且真实调用依赖用户自备 Key，请勿对外宣称“所有情况下真实可用”。
- 骗术雷达消息 AI 目前仅通过模拟测试，真实成功调用仍待验证。不要把真实消息原文、证据片段、完整域名/URL、验证码、密码、个人信息或 Key 发到公开渠道；离线页 `check.html` 不调用模型且无网络请求，但规则分析不能保证识别所有诈骗。
- 请使用虚构数据报告问题；不要将包含真实消息原文、转账记录、验证码或账户信息的报告上传到 Issue/PR。
- 更多边界见 [`docs/PRIVACY.md`](./docs/PRIVACY.md) 与 [`docs/THREAT_MODEL.md`](./docs/THREAT_MODEL.md)。

最后更新：2026-12-31
