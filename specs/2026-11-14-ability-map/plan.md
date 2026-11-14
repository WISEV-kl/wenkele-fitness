# 能力地图 — 实施计划

> 依赖 `requirements.md`。一次实现一组，每组对照 `validation.md` 验收再进下一组。
> 顺序不可颠倒：T1 的数据模型是后续共同前置。
>
> **批次进度（2026-11-15）**：用户「先完成一部分内容，你安排一下」→ Agent 安排
> **T1–T3 为第一批**（最小可体验闭环：开场测一下 → 立刻看见六边形），已全部完成并验收；
> **T4–T8 留待下一批**。证据见 `validation.md` 第 1b 节。

---

## 前置检查（每组开始前）
- `git status --short` 干净
- 回归基线：`node test_data.js && node test_e2e.js && node test_timeline.js && node test_tracker.js && node test_tracker_ui.js && node test_mount_contract.js && node test_today_view.js` 全绿
- 复核 `naming.md`（用户历来对命名挑剔，改词不改结构）
- **主动提醒用户 3 件事**（requirements 第 6 节）：8(6) 纯本地边界 / 资料检索授权 / 上线部署时机

---

## T1 — 能力数据模型

**产物**：`ability.js`（新文件，≤260 行）、`test_ability.js`

```
WenKeleAbility
  ├─ KEY_ABILITY = 'wenkele_ability'
  ├─ getState() / saveState()          // 复用 WenKeleTracker 的 _read/_write 范式（C8）
  ├─ setOnboarding({push, squat, plank})   // 开场 A/B/C/D → 初始面板，不填 0，未测轴标 pending
  ├─ skipOnboarding()
  ├─ getAxes()                        // 6 轴整数数值；恒力由行为数据算，口径单独标注
  ├─ recordSelfTest({at, axes})       // 带时间戳；>8 周以最新为基线，旧数据进 history
  ├─ getSelfTestDue(periodWeeks = 4)  // 默认 4 周，返回 due / 轻提示文案，不弹窗
  ├─ unlockNode(axis, nodeIdx)        // 节点解锁 → 推进主线层
  ├─ getTier()                        // 由已解锁节点数算，不由自测分数算
  ├─ buildReport()                    // 用户点才生成；含木桶提示（一句梗）
  └─ exportForDebug()
```

**数据模型（localStorage，与打卡记录严格分离，C4）**
```json
{
  "wenkele_ability": {
    "version": 1,
    "onboarding": { "push": "B", "squat": "C", "plank": "B", "at": "ISO8601", "skipped": false },
    "axes": { "arm": 12, "back": null, "leg": 14, "waist": 11, "cardio": null, "steady": 8 },
    "baseline": { "at": "ISO8601", "axes": {} },
    "selfTests": [ { "at": "ISO8601", "axes": {}, "note": "" } ],
    "nodes": { "arm": [0,1], "leg": [0], "waist": [0,1] },
    "reports": [ { "at": "ISO8601", "weakest": "back", "unlocked": 3 } ]
  }
}
```

**Finish condition**：`test_ability.js` 覆盖 ABCD 映射、pending 不填 0、4 周到期、
>8 周重设基线、节点解锁推进层、报告木桶取最短轴、损坏 JSON 降级，全绿。
不修改 `app.js` / `data.js` / `tracker.js` 一行（C3/C11）。

---

## T2 — 开场问卷 UI

**产物**：`ability-ui.js`（新文件，≤300 行）、`app.html` 插入卡片、`styles.css` 追加

- 在 `#formView` 顶部插「先测一下你的起点」卡片，复用 `.option-group` / `.option-card`（熵减）
- 3 题 × A/B/C/D 单选，范围文案见 `requirements.md` 2.1，简短一目了然
- 「跳过」按钮；选完/跳过后卡片收起，**不新增步骤、不改 `getTotalSteps()`**
- 标注「趣味刻度，非竞技评级」
- 首次访问才显示；已有 `wenkele_ability` 则不再出现

