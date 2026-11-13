# 训练记录闭环 — 实施计划

> 依赖 `requirements.md` 批准。一次只实现一组，每组完成后对照 `validation.md` 验收再进入下一组。
> 顺序不可颠倒：T1 的数据模型是 T2/T3/T4/T5 的共同前置。

---

## 前置检查（每组开始前）
- `git status --short` 干净或明确知晓未提交变更
- `node test_data.js` / `node test_e2e.js` / `node test_timeline.js` 全绿（回归基线）
- 确认 `app.js` / `data.js` / `db.js` 当前行数与契约（C6：新增逻辑进 `tracker.js`）

---

## T1 — 数据模型与存储层

> **Replan 1（2026-11-13，实现中发现）**：T1 实测 `tracker.js` 267 行，且 T2 的 DOM 渲染若并入会
> 明显超出单文件职责（SRP/C6）。故拆为 `tracker.js`（纯数据层）+ `tracker-ui.js`（渲染与事件委托）。
>
> **Replan 2（T4 实现后）**：为支撑完成率回读，数据层新增 `getLastCompletionRate` 的 `totalEx` 快照
> 与 `getAdjustmentAdvice`，`tracker.js` 实测 301 行。放宽上限到 ≤320 行。
>
> **Replan 3（增量 C 的 T7 后）**：回访缓存新增 `saveLastPlan/getLastPlan/clearLastPlan`，
> `tracker.js` 实测 323 行。放宽上限到 **≤360 行**，仍远低于 C6 的 800 行。
> 不为压缩行数而删注释（可读性优先）。两模块职责不变。

**产物**：`tracker.js`（新文件，≤360 行）、`test_tracker.js`（新文件）

**实现要点**
```
WenKeleTracker
  ├─ KEY_RECORDS = 'wenkele_workout_records'
  ├─ KEY_EVENTS  = 'wenkele_events'
  ├─ getRecords(planId)          // 读该方案的打卡记录，不存在返回空结构
  ├─ saveRecord(planId, dayIdx, exIdx, payload)  // upsert，payload: {done, sets, reps, weight, rpe, ts}
  ├─ clearRecord(planId, dayIdx, exIdx)          // 撤销勾选
  ├─ getProgress(planId, weeklyPlan)             // 返回 {doneEx, totalEx, doneDays, totalDays, rate}
  ├─ getWeeklyStats(uid)                        // 最近 8 周每周完成次数（按 D2 方案周期）
  ├─ getStreak(uid)                             // 连续打卡周数
  ├─ track(eventName, fields)                   // 事件入队，上限 500 条 FIFO
  ├─ exportEvents()                             // 供人工核验
  └─ _read / _write                             // 统一 JSON 解析与 try/catch 降级
```

**数据模型（localStorage）**
```json
{
  "wenkele_workout_records": {
    "<planId>": {
      "createdAt": "ISO8601",
      "systemSplit": "string",
      "days": {
        "<dayIdx>": {
          "<exIdx>": { "done": true, "sets": 3, "reps": "10", "weight": null, "rpe": 7, "ts": "ISO8601" }
        }
      }
    }
  },
  "wenkele_events": [
    { "name": "form_start", "ts": "ISO8601", "sessionId": "string", "fields": {} }
  ]
}
```

**Finish condition**
- `test_tracker.js` 覆盖：读写/撤销/进度聚合/8 周统计/连续周数/事件 FIFO 上限/损坏 JSON 降级，全部通过
- 不修改 `app.js`、`data.js`、`db.js` 一行（C1/C5）
- `tracker.js` 在 Node 无 DOM 环境下可被 vm 加载做单测（不依赖 window）

---

## T2 — 结果页打卡 UI

**产物**：`tracker-ui.js`（新文件，渲染 + 事件委托）、`styles.css` 追加样式、`app.html` 引入脚本（`index.html` 门面不改）

**实现要点**
- `renderProgressCard(planId, weeklyPlan)` → 插入 `resultBody` 顶部（本周进度 + 累计 + 8 周迷你柱图）
- `renderDayCheckboxes(planId, weeklyPlan)` → 在每个 `.exercise-item` 内注入勾选控件与日进度
- 事件委托绑定到 `resultBody`（避免 `innerHTML` 重渲染后失效），调用 `saveRecord` / `clearRecord`
- 勾选后局部更新：日进度文本 + 顶部进度卡片，不整页重渲染
- 新增标签：`<script src="tracker.js"></script>` 置于 `app.js` 之前（app.js 依赖它）
- 迷你柱图用纯 CSS `height` 百分比实现（C2/C7）

**Finish condition**
- `validation.md` 手工用户流 UF-1~UF-4 全通过
- 刷新页面后勾选状态与进度数字一致
- `styles.css` 花括号平衡，移动端 375px 宽度不溢出

---

## T3 — 历史方案加载时还原打卡

**产物**：`app.js` 的 `renderResult` / `loadPlanFromHistory` 挂钩、`test_tracker.js` 增补用例

**实现要点**
- `renderResult(result, planId)` 生成/传入稳定 planId：新建方案用 `currentSavedId || 'draft_'+uid`，历史方案用其记录 id
- 加载历史方案时调用 `WenKeleTracker.getRecords(planId)` 还原勾选
- 校验：两条不同历史方案的打卡互不串台

**Finish condition**
- 手工用户流 UF-5 通过
- `app.js` 增量改动 ≤30 行，不改变 `generate` 的算法契约

---

## T4 — 完成率回读与下次生成提示

**产物**：`app.js` 的 `generate` / `showStep` 附近逻辑、`tracker.js` 的 `getLastCompletionRate(uid)`

**实现要点**
- 生成新方案前读取最近一份方案的 `rate`
- `rate < 0.5` → 结果页顶部显示调整建议 + 表单「每周可训练天数」预选为更接近实际的值
- 只预选与提示，不自动提交、不自动改计划（requirements 2.3）

**Finish condition**
- 手工用户流 UF-6 通过
- 无任何 `alert` / 阻塞式交互

---

## T5 — 埋点 5 事件接入

**产物**：`app.js` 少量埋点调用、`tracker.js` 的 `track`（T1 已建）

**实现要点**
- `form_start`：首次与表单交互（一次性，用标志位去重）
- `form_complete`：第 4 步通过校验
- `plan_generated`：`renderResult` 末尾
- `workout_checked`：勾选完成时
- `return_visit`：`init` 时比对上次访问时间戳，≥1 天且加载历史方案才记

**Finish condition**
- `WenKeleTracker.exportEvents()` 可导出 5 类事件，字段与 requirements 2.4 表格一致
- 事件不写入任何网络请求（C8）

---

## T6 — 回归与文档

**产物**：更新 `CLAUDE.md`（GEB L1）、`validation.md` 填实证据、git 提交

**实现要点**
- `CLAUDE.md` 的 `<config>` 增 `tracker.js` / `specs/` / `test_tracker.js`；新增「训练记录契约」小节
- 三套旧测试 + `test_tracker.js` 全绿
- `validation.md` 记录实际命令、退出码、关键输出

**Finish condition**
- 全部测试通过，`git status --short` 干净
- 不部署线上（用户指示待命）

---

## Replan 触发条件
- 若 T1 发现 `planId` 在「未保存方案」时不稳定 → 先修正 ID 生成策略，再继续 T2
- 若 `app.js` 增量改动预计 >30 行 → 停止并重新评估是否应抽模块，不与目标无关地重构
- 任何缺陷若暴露规格缺口 → 先改 `requirements.md`，再改代码（SDD 回环）
