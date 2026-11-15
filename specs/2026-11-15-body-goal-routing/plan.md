# 体型方向路由 — 实施计划

> ⏸ **执行暂停（2026-11-16 00:25，用户「暂停 整理好现在的任务 下次再继续」）**
> **T1 / T2 / T3 已完成；T4 代码已落地但只做了回归验证，未做该组的专项验收；T5 / T6 未开始。**
> 下次从下方「续做入口」开始，不要重做 T1–T3。
>
> 依赖 `requirements.md`。口令已收到（2026-11-16「开始执行」），按 T1→T6 逐组实现，
> 每组对照 `validation.md` 验收再进下一组。顺序不可颠倒：T1 的数据契约是共同前置。

## 续做入口（下次第一条命令）

```bash
cd C:/Users/86195/WorkBuddy/2026-08-19-16-54-59/fitness-coach
git status --short              # 应为空（暂停前已提交 WIP）
for t in test_*.js; do node $t || break; done   # 十套全绿，确认基线
```

然后继续 **T4 专项验收 → T5 → T6**，详见下节「暂停时状态」。

---

## 前置检查（每组开始前）
- `git status --short` 干净
- 九套回归全绿：`for t in test_*.js; do node $t || break; done`
- 复核 `requirements.md` 第 6 节的冲突回环，确认按新决策实现
- **执行前主动提醒用户 3 件事**（纯本地边界 / 资料检索 / 上线时机），不追问

---

## T1 — 数据契约与新模块

**产物**：`body-goal.js`（新文件，≤120 行）、`test_body_goal.js`

```
WenKeleBodyGoal
  ├─ VALUES = ['v_taper','cut','tone','build']
  ├─ LABELS = { cut:'减脂', tone:'塑形', build:'增肌' }   // v_taper 不显示
  ├─ deriveFromGender(gender)      // male → 'v_taper'; female → null（待用户选）
  ├─ deriveGoal(bodyGoal)          // → muscle / fatloss（只用于选训练体系）
  ├─ getParams(bodyGoal)           // → { goal, heat, focus }；heat ∈ maintain|deficit|surplus
  ├─ isHealthyForCut(bmi)          // BMI < 18.5 → false
  └─ validate(value)               // 取值域校验
```

**改动点**
- `state.form.bodyGoal` 加初值 `null`
- `makePlanId(f)` 的 key 数组**加入 `f.bodyGoal`**（C5，防串台）
- `result.bodyGoal` 写入快照
- `db.js` 的 `extractSummary` 增加 `bodyGoal`

**Finish condition**：`test_body_goal.js` 覆盖取值域、性别派生、goal/heat 双参数派生、
参数映射、BMI 18.5 边界、同一输入换方向产生不同 planId，全绿；本组不改 DOM。

> T4 的 `NutritionGen.buildPlan` 第 4 参数 `heat` 为**可选**，不传时维持旧行为，
> 这是 Replan 1 的落地约束，也是旧测试全绿的前提。

---

## T2 — 表单条件浮现（核心交互）

**产物**：`app.html` 条件块、`app.js` 绑定与校验、`styles.css` 追加

- Step 0 性别字段下方插 `#bodyGoalField`（`hidden`），内含三选一 `option-group`，
  复用现有 `.option-card` 范式（熵减）
- 选男 → 隐藏 + 内部置 `v_taper`；选女 → 显现 + 清空待选
- 性别切换清脏值；`validateStep(0)` 对女生加「请选择方向」必填
- **不动** `getTotalSteps()` 与 4 步结构（C6）

**Finish condition**：运行时 DOM 桩验证三态（未选性别 / 男 / 女）显隐正确；
男→女→男切换无残留；女生未选方向不能下一步。

---

## T3 — Step 1 训练目标自动派生并隐藏

**产物**：`app.js` 的 `showStep(1)` 分支、`app.html` 目标字段包裹

- 进入 Step 1 时按 `bodyGoal` 派生 `state.form.goal`，隐藏目标 `field`
- `validateStep(1)` 移除 `goal` 必填，改为校验派生值存在
- `renderReview()` 显示派生后的目标名称，不显示"未填"
- 用户改方向（回到 Step 0）后重新派生

**Finish condition**：四类 bodyGoal 的派生 goal 正确；回顾页无空值；
`validateStep(1)` 不再因 goal 未手选而拦截。

---

## T4 — 引擎参数化

**产物**：`app.js` generate 内接线、`body-goal.js` 的 `getParams` 消费

- `PlanGen.buildWeeklyPlan(system, scenario, specialCondition, params)` 透传部位权重
- `getDayExercises(dayFocus, scenario, specialCondition, params)` 按 `focus` 权重选动作：
  肩/背高时优先 shoulders/back 池；均衡时保持现有行为
- `NutritionGen.buildPlan` **沿用现有 `calorieAdjust` / `minCalories`**（C7），仅新增
  「BMI < 18.5 且 cut → 转维持 + 提示」守卫
- `result` 写入 `bodyGoal`；结果页显示方向名（女生三类显示，男生不显示）

**Finish condition**：四类方向的 `weeklyPlan` 动作侧重可观察差异；
健康下限用例不输出缺口；现有 `test_e2e.js` / `test_timeline.js` 全绿（不传 params 时行为不变，向后兼容）。

