/**
 * [INPUT]: WenKeleBodyLog（身体数据）/ WenKeleTracker（打卡记录）/ FitnessApp.state
 * [OUTPUT]: 全局 WenKeleProgressUI.mount(root, goal) —— 进展视图（趋势图 + 训练日历）
 * [POS]: 进展追踪的 UI 层，原生 SVG 无图表库（C7 范式）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 规格：specs/2026-11-22-progress-tracking/
 */

const WenKeleProgressUI = {
  // 涨跌语义色：对目标有利=绿，不利=红（不是股市红涨绿跌，详见规格 C2）
  _favorable(dir, goal) {
    const lose = goal === 'fatloss' || goal === 'cut';
    const gain = goal === 'muscle' || goal === 'build';
    if (dir === 0) return 'var(--text-3)';
    if (lose) return dir < 0 ? 'var(--success)' : 'var(--danger)';
    if (gain) return dir > 0 ? 'var(--success)' : 'var(--danger)';
    return dir < 0 ? 'var(--info)' : 'var(--text-2)'; // 维持/其他：下降中性蓝
  },

  mount(root, goal) {
    if (!root) return;
    this._goal = goal || 'maintain';
    root.innerHTML = `
      <div class="progress-head">
        <div><h2><i class="fas fa-chart-line"></i> 进展追踪</h2>
        <p>你练得怎么样，数字说了算</p></div>
      </div>
      <div class="progress-grid">
        <section class="pg-card" id="pgTrendCard"></section>
        <section class="pg-card" id="pgCalendarCard"></section>
      </div>`;
    this.renderTrend();
    this.renderCalendar();
    this._bind(root);
  },

  // ---- 身体数据趋势 ----
  renderTrend() {
    const card = document.getElementById('pgTrendCard');
    if (!card || typeof WenKeleBodyLog === 'undefined') return;
    const trend = WenKeleBodyLog.trend(30);
    if (!trend.count) {
      card.innerHTML = `
        <h3><i class="fas fa-weight-scale"></i> 体重趋势</h3>
        <div class="pg-empty"><i class="fas fa-chart-area"></i>
          <p>还没有身体数据</p><span>记下第一次体重，开始看见变化</span></div>
        ${this._formHTML()}`;
      return;
    }
    const list = trend.list;
    const w = 560, h = 200, pad = 32;
    const weights = list.map(e => e.weightKg);
    let min = Math.min(...weights), max = Math.max(...weights);
    if (max - min < 1) { min -= 0.5; max += 0.5; } // 避免除零
    const x = i => pad + (list.length === 1 ? (w - 2 * pad) / 2 : i * (w - 2 * pad) / (list.length - 1));
    const y = v => h - pad - (v - min) / (max - min) * (h - 2 * pad);
    const pts = list.map((e, i) => `${x(i).toFixed(1)},${y(e.weightKg).toFixed(1)}`).join(' ');
    const area = `${pad},${h - pad} ${pts} ${x(list.length - 1).toFixed(1)},${h - pad}`;
    const color = this._favorable(trend.delta === null ? 0 : Math.sign(trend.delta), this._goal);
    const deltaText = trend.delta === null ? '继续记录' :
      (trend.delta > 0 ? '+' : '') + trend.delta.toFixed(1) + ' kg';
    // V3：SVG 原生渐变 ID（按目标色生成，避免同页多图冲突用固定 id）
    const gradId = 'pgGrad';
    const dots = list.map((e, i) =>
      `<circle class="pg-dot" cx="${x(i).toFixed(1)}" cy="${y(e.weightKg).toFixed(1)}" r="4" fill="var(--surface)" stroke="${color}" stroke-width="2.5">
        <title>${e.date} · ${e.weightKg} kg</title></circle>`).join('');
    card.innerHTML = `
      <div class="pg-card-head"><h3><i class="fas fa-weight-scale"></i> 体重趋势</h3>
        <span class="pg-delta" style="color:${color}">${deltaText}</span></div>
      <p class="pg-sub">${trend.from} 至 ${trend.to} · 共 ${trend.count} 次记录</p>
      <svg class="pg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="体重趋势折线图">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="${color}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--border)"/>
        <polygon points="${area}" fill="url(#${gradId})"/>
        <polyline class="pg-line" points="${pts}" fill="none" stroke="${color}" stroke-width="3"
          stroke-linecap="round" stroke-linejoin="round"/>
        ${dots}
      </svg>
      ${this._formHTML()}
      <div class="pg-log-list">${list.slice(-5).reverse().map(e =>
        `<span>${e.date.slice(5)} · ${e.weightKg}kg<button class="pg-del" data-del-date="${e.date}" title="删除">×</button></span>`
      ).join('')}</div>`;
  },

  _formHTML() {
    const today = typeof WenKeleBodyLog !== 'undefined' ? WenKeleBodyLog.today() : '';
    return `
      <form class="pg-form" id="pgForm">
        <label>日期<input type="date" name="date" value="${today}" required></label>
        <label>体重 kg<input type="number" name="weightKg" step="0.1" min="20" max="400" placeholder="例如 70.5" required></label>
        <label>腰围 cm <small>选填</small><input type="number" name="waistCm" step="0.1" placeholder="选填"></label>
        <button type="submit" class="btn btn-primary">记一次</button>
      </form>`;
  },

  // ---- 训练日历热力图（从打卡 ts 现算，不存新数据）----
  renderCalendar() {
    const card = document.getElementById('pgCalendarCard');
    if (!card) return;
    const days = this._aggregateDays();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cells = [];
    const cols = 12;
    for (let c = cols - 1; c >= 0; c--) {
      for (let r = 0; r < 7; r++) {
        const d = new Date(today);
        d.setDate(today.getDate() - (c * 7 + (today.getDay() - r + 7) % 7));
        const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        const count = days[key] || 0;
        cells.push({ key, count, future: d > today });
      }
    }
    const monthDays = Object.keys(days).filter(k => k.startsWith(
      String(today.getFullYear()) + '-' + String(today.getMonth() + 1).padStart(2, '0')));
    const monthEx = monthDays.reduce((n, k) => n + days[k], 0);
    const grid = cells.map(c => {
      const level = c.count === 0 ? 0 : c.count <= 2 ? 1 : c.count <= 4 ? 2 : 3;
      return `<span class="pg-cell lv-${level}${c.future ? ' is-future' : ''}"
        title="${c.key} · 完成 ${c.count} 个动作" aria-label="${c.key} 完成 ${c.count} 个动作"></span>`;
    }).join('');
    card.innerHTML = `
      <div class="pg-card-head"><h3><i class="fas fa-calendar-days"></i> 训练日历</h3>
        <span class="pg-sub">最近 12 周</span></div>
      <div class="pg-stats">
        <div><strong>${monthDays.length}</strong><span>本月训练天数</span></div>
        <div><strong>${monthEx}</strong><span>本月完成动作</span></div>
      </div>
      <div class="pg-calendar">${grid}</div>
      <div class="pg-legend"><span>少</span><i class="pg-cell lv-0"></i><i class="pg-cell lv-1"></i><i class="pg-cell lv-2"></i><i class="pg-cell lv-3"></i><span>多</span></div>`;
  },

  _aggregateDays() {
    const out = {};
    if (typeof WenKeleTracker === 'undefined') return out;
    let all = {};
    try { all = WenKeleTracker.exportData().records || {}; } catch (e) { return out; }
    Object.values(all).forEach(plan => {
      const days = (plan && plan.days) || {};
      Object.values(days).forEach(exs => {
        Object.values(exs || {}).forEach(rec => {
          if (!rec || !rec.ts) return;
          const d = new Date(rec.ts);
          if (isNaN(d.getTime())) return;
          const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          out[key] = (out[key] || 0) + 1;
        });
      });
    });
    return out;
  },

  _bind(root) {
    root.addEventListener('submit', (e) => {
      if (e.target.id !== 'pgForm') return;
      e.preventDefault();
      if (typeof WenKeleBodyLog === 'undefined') return;
      const fd = new FormData(e.target);
      const ok = WenKeleBodyLog.save({
        date: fd.get('date'), weightKg: fd.get('weightKg'),
        waistCm: fd.get('waistCm')
      });
      if (showToast) showToast(ok ? '记下了，进步正在发生' : '请检查日期和体重');
      if (ok) this.renderTrend();
    });
    root.addEventListener('click', (e) => {
      const del = e.target.closest && e.target.closest('[data-del-date]');
      if (!del || !WenKeleBodyLog) return;
      WenKeleBodyLog.remove(del.dataset.delDate);
      if (showToast) showToast('已删除该日记录');
      this.renderTrend();
    });
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleProgressUI;
