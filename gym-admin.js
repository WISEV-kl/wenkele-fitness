/**
 * [INPUT]: 老板登录态 + gym_locations / gym_equipment 表 + 预设器械库
 * [OUTPUT]: 建店 / 勾器械 / 自定义库外器械 / 生成打印版二维码
 * [POS]: 老板端业务逻辑；SDK 只用官方 WorkBuddyCloud，不手写 fetch
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 哥 2026-12-16 T3。登录回调按规范在站点根路径处理，本页从 sessionStorage 接力。
 */

(function () {
  'use strict';

  // 与 cloud-llm-v3.js 同一个 client（publicConfig 为公开配置，非密钥）
  var CONFIG = {
    endpoint: 'https://d7816fb82fa146648c81b449025496b9.app.workbuddy.link',
    publishableKey: 'wbpk_Gn66HkEBQU7OCY0hejc6Hc_ji4huPM2NUbjgUXfaCn4V8pkda3gz38k',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth'
  };

  var cloud = null;
  var session = null;
  var currentShop = null;
  var catalog = [];

  function $(id) { return document.getElementById(id); }
  function msg(el, text) { if (el) el.textContent = text; }

  function initClient() {
    if (cloud) return true;
    if (typeof WorkBuddyCloud === 'undefined' || !WorkBuddyCloud.createWorkBuddyCloud) return false;
    cloud = WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: CONFIG.endpoint,
      publishableKey: CONFIG.publishableKey,
      oauthRelayBaseUrl: CONFIG.oauthRelayBaseUrl
    });
    return true;
  }

  // 生成门店短码（不含易混字符）
  function makeCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var s = '';
    for (var i = 0; i < 6; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }

  // 加载细分器械库 v2（16类+图片+动作映射）
  function loadCatalog() {
    if (typeof WenKeleGymCatalogV2 !== 'undefined') {
      catalog = WenKeleGymCatalogV2.ITEMS.map(function (it) {
        return Object.assign({}, WenKeleGymCatalogV2.getItem(it.key), { detail: it.desc });
      });
    } else if (typeof WenKeleGymCatalog !== 'undefined') {
      catalog = WenKeleGymCatalog.ITEMS.slice();
    } else {
      catalog = [];
    }
  }

  function renderEquipList(existing) {
    var picked = {};
    // 旧门店的旧 key 先归一到新 key，避免 barbell/machine 被当成"库外"卡
    var normalized = (typeof WenKeleGymMatchV2 !== 'undefined')
      ? WenKeleGymMatchV2.normalizeKeys((existing || []).map(function (e) { return e.equipment_key; }),
          WenKeleGymMatchV2.looksLegacy((existing || []).map(function (e) { return e.equipment_key; })))
      : (existing || []).map(function (e) { return e.equipment_key; });
    var picked = {};
    normalized.forEach(function (k) { picked[k] = true; });
    var host = $('equipList');
    host.innerHTML = '';

    // 按分组分区展示（力量 / 有氧）——哥要求去掉自由重量块
    var groupOrder = ['力量', '有氧'];
    var grouped = {};
    catalog.forEach(function (it) { (grouped[it.group || '其他'] = grouped[it.group || '其他'] || []).push(it); });

    groupOrder.forEach(function (g) {
      if (!grouped[g] || !grouped[g].length) return;
      var section = document.createElement('div');
      section.className = 'equip-section';
      var title = document.createElement('h3');
      title.className = 'equip-group-title';
      title.textContent = g;
      section.appendChild(title);
      var grid = document.createElement('div');
      grid.className = 'equip-grid';
      grouped[g].forEach(function (it) {
        var card = document.createElement('div');
        card.className = 'equip-card' + (picked[it.key] ? ' checked' : '');
        card.dataset.key = it.key;
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        // 哥要求：去掉勾选框，点卡片切换高亮即可
        function toggle() { card.classList.toggle('checked'); }
        card.addEventListener('click', toggle);
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
        });
        var imgBox = document.createElement('div');
        imgBox.className = 'equip-img';
        if (it.imgUrl) {
          var img = document.createElement('img');
          img.src = it.imgUrl;
          img.alt = it.name;
          img.onerror = function () { imgBox.innerHTML = '<span class="noimg">暂无图</span>'; };
          imgBox.appendChild(img);
        }
        var info = document.createElement('div');
        info.className = 'equip-info';
        info.innerHTML = '<div class="name">' + it.name + '</div><div class="detail">' + (it.detail || '') + '</div>';
        card.appendChild(imgBox);
        card.appendChild(info);
        grid.appendChild(card);
      });
      section.appendChild(grid);
      host.appendChild(section);
    });
    // 库外器械卡片、添加框已移除（哥要求）
  }

  // 读取当前门店及其器械
  async function loadShop(code) {
    var loc = await cloud.database.from('gym_locations').select('*').eq('id', code).maybeSingle();
    if (loc.error) throw loc.error;
    if (!loc.data) return null;
    var eq = await cloud.database.from('gym_equipment').select('*').eq('location_id', code);
    if (eq.error) throw eq.error;
    return { location: loc.data, equipment: eq.data || [] };
  }

  // 显示已登录视图
  async function showSetup(sess) {
    session = sess;
    $('loginView').hidden = true;
    $('setupView').hidden = false;
    var name = sess && sess.user && (sess.user.name || sess.user.email) ? (sess.user.name || sess.user.email) : '';
    $('userBar').innerHTML = '<p class="hint">已登录' + (name ? '：' + name : '') + '</p>';

    // 若 URL 带 loc= 则是回访编辑；否则按登录用户反查他已有的门店
    var code = new URLSearchParams(location.search).get('loc');
    if (code) {
      try {
        var shop = await loadShop(code);
        if (shop) { currentShop = shop.location; fillShop(); }
        else msg($('shopMsg'), '门店码 ' + code + ' 未找到');
      } catch (e) { msg($('shopMsg'), '读取门店失败：' + e.message); }
    } else {
      // 关键修复：登录成功后自动列出"你的门店"，不再停在空白创建表单
      // RLS 保证这里只会返回 owner_id = 当前登录用户的行
      try {
        var uid = sess && sess.user && sess.user.id ? sess.user.id : '';
        var q = cloud.database.from('gym_locations').select('*');
        if (uid) q = q.eq('owner_id', uid); // 只显示当前用户的店（UI 展示用；安全由 RLS 保证）
        var mine = await q.order('created_at', { ascending: false });
        if (mine.error) throw mine.error;
        if (mine.data && mine.data.length > 0) {
          currentShop = mine.data[0];
          fillShop();
          msg($('shopMsg'), '已找到你创建的门店：' + currentShop.name + '（短码 ' + currentShop.id + '）');
        } else {
          $('shopInfo').hidden = false;
          msg($('shopMsg'), '你还没有门店，请在上面创建一家。');
        }
      } catch (e) { msg($('shopMsg'), '读取你的门店失败：' + e.message); }
    }
  }

  function fillShop() {
    if (!currentShop) return;
    $('shopName').value = currentShop.name;
    $('shopName').disabled = true;
    $('btnCreate').disabled = true;
    $('shopInfo').hidden = false;
    msg($('shopMsg'), '门店：' + currentShop.name + '　短码：' + currentShop.id);
    renderEquipList(currentShop.equipment ? [] : []);
    // 重新加载带器械数据
    loadShop(currentShop.id).then(function (shop) {
      if (shop) renderEquipList(shop.equipment);
      renderQR(currentShop.id);
    }).catch(function () {});
  }

  function renderQR(code) {
    var host = $('qrcode');
    host.innerHTML = '';
    if (typeof QRCode === 'undefined') { host.textContent = '二维码库未加载'; return; }
    // 顾客扫码打开必须带 sharecode，否则平台挡掉资源(403)
    var url = CONFIG.endpoint + '/gym-view.html?loc=' + code + '&sharecode=LYXM5YZHNX';
    new QRCode(host, { text: url, width: 240, height: 240, colorDark:'#1A1F1B', colorLight:'#FFFFFF' });
    $('storeLink').textContent = '门店链接：' + url;
    $('btnDownloadQR').dataset.url = url;
    // 一键预览小白端（保存器械后可立即验证是否同步）
    var preview = $('previewLink');
    if (preview) {
      preview.href = 'gym-view.html?loc=' + code + '&sharecode=LYXM5YZHNX';
      preview.hidden = false;
    }
  }

  // 启动：先读桥接页存下的 session（OAuth 回调在根路径处理后跳回本页）
  async function boot() {
    if (!initClient()) { msg($('shopMsg'), '云服务SDK未加载'); return; }
    loadCatalog();

    // 预览按钮常驻：没建店时也能点（先指向演示店），建店后 renderQR 会更新为本店
    var preview = $('previewLink');
    if (preview && (!preview.href || preview.href.endsWith('#'))) {
      preview.href = 'gym-view.html?loc=DEMO01&sharecode=LYXM5YZHNX';
    }

    // 登录错误提示（桥接页存的）
    var err = sessionStorage.getItem('wk_gym_login_error');
    if (err) { sessionStorage.removeItem('wk_gym_login_error'); msg($('shopMsg'), '登录失败：' + err); }

    // 关键：无条件先读 bridge 存的 session，不依赖 URL 是否带 code
    // （bridge 跳回时已清掉 code，旧逻辑只在有 code 时读 → 永远读不到 → 闪回登录页）
    var raw = sessionStorage.getItem('wk_gym_session');
    if (raw) {
      try {
        var bridged = JSON.parse(raw);
        sessionStorage.removeItem('wk_gym_session'); // 一次性消费，避免下次自动登录
        await showSetup(bridged);
        return;
      } catch (e) { msg($('shopMsg'), '登录状态恢复失败，请重新登录'); }
    }

    // 没有 bridge session，再走 SDK 自身的会话恢复
    var sess = await cloud.auth.getSession();
    if (sess && sess.data && sess.data.session) { await showSetup(sess.data.session); }
  }

  // 登录按钮：按规范 redirectTo 必须是站点根路径，保留业务参数
  $('btnLogin').addEventListener('click', async function () {
    if (!initClient()) return;
    var back = new URL(location.href);
    back.pathname = '/';
    ['code','state','provider'].forEach(function (k) { back.searchParams.delete(k); });
    // 让根路径桥接页知道回调后要回 gym-admin.html，且带上鉴权参数
    back.searchParams.set('next', 'gym-admin.html');
    back.searchParams.set('sharecode', 'LYXM5YZHNX');
    var r = await cloud.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() });
    if (r.error) { msg($('shopMsg'), '登录失败：' + r.error.message); return; }
    location.assign(r.data.url);
  });

  // 创建门店
  $('btnCreate').addEventListener('click', async function () {
    var name = $('shopName').value.trim();
    if (!name) { msg($('shopMsg'), '请先填健身房名称'); return; }
    var code = makeCode();
    var r = await cloud.database.from('gym_locations').insert({ id: code, name: name }).select();
    if (r.error) { msg($('shopMsg'), '创建失败：' + r.error.message); return; }
    currentShop = r.data[0];
    $('shopInfo').hidden = false;
    $('shopName').disabled = true;
    $('btnCreate').disabled = true;
    renderEquipList([]);
    renderQR(code);
    msg($('shopMsg'), '门店已创建，短码：' + code);
  });

  // 保存器械清单（先删旧再插新，均在 owner 权限内）
  $('btnSave').addEventListener('click', async function () {
    if (!currentShop) { msg($('saveMsg'), '请先创建门店'); return; }
    var code = currentShop.id;
    var del = await cloud.database.from('gym_equipment').delete().eq('location_id', code).select();
    if (del.error) { msg($('saveMsg'), '清空旧清单失败：' + del.error.message); return; }
    // RLS 拦截时 delete 返回空数组且无 error；旧清单非空却删不掉 = 不是你的店
    if (!Array.isArray(del.data) || del.data.length === 0) {
      var still = await cloud.database.from('gym_equipment').select('id').eq('location_id', code);
      if (still.data && still.data.length > 0) {
        msg($('saveMsg'), '保存失败：这家店不是你的，无法修改（门店码 ' + code + '）');
        return;
      }
    }
    var checked = Array.prototype.slice.call($('equipList').querySelectorAll('.equip-card.checked'));
    var rows = checked.map(function (card) {
      return { location_id: code, equipment_key: card.dataset.key, qty: 1 };
    });
    if (rows.length) {
      var ins = await cloud.database.from('gym_equipment').insert(rows).select();
      // 插入也必须 select() 验真：空数组 = RLS 拒绝
      if (ins.error) { msg($('saveMsg'), '保存失败：' + ins.error.message); return; }
      if (!Array.isArray(ins.data) || ins.data.length === 0) {
        msg($('saveMsg'), '保存失败：没有写入权限，请确认你是这家店的老板');
        return;
      }
    }
    // 明确告诉老板：保存成功 + 用户端何时生效 + 怎么验证
    msg($('saveMsg'), '✓ 已保存 ' + rows.length + ' 项器械。小白刷新页面或重新扫码即可看到新清单——点下面"看小白端效果"验证。');
  });

  // 下载二维码（canvas → png，带店名）
  $('btnDownloadQR').addEventListener('click', function () {
    var url = $('btnDownloadQR').dataset.url;
    if (!url) return;
    var canvas = $('qrcode').querySelector('canvas');
    if (!canvas) return;
    var out = document.createElement('canvas');
    out.width = 800; out.height = 960;
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,800,960);
    ctx.fillStyle = '#2E7D32'; ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('温可乐健身 · 扫码看训练', 400, 110);
    ctx.fillStyle = '#1A1F1B'; ctx.font = '40px sans-serif';
    ctx.fillText(currentShop ? currentShop.name : '本店', 400, 170);
    ctx.drawImage(canvas, 160, 220, 480, 480);
    ctx.fillStyle = '#666'; ctx.font = '28px sans-serif';
    ctx.fillText('扫一扫 · 看本店器械训练方案', 400, 760);
    ctx.fillText('小白不用注册，扫码直接用', 400, 810);
    var a = document.createElement('a');
    a.download = '健身房二维码-' + (currentShop ? currentShop.name : '门店') + '.png';
    a.href = out.toDataURL('image/png');
    a.click();
  });

  boot();
})();
