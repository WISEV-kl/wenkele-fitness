// 增量 C（T8/T9）验证：今日训练视图判定、双向同步、回访直达接线
// [INPUT]: tracker.js / tracker-ui.js / today-view.js / app.js
// [OUTPUT]: 断言结果，退出码
// [POS]: 执行/规划双视图的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

function makeCtx(weekday) {
  const store = {}, sess = {};
  const RealDate = Date;
  function FakeDate(...args) {
    if (!(this instanceof FakeDate)) return new RealDate(...args).toISOString();
    const d = args.length ? new RealDate(...args) : new RealDate();
    d.getDay = () => weekday;
    return d;
  }
  FakeDate.now = RealDate.now;
  FakeDate.parse = RealDate.parse;
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    sessionStorage: { getItem: k => sess[k] ?? null, setItem: (k, v) => { sess[k] = String(v); } },
    Date: FakeDate,
    Math, JSON, Set, Array, Object, String, Number, isNaN, parseInt, parseFloat
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.T = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('today-view.js', 'utf8') + '\n; this.V = WenKeleTodayView;', ctx);
  return { T: ctx.T, V: ctx.V, store };
}

const weeklyPlan = [
  { day: '周一', focus: '全身 A', exercises: [{ name: 'A' }, { name: 'B' }] },
  { day: '周二', focus: '休息', exercises: [] },
  { day: '周三', focus: '全身 B', exercises: [{ name: 'C' }, { name: 'D' }] },
  { day: '周四', focus: '休息', exercises: [] },
  { day: '周五', focus: '全身 A', exercises: [{ name: 'E' }, { name: 'F' }] }
];

console.log('=== T8-1 今天匹配星期 → 命中对应训练日 ===');
{
  const { V } = makeCtx(3); // 周三
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  assert(V.resolveDayIdx() === 2, `周三应为索引 2，实际 ${V.resolveDayIdx()}`);
}
{
  const { V } = makeCtx(1); // 周一
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  assert(V.resolveDayIdx() === 0, '周一应为索引 0');
}

console.log('=== T8-2 今天是休息日 → 选第一个未完成训练日 ===');
{
  const { V } = makeCtx(2); // 周二（休息）
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  assert(V.resolveDayIdx() === 0, `应落到周一，实际 ${V.resolveDayIdx()}`);
}

console.log('=== T8-3 前面的训练日已完成 → 顺延到下一个 ===');
{
  const { T, V } = makeCtx(2);
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  T.ensurePlan('p1', weeklyPlan);
  T.saveRecord('p1', 0, 0, {}); T.saveRecord('p1', 0, 1, {}); // 周一全完成
  assert(V.resolveDayIdx() === 2, `应顺延到周三，实际 ${V.resolveDayIdx()}`);
  T.saveRecord('p1', 2, 0, {}); T.saveRecord('p1', 2, 1, {});
  assert(V.resolveDayIdx() === 4, `应顺延到周五，实际 ${V.resolveDayIdx()}`);
}

console.log('=== T8-4 全部完成 → 取最后一个训练日（不崩、不返回 -1）===');
{
  const { T, V } = makeCtx(0); // 周日，无匹配
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  T.ensurePlan('p1', weeklyPlan);
  [0, 2, 4].forEach(i => weeklyPlan[i].exercises.forEach((_, j) => T.saveRecord('p1', i, j, {})));
  assert(V.resolveDayIdx() === 4, `全完成应落在最后训练日，实际 ${V.resolveDayIdx()}`);
}

console.log('=== T8-5 _isDayDone 语义（休息日视为已完成，不计入分母）===');
{
  const { T, V } = makeCtx(1);
  V.state.planId = 'p1'; V.state.weeklyPlan = weeklyPlan;
  T.ensurePlan('p1', weeklyPlan);
  assert(V._isDayDone(1) === true, '休息日（0 动作）应视为已完成');
  assert(V._isDayDone(0) === false, '未打卡训练日应为 false');
}

console.log('=== T8-6 空方案与全休息日不崩 ===');
{
  const { V } = makeCtx(1);
  V.state.planId = 'p1'; V.state.weeklyPlan = [];
  assert(V.resolveDayIdx() === -1, '空方案应返回 -1');
  V.state.weeklyPlan = [{ day: '周一', exercises: [] }];
  assert(V.resolveDayIdx() === -1, '全休息日应返回 -1');
}

console.log('=== C11 双向同步接线（静态核对）===');
{
  const tv = fs.readFileSync('today-view.js', 'utf8');
  const ui = fs.readFileSync('tracker-ui.js', 'utf8');
  const app = fs.readFileSync('app.js', 'utf8');
  assert(tv.includes('WenKeleTrackerUI.renderProgressCard()') && tv.includes('syncCheckboxes()'),
    '今日视图打卡后应同步进度卡与完整方案勾选');
  assert(ui.includes('WenKeleTodayView.render()'), '完整方案打卡后应同步今日视图');
  assert(ui.includes('syncCheckboxes()'), 'tracker-ui 应提供 syncCheckboxes');
  // today-view.js 内以局部别名 T = WenKeleTracker 调用
  assert(tv.includes('const T = WenKeleTracker') && tv.includes('T.saveRecord') && tv.includes('T.clearRecord'),
    '今日视图必须复用 WenKeleTracker，禁止另起状态');
  assert(!tv.includes('localStorage.setItem') && !tv.includes('KEY_RECORDS'),
    '今日视图不得直接写存储，必须经 WenKeleTracker');
}

console.log('=== T9 回访直达与 Tab 接线（静态核对）===');
{
  const app = fs.readFileSync('app.js', 'utf8');
  const html = fs.readFileSync('app.html', 'utf8');
  assert(app.includes('restoreLastPlan()'), 'init 应调用回访直达');
  assert(app.includes('bindViewTabs()'), 'init 应绑定 Tab');
  assert(app.includes('switchView(\'today\')'), '哥2026-12-02指示：结果区默认今日训练Tab');
  assert(app.includes('restored: true'), '回访恢复不应误记 plan_generated');
  assert(app.includes('saveLastPlan'), '生成方案后应缓存');
  assert(app.includes('clearLastPlan'), '删除最近方案应清缓存');
  assert(html.includes('id="viewTabs"') && html.includes('id="wkTodayView"'), 'DOM 容器应存在');
  assert(html.includes('btnNewPlan'), '应提供重新制定方案入口');
  assert(html.includes('today-view.js'), '应引入 today-view.js');
  assert(html.indexOf('tracker-ui.js') < html.indexOf('today-view.js')
      && html.indexOf('today-view.js') < html.indexOf('app.js'), '脚本顺序应为 tracker-ui → today-view → app');
}

console.log('=== C13/C14/C15 约束 ===');
{
  const tv = fs.readFileSync('today-view.js', 'utf8');
  assert(!tv.includes('cdn.') && !tv.includes('import '), '不得引入新依赖');
  const lines = tv.split('\n').length;
  const uiLines = fs.readFileSync('tracker-ui.js', 'utf8').split('\n').length;
  console.log(`   today-view.js ${lines} 行 / tracker-ui.js ${uiLines} 行`);
  assert(lines <= 400 && uiLines <= 400, '两个 UI 模块均应 ≤400 行');
  assert(!fs.readFileSync('vercel.json', 'utf8').includes('deploy'), 'vercel.json 未被改动为部署配置');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
