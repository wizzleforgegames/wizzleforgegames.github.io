/* main.js — инициализация, язык, ресайз, автосейв */
(function(){
"use strict";
var S=window.S, C=window.C;

function detectLang(){
  try{
    if(window.YSDK && window.YSDK.available()){
      var l=(window.YSDK.lang()||'').toLowerCase();
      if(l.indexOf('ru')===0) return 'ru';
      if(l.indexOf('en')===0) return 'en';
    }
  }catch(e){_e("js/main.js:13",e)}
  var n=(window.navigator.language||'ru').toLowerCase();
  return (n.indexOf('en')===0)?'en':'ru';
}
window.strings_set=function(lang){
  window.curLang=(lang==='en')?'en':'ru';
  try{ localStorage.setItem('starpatrol_lang',window.curLang); }catch(e){_e("js/main.js:19",e)}
};
function getLang(){
  try{ var l=localStorage.getItem('starpatrol_lang'); if(l) return l; }catch(e){_e("js/main.js:22",e)}
  return detectLang();
}
window.saveSave=function(d){ S.save(d); };

try{ window.YSDK.boot(); }catch(e){_e("js/main.js:27",e)}
window._loadT=Date.now();   // отсчёт для time-to-first-reward

window.onload=function(){
  var canvas=document.getElementById('game');
  window.A.init();
  window.curLang=getLang();
  var save=S.load();
  if(save.lang) window.curLang=save.lang;
  window.strings_set(window.curLang);
  window.A.setVol(save.vol,save.music,save.sfx);

  window.UI.init();
  var Game=window.G.Game;
  Game.init(canvas,save);
  Game.setLang(window.curLang);
  window.I.autoFire=save.autofire!==false;
  S.save(save);

  Game.state='menu';
  try{ Game._demo(); }catch(e){_e("js/main.js:47",e)}
  var v=S.visit(save);
  try{ S.sessStart(save); }catch(e){_e("js/main.js:49",e)}   // метрика сессии: сектора/минуты за заход
  var hasProgress=(save.stats&&save.stats.runs>0)||((save.bestLevel||0)>0);
  if(hasProgress && v.away>45*60000){ window.UI.showWelcome(v); }
  else window.UI.showMenu();
  try{ window.YSDK.ready&&window.YSDK.ready(); }catch(e){_e("js/main.js:53",e)}
  /* ttiReady(): «первая интерактивная отрисовка» — меню уже нарисовано и кнопки
     нажимаются. Требование Яндекс Игр; в коде этого вызова не было вовсе, хотя
     в docs/YANDEX_GAMES_CHECKLIST.md он был записан как выполненный. Два кадра
     выдерживаем специально: площадка считает TTI моментом после реальной
     отрисовки, а не после вставки DOM. Поймано tests/perf.js (счётчик в стабе
     SDK). */
  try{ requestAnimationFrame(function(){ requestAnimationFrame(function(){
    try{ window.YSDK.ttiReady&&window.YSDK.ttiReady(); }catch(e){_e("js/main.js:tti",e)}
  }); }); }catch(e){_e("js/main.js:ttiraf",e)}

  // облачный сейв Яндекса: если там прогресс больше — берём его
  try{
    window.YSDK.onReady&&window.YSDK.onReady(function(){
      window.S.cloudLoad(function(cd){
        if(!cd) return;
        var a=Game.save, b=window.S.migrate(cd);
        if((b.bestLevel||0)>(a.bestLevel||0) || (b.credits||0)>(a.credits||0)*2){
          window.S.save(b); Game.save=window.S.ensureDaily(b);
          window.I.autoFire=Game.save.autofire!==false;
          window.UI.showMenu();
        }
      });
    });
    window.YSDK.onPause&&window.YSDK.onPause(function(){
      if(Game.state==='playing'&&!Game.paused) Game.togglePause();
    });
    window.YSDK.backHint&&window.YSDK.backHint(function(){
      if(Game.state==='playing'){ if(!Game.paused) Game.togglePause(); }
      else if(Game.state!=='menu'){ window.UI.showMenu(); }
    });
  }catch(e){_e("js/main.js:84",e)}

  var rt=0;
  function onResize(){
    clearTimeout(rt);
    rt=setTimeout(function(){ Game.resize(); },120);
  }
  window.addEventListener('resize',onResize);
  window.addEventListener('orientationchange',onResize);
  if(window.visualViewport) window.visualViewport.addEventListener('resize',onResize);

  function leave(){
    // уходим — отправляем конвой: он идёт, пока игрока нет (вторая сессия в день)
    try{ window.S.jobStart(Game.save); }catch(e){_e("js/main.js:97",e)}
    try{ window.S.patrolArm(Game.save); }catch(e){_e("js/main.js:98",e)}
    try{ window.S.save(Game.save); }catch(e){_e("js/main.js:99",e)}
  }
  document.addEventListener('visibilitychange',function(){
    if(document.hidden){
      if(Game.state==='playing' && !Game.paused) Game.togglePause();
      leave();
    }
  });
  window.addEventListener('pagehide',leave);

  // автосейв + накопление времени игры
  setInterval(function(){
    window.S.ensureDaily(Game.save);
    S.save(Game.save);
  },9000);

  /* DS-074: офлайн-кэш. manifest.webmanifest лежал с DS-045, а Service Worker
     так и не появился: повторный заход с телефона снова тянул ~4 МБ, а в метро
     игра не открывалась вовсе. Регистрация только по http/https: на file://
     (наш же zip_smoke и «распаковал и открыл») регистрация падает ошибкой.
     Ставим после первого кадра, чтобы SW не конкурировал с загрузкой игры. */
  if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
    setTimeout(function(){
      try{ navigator.serviceWorker.register('sw.js').catch(function(e){ _e('js/main.js:sw',e); }); }
      catch(e){ _e('js/main.js:sw',e); }
    }, 4000);
  }
};
})();
