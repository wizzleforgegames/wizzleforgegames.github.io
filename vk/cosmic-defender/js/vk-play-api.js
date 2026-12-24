/* vk-play-api.js — обёртка над VK Play iframe API (mailru.core.js).
 * При запуске в iframe VK Play — инициализирует window.vkPlayApi.
 * При локальном тестировании (не в iframe) — mock для отладки.
 */
(function () {
  'use strict';

  // GMRID из кабинета VK Play (vkplay.ru/developer)
  var GMRID = '51212';

  window.vkPlayUser = null;
  window.vkPlayReady = false;

  // Проверка: мы внутри iframe VK Play И mailru.core.js загружен?
  var isInIframe = (window.self !== window.top);
  var hasIframeApi = (typeof window.iframeApi === 'function');

  if (!isInIframe || !hasIframeApi) {
    console.log('[VK Play] Not in VK Play iframe — standalone mock mode');
    window.vkPlayApi = {
      paymentFrame: function (opts) {
        console.log('[VK Play mock] paymentFrame called:', opts);
        setTimeout(function () {
          if (opts && typeof opts.callback === 'function') {
            opts.callback({ success: false, reason: 'standalone_mode' });
          }
        }, 300);
      },
      authUser: function () { return Promise.resolve(null); },
      getUserInfo: function () { return Promise.resolve(null); }
    };
    window.vkPlayReady = true;
    return;
  }

  var callbacks = {
    appid: GMRID,
    getLoginStatusCallback: function (status) {
      console.log('[VK Play] login status:', status);
      window.vkPlayStatus = status;
      if (status && (status.loggedIn || status.auth)) {
        window.vkPlayUser = status.user || { uid: status.uid || 'vk_user' };
        console.log('[VK Play] user:', window.vkPlayUser);
      } else {
        window.vkPlayUser = null;   // гость: играем без входа, вход — только по нужде
      }
    },
    paymentReceivedCallback: function (data) {
      console.log('[VK Play] paymentReceived:', data);
      /* платформа сообщает об оплате ТОЛЬКО колбэками инициализации —
         через них и закрываем ожидание покупки в vk-hook.js */
      try { if (typeof window.__vkPayCb === 'function') window.__vkPayCb('ok', data); } catch (e) {}
    },
    paymentWindowClosedCallback: function () {
      console.log('[VK Play] paymentWindowClosed');
      try { if (typeof window.__vkPayCb === 'function') window.__vkPayCb('closed'); } catch (e) {}
    },
    paymentCanceledCallback: function (d) {
      console.log('[VK Play] paymentCanceled:', d);
      try { if (typeof window.__vkPayCb === 'function') window.__vkPayCb('cancel', d); } catch (e) {}
    },
    userInfoCallback: function (u) {
      console.log('[VK Play] userInfo:', u);
      var id = u && (u.uid || u.user_id || u.userId || (u.user && (u.user.uid || u.user.id)));
      if (id) window.vkPlayUser = { uid: String(id), hash: (u && u.hash) || '' };
    },
    registerUserCallback: function (r) {
      console.log('[VK Play] registerUser:', r);
      if (r && r.uid) window.vkPlayUser = { uid: String(r.uid), hash: r.hash || '' };
    },
    errorCallback: function (err) {
      console.warn('[VK Play] error:', err);
    }
  };

  try {
    iframeApi(callbacks).then(function (api) {
      window.vkPlayApi = api;
      window.vkPlayReady = true;
      console.log('[VK Play] API ready');
      // статус игрока + регистрация записи: без registerUser платформа отвечает
      // "User not found" на /billing/frame и /billing/item/list
      try {
        if (typeof api.getLoginStatus === 'function') api.getLoginStatus();
        if (typeof api.userInfo === 'function') setTimeout(function () { try { api.userInfo(); } catch (e) {} }, 900);
        if (typeof api.registerUser === 'function') {
          setTimeout(function () { try { api.registerUser(); } catch (e) {} }, 1500);
        }
      } catch (e) {}
      // ВАЖНО: authUser() при старте НЕ зовём — VK Play из-за этого уходил
      // в цикл «запрос входа → callback игнорируется → снова вход».
      // Вход запрашиваем только явно (магазин/сохранение) и не чаще раза в минуту.
      window.vkAuth = function () {
        if (window.vkPlayUser) return Promise.resolve(window.vkPlayUser);
        var t = Date.now();
        if (window._vkAuthAt && t - window._vkAuthAt < 60000) {
          console.log('[VK Play] auth уже запрашивали недавно — пропускаем');
          return Promise.resolve(null);
        }
        window._vkAuthAt = t;
        try {
          if (typeof api.authUser === 'function') api.authUser();
        } catch (e) { console.warn('[VK Play] authUser err', e); }
        return Promise.resolve(null);
      };
    }).catch(function (err) {
      console.warn('[VK Play] API init failed, using mock:', err);
      window.vkPlayApi = {
        paymentFrame: function (opts) {
          if (opts && typeof opts.callback === 'function') {
            opts.callback({ success: false, reason: 'init_failed' });
          }
        }
      };
      window.vkPlayReady = true;
    });
  } catch (e) {
    console.warn('[VK Play] iframeApi threw, using mock:', e);
    window.vkPlayApi = {
      paymentFrame: function (opts) {
        if (opts && typeof opts.callback === 'function') {
          opts.callback({ success: false, reason: 'api_crash' });
        }
      }
    };
    window.vkPlayReady = true;
  }
})();
