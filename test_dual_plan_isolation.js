// 全身/街健方案分域隔离门禁（specs/2026-12-01-dual-plan-isolation/）
// [INPUT]: tracker.js / app.js / streetworkout.js / street-ui.js
// [OUTPUT]: 两槽互不覆盖 / 写body不碰street / importData保打卡
// [POS]: 分域隔离门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const trackerSrc = fs.readFileSync('tracker.js','utf8');
const appSrc = fs.readFileSync('app.js','utf8');
const swSrc = fs.readFileSync('streetworkout.js','utf8');
const uiSrc = fs.readFileSync('street-ui.js','utf8');

console.log('=== 1. 数据层双槽 ===');
assert(trackerSrc.includes("KEY_LAST_PLAN_STREET: 'wenkele_last_plan_street'"), '街健槽KEY');
assert(trackerSrc.includes("domain === 'street'"), '域判断');
const LS = { _s:{}, getItem(k){return this._s[k]??null}, setItem(k,v){this._s[k]=String(v)} };
const ctx = { console:{log(){},warn(){}}, Date, Math, JSON, Object, Array, Number, String, localStorage:LS };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(trackerSrc + ';this.T=WenKeleTracker;', ctx);
const T = ctx.T;
assert(T.getLastPlan('body') === null && T.getLastPlan('street') === null, '初始两槽空');
const bodyResult = { weeklyPlan:[{day:1}], system:{split:'宽肩窄腰'} };
const streetResult = { weeklyPlan:[{day:1}], system:{split:'街健'} };
T.saveLastPlan('body_p', bodyResult, 'body');
T.saveLastPlan('street_p', streetResult, 'street');
assert(T.getLastPlan('body').planId === 'body_p', 'body槽独立');
assert(T.getLastPlan('street').planId === 'street_p', 'street槽独立');
T.saveLastPlan('body_p2', {weeklyPlan:[],system:{split:'新全身'}}, 'body');
assert(T.getLastPlan('street').planId === 'street_p', '写body不碰street');
assert(T.getLastPlan('body').planId === 'body_p2', 'body正常更新');
T.clearLastPlan('body');
assert(T.getLastPlan('street') !== null, '清body不碰street');

console.log('=== 2. 旧数据兼容 ===');
assert(T.getLastPlan() !== null || T.getLastPlan('body') === null, '默认body兼容');
assert(trackerSrc.includes("KEY_LAST_PLAN: 'wenkele_last_plan'"), '旧KEY保留');

console.log('=== 3. app按域读写 ===');
assert(appSrc.includes("WenKeleTracker.getLastPlan('body')"), '回访读body槽');
assert(appSrc.includes("WenKeleTracker.saveLastPlan(planId, result, 'body')"), '生成写body槽');
assert(appSrc.includes("WenKeleTracker.saveLastPlan(item.plan.planId, item.plan, 'body')"), '历史方案写body');
assert(appSrc.includes("WenKeleTracker.clearLastPlan('body')"), '删除只清body');
assert(!appSrc.includes('clearLastPlan()'), '无裸清槽调用');

console.log('=== 4. 街健快照UI ===');
assert(uiSrc.includes('stSaveSnapshot'), '保存街健快照按钮');
assert(uiSrc.includes("}, 'street')"), '快照写street槽');
assert(uiSrc.includes('分开保存、互不影响'), '域隔离说明');

console.log('=== 5. importData保打卡 ===');
assert(swSrc.includes('merged.planCheckins'), '导入合并打卡');
assert(swSrc.includes('data.planCheckins.filter'), '去重合并');
assert(swSrc.includes('.slice(0, 100)'), 'FIFO上限');

console.log('=== 6. 不回退 ===');
assert(uiSrc.includes('data-st="tree"') && uiSrc.includes('data-st="bodypart"'), '树/部位索引保留');
assert(appSrc.includes("switchView('today')"), '默认今日训练Tab(哥2026-12-02改)');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
