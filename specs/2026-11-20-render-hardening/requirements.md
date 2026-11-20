# 历史方案渲染加固 — 功能契约

> 状态：**已批准（2026-11-20 用户「继续优化」），正在实现**。

## 1. Why — 已实证漏洞

端到端单字段篡改测试（真实方案为基底，只改一个字段）：

| 篡改 | 结果 |
|---|---|
| `system.split = '<img src=x onerror=alert(1)>'` | **原文进 innerHTML** |
| `profile.bmiCat.label = '<script>alert(1)</script>'` | **原文进 innerHTML** |
| `weeklyPlan = 'bad'` | **CRASH** `.map is not a function` |
| `nutrition = {}` | **CRASH** `reading 'label'` |

AI 输出段已做 escapeHTML，但**方案字段本身没有**。
方案从 localStorage/Supabase 读回时属于外部数据——污染即可执行 XSS 或白屏。
面试官点「我的方案」历史记录就能触发。

## 2. What

### 2.1 渲染转义（纵深防御，只守外部可控字段）

- 模块级 `esc()`（`escapeHTML` 别名，复用 WenKeleAICoach 已有实现）
- 对 `system.split`、`system.frequency`、`system.volume`、`bmiCat.label`、
  `goal.label`、`special` 文案等**读回可污染字段**转义
- 数字字段（bmi/bmr/tdee/targetCal）已在上批做有限数守卫，不改

### 2.2 结构守卫（防白屏）

- `renderResult()` 入口：`weeklyPlan` 非数组 → 归一为 `[]`
- `nutrition` 缺关键字段 → 用安全默认值补齐，不崩
- `system`/`profile` 非对象 → 回退到安全骨架

### 2.3 原则

只加固"读回路径的外部数据"，不改 data.js 固定知识库内容、不改训练引擎。
转义是渲染职责（与 AI 卡同一范式），不污染存储原文。

## 3. Constraints
- C1 不碰规则引擎；C2 转义只在渲染层，不改存储数据
- C3 正常方案渲染结果逐字不变（回归门禁）
- C4 全量测试全绿；C5 不部署

## 4. Tasks
T1 模块级 esc() + 关键字段转义 → T2 renderResult 结构守卫 → T3 测试（篡改注入不执行/损坏数据不崩/正常不变）→ T4 GEB。

## 5. 决策
为什么不全量转义所有模板插值：字段多、风险大、收益低（多数来自固定 data.js）。
只守"从存储读回"的字段，是 precision 取舍——与数字 groundedness 句式锚定同理。
