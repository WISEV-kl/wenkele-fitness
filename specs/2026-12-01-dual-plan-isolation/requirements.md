# 全身方案 / 街健方案 分域隔离

> 状态：**已批准（2026-12-01 哥两问定案：两者都被冲 + 各自独立方案槽），实施中**。

## 1. Why
哥：「点击之前的训练然后点最上面的重新生成方案，把我街健的方案也重置了，我想让他们分开互不影响」。
根因：`WenKeleTracker.KEY_LAST_PLAN` 是**单一槽**，全身方案与街健方案共用；
加载旧方案→重新生成，表单参数被旧方案覆盖，街健 Tab 的推荐/计划跟着变。
另发现：`WenKeleStreet.importData` 合并时漏了 `planCheckins`（备份导入会丢打卡）。

## 2. What
1. **最近方案分两槽**（tracker.js）：
   - `getLastPlan(domain)` / `saveLastPlan(planId, result, domain)` / `clearLastPlan(domain)`
   - domain: `'body'`（默认，向后兼容旧槽）/ `'street'`
   - 物理 KEY：`wenkele_last_plan`（body，旧数据原样保留）/ `wenkele_last_plan_street`
2. **app.js 按当前域读写**：
   - 新增 `this.state.domain`（body | street），随 Tab 切换
   - 生成方案时写入当前域槽；回访恢复按当前域读
   - `loadPlan`（历史方案）写 body 槽（历史方案都是全身域）
   - 重新生成只影响当前域，不碰另一域
3. **街健状态保持独立**：`wenkele_street_state` 不动；修复 importData 合并 `planCheckins`
4. **不回退**：默认街健 Tab、历史方案、打卡、部位索引、树特效全保留

## 3. Constraints
- C1 向后兼容：旧 `wenkele_last_plan` 数据不丢失，body 域继续用它
- C2 不覆盖 practice/unlocked/planCheckins 数据
- C3 单文件 ≤800 行；C4 全量测试；C5 不部署（除非哥指示）

## 4. Out of Scope
- 不做街健完全独立入口（哥选"各自独立方案槽"）
- 不改生成算法/训练学真源

## 5. Tasks
T1 tracker 分槽 API → T2 app 域状态接入 → T3 importData 补 planCheckins → T4 测试+预览。

## 6. 决策
为什么 body 沿用旧 KEY：老用户的"最近方案"在旧 KEY，平移过去会丢；street 用新 KEY 隔离。
为什么 loadPlan 写 body：历史方案列表存的是全身方案（WenKeleDB.savePlan），街健方案不进那个列表。
