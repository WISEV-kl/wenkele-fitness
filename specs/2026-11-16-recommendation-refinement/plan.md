# 推荐体验改进 — 实施计划（批次 A）

> 依赖 `requirements.md`。**待哥审查放行后**按 T1→T4 逐组实现，每组对照 `validation.md` 验收。
> 批次 B（改训练学契约）不在本计划内，需另立规格。

## T1 — 数据层小改：器械字段与教学文案

**产物**：`data.js` 只增字段（C10）、`test_recommendation.js` 骨架

- 给 `exerciseLibrary` 每个动作补 `equipment`（'徒手' / '椅子' / '弹力带' / '哑铃' 等）
- 补 `teach` 字段：`warmup` / `eccentric` / `common_error` 三选填
- **不改**任何既有 `name/target/sets/reps/rest/cue/errors/progress` 的值
- `exerciseSubstitutes` 保持 9 条原样

**Finish condition**：全部动作有 `equipment`；既有字段值逐个比对无变化；
`test_data.js` 的完整性断言仍全绿。

## T2 — 动作卡增强：器械预告 / 教学 / 上次记录 / 换一个

**产物**：新模块 `recommendation-ui.js`（≤400 行）、`test_recommendation.js`

- 新增 `WenKeleRecommendationUI.enhanceExerciseCard(...)`，在 `today-view.js` 动作卡上叠加：
  - 器械标签（`equipment`，纯自重标「徒手」）
  - 可展开的教学提示（热身 / 离心 / 常见代偿，默认收起）
  - 「上次：X 组 × Y 次 × Z kg」（读 `WenKeleTracker.getProgress`，无记录不显示）
  - 「换一个」按钮：同肌群等效动作（优先 `exerciseSubstitutes`，否则同 group 下一个）
- 换动作后记录**按动作位 j 绑定**（C5），不清历史

**Finish condition**：DOM 桩验证四类元素出现；无记录时不显示「上次」；
换动作后 `planId` 不变、记录位不变；`test_today_view.js` 仍全绿。

## T3 — 请假护盾与难度标识

**产物**：`recommendation-ui.js` 追加、`app.js` 少量接线

- 训练卡加「今天先歇」按钮 → 记一次 shield，不写打卡、不计入恒力、不清进度
- 每周最多 1 次；已用则按钮禁用并说明
- 训练日头部标「轻松 / 适中 / 有点狠」：按当日 `focus` 与动作数派生，**纯展示不改算法**（C3）
- 文案不得出现「落后」「断了」「连续中断」

**Finish condition**：护盾每周上限生效；使用后 `getProgress` 完成率不变、恒力不增长；
静态检查无违规词。

## T4 — 周历预估热量与回归

**产物**：`app.js` 周历卡小幅改动、`validation.md` 填证据、GEB 同步、提交

- 每格加 `est kcal`，用 `Calc.tdee` + 现有 `activity` 按天数摊分，标「估算」
- 十三套旧测试全绿；`recommendation-ui.js` ≤400 行
- `CLAUDE.md` / `HANDOFF.md` 同步；独立 commit；**不部署**

## 前置检查（每组开始）
- `git status --short` 干净
- 十三套回归全绿
- 复核 `requirements.md` 的 C1–C10

## Replan 触发
- 若 `data.js` 字段追加导致任何旧断言失败 → 先查是否真的改了既有值（C10）
- 若 `app.js` 接线预计 >40 行 → 下沉到 `recommendation-ui.js`
- 任何缺陷暴露规格缺口 → 先改 `requirements.md` 再修代码
