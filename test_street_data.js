// 街健动作数据层门禁（specs/2026-11-27-bodyweight-street-workout T1）
// [INPUT]: street-data.js / exercise-catalog.md
// [OUTPUT]: 114动作全量 / 六大类 / E-S分布 / 五大神技详细阶梯+6段指导 / 无虚构
// [POS]: 街健数据层门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const D = require('./street-data.js');
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

console.log('=== 1. 动作全集完整性 ===');
assert(D.ALL.length === 114, `114 动作，实际 ${D.ALL.length}`);
const byCat = {}, byLv = {};
D.ALL.forEach(a => { byCat[a.cat] = (byCat[a.cat] || 0) + 1; byLv[a.lv] = (byLv[a.lv] || 0) + 1; });
['push','pull','core','balance','legs','fullbody'].forEach(c =>
  assert(byCat[c] > 0, `类别 ${c} 有动作（${byCat[c]}）`));
assert(byLv.E === 28 && byLv.D === 15 && byLv.C === 12, 'E28/D15/C12');
assert(byLv.B === 14 && byLv.A === 30 && byLv.S === 15, 'B14/A30/S15');

console.log('=== 2. 核心技能详细数据（五大神技）===');
['front-lever','planche','muscle-up','human-flag','one-arm-pullup'].forEach(k =>
  assert(D.SKILLS[k], `技能 ${k} 存在`));
Object.values(D.SKILLS).forEach(s => {
  assert(s.god === true, `${s.name} 标记为神技`);
  assert(s.prereq && s.src, `${s.name} 有前置+来源`);
  assert(s.steps.length >= 5, `${s.name} 阶梯≥5步（${s.steps.length}）`);
  s.steps.forEach((st, i) => assert(st.n && st.std && st.tip, `${s.name} 第${i + 1}步完整`));
  ['prep','start','motion','breath','errors','unlock'].forEach(g =>
    assert(s.guide[g], `${s.name} 指导含${g}`));
});

console.log('=== 3. 点名动作细化到秒 ===');
assert(D.SKILLS['front-lever'].steps.length === 7, '前水平 7 阶');
assert(D.SKILLS['planche'].steps.length === 8, '俄挺 8 阶');
assert(/3\s*秒/.test(D.SKILLS['front-lever'].steps[6].std), '前水平完整版3秒解锁');
assert(/3\s*秒/.test(D.SKILLS['planche'].steps[7].std), '俄挺完整版3秒解锁');
assert(D.SKILLS['planche'].guide.prep.includes('2-4 周'), '俄挺手腕准备2-4周');

console.log('=== 4. 科学标准不虚构（有出处）===');
assert(D.SKILLS['front-lever'].src.includes('GXMMAT'), '前水平来源GXMMAT');
assert(D.SKILLS['planche'].src.includes('GainStrong'), '俄挺来源GainStrong');
assert(D.SKILLS['muscle-up'].src.includes('赛普健身'), '双力臂来源赛普健身');
const t = D.guideTemplate('测试动作', 'B', 'push');
['prep','start','motion','breath','errors','unlock'].forEach(g =>
  assert(t[g], `通用模板含${g}`));
assert(t.unlock.includes('3组×8') && t.motion.includes('10-15 秒'), '通用模板用科学标准');

console.log('=== 5. 与目录同源 ===');
const cat = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/exercise-catalog.md','utf8');
['墙壁俯卧撑','单臂引体','顺风旗','俄式挺身','龙旗','人体旗帜'].forEach(n =>
  assert(cat.includes(n), `目录含「${n}」`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
