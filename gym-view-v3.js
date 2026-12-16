/**
 * [INPUT]: URL ?loc=门店码 + 云端门店器械 + 3题问卷
 * [OUTPUT]: 今日训练计划（只含本店器械能做的动作）
 * [POS]: 小白端展示逻辑；不用登录、只读云端
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

(function () {
  'use strict';

  // 全局错误捕获：任何运行时异常直接显示在页面顶部，不再静默空白
  window.addEventListener('unhandledrejection', function (e) {
    var box2 = document.getElementById('fatalBox');
    if (!box2) {
      box2 = document.createElement('div');
      box2.id = 'fatalBox';
      box2.style.cssText = 'background:#FFEBEE;color:#C62828;padding:16px;font-size:13px;word-break:break-all;position:fixed;top:0;left:0;right:0;z-index:9999';
      document.body.appendChild(box2);
    }
    box2.textContent = '异步错误：' + ((e.reason && e.reason.message) || e.reason || '未知');
  });

  window.addEventListener('error', function (e) {
    var box = document.getElementById('fatalBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'fatalBox';
      box.style.cssText = 'background:#FFEBEE;color:#C62828;padding:16px;font-size:13px;word-break:break-all;position:fixed;top:0;left:0;right:0;z-index:9999';
      document.body.appendChild(box);
    }
    box.textContent = '运行时错误：' + (e.message || '未知') + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno;
  });

  var CONFIG = {
    endpoint: 'https://wenkele-retrieval.app.workbuddy.host',
    publishableKey: 'wbpk_Gn66HkEBQU7OCY0hejc6Hc_ji4huPM2NUbjgUXfaCn4V8pkda3gz38k'
  };
  var cloud = null;
  var equipKeys = [];
  var survey = { injury:'无', experience:'零基础', minutes:'40' };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
      .replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function initClient() {
    if (cloud) return true;
    if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) return false;
    cloud = WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: CONFIG.endpoint,
      publishableKey: CONFIG.publishableKey
    });
    return true;
  }

  // 绑定一组 chips（单选、大按钮、单手可点）
  function bindChips(containerId, key) {
    var box = $(containerId);
    box.addEventListener('click', function (e) {
      var btn = e.target.closest('.chip');
      if (!btn) return;
      box.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('active'); });
      btn.classList.add('active');
      survey[key] = btn.dataset.v;
    });
  }

  function teachHTML(teach) {
    if (!teach || typeof teach !== 'object') return '<p>本动作暂无额外说明，按动作名看演示。</p>';
    var out = '';
    if (teach.warmup) out += '<p><b>开始前：</b>' + esc(teach.warmup) + '</p>';
    if (teach.eccentric) out += '<p><b>动作要点：</b>' + esc(teach.eccentric) + '</p>';
    if (teach.common_error) out += '<p><b>别犯这个错：</b>' + esc(teach.common_error) + '</p>';
    return out || '<p>按标准动作做，注意控制速度。</p>';
  }

  function renderPlan(plan) {
    $('surveyView').hidden = true;
    $('planView').hidden = false;

    var notice = $('notice');
    if (plan.notice) { notice.textContent = plan.notice; notice.hidden = false; }
    else notice.hidden = true;

    var html = '';
    plan.actions.forEach(function (a, i) {
      html += '<div class="action">'
        + '<div class="name">' + (i+1) + '. ' + esc(a.name) + '</div>'
        + (a.equipmentImg ? '<div class="equip-figure"><img src="' + esc(a.equipmentImg) + '" alt="' + esc(a.equipmentName) + '" loading="lazy"></div>' : '')
        + '<span class="equip">' + esc(a.equipmentName || a.rawEquipment || '') + '</span>'
        + '<div class="dose">' + esc(a.sets) + ' × ' + esc(a.reps) + '</div>'
        + '<div class="meta">组间休息 ' + esc(a.rest) + '　·　' + esc(a.target) + '</div>'
        + (a.cue ? '<div class="cue">' + esc(a.cue) + '</div>' : '')
        + '<details class="use"><summary>这台器械怎么用 / 动作要点</summary><div class="body">'
        + teachHTML(a.teach)
        + '</div></details>'
        + '<a class="demo" href="' + esc(a.demoUrl) + '" target="_blank" rel="noopener">看真人动作演示 →</a>'
        + '</div>';
    });
    try {
      $('actionList').innerHTML = html;
    } catch (e) {
      $('actionList').innerHTML = '<div class="state error">动作渲染失败：'
        + esc(e && e.message ? e.message : '未知错误') + '</div>';
    }
    // 兜底保险：逻辑层意外返回空时，给一张明确卡片，绝不空白
    if (plan.actions.length === 0) {
      $('actionList').innerHTML = '<div class="action"><div class="name">暂时没有匹配的动作</div>'
        + '<div class="meta">请让教练帮你确认本店器械，或稍后再试。</div></div>';
    }
  }

  var CACHE_PREFIX = 'wk_store_';

  function readCache(loc) {
    try {
      var raw = localStorage.getItem(CACHE_PREFIX + loc);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return (d && d.name && Array.isArray(d.keys)) ? d : null;
    } catch (e) { return null; }
  }
  function writeCache(loc, name, keys) {
    try { localStorage.setItem(CACHE_PREFIX + loc, JSON.stringify({ name: name, keys: keys, at: Date.now() })); }
    catch (e) {}
  }
  function readFallback(loc) {
    var all = (typeof WenKeleGymFallback !== 'undefined') ? WenKeleGymFallback : null;
    return (all && all[loc]) ? all[loc] : null;
  }
  function applyStore(name, keys, source) {
    equipKeys = keys;
    $('shopName').textContent = name;
    var storeSub = $('shopSub');
    var srcLabel = source === 'cloud' ? '' : (source === 'cache' ? ' · 缓存' : ' · 离线');
    if (storeSub) storeSub.textContent = '本店器械 ' + keys.length + ' 项' + srcLabel;
  }

  async function loadStore() {
    var loc = new URLSearchParams(location.search).get('loc');
    if (!loc) { showError('缺少门店码，请重新扫店里的二维码'); return false; }

    // 1) 云端优先（Origin 匹配时读实时数据）；offline=1 可强制跳过云端，用于验证/应急
    var forceOffline = new URLSearchParams(location.search).get('offline') === '1';
    if (initClient() && !forceOffline) {
      try {
        var r = await cloud.database.from('gym_locations').select('name').eq('id', loc).maybeSingle();
        if (!r.error && r.data) {
          var eq = await cloud.database.from('gym_equipment').select('equipment_key').eq('location_id', loc);
          if (!eq.error) {
            var keys = (eq.data || []).map(function (e) { return e.equipment_key; });
            writeCache(loc, r.data.name, keys);
            applyStore(r.data.name, keys, 'cloud');
            return true;
          }
        }
      } catch (e) { /* 落到缓存/静态 */ }
    }

    // 2) 云端失败：本机缓存（该门店上次成功读取的数据）
    var cached = readCache(loc);
    if (cached) { applyStore(cached.name, cached.keys, 'cache'); return true; }

    // 3) 缓存也没有：内置静态兜底数据
    var fb = readFallback(loc);
    if (fb) { applyStore(fb.name, fb.keys, 'offline'); return true; }

    showError('门店码 ' + esc(loc) + ' 没找到，且离线数据不可用，请确认扫的是本店二维码');
    return false;
  }

  function showError(text) {
    $('loading').hidden = true;
    $('errorView').hidden = false;
    $('errorView').textContent = text;
  }

  function boot() {
    bindChips('qInjury', 'injury');
    bindChips('qExp', 'experience');
    bindChips('qTime', 'minutes');

    $('btnGo').addEventListener('click', function () {
      if (typeof WenKeleGymMatchV2 === 'undefined' && typeof WenKeleGymMatch === 'undefined') {
        showError('匹配模块未加载'); return;
      }
      var plan;
      try {
        plan = (typeof WenKeleGymMatchV2 !== 'undefined')
          ? WenKeleGymMatchV2.buildPlan(equipKeys, survey)
          : WenKeleGymMatch.buildPlan(equipKeys, survey);
      } catch (e) {
        showError('匹配失败：' + (e && e.message ? e.message : '未知错误'));
        return;
      }
      // 诊断区：URL 带 debug=1 显示实际参数与结果（排查用，默认隐藏）
      if (new URLSearchParams(location.search).get('debug') === '1') {
        var d = $('debugBox');
        d.hidden = false;
        d.textContent = 'DEBUG equipKeys=[' + equipKeys.join(',') + '] survey=' + JSON.stringify(survey)
          + ' actions=' + plan.actions.length + ' fallback=' + plan.fallback;
      }
      renderPlan(plan);
      window.scrollTo(0, 0);
    });

    $('btnAgain').addEventListener('click', function () {
      $('planView').hidden = true;
      $('surveyView').hidden = false;
      window.scrollTo(0, 0);
    });

    loadStore().then(function (ok) {
      if (!ok) return;
      $('loading').hidden = true;
      $('surveyView').hidden = false;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else boot();
})();
