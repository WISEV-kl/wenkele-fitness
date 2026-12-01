// 训练计划打卡门禁（specs/2026-12-01-plan-checkin/）
// [INPUT]: streetworkout.js / street-ui.js / styles.css
// [OUTPUT]: 打卡持久化 / 连续天数 / 计划页打卡按钮+勾选+历史
// [POS]: 打卡门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const sw = fs.readFileSync('streetworkout.js','utf8');
const ui = fs.readFileSync('street-ui.js','utf8');
const css = fs.readFileSync('styles.css','utf8');

console.log('=== 1. 打卡数据层 ===');
assert(sw.includes('getPlanCheckins'), '读取打卡');
assert(sw.includes('logPlanCheckin'), '记录打卡');
assert(sw.includes('planCheckins'), '独立字段不覆盖practice');
assert(sw.includes('checkinStreak'), '连续天数');
assert(sw.includes('this._write(st)'), '复用持久化');
assert(sw.includes('st.planCheckins.length > 100'), 'FIFO上限防膨胀');

console.log('=== 2. 数据层实测 ===');
const LS = { _s:{}, getItem(k){return this._s[k]??null}, setItem(k,v){this._s[k]=String(v)} };
const ctx = { console:{log(){},warn(){}}, Date, Math, JSON, Object, Array, Number, String, localStorage:LS };
ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(sw + ';this.S=WenKeleStreet;', ctx);
const S = ctx.S;
assert(S.getPlanCheckins().length === 0, '初始0条');
assert(S.checkinStreak() === 0, '初始连续0天');
S.logPlanCheckin({day:1,status:'done',feel:'ok',doneActions:6,totalActions:6,note:'测试'});
assert(S.getPlanCheckins().length === 1, '打卡后1条');
assert(S.checkinStreak() === 1, '连续1天（时区修复验证）');
assert(S.getPlanCheckins()[0].status === 'done', '状态保存');
assert(S.getPlanCheckins()[0].note === '测试', '备注保存');
assert((S.exportData().planCheckins || []).length === 1, '导出含打卡');
S.logPlanCheckin({day:2,status:'partial',feel:'hard',doneActions:3,totalActions:6});
assert(S.getPlanCheckins().length === 2, '第二条');
assert(S.getPlanCheckins()[0].day === 2, '新记录在前');

console.log('=== 3. 计划页打卡UI ===');
assert(ui.includes('data-day-checkin='), '每训练日打卡按钮');
assert(ui.includes('<details class="st-plan-day') && ui.includes('st-plan-day-summary'), '按天折叠');
assert(ui.includes('_nextPlanDay'), '当天推算方法');
assert(ui.includes('${isToday ? \'open\' : \'\'}') || ui.includes('isToday ? \'open\''), '仅当天展开');
assert(ui.includes('data-sess-check='), '动作勾选');
assert(ui.includes('data-ck-save='), '保存打卡');
assert(ui.includes('stDayCheckinForm'), '打卡表单容器');
assert(ui.includes('_checkinHistoryHTML'), '打卡历史方法');
assert(ui.includes('连续 <b>${streak}</b> 天'), '连续天数显示');
assert(ui.includes('累计打卡 <b>${checkins.length}</b> 次'), '累计次数');
assert(ui.includes('st-checkin-badge'), '历史状态徽章');
assert(ui.includes('全部完成') && ui.includes('部分完成') && ui.includes('今天没练'), '三种完成状态');
assert(ui.includes('轻松') && ui.includes('适中') && ui.includes('吃力'), '三档体感');

console.log('=== 4. 不回退 ===');
assert(ui.includes('data-st="bodypart"') && ui.includes('data-st="tree"'), '部位索引/技能树保留');
assert(ui.includes('data-st-practice'), '技能练习打卡保留');
['.st-plan-checkin-stat','.st-session-check','.st-day-checkin','.st-checkin-history']
  .forEach(s => assert(css.includes(s), `样式${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
