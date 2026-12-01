/**
 * [INPUT]: localStorage / WenKeleTracker 打卡数据 / WenKeleStreetData / WenKeleStreetAdaptive
 * [OUTPUT]: 全局 WenKeleStreet —— 独立段位 + 前置关卡 + 达标解锁 + 自适应衔接
 * [POS]: 街健进阶系统状态层；独立于 ability（哥裁决），不碰其数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const WenKeleStreet = {
  KEY: 'wenkele_street_state',
  _mem: null,

  _read() {
    if (this._mem && this._mem[this.KEY]) return this._mem[this.KEY];
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (v && typeof v === 'object') return v;
      }
    } catch (e) { /* 降级内存 */ }
    return this._blank();
  },

  _blank() {
    return { unlocked: {}, tiers: 1, logs: [], createdAt: new Date().toISOString() };
  },

  _write(state) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(state));
      if (this._mem) delete this._mem[this.KEY]; // 持久化成功清内存副本（防两源不一致）
      return true;
    } catch (e) {
      if (!this._mem) this._mem = {};
      this._mem[this.KEY] = state;
      return false;
    }
  },

  // ---- 基础能力数据（前置指标录入，F1）----
  // 用户自测：引体/俯卧撑/臂屈伸次数；前置判定读此，不依赖 4 步表单（表单无这些字段）
  getBaseline() {
    const st = this._read();
    return st.baseline || { pullups: 0, pushups: 0, dips: 0, updatedAt: null };
  },

  setBaseline(data) {
    if (!data || typeof data !== 'object') return false;
    const num = (v) => { const n = Number(v); return isFinite(n) && n >= 0 ? Math.floor(n) : 0; };
    const st = this._read();
    st.baseline = {
      pullups: num(data.pullups), pushups: num(data.pushups), dips: num(data.dips),
      updatedAt: new Date().toISOString()
    };
    this._write(st);
    return true;
  },

  // ---- 段位（独立街健段位，哥裁决①）----
  // 按已解锁动作数：E→S 六级，每级门槛来自动作分布（E28/D15/C12/B14/A30/S15）
  TIER_STEPS: [
    { tier: 'E', name: '起步', need: 0 },
    { tier: 'D', name: '基础', need: 5 },
    { tier: 'C', name: '稳固', need: 12 },
    { tier: 'B', name: '初技', need: 20 },
    { tier: 'A', name: '进阶', need: 32 },
    { tier: 'S', name: '传说', need: 55 }
  ],

  getTier() {
    const count = this.getUnlockedCount();
    let t = this.TIER_STEPS[0];
    this.TIER_STEPS.forEach(s => { if (count >= s.need) t = s; });
    return t;
  },

  // ---- 训练计划打卡（哥 2026-12-01：训练计划缺打卡功能）----
  // 记录：{ day, ts, status, feel, note, doneActions, totalActions }
  getPlanCheckins() {
    const st = this._read();
    return (st.planCheckins && Array.isArray(st.planCheckins)) ? st.planCheckins : [];
  },

  logPlanCheckin(rec) {
    if (!rec || typeof rec !== 'object') return false;
    const st = this._read();
    if (!st.planCheckins) st.planCheckins = [];
    st.planCheckins.unshift({
      day: Number(rec.day) || 1,
      ts: new Date().toISOString(),
      status: rec.status || 'done',       // done | partial | skipped
      feel: rec.feel || 'ok',             // easy | ok | hard
      note: String(rec.note || '').slice(0, 500), // 训练感受可写长些
      doneActions: Number(rec.doneActions) || 0,
      totalActions: Number(rec.totalActions) || 0
    });
    if (st.planCheckins.length > 100) st.planCheckins.pop();
    this._write(st);
    return true;
  },

  // 连续打卡天数（按本地日历日，从今天或昨天往前数）
  checkinStreak() {
    const list = this.getPlanCheckins();
    if (!list.length) return 0;
    // 用本地日期构造 key（避免 toISOString 的 UTC 时区导致跨天偏移）
    const localKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const dayKey = (iso) => localKey(new Date(iso));
    const days = new Set(list.map(r => dayKey(r.ts)));
    const cursor = new Date();
    if (!days.has(localKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1); // 今天没练，从昨天算起
      if (!days.has(localKey(cursor))) return 0;
    }
    let streak = 0;
    while (days.has(localKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  },

  // ---- 街健自练记录（F7：技能不在周计划里，需自己的练习打卡）----
  getPractice(key) {
    const st = this._read();
    return (st.practice && st.practice[key]) || [];
  },

  // 记录一次练习：{ step, sets, reps, holdSec, ts }
  logPractice(key, rec) {
    if (!rec || typeof rec !== 'object') return false;
    const st = this._read();
    if (!st.practice) st.practice = {};
    const list = st.practice[key] || [];
    list.push({
      step: Number(rec.step) || 0,
      sets: Number(rec.sets) || 0,
      reps: Number(rec.reps) || 0,
      holdSec: Number(rec.holdSec) || 0,
      ts: new Date().toISOString()
    });
    if (list.length > 100) list.shift(); // FIFO 上限，防膨胀
    st.practice[key] = list;
    this._write(st);
    return true;
  },

  // 从自练记录判定某阶是否达标（比 checkFromRecords 更适合街健技能）
  practiceMeets(key, step, std) {
    const list = this.getPractice(key).filter(r => r.step === step);
    const needSets = (std && std.sets) || 3;
    const needReps = (std && std.reps) || 8;
    const needSec = (std && std.sec) || 10;
    if (std && std.type === 'hold') {
      // 用户填的是"本次最佳保持秒数"，单次达标即可（组数由 sets 字段记录但不重复计数）
      return list.some(r => r.holdSec >= needSec);
    }
    // 次数类：单次记录 sets>=3 且 reps>=8（3组×8）
    return list.some(r => r.sets >= needSets && r.reps >= needReps);
  },

  getUnlockedCount() {
    const u = this._read().unlocked || {};
    return Object.values(u).reduce((n, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);
  },

  // ---- 前置关卡：未达前置点亮"可挑战"而非直接解锁 ----
  // 前置来源：methodology.md §3（如引体12、俯卧撑20-30、手腕准备2-4周）
  PREREQ_CHECK: {
    'front-lever': { metric: 'pullups', need: 12, src: '赛普健身/Gymnase Tips' },
    planche:       { metric: 'pushups', need: 20, src: 'GainStrong（20-30）' },
    'muscle-up':   { metric: 'pullups', need: 12, src: '赛普健身（快速双力臂）' },
    'human-flag':  { metric: 'pullups', need: 15, src: '北京极限运动协会' },
    'one-arm-pullup': { metric: 'pullups', need: 20, src: '赛普健身' }
  },

  // 传入用户自测的能力指标 { pullups, pushups, dips }，判断是否满足某技能前置
  meetsPrereq(key, metrics) {
    const req = this.PREREQ_CHECK[key];
    if (!req) return { ok: true, reason: '无硬性前置指标' }; // 非神技动作默认可练
    const val = (metrics || {})[req.metric] || 0;
    return {
      ok: val >= req.need,
      need: `${req.metric} ${req.need}+`,
      have: `${req.metric} ${val}`,
      src: req.src
    };
  },

  // ---- 解锁状态 ----
  getUnlocked(key) {
    const u = this._read().unlocked || {};
    return Array.isArray(u[key]) ? u[key].slice() : [];
  },

  isUnlocked(key, step) {
    const list = this.getUnlocked(key);
    return step === undefined ? list.length > 0 : list.includes(step);
  },

  // 阶梯节点状态（路径树用）：done=已解锁 / current=当前可挑战 / locked=需先完成前一阶
  // 规则：第0阶看前置指标；第i阶需第i-1阶已解锁（前面是后面的铺垫）
  stepStatus(key, step, metrics) {
    const unlocked = this.getUnlocked(key);
    if (unlocked.includes(step)) return 'done';
    if (step === 0) {
      const pre = this.meetsPrereq(key, metrics || this.getBaseline());
      return pre.ok ? 'current' : 'locked';
    }
    return unlocked.includes(step - 1) ? 'current' : 'locked';
  },

  // 解锁下一阶需要完成的前一阶标准文案（路径树节点显示"铺垫"关系）
  prereqText(key, step) {
    if (step === 0) {
      const pre = this.meetsPrereq(key, this.getBaseline());
      return pre.ok ? '起点：满足前置即可开始' : `起点前置：${pre.need}（${pre.src}）`;
    }
    return `需先标准完成第 ${step} 阶，才能解锁本阶`;
  },

  // 解锁某技能的第 step 阶（幂等）；返回是否新解锁
  unlock(key, step) {
    const st = this._read();
    if (!st.unlocked) st.unlocked = {};
    const list = st.unlocked[key] || [];
    if (list.includes(step)) return false;
    list.push(step);
    list.sort((a, b) => a - b);
    st.unlocked[key] = list;
    st.logs.push({ key, step, ts: new Date().toISOString(), event: 'unlock' });
    this._write(st);
    return true;
  },

  // 变形留级：标记某阶未达标（记录，不回退已解锁——"不会因为某次自测掉级"原则）
  markStruggle(key, step, reason) {
    const st = this._read();
    st.logs.push({ key, step, reason: reason || '变形/未达标', ts: new Date().toISOString(), event: 'struggle' });
    this._write(st);
    return true;
  },

  // ---- 达标判定：接 tracker 打卡数据（哥裁决③）----
  // 次数类标准：3组×8 → 检测 sets>=3 && reps>=8
  checkRepStandard(payload, std) {
    if (!payload || !std) return false;
    const sets = Number(payload.sets) || 0;
    const reps = this._parseReps(payload.reps);
    return sets >= (std.sets || 3) && reps >= (std.reps || 8);
  },

  // reps 可能是 "10-12" / "8" / "10" —— 取下限保守判定
  _parseReps(reps) {
    if (reps === null || reps === undefined) return 0;
    const s = String(reps);
    const m = s.match(/(\d+)/);
    return m ? Number(m[1]) : 0;
  },

  // 静态类标准：保持秒数 → 检测 payload.holdSec（若有）或 RPE 达标
  checkHoldStandard(payload, std) {
    if (!payload || !std) return false;
    const sec = Number(payload.holdSec || payload.seconds) || 0;
    return sec >= (std.sec || 10);
  },

  // 解锁校验（F3）：前置满足 + 当前阶达标记录，二者缺一不可
  canUnlock(key, step, std, records) {
    const pre = this.meetsPrereq(key, this.getBaseline());
    if (!pre.ok) return { ok: false, reason: `前置未满足：${pre.need}（当前 ${pre.have}）`, src: pre.src };
    // F7：优先查街健自练记录（主路径），再查周计划打卡记录（若动作在计划里）
    const done = this.practiceMeets(key, step, std)
      || (records ? this.checkFromRecords(records, key, step, std) : false);
    if (!done) return { ok: false, reason: '当前阶还没有达标记录（需 3组×8 或保持 10-15 秒）' };
    return { ok: true, reason: '前置已满足且有达标记录' };
  },

  // 综合判定：从 tracker 打卡记录检查某动作当前阶是否达标
  // records: WenKeleTracker 的 plan.records.days 结构（外部传入，避免耦合）
  checkFromRecords(records, key, step, std) {
    if (!records || !records.days) return false;
    const entries = [];
    Object.values(records.days).forEach(exs => {
      Object.values(exs || {}).forEach(rec => {
        if (rec && rec.done && (rec.actionKey === key || rec.skill === key)) entries.push(rec);
      });
    });
    if (!entries.length) return false;
    if (std && std.type === 'hold') return entries.some(e => this.checkHoldStandard(e, std));
    return entries.some(e => this.checkRepStandard(e, std));
  },

  // ---- 自适应衔接：把训练反馈交给 street-adaptive 判定 ----
  adapt(feedback) {
    if (typeof WenKeleStreetAdaptive === 'undefined') return null;
    const rule = WenKeleStreetAdaptive.decide(feedback);
    const explain = WenKeleStreetAdaptive.explain(rule, feedback);
    const st = this._read();
    st.logs.push({ feedback, rule: rule && rule.key, explain, ts: new Date().toISOString(), event: 'adapt' });
    this._write(st);
    return { rule, explain };
  },

  // 导出/导入（纳入备份；C：含 baseline+practice）
  exportData() { return JSON.parse(JSON.stringify(this._read())); },
  importData(data) {
    if (!data || typeof data !== 'object') return false;
    const cur = this._read();
    const merged = {
      unlocked: { ...cur.unlocked, ...(data.unlocked || {}) },
      tiers: Math.max(cur.tiers || 1, data.tiers || 1),
      logs: (cur.logs || []).concat(Array.isArray(data.logs) ? data.logs : []),
      createdAt: cur.createdAt || new Date().toISOString()
    };
    // C：合并基线（导入优先，有值才覆盖）
    if (data.baseline && typeof data.baseline === 'object') {
      merged.baseline = { ...(cur.baseline || {}), ...data.baseline };
    } else if (cur.baseline) merged.baseline = cur.baseline;
    // C：合并练习记录（同 key 合并去重）
    if (data.practice && typeof data.practice === 'object') {
      merged.practice = { ...(cur.practice || {}) };
      Object.keys(data.practice).forEach(k => {
        const incoming = Array.isArray(data.practice[k]) ? data.practice[k] : [];
        const existing = merged.practice[k] || [];
        const seen = new Set(existing.map(r => r.ts));
        merged.practice[k] = existing.concat(incoming.filter(r => !seen.has(r.ts)));
      });
    } else if (cur.practice) merged.practice = cur.practice;
    // 合并训练计划打卡（哥 2026-12-01：备份恢复不能丢打卡）
    if (Array.isArray(data.planCheckins)) {
      const seen = new Set((cur.planCheckins || []).map(r => r.ts));
      merged.planCheckins = (cur.planCheckins || []).concat(
        data.planCheckins.filter(r => r && !seen.has(r.ts))
      ).slice(0, 100);
    } else if (cur.planCheckins) merged.planCheckins = cur.planCheckins;
    this._write(merged);
    return true;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreet;
