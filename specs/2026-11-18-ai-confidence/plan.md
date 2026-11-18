# AI 置信度与依据溯源 — 实施计划（已完成）

- T1 `explain()` 返回 confidence + confidenceNote + basis ✅
- T2 UI：可展开「依据了什么」+ 确定性/生成式标识 ✅
- T3 测试 +8 断言（97 passed）✅
- T4 INTERVIEW.md §5/§9 补「不确定性如何表达」必问项 ✅

## 关键判断
不显示百分比置信度——模型自报置信常未校准（overconfident），
用 high/medium 枚举 + 可核对依据更诚实。这是可讲的 AI PM 产品判断。
