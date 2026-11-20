// 端到端逻辑验证：模拟浏览器环境加载 data.js + app.js 纯逻辑模块
const fs = require('fs');
const vm = require('vm');

// DOM 最小桩
const stubEl = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, dataset: {}, querySelectorAll() { return []; }, querySelector() { return null; } };
const ctx = {
  console,
  crypto: require('crypto').webcrypto,
  localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } },
  document: {
    getElementById() { return { ...stubEl, addEventListener() {} }; },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement() { return { style: {}, setAttribute() {} }; },
    body: { appendChild() {} }
  },
  window: { scrollTo() {} },
  navigator: {},
  setTimeout, clearTimeout
};
ctx.globalThis = ctx;
vm.createContext(ctx);

const dataSrc = fs.readFileSync('data.js', 'utf8');
const appSrc = fs.readFileSync('app.js', 'utf8');
vm.runInContext(dataSrc + '\n; this.FITNESS_DATA = FITNESS_DATA;', ctx);
vm.runInContext(appSrc + '\n; this.__X = { Calc, PlanGen, NutritionGen };', ctx);

const { Calc, PlanGen, NutritionGen } = ctx.__X;
const FD = ctx.FITNESS_DATA;

// ---- 用例 1：入门增肌 居家 ----
let f = { weightKg: 70, heightCm: 175, age: 28, gender: 'male', goal: 'muscle', experience: 'novice', scenario: 'home_none', specialCondition: 'none' };
let bmi = Calc.bmi(f.weightKg, f.heightCm);
let bmr = Calc.bmr(f.weightKg, f.heightCm, f.age, f.gender);
let tdee = Calc.tdee(bmr, 1.55);
let sys = PlanGen.getSystem(f.goal, f.experience, bmi, f.specialCondition);
let week = PlanGen.buildWeeklyPlan(sys, f.scenario, f.specialCondition);
let nut = NutritionGen.buildPlan(f, tdee, bmi);

console.log('=== 用例1：入门增肌 居家无器械 ===');
console.log('体系:', sys.split);
week.forEach(d => {
  const names = d.exercises.map(e => e.name).join('、') || '休息';
  console.log(`  ${d.day} [${d.focus}] -> ${names}`);
});
console.log('热量:', nut.targetCal, 'kcal | 蛋白质:', nut.protein.min, '-', nut.protein.max, 'g');

// 校验每个训练日动作字段完整
let bad = 0;
week.forEach(d => d.exercises.forEach(e => {
  ['name','sets','reps','rest','cue','progress'].forEach(k => { if (!e[k]) { bad++; console.log('  MISSING', k, 'in', e.name); } });
}));

// ---- 用例 2：中级减脂 健身房 ----
f = { weightKg: 85, heightCm: 170, age: 35, gender: 'female', goal: 'fatloss', experience: 'intermediate', scenario: 'gym', specialCondition: 'none' };
bmi = Calc.bmi(f.weightKg, f.heightCm);
bmr = Calc.bmr(f.weightKg, f.heightCm, f.age, f.gender);
tdee = Calc.tdee(bmr, 1.375);
sys = PlanGen.getSystem(f.goal, f.experience, bmi, f.specialCondition);
week = PlanGen.buildWeeklyPlan(sys, f.scenario, f.specialCondition);
nut = NutritionGen.buildPlan(f, tdee, bmi);

console.log('\n=== 用例2：中级减脂 健身房 ===');
console.log('BMI:', bmi.toFixed(1), '| 体系:', sys.split);
week.forEach(d => {
  const names = d.exercises.map(e => e.name).join('、') || '休息';
  console.log(`  ${d.day} [${d.focus}] -> ${names}`);
});
console.log('热量:', nut.targetCal, 'kcal | 最低红线:', nut.minCal);
week.forEach(d => d.exercises.forEach(e => {
  ['name','sets','reps','rest','cue','progress'].forEach(k => { if (!e[k]) { bad++; console.log('  MISSING', k, 'in', e.name); } });
}));

// ---- 用例 3：体态矫正 + 久坐办公族 ----
f = { weightKg: 65, heightCm: 168, age: 30, gender: 'male', goal: 'posture', experience: 'beginner', scenario: 'home_simple', specialCondition: 'office' };
bmi = Calc.bmi(f.weightKg, f.heightCm);
sys = PlanGen.getSystem(f.goal, f.experience, bmi, f.specialCondition);
week = PlanGen.buildWeeklyPlan(sys, f.scenario, f.specialCondition);

console.log('\n=== 用例3：体态矫正 久坐办公族 ===');
console.log('体系:', sys.split);
week.forEach(d => {
  const names = d.exercises.map(e => e.name).join('、') || '休息';
  console.log(`  ${d.day} [${d.focus}] -> ${names}`);
});

console.log('\n' + (bad === 0 ? 'E2E LOGIC OK — 三个用例动作字段全部完整' : 'E2E FAILED: ' + bad + ' 个字段缺失'));
// 门禁必须真实失败：否则全量测试脚本把缺失字段误判为通过
if (bad > 0) process.exit(1);
