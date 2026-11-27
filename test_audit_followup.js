// 产品审计后续验收（specs/2026-11-17-audit-followup/validation.md）
// [INPUT]: audit-followup.js + 相关模块（vm 加载，DOM/存储桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: P1 导出 / P2 草稿 / P3 导航 / P4 无障碍 / P5 能力建议的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function makeCtx() {
  const store = {};
  const ls = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v) { store[k] = String(v); },
    removeItem(k) { delete store[k]; }
  };
  const stub = {
    addEventListener() {}, classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    style: {}, dataset: {}, hidden: false, querySelectorAll() { return []; }, querySelector() { return null; },
    setAttribute() {}, scrollIntoView() {}, closest() { return null; }
  };
  const els = {};
  const ctx = {
    console, crypto: require('crypto').webcrypto, Date, Math, JSON, Set, Array, Object,
    String, Number, isNaN, isFinite, parseFloat, setTimeout, clearTimeout, showToast() {},
    localStorage: ls, sessionStorage: ls,
    Blob: function (parts) { this.parts = parts; },
    URL: { createObjectURL() { return 'blob:mock'; }, revokeObjectURL() {} },
    document: {
      getElementById(id) { return els[id] || (els[id] = { ...stub }); },
      querySelectorAll() { return []; }, querySelector() { return null; },
      addEventListener() {}, createElement() { return { style: {}, setAttribute() {} }; },
      body: { appendChild() {} }
    },
    window: { scrollTo() {} }
  };
  ctx.globalThis = ctx; ctx.window = ctx; vm.createContext(ctx);
  const mods = {
    'data.js': 'FITNESS_DATA', 'tracker.js': 'WenKeleTracker', 'body-goal.js': 'WenKeleBodyGoal',
    'training-focus.js': 'WenKeleTrainingFocus', 'ability.js': 'WenKeleAbility',
    'audit-followup.js': 'WenKeleAuditFollowup'
  };
  Object.entries(mods).forEach(([f, n]) => vm.runInContext(fs.readFileSync(f, 'utf8') + `\n;this.${n} = ${n};`, ctx));
  vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n;this.X = { FitnessApp, PlanGen, NutritionGen, Calc };', ctx);
  return ctx;
}

const ctx = makeCtx();
const F = ctx.WenKeleAuditFollowup;
const A = ctx.WenKeleAbility;
const { FitnessApp, PlanGen, NutritionGen, Calc } = ctx.X;

console.log('=== P1 数据导出 ===');
{
  const result = { planId: 'p1', weeklyPlan: [], nutrition: { targetCal: 2000 } };
  const d = F.exportData(result);
  assert(d.version === 3, '版本号（v3 含 bodylog+street）');
  assert(typeof d.exportedAt === 'string' && d.exportedAt.includes('T'), '时间戳');
  assert(d.plan === result, '方案块原样');
  assert(d.records && typeof d.records === 'object', '打卡块');
  assert(Array.isArray(d.events), '事件块是数组');
  assert(d.ability && typeof d.ability === 'object', '能力块');
  const down = F.downloadJSON(result);
  assert(down.ok && down.name.match(/^wenkele-data-\d{4}-\d{2}-\d{2}\.json$/), `文件名格式：${down.name}`);
  assert(down.bytes > 0, '有内容');
}

console.log('=== P2 草稿保存（白名单 + 降级）===');
{
  F.clearDraft();
  const form = {
    heightCm: 165, weightKg: 55, gender: 'female', bodyGoal: 'cut',
    trainingFocus: 'strength', goal: 'strength', evilField: 'hack'
  };
  assert(F.saveDraft(form) === true, '保存成功');
  const got = F.loadDraft();
  assert(got && got.trainingFocus === 'strength', '读出侧重');
  assert(!('evilField' in got), '白名单过滤未知字段');
  ctx.sessionStorage.setItem(F.DRAFT_KEY, '{bad json');
  assert(F.loadDraft() === null, '损坏 JSON 降级');
  F.clearDraft();
  assert(F.loadDraft() === null, '清除生效');
}

console.log('=== P3 结果页目录 ===');
{
  assert(F.NAV_ITEMS.length === 6, '6 项目录');
  const nav = F.navHTML();
  assert((nav.match(/af-nav-item/g) || []).length === 6, '渲染 6 个按钮');
  assert(nav.includes('aria-label="结果页目录"'), '目录有可读名');
  const appSrc = fs.readFileSync('app.js', 'utf8');
  const html = fs.readFileSync('app.html', 'utf8');
  F.NAV_ITEMS.forEach(i => {
    assert(appSrc.includes(`id="${i.id}"`) || html.includes(`id="${i.id}"`), `锚点 ${i.id} 存在`);
  });
  assert(appSrc.includes('data-af-nav'), '事件委托标记存在');
  assert(appSrc.includes('btnExportData'), '导出按钮接线');
}

