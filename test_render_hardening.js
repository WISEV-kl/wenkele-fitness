// 历史方案渲染加固：篡改字段不注入 XSS、损坏结构不白屏（specs/2026-11-20-render-hardening/）
// [INPUT]: 真实生成的方案 + 单字段篡改；全模块 vm 加载
// [OUTPUT]: XSS 原文不进 HTML / 安全骨架补齐 / 正常数据逐字不变 / 幂等
// [POS]: 读回路径（localStorage/Supabase）信任边界门禁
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
const files = ['data.js', 'tracker.js', 'db.js', 'body-goal.js', 'training-focus.js', 'ability.js',
  'audit-followup.js', 'ai-runtime.js', 'ai-grounding.js', 'ai-templates.js', 'ai-feedback.js',
  'ai-coach.js', 'today-view.js', 'app.js'];
for (const f of files) {
  const suffix = f === 'app.js' ? '\n;this.APP=FitnessApp;' : '';
  vm.runInContext(fs.readFileSync(f, 'utf8') + suffix, ctx);
}
const A = ctx.APP;
const base = { gender: 'male', age: 28, heightCm: 175, weightKg: 70, goal: 'muscle',
  experience: 'novice', scenario: 'home_none', daysPerWeek: 3, activity: '1.55', specialCondition: 'none' };
A.state.form = { ...base }; A.generate(false);
const good = A.state.currentResult;

console.log('=== 1. 篡改字段不注入 XSS ===');
const attacks = [
  ['planId', p => { p.planId = '"><img src=x onerror=alert(1)>'; }],
  ['system.split', p => { p.system.split = '<img src=x onerror=alert(1)>'; }],
  ['bmiCat.label', p => { p.profile.bmiCat.label = '<script>alert(1)</script>'; }]
];
for (const [name, mutate] of attacks) {
  const p = JSON.parse(JSON.stringify(good)); mutate(p);
  els.resultBody.innerHTML = '';
  A.renderResult(p);
  const html = els.resultBody.innerHTML || '';
  assert(!/<img src=x onerror|<script>alert/.test(html), `${name} 恶意标签不进 HTML`);
}

console.log('=== 2. 损坏结构不白屏 ===');
const broken = [
  ['weeklyPlan 非数组', p => { p.weeklyPlan = 'bad'; }],
  ['nutrition 空', p => { p.nutrition = {}; }],
  ['system 空', p => { p.system = {}; }],
  ['profile 空', p => { p.profile = {}; }]
];
for (const [name, mutate] of broken) {
  const p = JSON.parse(JSON.stringify(good)); mutate(p);
  let crashed = false;
  try { A.buildResultHTML(p); } catch (e) { crashed = true; }
  assert(!crashed, `${name} 不崩溃`);
}

console.log('=== 3. 正常方案逐字不变 + 幂等 ===');
const h1 = A.buildResultHTML(good);
const normalized = A.normalizeResult(good);
const h2 = A.buildResultHTML(normalized);
assert(h1 === h2, 'normalize 后 HTML 完全一致');
assert(JSON.stringify(A.normalizeResult(normalized)) === JSON.stringify(normalized), '幂等');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
