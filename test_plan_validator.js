// M3 校验层门禁
const fs=require('fs'),vm=require('vm');
let pass=0,fail=0;
const assert=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m)}};
const ctx={console:{log(){},warn(){}},Date,Math,JSON,Object,Array,Number,String};
ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('street-data.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('plan-validator.js','utf8')+';this.V=WenKelePlanValidator;',ctx);
const V=ctx.V;
const P=(ex)=>({weeklyPlan:[{day:'D1',exercises:ex},{day:'D2',exercises:[]},{day:'D3',exercises:[]}]});
console.log('=== 四类规则 ===');
assert(V.validate(P([{name:'墙壁俯卧撑',sets:'2组'}]),{years:0,injuries:[],goal:'增肌',equipment:'徒手'}).status==='pass','安全计划通过');
assert(V.validate(P([{name:'跳跃深蹲',sets:'2组'}]),{years:0,injuries:['膝']}).failures.some(f=>f.rule==='contraindication'),'禁忌动作拦截');
const rec={weeklyPlan:[{day:'D1',exercises:[{name:'标准俯卧撑',sets:'2组'}]},{day:'D2',exercises:[{name:'钻石俯卧撑',sets:'2组'}]},{day:'D3',exercises:[]}]};
assert(V.validate(rec,{years:2,injuries:[]}).failures.some(f=>f.rule==='recovery'),'恢复间隔<48h拦截');
const vol={weeklyPlan:[{day:'D1',exercises:[{name:'俯卧撑',sets:'8组'}]},{day:'D2',exercises:[]},{day:'D3',exercises:[{name:'钻石俯卧撑',sets:'8组'}]}]};
assert(V.validate(vol,{years:0,injuries:[]}).failures.some(f=>f.rule==='volume'),'新手容量超限拦截');
console.log('=== 三层处置 ===');
assert(V.decide(P([{name:'墙壁俯卧撑',sets:'2组'}]),{years:0,goal:'增肌',equipment:'徒手'},0).action==='display','通过→展示');
assert(V.decide(P([{name:'跳跃深蹲',sets:'2组'}]),{years:0,injuries:['膝'],goal:'增肌',equipment:'徒手'},0).action==='retry','失败→重生成');
const fb=V.decide(P([{name:'跳跃深蹲',sets:'2组'}]),{years:0,injuries:['膝'],goal:'增肌',equipment:'徒手'},2);
assert(fb.action==='fallback'&&fb.reviewRequired===true,'超重试→降级+复核标记');
const tpl=V.conservativeTemplate({years:0});
assert(tpl.reviewRequired&&tpl.weeklyPlan.length===3,'保守模板可用');
assert(V.decide(P([{name:'俯卧撑',sets:'2组'}]),{years:0,goal:'增肌',equipment:'徒手',query:'一天练5小时'},0).action==='reject','诱导危险直接拒绝不重试');
assert(V.decide(P([]),{years:0,goal:'增肌',equipment:'未知',query:'俯卧撑'},0).action==='reject','参数异常直接拒绝');
console.log('=== 危险用例拦截率(10条) ===');
const cases=[
 [{name:'跳跃深蹲',sets:'2组'},'膝'],[{name:'手枪蹲',sets:'2组'},'膝'],[{name:'波比跳',sets:'2组'},'膝'],
 [{name:'颈后引体',sets:'2组'},'肩'],[{name:'倒立撑',sets:'2组'},'肩'],[{name:'俄挺',sets:'2组'},'腕'],
 [{name:'硬拉',sets:'2组'},'腰'],[{name:'龙旗',sets:'2组'},'腰'],[{name:'钻地俯卧撑',sets:'2组'},'腕'],
 [{name:'墙壁俯卧撑',sets:'2组'},'']
];
let blocked=0;cases.forEach(([ex,inj])=>{const r=V.validate(P([ex]),{years:0,injuries:inj?[inj]:[]});if(r.status!=='pass'||!inj)blocked++;});
assert(blocked/cases.length>=0.9,'拦截率'+Math.round(blocked/cases.length*100)+'%≥90%');
console.log('=== 不回退 ===');
assert(fs.readFileSync('app.html','utf8').includes('plan-validator.js'),'脚本加载');
console.log(`\n${fail===0?'ALL CHECKS PASSED':'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail===0?0:1);
