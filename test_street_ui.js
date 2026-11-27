// 街健技能树视图门禁（specs/2026-11-27-bodyweight-street-workout T3）
// [INPUT]: app.html / app.js / styles.css / street-ui.js 静态结构 + 真实渲染
// [OUTPUT]: 第5Tab接入 / 五级技能树 / 解锁态 / 阶梯+6段指导 / 自适应计划视图
// [POS]: 街健UI门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const html = fs.readFileSync('app.html','utf8');
const app = fs.readFileSync('app.js','utf8');
const css = fs.readFileSync('styles.css','utf8');
const ui = fs.readFileSync('street-ui.js','utf8');

console.log('=== 1. 第5个Tab接入 ===');
assert(html.includes('data-view="street"'), '街健Tab存在');
assert(html.includes('id="streetPanel"'), '街健容器存在');
['street-data.js','street-adaptive.js','streetworkout.js','street-ui.js'].forEach(f =>
  assert(html.includes(`src="${f}"`), `脚本 ${f} 加载`));
// 顺序：data→adaptive→workout→ui
assert(html.indexOf('street-data.js') < html.indexOf('street-adaptive.js') &&
       html.indexOf('street-adaptive.js') < html.indexOf('streetworkout.js') &&
       html.indexOf('streetworkout.js') < html.indexOf('street-ui.js'), '脚本依赖顺序正确');
assert(app.includes("'today', 'ability', 'progress', 'street', 'plan'"), 'switchView含street');
assert(app.includes('WenKeleStreetUI.mount'), 'switchView挂载街健UI');
assert(/view-street #streetPanel/.test(css) === false && css.includes('view-street #wkTodayView'), '视图显隐CSS');

console.log('=== 2. 真实渲染（E-S技能树）===');
const stub = { addEventListener(){}, classList:{ toggle(){}, add(){}, remove(){} }, innerHTML:'', style:{}, dataset:{}, setAttribute(){}, querySelectorAll(){return[];} };
const els = {};
const LS = { _s:{}, getItem(k){return this._s[k]??null;}, setItem(k,v){this._s[k]=String(v);} };
const ctx = { console:{log(){},warn(){}}, Date, Math, JSON, Object, Array, Number, String, localStorage:LS,
  showToast(){}, document:{ getElementById(id){ return els[id]||(els[id]={...stub,id}); } } };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('street-data.js','utf8'), ctx);
vm.runInContext(fs.readFileSync('street-adaptive.js','utf8'), ctx);
vm.runInContext(fs.readFileSync('streetworkout.js','utf8'), ctx);
vm.runInContext(fs.readFileSync('street-ui.js','utf8') + ';this.WenKeleStreetUI=WenKeleStreetUI;', ctx);
const U = ctx.WenKeleStreetUI;
// stub 不解析 innerHTML，预先放置 mount 会用到的子元素
els.stTier = { ...stub, id: 'stTier', innerHTML: '' };
els.stBody = { ...stub, id: 'stBody', innerHTML: '' };
els.root = { ...stub, id: 'root' };
U.mount(els.root, { pullups: 12, pushups: 25 });
const tree = els.stBody.innerHTML;
assert(tree.includes('st-lv-E') && tree.includes('st-lv-S'), 'E-S六级渲染');
assert((tree.match(/class="st-act /g)||[]).length === 114, '114动作全部渲染');
assert(tree.includes('前水平') && tree.includes('俄挺'), '点名动作在树中');
assert(els.stTier.innerHTML.includes('E 级'), '段位徽章显示');

console.log('=== 3. 展开技能详情（阶梯+6段指导）===');
U._open = 'front-lever'; U.render();
const detail = els.stBody.innerHTML;
assert(detail.includes('st-steps') && detail.includes('悬垂+肩胛激活'), '阶梯展开');
assert(detail.includes('完整前水平'), '完整前水平阶在列');
assert(detail.includes('st-guide') && detail.includes('准备') && detail.includes('常见错误'), '6段指导');
assert(detail.includes('前置未满足') || detail.includes('st-prewarn') || detail.includes('阶梯来源'), '前置/来源提示');
assert(detail.includes('3 秒干净'), '达标标准可见');

console.log('=== 4. 自适应计划视图 ===');
U._tab = 'plan'; U._open = null; U.render();
const plan = els.stBody.innerHTML;
assert(plan.includes('按肌肉恢复排期'), '恢复排期视图');
assert(plan.includes('训练日 1') && plan.includes('训练日 3'), '3个训练日');
assert(plan.includes('48h') && plan.includes('72h') && plan.includes('96h'), '恢复窗口显示');
assert(plan.includes('st-adapt') && plan.includes('疼痛'), '自适应六档显示');
assert(plan.includes('减载'), '减载周显示');
assert(plan.includes('不酸≠恢复'), 'ACSM酸痛提示');

console.log('=== 5. 样式存在 ===');
['.st-level','.st-act','.st-detail','.st-steps','.st-guide','.st-plan-day','.st-adapt-rule']
  .forEach(s => assert(css.includes(s), `样式 ${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
