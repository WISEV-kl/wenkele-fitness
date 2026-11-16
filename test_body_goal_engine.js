// T4 专项验收：引擎参数化与健康守卫（specs/2026-11-15-body-goal-routing/validation.md）
// [INPUT]: data.js / body-goal.js / app.js（vm 加载，DOM 桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: 体型方向路由的引擎回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

function load() {
  const stubEl = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, dataset: {}, querySelectorAll() { return []; }, querySelector() { return null; } };
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
    sessionStorage: { getItem() { return null; }, setItem() {} },
    document: {
      getElementById() { return { ...stubEl, addEventListener() {} }; },
      querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; },
      body: { appendChild() {} }
    },
    window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout, showToast() {},
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite, parseFloat
  };
  ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n; this.FD = FITNESS_DATA;', ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('body-goal.js', 'utf8') + '\n; this.WenKeleBodyGoal = WenKeleBodyGoal;', ctx);
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n; this.__X = { Calc, PlanGen, NutritionGen, FitnessApp };', ctx);
  return ctx;
}

const ctx = load();
const { Calc, PlanGen, NutritionGen } = ctx.__X;
const B = ctx.WenKeleBodyGoal;
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

// 固定输入，只变方向与 heat
const base = {
  heightCm: 165, weightKg: 55, age: 26, gender: 'female',
  experience: 'novice', scenario: 'home_none', specialCondition: 'none',
  goal: 'muscle', activity: 1.55
};
const bmi = Calc.bmi(base.weightKg, base.heightCm);
const bmr = Calc.bmr(base.weightKg, base.heightCm, base.age, base.gender);
const tdee = Calc.tdee(bmr, base.activity);

console.log('=== 向后兼容：不传 params / heat 时行为与旧版一致 ===');
{
  const sys = PlanGen.getSystem('muscle', 'novice', bmi, 'none');
  const without = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none');
  const withEmpty = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', null);
  assert(JSON.stringify(without) === JSON.stringify(withEmpty), 'params=null 应与不传完全一致');

  const nutOld = NutritionGen.buildPlan(base, tdee, bmi);
  const nutNoHeat = NutritionGen.buildPlan(base, tdee, bmi, undefined);
  assert(JSON.stringify(nutOld) === JSON.stringify(nutNoHeat), 'heat=undefined 应与不传完全一致');
  // 旧口径：muscle → tdee+250
  assert(nutOld.targetCal === Math.round(tdee + 250), `旧 muscle 分支应 tdee+250，实际 ${nutOld.targetCal}`);
  assert(nutOld.deficitBlocked === false, '旧路径不应带守卫标记');
}

console.log('=== heat 三分支（解耦 goal）===');
{
  const m = NutritionGen.buildPlan({ ...base, goal: 'muscle' }, tdee, bmi, 'maintain');
  const d = NutritionGen.buildPlan({ ...base, goal: 'muscle' }, tdee, bmi, 'deficit');
  const s = NutritionGen.buildPlan({ ...base, goal: 'fatloss' }, tdee, bmi, 'surplus');
  console.log('  maintain:', m.targetCal, '| deficit:', d.targetCal, '| surplus:', s.targetCal);
  assert(m.targetCal === Math.round(tdee), 'maintain 应等于 tdee（塑形不再走 +250）');
  assert(d.targetCal < tdee, 'deficit 应低于 tdee');
  assert(s.targetCal === Math.round(tdee + 250), 'surplus 应 tdee+250');
  // 宏量模式也跟 heat：goal=muscle + heat=maintain 应用 maintain 宏量
  assert(m.protein.formula === ctx.FD.nutrition.macros.maintain.protein, 'maintain 宏量应跟 heat');
}

