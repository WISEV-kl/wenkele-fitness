# 全身/街健方案分域隔离（已完成）

哥：点旧全身方案→重新生成→街健方案被重置。两问定案：进度和计划都被冲+各自独立方案槽。

T1 tracker双槽 ✅ KEY_LAST_PLAN(body旧KEY兼容)/KEY_LAST_PLAN_STREET(新)，
  save/get/clearLastPlan(planId,result,domain)；默认body零破坏
T2 app按域 ✅ 生成/回访/历史/删除全写body槽，不碰street槽
T3 街健快照 ✅ UI「保存街健快照」按钮写street槽 + 域隔离说明
T4 顺手修 ✅ streetworkout.importData 漏合并planCheckins（备份恢复丢打卡）
T5 测试 ✅ test_dual_plan_isolation.js(23断言)、端到端场景复现(重新生成只换body，
  street槽+进度+打卡+练习全不动)、全量绿、CSS 1120/1120

未部署说明：哥线上遇bug，修完需部署让他验证。
