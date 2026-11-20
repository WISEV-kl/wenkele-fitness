// 存储韧性：隐私模式/配额超限不崩溃（audit 发现 db.js getUserId/deletePlan 裸写）
// [INPUT]: 模拟抛 QuotaExceededError 的 localStorage
// [OUTPUT]: 所有存储入口不抛异常，返回明确失败或内存兜底
// [POS]: 存储边界门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
  style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '', value: '',
  querySelectorAll() { return []; }, querySelector() { return null; }, setAttribute() {},
  scrollIntoView() {}, closest() { return null; }, focus() {} };
const els = {};
const quotaLS = {
  _s: {}, blocked: false,
  getItem(k) { return this._s[k] ?? null; },
  setItem(k, v) {
    if (this.blocked) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
    this._s[k] = String(v);
  },
  removeItem(k) { delete this._s[k]; }
};
const ctx = { console, Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite,
  parseFloat, parseInt, Promise, setTimeout, clearTimeout, showToast() {}, crypto: require('crypto').webcrypto,
  localStorage: quotaLS, sessionStorage: { getItem: () => null, setItem() {} },
  document: { getElementById(id) { return els[id] || (els[id] = { ...stub, id }); }, querySelectorAll() { return []; },
    querySelector() { return null; }, addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} } },
  window: { scrollTo() {} } };
ctx.globalThis = ctx; vm.createContext(ctx);
['data.js','tracker.js','db.js','body-goal.js','training-focus.js','ability.js','audit-followup.js',
 'ai-runtime.js','ai-grounding.js','ai-templates.js','ai-feedback.js','ai-coach.js','today-view.js','app.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f,'utf8') + (f==='app.js'?'\n;this.DB=WenKeleDB;this.T=WenKeleTracker;this.AI=WenKeleAICoach;this.AF=WenKeleAuditFollowup;':''), ctx));
const DB = ctx.DB, AI = ctx.AI, AF = ctx.AF;

console.log('=== 1. 配额超限：各写入入口不抛 ===');
quotaLS.blocked = true;
const cases = [
  ['getUserId 内存兜底', () => DB.getUserId()],
  ['savePlan', () => DB.savePlan({ planId:'p1', summary:{}, plan:{} })],
  ['deletePlan', () => DB.deletePlan('local_x')],
  ['AI 反馈', () => AI.recordFeedback({ reason:'不准', output:'{}' })],
  ['草稿', () => AF.saveDraft({ age: 28 })]
];
for (const [name, fn] of cases) {
  let threw = null;
  try { fn(); } catch (e) { threw = e; }
  assert(!threw, `${name} 不抛异常${threw ? '（' + threw.message + '）' : ''}`);
}
// getUserId 应返回内存 ID 而非 undefined
const uid = DB.getUserId();
assert(typeof uid === 'string' && uid.startsWith('wk_'), '配额超限时 getUserId 返回稳定内存 ID');
assert(DB.getUserId() === uid, '内存 ID 稳定（多次调用一致）');
quotaLS.blocked = false;

console.log('=== 2. 并发与上限 ===');
quotaLS._s = {};
for (let i = 0; i < 5; i++) AI.recordFeedback({ reason:'R'+i, output:'t'+i });
assert(AI.readFeedback().length === 5, '连续写入不丢数据');
for (let i = 0; i < 150; i++) AI.recordFeedback({ reason:'B'+i, output:'b'+i });
assert(AI.readFeedback().length <= 100, '反馈池上限 100 生效');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
