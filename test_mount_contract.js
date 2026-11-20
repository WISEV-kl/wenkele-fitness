// T2 结构契约验证：buildResultHTML 输出的 DOM 必须与 weeklyPlan 严格对齐，
// 否则 WenKeleTrackerUI 的结构守卫会静默跳过挂载（打卡功能失效）。
// [INPUT]: data.js / app.js（vm 加载，无 DOM 依赖）
// [OUTPUT]: 5 目标 × 5 天数 × 有无特殊人群 的结构匹配结果
// [POS]: 训练记录闭环 UI 挂载前置契约的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

const ctx = {
  console,
  document: { getElementById: () => null, querySelectorAll: () => [], addEventListener: () => {}, createElement: () => ({ style: {} }), body: { appendChild() {} } },
  window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout,
  localStorage: { getItem: () => null, setItem() {} },
  Array, Object, String, Number, Math, JSON, Date
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n; this.FD = FITNESS_DATA;', ctx);
vm.runInContext(fs.readFileSync('body-goal.js', 'utf8') + '\n; this.WenKeleBodyGoal = WenKeleBodyGoal;', ctx);
vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n; this.X = { FitnessApp, PlanGen, Calc, NutritionGen };', ctx);

const { FitnessApp, PlanGen, Calc, NutritionGen } = ctx.X;
const FD = ctx.FD;
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

function buildResult(f) {
  const bmi = Calc.bmi(f.weightKg, f.heightCm);
  const bmr = Calc.bmr(f.weightKg, f.heightCm, f.age, f.gender);
  const tdee = Calc.tdee(bmr, parseFloat(f.activity));
  const bmiCat = Calc.bmiCategory(bmi);
  const base = PlanGen.getSystem(f.goal, f.experience, bmi, f.specialCondition);
  const system = PlanGen.applyTimeBudget(base, f.goal, f.daysPerWeek);
  const weeklyPlan = PlanGen.buildWeeklyPlan(system, f.scenario, f.specialCondition);
  const nutrition = NutritionGen.buildPlan(f, tdee, bmi);
  return {
    planId: 'p_test',
    profile: {
      heightCm: f.heightCm, weightKg: f.weightKg, age: f.age, gender: f.gender,
      bmi: bmi.toFixed(1), bmiCat, bmr: Math.round(bmr), tdee: Math.round(tdee),
      experience: FD.assessment.experienceLevels.find(e => e.value === f.experience),
      goal: FD.assessment.goals.find(g => g.value === f.goal),
      scenario: FD.assessment.scenarios.find(s => s.value === f.scenario)
    },
    system, weeklyPlan, nutrition,
    special: f.specialCondition !== 'none' ? FD.specialPopulations[f.specialCondition] : null
  };
}

const base = {
  weightKg: 70, heightCm: 175, age: 28, gender: 'male',
  experience: 'novice', scenario: 'home_none', activity: '1.55',
  specialCondition: 'none'
};
const goals = ['muscle', 'fatloss', 'strength', 'conditioning', 'posture'];
const days = [2, 3, 4, 5, 6];

console.log('=== 结构契约：day-block / exercise-item 数量必须与 weeklyPlan 对齐 ===');
goals.forEach(goal => {
  days.forEach(d => {
    const f = { ...base, goal, daysPerWeek: d };
    const result = buildResult(f);
    const html = FitnessApp.buildResultHTML(result);
    const blocks = (html.match(/class="day-block"/g) || []).length;
    const items = (html.match(/class="exercise-item"/g) || []).length;
    const exTotal = result.weeklyPlan.reduce((n, day) => n + day.exercises.length, 0);
    const err = `${goal}/${d}天: blocks ${blocks} vs ${result.weeklyPlan.length}, items ${items} vs ${exTotal}`;
    assert(blocks === result.weeklyPlan.length, err);
    assert(items === exTotal, err);
  });
});
console.log(`  已校验 ${goals.length * days.length} 种组合`);

console.log('=== 特殊人群 + 健身房场景（动作替换后仍须对齐）===');
['office', 'elderly', 'postpartum', 'youth', 'obese'].forEach(sp => {
  const f = { ...base, goal: 'muscle', daysPerWeek: 4, scenario: 'gym', specialCondition: sp };
  const result = buildResult(f);
  const html = FitnessApp.buildResultHTML(result);
  const blocks = (html.match(/class="day-block"/g) || []).length;
  const items = (html.match(/class="exercise-item"/g) || []).length;
  const exTotal = result.weeklyPlan.reduce((n, day) => n + day.exercises.length, 0);
  assert(blocks === result.weeklyPlan.length && items === exTotal, `special=${sp}: ${blocks}/${items} vs ${result.weeklyPlan.length}/${exTotal}`);
});
console.log('  已校验 5 类特殊人群');

console.log('=== 证据区与建议卡片契约 ===');
{
  const result = buildResult({ ...base, goal: 'muscle', daysPerWeek: 3 });
  const html = FitnessApp.buildResultHTML(result);
  // 2026-11-20 规格变更：哥明确「依据与安全不要显示」「为什么这样安排频率与分化不给用户看」
  assert(!html.includes('evidence-card'), '循证依据卡已隐藏（数据仍保留在 r）');
  assert(!html.includes('rationale'), '时间预算推理说明已隐藏（内部知道即可）');
  assert((html.match(/class="result-card/g) || []).length >= 6, '结果卡片数量满足精简后下限');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
