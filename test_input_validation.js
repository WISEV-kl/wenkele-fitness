// 输入验证端到端：完整脚本加载 + 畸形表单不产 NaN（specs/2026-11-20-input-validation/）
// [INPUT]: 全模块 vm 加载 + 真实 generate()
// [OUTPUT]: 正常输入不变 / 畸形输入 clamp / 无 NaN 进 HTML / 幂等
// [POS]: 端到端健壮性门禁——单元测试全绿不代表浏览器点得动
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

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
const files = ['data.js', 'tracker.js', 'body-goal.js', 'training-focus.js', 'ability.js',
  'audit-followup.js', 'ai-runtime.js', 'ai-grounding.js', 'ai-templates.js', 'ai-feedback.js',
  'ai-coach.js', 'today-view.js', 'app.js'];
let loadOK = true;
for (const f of files) {
  const suffix = f === 'app.js' ? '\n;this.APP=FitnessApp;' : '';
  try { vm.runInContext(fs.readFileSync(f, 'utf8') + suffix, ctx); }
  catch (e) { loadOK = false; console.log('  加载失败', f, e.message); }
}
console.log('=== 1. 全脚本加载（无顶层异常）===');
assert(loadOK, '所有模块可加载');
assert(!!ctx.APP, 'FitnessApp 导出成功');

const A = ctx.APP;
const base = { gender: 'male', age: 28, heightCm: 175, weightKg: 70, goal: 'muscle',
  experience: 'novice', scenario: 'home_none', daysPerWeek: 3, activity: '1.55', specialCondition: 'none' };

console.log('=== 2. 正常输入结果稳定 ===');
A.state.form = { ...base }; A.generate(false);
const normal = A.state.currentResult;
const snap = `${normal.profile.bmi}|${normal.profile.bmr}|${normal.profile.tdee}|${normal.nutrition.targetCal}`;
assert(!/NaN|Infinity/.test(A.buildResultHTML(normal)), '正常输入 HTML 无坏值');
assert(normal.profile.bmi === '22.9', '正常 BMI 精确值不变（回归门禁）');

console.log('=== 3. 畸形输入不产 NaN ===');
const bad = [
  ['空字符串', { age: '', heightCm: '', weightKg: '' }],
  ['字母', { age: 'abc', heightCm: 'xyz', weightKg: 'nope' }],
  ['null', { age: null, heightCm: null, weightKg: null }],
  ['负数', { age: -5, heightCm: -175, weightKg: -70 }],
  ['极端值', { age: 999, heightCm: 9999, weightKg: 9999 }]
];
for (const [name, patch] of bad) {
  A.state.form = { ...base, ...patch };
  let crashed = false;
  try { A.generate(false); } catch (e) { crashed = true; }
  const r = A.state.currentResult;
  assert(!crashed, `${name} 不崩溃`);
  assert(r && isFinite(parseFloat(r.profile.bmi)), `${name} BMI 有限`);
  assert(isFinite(r.profile.bmr) && isFinite(r.profile.tdee), `${name} 代谢数据有限`);
  assert(isFinite(r.nutrition.targetCal), `${name} 热量有限`);
  assert(!/NaN|Infinity|undefined/.test(A.buildResultHTML(r)), `${name} HTML 无坏值`);
}

console.log('=== 4. 边界 clamp 与幂等 ===');
A.state.form = { ...base, age: 'abc' }; A.generate(false);
const first = A.state.currentResult.profile.bmi;
assert(A.state.form.age === 28, '字母年龄 → 默认值 28');
assert(A.state.form.heightCm === 175, '合法值不被篡改');
A.generate(false);
assert(A.state.currentResult.profile.bmi === first, '二次生成幂等');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
