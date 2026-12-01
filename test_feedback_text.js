// 训练感受留言+勾选联动门禁（specs 由 2026-12-01 哥需求驱动）
// [INPUT]: street-feedback.js / street-ui.js / streetworkout.js / app.html
// [OUTPUT]: 留言关键词→反馈映射 / 安全优先 / ui接入 / 长文本存储
// [POS]: 反馈解析门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const F = require('./street-feedback.js');
const ui = fs.readFileSync('street-ui.js','utf8');
const sw = fs.readFileSync('streetworkout.js','utf8');
const html = fs.readFileSync('app.html','utf8');

console.log('=== 1. 留言→反馈映射 ===');
assert(F.fromCheckin({note:'肩有点痛',feel:'easy',status:'done',doneActions:6,totalActions:6}).pain === true, '疼痛命中');
assert(F.fromCheckin({note:'昨晚熬夜没睡好',feel:'ok',status:'done',doneActions:6,totalActions:6}).lowSleep === true, '睡眠命中');
assert(F.fromCheckin({note:'一直卡在上不去',feel:'ok',status:'done',doneActions:6,totalActions:6}).noProgressWeeks === 2, '平台期命中');
assert(F.fromCheckin({note:'太累了撑不住',feel:'hard',status:'partial',doneActions:2,totalActions:6}).regress === true, '吃力退阶');
assert(F.fromCheckin({note:'今天很顺畅',feel:'easy',status:'done',doneActions:6,totalActions:6}).allDone === true, '轻松进阶');

console.log('=== 2. 安全优先 ===');
const mixed = F.fromCheckin({note:'很累但肩有点痛',feel:'easy',status:'done',doneActions:6,totalActions:6});
assert(mixed.pain === true && !mixed.allDone, '疼痛压过体感/勾选');
assert(F.hitWords('肩有点痛').includes('疼痛'), '命中词可见');
assert(F.hitWords('一直卡在上不去').includes('平台期'), '平台期命中词可见');

console.log('=== 3. 无留言→纯勾选体感 ===');
assert(F.fromCheckin({note:'',feel:'ok',status:'partial',doneActions:4,totalActions:6}).partial === true, '勾选 partial');
assert(F.fromCheckin({note:'',feel:'ok',status:'done',doneActions:6,totalActions:6}).allDone === true, '全勾 allDone');
assert(F.fromCheckin({note:'',feel:'hard',status:'done',doneActions:6,totalActions:6}).regress === true, '体感 hard');

console.log('=== 4. 动作名精简 ===');
assert(F.shortActionName('墙壁俯卧撑 Wall push-up') === '墙壁俯卧撑', '去英文别名');
assert(F.shortActionName('热身（手腕绕环/肩绕环）') === '热身活动', '热身简化');
assert(F.shortActionName('静态拉伸 + 泡沫轴') === '拉伸放松', '收操简化');

console.log('=== 5. UI接入 ===');
assert(html.includes('src="street-feedback.js"'), '脚本加载');
assert(ui.includes('id="stCkNote"') && ui.includes('<textarea'), '多行训练感受输入框');
assert(ui.includes('WenKeleStreetFeedback.fromCheckin'), '调用反馈映射');
assert(ui.includes('WenKeleStreetFeedback.hitWords'), '命中词显示');
assert(ui.includes('保存打卡并调整计划'), '按钮文案');
assert(ui.includes('st-ck-preview'), '联动说明');
assert(sw.includes("slice(0, 500)"), '感受存500字');

console.log('=== 6. 不回退 ===');
assert(ui.includes('data-day-checkin') && ui.includes('_nextPlanDay'), '打卡/折叠保留');
assert(ui.includes('data-bp=') && ui.includes('data-st="tree"'), '部位索引/技能树保留');
assert(ui.includes('st-feedback') && ui.includes('stFbSubmit'), '原单选反馈保留');

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
