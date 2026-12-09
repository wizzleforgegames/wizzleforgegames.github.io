/* ysdk.js — Яндекс Игры (SDK v2) с полной деградацией.
   file://: SDK не загружается вовсе (ноль запросов, ноль ошибок в консоли),
   все вызовы работают как no-op. Везде try/catch: игра не должна падать,
   если SDK не загрузился, заблокирован или вернулся неожиданным. */
(function(){
"use strict";
var Y={
  sdk:null,
  state:'off',                 // off | loading | ready | failed
  _lang:null, _tld:null, _ctx:null,
  _readySent:false, _pauseCbs:[], _resumeCbs:[], _readyCbs:[],

  boot:function(){
    try{
      // SDK может быть внедрён площадкой (или тестом) ДО нашего скрипта — используем его
      if(window.YaGames){ this._init(); return; }
      if(window.WZ_NO_YSDK){ this.state='off'; return; }   // свой сайт: SDK площадки не нужен
      var pr=location.protocol;
      if(pr==='file:'||pr==='blob:'||pr==='data:'){ this.state='off'; return; }   // file://: не грузим SDK вовсе
      var s=document.createElement('script');
      s.src='https://yandex.ru/games/sdk/v2';
      s.async=true;
      s.onload=function(){ Y._init(); };
      s.onerror=function(){ Y.state='failed'; Y._fire(Y._readyCbs); };
      (document.head||document.documentElement).appendChild(s);
    }catch(e){ this.state='failed'; }
  },

  _init:function(){
    this.state='loading';
    try{
      var pr=window.YaGames.init();
      if(!pr||!pr.then){ this.state='failed'; this._fire(this._readyCbs); return; }
      var self=this;
      pr.then(function(ysdk){
        self.sdk=ysdk; self.state='ready';
        try{ var i18n=ysdk.environment&&ysdk.environment.i18n;
             if(i18n){ self._lang=(i18n.lang||'').toLowerCase()||null; self._tld=i18n.tld||null; } }catch(e){_e("js/ysdk.js:37",e)}
        try{ self._ctx=ysdk.environment?ysdk.environment.getContext():null; }catch(e){_e("js/ysdk.js:38",e)}
        try{
          var g=ysdk.gameplayApi||ysdk.GameplayAPI;
          if(g){
            if(g.onPause) g.onPause(function(){ Y._fire(Y._pauseCbs); });
            if(g.onResume) g.onResume(function(){ Y._fire(Y._resumeCbs); });
          }
        }catch(e){_e("js/ysdk.js:45",e)}
        try{
          var p=ysdk.player||ysdk.Player;
          if(p&&p.init&&p.init.then) p.init().then(function(){},function(){});
        }catch(e){_e("js/ysdk.js:49",e)}
        if(self._readySent) self.ready();
        Y._fire(Y._readyCbs);
      },function(){ self.state='failed'; Y._fire(Y._readyCbs); });
    }catch(e){ this.state='failed'; this._fire(this._readyCbs); }
  },

  _fire:function(arr){ for(var i=0;i<arr.length;i++){ try{ arr[i](); }catch(e){_e("js/ysdk.js:56",e)} } },
  onReady:function(cb){ if(this.state==='ready'||this.state==='failed'){ cb(); } else this._readyCbs.push(cb); },
  available:function(){ return this.state==='ready'&&!!this.sdk; },
  /* доступна ли реклама СЕЙЧАС: SDK + ad-юниты сборки (APK без SDK -> false) */
  adsOk:function(){
    try{
      /* VK Play: браузерные игры не должны нести рекламную монетизацию —
         на площадке у нас только покупки, поэтому реклама там выключена. */
      if(/[?&](vk|vkplay)=1/.test(location.search)) return false;
      if(/(^|\.)(vkplay\.ru|games\.vk\.com)$/.test(location.hostname)) return false;
      if(!this.available()||!this.sdk||!this.sdk.adv) return false;
      if(window.WZ_ADS===false||window.WZ_ADS_ON===false) return false;
      if(window.WZ_IAP&&window.WZ_IAP.adsAllowed&&!window.WZ_IAP.adsAllowed()) return false;
      var a=this.sdk.adv;
      if(typeof a.isAvailable==='function'&&!a.isAvailable()) return false;
      return true;
    }catch(e){ return false; }
  },
  paysOk:function(){
    try{
      if(!this.available()||!this.sdk||!this.sdk.payments) return false;
      var p=this.sdk.payments;
      return !!(p.requestPurchase||p.purchase||p.getCatalogItems);
    }catch(e){ return false; }
  },

  lang:function(){ return this._lang; },          // 'ru' | 'en' | ...
  tld:function(){ return this._tld; },
  context:function(){ return this._ctx; },        // 'yandex' | 'games' | 'public' | 'cli'

  ready:function(){
    this._readySent=true;
    try{ var l=this.sdk&&(this.sdk.loadingApi||this.sdk.LoadingAPI); if(l&&l.ready) l.ready(); }catch(e){_e("js/ysdk.js:66",e)}
  },
  ttiReady:function(){
    this._ttiSent=true;
    try{ var l=this.sdk&&(this.sdk.loadingApi||this.sdk.LoadingAPI); if(l&&l.ttiReady) l.ttiReady(); }catch(e){_e("js/ysdk.js:70",e)}
  },

  onPause:function(cb){ this._pauseCbs.push(cb); },
  onResume:function(cb){ this._resumeCbs.push(cb); },

  // полноэкранный режим: сначала SDK (он умеет разворачивать игру внутри iframe Яндекса),
  // иначе — стандартный Fullscreen API браузера
  fullscreen:function(){
    try{
      var f=this.sdk&&(this.sdk.fullscreenApi||this.sdk.FullscreenAPI);
      if(f){
        if(f.isFullscreenAvailable&&!f.isFullscreenAvailable()) return false;
        if(f.requestFullscreen){ var r=f.requestFullscreen(); if(r&&r.catch) r.catch(function(){}); return true; }
      }
    }catch(e){_e("js/ysdk.js:85",e)}
    return false;
  },
  exitFullscreen:function(){
    try{
      var f=this.sdk&&(this.sdk.fullscreenApi||this.sdk.FullscreenAPI);
      if(f&&f.isFullscreen&&f.isFullscreen()&&f.exitFullscreen){ f.exitFullscreen(); return true; }
    }catch(e){_e("js/ysdk.js:92",e)}
    return false;
  },

  // облачный слот сохранения игрока
  // полноэкранная реклама: безопасный вызов с гарантированным колбэком
  adv:function(opts){
    var done=false;
    var fin=function(){ if(done) return; done=true; if(opts&&opts.onDone) opts.onDone(); };
    if(!this.available()||!this.sdk||!this.sdk.adv){ fin(); return; }
    try{
      var adv=this.sdk.adv;
      var show=adv.showFullscreenAdv||adv.showFullAdv||adv.showAdv;
      if(!show){ fin(); return; }
      show.call(adv,{onShow:function(){},onSuccess:fin,onClose:fin,onFailed:fin,onLoadingError:fin});
      setTimeout(fin,20000);
    }catch(e){ fin(); }
  },
  // вознаграждаемая реклама: видео по запросу игрока (кнопка), откат на full-screen
  advReward:function(o){
    var opts=(typeof o==='function')?{onDone:o}:(o||{});
    var done=false, ok=false;
    var fin=function(){ if(done) return; done=true; if(opts&&opts.onDone) opts.onDone(ok); };
    if(!this.available()||!this.sdk||!this.sdk.adv){ fin(); return; }
    try{
      var adv=this.sdk.adv;
      var show=adv.showRewardedVideo||adv.showAdv||adv.showFullAdv;
      if(!show){ fin(); return; }
      show.call(adv,{onShow:function(){},
        onSuccess:function(){ ok=true; fin(); },onClose:function(){ ok=true; fin(); },
        onFailed:fin,onLoadingError:fin});
      setTimeout(fin,20000);
    }catch(e){ fin(); }
  },
  playerSave:function(d){
    try{ var p=this.sdk&&(this.sdk.player||this.sdk.Player); if(p&&p.setData) p.setData(d,true); }catch(e){_e("js/ysdk.js:127",e)}
  },
  playerLoad:function(cb){
    var done=false, fin=function(v){ if(done)return; done=true; try{cb(v);}catch(e){_e("js/ysdk.js:130",e)} };
    try{
      var p=this.sdk&&(this.sdk.player||this.sdk.Player);
      if(!p||!p.getData) return fin(null);
      var r=p.getData();
      if(r&&r.then) r.then(function(d){ fin(d&&d.payload?d.payload:d); },function(){ fin(null); });
      else fin(r||null);
      setTimeout(function(){ fin(null); },4000);       // страховка: не ждать вечно
    }catch(e){ fin(null); }
  },
  playerClear:function(){
    try{ var p=this.sdk&&(this.sdk.player||this.sdk.Player); if(p&&p.removeData) p.removeData(); }catch(e){_e("js/ysdk.js:141",e)}
  },

  goal:function(name){ try{ if(this.sdk&&this.sdk.reachGoal) this.sdk.reachGoal(name); }catch(e){_e("js/ysdk.js:144",e)} },

  lbSet:function(name,score){
    try{ var l=this.sdk&&this.sdk.leaderboards;
      if(l&&l.setLeaderboardScore){ var r=l.setLeaderboardScore(name,score); if(r&&r.catch) r.catch(function(){}); }
    }catch(e){_e("js/ysdk.js:149",e)}
  },
  lbEnabled:function(name){
    try{ var l=this.sdk&&this.sdk.leaderboards; return !!(l&&l.isLeaderboardSupported&&l.isLeaderboardSupported(name)); }
    catch(e){ return false; }
  },

  // кнопка «назад» Яндекса (hints.backButton) — пауза вместо выхода из игры
  backHint:function(cb){
    try{
      var h=this.sdk&&this.sdk.hints;
      if(h&&h.backButton&&h.backButton.on) h.backButton.on(cb);
    }catch(e){_e("js/ysdk.js:161",e)}
  },
  rating:function(){
    try{ var r=this.sdk&&this.sdk.ratingPrompt; if(r&&r.canShow&&r.canShow()&&r.show) r.show(); }catch(e){_e("js/ysdk.js:164",e)}
  },
  feedback:function(){
    try{ var f=this.sdk&&this.sdk.feedbackPrompt; if(f&&f.canShow&&f.canShow()&&f.show) f.show(); }catch(e){_e("js/ysdk.js:167",e)}
  },
};
window.YSDK=Y;
})();
