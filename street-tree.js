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
        trunk: pnode ? pnode.trunk : (a.cat && this.TRUNKS[a.cat] ? a.cat : 'other'),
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

  // 网状半球布局：共享根在底部中心 → 六类横向扇区 → 同depth同行 → 网格防重叠
  // 每个 (trunk, depth, slot) 占一个固定网格位，节点半径由网格间距约束
  layout(width, height, opts) {
    const o = opts || {};
    const nodes = this.build();
    const names = Object.keys(nodes);
    const maxDepth = Math.max(...names.map(n => nodes[n].depth));
    const trunks = Object.keys(this.TRUNKS); // 6类
    // 无虚拟根节点：基础动作(depth1)本身就是主干起点，六类根基在底部同一水平线形成整棵树

    // 1. 按 (trunk, depth) 分组，组内主线优先、按名排序，分配 slot
    const cells = {};
    names.forEach(n => {
      const nd = nodes[n];
      const key = nd.trunk + '|' + nd.depth;
      (cells[key] = cells[key] || []).push(n);
    });
    Object.keys(cells).forEach(k => cells[k].sort((a, b) => {
      const A = nodes[a], B = nodes[b];
      if (A.branch !== B.branch) return A.branch === 'trunk' ? -1 : 1;
      return a.localeCompare(b);
    }));
    const info = {};
    Object.keys(cells).forEach(k => cells[k].forEach((n, i) => {
      info[n] = { slot: i, count: cells[k].length };
    }));

    // 2. 竖直树干布局：基础动作(depth1)沿中轴竖排成树干；其余按类向左右发散
    const nodeR = 14;
    const cx = width / 2;
    const trunkTop = 150, trunkBottom = height - 50;
    const baseCount = trunks.length;
    const baseGap = (trunkBottom - trunkTop) / Math.max(1, baseCount - 1);

    // 基础动作：中轴竖排（第1个在最底=起点，纯发光无文字）
    const baseNames = {}; // trunk → 基础动作名
    trunks.forEach((tr, i) => {
      const bn = names.find(n => nodes[n].trunk === tr && nodes[n].depth === 1
        && (!nodes[n].parent || !nodes[nodes[n].parent]));
      if (bn) baseNames[tr] = bn;
    });
    // 若某类没有"无父"的depth1节点，取该类depth1第一个
    trunks.forEach(tr => {
      if (!baseNames[tr]) baseNames[tr] = names.find(n => nodes[n].trunk === tr && nodes[n].depth === 1);
    });

    const pos = {};
    // 树干：基础动作竖排，从底(第1类)到顶(第6类)
    trunks.forEach((tr, i) => {
      const bn = baseNames[tr];
      if (!bn) return;
      pos[bn] = { x: cx, y: trunkBottom - i * baseGap, node: nodes[bn], r: nodeR + 3, isBase: true, trunkIndex: i };
    });

    // 发散：非基础动作，从对应基础动作向左右展开
    // 偶数类向左，奇数类向右；横向距离随 depth 增大，纵向在同层错开
    const sideW = Math.min(cx - 90, width * 0.42);
    names.forEach(n => {
      if (pos[n]) return; // 已是基础动作
      const nd = nodes[n];
      const ti = trunks.indexOf(nd.trunk);
      const t = ti < 0 ? trunks.length - 1 : ti;
      const bn = baseNames[nd.trunk];
      const by = bn && pos[bn] ? pos[bn].y : trunkBottom;
      const side = (t % 2 === 0) ? -1 : 1; // 左/右
      const inf = info[n] || { slot: 0, count: 1 };
      // 横向：depth越深越远；同层slot再错开
      const depthStep = sideW / Math.max(1, maxDepth);
      const spread = depthStep * Math.max(1, nd.depth - 1);
      const x = cx + side * (60 + spread) + (inf.slot - (inf.count - 1) / 2) * (nodeR * 2 + 6) * side;
      // 纵向：以基础动作y为基准，同层按slot上下错开
      const y = by - (nd.depth - 1) * 16 - (inf.slot - (inf.count - 1) / 2) * (nodeR * 2 + 8);
      pos[n] = { x, y, node: nd, r: nodeR, slot: inf.slot, count: inf.count, trunkIndex: t };
    });
    // 3. 轻排斥：消除跨类边界的少量重叠（迭代3次）
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          const a = pos[names[i]], b = pos[names[j]];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const minD = a.r + b.r + 5;
          if (d < minD) {
            const push = (minD - d) / 2;
            const ux = dx / d, uy = dy / d;
            a.x -= ux * push; a.y -= uy * push * 0.5;
            b.x += ux * push; b.y += uy * push * 0.5;
          }
        }
      }
    }
    // 约束在画布内
    names.forEach(n => {
      pos[n].x = Math.max(nodeR + 2, Math.min(width - nodeR - 2, pos[n].x));
      pos[n].y = Math.max(nodeR + 2, Math.min(height - nodeR - 2, pos[n].y));
    });
    return { nodes, pos, root: null, maxDepth, trunks, width, height, nodeR };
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
