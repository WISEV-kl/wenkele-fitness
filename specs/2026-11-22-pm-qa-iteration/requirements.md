# PM 验收迭代 — 功能契约

> 状态：**已批准（2026-11-22 用户「按产品经理测试方案，自行迭代修改完善」），正在实现**。

## 1. Why — PM 用户旅程审计实证

以真实用户视角走查「测评→生成→保存→重新生成」全流程，找到三个可复现问题：

### P0-A 循环引用导致保存崩溃
`mixed` 场景的动作有 `ex.variants.gym = ex`（自引用），`JSON.stringify(result)` 抛
`Converting circular structure to JSON`。后果：
- `savePlan` 存 localStorage 时 `JSON.stringify(record)` 崩溃 → 保存方案失败
- 任何导出/分享序列化路径同样崩溃
- 根因：11-20 做"居家/健身房动作合并"时为省事把主动作对象直接塞进 variants.gym

### P0-B 「重新生成」是假动作
`regenerate()` → `generate(true)`，但方案完全确定性：
同样输入两次生成 → HTML 逐字相同、planId 相同。
用户点「重新生成」看到界面毫无变化，违背按钮承诺（与此前"假动作"同类病）。

### P1-C 数值边界三处矛盾
| 位置 | age | height |
|---|---|---|
| HTML input | 12–90 | 100–250 |
| validateStep | 12–90 | 100–250 |
| sanitizeForm | **14–100** | **120–230** |

age=13 校验放行→清洗静默改成 14（用户不知情）；age=91 校验拦截但清洗放行。
同一规则两处定义，DRY 违反，边界值行为矛盾。

## 2. What

### 2.1 修循环引用（P0-A）
- `variants` 只存**纯数据副本**（home/gym 各自独立对象，不指向 ex 自身）
- 加回归测试：mixed 方案 `JSON.stringify` 不抛；`savePlan` 真实写入成功

### 2.2 修重新生成（P0-B）
方案：引入**确定性轮转种子**，让 regenerate 产出可见差异且保持可复现：
- `generate(regenerate)` 时，轮转计数 `state.regenSeq +1`，影响 `getDayExercises` 的
  `rotation` 参数（该参数已存在，专用于"同 focus 第二次出现时轮转"）
- planId 纳入 regenSeq（否则新方案共用旧 planId → 打卡串台）
- 首次生成（regenSeq=0）结果与现在**逐字不变**（回归门禁）
- UI：点重新生成后 toast 告知"已为你换一批动作"，让用户看到反馈

### 2.3 统一数值边界（P1-C）
- 以 HTML input 为真源：age 12–90、height 100–250、weight 30–250
- sanitizeForm 边界改为与校验一致
- 提取常量到一处（DRY）：`AppConfig.FIELD_LIMITS`，HTML 保持同步（注释注明真源）

## 3. Constraints
- C1 只改 UI/交互层与 action 组装，不碰评分类算法
- C2 首次生成（regenSeq=0）结果逐字不变（回归门禁）
- C3 保留所有 id/锚点/测试门禁（24 套）
- C4 新增测试覆盖三问题；C5 不部署（除非另行指示）

## 4. Tasks
T1 修 variants 循环引用 + 测试 → T2 regen 轮转 + planId + toast + 测试 →
T3 边界统一常量 + 测试 → T4 全量回归 → T5 文档。

## 5. 决策
**为什么 regen 用已有 rotation 而非重写方案生成**：`getDayExercises` 已有 `params.rotation`
专用于轮转，复用它符合"新功能生于已有范式"（熵减），不另造随机逻辑。
**为什么 planId 纳入 regenSeq**：否则重新生成后打卡记录串到旧方案上（C5 已明确 planId 隔离）。
**为什么不改身高体重的 HTML 边界**：以用户可见的 input 为真源，改清洗去适配，避免用户困惑。
