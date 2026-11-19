# 反馈可追溯 — 验收（已通过）

| 项 | 结果 |
|---|---|
| `node test_ai_coach.js` | ✅ 146 passed, 0 failed |
| 18 套全绿 | ✅ |
| 反馈带解读指纹 | ✅ outputHash h_xxx，可复现定位 |
| 60 秒去抖 | ✅ 同一解读第二次记录返回 false |
| 来源/变体元数据 | ✅ eval 候选含 modelSource/variant |
| 指纹确定性 | ✅ 同内容同 hash，改字即变 |
| 隐私 | ✅ 不存解读原文 |
| 旧格式兼容 | ✅ 无指纹反馈仍可记录 |
| 模块行数 | ✅ ai-coach 367 / ai-feedback 66 |

未部署。
