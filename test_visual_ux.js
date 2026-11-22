// 页面合理性与视觉改造契约（specs/2026-11-22-visual-ux-redesign/）
// [INPUT]: app.html / styles.css / ability-ui.js 静态结构
// [OUTPUT]: 五项改造 D1-D5 不回退；功能 id 全部保留
// [POS]: 视觉改造门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const html = fs.readFileSync('app.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const ui = fs.readFileSync('ability-ui.js', 'utf8');

console.log('=== D1 Tab 视觉分组 ===');
assert(/data-view="today"\s+data-group="do"/.test(html), '今日训练标记执行组');
assert(/data-view="ability"\s+data-group="insight"/.test(html), '能力地图标记洞察组');
assert(/data-view="progress"\s+data-group="insight"/.test(html), '进展标记洞察组');
assert(/data-view="plan"\s+data-group="plan"/.test(html), '完整方案标记方案组');
assert(css.includes('.view-tab[data-group="insight"]::before'), '分组分隔线样式存在');

console.log('=== D2 结果页主次 ===');
const saveIdx = html.indexOf('id="btnSave"');
const editIdx = html.indexOf('id="btnEdit"');
const regenIdx = html.indexOf('id="btnRegenerate"');
assert(saveIdx < editIdx && editIdx < regenIdx, '保存方案置首（主次顺序）');
assert(/id="btnSave"/.test(html) && /id="btnEdit"/.test(html) && /id="btnRegenerate"/.test(html), '三个按钮 id 保留');
assert(css.includes('.btn-tertiary'), '重新生成降级为三级按钮样式');
assert(/\.btn-save\s*\{[^}]*background:\s*#fff/.test(css), '保存按钮白底实心主样式');

console.log('=== D3 统一卡片语言 ===');
assert(css.includes('--card-radius') && css.includes('--card-shadow') && css.includes('--card-padding'), '卡片 token 定义');
// 四张卡片各自引用 token（不是给容器套外层卡，避免双重边框）
assert(/\.ab-panel\s*\{[^}]*border-radius: var\(--card-radius\)/.test(css), 'ab-panel 用 token');
assert(/\.tv-head\s*\{[^}]*border-radius: var\(--card-radius\)/.test(css), 'tv-head 用 token');
assert(/\.tv-card\s*\{[^}]*border-radius: var\(--card-radius\)/.test(css), 'tv-card 用 token');
assert(/\.pg-card\s*\{[^}]*border-radius: var\(--card-radius\)/.test(css), 'pg-card 用 token');

console.log('=== D4 移动端导航 ===');
assert(!/id="btnNewPlan"[^>]*view-tab-new/.test(html), 'btnNewPlan 已移出 tab 行');
const actionsBlock = html.slice(html.indexOf('result-actions'), html.indexOf('</div>', html.indexOf('result-actions')));
assert(actionsBlock.includes('id="btnNewPlan"'), 'btnNewPlan 在结果页动作区');
assert(css.includes('grid-template-columns: repeat(4, 1fr)'), '移动端 4 tab 等宽');
assert(/@media \(max-width: 767px\)[\s\S]*flex-direction: column/.test(css), '移动端图标文字竖排');

console.log('=== D5 首屏折叠 ===');
assert(ui.includes('abTeaser') && ui.includes('abExpand') && ui.includes('abBody'), '折叠提示条结构');
assert(/ab-body/.test(fs.readFileSync('styles.css', 'utf8')), '折叠样式存在');
assert(ui.includes("id=\"abDone\"") && ui.includes("id=\"abSkip\""), '原有 abDone/abSkip 保留（测试门禁）');

console.log('=== 功能零删减：关键 id 全在 ===');
['btnSave','btnEdit','btnRegenerate','btnNewPlan','viewTabs','progressPanel',
 'abilityPanel','wkTodayView','resultBody','shareText','btnImportBackup'].forEach(id => {
  assert(html.includes(`id="${id}"`), `${id} 保留`);
});

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
