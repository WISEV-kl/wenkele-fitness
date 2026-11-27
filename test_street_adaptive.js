// 恢复感知自适应层门禁（specs/2026-11-27-bodyweight-street-workout T1.5）
// [INPUT]: street-adaptive.js / methodology.md §8
// [OUTPUT]: 恢复窗口有据 / 直臂技能96h / 排期避同肌群 / 六档自适应 / 原因可见
// [POS]: 自适应训练门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const A = require('./street-adaptive.js');
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

console.log('=== 1. 恢复窗口科学数据（methodology §8.1）===');
assert(A.RECOVERY.small.hours === 48, '小肌群48h');
assert(A.RECOVERY.chest.hours === 48 && A.RECOVERY.big.hours === 72, '胸48h/大肌群72h');
assert(A.RECOVERY.hamstring.hours === 96, '腘绳/臀/竖脊96h');
assert(A.RECOVERY.cns.hours === 72 && A.RECOVERY.tendon.hours === 96, 'CNS72h/肌腱96h');
assert(A.MPS.trainedHours === 48 && A.MPS.beginnerHours === 72, 'MPS窗口(Burd 2010)');

console.log('=== 2. 动作恢复查询 ===');
assert(A.recoveryFor({cat:'pull'}).hours === 48, '拉类48h');
assert(A.recoveryFor({cat:'pull',key:'front-lever'}).hours === 96, '前水平直臂→96h');
assert(A.recoveryFor({cat:'push',key:'planche'}).hours === 96, '俄挺直臂→96h');
assert(A.recoveryFor({cat:'core'}).hours === 48, '核心48h');
assert(A.recoveryFor({cat:'legs'}).hours === 48, '腿(股四)48h');

console.log('=== 3. 恢复判定与下次时间 ===');
const now = 1000000000000;
assert(A.isRecovered({cat:'push'}, now - 24*3600000, now) === false, '24h未恢复');
assert(A.isRecovered({cat:'push'}, now - 72*3600000, now) === true, '72h已恢复');
assert(A.isRecovered({cat:'pull',key:'front-lever'}, now - 72*3600000, now) === false, '前水平72h仍未恢复(需96h)');
assert(A.nextAvailable({cat:'push'}, now, now) === now + 48*3600000, '下次可练=+48h');

console.log('=== 4. 自适应六档判定 ===');
assert(A.decide({pain:true}).key === 'pain', '疼痛→停止(最高优先)');
assert(A.decide({pain:true,allDone:true}).key === 'pain', '疼痛覆盖达标');
assert(A.decide({lowSleep:true}).key === 'low-sleep', '睡眠差→减量');
assert(A.decide({noProgressWeeks:2}).key === 'no-progress', '2周无进步→改计划');
assert(A.decide({allDone:true}).key === 'advance', '全达标→进阶');
assert(A.decide({partial:true}).key === 'maintain', '部分达标→维持');
assert(A.decide({}).key === 'regress', '默认未达标→退阶');
assert(A.ADJUST_RULES.length === 6, '六档规则齐全');

console.log('=== 5. 调整原因可见 ===');
const ex = A.explain(A.decide({allDone:true}), {allDone:true});
assert(ex.includes('全部达标') && ex.includes('进阶'), '原因含因果');
assert(ex.includes('Meridian'), '原因含来源');
const exPain = A.explain(A.decide({pain:true}), {pain:true});
assert(exPain.includes('疼痛') && exPain.includes('停止'), '疼痛原因说明');

console.log('=== 6. 排期避同肌群 ===');
const acts = [
  {cat:'push',n:'俯卧撑'},{cat:'push',n:'钻石撑'},{cat:'pull',n:'引体'},
  {cat:'pull',n:'划船'},{cat:'core',n:'平板'},{cat:'legs',n:'深蹲'}
];
const sch = A.schedule(acts, {days:3});
assert(sch.days.length === 3, '3个训练日');
const allActions = sch.days.flatMap(d => d.actions);
assert(allActions.length === 6, '6动作全排入');
sch.days.forEach((d,i) => {
  const uniq = new Set(d.actions.map(a=>a.cat));
  assert(uniq.size === d.actions.length, `第${i+1}日无同肌群冲突`);
});
assert(sch.deloadWeek === 8, '减载周8周');
assert(sch.note.includes('不酸'), '提示不酸≠恢复(ACSM)');

console.log('=== 7. 规格同源（不自己编）===');
const m = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/methodology.md','utf8');
assert(m.includes('ACSM 2026') && m.includes('Burd'), '方法学含权威来源');
assert(m.includes('48 小时') && m.includes('72–96'), '方法学含恢复窗口');
assert(m.includes('酸痛不是可靠恢复指标'), '方法学含酸痛提示');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
