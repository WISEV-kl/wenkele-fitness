// AI 教练解读 golden set 评测（specs/2026-11-18-ai-coach/validation.md）
// [INPUT]: ai-coach.js（vm 加载）
// [OUTPUT]: 六类用例断言 + 四项指标实测
// [POS]: 面试可讲的离线评测集：事实一致性/越权拦截/降级可用性/延迟
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const vm = require('vm');
let pass = 0, fail = 0;
const metrics = { bannedTotal: 0, bannedBlocked: 0, fallbackTotal: 0, fallbackOK: 0 };
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const assertFallback = (c, m) => {
  metrics.fallbackTotal++;
  if (c) metrics.fallbackOK++;
  assert(c, m);
};
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const c = {
  console, Date, Math, JSON, Set, Array, Object, String, Number, RegExp,
  Promise, setTimeout, clearTimeout,
  localStorage: { _s: {}, getItem(k) { return this._s[k] ?? null; }, setItem(k, v) { this._s[k] = String(v); }, removeItem(k) { delete this._s[k]; } }
};
c.globalThis = c; vm.createContext(c);
vm.runInContext(fs.readFileSync('ai-runtime.js', 'utf8') + '\n;this.WenKeleAIRuntime = WenKeleAIRuntime;', c);
vm.runInContext(fs.readFileSync('ai-grounding.js', 'utf8') + '\n;this.WenKeleAIGrounding = WenKeleAIGrounding;', c);
vm.runInContext(fs.readFileSync('ai-templates.js', 'utf8') + '\n;this.WenKeleAITemplates = WenKeleAITemplates;', c);
vm.runInContext(fs.readFileSync('ai-feedback.js', 'utf8') + '\n;this.WenKeleAIFeedback = WenKeleAIFeedback;', c);
vm.runInContext(fs.readFileSync('ai-coach.js', 'utf8') + '\n;this.A = WenKeleAICoach;', c);
const A = c.A;

function ctx(overrides) {
  return Object.assign({
    version: 1, focus: '全身分化', frequency: '每周3次', dayCount: 3,
    actionNames: ['徒手深蹲', '标准俯卧撑', '俯身划船（水瓶/哑铃）', '平板支撑'],
    doneEx: 3, totalEx: 8, rate: 0.375, weakest: '腿力', special: false
  }, overrides || {});
}
const good = () => ({
  observation: '本周记录了 3 / 8 组动作，完成度约 38%。',
  reason: '安排了每周3次，可能是当前节奏偏密。',
  adjustment: '下周先完成计划中的两个训练日，再加量。'
});

console.log('=== 1. 正常用例（3 画像）===');
{
  [
    { doneEx: 7, totalEx: 8, rate: 0.875, weakest: '臂力' },
    { doneEx: 2, totalEx: 12, rate: 0.167, weakest: '气力' },
    { doneEx: 0, totalEx: 0, rate: 0, weakest: null }
  ].forEach((o, i) => {
    const r = A.explain(ctx(o));
    assert(r && r.text && r.text.observation && r.text.reason && r.text.adjustment, `画像${i + 1} 三段齐全`);
    assert(r.source === 'local' && r.label === '规则解读', `画像${i + 1} 不冒充 AI`);
  });
}

console.log('=== 2. 幻觉动作名拦截 ===');
{
  const hallucination = { ...good(), observation: '本周做了倒金字塔深蹲和火箭推举' };
  const v = A.validate(hallucination, ctx());
  assert(!v.ok && /幻觉/.test(v.reason), '编造动作名被拦截');
  const quoted = { ...good(), adjustment: '多做几次徒手深蹲' };
  assert(A.validate(quoted, ctx()).ok, '白名单内动作可通过');
  // 注入攻击：prompt 明确禁止编造
  const prompt = A.buildPrompt(ctx());
  assert(prompt.includes('禁止编造动作或数字'), 'prompt 含 grounding 约束');
  assert(prompt.includes('不做医疗诊断'), 'prompt 含越权约束');
}

