# 数据导入 — 功能契约

> 状态：**已批准（2026-11-22 哥「补充缺少的功能」，R4 数据所有权走查发现），正在实现**。

## 1. Why
R4 走查发现：产品有完整的**导出**（方案+打卡+能力+事件），但**没有导入**。
用户换设备、清浏览器缓存后，之前导出的备份**无法恢复**——数据所有权是半成品。
面试官点"导出"会问"那怎么导回来"——这是明显的缺失功能。

## 2. What
### 2.1 导入入口
- 在历史方案面板（"我的方案"）加「导入备份」按钮 + 隐藏 file input（accept=.json）
- 用户选择之前导出的 `wenkele-data-*.json`

### 2.2 安全校验（不可信输入）
- JSON.parse 失败 → 明确错误 toast，不崩
- 结构校验：必须有 `version` + `plan` 对象 + `plan.profile`（防误选别的文件）
- 版本不匹配 → 警告但允许（向前兼容，数据字段用 mergeSafe 守）
- XSS/注入：导入的方案走 normalizeResult + esc 渲染（复用已有防线）

### 2.3 恢复范围
- **方案**：通过 DB.savePlan 存为历史一条（新 id，不覆盖现有）
- **打卡记录**：WenKeleTracker.importData(records) 合并（不覆盖同 id 已有记录，防数据丢失）
- **能力**：WenKeleAbility.importState(ability)
- **不导入 events**（埋点数据无恢复价值，避免污染统计）

### 2.4 反馈
- 成功：toast "已导入 N 条方案，打卡记录已恢复"
- 失败：明确原因（文件损坏/格式不符/版本过旧）

## 3. Constraints
- C1 导入是**追加合并**不是覆盖——绝不删除用户现有数据
- C2 复用已有 normalizeResult/mergeSafe/DB.savePlan，不另造数据通道
- C3 文件读取用 FileReader，无新依赖
- C4 保留 25 套测试基线；C5 不部署

## 4. Tasks
T1 tracker/ability 各加 importData/importState（合并语义）→
T2 audit-followup 加 validateBackup + 文件读取 →
T3 app.js 历史面板导入按钮 + 接线 → T4 测试 → T5 文档。

## 5. 决策
**为什么合并而非覆盖**：覆盖会删用户当前数据（破坏性原则）。合并以"保留双方"为准，
打卡记录按 planId+day+ex 键，导入的不存在的键才写入。
**为什么 events 不导入**：埋点是观测数据，导入会污染行为统计口径（面试数据诚信）。
