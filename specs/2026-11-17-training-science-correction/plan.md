# 训练学真源修正 — 实施计划

> 依赖 `requirements.md`。**待哥审查放行后**按 T1→T4 逐组实现，每组对照 `validation.md` 验收。
> B5–B8 不在本计划内。

## T1 — 文案与数值修正（B1+B2）

**产物**：`data.js` 最小改动、`test_training_science.js` 骨架

- B1：beginner / novice 的 `volume` → `10-12 组/周`；novice 的 `reps` 文案注明
  「动作更完整、离心更慢」（用已有动作梯度体现，不加参数）
- B2：`strength.advanced` 的 `split` / `note` / 4 处 `focus` 去掉 5/3/1 与 1RM，
  改为进阶节奏与「留 1-2 次余量」
- intermediate / advanced 的增肌 `volume` 不动

**Finish condition**：`grep '5/3/1\|1RM 百分比\|突破平台期'` 在 data.js 零命中；
`beginner`/`novice` volume 为 10-12；其余档位字符串逐字未变。

## T2 — 动作梯度个体化（B3）

**产物**：`app.js` 的 `getDayExercises` 与 `generate` 接线、`test_training_science.js` 补断言

- `push()` 索引按 `params.level` 派生；无 params / 非法 level → `pool[0]`
- `generate()` 把 `f.experience` 映射为 level 塞进 `bgParams`（复用批次 A 的参数对象）
- 不新增表单字段、不新增提问

**Finish condition**：同一 focus 下 beginner/advanced 拿到不同动作；
不传 params 时动作与旧版逐字一致（回归门禁 C2）；`getTotalSteps()` 仍为 4。

## T3 — 周内动作轮转（B4）

**产物**：`app.js` 的 `buildWeeklyPlan` 计数、`test_training_science.js` 补断言

- `buildWeeklyPlan` 维护 `seenFocus`，同 focus 第二次起传 `rotation`
- `push()` 索引 = 基础索引 + rotation，越界回绕
- 只影响动作选择，不改 schedule / duration / 完成率分母

**Finish condition**：`muscle.beginner` 周一周五动作不再完全相同；
休息日、特殊人群、完成率计算不受影响；十三套旧测试全绿。

## T4 — 回归、文档与提交

- 全量测试（十三套 + `test_recommendation.js` + 新测试）；CSS 平衡；资源 HTTP 200
- `validation.md` 填实际证据；`CLAUDE.md` / `HANDOFF.md` / `DECISIONS.md` 同步
- 独立 commit；**不部署**

## 前置检查
- `git status --short` 干净
- 全量测试绿
- 复核 C1–C9

## Replan 触发
- 若改 volume 导致 UI 显示溢出 → 先改规格再调文案
- 若 B3/B4 让旧测试失败 → 说明 C2 被破，先修实现而非放宽测试
- 任何 B5–B8 内容混入 → 视为越界（C8）
