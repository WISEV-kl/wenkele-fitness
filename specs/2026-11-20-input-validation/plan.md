# 表单输入验证 — 实施计划（已完成）

- T1 sanitizeForm()：数值卫生 + 字段边界表（age 14-100 / height 120-230 / weight 30-250 / days 2-7）✅
- T2 generate() 入口归一化 + toast 告知（不静默篡改）✅
- T3 出口兜底：profile.bmi/bmr/tdee 与 NutritionGen.targetCal 的 NaN/Infinity 守卫 ✅
- T4 test_input_validation.js（32 断言）：全模块加载/正常不变/5 类畸形不产 NaN/clamp/幂等 ✅
- T5 GEB 同步 ✅

## 关键实证
修复前：空字符串→BMI NaN、字母→4 个 NaN 且 HTML 含 NaN；修复后全部有限值、HTML 干净。
正常输入快照 22.9|1659|2571|2821 逐字不变（回归门禁）。
