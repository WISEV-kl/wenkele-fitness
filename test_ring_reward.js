// 合拢圆环激励契约（specs/2026-11-26-ring-reward/）
// [INPUT]: today-view._ringHTML 真实渲染 + styles.css 结构
// [OUTPUT]: 单环非三环 / 合拢转橙 / 数据复用 / 无障碍降级
// [POS]: 激励闭环门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const css = fs.readFileSync('styles.css', 'utf8');
const tv = fs.readFileSync('today-view.js', 'utf8');
const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} },
  innerHTML: '', style: {}, dataset: {}, setAttribute() {} };
const ctx = { console: { log() {}, warn() {} }, Date, Math, JSON, Set, Map, Array, Object, String, Number,
  isNaN, isFinite, parseFloat, parseInt, setTimeout, clearTimeout,
  document: { getElementById() { return { ...stub }; } }, showToast() {} };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('today-view.js', 'utf8') + ';this.TV=WenKeleTodayView;', ctx);
const TV = ctx.TV;

console.log('=== 1. 单环渲染（非 Apple 三环）===');
const half = TV._ringHTML(2, 4);
assert((half.match(/<circle/g) || []).length === 2, '只有 2 个 circle（轨道+进度），不是三环');
assert(half.includes('stroke-dasharray') && half.includes('stroke-dashoffset'), '用 dashoffset 画进度');
assert(!half.includes('is-full'), '未完成时无 is-full 类');
assert(half.includes('2/4'), '中心显示完成数');

console.log('=== 2. 合拢状态 ===');
const full = TV._ringHTML(4, 4);
assert(full.includes('is-full'), '完成时加 is-full 类');
assert(full.includes('fa-check'), '完成时中心显示对勾');
assert(!full.includes('4/4</span>'), '完成时数字被对勾替代');
// dashoffset 归零 = 满环
const off = full.match(/stroke-dashoffset="([\d.]+)"/);
assert(off && parseFloat(off[1]) === 0, '完成时 dashoffset=0（环合拢）');

console.log('=== 3. 边界 ===');
assert(TV._ringHTML(0, 0).includes('0/0'), '空计划不崩');
assert(TV._ringHTML(1, 3).includes('1/3'), '部分完成');
const edge = TV._ringHTML(3, 3);
assert(edge.includes('is-full'), '全部完成触发合拢');

console.log('=== 4. 橙奖励语义（非 Apple 红绿青）===');
assert(/\.tv-ring\.is-full \.tv-ring-fill\s*\{[^}]*stroke:\s*var\(--accent\)/.test(css), '合拢转橙(--accent)');
assert(/\.tv-ring-fill\s*\{[^}]*stroke:\s*#a7f3d0/.test(css), '未满亮绿进度（深绿底可辨）');
assert(!/#FA114F|#92E82A|#1EE4E1/i.test(css), '未挪用 Apple 三环红绿青（HIG 约束）');
assert(css.includes('@keyframes ringPop'), '合拢回弹动画');

console.log('=== 5. 数据复用（零新数据源）===');
assert(tv.includes('this._ringHTML(doneCount, list.length)'), '圆环直接用 doneCount/list.length');
assert(!/_ringHTML\([^)]*getProgress|new.*Ring|ringData/.test(tv), '没有另造圆环数据源');

console.log('=== 6. 无障碍降级 ===');
const rm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
assert(/\.tv-ring-fill\s*\{\s*transition:\s*none/.test(rm), '减弱动效下关闭描边过渡');
assert(/\.tv-ring\.is-full \.tv-ring-fill\s*\{\s*animation:\s*none/.test(rm), '减弱动效下关闭回弹');
assert(half.includes('aria-label'), '圆环有 aria-label 供读屏');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
