/**
 * [INPUT]: WenKeleStreetData.ALL(114动作) + 调研的公认进阶链(Calitracker/Gymnase Tips)
 * [OUTPUT]: 全局 WenKeleStreetTree —— 114动作的树结构(parent/主线侧枝) + 从下到上坐标布局
 * [POS]: 街健树状图数据层；主线=必经进阶链，侧枝=平行变式挂衍生基础
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-11-27 定案：1棵大树/根在下(零基础)/向上分叉/114动作全上树/
 * 主线必经链粗实线、变式侧枝细虚线挂基础动作旁/可缩放拖拽/默认全景。
 */

const WenKeleStreetTree = {
  // ---- 6 条主支干（公认进阶链，从根到冠）----
  // 每项 [动作名, parent名]；根 parent=null。顺序即难度从低到高（树从下往上）
  TRUNKS: {
    push: [
      ['墙壁俯卧撑', null], ['上斜俯卧撑', '墙壁俯卧撑'], ['标准俯卧撑', '上斜俯卧撑'],
      ['钻石俯卧撑', '标准俯卧撑'], ['伪挺身俯卧撑', '钻石俯卧撑'],
      ['挺身倾斜', '伪挺身俯卧撑'], ['团身俄挺', '挺身倾斜'],
      ['advanced 团身俄挺', '团身俄挺'], ['分腿俄挺', 'advanced 团身俄挺'], ['完整俄挺', '分腿俄挺']
    ],
    pull: [
      ['悬垂', null], ['肩胛引体', '悬垂'], ['辅助引体', '肩胛引体'],
      ['离心引体', '辅助引体'], ['标准引体', '离心引体'],
      ['快速双力臂', '标准引体'], ['慢速双力臂', '快速双力臂'],
      ['团身前水平', '标准引体'], ['高级团身前水平', '团身前水平'],
      ['单腿前水平', '高级团身前水平'], ['分腿前水平', '单腿前水平'], ['完整前水平', '分腿前水平']
    ],
    core: [
      ['死虫', null], ['平板支撑', '死虫'], ['空心保持', '平板支撑'],
      ['悬垂举腿', '空心保持'], ['团身 L-sit', '悬垂举腿'],
      ['单腿 L-sit', '团身 L-sit'], ['完整 L-sit', '单腿 L-sit'], ['V-sit', '完整 L-sit']
    ],
    balance: [
      ['下犬式', null], ['乌鸦式', '下犬式'], ['靠墙倒立', '乌鸦式'],
      ['靠墙行走', '靠墙倒立'], ['自由倒立', '靠墙行走'], ['倒立行走', '自由倒立']
    ],
    legs: [
      ['箱式深蹲', null], ['徒手深蹲', '箱式深蹲'], ['保加利亚分腿蹲', '徒手深蹲'],
      ['哥萨克蹲', '保加利亚分腿蹲'], ['手枪蹲', '哥萨克蹲'], ['虾式蹲', '手枪蹲'], ['龙蹲', '虾式蹲']
    ],
    fullbody: [
      ['开合跳', null], ['登山跑', '开合跳'], ['熊爬', '登山跑'], ['波比跳', '熊爬'], ['跳箱', '波比跳']
    ]
  },

  // ---- 侧枝挂载规则：变式动作 → 衍生自的基础动作 ----
  // 哥：平行变式放"此动作基础的动作"旁作为分支
  TWIGS: {
    // 推系变式
    '上斜俯卧撑': '墙壁俯卧撑', '跪姿俯卧撑': '墙壁俯卧撑', '凳上臂屈伸': '墙壁俯卧撑',
    '下斜俯卧撑': '标准俯卧撑', '窄距俯卧撑': '标准俯卧撑', '双杠臂屈伸': '标准俯卧撑',
    '虎弯俯卧撑': '钻石俯卧撑', '尖撑俯卧撑': '钻石俯卧撑',
    '弓箭手俯卧撑': '钻石俯卧撑', '派克俯卧撑（垫高）': '尖撑俯卧撑',
    '腰间俯卧撑': '钻石俯卧撑', '拍手俯卧撑': '标准俯卧撑',
    '倒立撑': '自由倒立', '自由倒立撑': '倒立撑', '俄挺俯卧撑': '分腿俄挺',
    '单臂俯卧撑': '完整俄挺', '超级侠客俯卧撑': '完整俄挺',
    // 拉系变式
    '斜身划船': '悬垂', '反握引体': '标准引体', '宽距引体': '标准引体',
    '颈后引体': '标准引体', '弓箭手引体': '标准引体', '打字机引体': '弓箭手引体',
    '单臂引体': '打字机引体', '吊环双力臂': '慢速双力臂', '单臂双力臂': '吊环双力臂',
    '引体上杠': '快速双力臂', '单手前水平': '完整前水平',
    '前水平引体': '团身前水平', '冰淇淋 maker': '团身前水平',
    '团身后水平': '皮肤猫', '完整后水平': '团身后水平', '皮肤猫': '悬垂',
    '吊环十字': '慢速双力臂', '维多利亚十字': '吊环十字', '垂直上攀': '标准引体',
    // 核心变式
    '侧平板': '平板支撑', '屈膝平板': '平板支撑', '卷腹': '死虫',
    '仰卧举腿': '死虫', '俄式转体': '平板支撑', '悬垂直腿举': '悬垂举腿',
    '龙旗': '悬垂直腿举', '顺风旗/人体旗帜': '龙旗', '抓旗': '顺风旗/人体旗帜',
    'Manna': 'V-sit', '风挡雨刷': '完整 L-sit', '弓步': '徒手深蹲',
    // 平衡变式
    '靠墙静蹲': '下犬式', '头倒立': '乌鸦式', '肘撑': '乌鸦式',
    '侧撑': '肘撑', '起立': '自由倒立', '倒立转体': '倒立行走',
    // 腿系变式
    '臀桥': '箱式深蹲', '提踵': '箱式深蹲', '单腿臀桥': '臀桥',
    '印度深蹲': '徒手深蹲', '跳跃深蹲': '徒手深蹲',
    '西西蹲': '哥萨克蹲', '反向北欧挺': '虾式蹲', '北欧挺': '反向北欧挺',
    // 全身变式
    '跳绳': '开合跳', '俯身早安': '开合跳', '登阶': '熊爬', '英寸虫': '熊爬'
  },

  // 中文名 → 目录全名（目录里是"中文 English"格式，用中文前缀匹配）
  resolve(cnName, all) {
    const exact = all.find(a => a.n === cnName);
    if (exact) return exact.n;
    const match = all.find(a => a.n === cnName || a.n.startsWith(cnName + ' ') || a.n.startsWith(cnName + '（'));
    return match ? match.n : cnName;
  },

  // 从动作中文名取 key（用于匹配 SKILLS / 解锁）
  nameKey(name) {
    if (name.includes('前水平')) return 'front-lever';
    if (name.includes('俄挺') || name.includes('俄式挺身')) return 'planche';
    if (name.includes('双力臂')) return 'muscle-up';
    if (name.includes('顺风旗') || name.includes('人体旗帜')) return 'human-flag';
    if (name.includes('单臂引体')) return 'one-arm-pullup';
    return name;
  },

  // 构建树：为每个动作定 parent / branch / trunk / depth
  build() {
    const D = (typeof WenKeleStreetData !== 'undefined') ? WenKeleStreetData : null;
    const all = D ? D.ALL : [];
    const nodes = {};
    const R = (n) => this.resolve(n, all); // 中文名→目录全名
    // 1. 先放主线（key 用目录全名，parent 也解析为目录全名）
    Object.keys(this.TRUNKS).forEach(trunk => {
      this.TRUNKS[trunk].forEach(([cn, parentCn], i) => {
        const name = R(cn);
        const a = all.find(x => x.n === name) || {};
        nodes[name] = { name, cn, parent: parentCn ? R(parentCn) : null,
          branch: 'trunk', trunk, depth: i + 1, lv: a.lv || 'E', kind: a.kind || '' };
      });
    });
    // 2. 再放侧枝（挂在 parent 旁，depth 比 parent 深1）
    Object.keys(this.TWIGS).forEach(cn => {
      const parentCn = this.TWIGS[cn];
      const name = R(cn), parent = R(parentCn);
      const pnode = nodes[parent];
      const a = all.find(x => x.n === name);
      if (!a) return; // 目录里没有则跳过（防孤儿）
      nodes[name] = {
        name, cn, parent, branch: 'twig',
        trunk: pnode ? pnode.trunk : 'other',
        depth: pnode ? pnode.depth + 1 : 1,
        lv: a.lv, kind: a.kind
      };
    });
    // 3. 补全：目录里存在但没被编排的动作 → 挂到同类主线根节点
    all.forEach(a => {
      if (nodes[a.n]) return;
      const trunkNodes = this.TRUNKS[a.cat] || [];
      const root = trunkNodes.length ? R(trunkNodes[0][0]) : null;
      nodes[a.n] = { name: a.n, cn: a.n.split(' ')[0], parent: root, branch: 'twig',
        trunk: a.cat, depth: root && nodes[root] ? nodes[root].depth + 1 : 1, lv: a.lv, kind: a.kind };
    });
    return nodes;
  },

  // 从下到上布局：depth 越大 y 越小（越高）；主线居中按 trunk 分列，侧枝在主线两侧
  layout(width, height, opts) {
    const o = opts || {};
    const nodes = this.build();
    const names = Object.keys(nodes);
    const maxDepth = Math.max(...names.map(n => nodes[n].depth));
    const trunks = Object.keys(this.TRUNKS); // 6列
    const paddingX = 60, paddingY = 50;
    const colW = (width - paddingX * 2) / trunks.length;
    const rowH = (height - paddingY * 2) / Math.max(1, maxDepth);
    const pos = {};
    names.forEach(n => {
      const node = nodes[n];
      const ti = trunks.indexOf(node.trunk);
      const colCenter = paddingX + colW * (ti < 0 ? trunks.length - 1 : ti) + colW / 2;
      // 主线在列中央；侧枝按序左右错开
      let offset = 0;
      if (node.branch === 'twig') {
        const siblings = names.filter(m => nodes[m].parent === node.parent && nodes[m].branch === 'twig');
        const idx = siblings.indexOf(n);
        offset = (idx % 2 === 0 ? 1 : -1) * (colW * 0.28 + Math.floor(idx / 2) * 22);
      }
      pos[n] = {
        x: colCenter + offset,
        y: height - paddingY - (node.depth - 1) * rowH, // depth1=底, depth大=顶
        node
      };
    });
    return { nodes, pos, maxDepth, trunks, width, height };
  },

  // 校验完整性
  validate() {
    const D = (typeof WenKeleStreetData !== 'undefined') ? WenKeleStreetData : null;
    const nodes = this.build();
    const all = D ? D.ALL : [];
    const missing = all.filter(a => !nodes[a.n]).map(a => a.n);
    const orphan = Object.keys(nodes).filter(n => nodes[n].parent && !nodes[nodes[n].parent]);
    return { total: all.length, inTree: Object.keys(nodes).length, missing, orphan };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetTree;
