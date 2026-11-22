# 应用页生动化 — 实施计划（已完成）

哥反馈上一轮视觉改造"不够生动吸引人"。诊断：生动感全在门面页（landing.css 有
orbDrift/breathe/heroRise），用户天天用的应用页却是静态工具。上一轮过度执行
"克制/减负"，把视觉张力一起削掉——混淆了"信息架构清晰"与"视觉能量"两个正交维度。

V1 结果头部能量化 ✅ — 流光背景(resultFlow) + 装饰光晕复用 orb 范式 + 徽章入场(badgePop)
V2 打卡视觉奖励 ✅ — 对勾弹跳(checkPop) + 卡片脉冲(cardPulse) + streak 火焰反馈
V3 数据可视化情感化 ✅ — 趋势渐变填充 + 折线绘制(pgDraw) + 数据点/日历 hover + 数字渐变
V4 按钮卡片微交互 ✅ — 保存按钮光泽扫过(sheen) + 卡片 hover 抬起

无障碍：扩展 prefers-reduced-motion，所有新动画强制关闭（animation:none!important）。
性能：动画只用 transform/opacity/background-position，GPU 友好不触发重排。

验证：test_vitality.js(29断言)、全量测试全绿、CSS 727/727、本地预览 200。
