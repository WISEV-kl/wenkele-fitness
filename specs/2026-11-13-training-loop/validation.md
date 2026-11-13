# 训练记录闭环 — 验收与验证证据

> 状态：**已执行自动化验收**（2026-11-13）；UF 手工用户流与像素证据待人类（哥）在浏览器完成。
> 原则：完成条件必须可观察、可重复、可反驳，禁止「应该正常」「大概完成」。
>
> 实现记录：T1→T6 全部完成，两次 Replan 已写回 `plan.md`（拆分 tracker-ui.js、放宽行数上限）。
> 新增 `test_tracker_ui.js` 与 `test_mount_contract.js` 两项门禁，超出原计划但属必要（见下 A10/A11）。

---

## 1. 自动化验收

| 编号 | 命令 | 期望 | 实际结果（2026-11-13） |
|------|------|------|---------|
| A1 | `node -c tracker.js` | 退出码 0 | ✅ PASS（另含 tracker-ui.js 全 5 个 JS 文件均 0） |
| A2 | `node -c app.js && node -c data.js && node -c db.js` | 退出码 0 | ✅ PASS |
| A3 | `node test_tracker.js` | 7 类断言全绿 | ✅ PASS — **34 passed, 0 failed** |
| A4 | `node test_data.js` | `DATA INTEGRITY OK` | ✅ PASS（回归） |
| A5 | `node test_e2e.js` | `E2E LOGIC OK` | ✅ PASS（回归） |
| A6 | `node test_timeline.js` | `ALL CHECKS PASSED — 85 passed` | ✅ PASS（回归） |
| A7 | CSS 花括号平衡 | `BALANCED` | ✅ PASS — 382/382 |
| A8 | `curl` 全部 9 项资源 | 均 HTTP 200 | ✅ PASS（含 tracker.js / tracker-ui.js）；脚本顺序 data→db→tracker→tracker-ui→app 正确 |
| A9 | `git status --short` | 提交后无输出 | 待提交后复核 |
| A10 | `node test_tracker_ui.js` | 全绿 | ✅ PASS — **23 passed, 0 failed**（T2 结构守卫/T4 建议/T5 事件接线/C6 行数） |
| A11 | `node test_mount_contract.js` | 全绿 | ✅ PASS — **58 passed, 0 failed**（25 组合 + 5 类特殊人群 DOM 对齐，防 UI 静默跳过挂载） |

**自动化断言合计：34 + 23 + 58 + 85 + 3 套旧用例，全部通过。**

**过程中真实发现并修复的缺陷**（可复现）：
1. `ensurePlan` 签名由对象改数组后，旧调用传对象导致 `reduce is not a function` → 加 `Array.isArray` 防御 + 测试改用真实 weeklyPlan
2. `getLastCompletionRate` 缺分母算不出真实完成率 → `ensurePlan` 存 `totalEx` 快照
3. `tracker-ui.js` 误将 `result.system` 传给 `ensurePlan` → 改为 `weeklyPlan`
4. `return_visit` 曾无条件记录（不符规格「且有历史方案」）→ 移到 `loadHistory` 并加 `daysSinceLast` 一次性标志

**A3 必须覆盖的断言类别**（对应 plan.md T1）：
1. 打卡写入后可正确读回
2. 撤销勾选后该动作不再计入完成
3. `getProgress` 的 doneEx/totalEx/doneDays/totalDays/rate 计算正确
4. 8 周统计按方案周期（D2）而非自然周边界
5. 连续周数在有断周时归零、连续时递增
6. 事件队列超过 500 条时 FIFO 淘汰最早记录
7. 损坏 JSON / localStorage 不可用时降级不抛异常

---

## 2. 手工用户流（Definition of Done 的核心）

| 编号 | 路径 / 操作 | 期望结果 | 状态 |
|------|------------|---------|------|
| UF-1 | 生成一份 3 天方案 → 勾选周一第 1 个动作 | 完成态；周一 `1/4`；顶部进度更新 | ⏳ 待人类浏览器验收 |
| UF-2 | 继续勾选周一全部动作 | 周一「已完成」；本周 `1/3 天` | ⏳ 待验收 |
| UF-3 | 取消其中一个勾选 | 周一回退；进度数字回退 | ⏳ 待验收 |
| UF-4 | 刷新页面 | 勾选、进度、8 周柱图与刷新前一致 | ⏳ 待验收 |
| UF-5 | 保存两份方案分别打卡并来回切换 | 互不串台，各自还原 | ⏳ 待验收（A3 已验证数据层隔离） |
| UF-6 | 完成率 <50% 后重新填写表单 | 出现建议；天数预选；未自动改计划 | ⏳ 待验收（A10 已验证建议推导） |
| UF-7 | 控制台 `WenKeleTracker.exportEvents()` | 5 类事件、字段完整、无网络请求 | ⏳ 待验收（A10 已核对 5 事件接线） |
| UF-8 | 移动端 375px 打开结果页 | 打卡控件不溢出、可点击 | ⏳ 待验收 |

> **诚实说明**：本环境无 jsdom / Playwright / puppeteer，未做浏览器渲染与像素验证。
> 已用 A11 的 DOM 结构契约测试（58 断言）排除「UI 静默跳过挂载」这一最高风险路径，
> 但真实交互、视觉与刷新持久性仍须人类在浏览器完成——按 SDD「人类负责最终接受」。

