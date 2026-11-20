# 表单输入验证 — 功能契约

> 状态：**已批准（2026-11-20 用户「继续优化检查」），正在实现**。

## 1. Why — 已实证漏洞

端到端探针（完整脚本加载 + 真实 generate）发现：

| 输入 | BMI | BMR | TDEE | HTML |
|---|---|---|---|---|
| 空字符串 | NaN | 5 | 8 | **含 NaN** |
| 字母 abc/xyz | NaN | NaN | NaN | **含 NaN** |
| 负数 | -22.9 | -1764 | -2734 | 荒谬但非 NaN |

根因：`generate()` 直接对表单值做算术，没有数值卫生（sanitization）。
后果：① 用户看到 NaN ② NaN 污染 AI context（数字 groundedness 失效）
③ 极端值产出荒谬方案。面试官在表单随便输字母就穿帮。

## 2. What

### 2.1 数值卫生函数 `sanitizeNumber(value, {min, max, fallback})`

- 非数字字符串 / 空 → fallback
- 超界 → clamp 到 [min, max]
- 保留合法数字

### 2.2 各字段合理边界

| 字段 | 范围 | fallback |
|---|---|---|
| age | 14–100 | 28 |
| heightCm | 120–230 | 170 |
| weightKg | 30–250 | 65 |
| daysPerWeek | 2–7 | 3 |
| activity | 允许枚举内的值 | 1.55 |

### 2.3 双保险

- **入口**：`generate()` 归一化 form（把清洗后的值写回 state.form）
- **出口**：`buildResultHTML()` 兜底——任何 NaN/Infinity 不进 HTML
  （纵深防御，与 XSS 转义同理）

### 2.4 用户可见反馈

清洗发生时用 toast 告知"部分输入超出范围，已按合理值计算"——
不静默篡改（诚实原则）。

## 3. Constraints
- C1 不碰训练引擎 getSystem/getDayExercises/NutritionGen 的算法逻辑
  （只清洗输入值，不改公式）；C2 清洗幂等（合法值不变）
- C3 不新增依赖；C4 正常输入结果逐字不变（回归门禁）
- C5 全量测试全绿；C6 不部署

## 4. Tasks
T1 sanitizeNumber + 字段边界表 → T2 generate 入口归一化 → T3 出口兜底 → T4 测试（正常不变/畸形不崩/无 NaN）→ T5 GEB。

## 5. 决策
**为什么清洗而非报错**：健身问卷是低严肃场景，报错打断体验；
清洗 + 明确告知，既保证结果合理又不打断流程。
（与 AI 校验层"宁可降级也不冒险"一致——都是不让坏数据进入下游。）
