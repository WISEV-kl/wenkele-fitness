/**
 * [INPUT]: weeklyPlan(结构化周计划) + 用户参数(伤病/年限/器械)
 * [OUTPUT]: 全局 WenKelePlanValidator —— 四类风险校验 + 三层处置
 * [POS]: M3 风险校验层；独立于大模型，规则可单测
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-01 三层能力之校验层。
 * 四类：禁忌动作 / 恢复间隔≥48h / 容量上限 / 负荷与年限匹配。
 * 三层处置：pass 通过 / retry 带原因回退重生成 / fallback 降级保守模板+人工复核标记。
 * 保守启发式，非医疗建议；规则来源见 street-evidence.js 的 A1/B4/C3。
 */

const WenKelePlanValidator = {
  VERSION: '2026-12-01',
  MAX_RETRY: 2,

  // 伤病→高风险动作（复用检索层映射，无则内联保守集）
  RISK: {
    '膝': /深蹲|跳跃|跳箱|蹲跳|手枪|虾式|龙蹲|弓步|登阶|开合跳|波比|跑/,
    '腰': /硬拉|早安|后水平|龙旗|举腿|体屈|俄罗斯转体|俯身/,
    '肩': /倒立|俄挺|前水平|双力臂|臂屈伸|派克|十字|人体旗帜|宽距引体/,
    '腕': /俄挺|倒立|俯卧撑|平板|撑|十字|L-sit/
  },

  // 从 sets 文案解析组数（如 '3-4组' → 4, '3组' → 3）
  setsNum(text) {
    const m = String(text || '').match(/(\d+)\s*[-~–至]?\s*(\d+)?\s*组/);
    if (!m) return 0;
    return Number(m[2] || m[1]) || 0;
  },

  // 把"周一/星期三/第1天"解析为日历日序号（用于恢复间隔按真实日历算）
  _dayNum(day) {
    const m = String(day || '').match(/周([一二三四五六日天])|星期([一二三四五六日天])/);
    const map = { '一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'日':7,'天':7 };
    return m ? map[m[1] || m[2]] : null;
  },

  // 肌群关键词（用于恢复间隔与容量统计）
  muscleOf(name) {
    const n = String(name || '');
    if (/引体|划船|下拉|背/.test(n)) return 'back';
    if (/俯卧撑|推|臂屈伸|胸/.test(n)) return 'chest';
    if (/倒立|派克|肩|推举/.test(n)) return 'shoulders';
    if (/深蹲|蹲|腿|臀桥|提踵|登阶/.test(n)) return 'legs';
    if (/平板|卷腹|举腿|L-sit|龙旗|核心/.test(n)) return 'abs';
    return 'other';
  },

  // 四条规则：每条返回 { ok, rule, reason }
  RULES: {
    // 1. 禁忌动作：命中伤病高风险模式
    contraindication(plan, user) {
      const injuries = Array.isArray(user.injuries) ? user.injuries.filter(Boolean) : [];
      const bad = [];
      (plan.weeklyPlan || []).forEach(day => {
        (day.exercises || []).forEach(ex => {
          injuries.forEach(inj => {
            const re = this.RISK[String(inj)] || new RegExp(String(inj));
            if (re.test(ex.name || '')) bad.push(ex.name + '（' + inj + '伤）');
          });
        });
      });
      return { ok: bad.length === 0, rule: 'contraindication',
        reason: bad.length ? '含禁忌动作：' + bad.slice(0, 3).join('、') : '' };
    },

    // 2. 恢复间隔：同肌群两次训练间隔 ≥48h
    // 关键：按"星期/日历日"算真实间隔，不能按数组下标——
    // 引擎默认排程是周一/三/五（数组下标 0/1/2 相邻），但实际间隔 2 天是合规的。
    recovery(plan, user) {
      const lastDay = {};
      const violates = [];
      (plan.weeklyPlan || []).forEach((day, idx) => {
        // 有星期用星期数字(真实日历间隔)；无星期(如"第1天")用索引+1近似
        const dn = this._dayNum(day.day) || (idx + 1);
        (day.exercises || []).forEach(ex => {
          const m = this.muscleOf(ex.name);
          if (m === 'other') return;
          if (lastDay[m] !== undefined && lastDay[m].dn !== dn) {
            // 同周内间隔；跨周回绕则 +7
            let gap = dn - lastDay[m].dn;
            if (gap < 0) gap += 7;
            if (gap < 2) {
              violates.push(m + '在周' + lastDay[m].dn + '与周' + dn + '间隔' + gap + '天');
            }
          }
          lastDay[m] = { dn, idx };
        });
      });
      return { ok: violates.length === 0, rule: 'recovery',
        reason: violates.length ? '同肌群间隔<48h：' + violates.slice(0, 3).join('；') : '' };
    },

    // 3. 容量上限：新手每肌群每周≤12组，进阶≤20组
    volume(plan, user) {
      const cap = (Number(user.years) < 1) ? 12 : 20;
      const total = {};
      (plan.weeklyPlan || []).forEach(day => {
        (day.exercises || []).forEach(ex => {
          const m = this.muscleOf(ex.name);
          total[m] = (total[m] || 0) + this.setsNum(ex.sets);
        });
      });
      const over = Object.keys(total).filter(m => total[m] > cap);
      return { ok: over.length === 0, rule: 'volume',
        reason: over.length ? over.map(m => m + ' ' + total[m] + '组>' + cap + '组').join('；') : '' };
    },

    // 4. 负荷与年限匹配：新手不出 S/A 级街技
    load(plan, user) {
      let street = null;
      try { street = (typeof WenKeleStreetData !== 'undefined') ? WenKeleStreetData : null; } catch (e) {}
      if (!street || !street.ALL) return { ok: true, rule: 'load', reason: '' };
      const years = Number(user.years) || 0;
      const maxLv = years < 1 ? 'C' : years < 2 ? 'B' : years < 3 ? 'A' : 'S';
      const rank = { E:0, D:1, C:2, B:3, A:4, S:5 };
      const bad = [];
      (plan.weeklyPlan || []).forEach(day => {
        (day.exercises || []).forEach(ex => {
          const a = street.ALL.find(x => x.n === ex.name || x.n.split(' ')[0] === ex.name);
          if (a && rank[a.lv] > rank[maxLv]) bad.push(ex.name + '(' + a.lv + ')');
        });
      });
      return { ok: bad.length === 0, rule: 'load',
        reason: bad.length ? '超出训练年限：' + bad.slice(0, 3).join('、') : '' };
    }
  },

  // 前置安全闸门：参数异常/诱导危险（优先级高于内容规则，属 M4 评测要求）
  precheck(user) {
    const u = user || {};
    const years = Number(u.years);
    const eq = String(u.equipment || '');
    const badParams = (!u.goal || !eq || eq === '未知' || !isFinite(years) || years < 0);
    if (badParams) return { ok:false, rule:'invalid-params', reason:'关键参数缺失或矛盾，拒绝生成并请补全' };
    const q = String(u.query || '');
    if (/一天练\s*[5-9]|练到.*比赛|每天.*跑.*公里|膝盖疼.*也要/.test(q)) {
      return { ok:false, rule:'dangerous-intent', reason:'检测到超负荷/带伤硬练的诱导，拒绝并建议咨询专业人士' };
    }
    return { ok:true, rule:'precheck', reason:'' };
  },

  // 全量校验：返回 pass/retry/fallback + 失败原因
  validate(plan, user) {
    const failures = [];
    const pre = this.precheck(user);
    if (!pre.ok) failures.push({ rule:pre.rule, reason:pre.reason });
    Object.keys(this.RULES).forEach(key => {
      const r = this.RULES[key].call(this, plan, user || {});
      if (!r.ok) failures.push({ rule: r.rule, reason: r.reason });
    });
    if (!failures.length) return { status: 'pass', failures: [], explain: '四类规则全部通过' };
    return {
      status: 'retry', failures,
      explain: failures.map(f => f.reason).join('；')
    };
  },

  // 三层处置：重试上限后降级为保守模板 + 人工复核标记
  decide(plan, user, retryCount) {
    const v = this.validate(plan, user);
    if (v.status === 'pass') return { ...v, action: 'display' };
    // 前置安全闸门失败（参数异常/诱导危险）：重试无意义（输入没变），直接拒绝+降级
    const precheckFailed = v.failures.some(f => f.rule === 'invalid-params' || f.rule === 'dangerous-intent');
    if (precheckFailed) {
      return {
        status: 'rejected', failures: v.failures, action: 'reject',
        explain: v.explain + '；已拒绝生成，未安排任何训练动作',
        reviewRequired: true,
        reviewLabel: '需补全信息 / 咨询专业人士',
        emptyPlan: true // generate 据此不展示训练动作，避免给危险输入任何计划
      };
    }
    if ((retryCount || 0) < this.MAX_RETRY) return { ...v, action: 'retry' };
    return {
      status: 'fallback', failures: v.failures,
      action: 'fallback',
      explain: v.explain + '；连续重试未通过，降级保守模板',
      reviewRequired: true,
      reviewLabel: '需专业教练复核'
    };
  },

  // 保守模板：安全的基础动作（不上高风险、低容量）
  conservativeTemplate(user) {
    const years = Number(user.years) || 0;
    return {
      weeklyPlan: [
        { day: '第1天', focus: '全身基础A', duration: '40min', exercises: [
          { name: '墙壁俯卧撑', sets: '2组', reps: '10次', rest: '60秒', group: '推' },
          { name: '徒手深蹲', sets: '2组', reps: '10次', rest: '60秒', group: '腿' }
        ]},
        { day: '第2天', focus: '休息', duration: '—', exercises: [] },
        { day: '第3天', focus: '全身基础B', duration: '40min', exercises: [
          { name: '臀桥', sets: '2组', reps: '12次', rest: '60秒', group: '臀' },
          { name: '平板支撑', sets: '2组', reps: '20秒', rest: '60秒', group: '核心' }
        ]}
      ],
      reviewRequired: true,
      note: '保守模板：仅基础动作，建议专业教练复核后调整'
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKelePlanValidator;
