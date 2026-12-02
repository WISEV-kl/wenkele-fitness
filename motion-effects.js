/**
 * [INPUT]: DOM 中的 .tv-ring-label（今日完成数，如 "2/4"）
 * [OUTPUT]: 完成数变化时，数字从 0 滚动到目标值（纯展示增强）
 * [POS]: 展示层动效模块；不触碰任何业务逻辑/数据结构/字段
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-02 定案：动效③数字滚动。
 * 勾选打卡后 today-view.js 重绘 .tv-ring-label（"2/4"→"3/4"），
 * 本模块用 MutationObserver 捕获变化并做滚动，不改源码一行。
 * 动效①打卡对勾由 fresh-theme.css 的 ::after 描边实现，无需 JS。
 */

(function () {
  'use strict';

  // 无障碍：系统要求减少动效时，整个模块不启动（静态显示即可）
  if (typeof window !== 'undefined' && window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  var DURATION = 450; // 0.45秒，快到不拖沓
  var running = new WeakMap();

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  // 把 "2/4" 里的分子做滚动，分母保持；全完成显示勾时不滚
  function animateLabel(el, targetText) {
    var m = String(targetText).match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!m) { el.textContent = targetText; return; } // 勾状态直接显示

    var target = parseInt(m[1], 10);
    var total = m[2];
    if (isNaN(target)) { el.textContent = targetText; return; }

    // 取消上一次未完成的滚动，避免叠加
    var prev = running.get(el);
    if (prev) cancelAnimationFrame(prev);

    var start = performance.now();
    function step(now) {
      var p = Math.min((now - start) / DURATION, 1);
      var val = Math.round(target * easeOutCubic(p));
      el.textContent = val + '/' + total;
      if (p < 1) {
        running.set(el, requestAnimationFrame(step));
      } else {
        el.textContent = targetText; // 收尾精确对齐源码值
        running.delete(el);
      }
    }
    running.set(el, requestAnimationFrame(step));
  }

  // 监听今日视图容器：innerHTML 重绘后捕获新的 .tv-ring-label
  function watch() {
    var root = document.getElementById('wkTodayView');
    if (!root) return false;

    var last = null;
    var obs = new MutationObserver(function () {
      var label = root.querySelector('.tv-ring-label');
      if (!label) return;
      var text = label.textContent.trim();
      // 只在值真的变化时滚动；同值重绘不滚
      if (text !== last) {
        var first = (last === null);
        last = text;
        if (first) return; // 首次渲染直接显示，不从0滚（避免打开页面就动）
        animateLabel(label, text);
      }
    });
    obs.observe(root, { childList: true, subtree: true, characterData: true });
    return true;
  }

  // DOM 就绪后启动；若容器还没出现（视图切换），延迟重试几次
  function boot(tries) {
    if (watch()) return;
    if (tries > 0) setTimeout(function () { boot(tries - 1); }, 200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { boot(10); });
  } else {
    boot(10);
  }
})();