console.log('=== 健康下限守卫 BMI < 18.5 ===');
{
  const lowBmi = 17.87;
  const user = { ...base, goal: 'fatloss', bodyGoal: 'cut' };
  const blocked = NutritionGen.buildPlan(user, tdee, lowBmi, 'deficit');
  const allowed = NutritionGen.buildPlan(user, tdee, 22, 'deficit');
  console.log('  BMI17.87:', blocked.targetCal, 'blocked=', blocked.deficitBlocked,
    '| BMI22:', allowed.targetCal, 'blocked=', allowed.deficitBlocked);
  assert(blocked.deficitBlocked === true, '低 BMI 应标记守卫');
  assert(blocked.targetCal === Math.round(tdee), '守卫后应转维持热量');
  assert(allowed.deficitBlocked === false, '正常 BMI 不触发守卫');
  assert(allowed.targetCal < tdee, '正常 BMI 应输出缺口');
  // 非 cut 方向即使低 BMI 也不拦
  const tone = NutritionGen.buildPlan({ ...base, goal: 'muscle', bodyGoal: 'tone' }, tdee, lowBmi, 'maintain');
  assert(tone.deficitBlocked === false, '塑形方向不应触发减脂守卫');
}

console.log('=== 四类方向的动作侧重差异（applyFocus）===');
{
  const sys = PlanGen.getSystem('muscle', 'novice', bmi, 'none');
  const planFor = (bg) => {
    const p = B.getParams(bg);
    return PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', p);
  };
  const taper = planFor('v_taper');
  const tone = planFor('tone');
  const build = planFor('build');
  const cut = planFor('cut');
  const groups = (plan) => plan.flatMap(d => d.exercises.map(e => e.group));
  const tGroups = groups(taper), nGroups = groups(tone), bGroups = groups(build), cGroups = groups(cut);
  console.log('  宽肩窄腰含肩部/背部:', tGroups.includes('肩部'), tGroups.includes('背部'));
  console.log('  增肌含腿部:', bGroups.includes('腿部'), '| 减脂含腿部:', cGroups.includes('腿部'));
  assert(tGroups.includes('肩部') && tGroups.includes('背部'), '宽肩窄腰应追加肩背动作');
  assert(nGroups.length > 0 && bGroups.length > 0 && cGroups.length > 0, '四方向都应产出动作');
  assert(JSON.stringify(taper) !== JSON.stringify(tone), '宽肩窄腰与塑形动作应不同');
  assert(JSON.stringify(build) !== JSON.stringify(cut), '增肌与减脂动作应不同');
  // 所有动作字段完整（保护 DOM 结构契约）
  const all = [...taper, ...tone, ...build, ...cut].flatMap(d => d.exercises);
  assert(all.every(e => e.name && e.sets && e.reps && e.rest && e.cue), '所有动作字段应完整');
  // 每个训练日不超过 5 个动作（slice(0,5) 仍生效）
  assert([...taper, ...tone, ...build, ...cut].every(d => d.exercises.length <= 5), '每日动作数应 ≤5');
}

console.log('=== 休息日与特殊人群不受侧重影响 ===');
{
  const p = B.getParams('v_taper');
  const rest = PlanGen.getDayExercises('休息日', 'home_none', 'none', p);
  assert(Array.isArray(rest) && rest.length === 0, '休息日不应追加动作');
  const special = PlanGen.getDayExercises('全身训练', 'home_none', 'postpartum', p);
  assert(Array.isArray(special) && special.length > 0, '特殊人群仍应产出动作');
}

console.log('=== C7/C8 约束静态核对 ===');
{
  const src = fs.readFileSync('app.js', 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(code.includes('deficitBlocked'), '守卫标记应写入 nutrition 结果');
  assert(!src.includes('瘦肚子') && !src.includes('瘦腿') && !src.includes('局部减脂'),
    '前台不得承诺局部减脂');
  // 引擎测试文件不应修改 data.js 知识库（本测试只读）
  const data = fs.readFileSync('data.js', 'utf8');
  assert(data.includes('calorieAdjust') && data.includes('minCalories'), '沿用现有热量数据');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
