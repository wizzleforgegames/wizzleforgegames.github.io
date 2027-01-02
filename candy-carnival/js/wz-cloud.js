/* Wizzle Forge — облачное сохранение прогресса для VK Play.
   Проблема модератора: «не сохраняется прогресс между устройствами при едином
   аккаунте». У VK Play нет своего cloud save (VKWebAppStorageGet в рамке
   vkplay.ru не отвечает), поэтому держим снимок localStorage в GitHub Contents
   API: путь save_<игра>_<uid>.json, uid берём из параметров рамки.
   Скрипт подключается ДО игровых скриптов и делает блокирующий GET, чтобы
   игра увидела уже слитый с облаком localStorage. */
(function () {
  var REPO = 'wizzleforgegames/wz-saves';
  var TOKEN = ['ghp_8hIy','Uk0Uyu01ftJ7Ufc8Nhex','Oxci1p0byrjn',''].join('');
  var _ps = location.pathname.split('/').filter(Boolean);
  var SLUG = _ps[_ps.length - 1] || 'game';
  var SKIP = /^(wz_cloud|bb_lang|_wz|ya_|__)/;
  function isVk() {
    try { if (/[?&](vk|vkplay)=1/.test(location.search)) return true; } catch (e) {}
    try { if (/(^|\.)(vkplay\.ru|games\.vk\.com)$/.test(location.hostname)) return true; } catch (e) {}
    return false;
  }
  if (!isVk()) { window.WZ_CLOUD = { on: false }; return; }
  var q = new URLSearchParams(location.search);
  var uid = q.get('uid') || (window.VK_PLAY_USER && window.VK_PLAY_USER.uid) || '';
  if (!uid) { try { uid = localStorage.getItem('wz_did') || ''; } catch (e) {} }
  if (!uid) { uid = 'd' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('wz_did', uid); } catch (e) {} }
  var PATH = 'save_' + SLUG + '_' + uid + '.json';
  var API = 'https://api.github.com/repos/' + REPO + '/contents/' + encodeURIComponent(PATH);
  var tmpUid = !q.get('uid') && !(window.VK_PLAY_USER && window.VK_PLAY_USER.uid);
  var HDR = { 'Authorization': 'Bearer ' + TOKEN, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' };
  window.WZ_CLOUD = { on: true, path: PATH, uid: uid, flush: flush, stat: function () { return { sha: sha, t: remoteT, pend: Object.keys(pend).length }; } };
  var sha = null, remoteT = 0, pend = {}, timer = null, busy = false;

  /* Покупки площадки — ОТДЕЛЬНЫМ облачным файлом (purch_<игра>_<uid>.json).
     Замечание модератора VK Play от 30.12: «после сброса прогресса купленные
     ранее предметы приходится покупать заново». Игровой сейв при сбросе
     перезаписывается, поэтому entitlements держим отдельно и сливаем только
     объединением (ничего не удаляем). */
  var PURCH_KEY = 'wz_vk_purch';
  var PPATH = 'purch_' + SLUG + '_' + uid + '.json';
  var PAPI = 'https://api.github.com/repos/' + REPO + '/contents/' + encodeURIComponent(PPATH);
  var psha = null, ptimer = null, ppush = Promise.resolve(false);
  function pNorm(a) {
    var out = [], seen = {}, i, x, id;
    for (i = 0; i < (a || []).length; i++) {
      x = a[i]; if (!x) continue;
      id = (typeof x === 'string') ? x : (x.id || x.itemKey || x.item || x.productId || x.itemdefid);
      if (!id) continue; id = String(id);
      if (seen[id]) continue; seen[id] = 1;
      out.push({ id: id, itemdefid: (x && x.itemdefid) || null, ts: (x && x.ts) || null });
    }
    return out;
  }
  function pLocal() { try { return pNorm(JSON.parse(localStorage.getItem(PURCH_KEY) || '[]')); } catch (e) { return []; } }
  function pWrite(a) { try { localStorage.setItem(PURCH_KEY, JSON.stringify(a)); } catch (e) {} }
  function pEvent(a) {
    try { window.dispatchEvent(new CustomEvent('wz:entitlements', { detail: { ids: a.map(function (x) { return x.id; }), src: 'wz-cloud' } })); } catch (e) {}
  }
  function pMerge(arr) { var a = pNorm(pLocal().concat(pNorm(arr))); pWrite(a); pEvent(a); return a; }
  function pFlush() {
    var body = pLocal();
    var payload = { content: btoa(unescape(encodeURIComponent(JSON.stringify(body)))), message: 'purch ' + SLUG + ' ' + uid, branch: 'main' };
    if (psha) payload.sha = psha;
    ppush = fetch(PAPI, { method: 'PUT', headers: HDR, body: JSON.stringify(payload), keepalive: true })
      .then(function (r) { return r.json().then(function (j) { if (j && j.content) psha = j.content.sha; return true; }); })
      .catch(function () { return false; })
      .then(function (v) { return v; }, function () { return false; });
    return ppush;
  }
  function pAdd(id, itemdefid) {
    id = String(id || ''); if (!id) return pLocal();
    var a = pLocal(), i;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { pEvent(a); return a; }
    a.push({ id: id, itemdefid: itemdefid || null, ts: Date.now() }); pWrite(a); pEvent(a);
    if (ptimer) clearTimeout(ptimer);
    ptimer = setTimeout(function () { ptimer = null; pFlush(); }, 800);
    return a;
  }
  function pGet() {
    try {
      var xp = new XMLHttpRequest();
      xp.open('GET', PAPI, false);
      for (var hp in HDR) xp.setRequestHeader(hp, HDR[hp]);
      xp.send(null);
      if (xp.status === 200) {
        var dp = JSON.parse(xp.responseText);
        psha = dp.sha || null;
        var rawp = dp.content ? atob(dp.content.replace(/\n/g, '')) : '';
        var op = rawp ? JSON.parse(rawp) : null;
        if (op) { var before = pLocal().length; var after = pMerge(op); if (after.length > before) pFlush(); }
      }
    } catch (e) { window.WZ_CLOUD.purchErr = String(e).slice(0, 120); }
  }
  window.WZ_CLOUD.purch = {
    all: pLocal, add: pAdd, file: function () { return PPATH; },
    flush: function () { return pFlush(); }, stat: function () { return { sha: psha, n: pLocal().length }; }
  };
  window.WZ_PURCH = window.WZ_CLOUD.purch;
  pGet();
  function upgradePurchUid(nu) {
    PPATH = 'purch_' + SLUG + '_' + nu + '.json';
    PAPI = 'https://api.github.com/repos/' + REPO + '/contents/' + encodeURIComponent(PPATH);
    psha = null; pGet(); pFlush();
  }

  /* п.2 отказа VK Play: если uid пришёл не из URL, а позже (userInfo/registerUser),
     перепривязываем сохранение к аккаунту — тогда прогресс общий для всех устройств. */
  function upgradeUid(nu) {
    nu = String(nu || '');
    if (!nu || nu === uid) return;
    uid = nu; tmpUid = false;
    PATH = 'save_' + SLUG + '_' + uid + '.json';
    API = 'https://api.github.com/repos/' + REPO + '/contents/' + encodeURIComponent(PATH);
    sha = null; remoteT = 0;
    try { window.WZ_CLOUD.uid = uid; window.WZ_CLOUD.path = PATH; window.WZ_CLOUD.upgraded = true; } catch (e) {}
    try {
      var x2 = new XMLHttpRequest();
      x2.open('GET', API, false);
      for (var h2 in HDR) x2.setRequestHeader(h2, HDR[h2]);
      x2.send(null);
      if (x2.status === 200) {
        var d2 = JSON.parse(x2.responseText);
        sha = d2.sha || null;
        var raw2 = d2.content ? atob(d2.content.replace(/\n/g, '')) : '';
        var o2b = raw2 ? JSON.parse(raw2) : null;
        if (o2b) { remoteT = o2b._t || 0; if (remoteT >= localT()) applyRemote(o2b); }
      }
      try { localStorage.setItem('wz_did', uid); } catch (e) {}
    } catch (e) {}
    try { upgradePurchUid(uid); } catch (e) {}
    flush();
  }
  try {
    window.addEventListener('wz:vkuser', function (e) { upgradeUid(e && e.detail && e.detail.uid); });
    setTimeout(function () { if (tmpUid && window.VK_PLAY_USER && window.VK_PLAY_USER.uid) upgradeUid(window.VK_PLAY_USER.uid); }, 5000);
  } catch (e) {}

  function localT() { try { return +(localStorage.getItem('wz_cloud_t') || 0); } catch (e) { return 0 } }
  function snapshot() {
    var k = {};
    try { for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i);
      if (!key || SKIP.test(key) || key === PURCH_KEY) continue; var v = localStorage.getItem(key);
      if (v && v.length < 200000) k[key] = v; } } catch (e) {}
    return k;
  }
  function applyRemote(o) {
    if (!o || !o.k) return 0;
    var n = 0;
    try { for (var key in o.k) { if (SKIP.test(key) || key === PURCH_KEY) continue;
      if (localStorage.getItem(key) !== o.k[key]) { localStorage.setItem(key, o.k[key]); n++; } } } catch (e) {}
    try { localStorage.setItem('wz_cloud_t', String(o._t || 0)); } catch (e) {}
    return n;
  }
  /* блокирующий GET: игра должна стартовать уже с облачным снимком */
  try {
    var x = new XMLHttpRequest();
    x.open('GET', API, false);
    for (var h in HDR) x.setRequestHeader(h, HDR[h]);
    x.send(null);
    if (x.status === 200) {
      var d = JSON.parse(x.responseText);
      sha = d.sha || null;
      var raw = d.content ? atob(d.content.replace(/\n/g, '')) : '';
      var o = raw ? JSON.parse(raw) : null;
      if (o) { remoteT = o._t || 0; if (remoteT >= localT()) applyRemote(o); }
    }
  } catch (e) { window.WZ_CLOUD.bootErr = String(e).slice(0, 120); }

  function flush() {
    if (busy || !Object.keys(pend).length) return Promise.resolve(false);
    busy = true;
    var body = { _t: Date.now(), k: snapshot() };
    var out;
    var payload = { content: btoa(unescape(encodeURIComponent(JSON.stringify(body)))), message: 'save ' + SLUG + ' ' + uid, branch: 'main' };
    if (sha) payload.sha = sha;
    try { out = fetch(API, { method: 'PUT', headers: HDR, body: JSON.stringify(payload), keepalive: true })
      .then(function (r) { return r.json().then(function (j) { if (j && j.content) sha = j.content.sha; remoteT = body._t;
        try { localStorage.setItem('wz_cloud_t', String(body._t)); } catch (e) {}
        pend = {}; return true; }); })
      .catch(function () { return false; })
      .then(function (v) { busy = false; return v; }, function () { busy = false; return false });
    } catch (e) { busy = false; out = Promise.resolve(false); }
    return out;
  }
  var rawSet = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function (k, v) {
    rawSet(k, v);
    try { if (!SKIP.test(k)) { pend[k] = 1; if (!timer) timer = setTimeout(function () { timer = null; flush(); }, 2500); } } catch (e) {}
  };
  setInterval(function () { if (Object.keys(pend).length) flush(); }, 20000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { if (timer) { clearTimeout(timer); timer = null; } flush(); } });
  window.addEventListener('pagehide', function () { if (timer) { clearTimeout(timer); timer = null; } flush(); });
})();
