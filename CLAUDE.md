# 温可乐健身 - 全阶段科学健身私教 Web 应用

纯前端静态站（门面页 + 应用页并存，B 方案）+ Supabase 云端同步 + Vercel 部署

<directory>
fitness-coach/ - 应用根目录（无子目录，扁平结构）
</directory>

<config>
index.html - 门面页（默认入口）：全屏循环视频背景 + liquid-glass 导航/按钮 + 左下 Hero；所有 CTA 跳转 app.html
landing.css - 门面页样式：liquid-glass 渐变边框（mask 合成）、Geist 字体、响应式；与 styles.css 完全隔离
app.html - 完整应用页（4 步表单向导）：含「每周可训练天数」必填项；结果展示 + 历史方案面板
data.js - 知识库层（FITNESS_DATA）：评估/训练体系/动作库/营养/恢复/特殊人群 + timeBudget（时间预算分化表 + focusTemplates）+ evidence（循证文献库、A-D 等级、缺失证据声明）
app.js - 应用逻辑层：Calc + PlanGen（getSystem 按经验定容量 / applyTimeBudget 按天数定分化）+ NutritionGen + FitnessApp
db.js - 数据持久层：WenKeleDB，Supabase 优先、localStorage 兜底，匿名用户 ID；摘要含 days
styles.css - 应用页样式：品牌绿主题、卡片式布局、Equilibrium 呼吸首屏、证据区/时间预算样式
vercel.json - Vercel 部署配置：cleanUrls=false（保留 .html 锚点）+ 安全头 + 静态资源缓存
package.json - 项目元数据 + serve 脚本
.gitignore - 忽略依赖/构建产物/环境文件
test_data.js - 数据完整性测试（BMI/BMR/TDEE 计算验证 + 全库字段检查）
test_e2e.js - 端到端逻辑测试（3 个用户画像用例的动作生成验证）
test_timeline.js - 时间预算与循证专项测试（85 断言：天数→日程、分化表、语义分支、证据完整性）
PLAN.md - 产品化计划书（技术方案/功能路线图/部署方案决策记录）
DEPLOY.md - GitHub 推送 + Vercel 导入执行清单、验证项与已知约束
specs/2026-11-13-training-loop/ - 训练记录闭环功能契约（待审查）：requirements.md / plan.md / validation.md
</config>

法则: 极简·稳定·导航·版本精确

## 页面拓扑（B 方案）
```
/ (index.html 门面页) --CTA--> /app.html (完整应用)
```
两页并存；门面页仅负责品牌呈现与导流，应用页承载全部功能。
改动任一页面时，只需维护自身的 css；data.js/app.js/db.js 只被 app.html 引用。

## 建议生成契约（补齐规格缺口后的真源）
- **经验决定练多少**：getSystem(goal, experience, bmi) → 周容量 volume / reps / rest
- **天数决定怎么摊**：applyTimeBudget(system, goal, days) → split（仅 muscle）+ frequency + schedule
  - 循证：Schoenfeld 2018（容量相等时频率无显著差异）、ACSM 2026（每周≥2 次覆盖全肌群）
  - 分化表仅对增肌严格适用；其余目标保留各自体系名，只重排训练日
- **focus 关键词契约**：focusTemplates 的文案含「全身/推/拉/腿/深蹲/循环/HIIT/矫正/整合/补强」，
  getDayExercises 按此选动作；分支顺序必须「整体性专项目 → 局部」，且 hiit 判断用小写。
- **证据可核验**：结果页展示 A-D 等级、6 类文献出处、5 条缺失证据声明；宣传语禁用「100% 循证」。

## 外部依赖
- 背景视频（CloudFront CDN，门面页）：循环 mp4
- Geist（Google Fonts，门面页）：字体
- Supabase JS Client v2（CDN，应用页）：云端方案存储，未配置时自动降级 localStorage
- Font Awesome 6.5.1（CDN，应用页）：图标
- Noto Sans SC（Google Fonts，应用页）：字体

## Supabase 初始化
建表 SQL 见 db.js 头部注释。配置填入 db.js 的 SUPABASE_CONFIG。

## 待批准规格（SDD）
`specs/2026-11-13-training-loop/` 训练记录闭环 P0 规格，状态「待审查」。
**规格未批准前不得写实现代码**。核心约束：新增逻辑进独立 `tracker.js`（app.js 已超 800 行）、
训练记录与方案快照分离存储、保持纯静态站、Supabase 未配置时本地完整可用、不引入新 CDN。
裁决歧义 D1~D4 见 requirements.md 第 6 节，B2 见 validation.md 第 3 节。

## 测试
```
node test_data.js      # 数据完整性
node test_e2e.js       # 端到端逻辑（3 用例）
node test_timeline.js  # 时间预算 + 循证（85 断言）
python -m http.server 8899  # 本地预览，访问 / 与 /app.html
```
