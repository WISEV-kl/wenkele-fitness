# AI 功能开关与灰度 — 验收（已通过）

| 项 | 结果 |
|---|---|
| `node test_ai_coach.js` | ✅ 107 passed, 0 failed |
| 18 套全绿 | ✅ |
| L1 全局关闭 | ✅ ENABLED=false → isEnabledFor 全 false |
| L2 灰度 0% / 100% | ✅ 全关 / 全开 |
| L2 灰度 50% | ✅ 200 个 planId 命中数在 60-140 区间 |
| 稳定性 | ✅ 同 planId 结果一致；空 ID 不崩 |
| L3 应急 | ✅ PREFER_LOCAL=true 强制本地；false 可用 cloud |
| UI 尊重开关 | ✅ app.js / today-view.js 均调用 isEnabledFor |
| 模块行数 | ✅ ai-runtime 35 行 / ai-coach 375 行 ≤400 |

未部署。
