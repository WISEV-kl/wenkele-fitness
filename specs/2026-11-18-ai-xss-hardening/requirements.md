# AI 输出 XSS 加固 — 功能契约

> 状态：**已批准（2026-11-18 用户「继续优化找漏洞」），正在实现**。

## 1. Why — 已实证漏洞

对抗测试：`<img src=x onerror=alert(1)>`、`<script>`、`javascript:`、`<iframe>` 全部通过 `validate()`，
而 `app.js:901` 用 `innerHTML` 渲染这些字段。**这是可直接执行的 XSS**。

AI PM 面试中，安全是"responsible AI"的核心追问。宣称"原文绝不进 DOM"却没做转义，是硬伤。

## 2. What

### 2.1 校验层拒绝（第一道）

- `DANGER_PATTERNS`：`<\s*script`、`<\s*img`、`onerror\s*=`、`on\w+\s*=`、`javascript:`、
  `<\s*iframe`、`<\s*svg`、`<\s*object`、`<\s*embed`、`data:text/html`、`expression(`
- 归一化后检测（防空格/大小写变形），命中即整条降级

### 2.2 渲染层转义（纵深防御，第二道）

- 新增 `WenKeleAICoach.escapeHTML(text)`：`& < > " ' \`` 转义
- `app.js` 渲染 `t.observation/reason/adjustment` 时统一过 `escapeHTML`
- **即使校验层漏了，也不会执行**（这是关键原则：不依赖单一防线）

### 2.3 降级链恢复

- 发现：恶意 `actionNames` 会导致 `localExplain()` 返回 null（校验拒绝自己的输出）
- 修：`localExplain` 的模板不使用 context 里的动作名/体系名做原文拼接时，
  对这些字段先做 `sanitizeText()`（去除标签/危险字符），保证降级链始终有输出

## 3. Constraints

- C1 不碰规则引擎；C2 转义只作用于渲染，不改存储原文
- C3 不新增依赖；C4 误伤率 0（正常文案含 `<`、`>` 数学符号如 "3<5" 不应误杀）
- C5 全量测试 + 对抗 XSS 用例全绿

## 4. Tasks
T1 校验层 DANGER_PATTERNS → T2 escapeHTML + app.js 接线 → T3 降级链恢复 → T4 对抗测试 → T5 文档。

## 5. 决策
纵深防御原则：**校验层是"意愿"，转义层是"保险"**。AI PM 面试要能讲清
"为什么不能只靠 prompt 或只靠输出过滤"——因为任何单一防线都可能失效。
