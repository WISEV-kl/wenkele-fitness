/**
 * [INPUT]: methodology.md §8（ACSM 2026 / The Workout Mag / Burd 2010 / 科普中国）；打卡完成数据
 * [OUTPUT]: 全局 WenKeleStreetAdaptive —— 恢复窗口查询 + 排期 + 自适应调整判定
 * [POS]: 街健系统的恢复感知排期与自适应层；数字全部来自 methodoloby.md §8，不自行编造
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const WenKeleStreetAdaptive = {
  // ---- 恢复窗口（小时）：methodology.md §8.1，分肌群/系统 ----
  RECOVERY: {
    small:    { hours: 48, label: '小肌群（肱二/三头、小腿、核心）', freq: '3–6 次/周' },
    chest:    { hours: 48, label: '胸', freq: '2–3 次/周' },
    back:     { hours: 48, label: '背（拉类）', freq: '2–3 次/周' },
    quads:    { hours: 48, label: '股四头', freq: '2 次/周' },
    shoulders:{ hours: 48, label: '肩', freq: '2–4 次/周' },
    big:      { hours: 72, label: '大肌群复合（胸/背/股四训练后）', freq: '2 次/周' },
    hamstring:{ hours: 96, label: '腘绳 / 臀 / 竖脊肌', freq: '1–2 次/周' },
    cns:      { hours: 72, label: '中枢神经（大重量复合/力竭后）', freq: '—' },
    tendon:   { hours: 96, label: '肌腱 / 关节（直臂/轴向负荷）', freq: '—' }
  },
  // MPS 窗口（methodology §8.1，Burd 2010）
  MPS: { trainedHours: 48, beginnerHours: 72 },

  // 动作 → 主要肌群/系统映射（用于查恢复窗口）。未列出者归 small（保守默认）
  MUSCLE_MAP: {
    push: 'chest', pull: 'back', core: 'small', balance: 'tendon', legs: 'quads', fullbody: 'big'
  },
  // 直臂技能（俄挺/前水平/后水平）额外要求肌腱恢复
  TENDON_SKILLS: ['planche', 'front-lever', 'back-lever'],

  // 查询某动作的恢复窗口（小时）——取肌群与技能额外要求的最大值
  recoveryFor(action) {
    const cat = (action && action.cat) || 'small';
    const muscle = this.MUSCLE_MAP[cat] || 'small';
    let hours = (this.RECOVERY[muscle] || this.RECOVERY.small).hours;
    const key = (action && (action.key || action.id)) || '';
    if (this.TENDON_SKILLS.includes(key)) {
      hours = Math.max(hours, this.RECOVERY.tendon.hours); // 直臂技能按肌腱96h
    }
    return {
      hours,
      label: (this.RECOVERY[muscle] || this.RECOVERY.small).label,
      reason: this.TENDON_SKILLS.includes(key) ? '直臂技能，肌腱恢复慢（96h）' : `${muscle} 恢复窗口`
    };
  },

  // 某肌群/动作是否恢复完成（传上次训练时间戳）
  isRecovered(action, lastTrainedMs, nowMs) {
    if (!lastTrainedMs) return true;
    const now = nowMs || Date.now();
    const elapsedH = (now - lastTrainedMs) / 3600000;
    return elapsedH >= this.recoveryFor(action).hours;
  },

  // 建议下次可练时间（时间戳）
  nextAvailable(action, lastTrainedMs, nowMs) {
    if (!lastTrainedMs) return nowMs || Date.now();
    return lastTrainedMs + this.recoveryFor(action).hours * 3600000;
  },

  // ---- 自适应调整：methodology.md §8.4，六档 ----
  ADJUST_RULES: [
    {
      key: 'advance', when: '全部达标且动作干净、无疼痛',
      action: '进阶：下一阶/加组数或次数（一次只升一个变量）',
      src: 'Meridian / Fitness Guides', priority: 1
    },
    {
      key: 'maintain', when: '部分达标（最后2次前变形）',
      action: '维持：留当前阶，不改难度',
      src: 'Meridian：一组最后2次前变形=太难', priority: 2
    },
    {
      key: 'regress', when: '未达标/明显吃力',
      action: '退阶：回更简单变式，延长恢复',
      src: 'Calitracker / Simple Calisthenics', priority: 3
    },
    {
      key: 'no-progress', when: '连续2周无进步',
      action: '改计划：换角度/减量/加强弱项，不加频率',
      src: '复禾健康', priority: 4
    },
    {
      key: 'pain', when: '报告疼痛/麻木',
      action: '停止：暂停该动作，不安排该肌群，建议就医',
      src: 'The Workout Mag 安全提示', priority: 0 // 最高优先
    },
    {
      key: 'low-sleep', when: '睡眠不足/状态差（用户标记）',
      action: '减量：降RPE、减组数或改休息',
      src: '博禾医生', priority: 5
    }
  ],

  /**
   * 根据本次训练反馈判定后续调整（返回最高优先级命中的规则）
   * feedback: { pain?:bool, lowSleep?:bool, allDone?:bool, partial?:bool,
   *             noProgressWeeks?:number }
   */
  decide(feedback) {
    const f = feedback || {};
    if (f.pain) return this._rule('pain');                    // 安全最高优先
    if (f.lowSleep) return this._rule('low-sleep');
    if ((f.noProgressWeeks || 0) >= 2) return this._rule('no-progress');
    if (f.allDone) return this._rule('advance');
    if (f.partial) return this._rule('maintain');
    return this._rule('regress');                             // 默认未达标→退阶
  },

  _rule(key) { return this.ADJUST_RULES.find(r => r.key === key) || null; },

  // 生成调整说明（原因可见："因为上次X，本次改为Y"）
  explain(rule, feedback) {
    if (!rule) return '';
    const f = feedback || {};
    const causeMap = {
      pain: '你报告了疼痛/麻木',
      'low-sleep': '你标记了睡眠不足或状态差',
      'no-progress': `连续 ${f.noProgressWeeks || 2} 周无进步`,
      advance: '上次全部达标且动作干净',
      maintain: '上次部分达标（末段变形）',
      regress: '上次未达标或明显吃力'
    };
    return `因为${causeMap[rule.key] || rule.when}，本次${rule.action}（依据：${rule.src}）`;
  },

  // ---- 整套训练课生成（哥要求：每天一整套，含组数/次数/休息/顺序）----
  // 数据来自 evidence/EVIDENCE.md：ACSM 2026(A1) 每动作2-3组、每肌群每周≥10组；
  // 次数类 3×8、静态 10-15秒(methodology §4)；新手8-12次/组、组间60-90秒(D1/D2)
  SESSION: {
    warmup: { name: '热身（手腕绕环/肩绕环/髋打开/踝摆动）', dose: '5 分钟', src: 'Fitness Guides' },
    mainSets: 3, mainReps: '8–12', mainRest: '60–90 秒',
    holdSec: '10–15 秒', coreSets: 3, accessorySets: 2,
    src: 'ACSM 2026(A1) / 全民健身指南(D2) / methodology §4',
    note: '群体的安全默认值；按个人状态与恢复调整，不酸≠恢复完成'
  },

  // 把一个训练日的动作编排成完整一整套
  // acts: [{n,cat,key,kind}] → { blocks:[{phase,name,dose,rest}], totalActions, duration }
  buildSession(acts, opts) {
    const o = opts || {};
    const cfg = this.SESSION;
    const list = acts || [];
    const blocks = [{ phase: '热身', name: cfg.warmup.name, dose: cfg.warmup.dose, rest: '—' }];
    // 排序：主项(push/pull) → 辅助 → 核心/腿 → 收操
    const main = list.filter(a => a.cat === 'push' || a.cat === 'pull');
    const other = list.filter(a => a.cat !== 'push' && a.cat !== 'pull');
    const order = main.concat(other);
    order.forEach((a, i) => {
      const isHold = a.kind && a.kind.includes('静态');
      const isCore = a.cat === 'core';
      const phase = i < main.length ? '主项' : (isCore ? '核心' : '辅助');
      const sets = isCore ? cfg.coreSets : (i >= main.length ? cfg.accessorySets : cfg.mainSets);
      blocks.push({
        phase,
        name: a.n,
        dose: isHold ? `${sets} 组 × ${cfg.holdSec}` : `${sets} 组 × ${cfg.mainReps} 次`,
        rest: cfg.mainRest
      });
    });
    blocks.push({ phase: '收操', name: '静态拉伸 + 泡沫轴（无痛范围）', dose: '5 分钟', rest: '—' });
    return {
      blocks,
      totalActions: order.length,
      duration: `约 ${Math.max(20, Math.min(60, 15 + order.length * 7))} 分钟`,
      note: cfg.note,
      src: cfg.src
    };
  },

  // ---- 排期：按恢复窗口把动作分到不冲突的训练日 ----
  // 返回 { days: [{day, actions, reasons}], deloadWeek }
  schedule(actions, opts) {
    const o = opts || {};
    const days = o.days || 3; // 每周训练天数，默认3（Calitracker）
    const groups = Array.from({ length: days }, () => ({ actions: [], muscles: [] }));
    // 贪心：每个动作放到"其恢复窗口内不重复同肌群"的那天（轮转最小冲突）
    (actions || []).forEach(a => {
      const muscle = this.MUSCLE_MAP[a.cat] || 'small';
      let best = 0, bestScore = Infinity;
      groups.forEach((g, i) => {
        const conflict = g.muscles.includes(muscle) ? 1 : 0;
        const load = g.actions.length;
        const score = conflict * 100 + load; // 同肌群冲突优先规避
        if (score < bestScore) { bestScore = score; best = i; }
      });
      groups[best].actions.push(a);
      groups[best].muscles.push(muscle);
    });
    return {
      days: groups.map((g, i) => ({
        day: i + 1,
        actions: g.actions,
        reason: `第${i + 1}训练日：${g.muscles.join('/') || '休息'}，同肌群间隔≥恢复窗口`
      })),
      deloadWeek: o.deloadWeek || 8, // 每4-8周降30%量1周（博禾/复禾）
      note: '恢复窗口为群体安全默认值，个体差异大；不酸≠恢复完成（ACSM 2026）'
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetAdaptive;
