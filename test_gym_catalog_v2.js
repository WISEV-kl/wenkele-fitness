/**
 * T-v2 门禁：细分器械库覆盖22动作 + 图片文件存在 + 分组完整
 * [INPUT]: data.js + gym-catalog-v2.js（vm 加载）+ gym-images/ 文件
 * [OUTPUT]: stdout，退出码 0=通过
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

const ctx = { console: { log(){}, warn(){} } };
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/data.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync(__dirname + '/gym-catalog-v2.js', 'utf8') + ';this.G = WenKeleGymCatalogV2;', ctx);
const G = ctx.G;

console.log('=== 器械分类 ===');
assert(G.ITEMS.length === 13, `13 类细分器械（实测 ${G.ITEMS.length}）`);
const keys = G.ITEMS.map(i => i.key);
assert(new Set(keys).size === keys.length, '器械 key 无重复');
const groups = G.grouped();
assert(Object.keys(groups).length >= 2, `按分组归类（${Object.keys(groups).join('/')}）`);
console.log('分组:', Object.keys(groups).map(g => g + '(' + groups[g].length + ')').join(' '));

console.log('\n=== 22 动作映射 ===');
const idx = G.buildActionIndex();
assert(idx.length === 22, `22 动作（实测 ${idx.length}）`);
const unmapped = idx.filter(a => !a.equipmentKey || !keys.includes(a.equipmentKey));
assert(unmapped.length === 0, `全部动作映射到有效器械 key（未映射: ${unmapped.map(a=>a.name).join(',')}）`);
// 原错误标注已纠正
const highPull = idx.find(a => a.name === '高位下拉');
assert(highPull && highPull.equipmentKey === 'latPulldown', '高位下拉已纠正为高位下拉机（原错标徒手）');
const sideRaise = idx.find(a => a.name === '侧平举');
assert(sideRaise && sideRaise.equipmentKey === 'dumbbell', '侧平举归哑铃（原错标徒手）');
console.log('映射样例: 杠铃卧推→' + idx.find(a=>a.name==='杠铃卧推').equipmentKey
  + ' 硬拉→' + idx.find(a=>a.name==='硬拉').equipmentKey);

console.log('\n=== 图片文件存在 ===');
let imgCount = 0;
G.ITEMS.forEach(it => {
  if (!it.image) return; // 徒手区无图
  const p = path.join(__dirname, 'gym-images', it.image);
  if (fs.existsSync(p)) imgCount++;
  else console.log('  FAIL: 缺图片', it.image);
});
assert(imgCount === 13, `13 张器械图存在（实测 ${imgCount}）`);
assert(G.imgUrl(G.ITEMS[0]).includes('sharecode='), '图片 URL 带 sharecode（平台鉴权必需）');

console.log('\n=== 按器械筛选 ===');
const benchActions = G.filterActions(['bench']);
assert(benchActions.length === 2, `卧推架→2动作（实测 ${benchActions.length}）`);
const cableActions = G.filterActions(['cable']);
assert(cableActions.length === 3, `龙门架→3动作（实测 ${cableActions.length}）`);

console.log('\n' + (fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
