# 训练学真源修正 — 功能契约（规格草案，待审查）

> 状态：**已批准（2026-11-17 用户「执行」），正在实现**。
> 来源：哥「继续接下来的任务」后，HANDOFF 待办 #4「批次 B 逐项裁决」。
> 本规格只收我建议做的 **B1–B4**；B5–B8 维持原裁决（暂缓 / 不做），见文末。
>
> **本轮不改任何代码、不部署。** 审查通过后才按 `plan.md` 实现。
>
> **Replan 2（实现期测试断言校正）**：B3 的 C2 断言最初写「不传 params 与传 beginner 全周完全一致」，
> 但 B4 的设计是「传 params 时同 focus 第二次轮转」，两者在周五本就不同。
> 断言改为**只比首日**（无 rotation），才准确表达 C2「不传 params 时旧行为不变」。
> 实现代码未因此改动；这是测试语义错误，不是产品缺陷。
>
> **实现期边界澄清**：`strength.intermediate` 仍有 `volume:'4周一个周期'`、
> `reps:'3组x5次→…→Deload'` 等周期化表述；`data.js:452/585` 也有 Deload 说明。
> 这些属于 **B6（减载周，已裁决暂缓）**，不在 B2 范围，**本规格不碰**（C8）。
> B2 只清理「5/3/1 / 1RM 百分比 / 突破平台期」三类表述。

---

## 1. Why

批次 A 补齐了体验层，但 `data.js` 里四处**可验证的训练学问题**仍在。
它们都触及已验收真源或公开契约，所以单独成规格，不能顺手改。

| # | 现状（已核实代码） | 问题 | 依据 |
|---|---|---|---|
| B1 | `muscle.beginner` 6-10 组/周、`novice` 8-10 组/周 | 低于 ACSM 2026 的 ≥10 组阈值；两档几乎重复 | A 级：≥10 组/肌群/周 |
| B2 | `strength.advanced` 写「5/3/1 周期化」「适合突破平台期」「以 1RM 百分比训练」 | 2026 声明周期化未一致优于非周期化；1RM 百分比与「禁 1RM 测试」安全红线张力 | A 级 + 既有安全红线 |
| B3 | `getDayExercises` 的 `push()` 固定取 `pool[0]` | 同一经验等级的用户永远拿到同一批动作，无个体化 | Keep 坑 5；A 级「个体化」 |
| B4 | `muscle.beginner/novice` 周一周五同为「全身训练 A」 | `getDayExercises` 按 focus 关键词选同一批 → **两天动作完全相同** | 用户「计划重复」的直接来源 |

**不做的**（维持原裁决）：B5 三天推拉腿（每肌群每周 1 次低于循证建议）、
B6 减载周（周期化无一致性收益）、B7 倒金字塔/3 秒离心当处方（C 级）、
B8 戒糖/睡前 6h 禁食（无一手证据）。

---

## 2. What — 四项修正

### B1 容量档位抬到循证下限

| 档 | 现值 | 改为 | 理由 |
|---|---|---|---|
| beginner | 6-10 组/周 | **10-12 组/周** | 达 A 级下限，保留入门低容量 |
| novice | 8-10 组/周 | **10-12 组/周** | 同上；与 beginner 差异改由动作复杂度/组次体现 |
| intermediate | 10-16 | 不变 | 已达标 |
| advanced | 12-20 | 不变 | 已达标，接近 >20 收益递减 |

**关键**：只改 `volume` 文案字符串，**不改** `getSystem` 选档逻辑、不改 `reps`/`rest`。
两档差异靠现有 `reps`（都是 3组x8-12）无法区分——所以 novice 需在文案里注明
「动作更完整、离心更慢」，用**已存在的**动作库梯度体现，不新增参数。

### B2 5/3/1 降级为「进阶可选节奏」

- **位置更正（实现期核实）**：5/3/1 实际在 `trainingSystems.strength.intermediate`
  （不是规格初稿写的 `advanced`；strength 只有 beginner/intermediate 两档）。
  时间预算表路径为 `timeBudget.focusTemplates.strength[4|5|6]`（不是 `timeBudget.strength`）。
  改动按字符串匹配，位置无误；此处更正路径供后续 Agent 对齐。
- `split: '5/3/1 周期化'` → `'力量专项（进阶）'`
- `note: '以 1RM 百分比训练，适合突破平台期'`
  → `'进阶节奏：主项逐步加重；不必练到力竭，留 1-2 次余量'`
