# AI 功能开关与灰度 — 实施计划（已完成）

- T1 三层开关：L1 ENABLED / L2 ROLLOUT_PERCENT / L3 PREFER_LOCAL ✅
- T2 UI 尊重开关：AI 卡与今日引导条都走 isEnabledFor ✅
- T3 测试 +10 断言（107 passed）；50% 灰度实测命中合理 ✅
- T4 INTERVIEW.md §5/§9 补「AI 出事怎么关/怎么灰度」必问项 ✅

## Replan（SRP 拆分）
实现完 ai-coach.js 达 383 行，逼近 400 上限 → 把控制面拆成独立 `ai-runtime.js`(35 行)，
ai-coach.js 回落到 375 行且通过 getter 兼容旧调用。职责分离：数据面 vs 控制面。
