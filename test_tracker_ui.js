// T2/T4/T5 集成验证：用轻量 DOM 桩验证挂载、打卡联动、建议与埋点接线
// [INPUT]: tracker.js / tracker-ui.js / app.js（vm 加载）
// [OUTPUT]: 断言结果，退出码
// [POS]: 训练记录闭环的 UI 层回归测试
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

// ---- 极简 DOM 桩 ----
function El(tag) {
  return {
    tagName: tag, children: [], attrs: {}, dataset: {}, style: {}, _html: '',
    classList: { _s: new Set(), add(x) { this._s.add(x); }, remove(x) { this._s.delete(x); },
      toggle(x, f) { if (f === undefined) f = !this._s.has(x); f ? this._s.add(x) : this._s.delete(x); },
      contains(x) { return this._s.has(x); } },
    listeners: {},
    set id(v) { this.attrs.id = v; }, get id() { return this.attrs.id; },
    set className(v) { this.attrs.class = v; }, get className() { return this.attrs.class; },
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; this.children = []; },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    insertBefore(c, ref) { this.children.unshift(c); c.parentNode = this; return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    get firstChild() { return this.children[0] || null; },
    set textContent(v) { this._text = v; }, get textContent() { return this._text || ''; },
    set hidden(v) { this._hidden = v; }, get hidden() { return !!this._hidden; },
    set checked(v) { this._checked = v; }, get checked() { return !!this._checked; },
    closest() { return null; },
    matches() { return false; }
  };
}

console.log('=== T2-1 tracker-ui.js 语法与全局导出 ===');
{
  const src = fs.readFileSync('tracker-ui.js', 'utf8');
  assert(src.includes('const WenKeleTrackerUI'), '应定义 WenKeleTrackerUI');
  assert(src.includes('mount(result, planId)'), '应提供 mount');
  assert(src.includes("_bind(root)"), '应绑定事件委托');
  assert(src.includes('insertBefore(card, root.firstChild)'), '进度卡应插入结果页顶部');
}

console.log('=== T2-2 结构守卫：day-block 数量不匹配时拒绝挂载 ===');
{
  const store = {}, sess = {};
  const root = El('div');
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: k => sess[k] ?? null, setItem: (k, v) => { sess[k] = String(v); } },
    document: {
      getElementById: id => (id === 'resultBody' ? root : null),
      createElement: El, querySelector: () => null
    },
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, parseInt, parseFloat
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('tracker-ui.js', 'utf8') + '\n; this.WenKeleTrackerUI = WenKeleTrackerUI;', ctx);

  const result = { planId: 'p1', weeklyPlan: [{ day: '周一', exercises: [{ name: 'A' }] }] };
  root.querySelectorAll = () => []; // 0 个 day-block，与 1 个 weeklyPlan 不符
  ctx.WenKeleTrackerUI.mount(result, 'p1');
  assert(root.children.length === 0, '结构不匹配时不应插入任何 DOM');
  console.log('   结构守卫生效，未错位打卡');
}

console.log('=== T4 完成率建议推导 ===');
{
  const store = {}, sess = {};
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: k => sess[k] ?? null, setItem: (k, v) => { sess[k] = String(v); } },
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.T = WenKeleTracker;', ctx);
  const T = ctx.T;
  assert(T.getAdjustmentAdvice(null) === null, '无记录时不应给建议');
  const weekly = [{ exercises: [1, 2, 3, 4] }, { exercises: [1, 2, 3, 4] }, { exercises: [1, 2, 3, 4] }];
  T.ensurePlan('old', weekly); // totalEx = 12
  T.saveRecord('old', 0, 0, {}); // 完成 1 个 → rate 1/12
  const a = T.getAdjustmentAdvice('new');
  console.log('  ', JSON.stringify(a));
  assert(a && a.rate < 0.5, '低完成率应给建议');
  assert(a.suggestedDays === 2, `应建议最低 2 天，实际 ${a && a.suggestedDays}`);
  assert(a.message.includes('一致性优于复杂性'), '建议应引用 ACSM 依据');
  assert(T.getAdjustmentAdvice('old') === null, '排除唯一方案后不应给建议');
  // 高完成率不给建议
  [1, 2, 3].forEach(j => T.saveRecord('old', 0, j, {}));
  [0, 1, 2, 3].forEach(j => T.saveRecord('old', 1, j, {}));
  [0, 1, 2].forEach(j => T.saveRecord('old', 2, j, {}));
  assert(T.getAdjustmentAdvice('x') === null, '完成率 ≥50% 不应给建议');
}

console.log('=== T5 五个事件名与字段接线（静态核对）===');
{
  const app = fs.readFileSync('app.js', 'utf8');
  const tk = fs.readFileSync('tracker.js', 'utf8');
  ['form_start', 'form_complete', 'plan_generated', 'workout_checked', 'return_visit'].forEach(name => {
    assert(app.includes(`'${name}'`) || tk.includes(`'${name}'`), `事件 ${name} 应被埋点`);
  });
  assert(app.includes('goal: f.goal, days: f.daysPerWeek, experience: f.experience'), 'form_complete 字段应完整');
  assert(app.includes('daysSinceLast'), 'return_visit 应带 daysSinceLast');
  assert(app.includes('track(\'plan_generated\''), 'plan_generated 应在渲染后触发');
  assert(tk.includes("this.track('workout_checked'"), 'workout_checked 应在 saveRecord 内触发');
}

console.log('=== C1/C6 约束核对 ===');
{
  const appLines = fs.readFileSync('app.js', 'utf8').split('\n').length;
  const tkLines = fs.readFileSync('tracker.js', 'utf8').split('\n').length;
  const uiLines = fs.readFileSync('tracker-ui.js', 'utf8').split('\n').length;
  console.log(`   app.js ${appLines} 行 / tracker.js ${tkLines} 行 / tracker-ui.js ${uiLines} 行`);
  assert(tkLines <= 360, `tracker.js 应 ≤360 行（plan.md Replan 3），实际 ${tkLines}`);
  assert(uiLines <= 300, `tracker-ui.js 应 ≤300 行，实际 ${uiLines}`);
  assert(!fs.readFileSync('tracker-ui.js', 'utf8').includes('cdn.'), 'UI 层不得引入 CDN');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
