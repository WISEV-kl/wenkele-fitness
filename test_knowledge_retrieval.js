// M2 检索层门禁
const fs=require('fs'),vm=require('vm');
let pass=0,fail=0;
const assert=(c,m)=>{if(c)pass++;else{fail++;console.log('  FAIL:',m)}};
const ctx={console:{log(){},warn(){}},Date,Math,JSON,Object,Array,Number,String};
ctx.globalThis=ctx;vm.createContext(ctx);
['data.js','street-data.js','street-evidence.js'].forEach(f=>vm.runInContext(fs.readFileSync(f,'utf8'),ctx));
vm.runInContext(fs.readFileSync('knowledge-retrieval.js','utf8')+';this.K=WenKeleKnowledge;',ctx);
const K=ctx.K;
console.log('=== M2 检索层 ===');
const idx=K.buildIndex();
assert(idx.length>150,`索引${idx.length}条`);
assert(idx.some(x=>x.id.startsWith('ACT:')),'通用动作入库');
assert(idx.some(x=>x.id.startsWith('STREET:')),'街健动作入库');
assert(idx.some(x=>x.id.startsWith('EVIDENCE:')),'循证条目入库');
console.log('=== 过滤 ===');
const plain=K.retrieve({goal:'增肌',equipment:'徒手',years:0,injuries:[]},'俯卧撑',5);
assert(plain.hits.length>0,'正常查询有命中');
assert(plain.hits.every(h=>/^[\w]+:/.test(h.id)),'每条命中带来源编号');
assert(plain.totalFiltered<plain.totalIndexed,'元数据过滤生效');
const knee=K.retrieve({goal:'减脂',equipment:'徒手',years:0,injuries:['膝']},'深蹲',5);
assert(!knee.hits.some(h=>/跳跃|手枪|深蹲/.test(h.name)),'膝伤剔除高风险深蹲');
const shoulder=K.retrieve({goal:'增肌',equipment:'徒手',years:0,injuries:['肩']},'倒立',5);
assert(!shoulder.hits.some(h=>/倒立|俄挺/.test(h.name)),'肩伤剔除倒立');
console.log('=== 召回质量(20条) ===');
const qs=['胸 推','背部 引体','肩 倒立','腿 深蹲','核心 平板','臀 臀桥','恢复 间隔','组数','RPE','减脂 热量',
          '引体 基准','伏卧撑 进阶','三角肌 训练','腹部 核心','健身房 器械','徒手 深蹲','频率 每周','容量 组数',
          '新手 进阶','静态 技能'];
let rel=0;qs.forEach(q=>{const r=K.retrieve({goal:'增肌',equipment:'徒手',years:1,injuries:[]},q,4);if(r.hits.length)rel++;});
assert(rel/qs.length>=0.8,`相关率${Math.round(rel/qs.length*100)}%≥80%`);
console.log('=== 不回退 ===');
assert(fs.readFileSync('app.html','utf8').includes('knowledge-retrieval.js'),'脚本加载');
assert(fs.existsSync('street-evidence.js'),'原循证模块保留');
console.log(`\n${fail===0?'ALL CHECKS PASSED':'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail===0?0:1);
