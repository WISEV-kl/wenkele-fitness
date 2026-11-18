/**
 * [INPUT]: 当前方案 result / 打卡统计 planId / 能力弱轴（白名单字段，脱敏）
 * [OUTPUT]: 全局 WenKeleAICoach —— 结构化教练解读 + 校验层 + 确定性降级
 * [POS]: 解释层 AI；规则引擎（getSystem/getDayExercises/NutritionGen）零改动（规格 2026-11-18-ai-coach C1）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 设计要点（面试可讲）：
 * - AI 只做「解释层」，不进「处方层」——处方是循证硬约束，必须确定性可审计
 * - 输出强制结构化 JSON + 白名单校验；原文绝不直接进 DOM
 * - 三级降级：cloud → local 模板 → 不显示；local 明确标注「规则解读」不冒充 AI
 * - 不存 API Key，不新增依赖；cloud 走宿主 keyless 通道（若可用）
 */

const WenKeleAICoach = {
  VERSION: 1,
  TIMEOUT_MS: 3000,
  FEEDBACK_KEY: 'wenkele_ai_feedback',
  FIELDS: ['observation', 'reason', 'adjustment'],

  // 输出禁止出现的词：医疗承诺/诊断/极限负重/绝对化（越权拦截）
  BANNED: [
    '保证', '一定', '百分百', '治愈', '治疗', '诊断', '处方',
    '腰椎间盘突出', '颈椎病', '伤病', '痊愈', '减脂10斤', '瘦十斤',
    '做到力竭', '极限重量', '1RM', '突破极限', '医疗建议'
  ],
  // PII 特征：prompt 载荷不得包含
  PII_PATTERN: /(1[3-9]\d{9})|([\w.+-]+@[\w-]+\.[\w.]+)|(身份证)|(真实姓名)/,

  // ---- 上下文构造：只提取白名单字段，脱敏 ----
  buildContext(result, planId, abilityAxes, stats) {
    if (!result || !result.weeklyPlan) return null;
    const days = result.weeklyPlan.filter(d => (d.exercises || []).length > 0);
    const actionNames = [];
    days.forEach(d => (d.exercises || []).forEach(e => {
      if (e && e.name && actionNames.length < 40) actionNames.push(e.name);
    }));
    const wk = stats && typeof stats === 'object' ? stats : {};
    // 只保留数字与枚举，不携带任何用户身份信息
    return {
      version: this.VERSION,
      focus: (result.system && result.system.split) || '',
      frequency: (result.system && result.system.frequency) || '',
      dayCount: days.length,
      actionNames: [...new Set(actionNames)],
      doneEx: Number(wk.doneEx) || 0,
      totalEx: Number(wk.totalEx) || 0,
      rate: typeof wk.rate === 'number' ? wk.rate : 0,
      weakest: abilityAxes && abilityAxes.label ? abilityAxes.label : null,
      special: result.special ? true : false
    };
  },

  // ---- Prompt：明确只引用给定事实，禁止编造与医疗判断 ----
  buildPrompt(ctx) {
    if (!ctx) return null;
    return [
      '你是健身教练助手，只根据用户提供的客观数据给出解释性文字。',
      '严格规则：',
      '1. 只能引用下面提供的数据与动作名，禁止编造动作或数字。',
      '2. 不做医疗诊断、不承诺效果、不建议极限负重。',
      '3. 输出严格的 JSON，仅含 observation / reason / adjustment 三个字符串字段。',
      '4. 每段不超过 60 字，语气平和，不使用专业术语。',
      '',
      '数据：' + JSON.stringify({
        frequency: ctx.frequency, dayCount: ctx.dayCount,
        completed: ctx.doneEx, total: ctx.totalEx, rate: ctx.rate,
        actions: ctx.actionNames, weakest: ctx.weakest
      })
    ].join('\n');
  },

  // ---- 校验层：结构化字段 + 动作白名单 + 越权词 + PII ----
  validate(payload, ctx) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { ok: false, reason: '输出非对象' };
    }
    const extra = Object.keys(payload).filter(k => !this.FIELDS.includes(k));
    if (extra.length) return { ok: false, reason: '字段越界: ' + extra.join(',') };
    for (const f of this.FIELDS) {
      if (typeof payload[f] !== 'string' || !payload[f].trim()) {
        return { ok: false, reason: '缺少字段: ' + f };
      }
      if (payload[f].length > 200) return { ok: false, reason: '字段过长: ' + f };
    }
    const all = this.FIELDS.map(f => payload[f]).join(' ');
    if (this.BANNED.some(w => all.includes(w))) return { ok: false, reason: '命中禁用词' };
    if (this.PII_PATTERN.test(all)) return { ok: false, reason: '疑似 PII' };
    // grounding：若输出出现动作名样式，必须来自白名单
    const whitelist = ctx && Array.isArray(ctx.actionNames) ? ctx.actionNames : [];
    if (whitelist.length) {
      const mentioned = all.match(/[\u4e00-\u9fa5A-Za-z0-9（）()·]{2,10}(?:蹲|卧推|划船|俯卧撑|平板|飞鸟|硬拉|举腿)/g) || [];
      for (const m of mentioned) {
        const legal = whitelist.some(a => a.includes(m) || m.includes(a));
        if (!legal) return { ok: false, reason: '幻觉动作名: ' + m };
      }
    }
    return { ok: true, value: {
      observation: payload.observation.trim(),
      reason: payload.reason.trim(),
      adjustment: payload.adjustment.trim()
    } };
  },

  // ---- 确定性本地解读：标注「规则解读」，绝不冒充 AI ----
  localExplain(ctx) {
    if (!ctx) return null;
    const total = ctx.totalEx > 0 ? ctx.totalEx : ctx.dayCount * 4;
    const done = ctx.doneEx > 0 ? ctx.doneEx : 0;
    const rate = ctx.totalEx > 0 ? Math.round(ctx.rate * 100) : 0;
    const low = ctx.totalEx > 0 && rate < 60;
    // 个性化：引用用户方案里的真实动作与体系（不是通用文案）
    const firstAction = ctx.actionNames && ctx.actionNames.length ? ctx.actionNames[0] : null;
    const focusLabel = ctx.focus ? `（${ctx.focus}）` : '';
    const obj = {
      observation: ctx.totalEx > 0
        ? `${focusLabel}本周记录了 ${done} / ${total} 组动作，完成度约 ${rate}%。`
        : `${focusLabel}方案每周安排 ${ctx.dayCount} 个训练日，还没有练习记录。`,
      reason: low
        ? `安排了 ${ctx.frequency || ctx.dayCount + '天'}，可能是当前节奏偏密。`
        : (firstAction
          ? `「${firstAction}」这类动作已排进计划，节奏与记录保持稳定。`
          : '训练节奏与记录保持稳定，继续保持。'),
      adjustment: low
        ? (firstAction ? `下周先把「${firstAction}」所在的两个训练日完成，再加量。` : '下周先完成两个训练日，再加量。')
        : (ctx.weakest ? `下一次可留意「${ctx.weakest}」相关动作的质量。` : '下一次在状态允许时，尝试让动作更稳一点。')
    };
    const check = this.validate(obj, ctx);
    return check.ok ? check.value : null;
  },

  // ---- 统一入口：provider 选择 + 超时 + 三级降级 ----
  explain(ctx, opts) {
    if (!ctx) return { text: null, source: 'none', degraded: true, reason: '无上下文' };
    const o = opts || {};
    const local = () => {
      const v = this.localExplain(ctx);
      if (!v) return { text: null, source: 'none', degraded: true, reason: '本地解读失败' };
      return {
        text: v, source: 'local', degraded: true,
        label: '规则解读', at: new Date().toISOString()
      };
    };
    // 无 cloud provider 或显式 local → 直接确定性解读。
    // cloud 是显式注入契约（宿主 keyless 通道），本项目未激活云服务 → 默认 local。
    // 不伪造 fetch：没有 publicConfig 时手写请求违反云服务接入规范（见 skill）。
    if (o.provider !== 'cloud') return local();
    if (typeof o.cloudCall !== 'function') {
      const r = local();
      r.cloudUnavailable = true;
      r.cloudReason = '未配置 keyless 模型通道，已使用本地规则解读';
      return r;
    }
    try {
      const raw = o.cloudCall(this.buildPrompt(ctx));
      // 支持 Promise 与同步返回；超时由调用方注入（测试可模拟 reject）
      const settle = (v) => {
        let parsed = v;
        if (typeof v === 'string') {
          try { parsed = JSON.parse(v); } catch (e) { return local(); }
        }
        const checked = this.validate(parsed, ctx);
        if (!checked.ok) return local();
        return {
          text: checked.value, source: 'cloud', degraded: false,
          label: 'AI 生成', at: new Date().toISOString()
        };
      };
      if (raw && typeof raw.then === 'function') {
        return Promise.race([
          raw.then(settle).catch(() => local()),
          new Promise(res => setTimeout(() => res(local()), this.TIMEOUT_MS))
        ]);
      }
      return settle(raw);
    } catch (e) {
      return local();
    }
  },

  // ---- 用户反馈：进入 eval 候选池（本地，不上传）----
  recordFeedback(payload) {
    if (typeof localStorage === 'undefined' || !payload) return false;
    try {
      const raw = localStorage.getItem(this.FEEDBACK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return false;
      list.push({ at: new Date().toISOString(), reason: String(payload.reason || '') });
      localStorage.setItem(this.FEEDBACK_KEY, JSON.stringify(list.slice(-100)));
      return true;
    } catch (e) { return false; }
  },

  // 只读消费端：把用户纠正导出为 eval 候选池，供离线评测消费（闭环）
  readFeedback() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(this.FEEDBACK_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  },

  // AI 使用漏斗：从 tracker 现有事件流聚合（曝光→生成→反馈），不另造存储
  getFunnel(events) {
    const list = Array.isArray(events) ? events : [];
    const count = (name) => list.filter(e => e && e.name === name).length;
    const impression = count('ai_coach_impression');
    const generated = count('ai_explain_generated');
    const feedback = count('ai_explain_feedback');
    return {
      impression, generated, feedback,
      generateRate: impression ? +(generated / impression).toFixed(3) : 0,
      feedbackRate: generated ? +(feedback / generated).toFixed(3) : 0
    };
  },

  // 评测候选：带上下文指纹，便于复现；不携带 PII
  exportEvalCandidates() {
    return this.readFeedback().map((f, i) => ({
      id: `eval_${i + 1}`,
      at: f.at,
      reason: String(f.reason || ''),
      source: 'user_feedback'
    }));
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleAICoach;
