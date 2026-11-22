// 进展追踪 UI 契约（specs/2026-11-22-progress-tracking/）
// [INPUT]: bodylog + tracker 数据；真实 mount 渲染
// [OUTPUT]: 趋势图/日历/空状态/涨跌语义色
// [POS]: 进展视图门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} },
  innerHTML: '', style: {}, dataset: {}, setAttribute() {}, querySelector() { return null; } };
const els = {};
const LS = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
const ctx = { console: { log() {}, warn() {} }, Date, Math, JSON, Set, Map, Array, Object, String, Number,
  isFinite, parseFloat, parseInt, FormData: class {}, localStorage: LS,
  showToast() {}, document: { getElementById(id) { return els[id] || (els[id] = { ...stub, id }); } } };
ctx.globalThis = ctx; vm.createContext(ctx);
['bodylog.js','tracker.js','progress-ui.js']
  .forEach(f => vm.runInContext(fs.readFileSync(f, 'utf8') +
    (f === 'progress-ui.js' ? ';this.UI=WenKeleProgressUI;' : f === 'bodylog.js' ? ';this.BL=WenKeleBodyLog;' : ';this.T=WenKeleTracker;'), ctx));
const UI = ctx.UI, BL = ctx.BL, T = ctx.T;

console.log('=== 1. 涨跌语义色（对目标有利=绿）===');
assert(UI._favorable(-1, 'fatloss') === 'var(--success)', '减脂下降=绿');
assert(UI._favorable(1, 'fatloss') === 'var(--danger)', '减脂上升=红');
assert(UI._favorable(1, 'muscle') === 'var(--success)', '增肌上升=绿');
assert(UI._favorable(-1, 'muscle') === 'var(--danger)', '增肌下降=红');

console.log('=== 2. 空状态 ===');
LS._s = {};
UI.mount(els.progressRoot = { ...stub, innerHTML: '' }, 'fatloss');
const trendCard = els.pgTrendCard.innerHTML;
assert(trendCard.includes('还没有身体数据'), '空状态引导文案');
assert(trendCard.includes('id="pgForm"'), '空状态也有录入表单');
assert(els.pgCalendarCard.innerHTML.includes('最近 12 周'), '日历渲染');

console.log('=== 3. 有数据后趋势图 ===');
BL.save({ date: '2026-11-01', weightKg: 72 });
BL.save({ date: '2026-11-10', weightKg: 70.5 });
BL.save({ date: '2026-11-20', weightKg: 69 });
UI.renderTrend();
const filled = els.pgTrendCard.innerHTML;
assert(filled.includes('<polyline'), '折线图渲染');
assert(filled.includes('−2') || filled.includes('-2'), '显示下降差值');
assert((filled.match(/<circle/g) || []).length === 3, '三个数据点');
assert(filled.includes('pg-del'), '有删除入口');

console.log('=== 4. 日历聚合打卡 ts ===');
T.saveRecord('pA', 0, 0, {});
T.saveRecord('pA', 0, 1, {});
const days = UI._aggregateDays();
const todayKey = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
assert(days[todayKey] === 2, `今日完成 2 个动作，实际 ${days[todayKey]}`);
UI.renderCalendar();
assert(els.pgCalendarCard.innerHTML.includes('本月训练天数'), '日历统计渲染');

console.log('=== 5. 无 tracker 数据不崩 ===');
LS._s = {};
let threw = false;
try { UI._aggregateDays(); UI.renderCalendar(); } catch (e) { threw = true; }
assert(!threw, '空数据不崩');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
