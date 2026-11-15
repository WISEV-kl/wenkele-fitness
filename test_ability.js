// T1 验收：WenKeleAbility 数据层 7 类断言（validation.md A3）
// [INPUT]: ability.js + tracker.js（vm 加载，无 DOM 依赖）
// [OUTPUT]: 断言结果与退出码
// [POS]: 能力地图数据层的回归门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');

function makeCtx() {
  const store = {}, sess = {};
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
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN, isFinite
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.WenKeleTracker = WenKeleTracker;', ctx);
  vm.runInContext(fs.readFileSync('ability.js', 'utf8') + '\n; this.A = WenKeleAbility;', ctx);
  return { A: ctx.A, store };
}

let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

console.log('=== A3-1 开场问卷 ABCD 映射（Replan 2：5 题点亮 5 轴）===');
{
  const { A } = makeCtx();
  assert(A.isOnboarded() === false, '初始应为未 onboarding');
  assert(A.setOnboarding({ push: 'B', squat: 'C', plank: 'B', pull: 'A', cardio: 'D' }) === true, '合法答案应成功');
  const axes = A.getAxes();
  const by = Object.fromEntries(axes.map(a => [a.key, a]));
  console.log('  ', axes.map(a => `${a.label}:${a.pending ? '待点亮' : a.value}`).join(' '));
  assert(by.arm.value === 10, '俯卧撑 B → 臂力 10');
  assert(by.leg.value === 14, '深蹲 C → 腿力 14');
  assert(by.waist.value === 10, '平板 B → 腰力 10');
  assert(by.back.value === 6, '引体向上 A → 背力 6');
  assert(by.cardio.value === 18, '心肺 D → 气力 18');
  assert(by.steady.pending === false, '恒力来自行为数据，不应为 pending');
  assert(axes.filter(a => a.pending).length === 0, '5 题作答后不应再有长期空白轴');
  assert(A.isOnboarded() === true, '作答后应标记已完成');
  const st = A.getState();
  assert(st.baseline && st.baseline.axes.arm === 10, '首次应写入基线快照');
}

console.log('=== A3-2 跳过问卷 / 非法答案 / 幂等 ===');
{
  const { A } = makeCtx();
  A.skipOnboarding();
  assert(A.isOnboarded() === true, '跳过也算已完成，不重复弹');
  assert(A.getAxes().filter(a => a.pending).length === 5, '跳过后 5 条自测轴待点亮');
  assert(A.setOnboarding({ push: 'Z' }) === false, '非法档位应拒绝');
  assert(A.setOnboarding({ push: 'A', squat: 'D', plank: 'C' }) === true, '补测应可覆盖');
  assert(A.getAxes().find(a => a.key === 'arm').value === 6, 'A → 6');
  assert(A.getAxes().find(a => a.key === 'leg').value === 18, 'D → 18');
}

console.log('=== A3-3 周期自测：默认 4 周、轻提示、可只测 1 轴 ===');
{
  const { A } = makeCtx();
  const now = Date.parse('2026-11-14T12:00:00Z');
  A.setOnboarding({ push: 'B', squat: 'B', plank: 'B' });
  // 通过改写 onboarding 时间模拟 5 周前
  const st = A.getState();
  st.onboarding.at = new Date(now - 35 * 24 * 3600 * 1000).toISOString();
  A.saveState(st);
  const due = A.getSelfTestDue(4, now);
  console.log('  ', JSON.stringify(due));
  assert(due.periodWeeks === 4, '默认周期应为 4 周');
  assert(due.due === true && due.daysSince === 35, '5 周后应到期');
  assert(A.recordSelfTest({ arm: 'D' }, now) === true, '只测 1 轴应成功');
  const by = Object.fromEntries(A.getAxes().map(a => [a.key, a]));
  assert(by.arm.value === 18, '臂力更新为 D(18)');
  assert(by.leg.value === 10, '未测的腿力沿用上次，不填 0');
  assert(A.getSelfTestDue(4, now).due === false, '自测后应重置到期');
}