---

## T5 — 静态门禁与回访还原

**产物**：`test_body_goal_ui.js`、少量 `app.js` 挂钩

- 前台静态检查：无「瘦某部位」「练成某体型」等违规词；无体型评判/排行榜
- `restoreLastPlan()` 从 `result.bodyGoal` 还原条件块状态与派生 goal
- 历史方案按 `extractSummary.bodyGoal` 可辨识方向
- 兼容旧方案（无 bodyGoal 时按 `gender` 推导 `v_taper` 或留空不报错）

**Finish condition**：旧方案加载不崩；回访后表单状态一致；门禁测试全绿。

---

## T6 — 回归、文档与提交

- 九套旧测试 + 新增三套测试全绿；8+ JS 语法 OK；CSS 花括号平衡；资源 HTTP 200
- `validation.md` 填实际命令、退出码与 UF 结果
- `CLAUDE.md` 同步 `body-goal.js` / specs 目录 / 方向契约（GEB L1）
- `HANDOFF.md` 更新当前状态与指针；`DECISIONS.md` 记录冲突回环
- 独立 git commit 入库，工作区干净
- **不部署**（C12）

---

## 暂停时状态（2026-11-16 00:25，供下次会话精确续做）

### 已完成
- **T1 数据契约**：`body-goal.js`（90 行，方向取值域 / goal+heat 双参数 / 部位权重 / BMI 18.5 守卫 /
  旧方案兼容）；`state.form.bodyGoal`；**`makePlanId` 已纳入 bodyGoal**（三方向实测产生三个不同 ID）；
  `result.bodyGoal`；`db.js extractSummary.bodyGoal`；`test_body_goal.js` **34 断言全绿**
- **T2 条件浮现**：`app.html` 的 `#bodyGoalField`（静态存在、hidden 切换，保证事件委托已绑定）、
  `#goalField` id；`app.js` 的 `onGenderChange(gender, opts)` / `restoreBodyGoal(result)` /
  `validateStep(0)` 女生必填；`styles.css` hidden 规则；**运行时 DOM 桩验证三态与切换清值通过**
- **T3 目标派生**：`applyDerivedGoal()` 在 showStep(index>=1) 调用、隐藏目标字段、
  `validateStep(1)` 改校验派生值、`renderReview` 增「训练方向」行；
  **四类方向派生与隐藏、回顾页无空值、无方向时向后兼容均验证通过**
- **T4 代码已写完**（但只跑了回归，未做专项验收）：
  `getDayExercises(..., params)` + `applyFocus()` 追加高权重肌群（不删改既有动作）；
  `buildWeeklyPlan(..., params)` 透传；
  `NutritionGen.buildPlan(user, tdee, bmi, heat)` 第 4 参数**可选**（不传时旧行为不变）、
  macroKey 跟 heat、`deficitBlocked` 标记；`generate()` 取 `bgParams` 接线；
  结果页 `goalCard`（女生显示正式分类名、健康守卫提示）+ `.goal-card` CSS

### 暂停前修复的两个真实缺陷（勿回退）
1. `goalLabel` 与 `buildResultHTML` 已有变量**重名导致 SyntaxError** → 改名 `bodyGoalLabel`
2. `buildResultHTML` 硬依赖 `WenKeleBodyGoal`，旧测试桩未加载新脚本导致
   `test_mount_contract.js` 崩 → 产品侧加 `typeof !== 'undefined'` 降级，
   测试桩补加载 `body-goal.js`

### 暂停前验证证据
- 9 个 JS 语法 OK；CSS 487/487 平衡；**十套测试全绿**（含新增 `test_body_goal.js`）
- 本地 `/app.html` 与 `/body-goal.js` 均 HTTP 200
- 工作区干净（WIP 已提交）

### 尚未做（下次续做清单）
1. **T4 专项验收**：`validation.md` 的 A1–A10 中本组部分；
   补 `test_body_goal_engine.js` 覆盖 4 类方向的 `weeklyPlan` 动作侧重差异、
   heat 三分支热量、BMI<18.5 减脂守卫、不传 params/heat 时旧行为不变
2. **UF-2/3/4/6/9 等浏览器用户流**（本环境无浏览器自动化，需人类）
3. **T5**：`test_body_goal_ui.js` 静态门禁（禁「瘦某部位」等）、
   `restoreLastPlan()` 调 `restoreBodyGoal(result)`、旧方案兼容验证
4. **T6**：`validation.md` 填实际证据、`CLAUDE.md`/`HANDOFF.md`/`DECISIONS.md` 同步、提交

> ⚠️ `restoreBodyGoal()` 已实现但**尚未被调用** —— T5 必须在 `restoreLastPlan()` 里接上，
> 否则回访直达时方向不会还原。这是当前最明显的悬空点。

## Replan 触发条件
- 若 `getDayExercises` 加权重后与现有 focus 关键词逻辑冲突 → 先修规格再改代码
- 若 `app.js` 增量预计 >60 行 → 把派生/渲染逻辑下沉到 `body-goal.js`，不硬塞
- 任何缺陷若暴露规格缺口 → 先改 `requirements.md`，再修代码（SDD 回环）
- 用户中途改命名 → 只改 `body-goal.js` 的 `LABELS`，不动数据契约
