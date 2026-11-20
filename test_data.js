// 临时逻辑测试脚本（构建验证用）
const fs = require('fs');
const vm = require('vm');
const ctx = {};
vm.createContext(ctx);
const src = fs.readFileSync('data.js', 'utf8') + '\n; this.__RESULT = FITNESS_DATA;';
vm.runInContext(src, ctx);
const FD = ctx.__RESULT;

const w = 70, h = 175, a = 28, g = 'male';
const bmi = w / Math.pow(h / 100, 2);
const bmrBase = 10 * w + 6.25 * h - 5 * a;
const bmr = g === 'male' ? bmrBase + 5 : bmrBase - 161;
const tdee = bmr * 1.55;
const target = tdee + 250;

console.log('BMI:', bmi.toFixed(1));
console.log('BMR:', Math.round(bmr), '| TDEE:', Math.round(tdee), '| 目标热量:', Math.round(target));
console.log('蛋白质:', Math.round(w * 1.6), '-', Math.round(w * 2.2), 'g | 脂肪:', Math.round(w * 0.8), 'g | 碳水:', Math.round((target - w * 1.6 * 4 - w * 0.8 * 9) / 4), 'g');

const cat = FD.assessment.bmiRanges.find(r => bmi >= r.min && bmi < r.max);
console.log('BMI分类:', cat.label, '|', cat.advice);

const sys = FD.trainingSystems.muscle.novice;
console.log('体系:', sys.split, '|', sys.frequency);
console.log('动作:', FD.exerciseLibrary.chest.home[0].name, FD.exerciseLibrary.chest.home[0].sets, FD.exerciseLibrary.chest.home[0].reps);
console.log('替换表:', FD.exerciseSubstitutes.length, '条 | 安全项:', FD.safety.length, '条');

// 验证所有训练体系关键字段完整
const systems = FD.trainingSystems;
let ok = true;
for (const [goal, levels] of Object.entries(systems)) {
  for (const [lv, sys2] of Object.entries(levels)) {
    if (!sys2.split || !sys2.frequency || !Array.isArray(sys2.schedule) || sys2.schedule.length === 0) {
      console.log('MISSING FIELD:', goal, lv); ok = false;
    }
  }
}
// 验证动作库所有条目有完整字段
for (const [group, lib] of Object.entries(FD.exerciseLibrary)) {
  for (const loc of ['home', 'gym']) {
    if (!lib[loc]) continue;
    for (const ex of lib[loc]) {
      if (!ex.name || !ex.sets || !ex.reps || !ex.rest || !ex.cue || !ex.progress) {
        console.log('EX MISSING:', group, loc, ex.name); ok = false;
      }
    }
  }
}
console.log(ok ? 'DATA INTEGRITY OK' : 'DATA INTEGRITY FAILED');
// 门禁必须真实失败：否则全量测试脚本把损坏数据误判为通过（CI 假阳性）
if (!ok) process.exit(1);
