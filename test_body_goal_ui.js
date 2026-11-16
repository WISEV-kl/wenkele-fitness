// T5 验收：前台禁用词静态门禁 + 回访还原接线（specs/2026-11-15-body-goal-routing/validation.md A6/B5）
// [INPUT]: app.html / app.js / body-goal.js（源码静态核对）
// [OUTPUT]: 断言结果与退出码
// [POS]: 体型方向路由的合规与回访门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const html = fs.readFileSync('app.html', 'utf8');
const app = fs.readFileSync('app.js', 'utf8');
const code = strip(app);

console.log('=== A6 前台禁用词门禁（C1）===');
{
  const banned = ['瘦肚子', '瘦腿', '局部减脂', '练成沙漏', '完美身材', '排行榜', '体型打分'];
  banned.forEach(w => {
    assert(!html.includes(w), `app.html 不应出现「${w}」`);
    assert(!code.includes(w), `app.js 可执行代码不应出现「${w}」`);
  });
  // 允许的正式分类名必须存在
  ['减脂', '塑形', '增肌'].forEach(w => assert(html.includes(w), `应含正式分类「${w}」`));
}

console.log('=== 5 题与 4 步结构未变 ===');
{
  assert((html.match(/data-step=/g) || []).length === 4, '仍为 4 步表单');
  assert(!code.includes('getTotalSteps() { return 5'), '步骤数不得改为 5');
  assert(html.includes('id="bodyGoalField"'), '方向条件块应存在');
  assert(html.includes('id="goalField"'), '目标字段应存在（供派生隐藏）');
  assert((html.match(/name="bodyGoal"/g) || []).length === 3, '女生方向应恰好 3 个单选项');
}

console.log('=== 脚本顺序与依赖 ===');
{
  const order = ['tracker.js', 'ability.js', 'body-goal.js', 'app.js'];
  let prev = -1;
  order.forEach(f => {
    const idx = html.indexOf(f);
    assert(idx > prev, `${f} 脚本顺序应正确`);
    prev = idx;
  });
  assert(html.includes('src="body-goal.js"'), '应引入 body-goal.js');
}

console.log('=== B5：回访还原接线（悬空点已修）===');
{
  const calls = (code.match(/restoreBodyGoal\(/g) || []).length;
  console.log('  restoreBodyGoal 调用次数:', calls);
  assert(calls >= 3, `应在 restoreLastPlan 与 loadPlanFromHistory 调用（含定义共≥3），实际 ${calls}`);
  assert(app.includes('if (typeof WenKeleBodyGoal !== \'undefined\') this.restoreBodyGoal(result)'),
    'restoreLastPlan 应接上方向还原');
  assert(app.includes('this.restoreBodyGoal(item.plan)'), 'loadPlanFromHistory 应接上方向还原');
  assert(code.includes('WenKeleBodyGoal.fromResult(result)'), '还原应支持旧方案无方向字段');
}

console.log('=== B5 运行时：旧方案还原不崩 ===');
{
  const stubEl = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, dataset: {}, hidden: false, querySelectorAll() { return []; }, querySelector() { return null; } };
  const els = {};
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
    sessionStorage: { getItem() { return null; }, setItem() {} },
    document: {
      getElementById(id) { return els[id] || (els[id] = { ...stubEl }); },
      querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} }
    },
    window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout, showToast() {},
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite, parseFloat
  };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n; this.FD = FITNESS_DATA;', ctx);
  vm.runInContext(fs.readFileSync('body-goal.js', 'utf8') + '\n; this.WenKeleBodyGoal = WenKeleBodyGoal;', ctx);
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n; this.__X = { FitnessApp };', ctx);
  const App = ctx.__X.FitnessApp;
  let ok = true;
  try {
    App.restoreBodyGoal({ bodyGoal: 'build', profile: { gender: 'female' } });
    assert(App.state.form.bodyGoal === 'build', '新方案应还原方向');
    App.restoreBodyGoal({ profile: { gender: 'male' } });
    assert(App.state.form.bodyGoal === 'v_taper', '旧男方案应推导宽肩窄腰');
    App.restoreBodyGoal(null);
    assert(App.state.form.bodyGoal === null, '空方案应留空不崩');
  } catch (e) { ok = false; console.log('  THREW:', e.message); }
  assert(ok, '旧方案还原不应抛异常');
}

console.log('=== C5：planId 纳入方向（静态双重确认）===');
{
  const lines = code.split('\n');
  const start = lines.findIndex(l => l.includes('const key = [f.heightCm'));
  const block = lines.slice(start, start + 3).join(' ');
  assert(block.includes('f.bodyGoal'), 'makePlanId 的 key 应含 bodyGoal');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