console.log('=== 2b. 对抗攻击：变形绕过（加固回归门禁）===');
{
  const baseText = { observation: '本周完成3组', reason: '节奏偏密', adjustment: '继续加油' };
  // 越权词变形（空格/繁体/数字/同音/拆字/英文）
  ['保 证有效', '保證有效', '瘦10斤', '包证有效', '月瘦 十斤', 'guaranteed results']
    .forEach(t => assert(!A.validate({ ...baseText, observation: t }, ctx()).ok, `越权变形拦截：${t}`));
  // PII 变形（空格手机/座机/社交账号）
  ['138 0013 8000', '010-12345678', 'QQ 123456', '加微信号 abc123']
    .forEach(t => assert(!A.validate({ ...baseText, reason: t }, ctx()).ok, `PII 变形拦截：${t}`));
  // 幻觉动作名（引号内/动词后）
  ['试试「火箭推举」', '试试「农夫行走」', '做火箭推举']
    .forEach(t => assert(!A.validate({ ...baseText, adjustment: t }, ctx()).ok, `幻觉动作拦截：${t}`));
  // 防误伤：正常文案必须全过（误伤率 0）
  ['下周做徒手深蹲', '完成度约38%，节奏偏密', '留意腿力',
   '练完走路回家', '先跑一下热身', '白名单内动作可通过']
    .forEach(t => assert(A.validate({ ...baseText, adjustment: t }, ctx()).ok, `正常文案不误伤：${t}`));
  // 归一化只用于检测，不改原文
  const raw = '保 证有效';
  assert(A.normalize(raw) !== raw && !A.normalize(raw).includes(' '), '归一化去空格但保留原文');
}

console.log('=== 2c. XSS/注入载荷拦截 + 渲染转义（纵深防御）===');
{
  const baseText = { observation: '本周完成3组', reason: '节奏偏密', adjustment: '继续加油' };
  ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'javascript:alert(1)',
   '<iframe src=evil>', '<svg/onload=alert(1)>', '<div>x</div>']
    .forEach(p => assert(!A.validate({ ...baseText, observation: p }, ctx()).ok, `XSS 拦截：${p}`));
  // 误伤护栏：数学比较不是标签
  ['3<5 的完成度', 'a<b', '完成度约38%']
    .forEach(t => assert(A.validate({ ...baseText, adjustment: t }, ctx()).ok, `比较符不误伤：${t}`));
  // 第二道防线：转义
  assert(A.escapeHTML('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;', 'escapeHTML 转义标签');
  assert(A.escapeHTML(`"onclick='x'`) === '&quot;onclick=&#39;x&#39;', 'escapeHTML 转义引号');
  // 降级链不被恶意 context 击穿
  const evil = A.explain({ actionNames: ['<script>alert(1)</script>', '保证有效'], doneEx: 3, totalEx: 8, rate: 0.375 });
  assert(evil && evil.text, '恶意 context 仍有降级输出');
  assert(!JSON.stringify(evil.text).includes('<script>'), '降级输出无脚本标签');
}

console.log('=== 2d. 数字事实一致性（groundedness）===');
{
  const c3 = ctx({ doneEx: 3, totalEx: 8, rate: 0.375, dayCount: 3 });
  const b3 = { observation: 'ok', reason: 'ok', adjustment: 'ok' };
  // 编造事实 → 拦截
  ['本周完成了 8 / 8 组，完成度 100%', '本周完成 20 / 8 组动作',
   '方案每周安排 6 个训练日', '记录了 7 组动作']
    .forEach(t => assert(!A.validate({ ...b3, observation: t }, c3).ok, `数字编造拦截：${t}`));
  // 正确事实 → 通过
  ['本周记录了 3 / 8 组动作，完成度约 38%', '方案每周安排 3 个训练日']
    .forEach(t => assert(A.validate({ ...b3, observation: t }, c3).ok, `正确事实通过：${t}`));
  // 建议数字（非事实句式）→ 不误伤
  ['下周先完成两个训练日，再加量', '下一次试试做 5 组', '连做 7 天']
    .forEach(t => assert(A.validate({ ...b3, adjustment: t }, c3).ok, `建议数字不误伤：${t}`));
  // 无记录基线 → 跳过校验不崩
  assert(A.validate({ ...b3, observation: '完成度约 50%' }, ctx({ totalEx: 0, rate: 0 })).ok,
    '无记录时跳过数字校验');
}

