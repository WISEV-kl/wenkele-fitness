// T1 验收：WenKeleTracker 数据层 7 类断言（对应 validation.md A3）
// [INPUT]: tracker.js，Node 无 DOM 环境下用 localStorage/sessionStorage 桩
// [OUTPUT]: 断言结果，退出码
// [POS]: 训练记录闭环的存储层回归测试
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const vm = require('vm');
const fs = require('fs');

function makeCtx() {
  const store = {};
  const sess = {};
  const ctx = {
    console,
    crypto: require('crypto').webcrypto,
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
      removeItem(k) { delete store[k]; }
    },
    sessionStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(sess, k) ? sess[k] : null; },
      setItem(k, v) { sess[k] = String(v); }
    },
    Date, Math, JSON, Set, Array, Object, String, Number, isNaN
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('tracker.js', 'utf8') + '\n; this.T = WenKeleTracker;', ctx);
  return { T: ctx.T, store };
}

let pass = 0, fail = 0;
const assert = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  FAIL:', msg); } };

const weeklyPlan = [
  { day: '周一', exercises: [{ name: 'A' }, { name: 'B' }, { name: 'C' }, { name: 'D' }] },
  { day: '周三', exercises: [{ name: 'E' }, { name: 'F' }, { name: 'G' }, { name: 'H' }] },
  { day: '周五', exercises: [{ name: 'I' }, { name: 'J' }, { name: 'K' }, { name: 'L' }] },
  { day: '周日', exercises: [] } // 休息日不计分母
];

console.log('=== A3-1 打卡写入与读回 ===');
{
  const { T } = makeCtx();
  T.ensurePlan('p1', weeklyPlan);
  T.saveRecord('p1', 0, 1, { sets: 3, reps: '10', rpe: 7 });
  assert(T.isDone('p1', 0, 1) === true, '已勾选动作应为 done');
  assert(T.isDone('p1', 0, 0) === false, '未勾选动作应为 false');
  const p = T.getRecordPayload('p1', 0, 1);
  assert(p && p.sets === 3 && p.reps === '10' && p.rpe === 7, 'payload 字段应完整');
  assert(T.track === undefined ? false : true, 'track 应存在');
}

console.log('=== A3-2 撤销勾选 ===');
{
  const { T } = makeCtx();
  T.ensurePlan('p1', weeklyPlan);
  T.saveRecord('p1', 0, 0, {});
  T.clearRecord('p1', 0, 0);
  assert(T.isDone('p1', 0, 0) === false, '撤销后不应计入完成');
}

console.log('=== A3-3 getProgress 聚合（D3 按动作数，休息日不计分母）===');
{
  const { T } = makeCtx();
  T.ensurePlan('p1', weeklyPlan);
  [0, 1, 2, 3].forEach(j => T.saveRecord('p1', 0, j, {}));
  T.saveRecord('p1', 1, 0, {});
  const pr = T.getProgress('p1', weeklyPlan);
  console.log('  ', JSON.stringify(pr));
  assert(pr.totalEx === 12, `分母应为 12（3天×4动作），实际 ${pr.totalEx}`);
  assert(pr.totalDays === 3, `训练日应为 3，实际 ${pr.totalDays}`);
  assert(pr.doneEx === 5, `完成动作应为 5，实际 ${pr.doneEx}`);
  assert(pr.doneDays === 1, `完成天应为 1，实际 ${pr.doneDays}`);
  assert(Math.abs(pr.rate - 5 / 12) < 1e-9, '完成率应为 5/12');
}

console.log('=== A3-4 8 周统计按方案周期（D2，非自然周边界）===');
{
  const { T, store } = makeCtx();
  const now = Date.parse('2026-11-13T12:00:00Z');
  const W = 7 * 24 * 3600 * 1000;
  // 人为构造：锚点 8 周前 + 0 天，与 +8 天（跨自然周但同属方案周期边界）
  const anchor = now - 8 * W;
  store[T.KEY_RECORDS] = JSON.stringify({
    p1: {
      createdAt: new Date(anchor).toISOString(),
      days: {
        0: {
          0: { done: true, ts: new Date(anchor + 1 * 24 * 3600 * 1000).toISOString() },
          1: { done: true, ts: new Date(anchor + 6 * 24 * 3600 * 1000).toISOString() }
        },
        1: {
          0: { done: true, ts: new Date(anchor + W + 1000).toISOString() }
        }
      }
    }
  });
  const b = T.getWeeklyStats(now);
  console.log('  ', b.map(x => x.label + ':' + x.count).join(' '));
  assert(b.length === 8, '应返回 8 个桶');
  assert(b[0].count === 2, `第 1 桶应为 2，实际 ${b[0].count}`);
  assert(b[1].count === 1, `第 2 桶应为 1，实际 ${b[1].count}`);
  assert(b.slice(2).every(x => x.count === 0), '其余桶应为 0');
}

