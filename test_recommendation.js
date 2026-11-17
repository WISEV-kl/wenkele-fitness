// 推荐体验改进 T1-T4 验收（specs/2026-11-16-recommendation-refinement/validation.md）
// [INPUT]: data.js / recommendation-ui.js / app.js（vm 加载 + DOM 桩）
// [OUTPUT]: 断言结果与退出码
// [POS]: 批次 A 的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

console.log('=== T1：器械与教学字段（只增不改）===');
{
  const c = {}; vm.createContext(c);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n;this.FD = FITNESS_DATA;', c);
  const ex = c.FD.exerciseLibrary;
  let total = 0, missing = 0;
  ['chest', 'back', 'legs', 'shoulders', 'core', 'cardio'].forEach(k => ['home', 'gym'].forEach(p => {
    (ex[k][p] || []).forEach(e => {
      total++;
      if (!e.equipment || !e.teach) { missing++; console.log('  缺:', k, p, e.name); }
      if (e.teach && !e.teach.common_error) assert(false, `${e.name} 缺 common_error`);
    });
  }));
  console.log('  动作总数:', total, '| 缺字段:', missing);
  assert(missing === 0, '所有动作应有 equipment / teach');
  assert(ex.chest.home.find(e => e.name === '标准俯卧撑').equipment === '徒手', '标准俯卧撑应为徒手');
  assert(ex.back.home.find(e => e.name === '辅助引体向上').equipment === '弹力带', '辅助引体应为弹力带');
  assert(ex.chest.gym.find(e => e.name === '杠铃卧推').equipment === '杠铃/哑铃', '杠铃卧推应标器械');
  const hiit = ex.cardio.home.find(e => e.name === 'HIIT');
  assert(hiit && hiit.equipment, 'HIIT 应有器械字段');
  assert(hiit.teach.common_error.includes('强度'), 'HIIT 应提示强度风险');
  // 既有字段仍在
  assert(ex.chest.home[0].name && ex.chest.home[0].cue && ex.chest.home[0].progress, '既有字段应保留');
  assert(c.FD.exerciseSubstitutes.length === 9, '替换表应仍为 9 条');
}

console.log('=== C10：既有值逐字段未变（与 HEAD 比对）===');
{
  const cp = require('child_process');
  const orig = cp.execSync('git show HEAD:data.js', { encoding: 'utf8' });
  const load = (src) => { const x = {}; vm.createContext(x); vm.runInContext(src + '\n;this.F = FITNESS_DATA;', x); return x.F; };
  const old = load(orig), now = load(fs.readFileSync('data.js', 'utf8'));
  let bad = 0, n = 0;
  ['chest', 'back', 'legs', 'shoulders', 'core', 'cardio'].forEach(k => ['home', 'gym'].forEach(p => {
    const a = old.exerciseLibrary[k][p] || [], b = now.exerciseLibrary[k][p] || [];
    a.forEach((e, i) => {
      n++;
      Object.keys(e).forEach(key => { if (JSON.stringify(e[key]) !== JSON.stringify(b[i][key])) bad++; });
    });
  }));
  console.log('  比对', n, '个动作 / 变更', bad);
  assert(bad === 0, '既有字段值应零变化');
}

console.log('=== T2 动作卡四增强（运行时）===');
{
  const ls = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
  const c = {
    console, localStorage: ls, Date, Math, JSON, Set, Array, Object, String, Number,
    isNaN, isFinite, parseFloat, sessionStorage: { getItem() { return null; }, setItem() {} }
  };
  c.globalThis = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync('data.js', 'utf8') + '\n;this.FD = FITNESS_DATA;', c);
  vm.runInContext(fs.readFileSync('recommendation-ui.js', 'utf8') + '\n;this.U = WenKeleRecommendationUI;', c);
  const U = c.U;
  const ex = c.FD.exerciseLibrary.chest.home.find(e => e.name === '标准俯卧撑');
  const html = U.cardExtrasHTML('plan_x', 0, 0, ex);
  assert(html.includes('rc-equip') && html.includes('徒手'), '应显示器械标签');
  assert(html.includes('data-rc-swap="0"'), '应有换一个按钮');
  assert(html.includes('data-rc-teach="0"'), '应有教学按钮');
  assert(html.includes('rc-teach-list') && html.includes('热身'), '教学应含热身要点');
  assert(!html.includes('rc-last'), '无历史记录时不应显示「上次」');

  // 上次记录回显
  const lastHTML = U.lastRecordHTML({ sets: 3, reps: '12', weight: 20 });
  assert(lastHTML.includes('3 组') && lastHTML.includes('12 次') && lastHTML.includes('20 kg'), '上次记录应完整回显');

  // 换动作：同肌群、不同名、不丢记录位
  const day = { exercises: [{ group: '胸部', name: '标准俯卧撑', ...ex }] };
  const next = U.findSwap(day, 0);
  assert(next && next.name !== ex.name, '应换成不同的动作');
  assert(next.group === '胸部', '应同肌群替换');
  const planId = 'plan_x';
  assert(U.lastRecord(planId, 0, 0) === null, '无记录时不返回');
}

console.log('=== T3 请假护盾与难度标识（运行时）===');
{
  const ls = { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } };
  const c = { console, localStorage: ls, Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite, parseFloat, sessionStorage: { getItem() { return null; }, setItem() {} } };
  c.globalThis = c; vm.createContext(c);
  vm.runInContext(fs.readFileSync('recommendation-ui.js', 'utf8') + '\n;this.U = WenKeleRecommendationUI;', c);
  const U = c.U;
  assert(U.difficultyLabel({ exercises: [1, 2, 3] }) === '适中', '3 动作应适中');
  assert(U.difficultyLabel({ exercises: [1] }) === '轻松', '1 动作应轻松');
  assert(U.difficultyLabel({ exercises: [1, 2, 3, 4, 5] }) === '有点狠', '5 动作应有难度标识');
  assert(U.estimateDayKcal({ exercises: [] }, 2000) === null, '休息日不应估算热量');
  const k = U.estimateDayKcal({ exercises: [1, 2, 3] }, 2000);
  assert(k > 0 && k < 2000, `估算热量应合理，实际 ${k}`);
  const wk = '2026-11-16';
  assert(U.shieldUsed(wk) === false, '初始未用护盾');
  assert(U.useShield(wk).ok === true, '首次使用应成功');
  assert(U.shieldUsed(wk) === true, '使用后应标记');
  assert(U.useShield(wk).ok === false, '每周仅 1 次');
}

console.log('=== C1/C7 静态门禁 ===');
{
  const ui = fs.readFileSync('recommendation-ui.js', 'utf8');
  const code = strip(ui);
  assert(!/(瘦肚子|瘦腿|局部减脂|排行榜|落后|断了)/.test(code), '不得出现禁用词');
  assert(!/(getSystem|applyTimeBudget)\s*=/.test(code), '不得改写训练学引擎');
  assert(ui.split('\n').length <= 400, `recommendation-ui.js 应 ≤400 行，实际 ${ui.split('\n').length}`);
  const html = fs.readFileSync('app.html', 'utf8');
  assert(html.includes('src="recommendation-ui.js"'), '应引入 recommendation-ui.js');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
