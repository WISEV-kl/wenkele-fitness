// PM 验收迭代三问题回归（specs/2026-11-22-pm-qa-iteration/）
// [INPUT]: 真实生成 + 重新生成 + mixed 方案序列化 + 边界清洗
// [OUTPUT]: 保存不崩 / 重新生成有差异且 planId 隔离 / 校验与清洗边界一致
// [POS]: PM 用户旅程门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
  style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', value: '',
  querySelectorAll() { return []; }, querySelector() { return null; }, setAttribute() {},
  scrollIntoView() {}, closest() { return null; }, focus() {} };
const els = {};
const ctx = { console: { log() {}, warn() {} }, Date, Math, JSON, Set, Map, Array, Object, String, Number,
  isNaN, isFinite, parseFloat, parseInt, Promise, setTimeout, clearTimeout, showToast(m) { ctx.__toast = m; },
  crypto: require('crypto').webcrypto,
  localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
  sessionStorage: { getItem: () => null, setItem() {} },
  document: { getElementById(id) { return els[id] || (els[id] = { ...stub, id }); }, querySelectorAll() { return []; },
    querySelector() { return null; }, addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} } },
  window: { scrollTo() {} }, navigator: { clipboard: { writeText: () => Promise.resolve() } } };
ctx.globalThis = ctx; vm.createContext(ctx);
['data.js','tracker.js','db.js','body-goal.js','training-focus.js','ability.js','audit-followup.js',
 'ai-runtime.js','ai-grounding.js','ai-templates.js','ai-feedback.js','ai-coach.js','ability-ui.js',
 'ability-report.js','recommendation-ui.js','today-view.js','tracker-ui.js','app.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8') + (f === 'app.js' ? '\n;this.APP=FitnessApp;this.LIMITS=FIELD_LIMITS;' : ''), ctx));
const A = ctx.APP, L = ctx.LIMITS;
const form = () => ({ gender: 'male', age: 28, heightCm: 175, weightKg: 70, goal: 'muscle',
  experience: 'novice', scenario: 'mixed', daysPerWeek: 3, activity: '1.55',
  specialCondition: 'none', trainingFocus: 'auto' });

console.log('=== P0-A：mixed 方案可序列化（保存不崩）===');
A.state.form = form(); A.generate(false);
let jsonOK = true;
try { JSON.stringify(A.state.currentResult); } catch (e) { jsonOK = false; }
assert(jsonOK, 'JSON.stringify(mixed 方案) 不抛循环引用');

console.log('=== P0-B：重新生成是真动作 ===');
A.state.form = form(); A.generate(false);
const html1 = A.buildResultHTML(A.state.currentResult), id1 = A.state.currentResult.planId;
A.generate(true);
const html2 = A.buildResultHTML(A.state.currentResult), id2 = A.state.currentResult.planId;
assert(html1 !== html2, '重新生成后方案 HTML 有变化');
assert(id1 !== id2, '重新生成后 planId 不同（打卡不串台）');
A.generate(true);
assert(A.state.currentResult.planId !== id2, '连续重新生成每次都换 planId');
// 首次生成确定性（regenSeq=0 与旧行为一致）
A.state.form = form(); A.generate(false);
const firstId = A.state.currentResult.planId;
A.generate(false);
assert(A.state.currentResult.planId === firstId, '普通生成仍确定性（同输入同 planId）');

console.log('=== P1-C：边界统一 ===');
assert(L.age.min === 12 && L.age.max === 90, 'age 边界 12-90');
assert(L.heightCm.min === 100 && L.heightCm.max === 250, 'height 边界 100-250');
const html = fs.readFileSync('app.html', 'utf8');
assert(/id="age"[^>]*min="12"[^>]*max="90"/.test(html), 'HTML age input 与真源一致');
assert(/id="height"[^>]*min="100"[^>]*max="250"/.test(html), 'HTML height input 与真源一致');
A.state.form = { ...form(), age: 13 }; A.generate(false);
assert(A.state.form.age === 13, 'age=13 不再被静默篡改');

console.log('=== 场景文案 ===');
assert(!/label: '混合'/.test(fs.readFileSync('data.js', 'utf8')), 'data.js 不再用含糊的「混合」');
assert(!/>混合</.test(html), 'HTML 场景选项不再写「混合」');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
