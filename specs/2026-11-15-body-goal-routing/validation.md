# 体型方向路由 — 验收与验证证据

> 状态：**T1–T6 代码与自动化验收完成（2026-11-16 22:xx）；浏览器手工用户流与人类最终接受待完成**。
> 原则：可观察、可重复、可反驳，禁止「应该正常」。
> 本环境无 jsdom / Playwright / puppeteer，浏览器像素证据须由人类（哥）完成。
> 执行中发生 Replan 1（goal/heat 解耦）与 Replan 2（动作侧重改重排），均已写回 requirements.md。

---

## 1. 自动化验收

| 编号 | 命令 / 检查 | 期望 | 实际（2026-11-16） |
|------|------------|------|------|
| A1 | `node -c` × 9 JS | 退出码 0 | ✅ 9 JS OK |
| A2 | `node test_body_goal.js` | 取值域/双参数/BMI/planId 隔离 | ✅ **34 passed, 0 failed** |
| A3 | `node test_body_goal_ui.js` | 禁用词门禁/回访还原/旧方案兼容 | ✅ **36 passed, 0 failed** |
| A3b | `node test_body_goal_engine.js` | 四方向动作差异/heat 三分支/守卫/向后兼容 | ✅ **24 passed, 0 failed** |
| A4 | 九套旧测试 | 全绿（回归门禁 C13） | ✅ 全绿（85/41/23/58/28/47/40 + data/e2e） |
| A5 | `makePlanId` 隔离测试 | 同输入换方向 → 不同 planId | ✅ 三方向实测 `plan_e6hxyq` / `plan_1j55i2k` / `plan_o6dfsm` |
| A6 | C1 静态门禁 | 前台无「瘦某部位 / 练成某体型 / 排行榜」 | ✅ 7 个禁用词在 html/js 均 0 命中 |
| A7 | C6 静态门禁 | `getTotalSteps()` 仍返回 4；`data-step=` 仍 4 处 | ✅ 断言通过 |
| A8 | CSS 花括号平衡 | BALANCED | ✅ **487/487** |
| A9 | `curl` 本地 `/app.html` `/body-goal.js` `/data.js` | 均 200 | ✅ 全 200（服务曾掉至 000，已重启后台常驻） |
| A10 | `git status --short` | 提交后无输出 | 待本批提交后复核 |

**执行期修复的真实缺陷（均有测试断言守护）**
1. `goalLabel` 与 `buildResultHTML` 已有变量重名 → SyntaxError，改名 `bodyGoalLabel`（暂停前验证抓到）
2. 结果页硬依赖 `WenKeleBodyGoal` 导致 `test_mount_contract.js` 崩 → 产品侧 `typeof` 降级 + 测试桩补加载
3. Replan 1：`tone`/`v_taper` 派生 muscle 却要维持热量 → 解耦 goal/heat 双参数
4. Replan 2：`applyFocus` 只追加不重排，全身日四方向动作相同 → 改为高权重稳定排序＋未覆盖才追加，
   由「增肌与减脂动作应不同」断言暴露并守护

---

## 2. 手工用户流（DoD 核心）

