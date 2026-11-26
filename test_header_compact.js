// 结果头部缩小 + 布局美化契约（specs/2026-11-26-result-header-premium/）
// [INPUT]: styles.css / app.html 静态结构
// [OUTPUT]: 尺寸收敛 / 两栏布局 / 风格未换（品牌绿保留）/ 功能零删减
// [POS]: 头部改造门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const css = fs.readFileSync('styles.css', 'utf8');
const html = fs.readFileSync('app.html', 'utf8');

console.log('=== 1. 尺寸收敛（整体缩小）===');
assert(/\.result-header\s*\{[^}]*padding:\s*20px 24px/.test(css), 'padding 36→20/24');
assert(/\.result-header\s*\{[^}]*margin:\s*16px 0 20px/.test(css), 'margin 40/32→16/20');
assert(/\.result-header\s*\{[^}]*border-radius:\s*14px/.test(css), '圆角 20→14');
assert(/\.result-title-wrap h2\s*\{[^}]*font-size:\s*21px/.test(css), '标题 26→21');
assert(/\.result-title-wrap p\s*\{[^}]*font-size:\s*12px/.test(css), '副标 13→12');
assert(/\.result-actions \.btn\s*\{[^}]*padding:\s*8px 14px/.test(css), '按钮 padding 收敛');
assert(/\.share-corner\s*\{[^}]*width:\s*30px/.test(css), '复制按钮 34→30');

console.log('=== 2. 光晕/流光收敛（保留但更淡更缓）===');
assert(/\.result-orbs \.orb\s*\{[^}]*opacity:\s*0\.16/.test(css), '光晕透明 0.28→0.16');
assert(/resultFlow 18s/.test(css), '流光 12s→18s');
assert(/\.result-orbs \.orb-a\s*\{[^}]*width:\s*130px/.test(css), '光晕尺寸缩小');

console.log('=== 3. 两栏布局美化 ===');
assert(/\.result-header-inner\s*\{[^}]*align-items:\s*center/.test(css), '两栏垂直居中');
assert(/\.result-actions\s*\{[^}]*border-left:\s*1px solid/.test(css), '两栏间垂直细线');
assert(/@media \(max-width: 767px\)[\s\S]*\.result-actions\s*\{[^}]*border-top:\s*1px solid/.test(css), '窄屏细线转水平');
assert(/@media \(max-width: 767px\)[\s\S]*\.result-actions\s*\{[^}]*width:\s*100%/.test(css), '窄屏按钮区满宽堆叠');

console.log('=== 4. 风格未换（哥明确不换风格）===');
assert(/\.result-header\s*\{[^}]*background:\s*linear-gradient\(120deg, #059669/.test(css), '品牌绿渐变保留');
assert(!/\.result-header\s*\{[^}]*background:\s*var\(--surface\)/.test(css), '未换白底方案');
assert(!/\.result-header\s*\{[^}]*background:\s*#1C2B27/.test(css), '未换深色方案');

console.log('=== 5. 功能零删减 ===');
assert(html.includes('result-badge') && html.includes('result-orbs'), '徽章/光晕元素保留');
['btnSave','btnEdit','btnRegenerate','btnNewPlan','shareText'].forEach(id =>
  assert(html.includes(`id="${id}"`), `${id} 保留`));
assert(html.includes('onclick="copyShareText()"'), '复制功能保留');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
