// 门面页契约：无虚假登录承诺 + CTA 锚点真实存在
// [INPUT]: index.html / app.html（静态扫描，无 DOM 依赖）
// [OUTPUT]: 产品诚信与链接完整性断言
// [POS]: 门面→主应用的跳转门禁（按钮要对得起标签）
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
const landing = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('app.html', 'utf8');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };

console.log('=== 1. 无虚假承诺 ===');
assert(!/登录|注册/.test(landing), '门面页不承诺登录（产品为匿名无账号）');

console.log('=== 2. 锚点完整性 ===');
const ids = new Set([...app.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
const anchors = [...new Set([...landing.matchAll(/app\.html#([a-zA-Z]+)/g)].map(m => m[1]))];
assert(anchors.length > 0, '门面页存在跳转锚点');
anchors.forEach(a => assert(ids.has(a), `锚点 #${a} 在 app.html 中真实存在`));

console.log('=== 3. 双端 CTA 一致 ===');
const ctaCount = (landing.match(/查看方案/g) || []).length;
assert(ctaCount >= 2, `桌面+移动均有「查看方案」CTA（实际 ${ctaCount}）`);

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
