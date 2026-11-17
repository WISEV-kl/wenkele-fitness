# 训练侧重入口 — 功能契约

> 状态：**已批准（2026-11-17 用户「继续」），正在实现**。
> 来源：产品经理视角全量审计发现的 #1 缺口（三体系入口丢失）。
> **本轮不改任何代码、不部署。** 审查通过后才按 `plan.md` 实现。

---

## 1. Why

体型方向路由（2026-11-16）把 `goal` 字段隐藏，由 `bodyGoal` 强制派生 `muscle` / `fatloss`。
副作用是 `data.js` 的三套**完整知识库用户永远选不到**：

| 体系 | 现有内容 | getSystem 支持 | 用户可达 |
|---|---|---|---|
| `strength` 力量 | beginner / intermediate（5x5 线性递增） | ✅ | ❌ |
| `conditioning` 体能 | default（循环+HIIT） | ✅ | ❌ |
| `posture` 体态 | default（评估+激活+强化+拉伸） | ✅ | ❌ |

**证据链**（均已核实代码）：
- `app.html:191-211` 有 5 个 goal 单选按钮，但 `app.js:535` 的 `applyDerivedGoal()`
  每次进 Step 1 都覆盖 `state.form.goal`，且 `styles.css:2284` 隐藏 `#goalField`
- `app.js` 的 `getSystem()` 完整处理 5 体系，`data.js` 有对应知识库
- `index.html:408` 门面文案写着"从增肌减脂到力量体能体态"——**产品承诺了却做不到**

**不能简单恢复旧字段**：那会让女生在「体型方向=减脂」之后又被问「训练目标=减脂」，
重复提问正是体型方向路由要解决的问题（见 `specs/2026-11-15-body-goal-routing/`）。

---

## 2. What — 正交的两个维度

### 核心设计：体型方向管「结果」，训练侧重管「练法」

| 维度 | 问什么 | 取值 | 决定什么 |
|---|---|---|---|
| 体型方向 `bodyGoal`（已有） | 想变成什么样 | 男自动 `v_taper`；女 `cut/tone/build` | 热量 `heat` + 部位权重 `focus` |
| **训练侧重 `trainingFocus`（新增）** | 想怎么练 | `auto/strength/conditioning/posture` | 训练体系 `goal` |

`auto` = 跟随体型方向（默认，**不预选 radio**，尊重用户显式选择）。

### 2.1 可观察行为

- Step 1 在「每周可训练天数」之前新增一题「训练侧重」，4 选 1：
  - **均衡发展**（`auto`）：跟随上面的体型方向，默认路径
  - **力量优先**（`strength`）：三大项、线性加重
  - **体能优先**（`conditioning`）：循环训练 + HIIT
  - **体态优先**（`posture`）：评估 + 激活 + 强化 + 拉伸
- 男生看到 4 个选项；女生也看到 4 个（体型方向题仍在前一步）
- 文案必须说清两层关系：「上一题决定吃什么、练哪里；这一题决定怎么练」
- 每题 ≤1 分钟理解，不用循证术语

### 2.2 派生规则（唯一真源）

```
goal = trainingFocus === 'auto' ? WenKeleBodyGoal.deriveGoal(bodyGoal) : trainingFocus
heat = WenKeleBodyGoal.deriveHeat(bodyGoal)          // 始终由体型方向决定
focus = WenKeleBodyGoal.getParams(bodyGoal).focus    // 体态优先时特殊处理见下
```

**体态优先互斥规则**：`trainingFocus === 'posture'` 时，
`applyFocus`（部位权重重排）**不执行**——体态体系走自己的「矫正/激活」分支，
再用肩背权重重排会串味。这是新规则，需在 `params` 里传 `skipFocus: true`。

### 2.3 数据契约

