// 部位索引门禁（specs/2026-12-01-bodypart-index/）
// [INPUT]: street-bodyparts.js / street-ui.js / app.html / styles.css
// [OUTPUT]: 114动作全标注 / 8部位 / 多部位动作 / UI接入
// [POS]: 部位索引门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const D = require('./street-data.js');
const B = require('./street-bodyparts.js');
const ui = fs.readFileSync('street-ui.js','utf8');
const html = fs.readFileSync('app.html','utf8');
const css = fs.readFileSync('styles.css','utf8');

console.log('=== 1. 114动作全标注 ===');
const v = B.validate(D.ALL);
assert(v.total === 114, `目录114（${v.total}）`);
assert(v.mapped === 114 && v.missing.length === 0, `全标注（缺失${v.missing.length}）`);
assert(v.badPart.length === 0, '无非法部位');
assert(B.PARTS.length === 8, '8个身体部位');

console.log('=== 2. 多部位动作（哥要的）===');
const push = B.partsOf({n:'标准俯卧撑 Push-up'});
assert(push.parts.includes('chest') && push.parts.includes('shoulders') && push.parts.includes('arms'),
  '俯卧撑=胸+肩+手臂');
assert(push.basis && push.basis.length > 0, '归类依据可追溯');
assert(D.ALL.every(a => B.partsOf(a).parts.length >= 1), '每动作至少1部位');
const multi = D.ALL.filter(a => B.partsOf(a).parts.length > 1).length;
assert(multi > 50, `多部位动作${multi}个（协同肌都显示）`);

console.log('=== 3. 部位查询 ===');
B.PARTS.forEach(p => {
  const list = B.byPart(p.key, D.ALL);
  assert(list.length > 0, `${p.name} 有${list.length}个动作`);
  assert(list.every(x => x.parts.includes(p.key)), `${p.name} 筛选正确`);
});
const chest = B.byPart('chest', D.ALL);
assert(chest.some(x => x.action.n.startsWith('标准俯卧撑')), '胸包含俯卧撑');
assert(chest.some(x => x.primary), '含主练标记');

console.log('=== 4. 名字解析稳健 ===');
assert(B.keyOf('advanced 团身俄挺 Advanced tuck planche') === 'advanced 团身俄挺', 'advanced开头能解析');
assert(B.keyOf('团身 L-sit Tuck L-sit') === '团身 L-sit', '团身L-sit能解析');
assert(B.keyOf('派克俯卧撑（垫高）Elevated pike push-up') === '派克俯卧撑', '带括号能解析');

console.log('=== 5. UI接入 ===');
assert(html.includes('src="street-bodyparts.js"'), '脚本加载');
assert(ui.includes('data-st="bodypart"'), '部位索引Tab');
assert(ui.includes('_bodypartHTML'), '部位视图方法');
assert(ui.includes('data-bp="${p.key}"'), '部位按钮');
assert(ui.includes('data-bp-action'), '动作行');
assert(ui.includes("this._part = bp.dataset.bp"), '部位切换绑定');
assert(ui.includes("this._tab === 'bodypart'"), '渲染分支');
assert(ui.includes('主练') && ui.includes('协同'), '主练/协同标识');
assert(ui.includes('依据：${item.basis}'), '依据可见');

console.log('=== 6. 不回退 ===');
assert(ui.includes('data-st="tree"') && ui.includes('data-st="evidence"'), '原Tab保留');
assert(fs.readFileSync('street-tree-ui.js','utf8').includes('st-tree-start'), '树特效保留');
['.st-bp-parts','.st-bp-part','.st-bp-row','.st-bp-lv'].forEach(s =>
  assert(css.includes(s), `样式${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
