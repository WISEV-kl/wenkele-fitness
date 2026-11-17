// 训练侧重入口验收（specs/2026-11-17-training-focus-entry/validation.md）
// [INPUT]: data.js / body-goal.js / training-focus.js / app.js / db.js（vm 加载）
// [OUTPUT]: 断言结果与退出码
// [POS]: 审计 #1 三体系入口恢复的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function load() {
  const stub = { addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {}, dataset: {}, hidden: false, querySelectorAll() { return []; }, querySelector() { return null; } };
  const els = {};
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem() { return null; }, setItem() {} },
    document: {
      getElementById(id) { return els[id] || (els[id] = { ...stub }); },
      querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; }, body: { appendChild() {} }
    },
    window: { scrollTo() {}, pageYOffset: 0 }, navigator: {}, setTimeout, clearTimeout, showToast() {},
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite, parseFloat
  };
  ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  const mods = { 'data.js': 'FITNESS_DATA', 'tracker.js': 'WenKeleTracker', 'body-goal.js': 'WenKeleBodyGoal', 'training-focus.js': 'WenKeleTrainingFocus' };
  Object.entries(mods).forEach(([f, n]) => vm.runInContext(fs.readFileSync(f, 'utf8') + `\n;this.${n} = ${n};`, ctx));
  vm.runInContext(fs.readFileSync('db.js', 'utf8') + '\n;this.WDB = WenKeleDB;', ctx);
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n;this.X = { FitnessApp, PlanGen, Calc };', ctx);
  return ctx;
}

const ctx = load();
const T = ctx.WenKeleTrainingFocus;
const { FitnessApp, PlanGen } = ctx.X;

console.log('=== T1 取值域与派生 ===');
{
  assert(T.VALUES.join(',') === 'auto,strength,conditioning,posture', '四值取值域');
  assert(T.LABELS.auto === '均衡发展' && T.LABELS.strength === '力量优先', '正式分类名');
  assert(T.GOALS.length === 5, '支持 5 体系');
  assert(T.validate('auto') && !T.validate('bogus') && !T.validate(null), '取值校验');
  assert(T.deriveGoal('cut', 'auto') === 'fatloss', 'auto 跟随减脂方向');
  assert(T.deriveGoal('tone', 'auto') === 'muscle', 'auto 跟随塑形方向');
  assert(T.deriveGoal('v_taper', 'auto') === 'muscle', 'auto 跟随男生方向');
  assert(T.deriveGoal('cut', 'strength') === 'strength', '显式力量不被方向覆盖');
  assert(T.deriveGoal('build', 'conditioning') === 'conditioning', '显式体能');
  assert(T.deriveGoal('tone', 'posture') === 'posture', '显式体态');
  assert(T.deriveGoal('cut', null) === 'fatloss', 'null 降级 auto');
  assert(T.deriveGoal('cut', 'bogus') === 'fatloss', '非法值降级 auto');
  assert(T.fromResult({ trainingFocus: 'strength' }) === 'strength', '新方案直读');
  assert(T.fromResult({ profile: { gender: 'female' } }) === 'auto', '旧方案 → auto');
  assert(T.fromResult({ trainingFocus: 'hack' }) === 'auto', '非法旧值 → auto');
}

console.log('=== T1 体态互斥规则 ===');
{
  assert(T.getAskExtension('posture').skipFocus === true, '体态优先应 skipFocus');
  assert(T.getAskExtension('auto').skipFocus === false, '均衡不应 skipFocus');
  assert(T.getAskExtension('strength').skipFocus === false, '力量不应 skipFocus');
  assert(T.getLabel('auto') === '跟随方向', 'auto 展示文案');
  assert(T.getLabel('posture') === '体态优先', '正式名展示');
}

console.log('=== T2 表单与派生（C1/C2/C3）===');
{
  const html = fs.readFileSync('app.html', 'utf8');
  assert((html.match(/data-step=/g) || []).length === 4, '仍 4 步');
  assert((html.match(/name="trainingFocus"/g) || []).length === 4, '训练侧重 4 个选项');
  assert(html.includes('id="trainingFocusField"'), '字段容器存在');
  assert(html.indexOf('id="trainingFocusField"') < html.indexOf('name="daysPerWeek"'), '侧重在天数字段之前');
  assert(!(html.includes('hack')), '无异常值');
  const app = FitnessApp;
  [['auto', 'fatloss'], ['strength', 'strength'], ['conditioning', 'conditioning'], ['posture', 'posture'], [null, 'fatloss']]
    .forEach(([tf, exp]) => {
      app.state.form.bodyGoal = 'cut';
      app.state.form.trainingFocus = tf;
      app.applyDerivedGoal();
      assert(app.state.form.goal === exp, `切步不覆盖：${tf} → ${exp}`);
    });
  assert(app.getTotalSteps() === 4, 'getTotalSteps 仍 4');
}

