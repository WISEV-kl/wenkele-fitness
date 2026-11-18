# AI 功能开关与灰度 — 功能契约

> 状态：**已批准（2026-11-18 用户「继续优化找漏洞」），正在实现**。

## 1. Why

AI PM 面试必问（也是 responsible AI 上线门槛）：
"**AI 功能出问题时，怎么快速关闭 / 怎么灰度？**"
当前无任何开关——`VERSION:1` 只是数据版本，不是功能开关。
`INTERVIEW.md` §9 也没有这一问。

## 2. What

三层控制，全部本地可演示、无后端依赖：

| 层 | 机制 | 用途 |
|---|---|---|
| L1 全局 kill switch | `WenKeleAICoach.ENABLED=false` → 所有 AI 解读不渲染 | 线上事故一键关闭 |
| L2 灰度开关 | `isEnabledFor(planId)`：hash(planId) % 100 < rollout% | 按比例放量（默认 100%） |
| L3 应急开关 | `PREFER_LOCAL=true` → 强制只走规则；默认 false（cloud 可用时优先用） | 模型异常时一键保留功能 |

- 配置集中在 `RUNTIME` 对象，便于一处修改
- `isEnabledFor()` 空 planId 时返回全局开关状态（不崩）
- UI 层：禁用时不渲染 AI 卡与引导条（不显示空白/报错）

## 3. Constraints
- C1 kill switch 必须**默认安全**（出事时改一个布尔值即可）
- C2 不改校验/转义/规则引擎
- C3 hash 用现有确定性算法思路（不新增依赖）
- C4 全量测试全绿；C5 不部署

## 4. Tasks
T1 RUNTIME + isEnabledFor → T2 UI 尊重开关 → T3 测试 → T4 INTERVIEW §9 补这一问。

## 5. 决策
灰度用 planId hash 而非用户账号——本项目无登录（哥裁决不做），
planId 是稳定标识；这体现"在约束内做正确设计"，不是缺账号就放弃灰度。
