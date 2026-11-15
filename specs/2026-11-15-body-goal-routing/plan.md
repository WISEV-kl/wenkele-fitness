# 体型方向路由 — 实施计划

> 依赖 `requirements.md`。**收到「执行方案」口令后**按 T1→T6 逐组实现，
> 每组对照 `validation.md` 验收再进下一组。顺序不可颠倒：T1 的数据契约是共同前置。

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
  ├─ deriveGoal(bodyGoal)          // → muscle / fatloss
  ├─ getParams(bodyGoal)           // → { heat, focus, goal } 三参数
  ├─ isHealthyForCut(bmi)          // BMI < 18.5 → false
  └─ validate(value)               // 取值域校验
```

**改动点**
- `state.form.bodyGoal` 加初值 `null`
- `makePlanId(f)` 的 key 数组**加入 `f.bodyGoal`**（C5，防串台）
- `result.bodyGoal` 写入快照
- `db.js` 的 `extractSummary` 增加 `bodyGoal`

**Finish condition**：`test_body_goal.js` 覆盖取值域、性别派生、goal 派生、参数映射、
BMI 18.5 边界、同一输入换方向产生不同 planId，全绿；本组不改 DOM。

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

## Replan 触发条件
- 若 `getDayExercises` 加权重后与现有 focus 关键词逻辑冲突 → 先修规格再改代码
- 若 `app.js` 增量预计 >60 行 → 把派生/渲染逻辑下沉到 `body-goal.js`，不硬塞
- 任何缺陷若暴露规格缺口 → 先改 `requirements.md`，再修代码（SDD 回环）
- 用户中途改命名 → 只改 `body-goal.js` 的 `LABELS`，不动数据契约
