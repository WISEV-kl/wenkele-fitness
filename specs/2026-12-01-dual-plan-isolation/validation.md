# 分域隔离验收

| 项 | 结果 |
|---|---|
| node test_dual_plan_isolation.js | ✅ 23 passed |
| 全量测试 | ✅ 全绿 |
| 双槽独立 | ✅ body/street 互不覆盖，清body不碰street |
| 旧数据兼容 | ✅ body沿用 wenkele_last_plan |
| app按域 | ✅ 生成/回访/历史/删除全body |
| 街健快照 | ✅ UI按钮写street槽 + 隔离说明 |
| importData | ✅ planCheckins 合并去重 |
| 端到端 | ✅ 重新生成后街健进度/打卡/练习全在 |
| CSS | ✅ 1120/1120 |

未部署。
