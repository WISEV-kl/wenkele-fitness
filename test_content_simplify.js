// 内容精简 6 条诉求契约（specs/2026-11-20-content-simplify/）
// [INPUT]: 三种 scenario 真实生成 + 渲染 HTML
// [OUTPUT]: rationale/依据安全隐藏、mixed 动作斜杠合并、详情箭头、免责无底色
// [POS]: UI 内容层回归门禁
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
['data.js','tracker.js','db.js','body-goal.js','training-focus.js','ability.js','audit-followup.js',
 'ai-runtime.js','ai-grounding.js','ai-templates.js','ai-feedback.js','ai-coach.js','today-view.js','app.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f,'utf8') + (f==='app.js'?'\n;this.APP=FitnessApp;':''), ctx));
const A = ctx.APP;
const mk = sc => ({ gender:'male', age:28, heightCm:175, weightKg:70, goal:'muscle',
  experience:'novice', scenario:sc, daysPerWeek:3, activity:'1.55', specialCondition:'none' });

console.log('=== 需求1/3/5/6：通用内容精简 ===');
const css = fs.readFileSync('styles.css','utf8');
assert(!/\.disclaimer[\s\S]*?background:/.test(css.slice(css.indexOf('.disclaimer {'), css.indexOf('.disclaimer {')+200)), '免责声明无底色');
assert(!/\.disclaimer[\s\S]*?border:/.test(css.slice(css.indexOf('.disclaimer {'), css.indexOf('.disclaimer {')+200)), '免责声明无边框');

const renders = {};
for (const sc of ['home_none','gym','mixed']) {
  A.state.form = mk(sc); A.generate(false);
  renders[sc] = A.buildResultHTML(A.state.currentResult);
  const h = renders[sc];
  assert(!h.includes('为什么这样安排频率与分化'), `${sc}: rationale 不给用户看`);
  assert(!h.includes('evidence-card') && !h.includes('safety-card'), `${sc}: 依据/安全隐藏`);
  assert((h.match(/class="result-group /g)||[]).length === 3, `${sc}: 3 个可折叠分区`);
  assert((h.match(/class="result-group[^"]*" open/g)||[]).length === 3, `${sc}: 分区默认展开可点收起`);
  assert((h.match(/class="exercise-expand"/g)||[]).length > 0, `${sc}: 动作详情箭头存在`);
  assert(!/NaN|undefined/.test(h), `${sc}: 无坏值`);
}

console.log('=== 需求4：mixed 才合并动作 ===');
assert((renders.mixed.match(/variant-slash/g)||[]).length > 0, 'mixed: 居家/健身房斜杠合并');
assert((renders.home_none.match(/variant-slash/g)||[]).length === 0, '居家: 不合并');
assert((renders.gym.match(/variant-slash/g)||[]).length === 0, '健身房: 不合并');
// mixed 同一动作同时含居家与健身房名
const mixed = renders.mixed;
assert(/居家|椅子深蹲|徒手/.test(mixed) && /variant-slash/.test(mixed), 'mixed 渲染含居家动作名');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
