# 追加：训练感受留言 + 勾选联动（2026-12-01）

哥：「现在有训练反馈，只能自己勾选，我想添加一个也可自己写一下训练感受，可以根据留言以及勾选进行动态调整」。

- 打卡表单：小备注 → 多行 textarea「训练感受」（500字）
- street-feedback.js（64行，SRP：从 street-ui 抽出，避免超800行）：
  fromCheckin 把 勾选完成率+体感+留言关键词 → street-adaptive.decide 的输入
  关键词：疼痛/麻→pain(安全最高优先)、熬夜/睡不好→lowSleep、卡住/瓶颈→noProgress、
  累/吃力→regress、轻松/顺畅→allDone；无留言时纯勾选体感
  hitWords 让"从你写的感受里识别到：疼痛"可见
- 保存打卡后自动 adapt，在 stAdaptResult 显示调整说明+识别到的关键词
- 端到端实测4种留言→停止/减量/进阶/退阶，理由带依据
- test_feedback_text.js(24断言)、全量绿、CSS 1115/1115

自我纠错：初版 allDone 判断在 partial 之后导致"全勾"误判 partial→调整顺序。