console.log('=== T3 planId 隔离（C5）===');
{
  const base = {
    heightCm: 165, weightKg: 55, age: 26, gender: 'female', experience: 'novice',
    scenario: 'home_none', activity: 1.55, daysPerWeek: 3, bodyGoal: 'cut',
    specialCondition: 'none'
  };
  const ids = T.VALUES.map(tf => FitnessApp.makePlanId({ ...base, trainingFocus: tf }));
  console.log('  ', ids.join(' | '));
  assert(new Set(ids).size === 4, '四侧重必须产生四个不同 planId');
  assert(FitnessApp.makePlanId({ ...base, trainingFocus: 'strength' }) ===
    FitnessApp.makePlanId({ ...base, trainingFocus: 'strength' }), '同侧重稳定复现');
}

console.log('=== T3 三体系入口恢复（核心回归）===');
{
  const plans = T.VALUES.map(tf => {
    const goal = T.deriveGoal('cut', tf);
    const sys = PlanGen.getSystem(goal, 'novice', 22, 'none');
    return PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', { level: 'novice' });
  });
  const names = plans.map(p => p[0].exercises.map(e => e.name).join('/'));
  console.log('  auto:         ', names[0]);
  console.log('  strength:     ', names[1]);
  console.log('  conditioning: ', names[2]);
  console.log('  posture:      ', names[3]);
  assert(new Set(names).size === 4, '四体系动作应互不相同（三体系入口确实恢复）');
  assert(plans.every(p => p.every(d => d.exercises.every(e => e.name && e.sets))), '动作字段完整');
}

console.log('=== T3 skipFocus 互斥与向后兼容（C4）===');
{
  const mk = () => [{ group: '胸部', name: '标准俯卧撑' }, { group: '腿部', name: '徒手深蹲' }];
  const a = mk(), b = mk(), d = mk();
  PlanGen.applyFocus(a, { chest: 2, back: 2 }, false, '全身训练');
  PlanGen.applyFocus(b, { chest: 2, back: 2 }, false, '全身训练', false);
  PlanGen.applyFocus(d, { chest: 2, back: 2 }, false, '全身训练', true);
  assert(a.length === 3, '不传 skipFocus 应追加高权重肌群');
  assert(JSON.stringify(a) === JSON.stringify(b), '不传与 false 行为一致');
  assert(d.length === 2, 'skipFocus=true 不应追加（体态互斥）');
}

console.log('=== C6/C7/C8 静态门禁 ===');
{
  const appSrc = fs.readFileSync('app.js', 'utf8');
  const code = strip(appSrc);
  assert(code.includes('getSystem') && code.includes('applyTimeBudget'), '引擎仍在');
  // 禁用词门禁：瘦某部位/排行榜是本规格 C7 明确禁止的；
  // RPE 量表与「周容量由经验决定」是既有面向用户的说明文案（早于本批次），不属本次新增，不在此误伤。
  assert(!(/(瘦肚子|瘦腿|局部减脂|排行榜|体型打分)/.test(code)), '无禁用词');
  const tfCode = strip(fs.readFileSync('training-focus.js', 'utf8'))
    + strip(fs.readFileSync('app.html', 'utf8').match(/<div class="field" id="trainingFocusField">[\s\S]*?<\/div>\s*<\/div>/)?.[0] || '');
  assert(!/(RPE|周容量|一致性|相对力量)/.test(tfCode), '本次新增内容无循证术语');
  const tf = fs.readFileSync('training-focus.js', 'utf8');
  assert(tf.split('\n').length <= 400, '模块 ≤400 行');
  assert(!/(\+\s*250|\-\s*400|calorieAdjust)/.test(strip(tf)), '不定义热量常量');
  const html = fs.readFileSync('app.html', 'utf8');
  assert(html.indexOf('training-focus.js') < html.indexOf('app.js'), '脚本顺序正确');
  const db = fs.readFileSync('db.js', 'utf8');
  assert(db.includes('trainingFocus'), 'db 摘要含 trainingFocus');
  assert(appSrc.includes('f.trainingFocus, f.specialCondition'), 'makePlanId 纳入 trainingFocus');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