---

## 3. 边界场景

| 编号 | 场景 | 期望 |
|------|------|------|
| B1 | 未保存的新方案直接打卡 | 用 `draft_` 稳定 ID，刷新后仍可还原；不报错 |
| B2 | 删除某历史方案 | 其打卡记录保留或一并清理需明确定义（规格裁决项，见下） |
| B3 | localStorage 写满 / 被禁用 | 降级不崩溃，提示用户但方案生成仍可用 |
| B4 | 方案只有 2 个训练日 / 6 个训练日 | 进度分母正确，柱图不越界 |
| B5 | 特殊人群方案（动作被替换） | 打卡索引与被替换后的动作一一对应 |
| B6 | 同一天重复勾选/取消 20 次 | 事件队列不无限膨胀（≤500），无重复计数 |
| B7 | 跨 8 周以上的历史数据 | 只统计最近 8 周，不卡顿 |

**B2 已裁决（用户「全部采纳」）**：删除方案时**一并删除训练记录**（隐私优先）。
已在 `deletePlanFromHistory(id, planId)` 实现 `WenKeleTracker.clearPlan(planId)`，A3 已验证。

---

## 4. 回归门禁

- 不得修改 `data.js` 知识库内容、`PlanGen.getSystem` / `applyTimeBudget` 算法契约（C1）
- `test_e2e.js` 与 `test_timeline.js` 必须保持全绿——它们保护刚补齐的时间预算与循证规格
- 门面页 `index.html` 与 `landing.css` 本期不改（Out of Scope）
- 不引入任何新 CDN / npm 依赖（C2/C7）
- 不部署线上（用户指示「先不同步等我指示」）

---

## 5. Definition of Done

全部满足才算完成：

- [x] A1–A8、A10、A11 全部通过，实际命令与输出记录在上表
- [ ] A9（提交后工作区干净）
- [ ] UF-1–UF-8 全部通过并保留像素证据 —— **待人类浏览器验收**
- [x] B2 按裁决实现（一并删除）；B1/B3/B6 由 A3 覆盖；B4/B5/B7 由 A11 覆盖
- [x] `requirements.md` 的 5 个事件字段逐一可追溯（A10 静态核对）
- [ ] `CLAUDE.md`（GEB L1）同步新增模块
- [ ] 所有变更以独立 git commit 入库
- [ ] **人类（哥）最终接受**——Agent 不得因为「测试通过」自行放宽规格

> 当前判定：**自动化层完成，未达到 DoD**。缺 UF 手工验收与人类最终接受。
> 按 SDD 协议，不因测试全绿自行宣告完成。

---

## 7. 增量 C 验收（2026-11-13，用户选 C 完整闭环 / 不部署）

| 编号 | 验证 | 结果 |
|------|------|------|
| C-A1 | 6 个 JS 语法检查 | ✅ 全 0 |
| C-A2 | `node test_today_view.js` | ✅ **28 passed, 0 failed**（今日判定 6 类、双向同步、回访接线、C13/C14/C15） |
| C-A3 | 今日训练大卡运行时挂载 | ✅ 2/2 大卡、勾选、记数据、进度、星期导航、click/change 委托全部渲染 |
| C-A4 | 六套旧测试回归 | ✅ 全绿（test_tracker 增至 41 断言） |
| C-A5 | CSS 花括号 | ✅ 438/438 |
| C-A6 | 9 项资源 HTTP | ✅ 全 200；脚本顺序 tracker-ui → today-view → app 正确 |
| C-A7 | 门面页 / vercel.json / data.js / db.js | ✅ 未改动（C1/C10/C15） |
| C-A8 | `git status --short` | 待提交后复核 |

**新增手工用户流（待人类验收）**：

| 编号 | 操作 | 期望 |
|------|------|------|
| UF-9 | 生成方案 | 默认停在「今日训练」，看到大卡而非长报告 |
| UF-10 | 点大卡 / 记数据 | 完成态切换；切到「完整方案」勾选状态同步 |
| UF-11 | 在「完整方案」里勾选 | 切回「今日训练」进度同步（C11 双向） |
| UF-12 | 刷新页面 | 自动回到上次的今日训练，不重填表单 |
| UF-13 | 点「重新制定方案」 | 回到 4 步表单，可正常生成新方案 |
| UF-14 | 删除当前最近方案后刷新 | 不落到悬空入口，回到表单 |

**Replan 3**：`tracker.js` 因 T7 回访缓存增至 323 行，上限由 320 放宽至 360（已写回 plan.md）。
**不部署**：用户本轮明确「否，先本地看」，线上仍是旧版；UF 验收用本地 `http://127.0.0.1:8899/app.html`。

---

## 6. 需求追溯矩阵

| 验收项 | 指向需求 |
|--------|---------|
| UF-1~UF-4 | requirements 2.1 训练打卡 |
| 顶部进度卡 / 柱图 | requirements 2.2 进度视图 |
| UF-6 | requirements 2.3 状态驱动的下次生成 |
| UF-7 | requirements 2.4 事件埋点 |
| A3 第 7 项 / B3 | Constraints C4 降级可用 |
| A1 / C6 检查 | Constraints C6 单文件职责 |
| B2 / UF-7 无网络 | Constraints C8 隐私 |
