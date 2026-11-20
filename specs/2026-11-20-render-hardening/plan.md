# 历史方案渲染加固 — 实施计划（已完成）

- T1 模块级 esc()：system.split / bmiCat.label+color / 标签字段转义 ✅
- T2 renderResult + buildResultHTML 双入口调用 normalizeResult（幂等）✅
- T3 结构守卫用「递归合并到安全骨架」——KISS/DRY ✅
- T4 test_render_hardening.js(9断言)：XSS不进HTML/损坏不崩/正常逐字不变/幂等 ✅

## Replan（关键，体现熵减）
最初逐字段补 nutrition 缺失（calDesc/protein/fat/carb/...），越补越多、仍不断崩新字段
（meals/supplements/hydration）——打地鼠式脆弱，违反 KISS/DRY。
**推翻重来**：改为 mergeSafe(got, safe) 递归合并到完整安全骨架（骨架从 FITNESS_DATA 派生），
20+ 行 if 缩成 5 行递归。全部攻击挡住、正常 HTML 逐字一致、幂等。
教训：遇到「越补越多」立即停手换范式，别在错误道路上优化。
