/**
 * [INPUT]: localStorage（无外部依赖）；用户录入的体重/围度
 * [OUTPUT]: 全局 WenKeleBodyLog —— 身体数据记录的 CRUD 与趋势计算
 * [POS]: 进展追踪的数据层，与 tracker（训练行为）职责分离；不产生任何循证术语
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 规格：specs/2026-11-22-progress-tracking/
 */

const WenKeleBodyLog = {
  KEY: 'wenkele_bodylog',
  _mem: null, // localStorage 不可用时的内存兜底

  // ---- 存储读写（沿用 tracker/db 的降级范式）----
  _read() {
    // 内存兜底优先：配额超限时写入落 _mem，读取必须读同一份，否则本次会话看不到新记录
    if (this._mem && this._mem[this.KEY]) return this._mem[this.KEY];
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) {
        const v = JSON.parse(raw);
        if (Array.isArray(v)) return v;
      }
    } catch (e) { /* 降级到内存 */ }
    return [];
  },

  _write(list) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(list));
      // 持久化成功：清掉内存副本，避免"读内存旧数据/写 localStorage"两源不一致
      if (this._mem) delete this._mem[this.KEY];
      return true;
    } catch (e) {
      // 写满/禁用：落内存，保证本次会话不崩（R4 存储韧性经验）
      if (!this._mem) this._mem = {};
      this._mem[this.KEY] = list;
      return false;
    }
  },

  // 今天日期（本地时区，不用 UTC 避免跨日错位）
  today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  },

  // 新增/更新一条：按日期去重（同日覆盖），返回是否成功
  save(entry) {
    if (!entry || !/^\d{4}-\d{2}-\d{2}$/.test(String(entry.date))) return false;
    const w = Number(entry.weightKg);
    if (!isFinite(w) || w < 20 || w > 400) return false; // 体重边界守卫
    const clean = {
      date: String(entry.date).slice(0, 10),
      weightKg: w,
      waistCm: this._numOrNull(entry.waistCm),
      chestCm: this._numOrNull(entry.chestCm),
      hipCm: this._numOrNull(entry.hipCm),
      note: typeof entry.note === 'string' ? entry.note.slice(0, 100) : ''
    };
    const list = this._read().filter(e => e.date !== clean.date);
    list.push(clean);
    list.sort((a, b) => a.date.localeCompare(b.date));
    this._write(list);
    return true;
  },

  _numOrNull(v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) && n > 0 ? n : null;
  },

  // 全部记录（升序副本，防外部修改内部数组）
  all() { return this._read().slice(); },

  // 删除某日记录
  remove(date) {
    const list = this._read().filter(e => e.date !== date);
    this._write(list);
    return true;
  },

  // 趋势：首末差值 + 最近 N 条（默认 30）
  trend(limit) {
    const list = this._read();
    const n = limit > 0 ? limit : 30;
    const slice = list.slice(-n);
    if (slice.length < 2) return { count: slice.length, delta: null, from: null, to: null, list: slice };
    const from = slice[0], to = slice[slice.length - 1];
    return {
      count: slice.length,
      delta: Math.round((to.weightKg - from.weightKg) * 10) / 10,
      from: from.date, to: to.date,
      list: slice
    };
  },

  // 导出（供 backup）：纯数据副本
  exportData() { return this._read(); },

  // 导入（合并语义：现有日期优先，不覆盖）
  importData(incoming) {
    if (!Array.isArray(incoming)) return 0;
    const existing = this._read();
    const dates = new Set(existing.map(e => e.date));
    let added = 0;
    incoming.forEach(e => {
      if (!e || !e.date || dates.has(e.date)) return;
      // 日期格式守卫：防止 'bad' 之类脏数据进库（趋势按日期字符串排序会错乱）
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date))) return;
      const w = Number(e.weightKg);
      if (!isFinite(w) || w < 20 || w > 400) return;
      existing.push({
        date: String(e.date).slice(0, 10), weightKg: w,
        waistCm: e.waistCm || null, chestCm: e.chestCm || null,
        hipCm: e.hipCm || null, note: typeof e.note === 'string' ? e.note.slice(0, 100) : ''
      });
      dates.add(e.date);
      added++;
    });
    existing.sort((a, b) => a.date.localeCompare(b.date));
    this._write(existing);
    return added;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleBodyLog;
