// 三处 UX 修复契约（specs/2026-11-26-three-ux-fixes/）
// [INPUT]: app.html / app.js / recommendation-ui.js / styles.css
// [OUTPUT]: F1 复制角落化+信息栏完整 / F2 结构化图解(非假视频) / F3 切tab保持滚动
// [POS]: UX 修复门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const html = fs.readFileSync('app.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const rec = fs.readFileSync('recommendation-ui.js', 'utf8');

console.log('=== F1 复制角落化 + 信息栏完整 ===');
assert(/id="shareText"[^>]*class="share-text-hidden"/.test(html) || /class="share-text-hidden"[^>]*id="shareText"/.test(html), '分享文本视觉隐藏');
assert(html.includes('share-corner') && html.includes('copyShareText()'), '角落复制按钮+toggle 保留');
assert(/\.share-corner\s*\{[^}]*position:\s*absolute/.test(css), '复制按钮绝对定位到角落');
assert(/\.share-text-hidden\s*\{[^}]*opacity:\s*0/.test(css), '分享文本 opacity 0');
assert(/\.result-header-inner\s*\{[^}]*flex-wrap:\s*wrap/.test(css), '信息栏 flex-wrap 防裁切');
assert(/\.result-header-inner\s*\{[^}]*padding-right/.test(css), '给复制按钮留空间');
assert(/@media \(max-width: 767px\)[\s\S]*\.result-header-inner[\s\S]*padding-right:\s*0/.test(css), '窄屏有适配');

console.log('=== F2 结构化图解（非假视频）===');
assert(rec.includes('rc-step') && rec.includes('rc-guide'), '分步图解结构');
assert(rec.includes('按步骤做到位即为标准'), '图解说明');
assert(rec.includes('非视频演示'), '诚实标注非视频（不伪造）');
assert(!/https?:\/\/[^"']*\.mp4|youtube|bilibili/.test(rec), '没有伪造视频链接');
// 真实渲染验证
const ctx = { console: { log(){} }, document: {} };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('data.js','utf8') + ';' + rec + ';this.R=WenKeleRecommendationUI;this.DATA=FITNESS_DATA;', ctx);
const ex = ctx.DATA.exerciseLibrary.chest.home[0];
const guide = ctx.R.teachHTML(ex);
assert(guide.includes('rc-step-n'), '步骤编号渲染');
assert(guide.includes('热身') && guide.includes('要领'), '含热身/要领步骤');
assert(guide.includes('别踩坑'), '含常见错误提示');
assert(guide.includes('做到这样可进阶'), '含进阶标准');

console.log('=== F3 切 tab 保持滚动 ===');
const switchView = app.slice(app.indexOf('switchView(view) {'), app.indexOf('// ---- T9 回访直达 ----'));
assert(!/window\.scrollTo\s*\(/.test(switchView), 'switchView 不再强制跳顶');
assert(switchView.includes('不强制跳顶'), '有意图注释');
// renderResult 的 scrollTo 保留（新方案从头看，语义不同）——它在该函数后半段
const renderResult = app.slice(app.indexOf('renderResult(result, options)'), app.indexOf('toggleResultSection') > 0 ? app.indexOf('toggleResultSection') : app.indexOf('buildShareText'));
assert(/window\.scrollTo\(\{ top: 0/.test(renderResult), 'renderResult 回顶保留（新方案场景）');

console.log('=== 功能零删减 ===');
['shareText','btnSave','btnEdit','btnRegenerate','btnNewPlan','viewTabs','wkTodayView']
  .forEach(id => assert(html.includes(`id="${id}"`), `${id} 保留`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
