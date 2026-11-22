// BodyLog 数据层契约（specs/2026-11-22-progress-tracking/）
// [INPUT]: 模拟 localStorage；体重/围度录入
// [OUTPUT]: 日期去重/边界守卫/趋势/导入合并不覆盖
// [POS]: 身体数据门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const LS = {
  _s: {}, blocked: false,
  getItem(k) { return this._s[k] ?? null; },
  setItem(k, v) { if (this.blocked) throw new Error('QuotaExceededError'); this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; }
};
const ctx = { console, Date, Math, JSON, Set, Array, Object, String, Number, isFinite, localStorage: LS };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('bodylog.js', 'utf8') + ';this.BL=WenKeleBodyLog;', ctx);
const BL = ctx.BL;

console.log('=== 1. 录入与边界 ===');
LS._s = {};
assert(BL.save({ date: '2026-11-20', weightKg: 70.5, waistCm: 82 }) === true, '正常录入成功');
assert(BL.save({ date: '2026-11-21', weightKg: 70, note: '晨起空腹' }) === true, '第二条成功');
assert(BL.save({ date: '2026-11-22', weightKg: 5 }) === false, '体重 5kg 被拒');
assert(BL.save({ date: '2026-11-22', weightKg: 500 }) === false, '体重 500kg 被拒');
assert(BL.save({ weightKg: 70 }) === false, '无日期被拒');
assert(BL.all().length === 2, '非法录入未写入');

console.log('=== 2. 同日去重（覆盖）===');
BL.save({ date: '2026-11-21', weightKg: 69.5 });
assert(BL.all().length === 2, '同日不新增');
assert(BL.all().find(e => e.date === '2026-11-21').weightKg === 69.5, '同日覆盖为新值');

console.log('=== 3. 趋势 ===');
BL.save({ date: '2026-11-22', weightKg: 68.2 });
const t = BL.trend();
assert(t.count === 3, '趋势含 3 条');
assert(t.delta === -2.3, `首末差值 -2.3 实际 ${t.delta}`);
assert(t.from === '2026-11-20' && t.to === '2026-11-22', '首末日期正确');

console.log('=== 4. 导入合并（现有优先）===');
const added = BL.importData([
  { date: '2026-11-21', weightKg: 999 },
  { date: '2026-11-23', weightKg: 68.0 },
  { date: 'bad', weightKg: 60 },
  { date: '2026-11-24' }
]);
assert(added === 1, `仅新增 1 条，实际 ${added}`);
assert(BL.all().find(e => e.date === '2026-11-21').weightKg === 69.5, '现有记录不被覆盖');
assert(BL.all().find(e => e.date === '2026-11-23').weightKg === 68, '新记录导入');

console.log('=== 5. 配额超限不崩 ===');
LS.blocked = true;
let threw = false;
try { BL.save({ date: '2026-11-25', weightKg: 67 }); } catch (e) { threw = true; }
assert(!threw, '写入超限不抛异常');
assert(BL.all().some(e => e.date === '2026-11-25'), '内存兜底本次会话可见');
LS.blocked = false;

console.log('=== 6. 删除 ===');
BL.remove('2026-11-20');
assert(!BL.all().some(e => e.date === '2026-11-20'), '删除生效');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
