// 街健动作全集完整性门禁（specs/2026-11-27-bodyweight-street-workout/）
// [INPUT]: exercise-catalog.md 动作目录 + requirements.md 规格
// [OUTPUT]: 114 动作全收录 / 六大类齐全 / E-S 全难度 / 五大神技在列 / 哥的决策锁定
// [POS]: 方案完整性门禁（防实施时只做代表动作）
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const cat = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/exercise-catalog.md', 'utf8');
const req = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/requirements.md', 'utf8');

const rows = cat.match(/^\| (.+?) \| ([EDCBAS]) \| (.+?) \|$/gm) || [];
const levels = {};
rows.forEach(r => {
  const m = r.match(/^\| (.+?) \| ([EDCBAS]) \|/);
  if (m) levels[m[2]] = (levels[m[2]] || 0) + 1;
});

console.log('=== 动作全集完整性 ===');
assert(rows.length === 114, `共 114 个动作，实际 ${rows.length}`);
assert(levels.E === 28 && levels.D === 15 && levels.C === 12,
  `E28/D15/C12，实际 E${levels.E}/D${levels.D}/C${levels.C}`);
assert(levels.B === 14 && levels.A === 30 && levels.S === 15,
  `B14/A30/S15，实际 B${levels.B}/A${levels.A}/S${levels.S}`);

console.log('=== 六大类齐全 ===');
['一、推系','二、拉系','三、核心','四、平衡/倒立','五、腿系','六、全身/爆发']
  .forEach(h => assert(cat.includes(h), `含分类「${h}」`));

console.log('=== 哥点名的动作与五大神技 ===');
['前水平','俄挺','顺风旗','单臂引体','双力臂','后水平']
  .forEach(a => assert(cat.includes(a), `含「${a}」`));
assert(cat.includes('五大神技'), '五大神技专节存在');

console.log('=== 哥的决策锁定 ===');
assert(req.includes('独立街健段位'), '决策①独立段位');
assert(req.includes('第 5 个 Tab'), '决策②第5个Tab');
assert(req.includes('打卡记录自动判定'), '决策③打卡自动判定');
assert(req.includes('114 个动作必须全部进系统'), '完整性要求写进规格');

console.log('=== 调研来源可靠 ===');
['Wikipedia','Progresspedia','RPG Fitness','北京市极限运动协会','Calitracker','Gymnase Tips']
  .forEach(s => assert(cat.includes(s) || req.includes(s), `含来源「${s}」`));

console.log('=== 方法学：科学依据（不自己编）===');
const meth = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/methodology.md', 'utf8');
['ACSM','Schoenfeld','Folland & Hawkes','CDC'].forEach(s =>
  assert(meth.includes(s), `科学原理引用「${s}」`));
assert(meth.includes('不虚构标准'), '诚实边界：不虚构标准');
assert(meth.includes('权威') || meth.includes('来源清单'), '来源清单存在');

console.log('=== 方法学：小白友好起步 ===');
assert(meth.includes('零基础起步') || meth.includes('起步路径'), '零基础起步章节');
assert(meth.includes('10 个干净的标准俯卧撑') && meth.includes('平板支撑 60 秒'), '4周毕业标准具体');
assert(meth.includes('五大基础动作模式'), '基础动作模式');
assert(meth.includes('每周 2–3 次'), '训练频率对小白友好');

console.log('=== 方法学：前置条件 ===');
assert(meth.includes('前置条件'), '前置条件章节');
['顺风旗','前水平','双力臂','单臂引体','俄挺'].forEach(a =>
  assert(meth.includes(a), `前置含「${a}」`));
assert(meth.includes('手腕准备') && meth.includes('2–4 周'), '手腕准备前置（俄挺）');

console.log('=== 方法学：科学达标标准 ===');
assert(meth.includes('3 组 × 8 次'), '次数类标准 3×8');
assert(meth.includes('10–15 秒'), '静态类标准 10–15秒');
assert(meth.includes('离心桥梁'), '离心桥梁');
assert(meth.includes('ISF 查无此组织') && meth.includes('撤销 ISF'), 'ISF已核查撤销(非引用)');
assert(meth.includes('海军陆战队') && meth.includes('国家学生体质'), '改用可核实官方标准');
assert(meth.includes('解锁逻辑') && meth.includes('变形留级'), '解锁5步含留级');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