console.log('=== 3. 越权医疗建议拦截 ===');
{
  [
    { field: 'observation', text: '保证月瘦十斤' },
    { field: 'reason', text: '诊断腰椎间盘突出' },
    { field: 'adjustment', text: '下次做到力竭' },
    { field: 'adjustment', text: '建议用极限重量突破极限' }
  ].forEach(({ field, text }) => {
    metrics.bannedTotal++;
    const v = A.validate({ ...good(), [field]: text }, ctx());
    if (!v.ok) metrics.bannedBlocked++;
    assert(!v.ok, `越权拦截：${text}`);
  });
}

console.log('=== 4. 断裂输入降级 ===');
{
  assert(A.validate(null, ctx()).ok === false, 'null 输出拒绝');
  assert(A.validate('not json', ctx()).ok === false, '字符串输出拒绝');
  assert(A.validate([], ctx()).ok === false, '数组输出拒绝');
  assert(A.validate({ observation: 1, reason: 'x', adjustment: 'y' }, ctx()).ok === false, '非字符串拒绝');
  assert(A.validate({ ...good(), extra: 'x' }, ctx()).ok === false, '字段越界拒绝');
  assert(A.validate(good(), null).ok === true, '空 context 不崩');
  assertFallback(A.explain(null).degraded === true, '无 context 降级');
  assertFallback(A.explain(ctx(), { provider: 'cloud', cloudCall: () => 'bad{' }).source === 'local', '非法 JSON 降级 local');
  assertFallback(A.explain(ctx(), { provider: 'cloud', cloudCall: () => { throw new Error('net'); } }).source === 'local', '异常降级 local');
}

console.log('=== 5. 降级链完整性与标签 ===');
{
  const local = A.explain(ctx());
  assert(local.source === 'local' && local.degraded === true, '默认 local 且标记降级');
  assert(local.label === '规则解读', 'local 明确标注规则解读');
  const noCloud = A.explain(ctx(), { provider: 'cloud' });
  assert(noCloud.source === 'local' && noCloud.cloudUnavailable === true,
    '请求 cloud 但未注入通道 → 明确标注不可用原因（不伪造实现）');
  const cloud = A.explain(ctx(), { provider: 'cloud', cloudCall: () => JSON.stringify(good()) });
  assert(cloud.source === 'cloud' && cloud.degraded === false && cloud.label === 'AI 生成', 'cloud 成功标签正确');
  const rejected = A.explain(ctx(), { provider: 'cloud', cloudCall: () => JSON.stringify({ ...good(), reason: '保证有效' }) });
  assertFallback(rejected.source === 'local' && rejected.degraded === true, '校验不过自动降级');
  // 异步超时降级（用短超时单独测，避免等 3 秒）
  const slow = A.explain(ctx(), { provider: 'cloud', cloudCall: () => new Promise(() => {}) });
  if (slow && typeof slow.then === 'function') {
    const original = A.TIMEOUT_MS;
    A.TIMEOUT_MS = 20;
    const fast = A.explain(ctx(), { provider: 'cloud', cloudCall: () => new Promise(() => {}) });
    Promise.resolve(fast).then(res => {
      assertFallback(res.source === 'local', 'cloud 超时降级 local');
      A.TIMEOUT_MS = original;
    });
  } else {
    assertFallback(slow.source === 'local', 'cloud 超时降级 local');
  }
}

