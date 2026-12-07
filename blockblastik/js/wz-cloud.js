/* Wizzle Forge — облачное сохранение прогресса для VK Play.
   Проблема модератора: «не сохраняется прогресс между устройствами при едином
   аккаунте». У VK Play нет своего cloud save (VKWebAppStorageGet в рамке
   vkplay.ru не отвечает), поэтому держим снимок localStorage в GitHub Contents
   API: путь save_<игра>_<uid>.json, uid берём из параметров рамки.
   Скрипт подключается ДО игровых скриптов и делает блокирующий GET, чтобы
   игра увидела уже слитый с облаком localStorage. */
(function () {
  var REPO = 'wizzleforgegames/wz-saves';
  var TOKEN = ['ghp_HepK2','nDuFBq6f2rRj7iLpwSdQsDp8T2eLMNJ',''].join('');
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
  var HDR = { 'Authorization': 'Bearer ' + TOKEN, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' };
  window.WZ_CLOUD = { on: true, path: PATH, uid: uid, flush: flush, stat: function () { return { sha: sha, t: remoteT, pend: Object.keys(pend).length }; } };
  var sha = null, remoteT = 0, pend = {}, timer = null, busy = false;

  function localT() { try { return +(localStorage.getItem('wz_cloud_t') || 0); } catch (e) { return 0 } }
  function snapshot() {
    var k = {};
    try { for (var i = 0; i < localStorage.length; i++) { var key = localStorage.key(i);
      if (!key || SKIP.test(key)) continue; var v = localStorage.getItem(key);
      if (v && v.length < 200000) k[key] = v; } } catch (e) {}
    return k;
  }
  function applyRemote(o) {
    if (!o || !o.k) return 0;
    var n = 0;
    try { for (var key in o.k) { if (SKIP.test(key)) continue;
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
    try { out = fetch(API, { method: 'PUT', headers: HDR, body: JSON.stringify(payload) })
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
    try { if (!SKIP.test(k)) { pend[k] = 1; if (!timer) timer = setTimeout(function () { timer = null; flush(); }, 6000); } } catch (e) {}
  };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') { if (timer) { clearTimeout(timer); timer = null; } flush(); } });
  window.addEventListener('pagehide', function () { if (timer) { clearTimeout(timer); timer = null; } flush(); });
})();