console.log('=== A3-4 >8 周以最新自测为基线（旧数据进 history）===');
{
  const { A } = makeCtx();
  const now = Date.parse('2026-11-14T12:00:00Z');
  A.setOnboarding({ push: 'A', squat: 'A', plank: 'A' });
  const st = A.getState();
  st.onboarding.at = new Date(now - 70 * 24 * 3600 * 1000).toISOString();
  A.saveState(st);
  assert(A.getSelfTestDue(4, now).stale === true, '10 周应标记 stale');
  A.recordSelfTest({ arm: 'C', leg: 'C' }, now);
  const after = A.getState();
  assert(after.selfTests.length === 1 && after.selfTests[0].stale === true, '应记录 stale 标志');
  assert(after.baseline.axes.arm === 14, '基线应重设为最新自测值');
  assert(after.baseline.axes.waist === 6, '未测轴沿用旧基线值');
}

console.log('=== A3-5 节点解锁推进段位（不由自测分数决定）===');
{
  const { A } = makeCtx();
  assert(A.getTier() === 1, '初始段位应为 1');
  A.unlockNode('arm', 0); A.unlockNode('arm', 0); // 幂等
  assert(A.getUnlockedCount() === 1, '重复解锁不应重复计数');
  A.unlockNode('arm', 1);
  assert(A.getTier() === 2, '解锁 2 个节点应到第 2 层');
  A.recordSelfTest({ arm: 'D', leg: 'D', waist: 'D' });
  assert(A.getTier() === 2, '自测分数高不应改变段位');
  for (let i = 2; i < 12; i++) A.unlockNode('leg', i);
  assert(A.getTier() === 5, `12 个节点应为第 5 层，实际 ${A.getTier()}`);
  // Replan 1：真实节点总数 28，应可走满 9 层（顶层可达性门禁）
  ['arm', 'back', 'leg', 'waist', 'cardio', 'steady'].forEach(ax => {
    for (let i = 0; i < 6; i++) A.unlockNode(ax, i + 20);
  });
  assert(A.getTier() === 9, `节点充足时应可达第 9 层，实际 ${A.getTier()}`);
  assert(A.unlockNode('bad_axis', 0) === false, '非法轴应拒绝');
}

console.log('=== A3-6 报告木桶取最短轴（不含 pending）===');
{
  const { A } = makeCtx();
  A.setOnboarding({ push: 'D', squat: 'B', plank: 'C' }); // 臂18 腿10 腰14
  const all = A.buildReport();
  console.log('  木桶:', JSON.stringify(all.weakest));
  assert(all.weakest.key === 'leg', '最短轴应为腿力');
  assert(all.tier === 1 && all.unlocked === 0, '报告应带段位与解锁数');
  A.saveReport(all);
  assert(A.getState().reports.length === 1, '报告应可保存');
  const { A: A2 } = makeCtx();
  assert(A2.buildReport().weakest === null, '无基线时不应误报木桶');
}

console.log('=== A3-7 损坏 JSON / 缺字段降级不抛异常 ===');
{
  const { A, store } = makeCtx();
  store[A.KEY_ABILITY] = '{broken';
  let ok = true;
  try {
    assert(A.getState().version === 1, '损坏数据应返回空白 state');
    assert(A.getAxes().length === 6, '6 轴应仍可渲染');
    A.setOnboarding({ push: 'B' });
    assert(A.isOnboarded() === true, '损坏后仍可写入');
    store[A.KEY_ABILITY] = JSON.stringify({ version: 1, axes: { arm: 7 } });
    assert(A.getAxes().find(a => a.key === 'back').pending === true, '缺字段应补全为 pending');
  } catch (e) { ok = false; console.log('  THREW:', e.message); }
  assert(ok, '损坏 JSON 场景不应抛异常');
}

console.log('=== 约束核对：C3 数据隔离 / C4 存储键分离 ===');
{
  const { A, store } = makeCtx();
  A.setOnboarding({ push: 'C', squat: 'C', plank: 'C' });
  assert(!!store[A.KEY_ABILITY], '能力数据应写独立 key');
  assert(A.KEY_ABILITY !== 'wenkele_workout_records', '不得复用打卡记录 key');
  // 只检查可执行代码：注释里出现这些名字是规格说明，不算引用
  const src = fs.readFileSync('ability.js', 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(!src.includes('PlanGen') && !src.includes('NutritionGen') && !src.includes('applyTimeBudget'),
    '能力层不得引用方案生成逻辑（C3）');
  assert(!src.includes('cdn.') && !src.includes('fetch('), '不得引入外部依赖（C6）');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