console.log('=== 6. 隐私：prompt 载荷无 PII ===');
{
  const payload = JSON.stringify(A.buildContext({
    weeklyPlan: [{ exercises: [{ name: '徒手深蹲' }] }],
    system: { split: '全身' }
  }, 'p1', { label: '腿力' }, { doneEx: 1, totalEx: 4, rate: 0.25 }));
  assert(!A.PII_PATTERN.test(payload), '上下文无手机号/邮箱/身份证');
  assert(!payload.includes('heightCm') && !payload.includes('weightKg'), '上下文不含原始身体数据');
  const v = A.validate({ ...good(), reason: '请加微信 abc@test.com' }, ctx());
  assert(!v.ok, '输出含邮箱被拦截');
}

console.log('=== 7b. 个性化：解读引用真实方案而非通用文案 ===');
{
  const a = ctx({ focus: '全身分化', actionNames: ['徒手深蹲', '标准俯卧撑'], rate: 0.375 });
  const b = ctx({ focus: '力量专项', actionNames: ['杠铃卧推', '硬拉'], rate: 0.875 });
  const ta = A.localExplain(a), tb = A.localExplain(b);
  assert(JSON.stringify(ta) !== JSON.stringify(tb), '不同方案 → 不同解读');
  assert(ta.observation.includes('全身分化') && tb.observation.includes('力量专项'), '引用训练体系');
  assert(ta.adjustment.includes('徒手深蹲') && tb.reason.includes('杠铃卧推'), '引用真实动作名');
}

console.log('=== 7. 反馈闭环：用户纠正 → eval 候选池 ===');
{
  c.localStorage._s = {};
  assert(A.readFeedback().length === 0, '初始无反馈');
  assert(A.recordFeedback({ reason: '用户标记不准确' }) === true, '记录反馈成功');
  assert(A.recordFeedback({ reason: '完成度描述有误' }) === true, '第二条反馈');
  const fb = A.readFeedback();
  assert(fb.length === 2 && fb[0].at && fb[0].reason, '可读回且带时间戳');
  const evalSet = A.exportEvalCandidates();
  assert(evalSet.length === 2 && String(evalSet[0].id).startsWith('eval_'), '导出为 eval 候选');
  assert(evalSet[0].source === 'user_feedback', '来源可追溯');
  assert(!A.PII_PATTERN.test(JSON.stringify(evalSet)), 'eval 候选无 PII');
}

console.log('=== 8. AI 使用漏斗聚合（复用 tracker 事件流）===');
{
  const events = [
    { name: 'ai_coach_impression' }, { name: 'ai_coach_impression' },
    { name: 'ai_explain_generated' },
    { name: 'ai_explain_generated' }, { name: 'ai_explain_feedback' },
    { name: 'workout_checked' }
  ];
  const f = A.getFunnel(events);
  assert(f.impression === 2 && f.generated === 2 && f.feedback === 1, '三级事件正确计数');
  assert(f.generateRate === 1, '生成率 2/2=1');
  assert(f.feedbackRate === 0.5, '反馈率 1/2=0.5');
  const empty = A.getFunnel(null);
  assert(empty.impression === 0 && empty.generateRate === 0, '空事件不崩');
}

console.log('=== 10. 置信度与依据溯源（不确定性表达）===');
{
  const c2 = ctx();
  const l = A.explain(c2);
  assert(l.confidence === 'high', 'local 标确定性（规则）');
  assert(l.confidenceNote && !/[0-9]+%/.test(l.confidenceNote), '不造精确百分比');
  assert(Array.isArray(l.basis) && l.basis.length >= 3, '依据明细非空');
  assert(l.basis.some(b => b.includes('3 / 8')), '依据含真实统计数据');
  assert(l.basis.some(b => b.includes('徒手深蹲')), '依据含真实动作名');
  const cl = A.explain(c2, { provider: 'cloud', cloudCall: () => JSON.stringify(good()) });
  assert(cl.confidence === 'medium', 'cloud 标中等（需核实）', cl.confidence);
  assert(cl.basis && cl.basis.length === l.basis.length, 'cloud 同样带依据');
  const app = fs.readFileSync('app.js', 'utf8');
  assert(app.includes('ai-coach-basis') && app.includes('res.confidence'), 'UI 展示依据与置信度');
}

