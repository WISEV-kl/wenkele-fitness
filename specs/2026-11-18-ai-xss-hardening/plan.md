# AI 输出 XSS 加固 — 实施计划

> 依赖 `requirements.md`。已实现。

## T1 校验层 DANGER_PATTERNS ✅
- script/img/iframe/svg/object/embed/link/meta/style/div… 标签 + on* 事件 + javascript: + data: + expression(
- 归一化后检测；`<img src=x>` 去空格连写也能抓
- 两次修正：首版 `\b` 边界漏掉连写 → 去边界；再收窄为已知标签白名单，`a<b` 不误伤

## T2 渲染层转义 ✅
- `escapeHTML()` 转义 `& < > " ' \``
- `app.js` 三段解读渲染前统一过 `escapeHTML`（纵深防御）

## T3 降级链恢复 ✅
- `sanitizeText()` 清洗 context 拼接字段（actionNames/focus/weakest）
- 恶意白名单不再让 localExplain 返回 null；降级链始终有输出

## T4 对抗 golden set ✅
- 2c 节：5 XSS 载荷 + 3 误伤护栏 + 2 转义断言 + 2 降级链断言
- 89 断言全绿（原 76 → +13）；18 套全绿

## T5 文档同步（进行中）
- validation 填证据；INTERVIEW.md §5 加纵深防御叙事；提交

## Replan 记录
- 与上次 guard 加固同样的教训：**安全检测要在"归一化后的文本"上跑**，
  因为攻击者用空格就能绕过精确匹配；但归一化会合并 token，正则边界也要相应放宽。