- 周计划里 4 处 `focus: '深蹲 5/3/1 + 辅助'` 等 → 去掉「5/3/1」，改 `'深蹲（主项）+ 辅助'`
- **Replan 1（实现前核实发现）**：5/3/1 不只 4 处 focus，`timeBudget.strength` 的
  **4/5/6 天共 3 行**也引用了同样的 focus 字符串（data.js:611-613）。若只改周计划，
  时间预算表会生成对不上的 focus，等于埋雷。故 B2 命中范围扩为 **9 处**：
  1 个 split + 4 个 schedule.focus + 3 行 timeBudget + 1 个 note，全部同步去掉 5/3/1。
- **不动** `strength` 体系的选档与日程结构；只去掉效果承诺与 1RM 表述

### B3 动作梯度个体化（改公开契约）

- `getDayExercises(dayFocus, scenario, specialCondition, params)` 的 `push()` 从固定 `pool[0]`
  改为按 `params.level` 选起点：
  - 无 `params` 或 `level` 非法 → **仍取 `pool[0]`**（旧行为完全不变，回归门禁）
  - `level='beginner'` → `pool[0]`；`intermediate` → `pool[min(1, len-1)]`；
    `advanced` → `pool[min(2, len-1)]`
- `level` 来源：现有 `state.form.experience`（beginner/novice/intermediate/advanced），
  在 `generate()` 里映射后传入——**不新增用户提问**
- 与批次 A 的 `params.focus` 并存，同一参数对象携带

### B4 周内动作轮转（修「两天一样」）

- 对 `focus` 相同的训练日（如周一/周五都是「全身训练 A」），第二次出现时
  取 `pool[1]` 起（若存在），避免动作完全相同
- 实现方式：`buildWeeklyPlan` 遍历时维护 `seenFocus` 计数，传 `rotation = count` 给
  `getDayExercises`；`push()` 的索引 = `baseIdx + rotation`（越界回绕）
- **不改** `data.js` 的 schedule 结构，不新增训练日

---

## 3. Constraints

| 编号 | 约束 |
|---|---|
| C1 | B1/B2 **只改文案与数值字符串**，不改 `getSystem`/`applyTimeBudget` 分支逻辑 |
| C2 | B3/B4 改 `getDayExercises` 选池索引，但**不传 params 时行为与旧版逐字一致**（旧测试门禁） |
| C3 | B3 的 `level` 来自已有 `experience`，**不新增表单步骤、不新增用户提问** |
| C4 | B2 去掉所有 1RM 表述与「突破平台期」效果承诺；不得出现「必须力竭」 |
| C5 | 保留「禁 1RM 测试」「不制定极端饮食」等既有安全红线（见 CLAUDE.md） |
| C6 | 前台禁用词（瘦某部位/排行榜/体型打分）继续有效 |
| C7 | 十三套旧测试 + `test_recommendation.js` 全绿 |
| C8 | B5–B8 不得混入本规格 |
| C9 | 不部署；线上分享链接保持现状 |

---

## 4. Out of Scope

- ❌ B5（三天推拉腿）、B6（减载周）、B7（倒金字塔/3 秒离心）、B8（教练饮食主张）
- ❌ 新增用户提问或表单步骤
- ❌ 改动 `exerciseLibrary` 的动作名/组次/休息/进阶条件（批 A 只加了 equipment/teach）
- ❌ 本轮写实现代码

---

## 5. Tasks

见 `plan.md`：T1（B1+B2 文案）→ T2（B3 梯度）→ T3（B4 轮转）→ T4（回归+文档+提交）。

---

## 6. 决策源头

- **A 级**：ACSM 2026 Position Stand（DOI 10.1249/MSS.0000000000003897，137 篇综述/3万+人）：
  ≥10 组/肌群/周；周期化、力竭、器械类型对普通成人无一致性影响；一致性优于复杂性
- **C 级**：谭成义/凯圣王体系只采纳不冲突部分（留余量、热身），倒金字塔等不采纳
- **冲突分类**：B1–B4 属「规格意图（循证）」与「运行现实（旧代码）」的冲突，
  经本规格回环解决；非实现缺陷、非证据不足
- 与批次 A 的关系：A 改体验层、B 改训练学真源，两者不重叠；B3/B4 复用 A 引入的 `params` 通道
