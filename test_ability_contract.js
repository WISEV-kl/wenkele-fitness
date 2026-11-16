// T7 验收：能力地图 T4-T6 契约一致性（specs/2026-11-14-ability-map/plan.md T7）
// [INPUT]: ability.js / ability-ui.js / ability-report.js / app.html（vm 加载 + DOM 桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: 面板、段位、自测、报告的一致性门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function Box(id) {
  const b = {
    id, innerHTML: '', style: {}, hidden: false, _kid: {},
    addEventListener() {}, querySelectorAll() { return []; },
    querySelector(s) { return this._kid[s] || null; }
  };
  return b;
}

function load() {
  const ls = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
  const panels = {};
  const ctx = {
    console, crypto: require('crypto').webcrypto, localStorage: ls,
    sessionStorage: { getItem() { return null; }, setItem() {} },
    document: {
      getElementById(id) { return panels[id] || (panels[id] = Box(id)); },
      querySelector() { return null; }, querySelectorAll() { return []; },
      addEventListener() {}, createElement() { return Box('x'); }, body: { appendChild() {} }
    },
    window: { scrollTo() {} }, navigator: {}, setTimeout, clearTimeout, showToast() {},
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite
  };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['data.js', 'tracker.js', 'ability.js', 'ability-ui.js', 'ability-report.js']) {
    const name = f === 'data.js' ? 'FITNESS_DATA' : f === 'tracker.js' ? 'WenKeleTracker'
      : f === 'ability.js' ? 'WenKeleAbility' : f === 'ability-ui.js' ? 'WenKeleAbilityUI' : 'WenKeleAbilityReport';
    vm.runInContext(fs.readFileSync(f, 'utf8') + `\n;this.${name} = ${name};`, ctx);
  }
  return { ctx, panels };
}

console.log('=== 面板 + 段位 + 节点渲染一致性 ===');
{
  const { ctx, panels } = load();
  ctx.WenKeleAbility.setOnboarding({ push: 'B', squat: 'C', plank: 'B', pull: 'A', cardio: 'D' });
  const root = ctx.document.getElementById('abilityPanel'); // 触发懒创建
  root._kid['#abilityTier'] = Box('abilityTier');
  root._kid['#abilityNodes'] = Box('abilityNodes');
  root._kid['#abilitySelfTest'] = Box('abilitySelfTest');
  root._kid['#abilityReport'] = Box('abilityReport');
  ctx.WenKeleAbilityUI.mountAbilityPanel();
  assert(root.innerHTML.includes('id="abilityTier"'), '面板应含段位容器');
  assert(root.innerHTML.includes('id="abilityNodes"'), '面板应含节点容器');
  assert(root.innerHTML.includes('id="abilitySelfTest"'), '面板应含自测容器');
  assert(root.innerHTML.includes('id="abilityReport"'), '面板应含报告容器');
  assert((root._kid['#abilityTier'].innerHTML.match(/ab-tier-step/g) || []).length === 9, '段位应 9 层');
  assert((root._kid['#abilityNodes'].innerHTML.match(/ab-node-line/g) || []).length === 5, '节点应 5 条线');
  // 段位与数据层一致
  const tier = ctx.WenKeleAbility.getTier();
  assert(root._kid['#abilityTier'].innerHTML.includes(`第 ${tier} / 9 层`), '显示层数应等于数据层');
}

console.log('=== T5 自测：到期轻提示与特殊人群 ===');
{
  const { ctx } = load();
  const R = ctx.WenKeleAbilityReport;
  assert(R.isSelfTestAllowed('office') === true, '办公室人群可自测');
  assert(R.isSelfTestAllowed('youth') === false, '青少年禁自测');
  assert(R.isSelfTestAllowed('postpartum') === false, '产后禁自测');
  assert(R.isSelfTestAllowed('elderly') === false, '中老年禁自测');
  assert(R.SELF_TESTS.length === 5, '自测应 5 轴');
  assert(R.SELF_TESTS.every(t => t.grades.length === 4), '每轴 ABCD 四档');
  assert(R.GRADE_LETTERS.join('') === 'ABCD', '档位字母');
}

console.log('=== T6 报告：只由点击生成、无排名术语 ===');
{
  const { ctx } = load();
  ctx.WenKeleAbility.setOnboarding({ push: 'D', squat: 'B', plank: 'C', pull: 'A', cardio: 'D' });
  const R = ctx.WenKeleAbilityReport;
  const report = ctx.WenKeleAbility.buildReport();
  const html = R.renderReport(report);
  assert(html.includes('第 1 层'), '报告含段位');
  assert(html.includes(report.weakest.label), `报告含最短轴 ${report.weakest.label}`);
  assert(!/(排名|短板|落后|百分比|\d+%)/.test(html), '报告不得含排名/短板/百分比');
  assert(ctx.WenKeleAbility.getState().reports.length === 0, '未点生成前不应写入报告');
  ctx.WenKeleAbility.saveReport(report);
  assert(ctx.WenKeleAbility.getState().reports.length === 1, '点击后应写入报告');
}

console.log('=== C1/C7/C14 静态核对 ===');
{
  const ui = fs.readFileSync('ability-ui.js', 'utf8');
  const rep = fs.readFileSync('ability-report.js', 'utf8');
  const html = fs.readFileSync('app.html', 'utf8');
  const code = strip(ui + rep);
  assert(!/(周容量|RPE|一致性|相对力量)/.test(code), '前台不得出现循证术语');
  assert(!(/(瘦肚子|瘦腿|局部减脂|排行榜|体型打分)/.test(code)), '不得出现禁用词');
  assert(ui.split('\n').length <= 400, `ability-ui.js 应 ≤400 行，实际 ${ui.split('\n').length}`);
  assert(rep.split('\n').length <= 400, `ability-report.js 应 ≤400 行，实际 ${rep.split('\n').length}`);
  assert(html.includes('src="ability-report.js"'), 'app.html 应引入 ability-report.js');
  const order = ['ability.js', 'ability-ui.js', 'ability-report.js', 'body-goal.js', 'app.js'];
  let prev = -1;
  order.forEach(f => { const i = html.indexOf(f); assert(i > prev, `${f} 脚本顺序`); prev = i; });
  // 4 个埋点齐全
  const all = fs.readFileSync('ability-ui.js', 'utf8') + fs.readFileSync('ability-report.js', 'utf8');
  ['onboarding_done', 'onboarding_skipped', 'self_test_done', 'report_generated'].forEach(e => {
    assert(all.includes(e), `应埋点 ${e}`);
  });
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
