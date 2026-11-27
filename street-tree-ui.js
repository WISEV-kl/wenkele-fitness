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
  W: 980, H: 620, // 固定画布（哥：框定范围，网状半球，不用缩放找图）
  scale: 1, tx: 0, ty: 0,
  dragging: false, lastX: 0, lastY: 0,
  _svg: null, _viewport: null,
  _showLevelNo: false, // 关卡编号开关（冰火人 level numbers）；默认显示动作名

  mount(root, onNodeClick) {
    if (!root || typeof WenKeleStreetTree === 'undefined') return;
    this._onNodeClick = onNodeClick || null;
    // 默认全景：让逻辑画布适配容器宽度
    const cw = root.clientWidth || 900;
    this.scale = 1; // 哥：开始固定能看清字体的大小（1.0倍），全景按钮才缩到全貌
    this.tx = 0; this.ty = 0;
    const layout = WenKeleStreetTree.layout(this.W, this.H);
    this._layout = layout;
    // 关卡编号：按树遍历顺序（根→上，主线优先）给114动作编号
    this._levelNo = this._assignLevels(layout.nodes);
    const doneCount = this._doneCount();
    const next = this._nextChallenge();
    root.innerHTML = `
      <div class="st-tree-arcade-bar" id="stTreeArcadeBar">
        <div class="st-tree-progress">
          <b><i class="fas fa-gamepad"></i> 闯关进度 ${doneCount}/${layout ? Object.keys(layout.nodes).length : 114}</b>
          <div class="st-tree-progress-bar"><i style="width:${Math.round(doneCount / Object.keys(layout.nodes).length * 100)}%"></i></div>
        </div>
        <div class="st-tree-next">
          <span>下一个可挑战</span>
          <button type="button" id="stTreeNextBtn">${next ? this._esc(next.cn || next.name.split(' ')[0]) : '全部完成'}</button>
        </div>
        <span class="st-tree-saved"><i class="fas fa-cloud-check"></i> 进度已自动保存</span>
      </div>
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
          <button type="button" data-levelno="toggle" id="stTreeNoBtn" aria-label="切换关卡编号" title="切换关卡编号">第N关</button>
          <span class="st-tree-zoom" id="stTreeZoom">${Math.round(this.scale * 100)}%</span>
        </div>
        <div class="st-tree-legend">
          <span><i class="lg-trunk"></i>主线进阶</span>
          <span><i class="lg-twig"></i>变式侧枝</span>
          <span><i class="lg-done"></i>已解锁</span>
          <span><i class="lg-current"></i>可挑战</span>
          <span><i class="lg-locked"></i>待铺垫</span>
        </div>
        <p class="st-tree-hint">滚轮缩放 · 拖拽平移 · 悬停看支链与解锁时间 · 点击看指导</p>
        <div class="st-tree-tooltip" id="stTreeTooltip" hidden></div>
      </div>`;
    this._svg = root.querySelector('#stTreeSvg');
    this._viewport = root.querySelector('#stTreeViewport');
    this._render();
    this._bind(root);
  },

  // 关卡编号：按 depth 从低到高、主线优先遍历（根=第1关，冠=第114关）
  _assignLevels(nodes) {
    const names = Object.keys(nodes);
    names.sort((a, b) => {
      const A = nodes[a], B = nodes[b];
      if (A.depth !== B.depth) return A.depth - B.depth;
      if (A.branch !== B.branch) return A.branch === 'trunk' ? -1 : 1;
      return 0;
    });
    const map = {};
    names.forEach((n, i) => { map[n] = i + 1; });
    return map;
  },

  _doneCount() {
    if (typeof WenKeleStreet === 'undefined') return 0;
    return WenKeleStreet.getUnlockedCount();
  },

  // 下一个可挑战：状态为 current 的第一个节点（优先主线）
  _nextChallenge() {
    if (!this._layout) return null;
    const names = Object.keys(this._layout.nodes);
    const current = names.filter(n => this._nodeStatus(n) === 'current');
    if (!current.length) return null;
    current.sort((a, b) => {
      const A = this._layout.nodes[a], B = this._layout.nodes[b];
      if (A.branch !== B.branch) return A.branch === 'trunk' ? -1 : 1;
      return A.depth - B.depth;
    });
    return this._layout.nodes[current[0]];
  },

  _render() {
    if (!this._viewport || !this._layout) return;
    const { nodes, pos } = this._layout;
    const R = this._layout.nodeR || 13;
    let html = '';
    // 树干连线：基础动作沿中轴竖着连起来（粗绿线）
    const bases = Object.keys(pos).filter(n => pos[n].isBase).sort((a, b) => pos[b].y - pos[a].y);
    for (let i = 0; i < bases.length - 1; i++) {
      const a = pos[bases[i]], b = pos[bases[i + 1]];
      html += `<path class="st-tree-trunk" d="M ${a.x} ${a.y} L ${b.x} ${b.y}"
        fill="none" stroke="#1D9E75" stroke-width="6" stroke-linecap="round" opacity="0.85"/>`;
    }
    // 枝系连线：其余连 parent（主线粗实线/侧枝细虚线）
    Object.keys(pos).forEach(n => {
      const p = pos[n];
      if (p.isBase) return;
      const parentName = p.node.parent;
      if (!parentName || !pos[parentName]) return;
      const par = pos[parentName];
      const isTrunk = p.node.branch === 'trunk';
      const color = isTrunk ? '#1D9E75' : '#B4B2A9';
      const dash = isTrunk ? '' : 'stroke-dasharray="4 4"';
      const midX = (par.x + p.x) / 2;
      html += `<path class="st-tree-edge" data-from="${parentName}" data-to="${n}"
        d="M ${par.x} ${par.y} C ${midX} ${par.y}, ${midX} ${p.y}, ${p.x} ${p.y}"
        fill="none" stroke="${color}" stroke-width="${isTrunk ? 2 : 1}" ${dash} opacity="0.7"/>`;
    });
    // 节点：半径由布局给出，圆内≤3字；depth1基础动作稍大作为主干起点
    Object.keys(pos).forEach(n => {
      const p = pos[n];
      const st = this._nodeStatus(n);
      const isTrunk = p.node.branch === 'trunk';
      const isBase = !!p.isBase; // 基础动作=树干节点
      const isStart = isBase && bases.length && n === bases[0]; // 最底=起点(纯发光无字)
      const r = isStart ? (p.r || R) + 6 : isBase ? (p.r || R) + 2 : (p.r || R);
      const fill = isBase ? '#1D9E75' : st === 'done' ? '#E1F5EE' : st === 'current' ? '#FAEEDA' : '#F1EFE8';
      const stroke = isBase ? '#0F6E56' : st === 'done' ? '#0F6E56' : st === 'current' ? '#BA7517' : '#B4B2A9';
      const full = p.node.cn || n.split(' ')[0];
      let label = this._showLevelNo ? String(this._levelNo[n] || '?') : this._shortLabel(full);
      if (label.length > 3) label = label.slice(0, 3); // 圆内≤3字防叠加
      const fs = label.length >= 3 ? 8 : 10;
      html += `<g class="st-tree-node${isStart ? ' st-tree-start' : ''}" data-node="${n}" transform="translate(${p.x},${p.y})">
        ${isStart ? `<circle class="st-start-pulse" r="${r + 8}" fill="none" stroke="#1D9E75" stroke-width="2"/>` : ''}
        <circle r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${st === 'current' ? 2 : 1.2}"/>
        ${isStart ? `<text y="${fs / 2.8}" text-anchor="middle" font-size="${fs}" fill="#ffffff" font-weight="700">▶</text>` : `<text y="${fs / 2.8}" text-anchor="middle" font-size="${fs}"
              fill="${isBase ? '#ffffff' : st === 'done' ? '#085041' : st === 'current' ? '#633806' : '#5F5E5A'}"
              font-weight="${isTrunk || isBase ? 600 : 400}">${this._esc(label)}</text>`}
      </g>`;
    });
    this._viewport.innerHTML = html;
    this._applyTransform();
  },

  // 圆内缩写：优先取中文核心词≤4字（完整名在tooltip显示）
  _shortLabel(full) {
    const s = String(full || '').trim();
    // 取中文部分（去掉英文别名）
    const zh = (s.match(/[\u4e00-\u9fa5]+/g) || []).join('');
    if (!zh) return s.slice(0, 4);
    if (zh.length <= 4) return zh;
    // 去掉修饰前缀，保留动作核心
    let core = zh.replace(/^(高级|完整|标准|辅助|慢速|快速|单腿|单手|单臂|团身|分腿|垫高|弹力带)/, '');
    if (core.length > 4) core = core.slice(0, 4);
    return core || zh.slice(0, 4);
  },

  // 通关成绩：从动作达标标准派生（次数类3×8 / 静态10-15秒）
  _gradeOf(name) {
    const D = (typeof WenKeleStreetData !== 'undefined') ? WenKeleStreetData : null;
    if (!D) return '';
    const a = D.ALL.find(x => x.n === name);
    if (!a) return '';
    return a.kind && a.kind.includes('静态') ? '保持10-15秒达标' : '3组×8达标';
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

  // 悬停高亮：从根到该节点的祖先链 + 该节点子树，其余淡化
  _highlightBranch(name) {
    if (!this._viewport || !this._layout) return;
    const { nodes } = this._layout;
    const chain = new Set();
    // 向上：祖先链（从该节点一路到根）
    let cur = name;
    while (cur && nodes[cur]) { chain.add(cur); cur = nodes[cur].parent; }
    // 向下：该节点的子树
    Object.keys(nodes).forEach(n => {
      let p = nodes[n].parent;
      while (p) { if (p === name) { chain.add(n); break; } p = nodes[p] ? nodes[p].parent : null; }
    });
    // 哥：只提亮目标支链，其余保持原样（不淡化、不变暗）
    this._viewport.querySelectorAll('.st-tree-node').forEach(g => {
      const inChain = chain.has(g.dataset.node);
      const circle = g.querySelector('circle');
      if (circle) {
        // 支链节点描边加粗 + 发光；其他节点一律不动
        if (inChain) {
          circle.setAttribute('stroke-width', g.dataset.node === name ? '4' : '3');
          circle.style.filter = 'drop-shadow(0 0 7px rgba(16,185,129,0.85))';
        }
      }
    });
    this._viewport.querySelectorAll('.st-tree-edge').forEach(path => {
      const inChain = chain.has(path.dataset.from) && chain.has(path.dataset.to);
      if (inChain) {
        path.setAttribute('stroke', '#0F6E56');
        path.setAttribute('stroke-width', '3');
        path.style.opacity = '1';
      }
    });
  },

  _clearHighlight() {
    if (!this._viewport) return;
    this._viewport.querySelectorAll('.st-tree-node').forEach(g => {
      const c = g.querySelector('circle');
      if (c) { c.setAttribute('stroke-width', ''); c.style.filter = ''; }
    });
    this._viewport.querySelectorAll('.st-tree-edge').forEach(p => {
      p.style.opacity = '';
      p.setAttribute('stroke-width', '');
      // 恢复各自颜色（主线绿/侧枝灰）
      const isTrunk = !!this._layout && this._layout.nodes[p.dataset.to]
        && this._layout.nodes[p.dataset.to].branch === 'trunk';
      p.setAttribute('stroke', isTrunk ? '#1D9E75' : '#B4B2A9');
    });
  },

  // 解锁时间：只用 evidence 的 TIMELINE（群体估计），无数据不编造
  _unlockEta(name) {
    const D = (typeof WenKeleStreetData !== 'undefined') ? WenKeleStreetData : null;
    const S = (typeof WenKeleStreet !== 'undefined') ? WenKeleStreet : null;
    if (!D) return { text: '数据未加载', src: '' };
    const key = (typeof WenKeleStreetTree !== 'undefined') ? WenKeleStreetTree.nameKey(name) : name;
    const node = this._layout && this._layout.nodes[name];
    const full = (node && (node.cn || name.split(' ')[0])) || name;
    // 已解锁
    if (S && S.isUnlocked(key)) return { text: '已解锁 · ' + this._gradeOf(name), src: '本机进度' };
    const tl = D.TIMELINE && D.TIMELINE[key];
    if (tl) {
      const done = S ? S.getUnlocked(key).length : 0;
      const skill = D.SKILLS[key];
      const left = skill ? Math.max(1, skill.steps.length - done) : 1;
      const w = this._parseWeeks(tl.perStep);
      let eta = tl.fromStart;
      if (w) {
        const lo = left * w[0], hi = left * w[1];
        eta = hi >= 52
          ? `约 ${(lo / 52).toFixed(1)}–${(hi / 52).toFixed(1)} 年`
          : `约 ${lo}–${hi} 周`;
      }
      return { text: eta, src: `${tl.src}（群体估计，个体差异大）` };
    }
    // 无 TIMELINE：诚实说明达标即可，不编时间
    const a = D.ALL.find(x => x.n === name);
    const std = a && a.kind && a.kind.includes('静态') ? '保持 10–15 秒' : '3组×8';
    return { text: `达标 ${std} 后解锁`, src: '通用科学标准（无个体时间预估）' };
  },

  _parseWeeks(text) {
    const m = String(text || '').match(/(\d+)\s*[–\-~]?\s*(\d+)?\s*周/);
    if (!m) return null;
    return [Number(m[1]), m[2] ? Number(m[2]) : Number(m[1])];
  },

  _showTooltip(name, e) {
    const tip = document.getElementById('stTreeTooltip');
    if (!tip) return;
    const node = this._layout && this._layout.nodes[name];
    const full = (node && (node.cn || name.split(' ')[0])) || name;
    const st = this._nodeStatus(name);
    const eta = this._unlockEta(name);
    const lv = this._levelNo && this._levelNo[name];
    tip.innerHTML = `<div class="st-tip-head">第${lv || '?'}关 · ${this._esc(full)}</div>
      <div class="st-tip-status">${st === 'done' ? '✓ 已解锁' : st === 'current' ? '▶ 当前可挑战' : '🔒 待铺垫'}</div>
      <div class="st-tip-eta"><i class="fas fa-hourglass-half"></i> ${this._esc(eta.text)}</div>
      <div class="st-tip-src">${this._esc(eta.src)}</div>`;
    tip.hidden = false;
    this._moveTooltip(e);
  },

  _moveTooltip(e) {
    const tip = document.getElementById('stTreeTooltip');
    const wrap = document.getElementById('stTreeWrap');
    if (!tip || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    let x = e.clientX - rect.left + 14, y = e.clientY - rect.top + 14;
    const tw = tip.offsetWidth || 200, th = tip.offsetHeight || 80;
    if (x + tw > rect.width) x = e.clientX - rect.left - tw - 14;
    if (y + th > rect.height) y = e.clientY - rect.top - th - 14;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  },

  _hideTooltip() {
    const tip = document.getElementById('stTreeTooltip');
    if (tip) tip.hidden = true;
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
    this.scale = Math.min(1, (cw - 20) / this.W); // 全景：缩到全貌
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
    // 缩放控件
    root.querySelector('.st-tree-controls').addEventListener('click', (e) => {
      const nb = e.target.closest('[data-levelno]');
      if (nb) {
        this._showLevelNo = !this._showLevelNo;
        nb.textContent = this._showLevelNo ? '显示名称' : '第N关';
        nb.classList.toggle('active', this._showLevelNo);
        this._render();
        return;
      }
      const b = e.target.closest('[data-zoom]');
      if (!b) return;
      if (b.dataset.zoom === 'fit') this.fit();
      else this._zoom(b.dataset.zoom === 'in' ? 1.25 : 0.8);
    });
    // 继续闯关：跳到下一个可挑战节点
    const nextBtn = root.querySelector('#stTreeNextBtn');
    if (nextBtn) nextBtn.addEventListener('click', () => {
      const next = this._nextChallenge();
      if (!next) return;
      const g = this._viewport && this._viewport.querySelector('[data-node="' + next.name + '"]');
      if (g && this._onNodeClick) this._onNodeClick(next.name);
      if (showToast) showToast('下一个可挑战：' + (next.cn || next.name.split(' ')[0]));
    });
    // 悬停：高亮支链 + tooltip 解锁时间
    svg.addEventListener('pointerover', (e) => {
      const g = e.target.closest && e.target.closest('[data-node]');
      if (!g) return;
      const name = g.dataset.node;
      this._highlightBranch(name);
      this._showTooltip(name, e);
    });
    svg.addEventListener('pointerout', (e) => {
      const g = e.target.closest && e.target.closest('[data-node]');
      if (!g) return;
      this._clearHighlight();
      this._hideTooltip();
    });
    svg.addEventListener('pointermove', (e) => {
      const tip = document.getElementById('stTreeTooltip');
      if (tip && !tip.hidden) this._moveTooltip(e);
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