console.log('=== A3-5 连续周数（有断周归零）===');
{
  const { T, store } = makeCtx();
  const now = Date.parse('2026-11-13T12:00:00Z');
  const W = 7 * 24 * 3600 * 1000;
  const anchor = now - 8 * W;
  const mk = (weekIdx) => ({ done: true, ts: new Date(anchor + weekIdx * W + 1000).toISOString() });
  store[T.KEY_RECORDS] = JSON.stringify({
    p1: { createdAt: new Date(anchor).toISOString(), days: { 0: { 0: mk(5), 1: mk(6), 2: mk(7) } } }
  });
  assert(T.getStreak(now) === 3, `连续应为 3 周，实际 ${T.getStreak(now)}`);
  store[T.KEY_RECORDS] = JSON.stringify({
    p1: { createdAt: new Date(anchor).toISOString(), days: { 0: { 0: mk(5), 1: mk(7) } } }
  });
  assert(T.getStreak(now) === 1, `断周后应只剩 1 周，实际 ${T.getStreak(now)}`);
}

console.log('=== A3-6 事件队列 FIFO 上限 500 ===');
{
  const { T } = makeCtx();
  for (let i = 0; i < 520; i++) T.track('test_event', { i });
  const ev = T.exportEvents();
  assert(ev.length === 500, `应裁剪到 500，实际 ${ev.length}`);
  assert(ev[0].fields.i === 20, `最早应为 i=20，实际 ${ev[0].fields.i}`);
  assert(ev[499].fields.i === 519, '最后一条应为 i=519');
}

console.log('=== A3-7 损坏 JSON / 存储异常降级不抛异常 ===');
{
  const { T, store } = makeCtx();
  store[T.KEY_RECORDS] = '{broken json';
  let ok = true;
  try {
    const r = T.getRecords('p1');
    assert(r === null, '损坏数据应返回 null');
    T.saveRecord('p1', 0, 0, {});
    assert(T.isDone('p1', 0, 0) === true, '损坏后仍应可写入读回');
    const pr = T.getProgress('p1', weeklyPlan);
    assert(typeof pr.rate === 'number', '进度计算不应抛异常');
  } catch (e) { ok = false; console.log('  THREW:', e.message); }
  assert(ok, '损坏 JSON 场景不应抛异常');
}

console.log('=== 附加：B2 删方案时清理记录 / 累计统计 / 回访判定 ===');
{
  const { T } = makeCtx();
  T.ensurePlan('p1', weeklyPlan);
  T.saveRecord('p1', 0, 0, {});
  T.saveRecord('p1', 0, 1, {});
  T.saveRecord('p1', 1, 0, {});
  const s = T.getTotalStats();
  assert(s.totalChecked === 3, `累计动作应为 3，实际 ${s.totalChecked}`);
  assert(s.totalSessions === 2, `累计训练次应为 2，实际 ${s.totalSessions}`);
  T.clearPlan('p1');
  assert(T.getRecords('p1') === null, 'B2 删除后记录应清空');
  assert(T.checkReturnVisit() === null, '首次访问不应记为回访');
}

console.log('=== 附加：getLastCompletionRate（T4 依赖，分母用 totalEx 快照）===');
{
  const { T } = makeCtx();
  assert(T.getLastCompletionRate() === null, '无记录时应返回 null');
  T.ensurePlan('p_old', weeklyPlan); // 12 个动作
  [0, 1, 2].forEach(j => T.saveRecord('p_old', 0, j, {})); // 完成 3 个
  const r = T.getLastCompletionRate();
  console.log('  ', JSON.stringify(r));
  assert(r && r.planId === 'p_old', '应返回最近方案');
  assert(r.total === 12, `分母应为 12，实际 ${r && r.total}`);
  assert(r.done === 3, `完成应为 3，实际 ${r && r.done}`);
  assert(Math.abs(r.rate - 0.25) < 1e-9, '完成率应为 0.25');
  assert(T.getLastCompletionRate('p_old') === null, '排除当前方案后应返回 null');
  // 防御：非数组入参不应抛异常
  let ok = true;
  try { T.ensurePlan('p_bad', { split: 'x' }); } catch (e) { ok = false; console.log('  THREW:', e.message); }
  assert(ok, 'ensurePlan 非数组入参应降级不抛异常');
}

console.log('=== 附加：T7 回访缓存（saveLastPlan/getLastPlan/clearLastPlan）===');
{
  const { T } = makeCtx();
  assert(T.getLastPlan() === null, '无缓存时应返回 null');
  const result = { planId: 'p_last', weeklyPlan: [{ day: '周一', exercises: [{ name: 'A' }] }], system: { split: '全身' } };
  T.saveLastPlan('p_last', result);
  const cached = T.getLastPlan();
  assert(cached && cached.planId === 'p_last', '应读回 planId');
  assert(cached && cached.result.weeklyPlan.length === 1, '应读回完整 result');
  assert(typeof cached.savedAt === 'string', '应带 savedAt');
  T.saveLastPlan('bad', { weeklyPlan: 'not-array' });
  assert(T.getLastPlan().planId === 'p_last', '非法结构应被拒绝写入，不覆盖有效缓存');
  T.clearLastPlan();
  assert(T.getLastPlan() === null, '清除后应返回 null');
  // 损坏 JSON 降级
  const { T: T2, store } = makeCtx();
  store[T2.KEY_LAST_PLAN] = '{broken';
  assert(T2.getLastPlan() === null, '损坏缓存应返回 null 而非抛异常');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
