// T2/T3 渲染契约：问卷与六边形面板必须真的产出 DOM，防止「代码在、控件不显示」
// [INPUT]: tracker.js / ability.js / ability-ui.js（vm 加载 + 轻量 DOM 桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: 能力地图 UI 层的结构门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

function El(id) {
  return {
    id, children: [], attrs: {}, dataset: {}, style: {}, _html: '', hidden: false, disabled: false,
    classList: { _s: new Set(), add() {}, remove() {}, toggle() {}, contains() { return false; } },
    set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; },
    addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; },
    appendChild(c) { this.children.push(c); return c; },
    insertBefore(c) { this.children.unshift(c); return c; },
    set textContent(v) { this._t = v; }, get textContent() { return this._t || ''; }
  };
}

function makeCtx() {
  const store = {}, sess = {}, els = {};
  ['abilityOnboarding', 'abilityPanel', 'resultView', 'viewTabs', 'abDone', 'abSkip']
    .forEach(k => { els[k] = El(k); });
  const ctx = {
    console, crypto: require('crypto').webcrypto,
    localStorage: {
      getItem: k => Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null,
      setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }
    },
    sessionStorage: {
      getItem: k => Object.prototype.hasOwnProperty.call(sess, k) ? sess[k] : null,
      setItem: (k, v) => { sess[k] = String(v); }
    },
    document: {
      getElementById: id => els[id] || null,
      createElement: () => El('new'), querySelector: () => null, querySelectorAll: () => []
    },
    showToast: () => {}, Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite
  };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('ability.js', 'utf8') + '\n; this.WenKeleAbility = WenKeleAbility;', ctx);
  vm.runInContext(fs.readFileSync('ability-ui.js', 'utf8') + '\n; this.WenKeleAbilityUI = WenKeleAbilityUI;', ctx);
  return { ctx, els };
}

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

console.log('=== T2 开场问卷渲染契约 ===');
{
  const { ctx, els } = makeCtx();
  ctx.WenKeleAbilityUI.mountOnboarding();
  const h = els.abilityOnboarding.innerHTML;
  assert(els.abilityOnboarding.hidden === false, '首次访问问卷应可见');
  assert(h.length > 1000, '应产出实质内容');
  // 用 data-q 精确计数，避免把外层 ab-questions 容器算成题目
  assert((h.match(/data-q="/g) || []).length === 5, '应恰好 5 道题（Replan 2）');
  assert((h.match(/name="ab_/g) || []).length === 20, '应有 20 个单选项');
  assert(['A', 'B', 'C', 'D'].every(g => h.includes('>' + g + '<')), 'ABCD 四档齐全');
  assert(h.includes('引体向上'), '背力题应为引体向上（用户指定）');
  assert(h.includes('快走或慢跑'), '气力题应为心肺自评（Agent 定义）');
  assert(h.includes('5 道题'), '引导文案应同步为 5 题');
  assert(h.includes('abSkip') && h.includes('abDone'), '跳过与提交按钮应存在');
  assert(h.includes('趣味刻度，非竞技评级'), '应标注非竞技评级');
  assert(!h.includes('周容量') && !h.includes('RPE') && !h.includes('相对力量'), '前台不得出现循证术语（C1）');
  assert(h.includes('option-group') && h.includes('option-card'), '应复用现有选项范式（熵减）');
}

console.log('=== T2 已 onboarding 时不再重复弹出 ===');
{
  const { ctx, els } = makeCtx();
  ctx.WenKeleAbility.setOnboarding({ push: 'B', squat: 'B', plank: 'B' });
  ctx.WenKeleAbilityUI.mountOnboarding();
  assert(els.abilityOnboarding.hidden === true, '作答后问卷应隐藏');
  const { ctx: c2, els: e2 } = makeCtx();
  c2.WenKeleAbility.skipOnboarding();
  c2.WenKeleAbilityUI.mountOnboarding();
  assert(e2.abilityOnboarding.hidden === true, '跳过后问卷应隐藏');
}

console.log('=== T3 六边形面板渲染契约 ===');
{
  const { ctx, els } = makeCtx();
  ctx.WenKeleAbility.setOnboarding({ push: 'B', squat: 'C', plank: 'B', pull: 'A', cardio: 'C' });
  ctx.WenKeleAbilityUI.mountAbilityPanel();
  const p = els.abilityPanel.innerHTML;
  assert(p.includes('<svg'), '应为原生 SVG（C6 无图表库）');
  assert((p.match(/ab-axis-label/g) || []).length === 6, '应有 6 条轴标签');
  ['臂力', '背力', '腿力', '腰力', '气力', '恒力'].forEach(label => {
    assert(p.includes(label), `面板应含「${label}」`);
  });
  assert(!p.includes('待点亮'), '5 题作答后六边形不应再有空白轴（Replan 2）');
  assert((p.match(/ab-axis-row/g) || []).length === 6, '应有 6 行数值条');
  assert(p.includes('第 1 层 · 沙发'), '应显示当前段位');
  assert((p.match(/<polygon/g) || []).length >= 4, '应含网格与数据多边形');
  assert(!p.includes('cdn.') && !p.includes('chart.js'), '不得引入外部依赖');
}

console.log('=== T3 段位与数值随数据变化 ===');
{
  const { ctx, els } = makeCtx();
  ctx.WenKeleAbility.setOnboarding({ push: 'D', squat: 'D', plank: 'D' });
  ['arm', 'back', 'leg', 'waist', 'cardio', 'steady'].forEach(ax => {
    for (let i = 0; i < 6; i++) ctx.WenKeleAbility.unlockNode(ax, i);
  });
  ctx.WenKeleAbilityUI.mountAbilityPanel();
  const p = els.abilityPanel.innerHTML;
  assert(p.includes('第 9 层 · 引力'), `节点满应显示第 9 层，实际不含`);
  assert(p.includes('>18<'), '数值应反映 D 档 18');
}

console.log('=== C3/C7 约束静态核对 ===');
{
  const ui = fs.readFileSync('ability-ui.js', 'utf8');
  const code = ui.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(!code.includes('PlanGen') && !code.includes('NutritionGen'), 'UI 层不得调用方案生成（C3）');
  assert(ui.split('\n').length <= 300, `ability-ui.js 应 ≤300 行，实际 ${ui.split('\n').length}`);
  const html = fs.readFileSync('app.html', 'utf8');
  assert(html.includes('data-view="ability"'), '应有第三个 Tab');
  assert(html.indexOf('ability.js') < html.indexOf('ability-ui.js')
    && html.indexOf('ability-ui.js') < html.indexOf('app.js'), '脚本顺序应为 ability → ability-ui → app');
  assert((html.match(/data-step=/g) || []).length === 4, '4 步表单结构不得被改动（T2 finish）');
  const app = fs.readFileSync('app.js', 'utf8');
  assert(app.includes('scrollToFormNav()'), '切步应滚到信息导航栏而非页面顶部');
  assert(app.includes('.progress-bar'), '滚动目标应为进度条');
  assert(app.includes('showStep(0, false)'), '首次进入不应自动滚动');
  assert(app.includes("'today', 'ability', 'progress', 'street', 'plan'"), 'switchView 应支持五态（含进展/街健）');
  assert(app.includes("WenKeleProgressUI.mount"), '进展视图挂载接线');
  assert(app.includes('mountOnboarding()'), 'init 应挂载问卷');
  assert(app.includes('mountAbilityPanel()'), '切到能力态应刷新面板');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
