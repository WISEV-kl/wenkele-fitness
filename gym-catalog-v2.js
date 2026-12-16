/**
 * [INPUT]: data.js 的 22 个 gym 动作
 * [OUTPUT]: 全局 WenKeleGymCatalogV2 —— 16 类细分器械 + 图片 + 动作精确映射
 * [POS]: 数据层 v2；替代粗分类的 gym-catalog.js（旧版保留兼容）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-16 要求：器械分类要细（固定器械拆开、绳索按动作分），每个器械配图片卡片。
 * 图片统一风格：白底写实产品渲染，见 gym-images/。
 */

const WenKeleGymCatalogV2 = {
  VERSION: '2.0-2026-12-16',
  SHARECODE: 'LYXM5YZHNX',

  // 静态资源裸请求会被平台挡，图片 URL 必须带 sharecode
  imgUrl(item) {
    if (!item || !item.image) return '';
    return 'gym-images/' + item.image + '?sharecode=' + this.SHARECODE;
  },

  // 16 类细分器械（key / 名称 / 图片 / 分组 / 一句话说明）
  ITEMS: [
    // —— 力量器械 ——
    { key:'bench',        name:'卧推架',       image:'bench-rack-flat-v2.png', group:'力量', desc:'杠铃卧推、上斜卧推' },
    { key:'dumbbell',     name:'哑铃',         image:'dumbbell-v3.png',        group:'力量', desc:'可调节哑铃，也可用水瓶' },
    { key:'smith',        name:'史密斯机',     image:'smith-machine-v3.png',   group:'力量', desc:'固定轨迹，新手友好' },
    { key:'squatRack',    name:'深蹲架/杠铃区', image:'squat-rack-v2.png',      group:'力量', desc:'深蹲、硬拉、杠铃划船、推举' },
    { key:'latPulldown',  name:'高位下拉机',   image:'lat-pulldown-v2.png',    group:'力量', desc:'练背阔肌，不用单杠' },
    { key:'seatedRow',    name:'坐姿划船机',   image:'seated-row-v3.png',      group:'力量', desc:'练中背，脚踏固定' },
    { key:'cable',        name:'绳索龙门架',   image:'cable-crossover-v2.png', group:'力量', desc:'面拉、绳索卷腹、抗旋转' },
    { key:'shoulderPress',name:'坐姿推举机',   image:'shoulder-press-v2.png',  group:'力量', desc:'固定轨迹练肩' },
    { key:'legPress',     name:'腿举机',       image:'leg-press-v4.png',       group:'力量', desc:'练腿臀，保护腰' },
    { key:'legCurl',      name:'腿弯举机',     image:'leg-curl-v2.png',        group:'力量', desc:'练大腿后侧' },
    // —— 有氧器械 ——
    { key:'rowing',       name:'划船机',       image:'rowing-machine-v2.png',  group:'有氧', desc:'全身有氧，滑轨座椅' },
    { key:'elliptical',   name:'椭圆机',       image:'elliptical-v2.png',      group:'有氧', desc:'低冲击有氧' },
    { key:'stair',        name:'楼梯机',       image:'stair-climber-v3.png',   group:'有氧', desc:'爬楼梯，练下肢耐力' }
  ],

  // 22 个动作 → 细分器械 key 的精确映射（修正原 data.js 的错误标注）
  ACTION_MAP: {
    '史密斯机卧推（轻重量）': 'smith',
    '哑铃卧推': 'dumbbell',
    '杠铃卧推': 'bench',
    '上斜卧推': 'bench',
    '高位下拉': 'latPulldown',       // 原 data.js 错标为"徒手"，已纠正
    '坐姿划船': 'seatedRow',
    '杠铃划船': 'squatRack',
    '硬拉': 'squatRack',
    '腿举机': 'legPress',
    '杠铃后蹲（Back Squat）': 'squatRack',
    '罗马尼亚硬拉': 'squatRack',
    '腿弯举': 'legCurl',
    '坐姿哑铃推举': 'dumbbell',
    '站姿杠铃推举': 'shoulderPress',
    '侧平举': 'dumbbell',            // 原 data.js 错标为"徒手"，已纠正
    '面拉（Face Pull）': 'cable',
    '悬垂举腿': 'squatRack',        // 无单杠，深蹲架通常带引体横杆
    '绳索卷腹': 'cable',
    'Pallof Press': 'cable',
    '椭圆机': 'elliptical',
    '划船机': 'rowing',
    '楼梯机': 'stair'
  },

  // 从 data.js 提取动作索引，并挂上细分器械 key
  buildActionIndex() {
    const D = (typeof FITNESS_DATA !== 'undefined') ? FITNESS_DATA : null;
    if (!D) return [];
    const out = [];
    Object.keys(D.exerciseLibrary || {}).forEach(group => {
      (D.exerciseLibrary[group].gym || []).forEach(ex => {
        out.push({
          name: ex.name,
          group,
          equipmentKey: this.ACTION_MAP[ex.name] || '',
          rawEquipment: ex.equipment || '',
          target: ex.target || '',
          sets: ex.sets || '',
          reps: ex.reps || '',
          rest: ex.rest || '',
          cue: ex.cue || '',
          teach: ex.teach || null,
          progress: ex.progress || ''
        });
      });
    });
    return out;
  },

  // 按细分器械 key 筛动作
  filterActions(keys) {
    const set = new Set(keys || []);
    return this.buildActionIndex().filter(a => set.has(a.equipmentKey));
  },

  // 拿到器械分类元信息（含图片 URL）
  getItem(key) {
    const it = this.ITEMS.find(i => i.key === key);
    if (!it) return null;
    return Object.assign({}, it, { imgUrl: this.imgUrl(it) });
  },

  // 按分组归类（供 UI 分区展示）
  grouped() {
    const out = {};
    this.ITEMS.forEach(it => {
      (out[it.group] = out[it.group] || []).push(this.getItem(it.key));
    });
    return out;
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleGymCatalogV2;