**Finish condition**：本地 HTTP 200；三题选项齐全；跳过与作答两条路径都能进入 4 步表单；
移动端 375px 不溢出。

---

## T3 — 六边形数值面板

**产物**：`ability-ui.js` 增渲染函数、`app.html` 容器、`styles.css` 追加

- 原生 SVG 六边形（C6：不引图表库），6 轴标签用 `naming.md` 的 2 字属性名
- 显示整数数值；`pending` 轴显示「待点亮」而非 0；恒力标注来源不同
- 面板位置：结果页新增第三个 Tab「能力地图」，与「今日训练 / 完整方案」并列
- 与现有双视图 `switchView()` 集成，不改变现有两 Tab 行为

**Finish condition**：6 轴渲染正确；pending 不填 0；数值变化后图形同步；CSS 花括号平衡。

---

## T4 — 主线段位与动作阶梯节点

**产物**：`ability-ui.js` 增段位条与节点列表

- 9 层短名 + 层号 + 颜色；首尾完整称号在副标题展开
- 每条轴内挂节点，名称**直取 `data.js` 的 `exerciseLibrary` 动作原名**（C10）
- 节点解锁条件复用 `progress` 字段四维判定，不新造训练学
- 段位只由已解锁节点数推进（自测不掉级）

**Finish condition**：9 层与节点清单与 `naming.md` 一致；解锁后层号正确推进；
不出现任何循证术语（C1 静态检查）。

---

## T5 — 周期性自测

**产物**：`ability-ui.js` 增自测入口、`ability.js` 的 `getSelfTestDue`

- 默认 4 周；到点轻提示「该复测了」，**绝不弹窗**，可忽略
- 每项 ≤1 分钟，可只测 1–2 轴，可跳过，未测沿用上次
- 一律次最大努力；青少年/中老年/产后跳过或简化（C5，读 `specialCondition`）
- 自测结果只改面板，**不改训练计划**（C3）

**Finish condition**：4 周到期判定可测；>8 周重设基线可测；特殊人群入口被禁用或简化。

---

## T6 — 周期性总结报告

**产物**：`ability-ui.js` 增报告卡片

- **用户点「生成本期报告」才生成**，默认 4 周可生成一次
- 内容：六边形前后对比、本期解锁节点、下期一个小目标、最短轴一句梗
- 木桶提示仅在此处（不常驻）；不评级/不排名/不与别人比
- 语气包（热血/毒舌/治愈）+ 目标线文案（增肌/减脂）在此套用

**Finish condition**：不点击不生成；生成后木桶文案不含「短板/落后/百分比」；报告可关闭。

---

## T7 — 埋点与回归

**产物**：`app.js` 少量调用、三套新测试补齐

- 复用 `WenKeleTracker.track`，新增 4 事件：`onboarding_done` / `onboarding_skipped` /
  `self_test_done` / `report_generated`（仅本地队列，不上传）
- 新增 `test_ability_ui.js`（DOM 结构契约）、`test_ability_contract.js`（面板与段位一致性）
- 七套旧测试全绿回归

**Finish condition**：全量测试通过；`app.js` 增量 ≤40 行（C7）。

---

## T8 — 文档与提交

- `CLAUDE.md` 同步 `ability.js` / `ability-ui.js` / specs 目录与能力地图契约（GEB L1）
- `validation.md` 填实际命令、退出码、关键输出
- 独立 git commit 入库，工作区干净
- **不部署**（C13）；线上是否同步另行请示

---

## Replan 触发条件
- 若 T3 的第三 Tab 与现有 `switchView` 冲突超出预期 → 先修规格再改代码
- 若 `ability-ui.js` 预计 >400 行 → 拆 `ability-report.js`，不与目标无关地重构（C7）
- 任何缺陷若暴露规格缺口 → 先改 `requirements.md`，再修代码（SDD 回环）
- 用户中途改命名 → 只改 `naming.md` 与词表，不动数据结构
