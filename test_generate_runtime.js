// generate() 真实运行时门禁（UF-5/8/13 回归）
// [INPUT]: app.js 全脚本链 + 最小DOM桩
// [OUTPUT]: 首次生成/重新生成不抛异常；正常输入不误降级
// [POS]: 生成链路运行时门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs=require('fs'),vm=require('vm');
let pass=0,fail=0;
const assert=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m)}};
function mk(){return{id:'',style:{cssText:''},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},innerHTML:'',textContent:'',value:'',checked:false,hidden:false,addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},appendChild(){},scrollIntoView(){},focus(){},getBoundingClientRect(){return{top:0,height:100}},setAttribute(){},getAttribute(){return null},remove(){}}}
const els={},get=id=>els[id]||(els[id]=mk());
const LS={_s:{},getItem(k){return this._s[k]??null},setItem(k,v){this._s[k]=String(v)},removeItem(k){delete this._s[k]}};
const ctx={console:{log(){},warn(){},error(){}},Date,Math,JSON,Object,Array,Number,String,Boolean,parseInt,parseFloat,isFinite,localStorage:LS,sessionStorage:LS,showToast(){},setTimeout(){},clearTimeout(){},scrollTo(){},requestAnimationFrame(f){f&&f()},document:{getElementById:get,querySelector(){return null},querySelectorAll(){return[]},addEventListener(){},createElement:mk,body:mk(),documentElement:mk()},window:{scrollTo(){}},navigator:{userAgent:'node'},location:{hash:''}};
ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
const files=['data.js','db.js','tracker.js','bodylog.js','street-data.js','street-bodyparts.js','street-feedback.js','street-evidence.js','knowledge-retrieval.js','plan-validator.js','eval-suite.js','street-adaptive.js','street-tree.js','ability.js','ability-report.js','training-focus.js','body-goal.js','ai-runtime.js','ai-grounding.js','ai-templates.js','ai-feedback.js','ai-coach.js','app.js'];
vm.runInContext(files.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n')+'\n;this.__App=FitnessApp;',ctx);
const A=ctx.__App;
A.state=A.state||{form:{},step:0};
A.state.form={heightCm:175,weightKg:70,age:28,gender:'male',experience:'novice',goal:'muscle',trainingFocus:'general',scenario:'home',daysPerWeek:3,activity:'1.55',specialCondition:'none'};
console.log('=== 生成链路运行时 ===');
let r1,r2;
try{A.generate();r1=A.state.currentResult;assert(!!r1,'首次生成产出result')}
catch(e){fail++;console.log('  FAIL: 首次生成抛异常',e.message)}
try{A.regenerate();r2=A.state.currentResult;assert(!!r2,'重新生成产出result')}
catch(e){fail++;console.log('  FAIL: 重新生成抛异常',e.message)}
console.log('=== 误降级检查（周一三五不误判为间隔不足）===');
assert(r1&&r1.validation&&r1.validation.status==='pass',`正常输入通过校验(${r1&&r1.validation&&r1.validation.status})`);
assert(r1&&r1.weeklyPlan&&r1.weeklyPlan.length===3,'3天计划');
assert(r1&&r1.weeklyPlan.flatMap(d=>d.exercises).length>0,'有动作（未被降级为空/模板）');
assert(r1&&r1.retrieval&&r1.retrieval.hits.length>0,'检索明细有命中');
console.log('=== 默认视图 ===');
assert(fs.readFileSync('app.js','utf8').includes("switchView('today')"),'默认今日训练');
assert(!fs.readFileSync('app.js','utf8').includes("switchView('street')"),'无街健默认残留');
console.log(`\n${fail===0?'ALL CHECKS PASSED':'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail===0?0:1);
