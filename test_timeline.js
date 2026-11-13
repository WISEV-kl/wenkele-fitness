// 时间预算 + 循证依据专项验证
// [INPUT]: data.js / app.js 的 PlanGen
// [OUTPUT]: 天数是否改变日程、分化名是否符合 skill 表、矫正语义 bug 是否修复、证据数据完整性
// [POS]: 补齐规格缺口后的回归测试
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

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
  window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n; this.FD = FITNESS_DATA;', ctx);
vm.runInContext(fs.readFileSync('app.js', 'utf8') + '\n; this.X = { PlanGen, Calc, NutritionGen };', ctx);

const { PlanGen } = ctx.X;
const FD = ctx.FD;
let pass = 0, fail = 0;
const assert = (cond, msg) => { if (cond) { pass++; } else { fail++; console.log('  FAIL:', msg); } };

console.log('=== 用例 1：同一用户 2/3/4/5/6 天，日程数必须等于天数 ===');
[2, 3, 4, 5, 6].forEach(days => {
  const base = PlanGen.getSystem('muscle', 'intermediate', 22.9, 'none');
  const sys = PlanGen.applyTimeBudget(base, 'muscle', days);
  console.log(`  ${days}天 -> ${sys.split} | ${sys.frequency} | 日程 ${sys.schedule.length} 天: ${sys.schedule.map(d => d.day).join('/')}`);
  assert(sys.schedule.length === days, `${days}天日程数量应为 ${days}`);
  assert(sys.frequency === `每周 ${days} 次`, `${days}天频率文案`);
  assert(!!sys.timeBudget, `${days}天应带 timeBudget 说明`);
  assert(sys.volume === base.volume, `${days}天不应改变周容量（经验决定）`);
  const week = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none');
  const badDays = week.filter(d => d.exercises.length === 0);
  assert(badDays.length === 0, `${days}天不应有空动作训练日，实际空: ${badDays.map(d => d.focus).join(',')}`);
});

console.log('\n=== 用例 2：增肌分化名严格遵循 skill「按时间预算选择」表 ===');
const expectSplit = {
  2: '全身分化', 3: '全身分化', 4: '上下肢分化', 5: '推拉腿 + 补强', 6: '推拉腿 × 2'
};
Object.entries(expectSplit).forEach(([days, keyword]) => {
  const base = PlanGen.getSystem('muscle', 'advanced', 22.9, 'none');
  const sys = PlanGen.applyTimeBudget(base, 'muscle', Number(days));
  console.log(`  ${days}天 -> ${sys.split}`);
  assert(sys.split.includes(keyword), `${days}天分化名应含「${keyword}」`);
});

console.log('\n=== 用例 3：非增肌目标不套用增肌分化名（保留各自体系） ===');
[['fatloss', '力量保留'], ['posture', '评估'], ['conditioning', '循环'], ['strength', '5x5']].forEach(([goal, keyword]) => {
  const base = PlanGen.getSystem(goal, 'beginner', 22.9, 'none');
  const sys = PlanGen.applyTimeBudget(base, goal, 4);
  console.log(`  ${goal} 4天 -> ${sys.split}`);
  assert(sys.split === base.split, `${goal} 不应被改写成增肌分化名`);
  assert(sys.split.includes(keyword), `${goal} 体系名应含「${keyword}」`);
  const week = PlanGen.buildWeeklyPlan(sys, 'home_none', 'none');
  assert(week.length === 4, `${goal} 4天应有 4 个训练日`);
  assert(week.every(d => d.exercises.length > 0), `${goal} 不应有空动作训练日`);
});

console.log('\n=== 用例 4：体态矫正语义 bug 修复（不再误选胸部动作） ===');
const postureBase = PlanGen.getSystem('posture', 'beginner', 22.9, 'office');
const postureSys = PlanGen.applyTimeBudget(postureBase, 'posture', 3);
const postureWeek = PlanGen.buildWeeklyPlan(postureSys, 'home_none', 'none');
postureWeek.forEach(d => {
  const names = d.exercises.map(e => e.name).join('、');
  console.log(`  ${d.day} [${d.focus}] -> ${names}`);
  // 仅「纯矫正日」断言不含胸部动作；整合动作模式按 skill 定义本就含推举类，不在此约束内
  if (d.focus.includes('矫正')) {
    assert(!names.includes('俯卧撑'), `矫正日不应选俯卧撑（胸部动作）: ${d.focus}`);
  }
});

console.log('\n=== 用例 5：循证依据数据完整性 ===');
const ev = FD.evidence;
console.log(`  主题 ${ev.topics.length} 类 | 等级 ${ev.levels.length} 档 | 缺失声明 ${ev.gaps.length} 项`);
assert(ev.topics.length === 6, '应有 6 类证据主题');
assert(ev.levels.length === 4, '应有 A-D 4 档');
assert(ev.gaps.length >= 4, '应保留缺失证据声明');
assert(ev.topics.every(t => t.citations && t.citations.length > 0 && t.findings && t.applied && t.grade), '每个主题应有文献/发现/应用/等级');
assert(!!ev.formulaNote, '应声明公式与文献结论的区别');
assert(FD.timeBudget.options.length === 5, '应有 5 个天数档位');
assert(Object.keys(FD.timeBudget.focusTemplates).length === 5, '应覆盖 5 个目标');
FD.timeBudget.options.forEach(o => {
  assert(o.weekdays.length === o.days, `${o.days}天应有 ${o.days} 个星期分布`);
  ['muscle', 'fatloss', 'strength', 'conditioning', 'posture'].forEach(g => {
    assert(FD.timeBudget.focusTemplates[g][o.days].length === o.days, `${g} 的 ${o.days}天 focus 模板数量应匹配`);
  });
});

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
