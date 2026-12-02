// 技能树路径化 + 训练计划整套化门禁（specs/2026-11-27-skill-tree-plan-redesign/）
// [INPUT]: street-ui.js / street-adaptive.js / street-data.js / streetworkout.js
// [OUTPUT]: 5条路径树 / 33节点铺垫链 / 每天整套动作+组数次数 / 解锁预估有据
// [POS]: 路径树与课表门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const ui = fs.readFileSync('street-ui.js','utf8');
const ad = fs.readFileSync('street-adaptive.js','utf8');
const sw = fs.readFileSync('streetworkout.js','utf8');
const sd = fs.readFileSync('street-data.js','utf8');

console.log('=== 1. 阶梯节点状态（铺垫链）===');
assert(sw.includes('stepStatus'), '阶梯状态方法');
assert(sw.includes("return unlocked.includes(step - 1) ? 'current' : 'locked'"), '前一阶解锁才能挑战下一阶');
assert(sw.includes('prereqText'), '前置关系文案');
assert(sw.includes('需先标准完成第'), '铺垫关系文案');

console.log('=== 2. 解锁时间预估表（有据）===');
assert(sd.includes('TIMELINE'), '时间线数据');
assert(sd.includes('6–18 个月') && sd.includes('18 个月–4 年'), '前水平/俄挺时间来自调研');
assert(sd.includes('Calitracker') && sd.includes('Gymnase Tips'), '时间来源');
assert(ui.includes('_unlockForecastHTML'), '预估视图');
assert(ui.includes('个体差异大'), '标注个体差异');
assert(ui.includes('_weeksFromText'), '剩余阶数推算');

console.log('=== 3. 路径树渲染（非分级罗列）===');
assert(ui.includes('_pathHTML') && ui.includes('_pathOrder'), '路径渲染');
assert(ui.includes("_pathOrder() {\n    return ['muscle-up','human-flag','front-lever','one-arm-pullup','planche']"), '5条路径从易到难');
assert(ui.includes('st-tree') && ui.includes('st-node-'), '树节点结构');
assert(ui.includes('铺垫：先标准完成第'), '节点显示铺垫关系');
assert(ui.includes('${v.total} 个动作全在树上'), '114动作全在树上（v2树状图）');
assert(ui.includes('data-st-node'), '节点展开绑定');

console.log('=== 4. 整套训练课（组数/次数/休息/动作数）===');
assert(ad.includes('SESSION:'), '整套课配置');
assert(ad.includes('mainSets: 3') && ad.includes("mainReps: '8–12'"), '3组×8-12次');
assert(ad.includes("mainRest: '60–90 秒'"), '组间休息');
assert(ad.includes('buildSession'), '整套课生成器');
assert(ad.includes("phase: '热身'") && ad.includes("phase: '收操'"), '含热身收操');
assert(ad.includes("phase = i < main.length ? '主项'"), '主项/辅助/核心顺序');
assert(ui.includes('训练日 ${d.day} · ${d.name}'), '每天有类型名称');
assert(ui.includes('${sess.duration} · ${sess.totalActions} 个动作'), '每天时长+动作数');
assert(ui.includes('依据：${sess.src}'), '课表依据可见');
assert(ui.includes("pick('push', 3)") && ui.includes("pick('legs', 3)"), '每天取3个动作保整套');

console.log('=== 5. 科学来源可追溯 ===');
assert(ad.includes('ACSM 2026(A1)') && ad.includes('全民健身指南(D2)'), '课表引证据库ID');
assert(ui.includes('个体差异大'), '不制造焦虑');
assert(/evidence\/EVIDENCE|ACSM|methodology/.test(ad), '课表数字有出处（非凭空）');

console.log('=== 6. 测试同步 ===');
const t = fs.readFileSync('test_today_view.js','utf8');
assert(t.includes('默认今日训练Tab')||t.includes('默认今日训练'), '默认今日训练断言(哥12-02改)');
const ti = fs.readFileSync('test_street_integration.js','utf8');
assert(ti.includes("['E','D'].includes(x.lv)"), '候选断言同步');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
