/**
 * T-v2 门禁：细分器械匹配 + 伤病拦截 + 器械图片 + 徒手兜底
 * [INPUT]: data.js + gym-catalog-v2.js + gym-match-v2.js（vm 加载）
 * [OUTPUT]: stdout，退出码 0=通过
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

const ctx = { console: { log(){}, warn(){} } };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/data.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync(__dirname + '/gym-catalog-v2.js', 'utf8') + ';this.C = WenKeleGymCatalogV2;', ctx);
vm.runInContext(fs.readFileSync(__dirname + '/gym-match-v2.js', 'utf8') + ';this.M = WenKeleGymMatchV2;', ctx);
const M = ctx.M;
const ALL = ctx.C.ITEMS.map(i => i.key);

console.log('=== 今日计划 ===');
const plan = M.buildPlan(ALL, { injury:'无', experience:'零基础', minutes:'40' });
assert(plan.hasPlan && plan.actions.length > 0, `全器械出 ${plan.actions.length} 动作`);
assert(plan.actions.length <= 5, '40分钟≤5动作');
console.log('动作:', plan.actions.map(a => a.name).join(' / '));

console.log('\n=== 器械图片随动作返回 ===');
const withImg = plan.actions.filter(a => a.equipmentImg);
assert(withImg.length > 0, `${withImg.length} 个动作带器械图`);
assert(plan.actions.every(a => a.equipmentName && a.equipmentKey), '每动作有器械名和key');
console.log('样例:', plan.actions[0].name, '→', plan.actions[0].equipmentName);

console.log('\n=== 单器械筛选 ===');
const bench = M.buildPlan(['bench'], { injury:'无', experience:'练过', minutes:'40' });
assert(bench.actions.length === 2 && bench.actions.every(a => a.equipmentKey === 'bench'), '只勾卧推架→2个卧推动作');
const cable = M.buildPlan(['cable'], { injury:'无', experience:'练过', minutes:'40' });
assert(cable.actions.length === 3, '只勾龙门架→3动作');
console.log('卧推架:', bench.actions.map(a=>a.name).join('/'));

console.log('\n=== 伤病拦截 ===');
const knee = M.buildPlan(ALL, { injury:'膝', experience:'练过', minutes:'40' });
assert(knee.notice.includes('膝'), '提示避开膝部');
assert(!knee.actions.some(a => /深蹲|腿举|楼梯/.test(a.name)), '膝伤无深蹲/腿举/楼梯');

console.log('\n=== 旧门店 key 兼容 ===');
const legacy = M.buildPlan(['barbell','dumbbell','bodyweight','cable','machine','pullupbar'], { injury:'无', experience:'零基础', minutes:'40' });
assert(legacy.hasPlan && legacy.actions.length > 0, `旧版6类key仍能出动作（实测 ${legacy.actions.length}）`);
console.log('旧key门店:', legacy.actions.map(a=>a.name).join('/'));

console.log('\n=== 徒手兜底 ===');
const fb = M.buildPlan(['kettlebell'], { injury:'无', experience:'零基础', minutes:'40' });
assert(fb.hasPlan, '只有壶铃也有兜底动作');

console.log('\n=== 外链 ===');
assert(plan.actions.every(a => a.demoUrl.startsWith('https://search.bilibili.com/all?keyword=')), '外链格式统一');

console.log('\n' + (fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
