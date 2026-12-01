# 训练计划打卡 — 功能契约

> 状态：**已批准（2026-12-01 哥指出：训练计划缺少打卡功能），实施中**。

## 1. Why
哥：「街健训练中的训练计划缺少能够打卡的功能」。
现状：技能阶梯有「记录练习」打卡（streetworkout.practice），但训练计划 Tab 的每日整套课表
只有展示，**没有任何打卡入口**——练完了无处记录，adaptive 提示"每次打卡后调整"却没打卡按钮。

## 2. What
1. **每训练日打卡按钮**：训练日卡片底部「✓ 完成今日训练」，点击弹出轻量表单：
   完成情况（全部完成/部分完成/没练）、体感（轻松/适中/吃力）、备注（可选）
2. **动作级勾选**（可选细粒度）：课表每行可点勾选，标记该动作完成，打卡时带入完成数
3. **打卡记录**：存入 streetworkout state 新字段 `planCheckins`（与 practice 并列，不覆盖）：
   `{ day, ts, status, feel, note, doneActions, totalActions }`，FIFO 上限 100
4. **打卡历史 + 连续天数**：计划页顶部显示"已打卡 N 次 · 连续 X 天"，下方列最近 5 次
5. **与自适应联动**：打卡后刷新 adaptive 提示（复用现有 feedback 区，不新造流程）

## 3. Constraints
- C1 复用现有 streetworkout 持久化（_read/_write），不新存储机制
- C2 不覆盖/破坏现有 practice 数据与 114 动作/技能树/部位索引
- C3 单文件 ≤800 行；C4 全量测试；C5 不部署

## 4. Out of Scope
- 不改训练计划生成算法（buildSession/schedule）
- 不做日历视图/图表统计（只做列表+连续天数）

## 5. Tasks
T1 streetworkout 加 planCheckins 数据方法 →
T2 计划视图加打卡按钮+动作勾选+历史 →
T3 事件绑定+CSS → T4 测试+预览。

## 6. 决策
为什么复用 streetworkout 存储：现有 practice/解锁都在这，同源同构，避免第二套存储导致数据分裂。
为什么不改 adaptive 算法：哥只要打卡功能，算法改动是相邻需求，YAGNI。
