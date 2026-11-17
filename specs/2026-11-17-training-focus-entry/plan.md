# 训练侧重入口 — 实施计划

> 依赖 `requirements.md`。**待哥审查放行后**按 T1→T4 逐组实现。
> 每次进下一步前：`git status` 干净 + 全量测试绿 + 复核 C1–C10。

## T1 — 数据契约模块

**产物**：新模块 `training-focus.js`（≤400 行）、`test_training_focus.js` 骨架

- `VALUES = ['auto','strength','conditioning','posture']`、`LABELS`、正式文案
- `deriveGoal(bodyGoal, trainingFocus)`：`auto`/null → `WenKeleBodyGoal.deriveGoal(bodyGoal)`，
  否则直传（只返回 5 体系合法值，非法值降级 auto）
- `getAskExtension(bodyGoal)`：返回 `skipFocus` 标志（posture=true）
- `fromResult(result)`：旧方案无字段 → `auto`
- 模块只做映射，**不碰引擎、不碰 DOM**

**Finish condition**：取值域/派生/旧方案兼容全绿；模块 ≤400 行；无热量常量（沿用 data.js）。

## T2 — 表单题与派生改造

**产物**：`app.html` 新增字段、`app.js` 的 `applyDerivedGoal` / `validateStep` / `renderReview`

- 在 `app.html` 的 `#daysPerWeek` 字段**之前**插入 `#trainingFocusField`，4 个 radio
- `state.form.trainingFocus = null` 初值（不预选）
- 改 `applyDerivedGoal()`：`trainingFocus` 为 auto/null 才派生；显式选择则保留
- `validateStep(1)` 加必填；`renderReview` 增「训练侧重」行（显示正式名或「跟随方向」）
- 隐藏旧 `#goalField` 的逻辑保持不变（goal 仍是派生值）

**Finish condition**：4 步结构未变；女生不被问两遍「减脂」；显式选 strength 后切步不被覆盖；
无循证术语/禁用词（静态检查）。

## T3 — 引擎接线与 planId 隔离

**产物**：`app.js` 的 `generate()` 接线、`makePlanId` 补字段

- `generate()`：`bgParams.goal = TrainingFocus.deriveGoal(f.bodyGoal, f.trainingFocus)`；
  `bgParams.skipFocus = TrainingFocus.getAskExtension(...).skipFocus`
- `PlanGen.applyFocus` 增加 `skipFocus` 早退（不传时行为不变，向后兼容）
- `makePlanId` 的 `key` 数组补入 `trainingFocus`
- `result.trainingFocus = f.trainingFocus`
- `db.js` `extractSummary` 补 `trainingFocus` 字段（历史辨识）

**Finish condition**：三体系各自产出不同 weeklyPlan（实测动作不同）；
`makePlanId` 对 4 种侧重产生 4 个不同 ID；不传 `skipFocus` 时 applyFocus 行为逐字不变；
体态优先时 applyFocus 不执行（实测）。

## T4 — 回归、文档与提交

- 全量测试（十五套 + 新测试）；CSS 平衡；资源 HTTP 200
- `validation.md` 填实际证据；`CLAUDE.md` / `HANDOFF.md` / `DECISIONS.md` 同步
  （**显式记录 makePlanId 破坏性变更与旧快照失效理由**）
- 独立 commit；**不部署**

## Replan 触发
- 若新增题导致 Step 1 溢出 → 先改规格再调布局（不压缩其他字段）
- 若 goal 派生导致旧测试失败 → 先查 C2/C3，不放宽测试
- 若体态互斥规则与既有 applyFocus 契约冲突 → 先修规格再改代码
