# 内容精简与混合动作 — 实施计划（已完成）

- T1 删 rationale「为什么这样安排频率与分化」+ system-note 解释文字 ✅
- T2 依据与安全卡从渲染移除（数据保留 r，可追溯性不丢）✅
- T3 mixed 场景生成层附 variants（只加字段不改动主动作，旧场景零影响）✅
- T4 动作渲染：mixed 斜杠合并「居家 / 健身房」+ 详情箭头展开 teach（原生 details）✅
- T5 分区改 `<details open>` 可点收起（3 组）✅
- T6 免责声明去底色边框，纯文字 ✅
- T7 test_content_simplify.js(24断言) + 23 套全绿 + CSS 630/630 ✅

## Replan
最初在 push() 里加 variants，但发现「整合/循环/HIIT」等分支直接 push 不经 push() →
撤销改为在 return 前统一回填（按 group 找 counterpart），覆盖所有分支且旧场景零影响。
测试随规格更新：test_mount_contract / test_ui_layout 的「依据卡存在/4分区」断言
改为「依据隐藏/3分区」——规格变更先于测试，符合 SDD。

## 需求 4 的关键
用户说「居家与健身房选项」= scenario='mixed'（原标签「混合」）。此前 mixed 只用 gym 动作，
现在真正合并显示：居家版 / 健身房版，中间斜杠。详情箭头展开 warmup/节奏/常见错误/进阶。
