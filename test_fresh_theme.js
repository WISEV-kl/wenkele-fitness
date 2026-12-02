// 方案1晨雾白 + 两个动效门禁
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const css = fs.readFileSync('fresh-theme.css', 'utf8');
const app = fs.readFileSync('app.html', 'utf8');
const js = fs.readFileSync('motion-effects.js', 'utf8');

console.log('=== 方案1配色 ===');
assert(css.includes('--bg: #F7F9F7'), '背景晨雾白');
assert(css.includes('--surface: #FFFFFF'), '卡片纯白');
assert(css.includes('--primary: #2E7D32'), '主色深绿');
assert(css.includes('--accent: #7CB342'), '强调青柠');

console.log('=== 打卡bug根治 ===');
assert(css.includes('--primary-light: #E8F5E9'), '完成态浅绿底');
assert(css.includes('--primary-dark: #1B5E20'), '完成态深绿字');
assert(css.includes('.tv-card.is-done { background: var(--primary-light)'), '完成态用变量而非硬编码');
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
assert(!cssNoComments.includes('#f4fdf9'), '原浅硬编码不在生效规则中');

console.log('=== 动效①对勾画出 ===');
assert(css.includes('@keyframes draw-check'), '对勾描边动画存在');
assert(css.includes('.tv-card.is-done .tv-check::after'), '作用在完成态打勾上');
assert(css.includes('scaleX(0)'), '从0画出');

console.log('=== 动效③数字滚动 ===');
assert(js.includes('MutationObserver'), '监听DOM变化');
assert(js.includes('requestAnimationFrame'), '帧动画');
assert(js.includes('easeOutCubic'), '缓动函数');
assert(js.includes('DURATION = 450'), '时长450ms');
assert(js.includes('prefers-reduced-motion'), '无障碍尊重');
assert(js.includes('first) return'), '首次渲染不滚');

console.log('=== 集成 ===');
assert(app.includes('fresh-theme.css'), 'CSS引入');
assert(!app.includes('dark-theme.css'), '深色主题已切走');
assert(app.includes('motion-effects.js'), '动效模块引入');
assert(app.indexOf('today-view.js') < app.indexOf('motion-effects.js'), '加载顺序正确');

console.log('=== 不回退 ===');
assert(fs.existsSync('dark-theme.css'), '旧主题保留可回退');
assert(css.includes('@media (prefers-reduced-motion: reduce)'), 'CSS层无障碍');

console.log('\n' + (fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail === 0 ? 0 : 1);
