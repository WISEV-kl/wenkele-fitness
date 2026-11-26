# 三处 UX 修复 — 验收

| 项 | 结果 |
|---|---|
| node test_three_ux_fixes.js | ✅ 25 passed |
| 全量测试（33 套） | ✅ 全绿 |
| CSS 平衡 / 死规则 | ✅ 761/761，share-box/btn-share 残留 0 |
| 功能零删减 | ✅ 7 个关键 id 保留 |
| F1 复制功能 | ✅ copyShareText 依赖的 shareText 保留 |
| F2 图解覆盖 | ✅ 49/49 动作有 cue/teach/progress |
| F3 滚动 | ✅ switchView 无 scrollTo；renderResult 回顶保留 |

诚实边界：F2 是文字图解非视频演示，明确标注；真视频需外部资源（哥提供/授权后另立规格）。

需哥浏览器验收：信息栏是否完整显示、复制按钮是否够小、点"要点"是否看懂动作、
切 tab 是否不再跳顶。未部署。
