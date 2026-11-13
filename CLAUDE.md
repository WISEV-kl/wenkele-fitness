# 温可乐健身 - 全阶段科学健身私教 Web 应用

纯前端静态站（门面页 + 应用页并存，B 方案）+ Supabase 云端同步 + Vercel 部署

<directory>
fitness-coach/ - 应用根目录（无子目录，扁平结构）
</directory>

<config>
index.html - 门面页（默认入口）：全屏循环视频背景 + liquid-glass 导航/按钮 + 左下 Hero；所有 CTA 跳转 app.html
landing.css - 门面页样式：liquid-glass 渐变边框（mask 合成）、Geist 字体、响应式；与 styles.css 完全隔离
app.html - 完整应用页（老站，代码零改动）：4 步表单向导 + 结果展示 + 历史方案面板
data.js - 知识库层：评估/训练体系/动作库/营养/恢复/特殊人群全部静态数据（FITNESS_DATA）
app.js - 应用逻辑层：Calc 计算引擎 + PlanGen 计划生成 + NutritionGen 营养方案 + FitnessApp 控制器
db.js - 数据持久层：WenKeleDB，Supabase 优先、localStorage 兜底，匿名用户 ID
styles.css - 应用页样式：品牌绿主题、卡片式布局、Equilibrium 呼吸首屏动效
vercel.json - Vercel 部署配置：cleanUrls=false（保留 .html 锚点）+ 安全头 + 静态资源缓存
package.json - 项目元数据 + serve 脚本
.gitignore - 忽略依赖/构建产物/环境文件
test_data.js - 数据完整性测试（BMI/BMR/TDEE 计算验证 + 全库字段检查）
test_e2e.js - 端到端逻辑测试（3 个用户画像用例的动作生成验证）
PLAN.md - 产品化计划书（技术方案/功能路线图/部署方案决策记录）
DEPLOY.md - GitHub 推送 + Vercel 导入执行清单、验证项与已知约束
</config>

法则: 极简·稳定·导航·版本精确

## 页面拓扑（B 方案）
```
/ (index.html 门面页) --CTA--> /app.html (完整应用)
```
两页并存，老站 app.html 代码零改动；门面页仅负责品牌呈现与导流。
改动任一页面时，只需维护自身的 css；data.js/app.js/db.js 只被 app.html 引用。

## 外部依赖
- 背景视频（CloudFront CDN，门面页）：循环 mp4
- Geist（Google Fonts，门面页）：字体
- Supabase JS Client v2（CDN，应用页）：云端方案存储，未配置时自动降级 localStorage
- Font Awesome 6.5.1（CDN，应用页）：图标
- Noto Sans SC（Google Fonts，应用页）：字体

## Supabase 初始化
建表 SQL 见 db.js 头部注释。配置填入 db.js 的 SUPABASE_CONFIG。

## 测试
```
node test_data.js   # 数据完整性
node test_e2e.js    # 端到端逻辑（3 用例）
python -m http.server 8899  # 本地预览，访问 / 与 /app.html
```
