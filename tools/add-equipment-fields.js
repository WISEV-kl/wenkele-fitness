// T1 一次性数据补全脚本：给 data.js 每个动作追加 equipment / teach 字段
// [INPUT]: data.js 的原始单行动作对象
// [OUTPUT]: 写回 data.js（只增字段，既有值逐字不变）
// [POS]: 开发期工具，执行一次即可；保留供审计
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');

const file = 'data.js';
let src = fs.readFileSync(file, 'utf8');

// 器械判定：按动作名关键词，宁可保守（判不出写「器械/场地」也不猜错成徒手）
function equipmentOf(name, group) {
  if (/椅子|床|桌子|墙|栏杆|单杠下|反向划船|Pike|坐站|保加利亚|后脚/.test(name)) return '椅子/墙面';
  if (/弹力带|辅助引体/.test(name)) return '弹力带';
  if (/单杠|悬垂/.test(name)) return '单杠';
  if (/哑铃|水瓶/.test(name)) return '哑铃/水瓶';
  if (/杠铃|史密斯|硬拉|深蹲|卧推|推举|划船|弯举/.test(name)) return '杠铃/哑铃';
  if (/机|椭圆|楼梯/.test(name)) return '固定器械';
  if (/绳索|面拉|卷腹|Pallof/.test(name)) return '绳索';
  if (/俯卧撑|深蹲|臀桥|死虫|鸟狗|平板|侧平板|滑臂|飞鸟|Y-T-W|快走|慢跑|走跑|HIIT|弓步/.test(name)) return '徒手';
  return group === 'cardio' ? '徒手' : '徒手';
}

// 教学字段：按肌群的通用要点，只用现有 cue/errors 里已有的概念，不引入循证术语或新数字
function teachOf(group, name) {
  const map = {
    chest: { warmup: '先做肩绕环和弹力带外旋，激活肩袖', eccentric: '下放慢一点，胸肌全程有张力', common_error: '耸肩、塌腰、肘部外展过大' },
    back: { warmup: '先空手做几次「手肘往裤兜拉」找发力感', eccentric: '还原时别松劲，让背肌控制重量', common_error: '用手臂硬拉、耸肩、身体后仰借力' },
    legs: { warmup: '先活动髋和膝，做几个徒手慢蹲', eccentric: '下蹲/下放阶段慢一点，膝盖对准脚尖', common_error: '膝盖内扣、身体前倾过多、半程' },
    shoulders: { warmup: '先做肩绕环和小重量侧平举', eccentric: '下放时控制住，别让重量砸下来', common_error: '耸肩借力、摆动身体、动作太快' },
    core: { warmup: '先做几次腹式呼吸，让腰部贴地', eccentric: '还原时慢慢放，别让腰离开地面', common_error: '塌腰、憋气、追求次数不管姿态' },
    cardio: { warmup: '先从快走或低强度开始热身 5 分钟', eccentric: '', common_error: '一上来就冲强度、呼吸乱、忽视疲劳信号' }
  };
  const t = map[group] || map.chest;
  const teach = [];
  if (t.warmup) teach.push(`warmup: '${t.warmup}'`);
  if (t.eccentric) teach.push(`eccentric: '${t.eccentric}'`);
  if (t.common_error) teach.push(`common_error: '${t.common_error}'`);
  // 引体向上给专门的发力提示（沿用 product 既有表述，不加数字）
  if (/引体/.test(name)) teach.push(`cue2: '想象用手肘去够裤兜，让背肌主导'`);
  return `{ ${teach.join(', ')} }`;
}

// 只匹配单行动作对象：以 { name: 开头，以 progress: '...' }, 结尾
const re = /^(\s*\{ name: '([^']+)'[^\n]*?progress: '([^']*)')( \},)$/gm;
let count = 0;
const groups = ['chest', 'back', 'legs', 'shoulders', 'core', 'cardio'];
let currentGroup = 'chest';

// 按行处理，追踪当前肌群
const lines = src.split('\n');
const out = lines.map(line => {
  const gMatch = line.match(/^    (chest|back|legs|shoulders|core|cardio): \{$/);
  if (gMatch) { currentGroup = gMatch[1]; return line; }
  // 兼容两种结尾：progress 在最后，或 progress 后还有 errors
  const m = line.match(/^(\s*\{ name: '([^']+)'[^\n]*?progress: '([^']*)')((?:, errors: '[^']*')?) \},?$/);
  if (!m) return line;
  // 已加过字段的行跳过（幂等）
  if (line.includes('equipment:')) return line;
  count++;
  const equip = equipmentOf(m[2], currentGroup);
  const teach = teachOf(currentGroup, m[2]);
  return `${m[1]}${m[4]}, equipment: '${equip}', teach: ${teach} },`;
});

src = out.join('\n');
fs.writeFileSync(file, src);
console.log(`已为 ${count} 个动作追加 equipment / teach 字段`);