| 字段 | 类型 | 说明 |
|---|---|---|
| `state.form.trainingFocus` | `'auto'\|'strength'\|'conditioning'\|'posture'\|null` | 默认 null（视为 auto）；不预选 |
| `state.form.goal` | 5 体系之一 | **派生值**，不再是用户直接输入 |
| `result.trainingFocus` | 同上 | 随快照保存 |
| `makePlanId` 的 key | 增加 `trainingFocus` | **必须纳入**，否则换侧重共用 planId → 打卡串台（与 bodyGoal 同教训） |

**向后兼容**：旧方案无 `trainingFocus` → 视为 `auto`，`makePlanId` 补字段后旧 ID 会变化，
属**已接受的破坏性变更**（与当初纳入 bodyGoal 同类），在 `DECISIONS.md` 记录理由。

---

## 3. Constraints

| 编号 | 约束 |
|---|---|
| C1 | **不新增表单步骤**：仍是 4 步，新增题塞进 Step 1（体验层已 4 步，宪法 C6） |
| C2 | **不重复提问**：不得恢复旧「训练目标」5 选项；`auto` 必须真正跟随派生值 |
| C3 | `applyDerivedGoal()` 改为只在 `trainingFocus='auto'` 或 null 时派生；**用户显式选了就不得覆盖** |
| C4 | `heat` 与 `focus` 仍由 `bodyGoal` 决定，不受 `trainingFocus` 影响（体态互斥除外） |
| C5 | `makePlanId` 必须纳入 `trainingFocus`；三体系 × 四方向组合必须产生不同 ID |
| C6 | `getSystem` / `applyTimeBudget` / 知识库**不改**（已完整支持 5 体系） |
| C7 | **本次新增内容**禁循证术语（容量/RPE/一致性/相对力量）与「瘦某部位/排行榜/体型打分」。<br>**Replan 1（测试暴露的表述不精确）**：既有结果页有面向用户的「RPE 自感用力程度量表」和「周容量由训练经验决定」说明文案（早于本批次），不属本次新增；门禁只检查 `training-focus.js` 与新增字段 HTML，不误伤既有功能 |
| C8 | 新增逻辑进 `training-focus.js`（≤400 行），`app.js` 已 1400+ 行禁止膨胀 |
| C9 | 十五套旧测试 + 新测试全绿；`makePlanId` 变更导致的快照失效须显式说明 |
| C10 | 不部署；线上分享链接保持现状直到另行指示 |

---

## 4. Out of Scope

- ❌ 扩充三体系的动作库内容（已有内容够用，先让入口通）
- ❌ 恢复旧的 5 选项「训练目标」字段
- ❌ 改 `data.js` 训练知识库（上一批 B1–B4 已交付）
- ❌ 改能力地图问卷 / 体型方向题（各自已交付）
- ❌ 账号 / 跨设备同步（另立规格）
- ❌ 本轮写实现代码

---

## 5. Tasks

见 `plan.md`：T1 数据契约 → T2 表单与派生 → T3 引擎接线与 ID 隔离 → T4 回归/文档/提交。

---

## 6. 决策理由与冲突回环

- **为什么不直接恢复旧字段**：会造成「减脂问两遍」，违背已批准的体型方向路由决策
  （`specs/2026-11-15-body-goal-routing/requirements.md` 第 5 节）。
  正交维度是最小改动：新增一个字段、改一处派生、传一个参数，其余引擎零改动（C6）。
- **为什么默认 `auto` 且不预选**：体型方向已给出合理默认（muscle/fatloss）；
  强制预选等于替用户做决定，且与「女生方向必填不预选」的一致体验冲突。
- **为什么 `makePlanId` 必须改**：与 bodyGoal 同一教训——
  不纳入则同一用户换侧重会共用 planId，打卡记录串台（不可逆的数据污染）。
- **规格意图轴 vs 运行现实轴**：门面文案承诺「力量体能体态」是规范意图（已批准产品定位），
  代码把入口锁死是运行现实；本规格属实现缺陷修复，非新需求。
