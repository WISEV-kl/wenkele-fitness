// 应用页生动化契约（specs/2026-11-22-vitality-polish/）
// [INPUT]: app.html / styles.css / today-view.js / progress-ui.js 静态结构
// [OUTPUT]: V1-V4 生动化不回退 + 无障碍降级存在 + 功能零变更
// [POS]: 生动化门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const html = fs.readFileSync('app.html', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const today = fs.readFileSync('today-view.js', 'utf8');
const prog = fs.readFileSync('progress-ui.js', 'utf8');

console.log('=== V1 结果头部能量化 ===');
assert(html.includes('result-orbs'), '结果头装饰光晕层存在');
assert(html.includes('result-badge') && html.includes('专属方案'), '仪式感徽章存在');
assert(css.includes('@keyframes resultFlow'), '流光背景动画');
assert(css.includes('@keyframes badgePop'), '徽章入场动画');
assert(/\.result-header\s*\{[^}]*animation:/.test(css), '结果头引用动画');

console.log('=== V2 打卡视觉奖励 ===');
assert(css.includes('@keyframes checkPop'), '对勾弹跳动画');
assert(css.includes('@keyframes cardPulse'), '卡片完成脉冲');
assert(/\.tv-card\.is-done \.tv-check\s*\{[^}]*animation:/.test(css), '完成态引用弹跳');
assert(today.includes('🔥') || today.includes('连续'), 'streak 成就反馈存在');

console.log('=== V3 数据可视化情感化 ===');
assert(prog.includes('linearGradient') && prog.includes('pgGrad'), '趋势图渐变填充');
assert(prog.includes('class="pg-dot"'), '数据点可交互 class');
assert(css.includes('@keyframes pgDraw'), '折线绘制动画');
assert(/\.pg-dot:hover/.test(css) && /\.pg-calendar \.pg-cell:hover/.test(css), '数据点/格子 hover 反馈');
assert(/-webkit-background-clip:\s*text/.test(css), '统计数字渐变文字');

console.log('=== V4 按钮与卡片微交互 ===');
assert(css.includes('@keyframes sheen'), '按钮光泽扫过动画');
assert(/\.btn-save::after/.test(css), '光泽伪元素');
assert(/\.tv-card:hover\s*\{[^}]*translateY/.test(css), '卡片 hover 抬起');

console.log('=== 无障碍降级（关键！）===');
const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'), css.indexOf('@media (prefers-reduced-motion: reduce)') + 700);
assert(/animation:\s*none\s*!important/.test(rm), '减弱动效下强制关闭动画');
assert(rm.includes('.pg-line') && rm.includes('.result-header'), '新增动画都在降级列表');

console.log('=== 功能零变更：关键 id/事件保留 ===');
['btnSave','btnEdit','btnRegenerate','btnNewPlan','viewTabs','shareText',
 'abDone','abSkip','pgForm','btnImportBackup'].forEach(id => {
  assert(html.includes(`id="${id}"`) || prog.includes(id) || fs.readFileSync('ability-ui.js','utf8').includes(id), `${id} 保留`);
});

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
