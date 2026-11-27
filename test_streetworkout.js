// 街健状态层门禁（specs/2026-11-27-bodyweight-street-workout T2）
// [INPUT]: streetworkout.js + 模拟 localStorage/tracker记录
// [OUTPUT]: 独立段位 / 前置关卡 / 幂等解锁 / 达标判定 / 自适应衔接 / 导入导出
// [POS]: 街健状态层门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const LS = {
  _s: {}, blocked: false,
  getItem(k) { return this._s[k] ?? null; },
  setItem(k, v) { if (this.blocked) throw new Error('Quota'); this._s[k] = String(v); }
};
const ctx = { console: { log(){} }, Date, Math, JSON, Object, Array, Number, String, localStorage: LS };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('street-adaptive.js','utf8') + ';this.A=WenKeleStreetAdaptive;', ctx);
vm.runInContext(fs.readFileSync('streetworkout.js','utf8') + ';this.S=WenKeleStreet;', ctx);
const S = ctx.S, A = ctx.A;

console.log('=== 1. 独立段位（不碰ability）===');
assert(S.KEY === 'wenkele_street_state', '独立存储KEY');
assert(!/wenkele_ability|ability\./.test(fs.readFileSync('streetworkout.js','utf8')), '不引用ability');
assert(S.getTier().tier === 'E', '初始E级');
assert(S.TIER_STEPS.length === 6, 'E-S六级');

console.log('=== 2. 前置关卡 ===');
assert(S.meetsPrereq('front-lever', {pullups:12}).ok === true, '前水平引体12达标');
assert(S.meetsPrereq('front-lever', {pullups:10}).ok === false, '前水平引体10不达标');
assert(S.meetsPrereq('planche', {pushups:25}).ok === true, '俄挺俯卧撑25达标');
assert(S.meetsPrereq('one-arm-pullup', {pullups:19}).ok === false, '单臂引体19不达标');
assert(S.meetsPrereq('human-flag', {pullups:15}).src.includes('北京'), '顺风旗前置有来源');
assert(S.meetsPrereq('unknown-action', {}).ok === true, '非神技默认可练');

console.log('=== 3. 幂等解锁 ===');
LS._s = {};
assert(S.unlock('front-lever', 0) === true, '首次解锁成功');
assert(S.unlock('front-lever', 0) === false, '重复解锁不新增');
assert(S.isUnlocked('front-lever', 0) === true, '查询已解锁');
assert(S.unlock('front-lever', 2) === true, '跳阶可解锁（测试）');
assert(S.getUnlocked('front-lever').join(',') === '0,2', '解锁列表有序');

console.log('=== 4. 段位推进 ===');
LS._s = {};
for (let i = 0; i < 5; i++) S.unlock('k' + i, 0);
assert(S.getTier().tier === 'D', '解锁5个→D级');
for (let i = 5; i < 12; i++) S.unlock('k' + i, 0);
assert(S.getTier().tier === 'C', '解锁12个→C级');

console.log('=== 5. 达标判定（接tracker打卡）===');
assert(S.checkRepStandard({sets:3, reps:'8'}, {sets:3, reps:8}) === true, '3组×8达标');
assert(S.checkRepStandard({sets:2, reps:'8'}, {sets:3, reps:8}) === false, '2组不达标');
assert(S.checkRepStandard({sets:3, reps:'6-8'}, {sets:3, reps:8}) === false, '下限6<8不达标(保守)');
assert(S.checkRepStandard({sets:4, reps:'10'}, {sets:3, reps:8}) === true, '超额达标');
assert(S.checkHoldStandard({holdSec:15}, {sec:10}) === true, '静止15秒达标');
assert(S.checkHoldStandard({holdSec:8}, {sec:10}) === false, '静止8秒不达标');
const recs = { days: { 0: { 0: {done:true, sets:3, reps:'8', actionKey:'front-lever'} } } };
assert(S.checkFromRecords(recs, 'front-lever', 0, {sets:3, reps:8}) === true, '从记录判定达标');
assert(S.checkFromRecords(recs, 'planche', 0, {sets:3, reps:8}) === false, '不同技能不误判');

console.log('=== 6. 变形留级（不掉级）===');
const before = S.getUnlocked('front-lever').length;
S.markStruggle('front-lever', 0, '动作变形');
assert(S.getUnlocked('front-lever').length === before, '标记变形不撤销已解锁');

console.log('=== 7. 自适应衔接 ===');
const adapt = S.adapt({ pain: true });
assert(adapt.rule.key === 'pain', '疼痛→停止');
assert(adapt.explain.includes('疼痛'), '原因可见');
const adapt2 = S.adapt({ allDone: true });
assert(adapt2.rule.key === 'advance', '全达标→进阶');

console.log('=== 8. 存储降级与导入导出 ===');
LS.blocked = true;
let threw = false;
try { S.unlock('mem-only', 0); } catch (e) { threw = true; }
assert(!threw, '配额超限不崩');
assert(S.isUnlocked('mem-only', 0), '内存兜底可见');
LS.blocked = false;
const exp = S.exportData();
assert(exp && exp.unlocked, '导出含解锁数据');
assert(S.importData({ unlocked: { imported: [0] } }) === true, '导入成功');
assert(S.isUnlocked('imported', 0), '导入数据可见');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
