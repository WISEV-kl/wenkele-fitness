# PM 验收迭代 — 实施计划（已完成）

- T1 循环引用：variants 改存纯数据 {name}，JSON.stringify 不再崩 ✅
- T2 重新生成：复用已有 rotation 范式加 baseRotation，planId 纳入 regenSeq，
  toast 诚实告知"新方案打卡从头算"；首次生成逐字不变 ✅
- T3 边界统一：FIELD_LIMITS 单一真源，validateStep/sanitizeForm 共用；
  HTML input min/max 同步；场景文案「混合」→「居家 + 健身房」✅
- T4 test_pm_qa.js(12断言) + 25 套全绿 ✅

## Replan
中间发现：regenerate 若 planId 不变会打卡串台（违反 C5 铁律），故把 regenSeq
纳入 planId hash；同时意识到新 planId 会让旧打卡不显示 → toast 诚实告知用户，
不静默改变语义。这是 PM 权衡：方案 A（新方案新ID）优于方案 B（同ID换动作串台）。
