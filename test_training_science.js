// 训练学真源修正验收（specs/2026-11-17-training-science-correction/validation.md）
// [INPUT]: data.js / app.js（vm 加载，DOM 桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: B1–B4 的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function load() {
  const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, dataset: {}, querySelectorAll() { return []; }, querySelector() { return null; } };
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: {
      getElementById() { return { ...stub }; }, querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} }
    },
    window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout, showToast() {},
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite, parseFloat
  };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n;this.FD = FITNESS_DATA;', ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n;this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('body-goal.js', 'utf8') + '\n;this.WenKeleBodyGoal = WenKeleBodyGoal;', ctx);
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n;this.X = { PlanGen, FitnessApp, Calc };', ctx);
  return ctx;
}

const ctx = load();
const { PlanGen, FitnessApp } = ctx.X;
const FD = ctx.FD;
const src = fs.readFileSync('data.js', 'utf8');

console.log('=== B1 容量档位抬到循证下限 ===');
{
  assert(FD.trainingSystems.muscle.beginner.volume.includes('10-12'), 'beginner 应为 10-12 组');
  assert(FD.trainingSystems.muscle.novice.volume.includes('10-12'), 'novice 应为 10-12 组');
  assert(FD.trainingSystems.muscle.intermediate.volume.includes('10-16'), 'intermediate 不应改');
  assert(FD.trainingSystems.muscle.advanced.volume.includes('12-20'), 'advanced 不应改');
}

console.log('=== B2 清理 5/3/1 与 1RM（含时间预算表）===');
{
  assert(!src.includes('5/3/1'), 'data.js 不应含 5/3/1');
  assert(!src.includes('1RM 百分比'), '不应含 1RM 百分比');
  assert(!src.includes('突破平台期'), '不应含效果承诺');
  const s = FD.trainingSystems.strength.intermediate;
  assert(s.split.includes('力量专项'), 'split 应改为力量专项');
  assert(s.note.includes('留 1-2 次余量'), 'note 应含留余量');
  // 时间预算表同步（Replan 1 的关键）
  const fb = FD.timeBudget.focusTemplates.strength;
  [4, 5, 6].forEach(n => {
    assert(Array.isArray(fb[n]), `focusTemplates.strength[${n}] 应存在`);
    assert(!fb[n].join('|').includes('5/3/1'), `focusTemplates.strength[${n}] 不应含 5/3/1`);
  });
  // B6 边界：Deload 属暂缓项，应保留未被误删
  assert(src.includes('Deload'), 'Deload 属 B6 暂缓范围，不应被本规格误删');
}

console.log('=== B3 动作梯度个体化 ===');
{
  const sys = PlanGen.getSystem('muscle', 'beginner', 22, 'none');
  // B3 测「首日」（无 rotation）：beginner 应落在 pool[0]，与旧版首日一致（C2）
  const noParams = PlanGen.buildWeeklyPlan(sys, 'gym', 'none')[0];
  const beginner = PlanGen.buildWeeklyPlan(sys, 'gym', 'none', { level: 'beginner' })[0];
  const advanced = PlanGen.buildWeeklyPlan(sys, 'gym', 'none', { level: 'advanced' })[0];
  assert(JSON.stringify(noParams) === JSON.stringify(beginner), '首日 beginner 应与旧版一致（C2）');
  assert(JSON.stringify(beginner) !== JSON.stringify(advanced), 'beginner 与 advanced 动作应不同');
  const invalid = PlanGen.buildWeeklyPlan(sys, 'gym', 'none', { level: 'bogus' })[0];
  assert(JSON.stringify(invalid) === JSON.stringify(noParams), '非法 level 首日应降级为旧行为');
}

console.log('=== B4 周内动作轮转 ===');
{
  const sys = PlanGen.getSystem('muscle', 'beginner', 22, 'none');
  const withParams = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', { level: 'beginner' });
  assert(withParams[0].focus === withParams[2].focus, '周一周五应同为全身训练 A');
  assert(JSON.stringify(withParams[0].exercises) !== JSON.stringify(withParams[2].exercises), '周一周五动作应不同');
  assert(withParams.every(d => d.exercises.length === 4), '动作数（完成率分母）应不变');
  // C2：不传 params 时旧行为逐字保持
  const noParams = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none');
  assert(JSON.stringify(noParams[0].exercises) === JSON.stringify(noParams[2].exercises), '不传 params 时仍与旧版一致');
  // 参数对象不被污染
  const p = { level: 'beginner' };
  PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', p);
  assert(!Object.prototype.hasOwnProperty.call(p, 'rotation'), '不应污染调用方 params');
}

console.log('=== C1/C3/C7/C8 静态门禁 ===');
{
  const app = fs.readFileSync('app.js', 'utf8');
  const code = strip(app);
  assert(code.includes('getSystem') && code.includes('applyTimeBudget'), '训练学引擎应仍存在');
  assert((app.match(/getTotalSteps\(\) \{ return 4/g) || []).length === 1, '表单仍 4 步');
  assert(!(/(瘦肚子|瘦腿|局部减脂|排行榜|体型打分)/.test(code)), '不得出现禁用词');
  // C8：B5-B8 不得混入
  assert(!src.includes('倒金字塔'), '不得混入 B7 倒金字塔');
  // B3 复用 experience，不新增提问
  assert(app.includes('bgParams.level = f.experience'), 'level 应来自 experience');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