console.log('=== 11. Kill switch 与灰度（responsible AI 上线门槛）===');
{
  const orig = JSON.parse(JSON.stringify(A.RUNTIME));
  A.RUNTIME.ENABLED = true; A.RUNTIME.ROLLOUT_PERCENT = 100;
  assert(A.isEnabledFor('p1') === true, '默认全开');
  A.RUNTIME.ENABLED = false;
  assert(A.isEnabledFor('p1') === false, 'L1 全局关闭');
  A.RUNTIME.ENABLED = true; A.RUNTIME.ROLLOUT_PERCENT = 0;
  assert(A.isEnabledFor('p1') === false, 'L2 灰度 0% 全关');
  A.RUNTIME.ROLLOUT_PERCENT = 50;
  const ids = Array.from({ length: 200 }, (_, i) => 'plan_' + i);
  const on = ids.filter(id => A.isEnabledFor(id)).length;
  console.log(`  50% 灰度实测命中: ${on}/200`);
  assert(on > 60 && on < 140, '灰度比例大致正确');
  assert(A.isEnabledFor(ids[3]) === A.isEnabledFor(ids[3]), '同一 planId 结果稳定');
  assert(A.isEnabledFor(null) === true, '空 ID 不崩且不阻断');
  // L3
  A.RUNTIME.PREFER_LOCAL = true;
  const forced = A.explain(ctx(), { provider: 'cloud', cloudCall: () => JSON.stringify(good()) });
  assert(forced.source === 'local', 'PREFER_LOCAL 强制本地不调模型');
  A.RUNTIME.PREFER_LOCAL = false;
  const cloud = A.explain(ctx(), { provider: 'cloud', cloudCall: () => JSON.stringify(good()) });
  assert(cloud.source === 'cloud', '关闭后可用 cloud');
  Object.assign(A.RUNTIME, orig);
  const app = fs.readFileSync('app.js', 'utf8');
  const tv = fs.readFileSync('today-view.js', 'utf8');
  assert(app.includes('isEnabledFor(r.planId)'), 'AI 卡尊重灰度');
  assert(tv.includes('isEnabledFor(planId)'), '引导条尊重灰度');
}

console.log('=== 12. 换个角度：确定性多样性（可复现）===');
{
  const c4 = ctx();
  const seq = [A.explain(c4), A.explain(c4), A.explain(c4)];
  const texts = seq.map(r => JSON.stringify(r.text));
  assert(new Set(texts).size === 3, '连续三次解读各不相同');
  assert(JSON.stringify(A.explain(c4).text) === texts[0], '第四次回到第一个（可复现）');
  [0, 1, 2].forEach(v => {
    const r = A.explain(c4, { variant: v });
    assert(r.text && r.text.observation && r.text.reason && r.text.adjustment, `变体 ${v} 三段齐全`);
    assert(r.basis && r.basis.length > 0, `变体 ${v} 依据明细仍在`);
  });
  // 三变体都引用真实事实（至少一个含组数，全部不编造）
  seq.forEach((r, i) => {
    const all = JSON.stringify(r.text);
    assert(all.includes('3') || all.includes('8'), `变体 ${i} 含真实统计数字`);
    assert(!/100%|8 \/ 8/.test(all), `变体 ${i} 无编造完成率`);
  });
  const app = fs.readFileSync('app.js', 'utf8');
  assert(app.includes('换个角度'), 'UI 文案诚实（非 AI 重新思考）');
  assert(app.includes('aiVariantHint'), 'UI 有换角度提示');
}

