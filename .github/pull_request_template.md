## 改了什么

<!-- 简述改动与动机。 -->

## 为什么

<!-- 关联 Issue（如有）：Fixes #... -->

## 验证

- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] `pnpm --filter @exposure-radar/web build:demo && node scripts/verify-static-demo.mjs`（如涉及 Web/Demo）

<!-- 贴出关键输出或说明为何某项不适用；截图必须只用内置虚构数据。 -->

## 隐私、数据源与 AI 影响

- [ ] 未新增/扩大发送给第三方的字段；如发生变化，已同步更新 PRIVACY.md、THREAT_MODEL.md 与中英文 README。
- [ ] 未在代码、测试、日志、截图或本 PR 中写入真实 Key、真实个人数据。
- [ ] 若涉及 AI 面板或演示素材：仍为手动触发、不展示未经验证的“真实调用结果”，并保持“已通过模拟测试，真实调用待验证”。
- [ ] 若涉及演示数据或 `performDemoScan()`：已重新生成 fixture、重建 `dist-demo`、更新截图/GIF/分享卡，并重新运行静态演示审计。
- [ ] 若涉及评分或分享卡：仍保持“风险指数越高越危险”“修复后为示意，不自动复测降分”的语义。

## 其他说明

<!-- 兼容性、依赖变化、已知限制、需要维护者手动执行的事项（如启用 Pages）。 -->
