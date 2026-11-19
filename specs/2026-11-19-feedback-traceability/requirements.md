# 反馈可追溯 — 功能契约

> 状态：**已批准（2026-11-19 用户「继续找问题优化修改」），正在实现**。

## 1. Why — 已实证漏洞

对抗测试：`recordFeedback()` 三次产出三条完全相同的记录——
只有固定理由「用户标记不准确」，**没有绑定被评的那条解读**。
后果：eval 候选池拿到反馈后，无法复现"当时 AI 说了什么"，
数据飞轮断在"反馈→标注"这一环。面试官问"用户说不准，你怎么定位问题"会答不上。

## 2. What

### 2.1 反馈携带解读指纹

`recordFeedback(payload)` 扩展可选字段：
- `outputHash`：被评解读三段文本的确定性 hash（djb2 变体，不存原文）
- `source`：`local` / `cloud`
- `variant`：0/1/2（哪个角度）
- `at`、`reason`：已有

**不存原文**的理由：隐私最小化 + localStorage 容量；hash 足以复现定位
（同一 context + variant 可重新生成原文）。

### 2.2 去抖动限流

同一 `outputHash` 在 60 秒内只记一次（防误触/刷屏污染 eval 池）。

### 2.3 可读的 eval 候选

`exportEvalCandidates()` 输出带 `outputHash/source/variant`，
让人能按"哪类解读被标不准"聚类分析，而不是一堆无差别理由。

## 3. Constraints
- C1 不碰规则引擎/校验/模板；C2 指纹用确定性 hash，不存原文、不含 PII
- C3 不新增依赖；C4 现有 feedback 调用兼容（字段可选）
- C5 全量测试全绿；C6 不部署

## 4. Tasks
T1 hash 工具 + 扩展 recordFeedback → T2 去抖限流 → T3 exportEvalCandidates 带元数据 → T4 测试 → T5 文档。

## 5. 决策
**为什么不存原文**：解读由 context+variant 确定性生成，存 hash 已能复现；
存原文既占空间又可能含敏感信息。这是隐私最小化的产品判断。