console.log('=== P4 无障碍 ===');
{
  const html = fs.readFileSync('app.html', 'utf8');
  const inputs = (html.match(/<input\b/g) || []).length;
  const labelled = (html.match(/aria-label=/g) || []).length;
  console.log('  input:', inputs, '| aria-label:', labelled);
  assert(labelled >= inputs, '每个 input 都有可读名');
  assert((html.match(/role="radiogroup"/g) || []).length >= 8, 'radio 组语义');
  const auditSrc = fs.readFileSync('audit-followup.js', 'utf8');
  assert(auditSrc.includes("setAttribute('role', 'tablist')"), 'Tablist role 在模块中补齐');
  assert(auditSrc.includes("setAttribute('role', 'tab')"), 'Tab role 在模块中补齐');
  const appSrc = fs.readFileSync('app.js', 'utf8');
  assert(appSrc.includes("setAttribute('aria-selected'"), 'Tab 选中态同步');
  assert(F.enhanceA11y() >= 0, 'enhanceA11y 不崩');
}

console.log('=== P5 能力起点建议（条件正确）===');
{
  A.setOnboarding({ push: 'D', squat: 'A', plank: 'D', pull: 'D', cardio: 'D' });
  const weakLeg = { weeklyPlan: [{ exercises: [{ group: '腿部', name: '徒手深蹲' }] }] };
  const noLeg = { weeklyPlan: [{ exercises: [{ group: '胸部', name: '俯卧撑' }] }] };
  const hint = F.buildStartHint(weakLeg, 'none');
  assert(hint && hint.label === '腿力', '腿最弱 → 显示腿力建议');
  assert(hint && hint.text.includes('腿力'), '文案含轴名');
  assert(!/(排名|评分|百分比|短板|落后)/.test(hint.text), '文案无排名评分');
  assert(F.buildStartHint(noLeg, 'none') === null, '方案无对应肌群 → 不显示（不撒谎）');
  ['youth', 'elderly', 'postpartum'].forEach(sc =>
    assert(F.buildStartHint(weakLeg, sc) === null, `${sc} 不显示`));
  assert(F.buildStartHint(null, 'none') === null, '无结果不显示');
}

console.log('=== P5 铁律：引擎输出零改 ===');
{
  const form = {
    heightCm: 165, weightKg: 55, age: 26, gender: 'female', bodyGoal: 'cut',
    trainingFocus: 'auto', experience: 'novice', goal: 'fatloss', scenario: 'home_none',
    daysPerWeek: 3, activity: 1.55, specialCondition: 'none'
  };
  function output(c) {
    const bmi = c.X.Calc.bmi(55, 165);
    const tdee = c.X.Calc.tdee(c.X.Calc.bmr(55, 165, 26, 'female'), 1.55);
    const sys = c.X.PlanGen.getSystem('fatloss', 'novice', bmi, 'none');
    return JSON.stringify({
      weeklyPlan: c.X.PlanGen.buildWeeklyPlan(sys, 'home_none', 'none', null),
      nutrition: c.X.NutritionGen.buildPlan(form, tdee, bmi, 'deficit')
    });
  }
  const without = output(makeCtx());
  const withAbilityCtx = makeCtx();
  withAbilityCtx.WenKeleAbility.setOnboarding({ push: 'D', squat: 'A', plank: 'D', pull: 'D', cardio: 'D' });
  const withAbility = output(withAbilityCtx);
  assert(without === withAbility, '能力数据有无 → weeklyPlan+nutrition 逐字相同');
  const appSrc = fs.readFileSync('app.js', 'utf8');
  assert(!/WenKeleAbility[^\n]*getSystem/.test(strip(appSrc)), '能力数据未进入 getSystem');
}

console.log('=== C2/C5/C6 静态门禁 ===');
{
  const app = strip(fs.readFileSync('app.js', 'utf8'));
  const audit = strip(fs.readFileSync('audit-followup.js', 'utf8'));
  assert(/getSystem/.test(app) && /buildWeeklyPlan/.test(app), '训练引擎仍在');
  assert(!/(瘦肚子|瘦腿|局部减脂|排行榜|体型打分|周容量|相对力量)/.test(audit), '新增模块无禁用词');
  assert(!/fetch\(|XMLHttpRequest|require\(/.test(audit), '无网络请求/依赖');
  assert(fs.readFileSync('audit-followup.js', 'utf8').split('\n').length <= 400, '模块 ≤400 行');
  const html = fs.readFileSync('app.html', 'utf8');
  assert(html.indexOf('audit-followup.js') < html.indexOf('app.js'), '脚本顺序正确');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
