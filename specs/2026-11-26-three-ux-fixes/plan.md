# 三处 UX 修复 — 实施计划（已完成）

哥实测提三条具体问题。

F1 结果头部 ✅ — 复制大按钮+长输入框 → 右上角小图标(share-corner，34px)；
  分享文本保留 DOM 供 copyShareText select；信息栏 flex-wrap + padding-right 防裁切；
  清理死规则（share-box/btn-share 在 HTML 删除后 CSS 残留）
F2 动作图解 ✅ — 49/49 动作有 cue/teach/progress，结构化成
  ① 热身 ② 要领(cue按句号拆步) ③ 节奏 ④ 常见错误 ⑤ 进阶标准；
  **诚实标注"文字图解非视频"，不伪造视频链接**（真视频需外部资源，待哥提供）
F3 切 tab 保持滚动 ✅ — 删 switchView 的 scrollTo；renderResult 的回顶保留
  （新方案从头看，语义不同）

验证：test_three_ux_fixes.js(25断言)、全量33套全绿、CSS 761/761、死规则0。
