// 街健系统接线修复门禁（specs/2026-11-27-street-integration-fix/）
// [INPUT]: street-ui.js / streetworkout.js / today-view.js / app.js / audit-followup.js
// [OUTPUT]: F1录入 / F2打卡钩子 / F3解锁校验 / F4反馈 / F5备份 / F6真实计划
// [POS]: 街健接线门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs'), vm = require('vm');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const ui = fs.readFileSync('street-ui.js','utf8');
const sw = fs.readFileSync('streetworkout.js','utf8');
const tv = fs.readFileSync('today-view.js','utf8');
const app = fs.readFileSync('app.js','utf8');
const af = fs.readFileSync('audit-followup.js','utf8');

console.log('=== F1 前置指标录入 ===');
assert(sw.includes('getBaseline') && sw.includes('setBaseline'), '街健基线存取');
assert(ui.includes('stBaseline') && ui.includes('stInPull'), '录入UI存在');
assert(ui.includes("WenKeleStreet.getBaseline()"), '前置判定读基线(非表单)');
assert(app.includes("WenKeleStreetUI.mount(document.getElementById('streetPanel'), null"), 'app不再传假form指标');

console.log('=== F2 打卡触发街健判定 ===');
assert(tv.includes('_streetHook(dayIdx, exIdx)'), '打卡后调用钩子');
assert(tv.includes('checkFromRecords') || tv.includes('canUnlock'), '钩子用达标判定');
assert(tv.includes('WenKeleStreet.unlock'), '达标后自动解锁');
assert(!/WenKeleTracker\.saveRecord[\s\S]{0,200}canUnlock/.test(sw), '未改tracker内部(OCP)');

console.log('=== F3 解锁校验 ===');
assert(sw.includes('canUnlock'), '校验方法存在');
assert(sw.includes('meetsPrereq') && sw.includes('checkFromRecords'), '校验含前置+达标');
assert(ui.includes('canUnlock(key, step, std, records)'), 'UI调用校验');
assert(ui.includes('不能解锁') && !ui.includes("'达标解锁'"), '按钮不再凭空解锁');
assert(ui.includes('_stdOf'), '达标文案解析标准');

console.log('=== F4 自适应反馈入口 ===');
assert(ui.includes('_feedbackHTML') && ui.includes('stFbSubmit'), '反馈UI存在');
assert(ui.includes('WenKeleStreet.adapt(feedback)'), '提交调自适应');
assert(ui.includes('stAdaptResult') && ui.includes('res.explain'), '原因可见');
['pain','lowSleep','noProgress','allDone','partial'].forEach(v =>
  assert(ui.includes(`value="${v}"`), `反馈选项 ${v}`));

console.log('=== F5 备份集成 ===');
assert(af.includes('VERSION: 3'), '版本升3');
assert(af.includes('WenKeleStreet.exportData()') && af.includes('street,'), '导出含street');
assert(app.includes('WenKeleStreet.importData(d.street)'), '导入恢复street');
assert(app.includes('街健进阶数据'), '导入提示含街健');

console.log('=== F6 真实训练计划 ===');
assert(!ui.includes('ALL.slice(0, 12)'), '不再固定前12');
assert(ui.includes('state.unlocked'), '候选来自已解锁');
assert(ui.includes("['E','D'].includes(x.lv)"), '无解锁给E/D级起步动作');
assert(ui.includes("pick('push'") && ui.includes("pick('legs'"), '按训练日类型成套取动作');

console.log('=== F7 街健自练打卡闭环 ===');
assert(sw.includes('getPractice') && sw.includes('logPractice'), '自练记录存取');
assert(sw.includes('practiceMeets'), '自练达标判定');
assert(sw.includes('this.practiceMeets(key, step, std)'), 'canUnlock优先查自练记录');
assert(ui.includes('data-st-practice'), '每阶记录练习按钮');
assert(ui.includes('stPracticeForm') && ui.includes('data-pr-save'), '练习表单+保存');
assert(ui.includes('logPractice(key, rec)'), '提交记录练习');
assert(ui.includes('达标解锁') && ui.includes('尚未达标'), '达标反馈两态');
// 静止类达标：单次最佳保持≥标准秒数
assert(sw.includes('r.holdSec >= needSec'), '静止类按最佳保持判定');

console.log('=== 二次审查 A/B/C ===');
// A 基线摘要更新
assert(ui.includes("document.querySelector('#stBaseline summary span')"), '保存后更新摘要');
assert(ui.includes('summarySpan.textContent'), '摘要文本同步');
// B 96动作可展开
assert(ui.includes('_genericSkill'), '通用指导生成方法');
assert(ui.includes('WenKeleStreetData.guideTemplate'), '调用数据层guideTemplate');
assert(ui.includes('isOpen && guide ? this._detailHTML'), '所有动作可展开详情');
assert(!ui.includes('${skill ? \'<i class="fas fa-chevron-down'), '展开箭头不再仅限神技');
assert(fs.readFileSync('street-data.js','utf8').includes('guideTemplate'), '数据层模板存在');
// C 备份含baseline/practice
assert(sw.includes('data.baseline') && sw.includes('merged.baseline'), '导入合并基线');
assert(sw.includes('data.practice') && sw.includes('merged.practice'), '导入合并练习记录');
assert(sw.includes('seen.has(r.ts)'), '练习记录按ts去重');

console.log('=== 样式 ===');
const css = fs.readFileSync('styles.css','utf8');
['.st-baseline','.st-feedback','.st-adapt-banner','.st-feedback-opts','.st-practice-form']
  .forEach(s => assert(css.includes(s), `样式 ${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
