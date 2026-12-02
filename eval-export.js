/**
 * [INPUT]: eval-suite.js 及其依赖（浏览器全局模块）
 * [OUTPUT]: stdout 输出评测结果 JSON（供 sql-verify.py 入库）
 * [POS]: 评测数据导出桥；不改动任何评测逻辑
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-02：补 SQL 加分项——让 SQL 查询真实评测数据而非玩具数据。
 * 运行：node eval-export.js > /tmp/eval.json
 */

const fs = require('fs');
const vm = require('vm');
const path = require('path');

// 加载浏览器全局模块（与 test_generate_runtime.js 同一范式）
const stubEl = () => ({
  style: { cssText: '' }, dataset: {},
  classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
  innerHTML: '', textContent: '', value: '', checked: false, hidden: false,
  addEventListener(){}, querySelectorAll(){ return []; }, querySelector(){ return null; },
  appendChild(){}, scrollIntoView(){}, focus(){}, setAttribute(){}, getAttribute(){ return null; }, remove(){},
  getBoundingClientRect(){ return { top: 0, height: 100 }; }
});
const ctx = {
  console: { log(){}, warn(){}, error(){} },
  Date, Math, JSON, Object, Array, Number, String, Boolean,
  parseInt, parseFloat, isFinite,
  setTimeout(){}, clearTimeout(){}, scrollTo(){},
  localStorage: { getItem(){ return null; }, setItem(){}, removeItem(){} },
  showToast(){},
  document: {
    getElementById: stubEl, querySelector(){ return null; }, querySelectorAll(){ return []; },
    addEventListener(){}, createElement: stubEl, body: stubEl(), documentElement: stubEl()
  },
  window: { scrollTo(){} }, navigator: { userAgent: 'node' }, location: { hash: '' }
};
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);

const deps = [
  'data.js', 'street-data.js', 'street-evidence.js',
  'knowledge-retrieval.js', 'plan-validator.js', 'eval-suite.js'
];
const src = deps.map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n;\n')
  + '\n;this.__Eval = WenKeleEval;';
vm.runInContext(src, ctx);

const result = ctx.__Eval.run();
process.stdout.write(JSON.stringify(result));
