# AI 输出 XSS 加固 — 验收

> 状态：**已实现（2026-11-18），对抗性验收通过**。未部署。

## 1. 自动化证据

| 编号 | 项 | 结果 |
|---|---|---|
| A1 | `node -c ai-coach.js app.js` | ✅ 全 0 |
| A2 | `node test_ai_coach.js` | ✅ **89 passed, 0 failed** |
| A3 | 十八套全绿 | ✅ |
| A4 | XSS 载荷拦截 | ✅ 6/6：img/script/javascript/iframe/svg/div |
| A5 | 误伤护栏 | ✅ 3/3：3<5 / a<b / 百分比 |
| A6 | escapeHTML | ✅ 标签与引号均转义 |
| A7 | 降级链 | ✅ 恶意 context 仍有输出且无脚本标签 |
| A8 | 模块行数 | ✅ 339 行 ≤400 |

## 2. 加固前后

| 载荷 | 前 | 后 |
|---|---|---|
| `<img src=x onerror=alert(1)>` | ✗ 过校验进 innerHTML | ✅ 拦截 |
| `<script>alert(1)</script>` | ✗ | ✅ |
| `javascript:alert(1)` | ✗ | ✅ |
| `<iframe src=evil>` | ✗ | ✅ |
| `3<5`（正常数学比较） | 通过 | ✅ 仍通过 |

## 3. 关键设计：纵深防御
- 第一道：校验层拒绝危险载荷（意愿）
- 第二道：渲染层 `escapeHTML`（保险）
- **即使第一道漏了，第二道仍保证不执行**。面试讲"为什么不只靠 prompt/过滤"的标准答案。

## 4. DoD
- [x] A1–A8 通过
- [x] XSS 对抗用例固化（防回归）
- [x] 独立 commit；未部署
