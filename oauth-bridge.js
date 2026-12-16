/**
 * [INPUT]: 站点根路径的 OAuth 回调（?code=&state=&provider=workbuddy）
 * [OUTPUT]: 把 session 存 sessionStorage，跳回 ?next= 指定的页面
 * [POS]: 登录桥接；只处理回调，普通访问不干预
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 规范：OAuth redirectTo 必须是站点根路径（子路径会 404 丢 code）。
 * 本脚本由 index.html 引入，让老板端 gym-admin.html 的登录回调落到根也能接力。
 */

(function () {
  'use strict';
  var url = new URL(location.href);
  if (!url.searchParams.has('code') && !url.searchParams.has('error')) return;

  var provider = url.searchParams.get('provider');
  var next = url.searchParams.get('next') || 'gym-admin.html';
  // 防止开放重定向：只允许本站 html 文件
  if (!/^[a-zA-Z0-9_-]+\.html$/.test(next)) next = 'gym-admin.html';

  var CONFIG = {
    endpoint: 'https://wenkele-retrieval.app.workbuddy.host',
    publishableKey: 'wbpk_Gn66HkEBQU7OCY0hejc6Hc_ji4huPM2NUbjgUXfaCn4V8pkda3gz38k',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth'
  };

  function fail(msgText) {
    sessionStorage.setItem('wk_gym_login_error', msgText);
    var target = new URL(next, location.origin);
    target.searchParams.set('sharecode', 'LYXM5YZHNX');
    location.replace(target.toString());
  }

  if (provider !== 'workbuddy') { fail('登录方式无效'); return; }
  if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) { fail('登录SDK未加载'); return; }

  var cloud = WorkBuddyCloud.createWorkBuddyCloud({
    endpoint: CONFIG.endpoint,
    publishableKey: CONFIG.publishableKey,
    oauthRelayBaseUrl: CONFIG.oauthRelayBaseUrl
  });

  cloud.auth.handleWorkBuddyCallback().then(function (res) {
    if (res && res.error) { fail(res.error.message || '登录失败'); return; }
    if (res && res.data) {
      var session = res.data.session || res.data;
      sessionStorage.setItem('wk_gym_session', JSON.stringify(session));
    }
    // 跳回目标页：必须带 sharecode，否则平台挡掉页面资源（裸请求鉴权）
    var target = new URL(next, location.origin);
    target.searchParams.set('sharecode', 'LYXM5YZHNX');
    location.replace(target.toString());
  }).catch(function (e) { fail(e && e.message ? e.message : '登录异常'); });
})();
