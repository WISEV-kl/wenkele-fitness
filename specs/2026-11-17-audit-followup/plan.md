# 产品审计后续 — 实施计划

> 依赖 `requirements.md`。**待哥审查放行后**按 T1→T6 逐组实现。
> T5（能力参与）涉及推翻 C3 铁律，若哥否决则跳过 T5，其余照做。

## T1 — 数据导出

**产物**：`audit-followup.js` 增 `exportData(...)`、`app.js` 结果页接线

- 组装 `{ version:1, exportedAt, plan: result, records, ability, events }`
- 读 `WenKeleTracker` / `WenKeleAbility` 的公开接口，不碰私有字段
- 原生 `Blob` + `URL.createObjectURL` + `<a download>`；文件名带日期
- 结果页「完整方案」Tab 加按钮；不常驻

**Finish condition**：DOM 桩验证 JSON 结构完整、文件名正确；无网络请求；无新依赖。

## T2 — 表单草稿

**产物**：`audit-followup.js` 增 `saveDraft/loadDraft/clearDraft`、`app.js` init 与提交接线

- `saveDraft(form)` 写 `sessionStorage`；字段白名单（只存表单字段，不存派生/结果）
- `loadDraft()` 返回对象或 null；损坏 JSON 降级为 null 不崩
- `init` 恢复后重跑 `applyDerivedGoal`；生成成功/点「重新制定」清草稿
- 提示「已恢复上次填写」（toast，不弹窗）

**Finish condition**：写入→读出逐字一致；刷新后恢复；生成后草稿已清；不污染打卡/方案存储。

## T3 — 结果页导航

**产物**：`app.js` 结果页加目录条 + 11 张卡片补 id、`styles.css` 粘性样式

- 6 项目录：今日 / 方案 / 营养 / 恢复 / 循证 / 安全
- 卡片 id 与目录锚点一一对应；`scroll-behavior: smooth`
- 移动端横向滚动；`position: sticky` 不遮挡（留 header 偏移）

**Finish condition**：DOM 桩验证目录数=6、每个锚点有对应 id；`test_mount_contract.js` 仍全绿。

## T4 — 无障碍补齐

**产物**：`app.html` + `audit-followup.js`（运行时补属性）

- 静态 HTML：所有 input 补 `aria-label` / label for；装饰图标 `aria-hidden`
- 运行时：Tab 补 `role="tablist"/"tab"/aria-selected`；进度条补 `role="progressbar"`；
  结果卡 `section` 补 `aria-labelledby`
- **零视觉改动**

**Finish condition**：DOM 桩验证每个 input 都有可读名；Tab/进度条 role 正确；
`test_mount_contract.js` 与 `test_ability_ui.js` 全绿（结构未被破坏）。

## T5 — 能力起点建议（P5，需哥确认）

**产物**：`audit-followup.js` 增 `buildStartHint(result)`、`app.js` 结果页接线

- 读 `WenKeleAbility.getAxes()`，排除 steady，取最小值轴
- 肌群映射：arm→胸/肩、back→背、leg→腿、waist→核心、cardio→有氧
- **仅当**方案 `weeklyPlan` 的动作 group 含对应肌群才显示
- 特殊人群（youth/elderly/postpartum）不显示；数据缺失不显示
- 文案禁排名/评分/循证术语

**Finish condition**：专项测试验证「有弱轴+有对应动作→显示」「无动作→不显示」
「特殊人群→不显示」「pending→不显示」；**引擎输出逐字不变**（改前后 weeklyPlan 完全相同）。

## T6 — 收尾

- 全量测试（15 套旧 + training_focus + 新测试）；CSS 平衡；资源 200
- `validation.md` 填证据；`CLAUDE.md` / `HANDOFF.md` / `DECISIONS.md` 同步
  （**显式记录 C3 铁律被 P5 有限推翻的决策**）
- 独立 commit；**不部署**

## Replan 触发
- 若草稿恢复导致 planId 漂移 → 先查字段白名单，不放宽测试
- 若无障碍属性破坏 DOM 结构契约 → 先改规格再调整
- 若 P5 被证实改变了引擎输出 → 立即回退 T5 并写回规格
