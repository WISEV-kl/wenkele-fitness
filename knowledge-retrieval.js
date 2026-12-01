/**
 * [INPUT]: FITNESS_DATA.exerciseLibrary + WenKeleStreetData.ALL + WenKeleStreetEvidence
 * [OUTPUT]: 全局 WenKeleKnowledge —— 按用户参数过滤并召回知识片段(带来源编号)
 * [POS]: M2 知识库检索层；先元数据过滤再关键词召回，不改动任何源数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-01 三层能力之检索层：区别于"套壳Demo"的关键——元数据过滤 + 可追溯来源。
 * 无真实向量依赖(不引入embedding库)，用加权关键词召回，结果可解释可复现。
 */

const WenKeleKnowledge = {
  VERSION: '2026-12-01',

  // 伤病 → 高负荷动作关键词（保守启发式，非医疗建议；命中即剔除，宁可少给不可冒险）
  INJURY_RISK: {
    '膝': /深蹲|跳跃|跳箱|蹲跳|手枪|虾式|龙蹲|弓步|登阶|开合跳|波比|跑/,
    '腰': /硬拉|早安|后水平|龙旗|举腿|体屈|俄罗斯转体|俯身/,
    '肩': /倒立|俄挺|前水平|双力臂|臂屈伸|派克|十字|人体旗帜|宽距引体/,
    '腕': /俄挺|倒立|俯卧撑|平板|撑|十字|L-sit/
  },

  // 元数据同义词：把用户说法映射到库内字段
  SYNONYMS: {
    '胸': ['胸肌','胸大肌','胸部','俯卧撑','臂屈伸'],
    '背': ['背阔','背部','引体','划船','下拉'],
    '肩': ['三角肌','肩部','倒立','推举','派克'],
    '腿': ['股四','腿部','深蹲','蹲','腿举'],
    '臀': ['臀大肌','臀部','臀桥','髋伸'],
    '腹': ['腹肌','核心','腹部','平板','卷腹','举腿'],
    '徒手': ['徒手','无器械','自重','墙壁','地面'],
    '哑铃': ['哑铃','器械'],
    '健身房': ['健身房','杠铃','单杠','吊环','器械'],
    '无器械': ['徒手','无器械','自重'],
    '减脂': ['减脂','fatloss','燃脂','体脂','热量'],
    '增肌': ['增肌','muscle','肌肉','肥大','组数'],
    '塑形': ['塑形','tone','线条','形体']
  },

  // 构建统一索引（惰性，跨源只建一次）
  _index: null,
  buildIndex() {
    if (this._index) return this._index;
    const items = [];
    // 1) 通用动作库（data.js）
    if (typeof FITNESS_DATA !== 'undefined' && FITNESS_DATA.exerciseLibrary) {
      Object.keys(FITNESS_DATA.exerciseLibrary).forEach(group => {
        const g = FITNESS_DATA.exerciseLibrary[group];
        ['home', 'gym'].forEach(scene => {
          (g[scene] || []).forEach(ex => {
            items.push({
              id: 'ACT:' + ex.name,
              kind: 'action',
              name: ex.name,
              group,
              scene,
              target: ex.target || '',
              equipment: ex.equipment || '',
              sets: ex.sets || '',
              reps: ex.reps || '',
              rest: ex.rest || '',
              cue: ex.cue || '',
              text: [ex.name, ex.target, ex.cue, ex.equipment, group, g.name].join(' ')
            });
          });
        });
      });
    }
    // 2) 街健动作库（street-data.js）
    if (typeof WenKeleStreetData !== 'undefined' && WenKeleStreetData.ALL) {
      const CAT = { push:'推', pull:'拉', core:'核心', balance:'平衡', legs:'腿', fullbody:'全身' };
      WenKeleStreetData.ALL.forEach(a => {
        items.push({
          id: 'STREET:' + a.n.split(' ')[0],
          kind: 'street',
          name: a.n,
          cat: a.cat,
          lv: a.lv,
          group: CAT[a.cat] || a.cat,
          equipment: '徒手',
          text: [a.n, CAT[a.cat] || '', a.kind || ''].join(' ')
        });
      });
    }
    // 3) 循证条目（street-evidence.js）
    if (typeof WenKeleStreetEvidence !== 'undefined' && WenKeleStreetEvidence.INCLUDED) {
      WenKeleStreetEvidence.INCLUDED.forEach(e => {
        items.push({
          id: 'EVIDENCE:' + e.id,
          kind: 'evidence',
          name: e.src,
          level: e.level,
          topic: e.topic,
          finding: e.finding,
          use: e.use,
          text: [e.topic, e.src, e.finding, e.use, e.level].join(' ')
        });
      });
    }
    this._index = items;
    return items;
  },

  // 元数据过滤：按器械/目标/年限/禁忌剔除不适用条目（先过滤后召回）
  filter(items, params) {
    const p = params || {};
    const eq = String(p.equipment || '');
    const goal = String(p.goal || p.bodyGoal || '');
    const years = Number(p.years || p.experienceYears || 0);
    const injuries = Array.isArray(p.injuries) ? p.injuries : [];
    return items.filter(it => {
      // 禁忌：按伤病→高风险动作模式剔除（循证条目保留）
      if (it.kind !== 'evidence' && injuries.length) {
        const hit = injuries.some(inj => {
          const key = String(inj || '');
          const re = this.INJURY_RISK[key] || (key ? new RegExp(key) : null);
          return re && re.test(it.text || '');
        });
        if (hit) return false;
      }
      // 器械：用户徒手时不返回明确需要哑铃/杠铃的动作
      if ((eq === '徒手' || eq === '无器械') && /哑铃|杠铃|器械/.test(it.equipment || '')) return false;
      // 年限： beginner 不召回 S 级街技
      if (years < 1 && it.kind === 'street' && ['S','A'].includes(it.lv)) return false;
      // 目标：循证条目按 use/topic 弱过滤（不硬删，交给召回打分）
      if (it.kind === 'evidence' && goal && /减脂|fatloss/.test(goal) && /增肌|肥大/.test(it.use || '')) return false;
      return true;
    });
  },

  // 展开查询词（含同义词），用于加权召回
  expandQuery(q) {
    const words = String(q || '').toLowerCase().replace(/[，,。.、\s]+/g, ' ').split(' ').filter(Boolean);
    const out = new Set(words);
    Object.keys(this.SYNONYMS).forEach(k => {
      if (words.some(w => w === k || w.includes(k) || k.includes(w))) {
        this.SYNONYMS[k].forEach(s => out.add(s));
      }
    });
    return Array.from(out);
  },

  // 关键词召回 top-k（加权：动作名命中权重高，正文命中权重低）
  recall(items, query, topK) {
    const words = this.expandQuery(query);
    const scored = items.map(it => {
      const text = String(it.text || '').toLowerCase();
      let score = 0;
      words.forEach(w => {
        const lw = w.toLowerCase();
        if (!lw) return;
        if (String(it.name || '').toLowerCase().includes(lw)) score += 3;
        if (text.includes(lw)) score += 1;
      });
      // 循证条目 L1 证据等级加权（同分优先高质量证据）
      if (it.level === 'L1') score += 0.5;
      return { item: it, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
    return scored.slice(0, topK || 5).map(x => ({
      id: x.item.id, kind: x.item.kind, name: x.item.name,
      group: x.item.group || x.item.topic || '',
      level: x.item.level || '', finding: x.item.finding || x.item.cue || '',
      use: x.item.use || '', score: Number(x.score.toFixed(1))
    }));
  },

  // 对外主入口：检索（过滤→召回→带来源编号）
  retrieve(params, query, topK) {
    const index = this.buildIndex();
    const filtered = this.filter(index, params);
    const hits = this.recall(filtered, query, topK);
    return {
      params: params || {},
      query: String(query || ''),
      totalIndexed: index.length,
      totalFiltered: filtered.length,
      hits,
      // 每条命中都有 id 作为来源编号，供结果区"依据"标签引用
      sources: hits.map(h => h.id)
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleKnowledge;
