/* wz-adapter.js — фасад Yandex-Games-совместимого SDK поверх нативного моста
   Android-обёртки Wizzle Forge (window.WizzleNative / window.Wizzle).
   Вставляется ПЕРВЫМ скриптом в index.html игровой сборки, чтобы код,
   написанный под Яндекс Игры (YaGames.init -> ysdk), получал рекламу,
   покупки и уведомления внутри APK без правок игры. */
(function () {
  'use strict';
  var N = (typeof WizzleNative !== 'undefined') ? WizzleNative : null;
  if (!N && !window.Wizzle) return;          // не в APK — не мешаем
  if (window.YaGames && window.YaGames.__wz) return;

  var H = {}, seq = 0;
  function on(kind, fn) { var k = kind + (++seq); H[k] = fn; return k; }
  var _prevCb = window.__wzCb;
  window.__wzCb = function (kind, ok, data) {
    try { if (_prevCb && _prevCb !== window.__wzCb) _prevCb(kind, ok, data); } catch (e) {}
    try { var f = H[kind]; if (f) { delete H[kind]; f(ok === '1' || ok === true, data); } } catch (e) {}
  };
  function call(m, args, cb) {
    if (!N || typeof N[m] !== 'function') { if (cb) cb(false, null); return; }
    var k = cb ? on(m, cb) : null;
    try { N[m].apply(N, (args || []).concat(k ? [k] : [])); }
    catch (e) { if (cb) { delete H[k]; cb(false, String(e)); } }
  }
  // родной мост: колбэки приходят window.__wzCb(kind, ok, data)
  var KIND = { adInterstitial: 'ad_interstitial', adRewarded: 'ad_rewarded',
               payBuy: 'pay', notifySchedule: 'notify' };
  function callLegacy(m, args, cb) {
    if (!N || typeof N[m] !== 'function') { if (cb) cb(false, null); return; }
    if (cb) H[KIND[m] || m] = cb;
    try { N[m].apply(N, args || []); } catch (e) { if (cb) { delete H[KIND[m] || m]; cb(false, String(e)); } }
  }
  var W = window.Wizzle || {};
  /* реклама в APK доступна только если собраны ad-юниты (wz-config.js);
     иначе ad-кнопки в игре должны быть скрыты — иначе мёртвая кнопка. */
  var ADS_ON = window.WZ_ADS !== false;
  window.WZ_ADS_ON = ADS_ON;

  function has(m) { return !!(N && typeof N[m] === 'function'); }
  function adInterstitial(cb) {
    if (!ADS_ON) { if (cb) cb(false, null); return; }
    if (has('adInterstitial')) return callLegacy('adInterstitial', [], cb);
    if (W.ad && W.ad.interstitial && W.ad.interstitial !== adInterstitial) return W.ad.interstitial(cb);
    if (cb) cb(false, null);
  }
  function adRewarded(cb) {
    if (!ADS_ON) { if (cb) cb(false, null); return; }
    if (has('adRewarded')) return callLegacy('adRewarded', [], cb);
    if (W.ad && W.ad.rewarded && W.ad.rewarded !== adRewarded) return W.ad.rewarded(cb);
    if (cb) cb(false, null);
  }
  function payBuy(sum, title, cb, prod) {
    if (has('payBuy')) return callLegacy('payBuy', [String(sum), String(title), String(prod || title || '')], cb);
    if (W.pay && W.pay.buy && W.pay.buy !== payBuy) return W.pay.buy(sum, title, cb, prod);
    if (cb) cb(false, null);
  }
  function notifySchedule(hours, title, text, cb) {
    if (has('notifySchedule')) return callLegacy('notifySchedule', [hours | 0, String(title), String(text)], cb);
    if (W.notify && W.notify.schedule && W.notify.schedule !== notifySchedule) return W.notify.schedule(hours, title, text, cb);
    if (cb) cb(false, null);
  }

  /* ---- ysdk-фасад ---- */
  var store = {};
  try { store = JSON.parse(localStorage.getItem('wz_player') || '{}'); } catch (e) {}
  var player = {
    getData: function () { return Promise.resolve(store); },
    setData: function (d) { store = Object.assign(store || {}, d || {}); try { localStorage.setItem('wz_player', JSON.stringify(store)); } catch (e) {} return Promise.resolve(); },
    isAuthorized: function () { return false; },
    showBannerAlert: function () {}, getStats: function () { return Promise.resolve({ gamesCount: 0, playsCount: 0 }); }
  };
  var adv = {
    showFullscreenAdv: function (o) { o = o || {}; adInterstitial(function (ok) { try { ok ? (o.onClose && o.onClose(true)) : (o.onError && o.onError({})); } catch (e) {} }); },
    showFullscreenAds: function (o) { adv.showFullscreenAdv(o); },
    showInterstitialAds: function (o) { adv.showFullscreenAdv(o); },
    showRewardedVideo: function (o) { o = o || {}; adRewarded(function (ok) {
      try { if (ok) o.onRewarded && o.onRewarded(); } catch (e) {}
      try { o.onClose && o.onClose(ok); } catch (e) {} }); },
    showRewardVideo: function (o) { adv.showRewardedVideo(o); },
    showBannerAdv: function () {}, hideBannerAdv: function () {},
    showStickyAdv: function () { return { hide: function () {}, show: function () {} }; },
    checkRewardedVideoAvailability: function (cb) { try { cb && cb(ADS_ON); } catch (e) {} },
    isAvailable: function () { return ADS_ON; },
    getAdvSettings: function () { return Promise.resolve({ ads: { fullScreenAdsShowFrequencyMs: 60000 } }); }
  };
  var purchases = [];
  try { purchases = JSON.parse(localStorage.getItem('wz_purchases') || '[]'); } catch (e) {}
  /* забрать результат платежа, если игрок вернулся из резервная платёжка (страница перезагрузилась) */
  try {
    if (N && typeof N.payResult === 'function') {
      var raw = N.payResult();
      if (raw && raw !== 'null') {
        var pr = JSON.parse(raw);
        if (pr && pr.ok) { purchases.push({ id: pr.desc, purchaseToken: 'wz-' + Date.now(), restored: true });
          try { localStorage.setItem('wz_purchases', JSON.stringify(purchases)); } catch (e2) {} }
        setTimeout(function () { try { window.dispatchEvent(new CustomEvent('wizzle-purchase', { detail: pr })); } catch (e3) {} }, 0);
      }
    }
  } catch (e) {}
  var payments = {
    init: function () { return Promise.resolve(); },
    initCatalog: function () { return Promise.resolve(); },
    getPrices: function () { return Promise.resolve((window.WZ_PRODUCTS || []).map(function (p) {
      return { id: p.id, productId: p.id, price: String(p.amount) + ' RUB', priceValue: String(p.amount), priceCurrencyCode: 'RUB', title: p.title, description: p.title };
    })); },
    getCatalogItems: function () { return payments.getPrices(); },
    getItemById: function (id) { var p = (window.WZ_PRODUCTS || []).filter(function (x) { return x.id === id; })[0]; return Promise.resolve(p ? Object.assign({ id: id }, p) : null); },
    getPurchases: function () { return Promise.resolve(purchases); },
    purchase: function (id) {
      var p = (window.WZ_PRODUCTS || []).filter(function (x) { return x.id === id; })[0];
      if (!p) return Promise.resolve({ success: false, canceled: true });
      return new Promise(function (res) {
        payBuy(Number(p.amount).toFixed(2), String(p.title || id), function (ok) {
          if (ok) { purchases.push({ id: id, purchaseToken: 'wz-' + Date.now() });
            try { localStorage.setItem('wz_purchases', JSON.stringify(purchases)); } catch (e) {} }
          res({ success: !!ok, canceled: !ok, id: id });
        }, id);
      });
    },
    requestPurchase: function (arg) {
      var id = (typeof arg === 'string') ? arg
             : ((arg && (typeof arg.item === 'string' ? arg.item
                        : (arg.item && (arg.item.id || arg.item.productId))) ) || (arg && arg.id) || '');
      if (!id) { var e0 = new Error('no item'); e0.code = 'PURCHASE_UNAVAILABLE'; return Promise.reject(e0); }
      return payments.purchase(id).then(function (r) {
        if (r && r.success) return { id: id, itemKey: id, purchaseToken: r.purchaseToken || ('wz-' + Date.now()) };
        var e = new Error('purchase canceled'); e.code = 'PURCHASE_CANCELED'; throw e;
      });
    },
    consumePurchase: function () { return Promise.resolve(); }
  };
  var ysdk = {
    adv: adv, payments: payments, player: player,
    getPlayer: function () { return Promise.resolve(player); },
    getPayments: function () { return Promise.resolve(payments); },
    environment: { i18n: { lang: 'ru' }, Tld: 'ru', DisplayLanguage: 'ru', theme: { color: 'light' }, appInfo: { lang: 'ru', tld: 'ru' } },
    features: { GameplayAPI: { start: function () {}, stop: function () {} }, LoadingAPI: { ready: function () {}, start: function () {}, stop: function () {} },
                MonetizationAPI: { showMonetizationPrompt: function () {}, hideMonetizationPrompt: function () {} } },
    events: { GameplayAPI: { start: function () {}, stop: function () {} }, EventType: {}, onEvent: function () {}, progressChanged: function () {} },
    leaderboards: { isAvailable: function () { return false; }, setScore: function () { return Promise.resolve(); },
                    getEntries: function () { return Promise.resolve({ userScore: null, entries: [] }); }, getDescription: function () { return Promise.resolve(null); } },
    stats: { event: function () {} },
    notifications: { schedule: function (h, t, x) { return new Promise(function (r) { notifySchedule(h, t, x, function (ok) { r(ok); }); }); },
                     cancel: function () { try { if (N) N.notifyCancel(); } catch (e) {} } },
    fullscreen: { request: function () { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } catch (e) {} } },
    share: function () {}, shareUrl: function () {}, feedback: function () {},
    readyGame: function () {}, loadingReady: function () {}, rateGame: function () {},
    isAvailableMethod: function () { return false; }, on: function () {}, lang: 'ru', langCode: 'ru'
  };
  var ysdkP = new Proxy(ysdk, {
    get: function (t, k) {
      if (k in t) return t[k];
      if (typeof k === 'symbol') return undefined;
      if (k === 'then' || k === 'catch' || k === 'finally' || k === 'toJSON' ||
          k === 'valueOf' || k === 'toString' || k === 'constructor' || k === 'nodeType' ||
          k === 'nodeName' || k === 'length' || k === 'splice') return undefined;
      return function () { return Promise.resolve(null); };
    }
  });
  /* ---- ежедневное «вернись и забери награду» (только нативные APK) ---- */
  var DAY = 20 * 3600 * 1000;   /* 20 ч = «новый день» */
  function dst() { try { return JSON.parse(localStorage.getItem('wz_daily') || '{}'); } catch (e) { return {}; } }
  function dsave(o) { try { localStorage.setItem('wz_daily', JSON.stringify(o)); } catch (e) {} }
  var d = dst(), now = Date.now(), fresh = !d.last || (now - d.last) >= DAY;
  d.streak = (d.streak || 0) + (fresh ? 1 : 0);
  if (!d.streak) d.streak = 1;
  d.last = now; d.fresh = fresh; dsave(d);
  window.WizzleDaily = {
    available: function () { return !!dst().fresh; },
    streak: function () { return dst().streak || 0; },
    claim: function () { var o = dst(); var f = !!o.fresh; o.fresh = false; dsave(o); return f ? o.streak : 0; },
    arm: function (hours, title, text) {
      notifySchedule(hours || 24, title || 'Награда за ожидание!',
        text || 'Заходи в игру и забери ежедневный бонус', null);
    }
  };
  try { window.WizzleDaily.arm(24); } catch (e) {}

  window.Wizzle = Object.assign(W, { isNative: true, ad: { interstitial: adInterstitial, rewarded: adRewarded },
    pay: { buy: payBuy }, notify: { schedule: notifySchedule, cancel: function () { try { if (N) N.notifyCancel(); } catch (e) {} } },
    daily: window.WizzleDaily });
  window.YaGames = { __wz: true, init: function () { return Promise.resolve(ysdkP); } };
})();
