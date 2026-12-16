/**
 * [INPUT]: 细分器械 keys + 3题问卷 + gym-catalog-v2 动作索引
 * [OUTPUT]: 全局 WenKeleGymMatchV2 —— 今日训练计划
 * [POS]: 匹配业务层 v2；纯函数，适配细分器械
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
const WenKeleGymMatchV2 = {
  VERSION: '2.0-2026-12-16',

  INJURY_RISK: {
    '腰': /硬拉|早安|龙旗|举腿|体屈|俄罗斯转体|俯身|深蹲|罗马尼亚/,
    '膝': /深蹲|跳跃|跳箱|蹲跳|手枪|弓步|登阶|开合跳|波比|腿举|楼梯/,
    '肩': /倒立|俄挺|臂屈伸|派克|推举|宽距|侧平举/,
    '腕': /倒立|俯卧撑|平板|撑/
  },
  DURATION_COUNT: { '20': 3, '40': 5, '60': 7 },

  isNoviceSafe(action) {
    var p = String(action.progress || '');
    var name = String(action.name || '');
    if (/rpe\s*[1-3]/i.test(p)) return false;
    if (/进阶|高级|单腿|悬垂|龙旗|俄挺/.test(name + p)) return false;
    return true;
  },

  injuryHit(action, injury) {
    if (!injury || injury === '无') return false;
    var re = this.INJURY_RISK[injury];
    if (!re) return false;
    return re.test(action.name + ' ' + (action.cue || '') + ' ' + (action.target || ''));
  },

  // 旧版器械 key → 新版细分 key（兼容已存门店，避免老店器械失效）
  LEGACY_KEY_MAP: {
    // 仅列出"旧版专有"的 key；dumbbell/cable/bodyweight 新旧同名，不在此列，避免误展开
    'barbell': ['bench', 'squatRack', 'shoulderPress'],
    'pullupbar': ['pullupBar'],
    'machine': ['legPress', 'legCurl', 'shoulderPress', 'elliptical', 'stair']
  },

  // 旧 key 展开表（含与新版同名但含义更广的旧分类）
  LEGACY_EXPAND: {
    'barbell': ['bench', 'squatRack', 'shoulderPress'],
    'pullupbar': ['pullupBar'],
    'machine': ['legPress', 'legCurl', 'shoulderPress', 'elliptical', 'stair'],
    // 旧"绳索"含高位下拉/坐姿划船——但新版这些是独立器械，若老板新勾 cable 不该展开。
    // 用 shop 是否含旧 key 判断：见 buildPlan 里的 detectLegacy。
  },

  // 判断一组 key 是否来自旧版门店（含旧专有 key）
  looksLegacy(keys) {
    return (keys || []).some(function (k) {
      return ['barbell', 'pullupbar', 'machine'].indexOf(k) >= 0;
    });
  },

  // 归一：新版直接用；旧版门店的 cable 额外展开到高位下拉/坐姿划船
  normalizeKeys(keys, isLegacyShop) {
    var out = new Set();
    (keys || []).forEach(function (k) {
      if (WenKeleGymMatchV2.LEGACY_EXPAND[k]) {
        WenKeleGymMatchV2.LEGACY_EXPAND[k].forEach(function (n) { out.add(n); });
      } else {
        out.add(k);
      }
    });
    // 旧门店的"绳索"覆盖旧分类高位下拉/坐姿划船
    if (isLegacyShop && out.has('cable')) {
      out.add('latPulldown'); out.add('seatedRow');
    }
    return Array.from(out);
  },

  buildPlan(equipmentKeys, survey) {
    survey = survey || {};
    var injury = survey.injury || '无';
    var novice = survey.experience === '零基础';
    var minutes = String(survey.minutes || '40');
    var catalog = (typeof WenKeleGymCatalogV2 !== 'undefined') ? WenKeleGymCatalogV2 : null;
    if (!catalog) return { hasPlan: false, fallback: true, notice: '器械库未加载', actions: [] };

    // 1) 归一旧 key，再按细分器械筛动作
    var isLegacyShop = this.looksLegacy(equipmentKeys || []);
    var byEquip = catalog.filterActions(this.normalizeKeys(equipmentKeys || [], isLegacyShop));

    // 2) 伤病拦截
    var safe = byEquip.filter(function (a) { return !WenKeleGymMatchV2.injuryHit(a, injury); });

    // 3) 新手筛基础动作（不够则放宽）
    var pool = novice ? safe.filter(function (a) { return WenKeleGymMatchV2.isNoviceSafe(a); }) : safe;
    if (pool.length < 3 && safe.length >= 3) pool = safe;

    // 4) 徒手兜底：绝不空白页。优先哑铃(可用水瓶)，再任意安全动作
    var fallback = false;
    var notice = '';
    if (pool.length === 0) {
      fallback = true;
      pool = catalog.filterActions(['dumbbell', 'bodyweight'])
        .filter(function (a) { return !WenKeleGymMatchV2.injuryHit(a, injury); });
      notice = '本店器械暂无匹配动作，已为你切换徒手/水瓶可做的动作';
    } else if (injury !== '无') {
      notice = '已避开对' + injury + '部有风险的动作';
    }

    // 5) 按时长截取
    var count = this.DURATION_COUNT[minutes] || 5;
    var picked = pool.slice(0, count);

    return {
      hasPlan: picked.length > 0,
      fallback: fallback,
      notice: notice,
      survey: { injury: injury, experience: survey.experience || '', minutes: minutes },
      actions: picked.map(function (a) {
        var item = catalog.getItem(a.equipmentKey);
        return {
          name: a.name,
          equipmentKey: a.equipmentKey,
          equipmentName: item ? item.name : '',
          equipmentImg: item ? item.imgUrl : '',
          rawEquipment: a.rawEquipment,
          target: a.target,
          sets: a.sets,
          reps: a.reps,
          rest: a.rest,
          cue: a.cue,
          teach: a.teach,
          progress: a.progress,
          demoUrl: 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(a.name + ' 动作教学')
        };
      })
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleGymMatchV2;
