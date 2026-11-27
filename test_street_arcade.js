// 街健树闯关化门禁（specs/2026-11-27-street-tree-arcade/）
// [INPUT]: street-tree-ui.js / styles.css
// [OUTPUT]: 关卡编号 / 通关成绩 / 继续闯关 / 存档提示 / 无难度排序开关
// [POS]: 闯关化门禁
// [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
const fs = require('fs');
let pass = 0, fail = 0;
const assert = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL:', m); } };
const tui = fs.readFileSync('street-tree-ui.js','utf8');
const css = fs.readFileSync('styles.css','utf8');

console.log('=== 1. 关卡编号（冰火人 level numbers）===');
assert(tui.includes('_assignLevels'), '关卡编号分配方法');
assert(tui.includes("_showLevelNo"), '编号开关状态');
assert(tui.includes("String(this._levelNo[n] || '?')"), '节点显示第N关编号');
assert(tui.includes('data-levelno="toggle"'), '编号开关按钮');
assert(tui.includes("this._showLevelNo = !this._showLevelNo"), '开关切换逻辑');
assert(tui.includes("nb.textContent = this._showLevelNo ? '显示名称' : '第N关'"), '按钮文字同步');

console.log('=== 2. 通关成绩（已解锁显示达标）===');
assert(tui.includes('_gradeOf'), '成绩派生方法');
assert(tui.includes("'保持10-15秒达标' : '3组×8达标'"), '成绩内容');
assert(tui.includes("const grade = st === 'done' ? '✓' : ''") || tui.includes('✓ 已解锁'), '对勾成绩标');
assert(tui.includes("S.isUnlocked(key)) return { text: '已解锁 · ' + this._gradeOf(name)"), 'tooltip显示成绩');

console.log('=== 3. 继续闯关（冰火人继续游戏）===');
assert(tui.includes('_nextChallenge'), '下一个挑战方法');
assert(tui.includes('stTreeArcadeBar'), '闯关进度条区');
assert(tui.includes('闯关进度 ${doneCount}'), '进度显示');
assert(tui.includes('下一个可挑战'), '继续闯关按钮');
assert(tui.includes('stTreeNextBtn'), '继续按钮绑定');
assert(tui.includes('进度已自动保存'), '存档提示');

console.log('=== 4. 不借鉴的部分（哥否决）===');
assert(!tui.includes('data-difficulty'), '未加难度排序开关');
assert(!tui.includes('难度等级'), '未加难度等级文案');
// 侧枝仍自由：_nodeStatus 不变（无强制侧枝前置）
assert(!/twig.*locked.*parent/.test(tui), '侧枝未强制前置锁定');

console.log('=== 5. 树骨架不回退 ===');
assert(tui.includes('滚轮缩放') && tui.includes('pointermove'), '缩放拖拽保留');
assert(tui.includes('isTrunk ? 2 : 1'), '主线粗侧枝细保留');
assert(tui.includes('st-tree-legend'), '图例保留');

console.log('=== 6. 样式 ===');
['.st-tree-arcade-bar','.st-tree-progress-bar','.st-tree-next','.st-tree-saved',
 '.st-tree-controls [data-levelno']
  .forEach(s => assert(css.includes(s), `样式${s}`));

console.log(`\n${fail === 0 ? 'ALL CHECKS PASSED' : 'FAILED'} — ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
