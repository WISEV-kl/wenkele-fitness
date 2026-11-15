// T1 验收：体型方向数据契约（specs/2026-11-15-body-goal-routing/validation.md A2/A5）
// [INPUT]: body-goal.js / app.js（vm 加载）
// [OUTPUT]: 断言结果与退出码
// [POS]: 体型方向路由的契约回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

function loadApp() {
  const stubEl = {
    addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} },
    style: {}, dataset: {}, querySelectorAll() { return []; }, querySelector() { return null; }
  };
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
    document: {
      getElementById() { return { ...stubEl, addEventListener() {} }; },
      querySelectorAll() { return []; }, addEventListener() {},
      createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} }
    },
    window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout,
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n; this.FD = FITNESS_DATA;', ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('body-goal.js', 'utf8') + '\n; this.WenKeleBodyGoal = WenKeleBodyGoal;', ctx);
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n; this.X = { FitnessApp, makePlanId: FitnessApp.makePlanId };', ctx);
  return ctx;
}

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const ctx = loadApp();
const B = ctx.WenKeleBodyGoal;
const App = ctx.X.FitnessApp;

console.log('=== 取值域与正式命名 ===');
{
  assert(B.VALUES.length === 4, '应有 4 个方向值');
  assert(B.FEMALE_OPTIONS.join(',') === 'cut,tone,build', '女生三选一顺序');
  assert(B.LABELS.cut === '减脂' && B.LABELS.tone === '塑形' && B.LABELS.build === '增肌', '正式分类名');
  assert(B.getLabel('v_taper') === '', '男生方向不应显示标签');
  assert(B.validate('v_taper') && B.validate('cut') && B.validate('tone') && B.validate('build'), '合法值');
  assert(!B.validate('nope') && !B.validate(null), '非法值应拒绝');
}

console.log('=== 性别派生（男自动 / 女待选）===');
{
  assert(B.deriveFromGender('male') === 'v_taper', '男 → v_taper');
  assert(B.deriveFromGender('female') === null, '女 → 待用户选，不预选');
  assert(B.deriveFromGender(null) === null, '未选性别 → null');
}

console.log('=== Replan 1：goal/heat 双参数解耦 ===');
{
  assert(B.deriveGoal('tone') === 'muscle', '塑形体系用 muscle');
  assert(B.deriveHeat('tone') === 'maintain', '塑形热量应维持，不是盈余');
  assert(B.deriveHeat('v_taper') === 'maintain', '宽肩窄腰热量应维持');
  assert(B.deriveHeat('cut') === 'deficit', '减脂热量缺口');
  assert(B.deriveHeat('build') === 'surplus', '增肌热量盈余');
  assert(['muscle', 'fatloss'].includes(B.deriveGoal('build')), 'goal 取值域');
  const p = B.getParams('v_taper');
  assert(p && p.focus.back === 2 && p.focus.shoulders === 2, '宽肩窄腰应侧重肩背');
  assert(B.getParams('bad') === null, '非法方向返回 null');
}

console.log('=== 健康下限守卫（BMI 18.5）===');
{
  assert(B.isHealthyForCut(22) === true, 'BMI 22 允许减脂');
  assert(B.isHealthyForCut(18.5) === true, '边界 18.5 允许');
  assert(B.isHealthyForCut(18.49) === false, 'BMI 18.49 应拦截');
  assert(B.shouldBlockDeficit('cut', 17.87) === true, '理想 BMI 17.87 必须拦截');
  assert(B.shouldBlockDeficit('tone', 17.87) === false, '非减脂方向不拦截');
  assert(B.shouldBlockDeficit('cut', 'bad') === true, '无效 BMI 保守拦截');
}

console.log('=== 旧方案兼容 ===');
{
  assert(B.fromResult({ bodyGoal: 'build' }) === 'build', '新方案直读');
  assert(B.fromResult({ profile: { gender: 'male' } }) === 'v_taper', '旧男方案推导');
  assert(B.fromResult({ profile: { gender: 'female' } }) === null, '旧女方案留空不报错');
  assert(B.fromResult(null) === null, '空方案不崩');
}

console.log('=== A5：planId 隔离（换方向不得串台）===');
{
  const base = {
    heightCm: 165, weightKg: 55, age: 26, gender: 'female', experience: 'novice',
    goal: 'muscle', scenario: 'home_none', activity: 1.55, daysPerWeek: 3,
    specialCondition: 'none'
  };
  const ids = B.FEMALE_OPTIONS.map(bg => App.makePlanId({ ...base, bodyGoal: bg }));
  console.log('  ', ids.join(' | '));
  assert(new Set(ids).size === 3, '三个方向必须产生三个不同 planId');
  assert(App.makePlanId({ ...base, bodyGoal: 'cut' }) === ids[0], '同方向应稳定复现');
  assert(App.makePlanId({ ...base }) !== ids[0], '无方向与有方向应不同');
}

console.log('=== A7：4 步结构未变 / C13 向后兼容 ===');
{
  assert(App.getTotalSteps() === 4, '步骤数仍为 4');
  const html = fs.readFileSync('app.html', 'utf8');
  assert((html.match(/data-step=/g) || []).length === 4, 'HTML 仍 4 个 form-step');
  // 只查可执行代码：注释里提到现有分支是规格说明，不算自定义常量
  const bg = fs.readFileSync('body-goal.js', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(!bg.includes('calorieAdjust') && !/\+\s*250|\-\s*400/.test(bg), '方向层不得自定义热量常量（C7）');
  assert(bg.split('\n').length <= 120, `body-goal.js 应 ≤120 行，实际 ${bg.split('\n').length}`);
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
