// R4 数据导入契约（specs/2026-11-22-data-import/）
// [INPUT]: 校验器 + tracker/ability 合并导入
// [OUTPUT]: 损坏文件被拒、合并不覆盖、现有数据零损
// [POS]: 数据所有权门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const ctx = { console: { log(){}, warn(){} }, Date, Math, JSON, Set, Map, Array, Object, String, Number,
  isNaN, isFinite, parseFloat, parseInt, Promise, setTimeout, clearTimeout,
  localStorage: { _s:{}, getItem(k){return this._s[k]??null}, setItem(k,v){this._s[k]=String(v)}, removeItem(k){delete this._s[k]} } };
ctx.globalThis = ctx; vm.createContext(ctx);
['data.js','tracker.js','db.js','ability.js','audit-followup.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f,'utf8') + (f==='audit-followup.js'?';this.AF=WenKeleAuditFollowup;this.T=WenKeleTracker;this.AB=WenKeleAbility;':''), ctx));
const AF = ctx.AF, T = ctx.T, AB = ctx.AB;

console.log('=== 1. 校验器拒绝坏输入 ===');
const bad = [
  ['非 JSON', 'not json'],
  ['空对象', '{}'],
  ['缺 plan', '{"version":1}'],
  ['plan 无 profile', '{"version":1,"plan":{}}'],
  ['版本过新', '{"version":99,"plan":{"profile":{}}}']
];
bad.forEach(([name, text]) => {
  const r = AF.validateBackup(text);
  assert(r.ok === false, `${name} 被拒绝（${r.reason || ''}）`);
});
const good = '{"version":1,"plan":{"profile":{"heightCm":175}},"records":{},"ability":{}}';
assert(AF.validateBackup(good).ok === true, '合法备份被接受');

console.log('=== 2. 打卡记录合并，不覆盖 ===');
const LS = ctx.localStorage;
T.saveRecord('p1', 0, 0, { sets: 3 });
T.saveRecord('p1', 0, 1, { sets: 4 });
const before = T.getRecordPayload('p1', 0, 0);
const added = T.importRecords({
  p1: { days: { 0: { 0: { done: true, sets: 99 }, 2: { done: true, sets: 5 } } } },
  p2: { days: { 0: { 0: { done: true, sets: 2 } } } }
});
const after = T.getRecordPayload('p1', 0, 0);
assert(after.sets === before.sets, '现有记录不被导入覆盖（99 未生效）');
assert(T.getRecordPayload('p1', 0, 2).sets === 5, '新记录位被导入');
assert(T.getRecords('p2') !== null, '新方案记录被导入');
assert(added >= 2, '返回新增计数');

console.log('=== 3. 能力数据不覆盖 ===');
AB.setOnboarding({ push: 'A', squat: 'B', plank: 'C' });
assert(AB.importState({ onboarding: { push: 'D' } }) === false, '已有能力数据不被覆盖');

console.log('=== 4. 异常输入不崩 ===');
[null, undefined, [], 42, 'string', { days: 'bad' }].forEach((v, i) => {
  let threw = false;
  try { T.importRecords(v); } catch (e) { threw = true; }
  assert(!threw, `畸形输入 #${i} 不崩`);
});

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
