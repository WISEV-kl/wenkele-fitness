# 合拢圆环激励 — 实施计划（已完成）

哥「好」同意补圆环级激励 + 橙色语义化。锚定定位：循证·新手·工具·面试作品。

T1 今日大卡圆环 ✅ — today-view._ringHTML(done, total) 单环 SVG，
  替换原 tv-progress 数字；dashoffset 画进度；复用 doneCount/list.length 零新数据源
T2 合拢仪式 + 橙语义 ✅ — 未满亮绿弧(#a7f3d0 深绿底可辨)、合拢转橙(var(--accent))
  + 对勾 + ringPop 回弹；橙色正式定义为"行动/奖励"色
T3 测试 ✅ — test_ring_reward.js(20断言)：单环非三环、合拢转橙、无 Apple 红绿青、
  数据复用、无障碍降级；端到端探针：勾选→合拢→取消→回退全通过
T4 浏览器预览 ✅ — 本地 8899

关键约束遵守：Apple HIG 禁止三环红绿青挪用于其它 KPI → 只做单环、用品牌绿+橙，
不碰 #FA114F/#92E82A/#1EE4E1（测试专门断言）。
