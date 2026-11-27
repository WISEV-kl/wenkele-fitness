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

  // 导出/导入（纳入备份）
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
    this._write(merged);
    return true;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreet;
