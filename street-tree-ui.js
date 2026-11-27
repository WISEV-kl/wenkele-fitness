/**
 * [INPUT]: WenKeleStreetTree(layout) / WenKeleStreetData / WenKeleStreet(解锁态)
 * [OUTPUT]: 全局 WenKeleStreetTreeUI.mount(root, onNodeClick) —— SVG树状图（缩放+拖拽+节点交互）
 * [POS]: 街健树状图 UI；原生SVG+指针事件，无外部库；light主题
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥定案：1棵大树/根在下/向上分叉/114节点全上/主线粗实线/变式细虚线/
 * 可缩放拖拽/默认全景看骨架。
 */

const WenKeleStreetTreeUI = {
  W: 2200, H: 1500, // 逻辑画布（全景）
  scale: 1, tx: 0, ty: 0,
  dragging: false, lastX: 0, lastY: 0,
  _svg: null, _viewport: null,

  mount(root, onNodeClick) {
    if (!root || typeof WenKeleStreetTree === 'undefined') return;
    this._onNodeClick = onNodeClick || null;
    // 默认全景：让逻辑画布适配容器宽度
    const cw = root.clientWidth || 900;
    this.scale = Math.min(1, (cw - 20) / this.W);
    this.tx = 0; this.ty = 0;
    const layout = WenKeleStreetTree.layout(this.W, this.H);
    this._layout = layout;
    root.innerHTML = `
      <div class="st-tree-wrap" id="stTreeWrap">
        <svg class="st-tree-svg" id="stTreeSvg" viewBox="0 0 ${this.W} ${this.H}"
             preserveAspectRatio="xMidYMid meet" role="img"
             aria-label="街健动作树状图，114个动作从零基础根向上分叉到神技">
          <g id="stTreeViewport"></g>
        </svg>
        <div class="st-tree-controls">
          <button type="button" data-zoom="in" aria-label="放大">＋</button>
          <button type="button" data-zoom="out" aria-label="缩小">－</button>
          <button type="button" data-zoom="fit" aria-label="复位">全景</button>
          <span class="st-tree-zoom" id="stTreeZoom">${Math.round(this.scale * 100)}%</span>
        </div>
        <div class="st-tree-legend">
          <span><i class="lg-trunk"></i>主线进阶</span>
          <span><i class="lg-twig"></i>变式侧枝</span>
          <span><i class="lg-done"></i>已解锁</span>
          <span><i class="lg-current"></i>可挑战</span>
          <span><i class="lg-locked"></i>待铺垫</span>
        </div>
        <p class="st-tree-hint">滚轮缩放 · 拖拽平移 · 点击节点看指导</p>
      </div>`;
    this._svg = root.querySelector('#stTreeSvg');
    this._viewport = root.querySelector('#stTreeViewport');
    this._render();
    this._bind(root);
  },

  _render() {
    if (!this._viewport || !this._layout) return;
    const { nodes, pos } = this._layout;
    let html = '';
    // 连线先画（主线粗实线 / 侧枝细虚线）
    Object.keys(pos).forEach(n => {
      const p = pos[n];
      if (!p.node.parent || !pos[p.node.parent]) return;
      const par = pos[p.node.parent];
      const isTrunk = p.node.branch === 'trunk';
      const color = isTrunk ? '#1D9E75' : '#B4B2A9';
      const dash = isTrunk ? '' : 'stroke-dasharray="6 5"';
      const midY = (p.y + par.y) / 2;
      html += `<path d="M ${par.x} ${par.y - 14} C ${par.x} ${midY}, ${p.x} ${midY}, ${p.x} ${p.y + 14}"
        fill="none" stroke="${color}" stroke-width="${isTrunk ? 3 : 1.5}" ${dash} opacity="0.7"/>`;
    });
    // 节点
    Object.keys(pos).forEach(n => {
      const p = pos[n];
      const st = this._nodeStatus(n);
      const isTrunk = p.node.branch === 'trunk';
      const w = isTrunk ? 150 : 108, h = isTrunk ? 40 : 30;
      const fill = st === 'done' ? '#E1F5EE' : st === 'current' ? '#FAEEDA' : '#F1EFE8';
      const stroke = st === 'done' ? '#0F6E56' : st === 'current' ? '#BA7517' : '#B4B2A9';
      const label = p.node.cn || n.split(' ')[0];
      html += `<g class="st-tree-node" data-node="${n}" transform="translate(${p.x - w/2},${p.y - h/2})">
        <rect width="${w}" height="${h}" rx="${isTrunk ? 8 : 6}" fill="${fill}" stroke="${stroke}"
              stroke-width="${st === 'current' ? 2 : 1}"/>
        <text x="${w/2}" y="${h/2 + 4}" text-anchor="middle" font-size="${isTrunk ? 15 : 12}"
              fill="${st === 'done' ? '#085041' : st === 'current' ? '#633806' : '#5F5E5A'}"
              font-weight="${isTrunk ? 600 : 400}">${this._esc(label)}</text>
      </g>`;
    });
    this._viewport.innerHTML = html;
    this._applyTransform();
  },

  _nodeStatus(name) {
    if (typeof WenKeleStreet === 'undefined') return 'locked';
    const key = (typeof WenKeleStreetTree !== 'undefined') ? WenKeleStreetTree.nameKey(name) : name;
    // 神技/主线节点按解锁阶梯；其余按是否曾记录
    const unlocked = WenKeleStreet.isUnlocked(key);
    if (unlocked) return 'done';
    const skill = (typeof WenKeleStreetData !== 'undefined') && WenKeleStreetData.SKILLS[key];
    if (skill) {
      const st = WenKeleStreet.stepStatus(key, WenKeleStreet.getUnlocked(key).length, this._metrics);
      return st === 'current' ? 'current' : 'locked';
    }
    return 'locked';
  },

  _esc(s) { return String(s).replace(/[<>&"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c])); },

  _applyTransform() {
    if (!this._viewport) return;
    this._viewport.setAttribute('transform', `translate(${this.tx},${this.ty}) scale(${this.scale})`);
    const zoom = document.getElementById('stTreeZoom');
    if (zoom) zoom.textContent = Math.round(this.scale * 100) + '%';
  },

  _zoom(factor, cx, cy) {
    const old = this.scale;
    this.scale = Math.max(0.15, Math.min(4, this.scale * factor));
    if (cx !== undefined) {
      this.tx = cx - (cx - this.tx) * (this.scale / old);
      this.ty = cy - (cy - this.ty) * (this.scale / old);
    }
    this._applyTransform();
  },

  fit() {
    const cw = (this._svg && this._svg.clientWidth) || 900;
    this.scale = Math.min(1, (cw - 20) / this.W);
    this.tx = 0; this.ty = 0;
    this._applyTransform();
  },

  _bind(root) {
    const svg = this._svg;
    if (!svg) return;
    // 滚轮缩放
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const cx = (e.clientX - rect.left) * (this.W / rect.width);
      const cy = (e.clientY - rect.top) * (this.H / rect.height);
      this._zoom(e.deltaY < 0 ? 1.12 : 0.89, cx, cy);
    }, { passive: false });
    // 拖拽平移
    svg.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const rect = svg.getBoundingClientRect();
      const sx = this.W / rect.width, sy = this.H / rect.height;
      this.tx += (e.clientX - this.lastX) * sx;
      this.ty += (e.clientY - this.lastY) * sy;
      this.lastX = e.clientX; this.lastY = e.clientY;
      this._applyTransform();
    });
    const stop = () => { this.dragging = false; };
    svg.addEventListener('pointerup', stop);
    svg.addEventListener('pointercancel', stop);
    // 控件
    root.querySelector('.st-tree-controls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-zoom]');
      if (!b) return;
      if (b.dataset.zoom === 'fit') this.fit();
      else this._zoom(b.dataset.zoom === 'in' ? 1.25 : 0.8);
    });
    // 节点点击（拖拽时不触发）
    svg.addEventListener('click', (e) => {
      const g = e.target.closest('[data-node]');
      if (!g || this.dragging) return;
      if (this._onNodeClick) this._onNodeClick(g.dataset.node);
    });
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetTreeUI;