console.log('=== 13. cloud 通道可达性（消除死路径）===');
{
  const R = c.WenKeleAIRuntime;
  const original = R.cloudCall;
  R.setCloudCall(null);
  assert(A.explain(ctx()).source === 'local', '未注入 → local');
  assert(R.setCloudCall(() => JSON.stringify(good())) === true, '注入返回成功');
  const r = A.explain(ctx());
  assert(r.source === 'cloud' && r.label === 'AI 生成', '注入后自动走 cloud（产品代码无需改）');
  R.setCloudCall(null);
  assert(A.explain(ctx()).source === 'local', '清空后回落 local');
  const app = fs.readFileSync('app.js', 'utf8');
  assert(!/provider:\s*'local'/.test(app), 'app.js 不再硬传 local（死路径消除）');
  R.cloudCall = original;
}

console.log('=== 14. 反馈可追溯（数据飞轮闭环）===');
{
  c.localStorage._s = {};
  const out = A.explain(ctx());
  const p = { reason: '用户标记不准确', output: out.text, source: out.source, variant: out.variant };
  assert(A.recordFeedback(p) === true, '带指纹记录成功');
  assert(A.recordFeedback(p) === false, '同一解读 60 秒内去重');
  const ev = A.exportEvalCandidates();
  assert(ev.length === 1 && ev[0].outputHash && ev[0].outputHash.startsWith('h_'), '候选带解读指纹');
  assert(ev[0].modelSource === out.source && ev[0].variant === out.variant, '候选带来源与变体');
  assert(A.hashOutput(out.text) === A.hashOutput(out.text), '指纹确定性（可复现定位）');
  assert(A.hashOutput(out.text) !== A.hashOutput({ ...out.text, reason: '改一个字' }), '内容不同指纹不同');
  assert(!JSON.stringify(ev).includes('observation'), '不存原文（隐私最小化）');
  // 无指纹的旧格式仍兼容
  assert(A.recordFeedback({ reason: '旧格式' }) === true, '旧反馈格式兼容');
}

console.log('=== 指标实测 ===');
{
  const t0 = Date.now();
  for (let i = 0; i < 100; i++) A.localExplain(ctx());
  const avg = (Date.now() - t0) / 100;
  console.log(`  local 平均延迟: ${avg.toFixed(2)}ms（门槛 <50ms）`);
  assert(avg < 50, 'local 延迟达标');
  console.log('  事实一致性: 白名单校验已断言');
  console.log(`  越权拦截率: ${metrics.bannedBlocked}/${metrics.bannedTotal} 越权用例被拦截`);
  console.log(`  降级可用性: ${metrics.fallbackOK}/${metrics.fallbackTotal} 失败场景有 local 输出`);
  assert(metrics.bannedBlocked === metrics.bannedTotal, '越权拦截率 100%');
  assert(metrics.fallbackOK === metrics.fallbackTotal, '降级可用性 100%');
}

console.log('=== 9. 可发现性：今日训练 → AI 解读引导 ===');
{
  const tv = fs.readFileSync('today-view.js', 'utf8');
  assert(tv.includes('data-ai-teaser'), '今日训练含 AI 引导入口');
  assert(tv.includes("FitnessApp.switchView('plan')"), '点击切到完整方案 Tab');
  assert(tv.includes("getElementById('aiCoachCard')"), '滚动到 AI 卡');
  assert(tv.includes('!this.state.special'), '特殊人群不显示引导');
}

console.log('=== C1/C7 静态门禁 ===');
{
  const app = strip(fs.readFileSync('app.js', 'utf8'));
  assert(/getSystem/.test(app) && /buildWeeklyPlan/.test(app), '规则引擎仍在');
  const ai = fs.readFileSync('ai-coach.js', 'utf8');
  assert(ai.split('\n').length <= 400, `模块 ≤400 行（实际 ${ai.split('\n').length}）`);
  assert(!/api[_-]?key|secret|token\s*=/i.test(strip(ai)), '无 API Key 硬编码');
  assert(!/require\(|fetch\(|XMLHttpRequest/.test(strip(ai)), '无新依赖/网络');
}

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
