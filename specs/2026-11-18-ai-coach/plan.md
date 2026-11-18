# AI 教练解读 — 实施计划

> 依赖 `requirements.md`。用户已全权授权，按 T1→T5 逐组实现。

## T1 — AI 引擎与安全层（ai-coach.js）

**产物**：`ai-coach.js`（≤400 行）

- `buildContext(result, planId, ability)`：只提取白名单字段（统计数字、动作名列表、弱轴），**脱敏**
- `buildPrompt(context)`：结构化 JSON 输出要求；明确"只引用提供的动作与数字""不做医疗判断"
- `validate(payload, context)`：字段白名单；动作名必须在 context 白名单；医疗/承诺关键词拦截
- `localExplain(context)`：确定性三段模板（观察/原因/一个小调整），**文案标注"规则解读"**
- `explain(context, opts)`：provider 选择 + 超时（3s）+ 失败降级链；返回 `{text, source, degraded, at}`
- `recordFeedback(...)`：本地记录「不准」到 eval 候选池（只读接口供测试）

**Finish condition**：五类输入（正常/幻觉/越权/断裂/降级）全部可跑；模块 ≤400 行；无 Key 落前端。

## T2 — UI 接线

**产物**：`app.js` 结果页新增卡、`styles.css`

- 卡片：标题「AI 教练解读」+ 来源标识 + 免责声明 + 「生成/重新生成」「不准？」按钮
- 未生成时不显示内容骨架；生成中显示状态；失败降级显示"规则解读"标识
- 特殊人群不渲染整卡
- 事件委托绑定，重渲染不重复

**Finish condition**：DOM 桩验证卡片出现/隐藏逻辑、按钮接线；不显示未校验原文。

## T3 — golden set 评测

**产物**：`test_ai_coach.js`

- 按 requirements 3.1 六类用例逐条断言
- 事实一致性/越权拦截率/降级可用性/延迟四项指标实测记录
- 隐私断言：prompt payload 不含 PII

**Finish condition**：新测试全绿；十七套旧测试全绿；CSS 平衡。

## T4 — 面试叙事文档

**产物**：`INTERVIEW.md`

- 七环闭环：场景 / AI 增量 / 为何不用的地方 / 技术选型 / 幻觉交互 / 评测指标 / 失败迭代
- 一页速讲版（90 秒）+ 深挖版（每环可追 3 问）
- 可演示脚本：本地如何一步步展示 AI 层与降级链
- 诚实边界：未上线、无真实线上指标、云服务未激活

**Finish condition**：文档能独立支撑一次模拟面试；不含虚构数据。

## T5 — 收尾

- 全量测试；`CLAUDE.md` / `HANDOFF.md` / `DECISIONS.md` 同步
- 独立 commit；**不部署**

## Replan 触发
- 若校验层放过一条越权输出 → 立即修校验并补 golden set 用例
- 若 UI 冻结/重复绑定 → 先改事件委托，不放宽测试
- 若任何步骤想动规则引擎 → 停止并写回规格（C1）
