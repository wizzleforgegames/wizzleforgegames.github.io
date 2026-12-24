/* wz-iap.js — реальные деньги в «Звёздном дозоре»: «Без рекламы» + пакеты кредитов.
   Платёж берёт площадка (Яндекс / VK Play / RuStore-обёртка), на GitHub Pages —
   резервная платёжка. Вся механика оплаты в общем wz-shop.js, здесь только конфиг,
   выдача товара и гейт рекламы. Конфиг window.WZ_SHOP задаётся ДО wz-shop.js. */
(function () {
  'use strict';
  var LIST = [
    { id: 'noads', price: 149, kind: 'noads',
      t: { ru: 'Без рекламы', en: 'Remove ads' },
      d: { ru: 'Убирает полноэкранную рекламу между секторами. Награда ×2 и воскрешение остаются.',
           en: 'Removes full-screen ads between sectors. Reward ×2 and revive stay.' } },
    { id: 'cr_small', price: 79, kind: 'credits', cr: 2500,
      t: { ru: 'Груз кредитов', en: 'Credit crate' },
      d: { ru: 'Небольшая партия кредитов для ангара.', en: 'A small batch of credits for the hangar.' } },
    { id: 'cr_mid', price: 149, kind: 'credits', cr: 6000,
      t: { ru: 'Транспорт кредитов', en: 'Credit transport' },
      d: { ru: 'Хватает на одно дорогое оружие или несколько модулей.', en: 'Enough for one heavy weapon or several modules.' } },
    { id: 'cr_big', price: 299, kind: 'credits', cr: 15000,
      t: { ru: 'Конвой кредитов', en: 'Credit convoy' },
      d: { ru: 'Большая партия: сразу закрывает ветку прокачки.', en: 'A big batch: closes a whole upgrade branch.' } }
  ];
  function lang() {
    try { if (window.curLang) return window.curLang === 'en' ? 'en' : 'ru'; } catch (e) {}
    try { return localStorage.getItem('starpatrol_lang') === 'en' ? 'en' : 'ru'; } catch (e) { return 'ru'; }
  }
  function byId(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  function save() { try { return (window.G && window.G.Game && window.G.Game.save) || null; } catch (e) { return null; } }
  function iap() {
    var sv = save(); if (!sv) return null;
    if (!sv.iap || typeof sv.iap !== 'object') sv.iap = { noads: false, bought: {} };
    if (!sv.iap.bought || typeof sv.iap.bought !== 'object') sv.iap.bought = {};
    return sv.iap;
  }
  function noads() { var i = iap(); return !!(i && i.noads); }

  /* выдача: кредиты капают на счёт, «без рекламы» ставит флаг */
  function grant(id) {
    var p = byId(id), sv = save();
    if (!p || !sv) return false;
    var i = iap(); if (!i) return false;
    if (p.kind === 'noads') i.noads = true;
    else if (p.kind === 'credits') {
      var n = p.cr || 0;
      sv.credits = (sv.credits || 0) + n;
      try { sv.stats.earned = (sv.stats.earned || 0) + n; } catch (e) {}
    }
    i.bought[id] = (i.bought[id] || 0) + 1;
    try { window.S.save(sv); } catch (e) {}
    try { if (window.Game && window.Game.derive) window.Game.derive(); } catch (e) {}
    return true;
  }

  /* реклама в этой сборке: площадки без ad-SDK (APK с WZ_ADS=false) и покупка
     «без рекламы» — оба случая прячут рекламные кнопки и межстраничную */
  function adsAllowed() {
    if (window.WZ_ADS === false || window.WZ_ADS_ON === false) return false;
    if (noads()) return false;
    return true;
  }

  var API = {
    enabled: function () { return !window.WZ_NO_IAP; },
    list: function () {
      var L = lang(), out = [];
      for (var i = 0; i < LIST.length; i++) {
        var p = LIST[i];
        out.push({ id: p.id, price: p.price, kind: p.kind, cr: p.cr || 0,
                   title: p.t[L] || p.t.ru, desc: p.d[L] || p.d.ru });
      }
      return out;
    },
    noads: noads, adsAllowed: adsAllowed, grant: grant,
    buy: function (id) {
      if (!window.WzShop || !window.WzShop.buy) return Promise.resolve(false);
      return Promise.resolve(window.WzShop.buy(id)).then(function (ok) { return !!ok; },
                                                           function () { return false; });
    }
  };
  window.WZ_IAP = API;

  /* wz-shop уже отметил покупку в своём списке — выдаём по событию */
  window.addEventListener('wz-purchase', function (ev) {
    var id = ev && ev.detail && ev.detail.id; if (id) grant(id);
  });
  /* страховка после возврата с резервная платёжка: покупка есть, а товар не выдан */
  function restore() {
    try {
      var own = JSON.parse(localStorage.getItem('sp_iap_v1') || '[]');
      if (!own || !own.length) return;
      var i = iap(); if (!i) return;
      for (var k = 0; k < own.length; k++) {
        var p = byId(own[k]); if (!p) continue;
        if (p.kind === 'noads' && !i.noads) grant(p.id);
      }
    } catch (e) {}
  }
  try { window.WZ_IAP.restore = restore; } catch (e) {}
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(restore, 300);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(restore, 300); });

  /* конфиг общего магазина: свои товары, свой ключ LS, СВОЙ интерфейс
     (mount нет — кнопки рисует ангар игры) */
  var L0 = lang();
  var PRODS = [];
  for (var i = 0; i < LIST.length; i++) {
    var p = LIST[i];
    PRODS.push({ id: p.id, price: p.price, title: p.t[L0] || p.t.ru, desc: p.d[L0] || p.d.ru });
  }
  window.WZ_SHOP = { products: PRODS, ach: [], store: 'sp_iap_v1', achStore: 'sp_ach_v1', lbStore: 'sp_lb_v1', mount: null };
})();
