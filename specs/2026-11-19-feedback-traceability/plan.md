# 反馈可追溯 — 实施计划（已完成）

- T1 ai-feedback.js：解读指纹 hash + 带指纹/来源/变体的反馈记录 ✅
- T2 同一解读 60 秒去抖（防刷屏污染 eval 池）✅
- T3 exportCandidates 带元数据，可聚类分析"哪类解读被标不准" ✅
- T4 app.js 渲染时存 _lastResult，反馈绑定被评解读 ✅
- T5 测试：指纹确定性/去抖/隐私（不存原文）/旧格式兼容 ✅

## Replan（SRP 拆分 + 一次误删修复）
ai-coach 因 feedback 达 410 行超上限 → 拆出 ai-feedback.js(66行，纯可追溯职责)。
**实现期事故**：Python 切片替换误删了相邻的 getFunnel 方法，测试立即报错捕获，
补回后 146 断言全绿。教训：字符串切片替换有Slice风险，优先用精确 Edit；
测试是破坏性操作的最后防线。
