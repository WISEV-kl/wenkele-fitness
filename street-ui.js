/**
 * [INPUT]: WenKeleStreetData / WenKeleStreet / WenKeleStreetAdaptive
 * [OUTPUT]: 全局 WenKeleStreetUI.mount(root) —— 街健进阶视图（技能树+解锁态+指导+自适应计划）
 * [POS]: 街健系统 UI 层，第5个Tab；原生渲染无图表库
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const WenKeleStreetUI = {
  _open: null, // 当前展开的技能 key
  _tab: 'tree', // tree / plan

  mount(root, metrics, planId) {
    if (!root) return;
    this._planId = planId || '';
    // F1：前置指标从街健自己的基线读（表单无这些字段）
    this._metrics = (typeof WenKeleStreet !== 'undefined')
      ? WenKeleStreet.getBaseline() : (metrics || {});
    root.innerHTML = `
      <div class="st-head">
        <div><h2><i class="fas fa-dumbbell"></i> 街健进阶</h2>
          <p>从零开始，逐阶解锁 · 114 个动作 · 循证科学体系</p></div>
        <div class="st-tier" id="stTier"></div>
      </div>
      <div class="st-domain-note">
        <i class="fas fa-shield-halved"></i>
        <span>街健进度与全身训练方案<strong>分开保存、互不影响</strong>：重新生成全身方案不会重置这里的解锁、打卡与段位。</span>
        <button type="button" id="stSaveSnapshot">保存街健快照</button>
      </div>
      ${this._baselineHTML()}
      <div class="st-tabs" id="stTabs">
        <button type="button" class="st-tab active" data-st="tree">技能树</button>
        <button type="button" class="st-tab" data-st="bodypart">部位索引</button>
        <button type="button" class="st-tab" data-st="plan">我的训练计划</button>
        <button type="button" class="st-tab" data-st="evidence">循证资料库</button>
      </div>
      <div id="stBody"></div>`;
    this._bind(root);
    this.render();
  },

  // F1：基础能力录入（前置判定的数据源）
  _baselineHTML() {
    const b = this._metrics || {};
    return `
      <details class="st-baseline" id="stBaseline">
        <summary><i class="fas fa-chart-bar"></i> 我的基础数据
          <span>引体 ${b.pullups || 0} · 俯卧撑 ${b.pushups || 0} · 臂屈伸 ${b.dips || 0}</span></summary>
        <div class="st-baseline-body">
          <p>填入当前能做几次，用于判断能否挑战神技（标准来自 methodology.md，有出处）。</p>
          <label>标准引体（悬垂起、全幅度）<input type="number" id="stInPull" min="0" max="100" value="${b.pullups || 0}"></label>
          <label>标准俯卧撑<input type="number" id="stInPush" min="0" max="200" value="${b.pushups || 0}"></label>
          <label>双杠臂屈伸<input type="number" id="stInDip" min="0" max="100" value="${b.dips || 0}"></label>
          <button type="button" class="st-baseline-save" id="stBaselineSave">保存基线图</button>
        </div>
      </details>`;
  },

  render() {
    const tier = document.getElementById('stTier');
    if (tier && typeof WenKeleStreet !== 'undefined') {
      const t = WenKeleStreet.getTier();
      const n = WenKeleStreet.getUnlockedCount();
      tier.innerHTML = `<span class="st-tier-badge">${t.tier} 级 · ${t.name}</span><span class="st-tier-count">${n} 个动作已解锁</span>`;
    }
    const body = document.getElementById('stBody');
    if (!body) return;
    body.innerHTML = this._tab === 'tree' ? this._treeHTML()
      : this._tab === 'bodypart' ? this._bodypartHTML()
      : this._tab === 'evidence' ? this._evidenceHTML()
      : this._planHTML();
    // 树状图需要 DOM 就位后 mount（原生SVG缩放拖拽）
    if (this._tab === 'tree' && typeof WenKeleStreetTreeUI !== 'undefined') {
      const mount = document.getElementById('stTreeMount');
      if (mount) {
        WenKeleStreetTreeUI._metrics = this._metrics;
        WenKeleStreetTreeUI.mount(mount, (name) => this._onTreeNode(name));
      }
    }
  },

  // 树节点点击：展开该动作的 6 段指导 + 达标标准 + 解锁/练习入口
  _onTreeNode(name) {
    const D = WenKeleStreetData;
    if (!D) return;
    const box = document.getElementById('stTreeDetail');
    if (!box) return;
    const key = (typeof WenKeleStreetTree !== 'undefined') ? WenKeleStreetTree.nameKey(name) : name;
    const skill = D.SKILLS[key];
    const a = D.ALL.find(x => x.n === name);
    const node = (typeof WenKeleStreetTree !== 'undefined') ? WenKeleStreetTree.build()[name] : null;
    const guide = skill ? skill.guide : (a ? D.guideTemplate(a.n, a.lv, a.cat) : null);
    const isHold = a && a.kind && a.kind.includes('静态');
    const standard = skill ? skill.steps[0].std : (isHold ? '保持 10–15 秒' : '3组×8次');
    const src = skill ? skill.src : 'methodology.md 通用科学标准（evidence/EVIDENCE.md）';
    box.hidden = false;
    box.innerHTML = `
      <div class="st-tree-detail-head">
        <h4><i class="fas fa-circle-nodes"></i> ${a ? a.n : key}
          <span>${a ? (D.CATS[a.cat] || a.cat) + ' · ' + a.lv + ' 级' : ''}</span></h4>
        <button type="button" id="stTreeDetailClose" aria-label="关闭">×</button>
      </div>
      <div class="st-tree-detail-attrs">
        <span><b>达标标准</b> ${standard}</span>
        <span><b>来源</b> ${src}</span>
        ${node && node.parent ? `<span><b>铺垫基础</b> ${node.parent.split(' ')[0]}</span>` : '<span><b>定位</b> 零基础根</span>'}
      </div>
      ${guide ? `<div class="st-guide">
        ${[['准备',guide.prep,'fa-kit-medical'],['起始姿势',guide.start,'fa-person-standing'],
           ['动作过程',guide.motion,'fa-arrows-rotate'],['呼吸',guide.breath,'fa-lungs'],
           ['常见错误',guide.errors,'fa-triangle-exclamation'],['达标',guide.unlock,'fa-trophy']]
          .filter(([l,t]) => t).map(([l,t,ic]) => `<div class="st-guide-row"><b><i class="fas ${ic}"></i> ${l}</b><span>${t}</span></div>`).join('')}
      </div>` : ''}
      ${skill ? `<div class="st-tree-detail-steps"><b>进阶阶梯（${skill.steps.length} 阶）</b>
        ${skill.steps.map((s, i) => `<div class="st-tree-step">${i + 1}. ${s.n} · 达标 ${s.std}</div>`).join('')}
      </div>` : ''}
      <div class="st-note">文字图解，非视频演示；需真人示范请对照专业教程。</div>`;
    box.scrollIntoView && box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },

  // ---- 技能树 v2：1棵大树SVG（根在下/向上分叉/114节点全上树）----
  _treeHTML() {
    if (typeof WenKeleStreetTree === 'undefined') return '<p class="st-empty">树数据未加载</p>';
    const v = WenKeleStreetTree.validate();
    return `
      <div class="st-tree-intro">
        <h3><i class="fas fa-tree"></i> 街健动作树</h3>
        <p>从零基础根向上生长：粗实线是必经进阶主线，细虚线是挂在基础动作旁的变式侧枝。
        ${v.total} 个动作全在树上。滚轮缩放、拖拽平移、点击看指导。</p>
      </div>
      <div id="stTreeMount"></div>
      <div class="st-tree-detail" id="stTreeDetail" hidden></div>`;
  },

  // 路径顺序：从易到难（Calitracker 难度序）
  _pathOrder() {
    return ['muscle-up','human-flag','front-lever','one-arm-pullup','planche'];
  },

  _pathHTML(key) {
    const D = WenKeleStreetData, S = WenKeleStreet;
    const skill = D.SKILLS[key], tl = D.TIMELINE[key] || {};
    if (!skill) return '';
    const done = S ? S.getUnlocked(key).length : 0;
    const total = skill.steps.length;
    const pct = Math.round(done / total * 100);
    return `
      <section class="st-path st-path-${key}">
        <div class="st-path-head">
          <div class="st-path-title">
            <span class="st-path-icon"><i class="fas ${this._pathIcon(key)}"></i></span>
            <div><h3>${skill.name}</h3><p>${total} 阶进阶 · ${skill.level} 级${skill.god ? ' · 五大神技' : ''}</p></div>
          </div>
          <div class="st-path-progress"><span>已解锁 ${done}/${total}</span>
            <div class="st-path-bar"><i style="width:${pct}%"></i></div></div>
        </div>
        <div class="st-path-meta">
          <span><i class="fas fa-clock"></i> 全程约 ${tl.fromStart || '因人而异'}</span>
          <span><i class="fas fa-hourglass-half"></i> 每阶约 ${tl.perStep || '视个人'}</span>
        </div>
        <p class="st-path-note">${tl.note || ''} · 来源：${tl.src || '群体估计'}（个体差异大）</p>
        <ol class="st-tree">
          ${skill.steps.map((s, i) => this._treeNodeHTML(key, skill, s, i, tl)).join('')}
        </ol>
      </section>`;
  },

  _pathIcon(key) {
    return { 'front-lever':'fa-person-diving', planche:'fa-person-walking-arrow-right',
      'muscle-up':'fa-arrow-up-right-from-square', 'human-flag':'fa-flag',
      'one-arm-pullup':'fa-hand-grab' }[key] || 'fa-dumbbell';
  },

  _treeNodeHTML(key, skill, step, i, tl) {
    const S = WenKeleStreet;
    const st = S ? S.stepStatus(key, i, this._metrics) : 'locked';
    const preText = S ? S.prereqText(key, i) : '';
    const isOpen = this._open === key + ':' + i;
    const label = st === 'done' ? '已解锁' : st === 'current' ? '当前可挑战' : '待铺垫';
    const guide = skill.guide || {};
    return `
      <li class="st-node st-node-${st}">
        <div class="st-node-main" data-st-node="${key}:${i}">
          <span class="st-node-badge">${st === 'done' ? '<i class="fas fa-check"></i>' : i + 1}</span>
          <div class="st-node-info">
            <b>第 ${i + 1} 阶 · ${step.n}</b>
            <span class="st-node-std">达标：${step.std}</span>
            <span class="st-node-preline">${i === 0 ? '起点 · 打基础' : '铺垫：先标准完成第 ' + i + ' 阶'}</span>
          </div>
          <span class="st-node-status">${label}</span>
          <i class="fas fa-chevron-down st-chev"></i>
        </div>
        ${isOpen ? `<div class="st-node-detail">
          <div class="st-node-pre"><i class="fas fa-link"></i> ${preText}</div>
          <div class="st-node-tip"><i class="fas fa-lightbulb"></i> ${step.tip}</div>
          ${[['准备',guide.prep],['起始',guide.start],['过程',guide.motion],['呼吸',guide.breath],
             ['常见错误',guide.errors],['达标',guide.unlock]]
            .filter(([l,t]) => t).map(([l,t]) => `<div class="st-guide-row"><b>${l}</b><span>${t}</span></div>`).join('')}
          ${st === 'current' ? `<div class="st-node-actions">
            <button type="button" class="st-practice-btn" data-st-practice="${key}" data-step="${i}">记录练习</button>
            <button type="button" class="st-unlock-btn" data-st-unlock="${key}" data-step="${i}">标记达标</button>
          </div>` : ''}
          <div class="st-practice-form" id="stPracticeForm" hidden></div>
          <div class="st-node-time"><i class="fas fa-info-circle"></i> 本阶预计 ${tl.perStep || '视个人'}（群体估计，个体差异大）</div>
        </div>` : ''}
      </li>`;
  },

  _isGod(act) {
    if (typeof WenKeleStreetData === 'undefined') return false;
    return Object.values(WenKeleStreetData.SKILLS).some(s =>
      s.name.includes(act.n.split(' ')[0]) || act.n.includes(s.name));
  },

  _actHTML(a) {
    const key = this._keyOf(a);
    const skill = (typeof WenKeleStreetData !== 'undefined') && WenKeleStreetData.SKILLS[key];
    const unlocked = (typeof WenKeleStreet !== 'undefined') && WenKeleStreet.isUnlocked(key);
    const pre = (typeof WenKeleStreet !== 'undefined') && WenKeleStreet.meetsPrereq(key, this._metrics);
    const state = unlocked ? 'done' : (pre && pre.ok ? 'ready' : 'locked');
    const isOpen = this._open === key;
    // B：所有动作都可展开；非神技用 guideTemplate 生成 6 段指导
    const guide = skill || this._genericSkill(a);
    return `
      <div class="st-act st-${state}" data-st-key="${key}">
        <div class="st-act-main" data-st-toggle="${key}">
          <span class="st-act-dot">${state === 'done' ? '<i class="fas fa-check"></i>' : state === 'locked' ? '<i class="fas fa-lock"></i>' : '<i class="fas fa-circle"></i>'}</span>
          <div class="st-act-info">
            <b>${a.n}</b>
            <span>${a.cat ? (WenKeleStreetData.CATS[a.cat] || a.cat) : ''} · ${a.kind || ''}</span>
          </div>
          <i class="fas fa-chevron-down st-chev"></i>
        </div>
        ${isOpen && guide ? this._detailHTML(key, guide, state, a) : ''}
      </div>`;
  },

  // 部位索引：按身体部位分类徒手动作（多部位动作在每个部位都显示）
  _bodypartHTML() {
    if (typeof WenKeleStreetBodyParts === 'undefined' || typeof WenKeleStreetData === 'undefined') {
      return '<p class="st-empty">部位索引未加载</p>';
    }
    const B = WenKeleStreetBodyParts, D = WenKeleStreetData;
    const all = D.ALL;
    const sel = this._part || 'chest';
    const list = B.byPart(sel, all);
    return `
      <div class="st-bp-intro">
        <h3><i class="fas fa-person"></i> 部位索引</h3>
        <p>按「练身体哪个部分」分类——技能树是按「怎么练」分的，这里是互补视角。
        一个动作练多个部位，就在多个部位里都出现（如俯卧撑=胸+肩+手臂）。</p>
      </div>
      <div class="st-bp-parts">
        ${B.PARTS.map(p => {
          const n = B.byPart(p.key, all).length;
          return `<button type="button" class="st-bp-part ${p.key === sel ? 'active' : ''}"
            data-bp="${p.key}" style="--bp:${p.color}">
            <i class="fas ${p.icon}"></i><b>${p.name}</b><span>${n} 个动作</span>
          </button>`;
        }).join('')}
      </div>
      <div class="st-bp-detail">
        <h4>${B.partName(sel)} · ${list.length} 个动作</h4>
        <p class="st-bp-desc">${(B.PARTS.find(p => p.key === sel) || {}).desc || ''}</p>
        <div class="st-bp-list">
          ${list.map(item => {
            const a = item.action;
            const others = item.parts.filter(p => p !== sel).map(p => B.partName(p));
            return `<div class="st-bp-row" data-bp-action="${a.n}">
              <span class="st-bp-lv lv-${a.lv}">${a.lv}</span>
              <div class="st-bp-info">
                <b>${a.n}</b>
                <span>${item.primary ? '主练' : '协同'} · ${a.kind || '动态'}${others.length ? ' · 也练 ' + others.join('、') : ''}</span>
                <small>依据：${item.basis}</small>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
      <div class="st-bp-note"><i class="fas fa-info-circle"></i> 部位依据动作解剖学归类，主要肌群+协同肌；
      不标"XX% 激活"之类无来源数字。筛选不改动技能树的解锁进度。</div>`;
  },

  // 循证资料库视图：每个标准的来源可追溯 + 剔除清单防回流
  _evidenceHTML() {
    if (typeof WenKeleStreetEvidence === 'undefined') return '<p class="st-empty">资料库未加载</p>';
    const E = WenKeleStreetEvidence;
    const s = E.stats();
    return `
      <div class="st-ev-intro">
        <h3><i class="fas fa-book-medical"></i> 循证资料库</h3>
        <p>每条标准可追溯到论文/机构；不科学、不可取的内容已辨别剔除。
        证据分级：${Object.entries(E.LEVELS).map(([k,v]) => `${k}=${v}`).join(' · ')}</p>
        <div class="st-ev-stats">
          <span>纳入 <b>${s.included}</b> 条（L1 ${s.l1}）</span>
          <span>剔除 <b>${s.excluded}</b> 条（危险 ${s.dangerous}）</span>
          <span>未找到来源 <b>${s.notFound}</b> 条</span>
        </div>
      </div>
      <div class="st-ev-section">
        <h4>纳入的核心证据</h4>
        <div class="st-ev-list">${E.INCLUDED.map(e => `
          <div class="st-ev-item"><span class="st-ev-lv lv-${e.level}">${e.level}</span>
            <div><b>${e.src}</b><span>${e.topic} · ${e.ref}</span><span>${e.finding}</span>
            <small>支撑：${e.use}</small></div></div>`).join('')}</div>
      </div>
      <div class="st-ev-section st-ev-excluded">
        <h4>已剔除清单（不科学 / 不可取 / 证据不足）</h4>
        <div class="st-ev-list">${E.EXCLUDED.map(e => `
          <div class="st-ev-item"><span class="st-ev-lv ${e.level.includes('危险') ? 'lv-danger' : 'lv-warn'}">${e.level}</span>
            <div><b>${e.claim}</b><span>错在：${e.why}</span><span>正确：${e.correct}</span>
            <small>依据：${e.ref}</small></div></div>`).join('')}</div>
      </div>
      <div class="st-ev-section">
        <h4>冲突裁决（同名不同结论以谁为准）</h4>
        ${E.VERDICTS.map(v => `<div class="st-ev-verdict"><b>${v.topic}</b>
          <span>旧：${v.old}</span><span>新：${v.current}</span><small>裁决：${v.rule}</small></div>`).join('')}
      </div>
      <div class="st-ev-section st-ev-notfound">
        <h4>未找到可靠来源（不得编造）</h4>
        <ul>${E.NOT_FOUND.map(n => `<li>${n}</li>`).join('')}</ul>
      </div>`;
  },

  // B：非神技动作的指导数据（用数据层 guideTemplate，6段科学指导，不编造）
  _genericSkill(a) {
    if (typeof WenKeleStreetData === 'undefined' || typeof WenKeleStreetData.guideTemplate !== 'function') return null;
    const guide = WenKeleStreetData.guideTemplate(a.n, a.lv, a.cat);
    // 无阶梯的简单动作用"达标"单阶（3×8 或 10-15秒，来自 methodology）
    const isHold = a.kind && a.kind.includes('静态');
    return {
      name: a.n, en: '', level: a.lv, cat: a.cat, god: false,
      src: 'methodology.md 通用科学标准（次数类3×8 / 静态10-15秒）',
      steps: [{ n: '标准执行', std: isHold ? '保持 10-15 秒' : '3组×8次', tip: '动作干净、无代偿' }],
      guide
    };
  },

  _keyOf(a) {
    const n = a.n;
    if (n.includes('前水平')) return 'front-lever';
    if (n.includes('俄挺') || n.includes('俄式挺身')) return 'planche';
    if (n.includes('双力臂')) return 'muscle-up';
    if (n.includes('顺风旗') || n.includes('人体旗帜')) return 'human-flag';
    if (n.includes('单臂引体')) return 'one-arm-pullup';
    return n.split(' ')[0];
  },

  _detailHTML(key, skill, state, act) {
    const pre = (typeof WenKeleStreet !== 'undefined') && WenKeleStreet.meetsPrereq(key, this._metrics);
    const unlockedSteps = (typeof WenKeleStreet !== 'undefined') ? WenKeleStreet.getUnlocked(key) : [];
    const g = skill.guide || {};
    return `
      <div class="st-detail">
        ${pre && !pre.ok ? `<div class="st-prewarn"><i class="fas fa-lock"></i> 前置未满足：${pre.need}（当前 ${pre.have}）· 来源：${pre.src}</div>` : ''}
        <div class="st-detail-src">阶梯来源：${skill.src || 'methodology.md'}</div>
        <ol class="st-steps">
          ${skill.steps.map((s, i) => {
            const done = unlockedSteps.includes(i);
            return `<li class="st-step ${done ? 'is-done' : ''}">
              <span class="st-step-n">${done ? '<i class="fas fa-check"></i>' : i + 1}</span>
              <div><b>${s.n}</b><span class="st-step-std">达标：${s.std}</span><span class="st-step-tip">${s.tip}</span></div>
              ${!done ? `<div class="st-practice-row">
                <button type="button" class="st-unlock-btn" data-st-unlock="${key}" data-step="${i}">标记达标</button>
                <button type="button" class="st-practice-btn" data-st-practice="${key}" data-step="${i}">记录练习</button>
              </div>` : ''}
            </li>`;
          }).join('')}
        </ol>
        <div class="st-guide">
          <div class="st-guide-title"><i class="fas fa-list-ol"></i> 分步指导</div>
          ${[['准备',g.prep,'fa-kit-medical'],['起始姿势',g.start,'fa-person-standing'],
             ['动作过程',g.motion,'fa-arrows-rotate'],['呼吸',g.breath,'fa-lungs'],
             ['常见错误',g.errors,'fa-triangle-exclamation'],['达标标准',g.unlock,'fa-trophy']]
            .filter(([label,text]) => text)
            .map(([label,text,icon]) => `<div class="st-guide-row"><b><i class="fas ${icon}"></i> ${label}</b><span>${text}</span></div>`).join('')}
        </div>
        <div class="st-note">文字图解，非视频演示；需真人示范请对照专业教程。</div>
        <div class="st-practice-form" id="stPracticeForm" hidden></div>
      </div>`;
  },

  // ---- 训练计划视图（恢复感知 + 自适应）----
  _planHTML() {
    if (typeof WenKeleStreetData === 'undefined' || typeof WenKeleStreetAdaptive === 'undefined')
      return '<p class="st-empty">数据未加载</p>';
    const A = WenKeleStreetAdaptive;
    // F6：候选=用户已解锁技能/正在练的技能，无解锁则给 E 级起步动作
    let candidates = [];
    if (typeof WenKeleStreet !== 'undefined') {
      const state = WenKeleStreet.exportData();
      const unlockedKeys = Object.keys(state.unlocked || {}).filter(k => (state.unlocked[k] || []).length);
      candidates = unlockedKeys.map(k => {
        const skill = WenKeleStreetData.SKILLS[k];
        return { n: skill ? skill.name : k, cat: skill ? skill.cat : 'push', key: k };
      });
    }
    if (!candidates.length) {
      // 无解锁：按训练日类型各取一套 E/D 级基础动作（每天 4-6 个，完整一整套）
      const D = WenKeleStreetData;
      const pick = (cat, n) => D.ALL.filter(x => x.cat === cat && ['E','D'].includes(x.lv))
        .slice(0, n).map(x => ({ n: x.n, cat: x.cat, key: this._keyOf(x), kind: x.kind }));
      candidates = [].concat(
        pick('push', 3), pick('pull', 3), pick('core', 3), pick('legs', 3), pick('balance', 2)
      );
    }
    // 每个训练日直接由完整动作集编排（不再按肌群切成每天1-2个）
    const sessions = [
      { day: 1, name: '推 + 核心日', acts: candidates.filter(a => a.cat === 'push' || a.cat === 'core') },
      { day: 2, name: '拉 + 平衡日', acts: candidates.filter(a => a.cat === 'pull' || a.cat === 'balance') },
      { day: 3, name: '腿 + 核心日', acts: candidates.filter(a => a.cat === 'legs' || a.cat === 'core') }
    ].map(s => ({ ...s, session: A.buildSession(s.acts, {}),
      reason: `${s.name}：同肌群间隔≥恢复窗口（${A.recoveryFor({cat:s.acts[0] ? s.acts[0].cat : 'small'}).hours}h）` }));
    const sch = { days: sessions, deloadWeek: 8 };
    const checkins = (typeof WenKeleStreet !== 'undefined') ? WenKeleStreet.getPlanCheckins() : [];
    const streak = (typeof WenKeleStreet !== 'undefined') ? WenKeleStreet.checkinStreak() : 0;
    return `
      <div class="st-plan-intro">
        <h3><i class="fas fa-calendar-check"></i> 按肌肉恢复排期</h3>
        <p>同肌群间隔≥恢复窗口（小肌群48h / 大肌群72h / 髋竖脊96h），每周3天一推一拉一腿。
        恢复窗口为群体安全值，个体差异大；不酸≠恢复完成（ACSM 2026）。</p>
        <div class="st-plan-checkin-stat">
          <span><i class="fas fa-fire"></i> 连续 <b>${streak}</b> 天</span>
          <span>累计打卡 <b>${checkins.length}</b> 次</span>
          <small>练完点下面的「完成打卡」，记录自动保存在本机</small>
        </div>
      </div>
      <div class="st-plan-days">
        ${sch.days.map(d => {
          const sess = d.session;
          const isToday = d.day === this._nextPlanDay(checkins, sch.days.length);
          return `
          <details class="st-plan-day ${isToday ? 'st-day-today' : ''}" ${isToday ? 'open' : ''}>
            <summary class="st-plan-day-summary">
              <h4>训练日 ${d.day} · ${d.name} ${isToday ? '<em>今天</em>' : ''}
                <span>${sess.duration} · ${sess.totalActions} 个动作</span></h4>
              <i class="fas fa-chevron-down st-day-chev"></i>
            </summary>
            <div class="st-plan-day-body">
            <p class="st-plan-reason">${d.reason}</p>
            <div class="st-session">
              ${sess.blocks.map((b, i) => `
                <div class="st-session-row st-phase-${b.phase} ${b.phase === '热身' || b.phase === '收操' ? 'st-row-wide' : ''}" data-sess-row="${d.day}:${i}">
                  <span class="st-session-check" data-sess-check="${d.day}:${i}" title="标记此动作完成">○</span>
                  <div class="st-session-info">
                    <div class="st-session-line1">
                      <span class="st-session-idx">${i + 1}</span>
                      <b>${(typeof WenKeleStreetFeedback !== 'undefined' ? WenKeleStreetFeedback.shortActionName(b.name) : b.name)}</b>
                      <span class="st-session-phase">${b.phase}</span>
                    </div>
                    <div class="st-session-line2"><span>${b.dose}</span>${b.rest && b.rest !== '—' ? `<span class="st-session-rest">休息 ${b.rest}</span>` : ''}</div>
                  </div>
                </div>`).join('')}
            </div>
            <div class="st-day-actions">
              <button type="button" class="st-day-checkin" data-day-checkin="${d.day}" data-day-total="${sess.blocks.length}">
                <i class="fas fa-check-circle"></i> 完成打卡
              </button>
              <span class="st-day-hint">可先点动作左边的圈标记完成，再打卡</span>
            </div>
            <p class="st-session-src">依据：${sess.src} · ${sess.note}</p>
            </div>
          </details>`;
        }).join('')}
      </div>
      ${this._checkinHistoryHTML(checkins)}
      ${this._unlockForecastHTML()}
      <div class="st-adapt">
        <h3><i class="fas fa-rotate"></i>  adaptive 自适应</h3>
        <p>每次打卡后按完成情况调整后续计划；疼痛最高优先停止。</p>
        <div class="st-adapt-grid">
          ${A.ADJUST_RULES.map(r => `<div class="st-adapt-rule"><b>${r.key}</b><span>${r.when}</span><span>→ ${r.action}</span><small>${r.src}</small></div>`).join('')}
        </div>
        <div class="st-deload">每 ${sch.deloadWeek} 周降 30% 训练量 1 周（周期化减载）</div>
      </div>
      <div class="st-practice-form" id="stDayCheckinForm" hidden></div>
      ${this._feedbackHTML()}
      <div class="st-adapt-result" id="stAdaptResult"></div>`;
  },

  // 今天该练哪个训练日：按打卡历史循环推算（上次 day N → 下次 N+1；无记录→第1天）
  _nextPlanDay(checkins, totalDays) {
    const n = totalDays || 3;
    if (!checkins || !checkins.length) return 1;
    const last = Number(checkins[0].day) || 0;
    return (last % n) + 1;
  },

  // 打卡历史：最近5次（含状态/体感/完成数/备注）
  _checkinHistoryHTML(checkins) {
    if (!checkins || !checkins.length) return '';
    const statusText = { done: '全部完成', partial: '部分完成', skipped: '未练' };
    const feelText = { easy: '轻松', ok: '适中', hard: '吃力' };
    const fmt = (ts) => {
      const d = new Date(ts);
      return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    return `
      <div class="st-checkin-history">
        <h4><i class="fas fa-clock-rotate-left"></i> 最近打卡</h4>
        ${checkins.slice(0, 5).map(c => `
          <div class="st-checkin-row">
            <span class="st-checkin-badge ${c.status}">${statusText[c.status] || c.status}</span>
            <span class="st-checkin-meta">训练日 ${c.day} · ${fmt(c.ts)}</span>
            <span class="st-checkin-detail">${c.doneActions}/${c.totalActions} 动作 · ${feelText[c.feel] || c.feel || '—'}</span>
            ${c.note ? `<span class="st-checkin-note">${c.note}</span>` : ''}
          </div>`).join('')}
      </div>`;
  },

  // 解锁时间预估：从当前阶到终点大概还需多久（群体估计）
  _unlockForecastHTML() {
    const D = WenKeleStreetData, S = WenKeleStreet;
    if (!D || !D.TIMELINE) return '';
    const rows = this._pathOrder().map(k => {
      const skill = D.SKILLS[k], tl = D.TIMELINE[k];
      if (!skill || !tl) return '';
      const done = S ? S.getUnlocked(k).length : 0;
      const left = skill.steps.length - done;
      const perStepWeeks = this._weeksFromText(tl.perStep);
      const est = left === 0 ? '已全部解锁' : (perStepWeeks ? `约 ${left * perStepWeeks} 周` : tl.fromStart);
      return `<div class="st-forecast-row">
        <b>${skill.name}</b><span>当前 ${done}/${skill.steps.length} 阶 · 剩 ${left} 阶</span>
        <span class="st-forecast-est">${est}</span><small>${tl.src}</small></div>`;
    }).join('');
    return `
      <div class="st-forecast">
        <h3><i class="fas fa-hourglass-half"></i> 解锁时间预估</h3>
        <p>按剩余阶数与每阶典型时间推算。群体估计，受体重/杠杆/训练史/恢复影响极大，
        不是个人预测——"个体差异常比平均值重要"（Calitracker/Gymnase Tips）。</p>
        ${rows}
      </div>`;
  },

  _weeksFromText(text) {
    const m = String(text || '').match(/(\d+)\s*[–\-~]?\s*(\d+)?\s*周/);
    if (!m) return 0;
    return Math.round((Number(m[1]) + (m[2] ? Number(m[2]) : Number(m[1]))) / 2);
  },

  // F4：自适应反馈录入（疼痛最高优先）
  _feedbackHTML() {
    return `
      <div class="st-feedback">
        <h3><i class="fas fa-comment-dots"></i> 本次训练反馈</h3>
        <p>打卡后如实反馈，系统按完成情况自动调整后续计划（原因可见）。</p>
        <div class="st-feedback-opts">
          <label><input type="radio" name="stFb" value="allDone"> 全部达标、动作干净</label>
          <label><input type="radio" name="stFb" value="partial"> 部分达标、末段变形</label>
          <label><input type="radio" name="stFb" value="regress"> 未达标、明显吃力</label>
          <label><input type="radio" name="stFb" value="pain"> 有关节疼痛/麻木</label>
          <label><input type="radio" name="stFb" value="lowSleep"> 睡眠不足、状态差</label>
          <label><input type="radio" name="stFb" value="noProgress"> 连续2周无进步</label>
        </div>
        <button type="button" class="st-feedback-btn" id="stFbSubmit">提交反馈并调整计划</button>
      </div>`;
  },

  _bind(root) {
    root.addEventListener('click', (e) => {
      const tab = e.target.closest && e.target.closest('[data-st]');
      if (tab) {
        this._tab = tab.dataset.st;
        root.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('active', b === tab));
        this.render();
        return;
      }
      const bp = e.target.closest && e.target.closest('[data-bp]');
      if (bp) {
        this._part = bp.dataset.bp;
        this.render();
        return;
      }
      const toggle = e.target.closest && e.target.closest('[data-st-toggle]');
      if (toggle) {
        const key = toggle.dataset.stToggle;
        this._open = this._open === key ? null : key;
        this.render();
        return;
      }
      const unlock = e.target.closest && e.target.closest('[data-st-unlock]');
      if (unlock && typeof WenKeleStreet !== 'undefined') {
        const key = unlock.dataset.stUnlock, step = Number(unlock.dataset.step);
        // F3：校验前置 + 达标记录，不满足不解锁（科学原则）
        const skill = WenKeleStreetData.SKILLS[key];
        const std = skill && skill.steps && skill.steps[step]
          ? this._stdOf(skill.steps[step].std) : null;
        // 打卡记录：从 tracker 取（若可用）
        let records = null;
        try {
          if (typeof WenKeleTracker !== 'undefined' && this._planId) {
            const rec = WenKeleTracker.getRecords(this._planId);
            if (rec) records = rec;
          }
        } catch (e) { /* 无记录 */ }
        const check = WenKeleStreet.canUnlock(key, step, std, records);
        if (!check.ok) {
          if (showToast) showToast('不能解锁：' + check.reason);
          return;
        }
        const ok = WenKeleStreet.unlock(key, step);
        if (showToast) showToast(ok ? '达标确认，已解锁新阶' : '该阶已解锁');
        this.render();
        return;
      }
      // 树详情关闭
      if (e.target.closest && e.target.closest('#stTreeDetailClose')) {
        const box = document.getElementById('stTreeDetail');
        if (box) box.hidden = true;
        return;
      }
      // 路径树节点展开
      const node = e.target.closest && e.target.closest('[data-st-node]');
      if (node) {
        const id = node.dataset.stNode;
        this._open = this._open === id ? null : id;
        this.render();
        return;
      }
      // 街健域：保存独立快照到 street 槽（不受全身重新生成影响）
      if (e.target.closest && e.target.closest('#stSaveSnapshot')) {
        if (typeof WenKeleStreet === 'undefined' || typeof WenKeleTracker === 'undefined') return;
        const snap = WenKeleStreet.exportData();
        const ok = WenKeleTracker.saveLastPlan('street_snapshot_' + Date.now(), {
          weeklyPlan: [], streetState: snap
        }, 'street');
        if (typeof showToast === 'function') showToast(ok ? '街健快照已独立保存' : '保存失败');
        return;
      }
      // 训练计划：动作完成勾选（○ → ✓）
      const sessCheck = e.target.closest && e.target.closest('[data-sess-check]');
      if (sessCheck) {
        const id = sessCheck.dataset.sessCheck;
        this._checked = this._checked || {};
        this._checked[id] = !this._checked[id];
        sessCheck.textContent = this._checked[id] ? '✓' : '○';
        sessCheck.classList.toggle('checked', !!this._checked[id]);
        const row = document.querySelector('[data-sess-row="' + id + '"]');
        if (row) row.classList.toggle('done', !!this._checked[id]);
        return;
      }
      // 训练计划：完成打卡 → 展开表单
      const dayBtn = e.target.closest && e.target.closest('[data-day-checkin]');
      if (dayBtn && typeof WenKeleStreet !== 'undefined') {
        const day = Number(dayBtn.dataset.dayCheckin), total = Number(dayBtn.dataset.dayTotal) || 0;
        const checked = Object.keys(this._checked || {}).filter(k => this._checked[k] && k.startsWith(day + ':')).length;
        const box = document.getElementById('stDayCheckinForm');
        if (box) {
          box.hidden = false;
          box.innerHTML = `
            <div class="st-practice-head">训练日 ${day} 打卡 · 已勾选 ${checked}/${total} 个动作</div>
            <div class="st-practice-fields">
              <label>完成情况
                <select id="stCkStatus">
                  <option value="done">全部完成</option>
                  <option value="partial">部分完成</option>
                  <option value="skipped">今天没练</option>
                </select>
              </label>
              <label>体感
                <select id="stCkFeel">
                  <option value="ok">适中</option>
                  <option value="easy">轻松</option>
                  <option value="hard">吃力</option>
                </select>
              </label>
              <label class="st-ck-note">训练感受（可选，写下来系统据此调整计划）<textarea id="stCkNote" maxlength="500" rows="3" placeholder="如：引体比上次多2个，最后两组肩有点酸；昨晚没睡好，今天状态差"></textarea></label>
            </div>
            <div class="st-ck-preview" id="stCkPreview">系统会根据「勾选完成数 + 体感 + 感受里的关键词」自动调整下次计划</div>
            <button type="button" class="st-practice-save" data-ck-save="${day}" data-ck-total="${total}" data-ck-done="${checked}">保存打卡并调整计划</button>`;
          box.scrollIntoView && box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }
      // 保存打卡
      const ckSave = e.target.closest && e.target.closest('[data-ck-save]');
      if (ckSave && typeof WenKeleStreet !== 'undefined') {
        const statusEl = document.getElementById('stCkStatus');
        const feelEl = document.getElementById('stCkFeel');
        const noteEl = document.getElementById('stCkNote');
        const rec = {
          day: Number(ckSave.dataset.ckSave),
          status: statusEl ? statusEl.value : 'done',
          feel: feelEl ? feelEl.value : 'ok',
          note: noteEl ? noteEl.value : '',
          doneActions: Number(ckSave.dataset.ckDone) || 0,
          totalActions: Number(ckSave.dataset.ckTotal) || 0
        };
        WenKeleStreet.logPlanCheckin(rec);
        // 哥：根据留言+勾选动态调整。feedback 来自勾选/体感/感受关键词
        const fb = (typeof WenKeleStreetFeedback !== 'undefined') ? WenKeleStreetFeedback.fromCheckin(rec) : {};
        const res = WenKeleStreet.adapt(fb);
        this._checked = {}; // 清空勾选，准备下次
        this.render();
        const box = document.getElementById('stAdaptResult');
        if (box && res) {
          const hits = (typeof WenKeleStreetFeedback !== 'undefined' && rec.note)
            ? WenKeleStreetFeedback.hitWords(rec.note) : [];
          const noteHit = hits.length ? `（从你写的感受里识别到：${hits.join('、')}）`
            : (rec.note ? '（已参考你写的训练感受）' : '（按勾选与体感）');
          box.innerHTML = `<div class="st-adapt-banner"><i class="fas fa-arrow-right"></i> ${res.explain}${noteHit}</div>`;
        }
        if (typeof showToast === 'function') showToast('打卡成功，计划已按反馈调整');
        return;
      }
      // F7：记录练习→展开表单
      const practiceBtn = e.target.closest && e.target.closest('[data-st-practice]');
      if (practiceBtn && typeof WenKeleStreet !== 'undefined') {
        const key = practiceBtn.dataset.stPractice, step = practiceBtn.dataset.step;
        const box = document.getElementById('stPracticeForm');
        if (box) {
          box.hidden = false;
          box.innerHTML = `
            <div class="st-practice-head">记录本次练习 · 第 ${Number(step)+1} 阶</div>
            <div class="st-practice-fields">
              <label>组数<input type="number" id="stPrSets" min="0" max="20" value="3"></label>
              <label>次数<input type="number" id="stPrReps" min="0" max="100" value="8"></label>
              <label>或保持秒数（静止动作）<input type="number" id="stPrSec" min="0" max="300" value="0"></label>
            </div>
            <button type="button" class="st-practice-save" data-pr-save="${key}" data-step="${step}">保存练习记录</button>`;
        }
        return;
      }
      // F7：保存练习→校验达标→自动解锁
      const prSave = e.target.closest && e.target.closest('[data-pr-save]');
      if (prSave && typeof WenKeleStreet !== 'undefined') {
        const key = prSave.dataset.prSave, step = Number(prSave.dataset.step);
        const val = (id) => { const el = document.getElementById(id); return el ? Number(el.value) || 0 : 0; };
        const rec = { step, sets: val('stPrSets'), reps: val('stPrReps'), holdSec: val('stPrSec') };
        WenKeleStreet.logPractice(key, rec);
        const skill = WenKeleStreetData.SKILLS[key];
        const std = skill && skill.steps && skill.steps[step]
          ? this._stdOf(skill.steps[step].std) : null;
        const check = WenKeleStreet.canUnlock(key, step, std, null);
        if (check.ok && WenKeleStreet.unlock(key, step)) {
          if (showToast) showToast(`达标解锁：${skill.name} 第 ${step+1} 阶！`);
        } else if (showToast) {
          showToast('已记录练习，尚未达标：' + check.reason);
        }
        this.render();
        return;
      }
      // F4：提交反馈→自适应调整
      const fbSubmit = e.target.closest && e.target.closest('#stFbSubmit');
      if (fbSubmit && typeof WenKeleStreet !== 'undefined') {
        const picked = document.querySelector('input[name="stFb"]:checked');
        if (!picked) {
          if (showToast) showToast('请先选择本次训练情况');
          return;
        }
        const v = picked.value;
        const feedback = v === 'noProgress' ? { noProgressWeeks: 2 } : { [v]: true };
        const res = WenKeleStreet.adapt(feedback);
        const box = document.getElementById('stAdaptResult');
        if (box && res) {
          box.innerHTML = `<div class="st-adapt-banner"><i class="fas fa-arrow-right"></i> ${res.explain}</div>`;
        }
        if (showToast) showToast('计划已按反馈调整');
        return;
      }
      // F1：保存基础数据
      const saveBase = e.target.closest && e.target.closest('#stBaselineSave');
      if (saveBase && typeof WenKeleStreet !== 'undefined') {
        const g = (id) => { const el = document.getElementById(id); return el ? el.value : 0; };
        WenKeleStreet.setBaseline({ pullups: g('stInPull'), pushups: g('stInPush'), dips: g('stInDip') });
        this._metrics = WenKeleStreet.getBaseline();
        // A：同步更新摘要（render 只重绘 stBody，不含 baseline 区）
        const summarySpan = document.querySelector('#stBaseline summary span');
        if (summarySpan) {
          const b = this._metrics;
          summarySpan.textContent = `引体 ${b.pullups || 0} · 俯卧撑 ${b.pushups || 0} · 臂屈伸 ${b.dips || 0}`;
        }
        if (showToast) showToast('基础数据已保存，前置判定已更新');
        this.render();
      }
    });
  },

  // 从达标文案解析标准（次数类 3组×8 / 静态类 秒）
  _stdOf(text) {
    if (!text) return { sets: 3, reps: 8 };
    const sec = text.match(/(\d+)\s*秒/);
    if (sec && !/组/.test(text)) return { type: 'hold', sec: Number(sec[1]) };
    const sets = text.match(/(\d+)\s*组/);
    const reps = text.match(/×\s*(\d+)/);
    return { sets: sets ? Number(sets[1]) : 3, reps: reps ? Number(reps[1]) : 8 };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetUI;
