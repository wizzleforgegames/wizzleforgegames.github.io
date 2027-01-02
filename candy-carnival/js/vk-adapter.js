/* vk-adapter.js — единый адаптер площадки VK Play для браузерных сборок.
   Ставить ПОСЛЕ <script>window.VK_PLAY_APP_ID=<id></script> и ДО sdk игры.
   Делает:
     1) определяет, что игра внутри iframe VK Play;
     2) грузит mailru.core.js (iframeApi) — платежи VK Play;
     3) грузит @vkontakte/vk-bridge — реклама VK (native interstitial / reward / banner);
     4) подсовывает игре совместимый объект window.YaGames (ysdk-совместимый фасад),
        чтобы код, написанный под Яндекс Игры, работал и в VK Play.
   Вне VK Play не делает ничего. */
(function () {
  'use strict';
  var LOG = '[VK-ADAPTER]';
  function info() { try { console.log.apply(console, [LOG].concat([].slice.call(arguments))); } catch (e) {} }

  /* ---------- определение площадки ---------- */
  function qp(k) { try { return new URLSearchParams(location.search).get(k); } catch (e) { return null; } }
  function appId() {
    var id = parseInt(qp('vk_app_id') || qp('app_id') || qp('appid') || window.VK_PLAY_APP_ID || 0, 10) || 0;
    if (!id) { try { var m = (document.referrer || '').match(/vkplay\.ru\/app\/(\d+)/); if (m) id = +m[1]; } catch (e) {} }
    return id;
  }
  /* Признаки именно VK Play: referrer домена площадки, UA, явный ?vk=1 или vk_app_id.
     Просто «мы во фрейме» — НЕ признак (в Яндекс Играх тоже фрейм). */
  function inVKPlay() {
    if (window.self === window.top) return false;
    var r = ''; try { r = document.referrer || ''; } catch (e) {}
    if (/vkplay\.ru|play\.vk\.com|game\.mail\.ru|odnoklassniki\.ru/.test(r)) return true;
    if (/vkplay|VKApp|vkWebView|MyGamesApp/i.test(navigator.userAgent || '')) return true;
    if (qp('vk') === '1' || qp('vk_app_id') || qp('app_id') || qp('appid')) return true;
    return false;
  }
  var APP = appId();
  if (!inVKPlay()) { window.VK_PLAY = { active: false, appId: APP }; return; }
  info('VK Play iframe, app id =', APP);

  /* ---------- загрузка скриптов ---------- */
  function loadScript(u, ms) {
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = u; s.async = true; s.crossOrigin = 'anonymous';
      var done = false;
      s.onload = function () { if (!done) { done = true; res(true); } };
      s.onerror = function () { if (!done) { done = true; s.remove(); res(false); } };
      document.head.appendChild(s);
      setTimeout(function () { if (!done) { done = true; res(false); } }, ms || 6000);
    });
  }

  /* ---------- VK Bridge: реклама ---------- */
  var BRIDGE_URLS = [
    'https://unpkg.com/@vkontakte/vk-bridge@3.0.2/dist/browser.min.js',
    'https://cdn.jsdelivr.net/npm/@vkontakte/vk-bridge@3.0.2/dist/browser.min.js',
    'https://unpkg.com/@vkontakte/vk-bridge/dist/sdk.min.js'
  ];
  var bridge = null, sup = {};
  async function loadBridge() {
    for (var i = 0; i < BRIDGE_URLS.length && !bridge; i++) {
      if (await loadScript(BRIDGE_URLS[i], 6000)) bridge = window.vkBridge || window.vkConnect || null;
    }
    info('bridge:', !!bridge);
    if (bridge) {
      /* В рамке VK Play VK Bridge НЕ отвечает (там свой mailru.core.js). Если пинг
         не прошёл — реклама VK недоступна: не гоняем пустые запросы по 90-120 с. */
      var ping = await send('VKWebAppInit', {}, 4000);
      bridgeDead = !ping.ok;
      info(bridgeDead ? 'VK Bridge в рамке не отвечает - реклама VK отключена'
                      : 'VK Bridge жив, реклама VK доступна');
    }
    return !!bridge;
  }
  var bridgeDead = false;
  function send(m, p, ms) {
    if (!bridge) return Promise.resolve({ ok: false, why: 'nobridge' });
    try {
      var pr = bridge.send(m, p || {}).then(
        function (d) { return { ok: true, data: d }; },
        function (e) { return { ok: false, err: (e && (e.error_reason || e.error_msg)) || String(e) }; });
      var to = new Promise(function (r) { setTimeout(function () { r({ ok: false, why: 'timeout' }); }, ms || 20000); });
      return Promise.race([pr, to]);
    } catch (e) { return Promise.resolve({ ok: false, err: String(e) }); }
  }
  function withTimeout(pr, ms) {
    return Promise.race([pr, new Promise(function (r) { setTimeout(function () { r(false); }, ms); })]);
  }
  async function supports(m) {
    if (!bridge) return false;
    if (m in sup) return sup[m];
    try { if (bridge.supportsAsync) { sup[m] = await withTimeout(Promise.resolve(bridge.supportsAsync(m)), 4000); return sup[m]; } } catch (e) {}
    try { if (bridge.supports) { sup[m] = !!bridge.supports(m); return sup[m]; } } catch (e) {}
    sup[m] = true; return true;
  }

  /* wz-cloud ждёт uid, чтобы привязать сохранение к аккаунту VK Play */
  function emitUid(uid) {
    try { window.dispatchEvent(new CustomEvent('wz:vkuser', { detail: { uid: String(uid) } })); } catch (e) {}
  }

  /* ---------- VK Play iframeApi: платежи ---------- */
  var api = null, apiReady = null;
  /* Платформа сообщает об исходе платежа только колбэками инициализации,
     поэтому держим «ожидающую» покупку здесь и резолвим её из колбэка. */
  var payWait = null;

  /* ---------- entitlements площадки (замечание модератора VK Play 30.12) ----------
     Купленное держим в ключе wz_vk_purch (+ общий облачный файл purch_<игра>_<uid>.json
     из wz-cloud) — так покупки переживают сброс прогресса и очистку кэша. */
  var PURCH_KEY = 'wz_vk_purch';
  function pNorm(arr) {
    var out = [], seen = {}, i, x, id;
    for (i = 0; i < (arr || []).length; i++) {
      x = arr[i]; if (!x) continue;
      id = (typeof x === 'string') ? x : (x.id || x.itemKey || x.item || x.productId || x.itemdefid);
      if (!id) continue; id = String(id);
      if (seen[id]) continue; seen[id] = 1;
      out.push({ id: id, itemKey: id, productId: id, itemdefid: (x && x.itemdefid) || null,
                 purchaseToken: (x && x.purchaseToken) || ('vk-' + id), ts: (x && x.ts) || null });
    }
    return out;
  }
  function purchAll() {
    var a = [];
    try { a = a.concat(JSON.parse(localStorage.getItem(PURCH_KEY) || '[]')); } catch (e) {}
    try { a = a.concat(JSON.parse(localStorage.getItem('vkplay_purchases') || '[]')); } catch (e) {}
    return pNorm(a);
  }
  function purchAdd(id, extra) {
    id = String(id || ''); if (!id) return;
    var a = purchAll(), i, have = false;
    for (i = 0; i < a.length; i++) if (a[i].id === id) { have = true; break; }
    if (!have) {
      try { var loc = JSON.parse(localStorage.getItem(PURCH_KEY) || '[]');
        loc.push({ id: id, itemdefid: (extra && extra.itemdefid) || null, ts: Date.now() });
        localStorage.setItem(PURCH_KEY, JSON.stringify(loc)); } catch (e) {}
      try { var lg = JSON.parse(localStorage.getItem('vkplay_purchases') || '[]');
        lg.push({ id: id, purchaseToken: (extra && extra.purchaseToken) || ('vk-' + id), ts: Date.now() });
        localStorage.setItem('vkplay_purchases', JSON.stringify(lg)); } catch (e) {}
    }
    try { if (window.WZ_CLOUD && window.WZ_CLOUD.purch && window.WZ_CLOUD.purch.add) window.WZ_CLOUD.purch.add(id, (extra && extra.itemdefid) || null); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('wz:entitlements', { detail: { ids: purchAll().map(function (x) { return x.id; }), src: 'vk-adapter' } })); } catch (e) {}
    try { window.WZ_VK_OWNED = {}; purchAll().forEach(function (x) { window.WZ_VK_OWNED[x.id] = 1; }); } catch (e) {}
  }
  function purchHas(id) { var a = purchAll(), i; for (i = 0; i < a.length; i++) if (a[i].id === String(id)) return true; return false; }
  try {
    window.addEventListener('wz:entitlements', function () {
      try { window.WZ_VK_OWNED = {}; purchAll().forEach(function (x) { window.WZ_VK_OWNED[x.id] = 1; }); } catch (e) {}
    });
  } catch (e) {}

  function payResolve(w, v) { try { if (w.grace) clearTimeout(w.grace); } catch (e) {} w.grace = null; try { w.res(v); } catch (e) {} }
  /* ОТКАЗ VK Play 24.12 п.5: платформа часто закрывает платёжный оверлей ДО
     paymentReceivedCallback (и при тестовой оплате тоже). Поэтому «closed»/«cancel»
     отменой не считаем: ждём 7 с — если за это время приходит paymentReceived,
     покупка успешна. Если не пришёл — отмена. */
  function firePay(kind, data) {
    var w = payWait; if (!w) return;
    try { window.WZ_VK_PAY = (window.WZ_VK_PAY || []).concat([{ t: Date.now(), kind: kind, data: data }]); } catch (e) {}
    if (kind === 'ok') { payWait = null; var tok = 'vk-' + Date.now();
      purchAdd(w.id, { itemdefid: (data && (data.itemdefid || data.id)) || null, purchaseToken: tok });
      payResolve(w, { success: true, id: w.id, purchaseToken: tok, data: data }); return; }
    if (kind === 'closed' || kind === 'cancel') {
      if (w.grace) return;
      w.grace = setTimeout(function () {
        if (payWait !== w) return;
        payWait = null;
        payResolve(w, { success: false, canceled: true, id: w.id, reason: kind });
      }, 7000);
      return;
    }
    payWait = null;
    payResolve(w, { success: false, canceled: true, id: w.id, reason: kind });
  }

  function initIframeApi() {
    if (apiReady) return apiReady;
    apiReady = new Promise(async function (res) {
      if (!APP) return res(null);
      if (!window.iframeApi) await loadScript('https://vkplay.ru/app/' + APP + '/static/mailru.core.js', 6000);
      if (typeof window.iframeApi !== 'function') { info('iframeApi нет'); return res(null); }
      try {
        var p = window.iframeApi({
          appid: String(APP),
          getLoginStatusCallback: function (s) {
            window.VK_PLAY_STATUS = s;
            var uid = s && (s.uid || (s.user && (s.user.uid || s.user.id)) || s.user_id || s.userId);
            if (uid) window.VK_PLAY_USER = { uid: uid };
            /* платформа заводит запись игрока только после registerUser: без неё
               /billing/item/list и /billing/frame отвечают "User not found" */
            /* registerUser идемпотентен и для уже вошедших: он возвращает uid+hash,
               которые нужны в merchant_param. Зовём всегда (один раз). */
            try { if (api && typeof api.userInfo === 'function' && s && s.loginStatus === 2) api.userInfo(); } catch (e) {}
            try {
              if (api && typeof api.registerUser === 'function' && !window.VK_PLAY_REG_SENT) {
                window.VK_PLAY_REG_SENT = 1;
                setTimeout(function () { try { api.registerUser(); info('registerUser вызван'); } catch (e) {} }, 700);
              }
            } catch (e) {}
          },
          userInfoCallback: function (u) {
            info('userInfo', u);
            var id = u && (u.uid || u.user_id || u.userId || (u.user && (u.user.uid || u.user.id)));
            if (id) { window.VK_PLAY_USER = { uid: String(id), hash: (u && u.hash) || '' }; emitUid(String(id)); }
          },
          registerUserCallback: function (r) {
            info('registerUser ответ', r);
            if (r && r.uid) { window.VK_PLAY_USER = { uid: String(r.uid), hash: r.hash || '' }; emitUid(String(r.uid)); }
          },
          paymentReceivedCallback: function (d) { info('paymentReceived', d); firePay('ok', d); },
          paymentWindowClosedCallback: function () { info('paymentWindowClosed'); firePay('closed'); },
          paymentCanceledCallback: function (d) { info('paymentCanceled', d); firePay('cancel', d); },
          errorCallback: function (e) { info('iframeApi error', e); }
        });
        var a = await Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, 9000); })]);
        api = a; info('iframeApi готов:', !!a);
        try { if (a && typeof a.getLoginStatus === 'function') a.getLoginStatus(); } catch (e) {}
        res(a);
      } catch (e) { info('iframeApi init fail', e); res(null); }
    });
    return apiReady;
  }

  /* Платформа сама дописывает в URL рамки uid и sign (проверено 30.11 в живой рамке
     vkplay.ru/app/51962: ...&appid=51962&uid=312506996&sign=<hex>). Читаем их сразу —
     так merchant_param получает настоящие uid/hash даже если userInfo/registerUser
     не успели или не отвечают. */
  (function () {
    try {
      var q = new URLSearchParams(location.search);
      var u = q.get('uid') || q.get('user_id');
      if (u && !window.VK_PLAY_USER) { window.VK_PLAY_USER = { uid: String(u), hash: q.get('sign') || q.get('hash') || '' }; emitUid(String(u)); }
      else if (window.VK_PLAY_USER && !window.VK_PLAY_USER.hash) window.VK_PLAY_USER.hash = q.get('sign') || q.get('hash') || '';
      if (q.get('appid') && !window.VK_PLAY_APP_ID) window.VK_PLAY_APP_ID = q.get('appid');
    } catch (e) {}
  })();

  /* ---------- реклама: единая точка ---------- */
  var lastAdAt = 0;
  async function showInterstitial() {
    if (!bridge || bridgeDead) return false;
    if (!(await supports('VKWebAppShowNativeAds'))) return false;
    var t = Date.now();
    if (t - lastAdAt < 60000) return false;   // не чаще раза в минуту
    lastAdAt = t;
    var r = await send('VKWebAppShowNativeAds', { ad_format: 'interstitial' }, 90000);
    info('interstitial', r);
    return !!r.ok;
  }
  async function showRewarded(cb) {
    var done = function (v) { try { if (typeof cb === 'function') cb(v); } catch (e) {} return v; };
    if (!bridge || bridgeDead) return done(false);
    if (await supports('VKWebAppShowNativeAds')) {
      var r = await send('VKWebAppShowNativeAds', { ad_format: 'reward' }, 120000);
      var got = !!(r.ok && r.data && (r.data.action === 'goalAchieved' || r.data.is_reward || r.data.result === true));
      info('reward(native)', r, got); return done(got);
    }
    if (await supports('VKWebAppShowRewarded')) {
      var r2 = await send('VKWebAppShowRewarded', {}, 120000);
      var got2 = !!(r2.ok && r2.data && (r2.data.action === 'goalAchieved' || r2.data.is_reward));
      info('reward(legacy)', r2, got2); return done(got2);
    }
    return done(false);
  }
  function showBanner(show) {
    if (!bridge || bridgeDead) return;
    if (show) {
      send('VKWebAppShowBannerShow', { banner_style: 'promobanner', location: 'bottom' }, 6000)
        .then(function (r) { if (!r.ok) send('VKWebAppShowBannerAd', { banner_location: 'bottom', banner_align: 'center', height_type: 'compact', can_close: false }, 6000); });
    } else {
      send('VKWebAppShowBannerHide', {}, 6000).then(function (r) { if (!r.ok) send('VKWebAppHideBannerAd', {}, 6000); });
    }
  }

  /* ---------- платежи VK Play ---------- */
  /* Каталог читаем ЛЕНИВО: игра объявляет window.VK_PLAY_PRODUCTS после адаптера
     (cosmic-defender), иначе onSnapshot остаётся пустым и покупка не находится. */
  function CATALOG() { return window.VK_PLAY_PRODUCTS || {}; }
  function buy(item) {
    return new Promise(async function (res) {
      var a = await initIframeApi();
      if (!a) { info('iframeApi не готов — платёж не открыт'); return res({ success: false, canceled: true, reason: 'no_api' }); }
      var uid = (window.VK_PLAY_USER && window.VK_PLAY_USER.uid) || 'guest';
      var mp = {
        uid: String(uid), amount: Number(item.amount || 0).toFixed(2), currency: 'RUB',
        description: String(item.title || item.name || item.id || 'purchase').slice(0, 50),
        item_id: String(item.id)
      };
      if (window.VK_PLAY_USER && window.VK_PLAY_USER.hash) mp.hash = window.VK_PLAY_USER.hash;
      var done = false, w = null;
      var finish = function (v) { if (done) return; done = true; if (w) { clearTimeout(w.tm); if (w.grace) clearTimeout(w.grace); w.grace = null; } if (payWait === w) payWait = null; res(v); };
      w = { res: finish, id: item.id, tm: setTimeout(function () {
        finish({ success: false, canceled: true, id: item.id, reason: 'timeout' });
      }, 300000) };
      payWait = w;
      try {
        /* товары, заведённые в кабинете (ItemDef), продаём через paymentFrameItem —
           цену выставляет сама платформа */
        var vkid = item.vkid || (window.VK_PLAY_ITEM_IDS || {})[String(item.id)];
        if (vkid && typeof a.paymentFrameItem === 'function') {
          a.paymentFrameItem({ ids: String(vkid), merchant_param: mp });
          info('paymentFrameItem', vkid, mp);
        } else {
          a.paymentFrame({ merchant_param: mp });
          info('paymentFrame', mp);
        }
      } catch (e) { info('paymentFrame error', e); payWait = null; res({ success: false, canceled: true, id: item.id, reason: 'throw' }); }
    });
  }

  /* ---------- п.3 отказа VK Play: «Поделиться» обязана работать ----------
     Цепочка: VK Bridge VKWebAppShare (3 с) -> navigator.share -> окно
     vk.com/share.php с итогами раунда -> копирование ссылки + тост.
     Ссылка: страница игры на VK Play (vkplay.ru/app/<APP>), иначе текущий URL. */
  function toast(msg) {
    try {
      var d = document.createElement('div');
      d.textContent = msg;
      d.setAttribute('style', 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;' +
        'background:rgba(20,20,26,.94);color:#fff;font:600 14px/1.4 system-ui,sans-serif;padding:10px 16px;' +
        'border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.35);max-width:86%;text-align:center');
      document.body.appendChild(d);
      setTimeout(function () { try { d.remove(); } catch (e) {} }, 2600);
    } catch (e) {}
  }
  function copyText(t) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; }); } catch (e) {}
    try {
      var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', 'readonly');
      ta.setAttribute('style', 'position:fixed;left:-9999px;top:0'); document.body.appendChild(ta);
      ta.select(); var ok = document.execCommand('copy'); ta.remove(); return Promise.resolve(!!ok);
    } catch (e) { return Promise.resolve(false); }
  }
  function vkShare(payload) {
    var p = payload || {};
    var link = p.link || p.url || (APP ? 'https://vkplay.ru/app/' + APP + '/' : location.href);
    var title = String(p.title || document.title || '').slice(0, 120);
    var text = String(p.description || p.descr || p.text || '').slice(0, 200);
    var shareUrl = 'https://vk.com/share.php?url=' + encodeURIComponent(link) +
      (title ? '&title=' + encodeURIComponent(title) : '') + (text ? '&description=' + encodeURIComponent(text) : '');
    return Promise.resolve()
      .then(function () { return send('VKWebAppShare', { link: link }, 3000); })
      .then(function (r) { if (r && r.ok) return { result: 'OK', via: 'bridge' }; return null; })
      .catch(function () { return null; })
      .then(function (v) {
        if (v) return v;
        try {
          if (navigator.share) {
            return Promise.resolve(navigator.share({ title: title, text: text, url: link }))
              .then(function () { return { result: 'OK', via: 'navigator' }; })
              .catch(function () { return null; });
          }
        } catch (e) {}
        return null;
      })
      .then(function (v) {
        if (v) return v;
        var win = null;
        try { win = window.open(shareUrl, '_blank', 'width=640,height=520,menubar=no,toolbar=no'); } catch (e) {}
        if (win) return { result: 'OK', via: 'vk_share' };
        return copyText(link).then(function (okk) {
          toast(okk ? 'Ссылка на игру скопирована' : 'Не удалось открыть окно «Поделиться»');
          return okk ? { result: 'OK', via: 'copy' } : { result: 'FAILED' };
        });
      });
  }

  /* ---------- ysdk-совместимый фасад ---------- */
  function makeYsdk() {
    var storage = {};
    try { storage = JSON.parse(localStorage.getItem('vkplay_player') || '{}'); } catch (e) {}
    var player = {
      getData: function () { return Promise.resolve(storage); },
      setData: function (d) { storage = Object.assign(storage || {}, d || {}); try { localStorage.setItem('vkplay_player', JSON.stringify(storage)); } catch (e) {} return Promise.resolve(); },
      isAuthorized: function () { return !!window.VK_PLAY_USER; },
      showBannerAlert: function () {}, showLeaderboardAuthDialog: function () {},
      getStats: function () { return Promise.resolve({ gamesCount: 0, playsCount: 0 }); },
      getPurchases: function () { return Promise.resolve(purchAll()); },
      isAuthorizedSync: function () { return !!window.VK_PLAY_USER; }
    };
    var adv = {
      showFullscreenAdv: function (o) { o = o || {}; showInterstitial().then(function (v) { try { v ? o.onClose && o.onClose(true) : o.onError && o.onError({}) ; } catch (e) {} }); },
      showFullscreenAds: function (o) { adv.showFullscreenAdv(o); },
      showInterstitialAds: function (o) { adv.showFullscreenAdv(o); },
      showRewardedVideo: function (o) {
        o = o || {};
        showRewarded(function (got) {
          try { o.onRewarded && o.onRewarded(); } catch (e) {}
          try { o.onClose && o.onClose(got); } catch (e) {}
        });
      },
      showRewardVideo: function (o) { adv.showRewardedVideo(o); },
      showBannerAdv: function () { showBanner(true); },
      hideBannerAdv: function () { showBanner(false); },
      showStickyAdv: function (o) { showBanner(true); return { hide: function () { showBanner(false); }, show: function () { showBanner(true); } }; },
      checkRewardedVideoAvailability: function (cb) { try { cb && cb(true); } catch (e) {} },
      getAdvSettings: function () { return Promise.resolve({ ads: { fullScreenAdsShowFrequencyMs: 60000 } }); }
    };
    var payments = {
      init: function () { return Promise.resolve(); },
      initCatalog: function () { return Promise.resolve(); },
      getPrices: function () { return Promise.resolve(Object.keys(CATALOG()).map(function (k) { return { id: k, price: String(CATALOG()[k].amount), productId: k }; })); },
      getCatalogItems: function () { return payments.getPrices(); },
      getItemById: function (id) { var c = CATALOG(); return Promise.resolve(c[id] ? Object.assign({ id: id }, c[id]) : null); },
      getPurchases: function () { return Promise.resolve(purchAll()); },
      isOwned: function (id) { return Promise.resolve(purchHas(id)); },
      purchase: function (id) {
        var it = CATALOG()[id]; if (!it) return Promise.resolve({ success: false, canceled: true });
        return buy(Object.assign({ id: id }, it)).then(function (r) {
          if (r.success) purchAdd(id, { purchaseToken: r.purchaseToken, itemdefid: (r.data && (r.data.itemdefid || r.data.id)) || null });
          return r;
        });
      },
      requestPurchase: function (arg) {
        var id = (typeof arg === 'string') ? arg
             : ((arg && (typeof arg.item === 'string' ? arg.item
                        : (arg.item && (arg.item.id || arg.item.productId)))) || (arg && arg.id) || '');
        if (!id) { var e0 = new Error('no item'); e0.code = 'PURCHASE_UNAVAILABLE'; return Promise.reject(e0); }
        return payments.purchase(id).then(function (r) {
          if (r && r.success) return { id: id, itemKey: id, purchaseToken: r.purchaseToken || ('vk-' + Date.now()) };
          var e = new Error('purchase canceled'); e.code = 'PURCHASE_CANCELED'; throw e;
        });
      },
      consumePurchase: function () { return Promise.resolve(); }
    };
    var ACH_KEY = 'vkplay_ach';
    function achLoad() { try { return JSON.parse(localStorage.getItem(ACH_KEY) || '{}'); } catch (e) { return {}; } }
    function achSave(o) { try { localStorage.setItem(ACH_KEY, JSON.stringify(o)); } catch (e) {} }
    var ach = {
      getAchievements: function (list) {
        var have = achLoad();
        return Promise.resolve((list || []).map(function (n) {
          return { title: n, description: n, unlocked: !!have[n], progress: have[n] ? 1 : 0, steps: have[n] ? 1 : 0, image: null };
        }));
      },
      setAchievement: function (name) {
        var have = achLoad();
        if (have[name]) return Promise.resolve({ changed: false, unlocked: true });
        have[name] = Date.now(); achSave(have);
        return Promise.resolve({ changed: true, unlocked: true });
      },
      flushAchievements: function () { return Promise.resolve({ total: Object.keys(achLoad()).length }); }
    };
    /* Yandex-style achievements API on top of the same local store.
       The game declares its ids via window.VK_PLAY_ACHIEVEMENTS (array of
       strings or {id,title}); without that list VK Play has no dashboard to
       read them from, so getList() stays empty and games skip the bridge. */
    var ACH_IDS = [];
    try {
      var raw = window.VK_PLAY_ACHIEVEMENTS || [];
      if (typeof raw === 'string') raw = JSON.parse(raw);
      (raw || []).forEach(function (x) {
        var id = (x && (x.id || x.uniqueId)) || (typeof x === 'string' ? x : '');
        if (id) ACH_IDS.push({ id: String(id), title: (x && x.title) || String(id),
                               goal: (x && (x.goal || x.steps)) || 1 });
      });
    } catch (e) {}
    function achProg() { try { return JSON.parse(localStorage.getItem(ACH_KEY + '_p') || '{}'); } catch (e) { return {}; } }
    function achProgSave(o) { try { localStorage.setItem(ACH_KEY + '_p', JSON.stringify(o)); } catch (e) {} }
    var achievements = {
      isAvailable: function () { return true; },
      getList: function () {
        return Promise.resolve({ achievements: ACH_IDS.map(function (a) {
          return { uniqueId: a.id, parentId: null, title: a.title, description: a.title,
                   text: a.title, image: null, percentCompleted: achLoad()[a.id] ? 100 : 0,
                   displaySchema: 'DEFAULT' };
        }) });
      },
      getProgress: function () {
        var have = achLoad(), pr = achProg();
        var items = ACH_IDS.map(function (a) {
          var done = !!have[a.id], cur = Math.min(a.goal, Number(pr[a.id] || 0) || (done ? a.goal : 0));
          return { uniqueId: a.id, completed: done, currentSteps: cur, steps: a.goal,
                   percentCompleted: a.goal ? Math.round(cur / a.goal * 100) : (done ? 100 : 0) };
        });
        return Promise.resolve({ achievements: items, items: items, progress: items });
      },
      setProgress: function (o) {
        var id = o && (o.uniqueId || o.id); if (!id) return Promise.resolve({ changed: false, completed: false });
        var goal = 1; ACH_IDS.forEach(function (a) { if (a.id === id) goal = a.goal || 1; });
        var val = Number(o.value); if (!isFinite(val)) val = 0;
        if (o.completed === true || val >= goal) val = goal;
        var pr = achProg(), old = Number(pr[id] || 0);
        var have = achLoad(), was = !!have[id];
        if (val > old) { pr[id] = val; achProgSave(pr); }
        if (val >= goal && !was) { have[id] = Date.now(); achSave(have); }
        var done = !!have[id];
        return Promise.resolve({ changed: (val > old) || (done !== was), completed: done,
                                 currentSteps: Math.min(goal, val), steps: goal });
      },
      showNotifications: function () { return Promise.resolve(null); },
      getAvailableForPlayer: function () { return Promise.resolve({ available: true }); }
    };
    var ysdk = {
      app: { id: String(APP) },
      adv: adv, payments: payments, player: player,
      getPlayer: function () { return Promise.resolve(player); },
      getPayments: function () { return Promise.resolve(payments); },
      environment: { appInfo: { lang: 'ru', tld: 'ru', theme: 'light', servicesDomain: 'yandex.ru' },
                     i18n: { lang: 'ru' }, Tld: 'ru', DisplayLanguage: 'ru', theme: { color: 'light' } },
      features: {
        GameplayAPI: { start: function () {}, stop: function () {} },
        LoadingAPI: { ready: function () {}, start: function () {}, stop: function () {} },
        ShowAPI: { start: function () {}, stop: function () {} },
        MonetizationAPI: { showMonetizationPrompt: function () {}, hideMonetizationPrompt: function () {} },
        PromptGamesAPI: { show: function () { return Promise.resolve({ outcome: 'dismissed' }); } },
        PromptInstallAPI: { available: false, prompt: function () {} }
      },
      events: { GameplayAPI: { start: function () {}, stop: function () {} },
                EventType: { GAMEPLAY_AVAILABLE: 'gameplayAvailable', AD_FAILED: 'adShowFailed' },
                onEvent: function () {}, progressChanged: function () {} },
      leaderboards: { isAvailable: function () { return false; },
                      setScore: function () { return Promise.resolve(); },
                      getEntries: function () { return Promise.resolve({ userScore: null, entries: [] }); },
                      getDescription: function () { return Promise.resolve(null); } },
      achievements: achievements,
      stats: { event: function () {} },
      actions: { ABTest: { getConfig: function () { return Promise.resolve({ variants: [] }); },
                           isControlExperiment: function () { return true; } } },
      auth: { openAuthDialog: function () { return Promise.resolve(); } },
      fullscreen: { request: function () { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } catch (e) {} } },
      share: function (payload) { return vkShare(payload); },
      shareUrl: function (url) { return ysdk.share({ link: url || location.href }); },
      feedback: function () {},
      getAchievements: function () { return Promise.resolve(ach); },
      readyGame: function () {}, rateGame: function () {}, loadingReady: function () {},
      isAvailableMethod: function () { return false; },
      on: function () {}, setAdvSettings: function () {},
      lang: 'ru', langCode: 'ru'
    };
    // всё остальное — пустые функции, чтобы игра не падала
    return new Proxy(ysdk, {
      get: function (t, k) {
        if (k in t) return t[k];
        if (typeof k === 'symbol') return undefined;
        // then/catch/finally и служебное — не подменяем, иначе объект
        // считается thenable и Promise.resolve(ysdk) никогда не завершится
        if (k === 'then' || k === 'catch' || k === 'finally' || k === 'toJSON' ||
            k === 'valueOf' || k === 'toString' || k === 'constructor' ||
            k === 'nodeType' || k === 'nodeName' || k === 'length' || k === 'splice' ||
            k.indexOf('@@') === 0 || k === Symbol.toPrimitive) return undefined;
        return function () { return Promise.resolve(null); };
      }
    });
  }

  /* ---------- точка входа ---------- */
  window.VK_PLAY = {
    active: true, appId: APP,
    ads: { interstitial: showInterstitial, rewarded: showRewarded, banner: showBanner,
           get available() { return !!bridge && !bridgeDead; } },
    pay: { buy: buy, get catalog() { return CATALOG(); }, itemIds: function () { return window.VK_PLAY_ITEM_IDS || {}; } },
    ready: Promise.all([loadBridge(), initIframeApi()]).then(function () {
      if (!window.YaGames) { window.YaGames = { init: sdkOnce }; }
      return sdkOnce();
    })
  };
  /* единый экземпляр фасада: init() у Яндекса можно вызывать многократно */
  var _sdk = null;
  function sdkOnce() {
    /* Фасад отдаём СРАЗУ, не дожидаясь bridge/iframeApi: реклама и платежи внутри
       сами проверят готовность. Иначе игра ждёт резолва init() десятки секунд,
       пока грузятся CDN (unpkg/jsdelivr/vkplay.ru). */
    if (!_sdk) {
      _sdk = makeYsdk();
      /* wz-shop и другие общие модули ищут фасад по window.ysdk / YaGames.__ysdk —
         без этого они уходят в Robokassa вместо paymentFrame */
      try { window.ysdk = _sdk; } catch (e) {}
      try { window.YaGames.__ysdk = _sdk; } catch (e) {}
      info('ysdk-фасад выложен в window.ysdk (мгновенно)');
    }
    return Promise.resolve(_sdk);
  }
  window.VK_PLAY.getSdk = sdkOnce;
  /* window.YaGames ставим СРАЗУ, не дожидаясь bridge/iframeApi: игра вполне
     может вызвать YaGames.init() раньше. init() сам дождётся готовности. */
  if (!window.YaGames) {
    window.YaGames = { init: sdkOnce };
    info('window.YaGames установлен синхронно (VK-фасад)');
  }
  if (window.VK_PLAY_AUTOINIT !== false) { window.VK_PLAY.ready.catch(function () {}); }
})();
