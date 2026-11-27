// 街健树状图 v2 门禁（specs/2026-11-27-street-tree-v2/）
// [INPUT]: street-tree.js / street-tree-ui.js / app.html / styles.css
// [OUTPUT]: 114节点全上树 / 根在下冠在上 / 主线粗侧枝细 / 缩放拖拽 / 默认全景
// [POS]: 树状图门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const D = require('./street-data.js');
global.WenKeleStreetData = D;
const T = require('./street-tree.js');
const TUI = require('./street-tree-ui.js');
const html = fs.readFileSync('app.html','utf8');
const css = fs.readFileSync('styles.css','utf8');

console.log('=== 1. 哥的定案：1棵大树/114全上/根在下 ===');
const v = T.validate();
assert(v.total === 114, `目录114动作（${v.total}）`);
assert(v.inTree === 114, `树上114节点（${v.inTree}）`);
assert(v.missing.length === 0, '无缺失');
assert(v.orphan.length === 0, '无孤儿');
const nodes = T.build();
const trunks = Object.values(nodes).filter(n => n.branch === 'trunk');
const twigs = Object.values(nodes).filter(n => n.branch === 'twig');
assert(trunks.length > 40 && twigs.length > 60, `主线${trunks.length}+侧枝${twigs.length}`);
assert(Object.keys(T.TRUNKS).length === 6, '6条主支干');

console.log('=== 2. 主线必经链（调研公认进阶）===');
const push = T.TRUNKS.push.map(x => x[0]);
assert(push[0] === '墙壁俯卧撑' && push[push.length-1] === '完整俄挺', '推系从墙撑到俄挺');
assert(push.indexOf('标准俯卧撑') < push.indexOf('钻石俯卧撑'), '标准→钻石进阶顺序');
const pull = T.TRUNKS.pull.map(x => x[0]);
assert(pull[0] === '悬垂' && pull.includes('标准引体'), '拉系从悬垂到引体');
assert(pull.indexOf('团身前水平') < pull.indexOf('完整前水平'), '前水平阶梯顺序');

console.log('=== 3. 侧枝挂衍生基础（哥要求）===');
assert(T.TWIGS['弓箭手俯卧撑'] === '钻石俯卧撑', '弓箭手挂钻石撑');
assert(T.TWIGS['宽距引体'] === '标准引体', '宽距引体挂标准引体');
assert(T.TWIGS['西西蹲'] === '哥萨克蹲', '西西蹲(变式)挂哥萨克蹲');
assert(T.TRUNKS.legs.some(x => x[0] === '虾式蹲'), '虾式蹲是腿系主线必经');
assert(T.TWIGS['单臂引体'] === '打字机引体', '单臂引体挂打字机');

console.log('=== 4. 从下到上布局 ===');
const lay = T.layout(2200, 1500);
const roots = Object.keys(lay.pos).filter(n => lay.nodes[n] && lay.nodes[n].depth === 1);
const tops = Object.keys(lay.pos).filter(n => lay.nodes[n] && lay.nodes[n].depth === lay.maxDepth);
assert(roots.length > 0 && tops.length > 0, '有根有冠');
const avgRootY = roots.reduce((s,n) => s + lay.pos[n].y, 0) / roots.length;
const avgTopY = tops.reduce((s,n) => s + lay.pos[n].y, 0) / tops.length;
assert(avgRootY > avgTopY, `根y(${Math.round(avgRootY)}) > 冠y(${Math.round(avgTopY)})：根在下`);
assert(lay.maxDepth >= 10, `树高${lay.maxDepth}层`);
assert(lay.nodeR >= 9 && lay.nodeR <= 15, `节点半径${lay.nodeR}受控`);

console.log('=== 5. 缩放拖拽组件 ===');
assert(typeof TUI.mount === 'function', 'mount方法');
assert(typeof TUI._zoom === 'function' && typeof TUI.fit === 'function', '缩放+全景复位');
assert(fs.readFileSync('street-tree-ui.js','utf8').includes('pointermove'), '拖拽平移');
assert(fs.readFileSync('street-tree-ui.js','utf8').includes('wheel'), '滚轮缩放');
assert(TUI.scale === 1, '初始scale');
const treeUiSrc = fs.readFileSync('street-tree-ui.js','utf8');
assert(treeUiSrc.includes('Math.min(1, (cw - 20) / this.W)'), '默认全景适配容器宽');
assert(treeUiSrc.includes("isTrunk ? 2 : 1"), '主线粗实线/侧枝细');
assert(treeUiSrc.includes('stroke-dasharray="4 4"'), '侧枝虚线');

console.log('=== 6. 接入与样式 ===');
assert(html.includes('src="street-tree.js"') && html.includes('src="street-tree-ui.js"'), '树脚本加载');
assert(fs.readFileSync('street-ui.js','utf8').includes('WenKeleStreetTreeUI.mount'), 'UI调用树组件');
['.st-tree-wrap','.st-tree-svg','.st-tree-controls','.st-tree-legend','.st-tree-detail']
  .forEach(s => assert(css.includes(s), `样式${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
