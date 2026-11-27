// 圆形节点+支链高亮+解锁时间门禁（specs/2026-11-27-tree-circle-hover/）
// [INPUT]: street-tree-ui.js / styles.css
// [OUTPUT]: 圆形节点 / 中文缩写 / 支链高亮 / tooltip解锁时间(不编造)
// [POS]: 圆形悬停门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const t = fs.readFileSync('street-tree-ui.js','utf8');
const css = fs.readFileSync('styles.css','utf8');

console.log('=== 1. 圆形节点 ===');
assert(t.includes('<circle r='), 'circle渲染');
assert(!t.includes('<rect width='), '无rect节点');
assert(t.includes('const r = isTrunk ? 26 : 18'), '半径按主线/侧枝');
assert(t.includes('_shortLabel'), '中文缩写方法');
assert(t.includes('[\\u4e00-\\u9fa5]'), '提取中文部分');
assert(t.includes("s.slice(0, 4)"), '超长截4字');

console.log('=== 2. 支链高亮 ===');
assert(t.includes('_highlightBranch'), '高亮方法');
assert(t.includes('_clearHighlight'), '清除方法');
assert(t.includes('let cur = name;') && t.includes('cur = nodes[cur].parent'), '祖先链遍历');
assert(t.includes('该节点的子树') || t.includes('p === name'), '子树高亮');
assert(t.includes("g.style.opacity = inChain ? '1' : '0.2'"), '非支链淡化');
assert(t.includes("style.opacity = inChain ? '1' : '0.08'"), '连线淡化');
assert(t.includes('data-from=') && t.includes('data-to='), '连线带端点数据供高亮');
assert(t.includes('pointerover') && t.includes('pointerout'), '悬停绑定');

console.log('=== 3. 解锁时间tooltip（诚实）===');
assert(t.includes('_unlockEta'), '解锁时间方法');
assert(t.includes('D.TIMELINE && D.TIMELINE[key]'), '只用TIMELINE数据');
assert(t.includes("'已解锁 · ' + this._gradeOf(name)"), '已解锁显示成绩');
assert(t.includes('达标 ${std} 后解锁'), '无数据显示达标不编时间');
assert(t.includes('群体估计，个体差异大'), '标注群体估计');
assert(t.includes('hi >= 52') && t.includes('年'), '大数转年');
assert(t.includes('_parseWeeks'), '周数解析');
assert(t.includes('stTreeTooltip') && t.includes('_moveTooltip'), 'tooltip跟随鼠标');

console.log('=== 4. 不回退 ===');
assert(t.includes('_showLevelNo') && t.includes('闯关进度'), '闯关化保留');
assert(t.includes('滚轮缩放') && t.includes('pointermove'), '缩放拖拽保留');
assert(t.includes('isTrunk ? 3 : 1.5'), '主线粗侧枝细');
assert(t.includes('_onNodeClick'), '点击展开保留');

console.log('=== 5. 样式 ===');
['.st-tree-tooltip','.st-tip-eta','.st-tree-node circle','.st-tree-edge']
  .forEach(s => assert(css.includes(s), `样式${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
