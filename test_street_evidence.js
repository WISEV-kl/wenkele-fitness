// 街健循证资料库门禁（specs/.../evidence/）
// [INPUT]: street-evidence.js / EVIDENCE.md / methodology.md
// [OUTPUT]: 证据可追溯 / 剔除清单完整 / ISF纠错 / 资料库UI接入
// [POS]: 资料库门禁（防不科学内容回流）
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const E = require('./street-evidence.js');
const evDoc = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/evidence/EVIDENCE.md','utf8');
const meth = fs.readFileSync('specs/2026-11-27-bodyweight-street-workout/methodology.md','utf8');
const ui = fs.readFileSync('street-ui.js','utf8');
const html = fs.readFileSync('app.html','utf8');

console.log('=== 1. 证据库结构 ===');
assert(E.VERSION === '2026-11-27', '版本日期');
assert(Object.keys(E.LEVELS).length === 4, 'L1-L4分级');
assert(E.INCLUDED.length >= 14, `纳入≥14条（${E.INCLUDED.length}）`);
assert(E.INCLUDED.filter(e => e.level === 'L1').length >= 8, 'L1≥8条');
E.INCLUDED.forEach(e => {
  assert(e.id && e.src && e.ref && e.finding && e.use, `${e.id} 字段完整`);
});

console.log('=== 2. 剔除清单（防回流）===');
assert(E.EXCLUDED.length >= 15, `剔除≥15条（${E.EXCLUDED.length}）`);
assert(E.EXCLUDED.filter(e => e.level === '🔴危险').length >= 4, '危险类≥4条');
E.EXCLUDED.forEach(e => {
  assert(e.claim && e.why && e.correct && e.ref, `剔除「${e.claim.slice(0,10)}」字段完整`);
});
['力竭','俄挺','颈后引体','局部减脂','乳酸','压个子'].forEach(k =>
  assert(E.EXCLUDED.some(e => e.claim.includes(k)), `剔除含「${k}」`));

console.log('=== 3. 查询功能 ===');
assert(E.isExcluded('每组必须练到力竭') !== null, '查力竭命中剔除');
assert(E.isExcluded('ISF官方标准') !== null, '查ISF命中剔除');
assert(E.isExcluded('随便一句无关的话') === null, '无关话不误判');
assert(E.byId('A1').src.includes('ACSM'), 'byId查询');
assert(E.byTopic('力量基准').length >= 2, 'byTopic查询');

console.log('=== 4. ISF纠错（关键）===');
assert(meth.includes('ISF 查无此组织'), 'methodology标注ISF查无此组织');
assert(meth.includes('撤销 ISF'), 'methodology撤销ISF引用');
assert(meth.includes('海军陆战队'), '改用USMC官方来源');
assert(evDoc.includes('查无此组织'), 'EVIDENCE记录纠错');
assert(!/来源：.*ISF 比赛标准/.test(meth), '无残留ISF作为来源');

console.log('=== 5. 冲突裁决与未找到 ===');
assert(E.VERDICTS.length >= 4, '冲突裁决≥4条');
assert(E.VERDICTS.some(v => v.topic.includes('次数区间')), '含8-12RM裁决');
assert(E.NOT_FOUND.length >= 5, '未找到来源≥5条');
assert(E.NOT_FOUND.some(n => n.includes('GTG')), '记录GTG无RCT');

console.log('=== 6. 资料库接入UI ===');
assert(html.includes('src="street-evidence.js"'), '脚本加载');
assert(ui.includes('data-st="evidence"'), '资料库Tab');
assert(ui.includes('_evidenceHTML'), '资料库视图渲染');
assert(ui.includes('E.stats()'), '显示统计');
assert(ui.includes('EXCLUDED.map'), '渲染剔除清单');
assert(ui.includes('VERDICTS.map'), '渲染冲突裁决');
assert(ui.includes('NOT_FOUND.map'), '渲染未找到清单');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
