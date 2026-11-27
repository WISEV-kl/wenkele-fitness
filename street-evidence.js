/**
 * [INPUT]: specs/2026-11-27-bodyweight-street-workout/evidence/EVIDENCE.md（循证资料库）
 * [OUTPUT]: 全局 WenKeleStreetEvidence —— 可追溯的证据索引 + 剔除清单查询
 * [POS]: 街健系统的"资料库"层；每个数字可追溯，剔除项防回流
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 规则（EVIDENCE.md §5）：
 * 1 系统数字须可追溯到 ID  ·  2 剔除项不得进系统  ·  3 查不到写"未找到"
 * 4 二手转述不作硬标准  ·  5 民间经验须标注  ·  6 新增证据按格式追加
 */

const WenKeleStreetEvidence = {
  VERSION: '2026-11-27',
  LEVELS: {
    L1: '官方立场声明/系统综述/Meta/政府文件',
    L2: 'RCT/有引用的专家科普',
    L3: '队列/横断面/机构经验数据',
    L4: '个案/经验/无来源传言（仅参考，不进系统标准）'
  },

  // 纳入的核心证据（精简索引，完整版见 EVIDENCE.md）
  INCLUDED: [
    { id: 'A1', level: 'L1', topic: '训练处方', src: 'ACSM 2026 立场声明', ref: 'PMID 41843416',
      finding: '组数/幅度/频率是核心变量；力竭与周期化无一致额外收益', use: '进阶变量排序' },
    { id: 'A3', level: 'L1', topic: '训练处方', src: 'Currier 2023 网络Meta', ref: 'PMID 37414459',
      finding: '高负荷+多组+每周2-3次最优；各负荷均可增肌', use: '难度变式+组数+频率' },
    { id: 'A4', level: 'L1', topic: '频率', src: 'Grgic 2018 频率Meta', ref: 'PMID 29470825',
      finding: '容量相等时频率无独立效应', use: 'GTG定位为容量分摊' },
    { id: 'B1', level: 'L1', topic: '机制', src: 'Van Every 2025', ref: 'PMID 41276164',
      finding: '机械张力为主；泵感/激素非独立增肌驱动', use: '不设酸痛/出汗KPI' },
    { id: 'B2', level: 'L2', topic: '组数', src: 'Burd 2010', ref: 'PMID 20581041',
      finding: '3组MPS显著高于1组', use: '组数是真实进阶变量' },
    { id: 'B4', level: 'L2', topic: '恢复', src: 'Morán-Navarro 2017', ref: 'PMID 28965198',
      finding: '力竭延长恢复24-48h；非力竭恢复更快', use: 'RIR2-3默认+48h间隔' },
    { id: 'B5', level: 'L1', topic: '静态技能', src: 'Oranchuk 2019 等长综述', ref: 'PMID 30580468',
      finding: '长肌长度肥大更优；≥70%强度改善肌腱；迁移有限', use: '静态技能拉长位变式' },
    { id: 'B6', level: 'L2', topic: '静态技能', src: 'Folland 2005', ref: 'DOI 10.1080/02640410400021783',
      finding: '等长力量高度角度特异', use: '目标角度附近练习' },
    { id: 'C1', level: 'L3', topic: '力量基准', src: 'USMC MARADMIN 670/16、630/19', ref: '官方文件',
      finding: '男3引体/34俯卧撑入伍、8引体军官候选；引体严格悬垂', use: '基准锚点+动作标准' },
    { id: 'C2', level: 'L3', topic: '力量基准', src: '国家学生体质健康标准', ref: '教育部',
      finding: '男大一大二引体优秀19/及格10', use: '中国用户达标级' },
    { id: 'C3', level: 'L1', topic: '动作标准', src: '国家体育总局引体大赛规则', ref: '官方PDF',
      finding: '标准引体技术定义；区分标准/蝶式', use: '动作规范' },
    { id: 'D1', level: 'L1', topic: '频率', src: '中国人群身体活动指南2021', ref: '卫健委/疾控',
      finding: '每周≥2天力量；旧"单次10分钟"说法无依据', use: '顶层频率' },
    { id: 'D3', level: 'L1', topic: '辟谣', src: '体育总局力量练习八大误区', ref: '官方',
      finding: '女性不男性化/局部减脂无效/酸痛非标准', use: '辟谣清单' },
    { id: 'E2', level: 'L1', topic: '青少年', src: '2014国际青少年共识', ref: 'BJSM DOI 10.1136/bjsports-2013-092952',
      finding: '无证据表明力量训练影响身高', use: '驳斥长个疑虑' }
  ],

  // 剔除清单（危险+误导，防回流）
  EXCLUDED: [
    { claim: '每组必须练到力竭', level: '🟡误导', why: '无一致额外收益且延长恢复24-48h', correct: 'RIR 2-3默认', ref: 'A1/B4' },
    { claim: '只有8-12RM才增肌', level: '🟡误导', why: '30-100%1RM容量相等均增肌', correct: '按目标选负荷，自重同样有效', ref: 'A1/A3' },
    { claim: '肌肉酸痛=练到位', level: '🟡误导', why: 'DOMS与力量恢复不同步', correct: '看渐进超负荷与力量进步', ref: 'A1/B4/D3' },
    { claim: '乳酸堆积导致第二天酸痛', level: '🟡误导', why: '血乳酸1h回落，DOMS 6-12h后出现', correct: 'DOMS与肌纤维微损伤相关', ref: '果壳 Ferguson 2018' },
    { claim: '30天解锁俄挺', level: '🔴危险', why: '把年级适应压成30天，可致腕肘伤', correct: '平板→团身→分腿→标准，多年进阶', ref: '赛普健身/A1' },
    { claim: '颈后引体更充分激活背阔肌', level: '🔴危险', why: '刺激更差、肩肘风险更高', correct: '颈前/宽握引体', ref: '甘肃省社会体育管理中心' },
    { claim: '爆发式拉筋/暴力压肩', level: '🔴危险', why: '伤结缔组织/肩袖', correct: '热身后无痛静态15-30秒', ref: '中国互联网联合辟谣平台' },
    { claim: '无保护模仿大回环/人体旗帜', level: '🔴危险', why: '肌腱断裂/拉伤/撞人案例', correct: '有保护+专人指导', ref: '人民日报' },
    { claim: 'ISF国际街健联盟官方标准', level: '🟡误导', why: '查无此组织；WSWCF无公开基准表', correct: '神技分级标注民间共识', ref: '本库核查' },
    { claim: 'GTG有RCT证明优于常规训练', level: '🟡误导', why: '未找到直接RCT', correct: '定位技能/神经模块', ref: 'A4+本库检索' },
    { claim: '离心在所有维度优于向心', level: '🟡误导', why: '肥大无显著差异，仅离心力量优势', correct: '离心作力量特异性工具', ref: 'B7+冲突项' },
    { claim: '出汗越多减脂越多', level: '🟡误导', why: '汗98-99%是水', correct: '看长期能量缺口', ref: '科普中国流言榜' },
    { claim: '局部减脂/练哪瘦哪', level: '🟡误导', why: '脂肪消耗全身性', correct: '热量缺口+全身运动', ref: 'D3' },
    { claim: '女生练力量变金刚芭比', level: '🟡误导', why: '女性睾酮低', correct: '紧致线条、增骨密度', ref: 'D3' },
    { claim: '力量训练压个子', level: '🟡误导', why: '无科学证据', correct: '监督下安全且促骨骼健康', ref: 'E2' }
  ],

  // 未找到可靠来源（不得编造）
  NOT_FOUND: [
    'ISF（国际街健联盟）及其官方基准表——组织本身存疑',
    '经典GTG方案优于常规训练的直接RCT',
    '街健神技的官方学术分级标准（属民间共识）',
    '丁香医生/果壳关于悬垂(hanging)的独立科普原文',
    '中国疾控中心引体/俯卧撑专项科普',
    'Mayo Clinic 中文版引体/悬垂专门页面'
  ],

  // 冲突裁决（同名不同结论以谁为准）
  VERDICTS: [
    { topic: '增肌次数区间', old: '8-12RM（ACSM 2009）', current: '30-100%1RM均可（ACSM 2026）', rule: '以2026为准' },
    { topic: '肌肥大机制', old: '三机制并列', current: '机械张力为主（Van Every 2025）', rule: '以2025为准' },
    { topic: '力竭', old: '力竭敏化MPS 24h', current: '力竭无额外收益且恢复慢', rule: '机制≠结果，默认RIR2-3' },
    { topic: '训练频率', old: '越高越好', current: '容量相等时无独立效应', rule: '频率为容量分摊工具' }
  ],

  // 查询：某主张是否被剔除（防回流）
  isExcluded(claim) {
    if (!claim) return null;
    const q = String(claim).toLowerCase();
    // 精确/包含匹配
    const exact = this.EXCLUDED.find(e => q.includes(e.claim.toLowerCase()) || e.claim.toLowerCase().includes(q));
    if (exact) return exact;
    // 关键词匹配：输入拆成 2+ 字词，命中任一剔除项含全部关键词
    const words = q.match(/[a-z]{2,}|[\u4e00-\u9fa5]{2,}/g) || [];
    if (words.length >= 2) {
      return this.EXCLUDED.find(e => {
        const target = e.claim.toLowerCase();
        return words.every(w => target.includes(w));
      }) || null;
    }
    return null;
  },

  // 查询证据
  byId(id) { return this.INCLUDED.find(e => e.id === id) || null; },
  byTopic(topic) { return this.INCLUDED.filter(e => e.topic === topic); },

  // 统计
  stats() {
    return {
      included: this.INCLUDED.length,
      l1: this.INCLUDED.filter(e => e.level === 'L1').length,
      excluded: this.EXCLUDED.length,
      dangerous: this.EXCLUDED.filter(e => e.level === '🔴危险').length,
      notFound: this.NOT_FOUND.length,
      verdicts: this.VERDICTS.length
    };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetEvidence;
