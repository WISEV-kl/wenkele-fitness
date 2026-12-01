/**
 * [INPUT]: 打卡记录 { status, feel, note, doneActions, totalActions } / WenKeleStreetData
 * [OUTPUT]: 全局 WenKeleStreetFeedback —— 感受关键词→自适应反馈映射 + 动作名精简
 * [POS]: 反馈解析层；从打卡(勾选+体感+感受)生成 street-adaptive.decide 的输入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-01：训练反馈加自由留言，根据留言+勾选动态调整。
 * 关键词识别仅作启发式提示，安全优先（疼痛命中即最高优先，不被体感覆盖）。
 * 不编造科学结论——关键词只映射已有的 ADJUST_RULES，理由可见。
 */

const WenKeleStreetFeedback = {
  VERSION: '2026-12-01',

  // 从打卡(勾选+体感+感受留言)生成自适应反馈输入
  fromCheckin(rec) {
    const r = rec || {};
    const note = String(r.note || '');
    const has = (re) => re.test(note);
    const f = {};
    // 1) 留言关键词（安全最高优先）
    if (has(/疼|痛|麻|刺痛|拉伤|扭伤|不舒服/)) f.pain = true;
    if (has(/睡不好|没睡|熬夜|失眠|困|睡眠不足/)) f.lowSleep = true;
    if (has(/没进步|卡住|瓶颈|平台|停滞|一直.*上不去/)) f.noProgressWeeks = 2;
    // 2) 体感 + 勾选完成率补充（不覆盖安全类命中）
    const total = Number(r.totalActions) || 0;
    const done = Number(r.doneActions) || 0;
    const rate = total ? done / total : 0;
    if (!f.pain && !f.lowSleep && !f.noProgressWeeks) {
      if (r.feel === 'hard' || has(/累|吃力|费劲|疲劳|撑不住|做不动/)) f.regress = true;
      else if ((r.status === 'done' && rate >= 0.99)
               || (r.feel === 'easy' && (has(/轻松|顺畅|干净|状态好/) || rate >= 0.99))) f.allDone = true;
      else if (r.status === 'partial' || rate >= 0.5) f.partial = true;
    }
    return f;
  },

  // 动作名精简：去掉英文别名（如"墙壁俯卧撑 Wall push-up"→"墙壁俯卧撑"）
  shortActionName(name) {
    const s = String(name || '');
    if (s.startsWith('热身')) return '热身活动';
    if (s.startsWith('静态拉伸')) return '拉伸放松';
    if (typeof WenKeleStreetBodyParts !== 'undefined') {
      const key = WenKeleStreetBodyParts.keyOf(s);
      if (key) return key; // 中文 key（含"团身 L-sit"）
    }
    return s.split(' ')[0] || s;
  },

  // 关键词命中说明：让调整原因可见（"因为你写了XX"）
  hitWords(note) {
    const s = String(note || '');
    const groups = [
      { key: '疼痛', re: /疼|痛|麻|刺痛|拉伤|扭伤|不舒服/g },
      { key: '睡眠', re: /睡不好|没睡|熬夜|失眠|困|睡眠不足/g },
      { key: '平台期', re: /没进步|卡住|瓶颈|平台|停滞|一直.*上不去/g },
      { key: '吃力', re: /累|吃力|费劲|疲劳|撑不住|做不动/g },
      { key: '轻松', re: /轻松|顺畅|干净|状态好/g }
    ];
    return groups.filter(g => { g.re.lastIndex = 0; return g.re.test(s); }).map(g => g.key);
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetFeedback;
