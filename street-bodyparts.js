/**
 * [INPUT]: WenKeleStreetData.ALL(114动作) + 解剖学肌群常识
 * [OUTPUT]: 全局 WenKeleStreetBodyParts —— 8个身体部位 + 114动作部位映射 + 查询
 * [POS]: 部位索引数据层；按"练身体哪个部分"分类（区别于技能树的"怎么练"）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-01 定案：按身体部位分类；一动作练多部位则多部位都显示（俯卧撑=胸+肩+手臂）。
 * 标注依据：动作名称对应的主要肌群/协同肌（解剖学常识）；未列精确肌群的按动作模式归类，
 * 不编造"XX% 激活"之类无来源数字。每个动作含 parts[主,协同] 与 basis（归类依据）。
 */

const WenKeleStreetBodyParts = {
  VERSION: '2026-12-01',
  PARTS: [
    { key: 'chest', name: '胸', icon: 'fa-heart', color: '#D85A30', desc: '推类复合动作，胸大肌为主' },
    { key: 'back', name: '背', icon: 'fa-arrow-down-long', color: '#185FA5', desc: '拉类动作，背阔肌/菱形肌为主' },
    { key: 'shoulders', name: '肩', icon: 'fa-compress', color: '#0F6E56', desc: '倒立/推举类，三角肌为主' },
    { key: 'arms', name: '手臂', icon: 'fa-hand-fist', color: '#BA7517', desc: '肱二/三头与握力' },
    { key: 'abs', name: '腹', icon: 'fa-bars', color: '#7F77DD', desc: '核心抗伸展/抗旋转' },
    { key: 'legs', name: '腿', icon: 'fa-person-walking', color: '#534AB7', desc: '股四/腘绳/小腿' },
    { key: 'glutes', name: '臀', icon: 'fa-circle', color: '#993C1D', desc: '髋伸与臀中肌稳定' },
    { key: 'fullbody', name: '全身', icon: 'fa-wind', color: '#5F5E5A', desc: '多肌群协同/心肺爆发' }
  ],

  // 动作名(中文) → { parts:[主,...协同], basis:归类依据 }
  // parts[0]是主部位；其余是协同部位（同样可被筛出）
  MAP: {
    // ---- 推系 26 ----
    '墙壁俯卧撑': { parts:['chest','arms','shoulders'], basis:'水平推，胸大肌+肱三头+前束' },
    '上斜俯卧撑': { parts:['chest','arms','shoulders'], basis:'斜面推，胸+三头' },
    '跪姿俯卧撑': { parts:['chest','arms'], basis:'减负版水平推' },
    '凳上臂屈伸': { parts:['arms','chest'], basis:'肘伸，肱三头为主+胸下沿' },
    '标准俯卧撑': { parts:['chest','arms','shoulders','abs'], basis:'水平推+核心稳定，胸/三头/前束/腹' },
    '下斜俯卧撑': { parts:['shoulders','chest','arms'], basis:'垫高脚，肩前束占比升高' },
    '窄距俯卧撑': { parts:['arms','chest'], basis:'窄握肘伸，肱三头占比高' },
    '双杠臂屈伸': { parts:['chest','arms','shoulders'], basis:'垂直推，胸下沿+三头+前束' },
    '钻石俯卧撑': { parts:['arms','chest'], basis:'极窄握，肱三头为主' },
    '尖撑俯卧撑': { parts:['shoulders','arms'], basis:'头下脚上推，肩前束为主（倒立撑入门）' },
    '虎弯俯卧撑': { parts:['arms','chest','shoulders'], basis:'手腕前移的推，三头+胸+肩' },
    '弓箭手俯卧撑': { parts:['chest','arms'], basis:'单侧负荷水平推' },
    '伪挺身俯卧撑': { parts:['chest','shoulders','abs'], basis:'前倾推，胸+前束+核心抗伸展' },
    '挺身倾斜': { parts:['shoulders','chest','abs'], basis:'俄挺预备，肩前束+腕+核心' },
    '团身俄挺': { parts:['shoulders','chest','abs','arms'], basis:'水平支撑，肩/胸/核心/腕' },
    'advanced 团身俄挺': { parts:['shoulders','chest','abs'], basis:'俄挺进阶支撑' },
    '分腿俄挺': { parts:['shoulders','chest','abs'], basis:'俄挺进阶支撑' },
    '完整俄挺': { parts:['shoulders','chest','arms','abs'], basis:'水平支撑，肩/胸/三头/核心' },
    '俄挺俯卧撑': { parts:['shoulders','chest','arms'], basis:'俄挺位垂直推' },
    '单臂俯卧撑': { parts:['chest','arms','shoulders','abs'], basis:'单侧水平推+抗旋转' },
    '腰间俯卧撑': { parts:['chest','arms','shoulders'], basis:'髋高位推，胸上沿/肩' },
    '拍手俯卧撑': { parts:['chest','arms','shoulders'], basis:'爆发水平推' },
    '超级侠客俯卧撑': { parts:['chest','arms','shoulders'], basis:'高阶爆发推（推断）' },
    '倒立撑': { parts:['shoulders','arms'], basis:'垂直推，三角肌+三头' },
    '自由倒立撑': { parts:['shoulders','arms','abs'], basis:'无支撑垂直推+平衡' },
    '派克俯卧撑': { parts:['shoulders','arms'], basis:'垫高pike推，肩前束为主' },

    // ---- 拉系 31 ----
    '悬垂': { parts:['back','arms'], basis:'被动悬垂，背阔激活+握力' },
    '肩胛引体': { parts:['back'], basis:'肩胛下沉后收，斜方下束/菱形肌' },
    '斜身划船': { parts:['back','arms'], basis:'水平拉，背阔+肱二' },
    '辅助引体': { parts:['back','arms'], basis:'减负垂直拉' },
    '离心引体': { parts:['back','arms'], basis:'离心垂直拉' },
    '标准引体': { parts:['back','arms'], basis:'垂直拉，背阔+肱二+握力' },
    '反握引体': { parts:['arms','back'], basis:'反握肱二参与更高' },
    '宽距引体': { parts:['back','arms'], basis:'宽握背阔外侧' },
    '颈后引体': { parts:['back','arms'], basis:'颈后拉（高风险，见剔除清单）' },
    '弓箭手引体': { parts:['back','arms'], basis:'单侧垂直拉' },
    '打字机引体': { parts:['back','arms'], basis:'单臂进阶垂直拉' },
    '单臂引体': { parts:['back','arms','abs'], basis:'单臂垂直拉+抗旋转' },
    '快速双力臂': { parts:['back','arms','chest','shoulders'], basis:'拉转推，背/三头/肩' },
    '慢速双力臂': { parts:['back','arms','chest','shoulders'], basis:'慢速拉转推，力量要求高' },
    '吊环双力臂': { parts:['back','arms','shoulders','chest'], basis:'不稳定面拉转推' },
    '单臂双力臂': { parts:['back','arms','shoulders'], basis:'单臂拉转推（高阶）' },
    '引体上杠': { parts:['back','arms','abs'], basis:'越过单杠，背+核心' },
    '团身前水平': { parts:['back','abs','arms'], basis:'水平拉保持，背阔+核心+握力' },
    '高级团身前水平': { parts:['back','abs'], basis:'前水平进阶' },
    '单腿前水平': { parts:['back','abs'], basis:'前水平进阶' },
    '分腿前水平': { parts:['back','abs'], basis:'前水平进阶' },
    '完整前水平': { parts:['back','abs','arms'], basis:'水平拉，背阔+腹+握力' },
    '单手前水平': { parts:['back','abs','arms'], basis:'单臂水平拉（高阶）' },
    '前水平引体': { parts:['back','arms','abs'], basis:'前水平位划船' },
    '冰淇淋 maker': { parts:['back','arms','abs'], basis:'单杠绕环，背+握力+核心' },
    '团身后水平': { parts:['back','arms','abs'], basis:'反悬水平，背链+核心' },
    '完整后水平': { parts:['back','arms','abs'], basis:'反悬水平保持' },
    '皮肤猫': { parts:['back','shoulders','abs'], basis:'全旋，肩/背/核心' },
    '吊环十字': { parts:['shoulders','chest','arms'], basis:'吊环水平支撑，肩/胸/臂（高阶）' },
    '维多利亚十字': { parts:['shoulders','back','arms'], basis:'吊环十字进阶（高阶）' },
    '垂直上攀': { parts:['back','arms'], basis:'爬绳，背阔+握力+肱二' },

    // ---- 核心 20 ----
    '死虫': { parts:['abs'], basis:'抗伸展，腹横肌/腹直肌' },
    '平板支撑': { parts:['abs','shoulders','glutes'], basis:'抗伸展，核心+肩稳定+臀' },
    '侧平板': { parts:['abs','shoulders'], basis:'抗侧屈，腹斜肌+肩' },
    '屈膝平板': { parts:['abs'], basis:'减负抗伸展' },
    '卷腹': { parts:['abs'], basis:'脊柱屈曲，腹直肌' },
    '仰卧举腿': { parts:['abs'], basis:'下腹/髂腰肌' },
    '空心保持': { parts:['abs'], basis:'抗伸展，腹直肌' },
    '悬垂举腿': { parts:['abs','arms'], basis:'悬垂屈髋，下腹+握力' },
    '悬垂直腿举': { parts:['abs','arms'], basis:'直腿举，下腹+握力' },
    '俄式转体': { parts:['abs'], basis:'抗/旋转，腹斜肌' },
    '团身 L-sit': { parts:['abs','arms','shoulders'], basis:'坐姿支撑，核心+肩压+握力' },
    '单腿 L-sit': { parts:['abs','arms'], basis:'L-sit进阶' },
    '完整 L-sit': { parts:['abs','arms','shoulders'], basis:'双腿前伸支撑' },
    'V-sit': { parts:['abs','arms','legs'], basis:'V字支撑，核心+髋屈' },
    '龙旗': { parts:['abs','back','glutes'], basis:'全身抗伸展，腹+背链+臀' },
    '顺风旗/人体旗帜': { parts:['abs','shoulders','back'], basis:'侧向全身张力，核心+肩+背' },
    '抓旗': { parts:['abs','shoulders','arms'], basis:'顺风旗变式' },
    'Manna': { parts:['abs','shoulders','legs'], basis:'倒立腿前伸，核心+肩（高阶）' },
    '风挡雨刷': { parts:['abs','shoulders'], basis:'悬垂旋转，腹斜肌+肩' },
    '弓步': { parts:['legs','glutes'], basis:'单腿蹲，股四+臀' },

    // ---- 倒立平衡 13 ----
    '下犬式': { parts:['shoulders','back','legs'], basis:'髋前屈+肩伸展，肩/背/腘绳' },
    '靠墙静蹲': { parts:['legs'], basis:'等长股四' },
    '乌鸦式': { parts:['shoulders','arms','abs'], basis:'手臂平衡，肩/腕/核心' },
    '头倒立': { parts:['shoulders','abs'], basis:'轴向支撑，肩+核心' },
    '靠墙倒立': { parts:['shoulders','arms'], basis:'倒立，肩+腕' },
    '靠墙行走': { parts:['shoulders','arms','abs'], basis:'倒立移动，肩+核心' },
    '自由倒立': { parts:['shoulders','arms','abs'], basis:'无支撑倒立，肩+核心平衡' },
    '倒立行走': { parts:['shoulders','arms','abs'], basis:'倒立移动' },
    '单手倒立': { parts:['shoulders','arms','abs'], basis:'单臂倒立（高阶）' },
    '倒立转体': { parts:['shoulders','abs'], basis:'倒立旋转，核心抗旋转' },
    '肘撑': { parts:['shoulders','arms','abs'], basis:'前臂平衡，肩+核心' },
    '侧撑': { parts:['shoulders','arms','abs'], basis:'侧向肘撑，腹斜肌+肩' },
    '起立': { parts:['abs','legs','shoulders'], basis:'爆发起身，全身协调' },

    // ---- 腿系 15 ----
    '徒手深蹲': { parts:['legs','glutes','abs'], basis:'蹲，股四+臀+核心' },
    '箱式深蹲': { parts:['legs','glutes'], basis:'箱式蹲，股四+臀' },
    '保加利亚分腿蹲': { parts:['legs','glutes'], basis:'单腿蹲，股四+臀' },
    '哥萨克蹲': { parts:['legs','glutes'], basis:'侧向深蹲，内收肌+股四' },
    '手枪蹲': { parts:['legs','glutes','abs'], basis:'单腿全蹲，股四+臀+核心' },
    '虾式蹲': { parts:['legs','glutes'], basis:'单腿蹲变式' },
    '龙蹲': { parts:['legs','glutes','abs'], basis:'高难度单腿蹲（高阶）' },
    '西西蹲': { parts:['legs'], basis:'股四孤立（跟抬起）' },
    '反向北欧挺': { parts:['legs','abs'], basis:'股四离心+髋伸' },
    '北欧挺': { parts:['legs','glutes'], basis:'腘绳离心+臀' },
    '臀桥': { parts:['glutes','legs'], basis:'髋伸，臀大肌+腘绳' },
    '单腿臀桥': { parts:['glutes','legs'], basis:'单腿髋伸' },
    '提踵': { parts:['legs'], basis:'小腿三头肌' },
    '印度深蹲': { parts:['legs','glutes'], basis:'深蹲变式' },
    '跳跃深蹲': { parts:['legs','glutes'], basis:'爆发蹲，股四+臀' },

    // ---- 全身 9 ----
    '开合跳': { parts:['fullbody'], basis:'全身节律心肺' },
    '波比跳': { parts:['fullbody','chest','legs'], basis:'全身：蹲+推+跳' },
    '登山跑': { parts:['fullbody','abs','shoulders'], basis:'全身：核心+肩+心肺' },
    '熊爬': { parts:['fullbody','shoulders','abs'], basis:'全身爬行，肩+核心' },
    '英寸虫': { parts:['fullbody','abs','shoulders','legs'], basis:'全身伸展，核心+肩+腘绳' },
    '跳绳': { parts:['fullbody','legs'], basis:'心肺+小腿' },
    '俯身早安': { parts:['glutes','back','legs'], basis:'髋铰链，臀+竖脊+腘绳' },
    '登阶': { parts:['legs','glutes'], basis:'台阶，股四+臀' },
    '跳箱': { parts:['legs','glutes','fullbody'], basis:'爆发跳，股四+臀+心肺' }
  },

  // 动作全名 → MAP key（最长中文名匹配，避免"团身 L-sit"被截成"团身"）
  keyOf(actionName) {
    const n = String(actionName || '');
    if (this.MAP[n]) return n;
    const keys = Object.keys(this.MAP).sort((a, b) => b.length - a.length);
    return keys.find(k => n === k || n.startsWith(k + ' ') || n.startsWith(k + '（')) || null;
  },

  // 查询：某部位的动作
  byPart(partKey, all) {
    const out = [];
    (all || []).forEach(a => {
      const key = this.keyOf(a.n);
      const m = key && this.MAP[key];
      if (m && m.parts.includes(partKey)) out.push({ action: a, parts: m.parts, basis: m.basis, primary: m.parts[0] === partKey });
    });
    return out;
  },

  partsOf(action) {
    const key = this.keyOf(String(action.n || action));
    return key ? this.MAP[key] : null;
  },

  partName(key) {
    const p = this.PARTS.find(x => x.key === key);
    return p ? p.name : key;
  },

  // 校验：114动作全覆盖 + 部位合法
  validate(all) {
    const list = all || [];
    const missing = list.filter(a => !this.keyOf(a.n)).map(a => a.n);
    const badPart = [];
    Object.keys(this.MAP).forEach(cn => {
      this.MAP[cn].parts.forEach(p => {
        if (!this.PARTS.some(x => x.key === p)) badPart.push(cn + '→' + p);
      });
    });
    const counts = {};
    this.PARTS.forEach(p => { counts[p.key] = this.byPart(p.key, list).length; });
    return { total: list.length, mapped: list.length - missing.length, missing, badPart, counts };
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = WenKeleStreetBodyParts;
