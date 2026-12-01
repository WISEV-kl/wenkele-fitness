# 训练计划打卡实施（已完成）

哥：「街健训练中的训练计划缺少能够打卡的功能」。

T1 数据层 ✅ streetworkout.js：getPlanCheckins/logPlanCheckin/checkinStreak，
  独立字段planCheckins(不覆盖practice)，FIFO100；连续天数用本地日期key(修UTC跨天bug)
T2 UI ✅ 计划页顶部连续天数+累计次数；每训练日「完成打卡」按钮；动作行勾选○→✓；
  打卡表单(三状态+三体感+备注)；最近5次历史
T3 事件+CSS ✅ 勾选切换/打卡弹表单/保存刷新
T4 测试 ✅ test_plan_checkin.js(31断言)、真实渲染(3打卡按钮/23勾选/历史/连续天数)、
  全量绿、CSS 1088/1088

未部署。