| 编号 | 路径 / 操作 | 期望结果 | 证据 |
|------|------------|---------|------|
| UF-1 | 首次打开，未选性别 | `#bodyGoalField` 隐藏 | 截图 |
| UF-2 | Step 0 选「男」 | 页面**不出现**任何方向题；其余字段不变 | 截图 |
| UF-3 | 男 → 填完 4 步 → 生成 | 结果含肩背侧重动作（侧平举/引体/划船类）；`bodyGoal='v_taper'` | 截图＋控制台 |
| UF-4 | Step 0 选「女」 | 性别下方浮现 `减脂 / 塑形 / 增肌` 三选一，无梗、无体型标签 | 截图 |
| UF-5 | 女未选方向点下一步 | 被拦截并提示「请选择方向」 | 截图 |
| UF-6 | 女 → 减脂 → 下一步 | Step 1「训练目标」隐藏；回顾页显示派生目标而非空值 | 截图 |
| UF-7 | 女已选减脂 → 回 Step 0 改选「男」 | 方向区隐藏、内部值重置为 `v_taper`、无脏值残留 | 截图＋控制台 |
| UF-8 | 同一女生分别以「减脂」「增肌」生成两次 | planId 不同；历史两条互不串台；打卡各自独立 | 前后对比 |
| UF-9 | BMI < 18.5 且选「减脂」 | 不输出缺口热量，转维持并提示咨询专业人士 | 截图 |
| UF-10 | 保存方案 → 刷新 → 回访直达 | 方向、派生目标、表单条件块状态一致 | 前后对比 |
| UF-11 | 加载**旧**历史方案（无 bodyGoal） | 不崩、不报错，按性别兼容推导 | 截图 |
| UF-12 | 移动端 375px | 条件块与三选一不溢出、可点 | 截图 |

---

## 3. 边界场景

| 编号 | 场景 | 期望 |
|------|------|------|
| B1 | 女 → 男 → 女 反复切换 | 每次回女都需重选方向，不残留上次选择 |
| B2 | 男 → 女 后立即点下一步 | 女生方向必填生效，不沿用 `v_taper` |
| B3 | 特殊人群（青少年/孕产/慢病） | 不走 cut 缺口路径；现有 `adaptForSpecial` 仍生效 |
| B4 | `bodyGoal` 非法值 / localStorage 损坏 | 降级不崩，回退到按性别推导 |
| B5 | 旧方案 `result` 无 `bodyGoal` | `restoreLastPlan` 不抛异常 |
| B6 | 减脂路线 targetCal 低于 `minCalories` | 现有下限保护仍生效，不被新逻辑绕过 |
| B7 | 不传 `params` 调用 `getDayExercises` | 行为与旧版一致（向后兼容，旧测试保护） |

---

## 4. 回归门禁

- 九套旧测试必须全绿（保护 P0 训练闭环、增量 C 双视图、能力地图 T1–T3）
- `data.js` 知识库内容与 `PlanGen.getSystem` / `applyTimeBudget` 算法契约不改（C7）
- 不引入新 CDN / 框架 / 构建链（C9）
- 门面页 `index.html` / `landing.css` / `vercel.json` 不改（C11）
- **不部署线上**（C12）
- 前台禁用词静态门禁通过（A6）

---

## 5. Definition of Done

- [ ] A1–A10 通过，实际命令与输出记录在上表
- [ ] UF-1–UF-12 通过并保留像素证据
- [ ] B1–B7 边界无异常
- [ ] 每个验收项可追溯到 `requirements.md` 的约束或决策
- [ ] `CLAUDE.md` / `HANDOFF.md` / `DECISIONS.md` 同步（GEB 两相闭环）
- [ ] 全部变更以独立 git commit 入库
- [ ] **人类（哥）最终接受** —— Agent 不因测试全绿自行放宽规格

---

## 6. 需求追溯矩阵

| 验收项 | 指向 |
|--------|------|
| UF-1~UF-3 | requirements 2.1 男生不出现方向题、内部有值（C3） |
| UF-4~UF-6 | requirements 2.1 女生浮现三选一、2.2 目标自动派生隐藏 |
| UF-7 / B1 / B2 | requirements 2.1 性别切换清空 |
| UF-8 / A5 | requirements 2.4 makePlanId 纳入 bodyGoal（C5） |
| UF-9 / B6 | requirements 2.5 健康下限守卫 |
| UF-10 / UF-11 / B5 | requirements 2.4 回访还原与旧方案兼容 |
| A6 | C1 前台禁用词 |
| A7 | C6 4 步结构不变 |
| B7 | C4/C7 共用引擎与向后兼容 |

---

## 7. 执行前必须主动提醒用户的 3 件事
1. **8(6)** 纯本地无云端 / 分享卡边界
2. **资料检索授权**：后续若需补充一手文献
3. **上线时机**：线上仍是旧版，是否同步另行请示
