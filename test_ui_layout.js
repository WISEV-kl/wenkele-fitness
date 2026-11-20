// UI 布局契约：方法论抽屉分离 + 完整方案 4 分区（specs/2026-11-20-ui-layout-refresh/）
// [INPUT]: app.html / app.js / styles.css 结构扫描 + 真实渲染
// [OUTPUT]: 抽屉默认收起、4 分区齐全、卡片无遗漏、锚点保留
// [POS]: UI 改造回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const html = fs.readFileSync('app.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

console.log('=== 1. 方法论抽屉分离 ===');
assert(/<details class="about-drawer" id="aboutDrawer">/.test(html), '关于抽屉存在');
assert(!/aboutDrawer[^>]*\sopen/.test(html), '默认收起（不干扰主流程）');
assert(html.indexOf('id="features"') > html.indexOf('aboutDrawer')
  && html.indexOf('id="method"') < html.indexOf('</details>'), 'features/method 在抽屉内');
assert((html.match(/data-about-link/g) || []).length === 2, '导航两个入口可展开抽屉');
assert(app.includes('drawer.open = true'), '点击导航展开抽屉');
assert(/id="(features|method)"/.test(html), '锚点保留（外部链接不破坏）');

console.log('=== 2. 完整方案分区 ===');
['group-plan', 'group-ai', 'group-life', 'group-trust'].forEach(g =>
  assert(app.includes(g), `分区 ${g} 存在`));
assert(app.includes('plan-overview'), '概览条存在');
// 所有卡片变量都进入分组拼装
const cards = ['adviceCard','startHintCard','goalCard','profileCard','weekCard','progressCard',
  'aiCoachCard','nutritionCard','recoveryCard','specialCard','substituteCard','evidenceCard','safetyCard'];
const assemble = app.slice(app.indexOf('+ group(\'fa-bolt\''));
cards.forEach(v => assert(assemble.includes(v), `卡片 ${v} 已归入分区`));

console.log('=== 3. 样式与平衡 ===');
assert(css.includes('.about-drawer') && css.includes('.result-group'), '抽屉与分区样式存在');
assert((css.match(/{/g) || []).length === (css.match(/}/g) || []).length, 'CSS 括号平衡');
assert(/\.plan-overview[\s\S]*?grid-template-columns: repeat\(4/.test(css), '概览条四列网格');
assert(/@media \(max-width: 640px\)[\s\S]*?\.plan-overview[\s\S]*?repeat\(2/.test(css), '窄屏概览降为两列');
assert(css.includes('.result-group, .plan-overview { animation: none; }'), '尊重减弱动效设置');
assert(css.includes('.group-ai .group-icon'), 'AI 分区有独立强调色');

console.log('=== 4. 真实渲染分组 ===');
const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
  style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', value: '',
  querySelectorAll() { return []; }, querySelector() { return null; }, setAttribute() {},
  scrollIntoView() {}, closest() { return null; }, focus() {} };
const els = {};
const ctx = { console, Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite,
  parseFloat, parseInt, Promise, setTimeout, clearTimeout, showToast() {}, crypto: require('crypto').webcrypto,
  localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
  sessionStorage: { getItem: () => null, setItem() {} },
  document: { getElementById(id) { return els[id] || (els[id] = { ...stub, id }); }, querySelectorAll() { return []; },
    querySelector() { return null; }, addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} } },
  window: { scrollTo() {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
['data.js','tracker.js','db.js','body-goal.js','training-focus.js','ability.js','audit-followup.js',
 'ai-runtime.js','ai-grounding.js','ai-templates.js','ai-feedback.js','ai-coach.js','today-view.js','app.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f,'utf8') + (f==='app.js'?'\n;this.APP=FitnessApp;':''), ctx));
const A = ctx.APP;
A.state.form = { gender:'male', age:28, heightCm:175, weightKg:70, goal:'muscle', experience:'novice',
  scenario:'home_none', daysPerWeek:3, activity:'1.55', specialCondition:'none' };
A.generate(false);
const out = A.buildResultHTML(A.state.currentResult);
assert((out.match(/class="result-group /g) || []).length === 4, '渲染出 4 个分区');
assert((out.match(/class="overview-item"/g) || []).length === 4, '概览条 4 项');
assert(!/NaN|undefined|Infinity/.test(out), '无坏值');
['aiCoachCard','secNutrition','secEvidence','secSafety'].forEach(id =>
  assert(out.includes(`id="${id}"`), `关键 id ${id} 保留`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
