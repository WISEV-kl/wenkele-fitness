# 页面合理性与视觉改造 — 实施计划（已完成）

调研：WebSearch 一手来源（Keep 吐槽/UX分析/9.0改版、NTC Pratt 设计评论、
Stormotion 健身 UX 原则、MyFitnessPal 案例、screenspo 视觉分析），提炼六原则，
对照当前页面诊断出五项高收益低风险改造（详见 requirements.md）。

D1 Tab 视觉分组 ✅ — 加 data-group（do/insight/plan）+ 分隔线，不动 DOM 结构
D2 结果页主次 ✅ — 保存置首改白底实心主按钮，重新生成降为幽灵按钮
D3 统一卡片语言 ✅ — 提取 --card-* token，ab-panel/tv-head/tv-card/pg-card 共用
  · 自我纠错：初版给三面板【容器】都套白卡，会与内部 tv-card/pg-card 形成双重边框；
    改为让【卡片本身】引用 token
D4 移动端导航 ✅ — btnNewPlan 从 tab 行移到结果页动作区（JS 按 id 绑定不受影响），
  4 tab 等宽 grid 图标竖排；新增 .btn-tertiary
D5 首屏减负 ✅ — 问卷默认折叠为一行提示条，点击展开；abDone/abSkip 保留（测试门禁）

验证：test_visual_ux.js(32断言)、全量测试全绿、CSS 690/690、本地预览 200。
