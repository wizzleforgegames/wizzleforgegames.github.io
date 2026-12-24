/* utils.js — математика и вспомогательные функции (глобальный Namespace G.utils) */
(function(){
"use strict";
var U = {};
U.TAU = Math.PI*2;
U.LERP = function(a,b,t){ return a+(b-a)*t; };
U.CLAMP = function(v,lo,hi){ return v<lo?lo:(v>hi?hi:v); };
U.RANDOM = function(a,b){ return a+Math.random()*(b-a); };
U.RANDOM_INT=function(a,b){ return Math.floor(a+Math.random()*(b-a+1)); };
U.CHANCE=function(p){ return Math.random()<p; };
U.ANGLerp=function(a,b,t){
  var d=((b-a+Math.PI)%U.TAU)-Math.PI;
  if(d<-Math.PI)d+=U.TAU;
  return a+d*t;
};
U.ANGDIST=function(a,b){var d=Math.abs((a-b)%U.TAU);if(d>Math.PI)d=U.TAU-d;return d;};
U.ANGerp=U.ANGLerp;
U.DIST2=function(ax,ay,bx,by){var dx=ax-bx,dy=ay-by;return dx*dx+dy*dy;};
/* расстояние от ОТРЕЗКА (x0,y0)->(x1,y1) до точки, в квадрате. нужно для
   «протянутой» коллизии пуль: точечная проверка на 30 fps пропускает
   врага насквозь (пуля 900 px/с за кадр проходит 45 px, а радиус мита 14) */
U.SEGD2=function(x0,y0,x1,y1,cx,cy){
  var dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy,t=L2?((cx-x0)*dx+(cy-y0)*dy)/L2:0;
  if(t<0)t=0;else if(t>1)t=1;
  var qx=x0+dx*t-cx,qy=y0+dy*t-cy;return qx*qx+qy*qy;};
U.DIST=function(ax,ay,bx,by){return Math.sqrt(U.DIST2(ax,ay,bx,by));};
U.VLENGTH=function(x,y){return Math.sqrt(x*x+y*y);};
U.PICK=function(arr){return arr.length?arr[U.RANDOM_INT(0,arr.length-1)]:null;};
U.PICKW=function(w){            // взвешенный выбор из {ключ:вес}
  var tot=0,k; for(k in w) tot+=w[k];
  var r=Math.random()*tot;
  for(k in w){ r-=w[k]; if(r<=0) return k; }
  return null;
};
U.MOD=function(v,n){return ((v%n)+n)%n;};
/* 1770 показывалось как 17.7k: деление на 10 вместо 1000 завышало в 10 раз
   кредиты в HUD, цены ангара и награды. 1770 -> 1.7k, 1234567 -> 1.2M */
U.formatNum=function(n){
  n=Math.floor(n||0);
  if(n<1000)return ''+n;
  if(n<1e6)return (Math.floor(n/100)/10)+'k';
  return (Math.floor(n/100000)/10)+'M';
};
U.round2=function(v){return Math.round(v*100)/100;};
// обрезка строки с многоточием под ширину (HUD на узких экранах не должен залезать за панель)
U.fit=function(ctx,text,maxW){
  text=String(text);
  if(ctx.measureText(text).width<=maxW) return text;
  var t=text;
  while(t.length>3 && ctx.measureText(t+'\u2026').width>maxW) t=t.slice(0,-1);
  return t+'\u2026';
};
// seeded RNG (mulberry32) для детерминированных секторов
U.seedRandom=function(seed){
  var a=seed>>>0;
  return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
};
U.now=function(){return performance.now();};
/* Пустой catch(e){} — главный источник «мёртвых фич»: страница не падает, а
   функция не работает (так две недели жил мёртвый зум: window.G._zbase не
   существовал, вызов падал в try/catch). _e пишет тег в окно-журнал, тесты
   читают window.__err и падают, если фича молча сломалась. */
/* DS-074: метка «js/файл:строка» в тегах разъезжалась (в play.js _e("js/play.js:1098")
   стоял на реальной строке 1140, сдвиг до 40+ строк). Инженер, читающий журнал
   тихих падений, шёл бы не туда. Теперь адрес дописывается сам из стека вызова,
   а числовые теги в коде проверяет tests/unit.js (и чинит tools/fix_errtags.js). */
window._e=function(tag,err){
  try{
    var L=window.__err||(window.__err=[]);
    if(L.length<400) L.push(tag+_ewhere(err)+': '+((err&&err.message)||err));
  }catch(x){}
};
/* Откуда позвали _e: берём первую строку стека вне utils.js. Если у ошибки есть
   свой stack — он точнее (указывает на место броска), но в нём может не быть
   вызова _e, поэтому сначала пробуем его, а иначе — стек самого _e. */
function _ewhere(err){
  try{
    var s=((err&&err.stack)||'')+'\n'+((new Error()).stack||'');
    var m=s.match(/(?:\(|\s)((?:https?:\/\/|file:\/\/)?[^()\s]*\/(?:js|css)\/[a-z0-9_]+\.js):(\d+):\d+/g);
    if(!m) return '';
    for(var i=0;i<m.length;i++){
      var q=m[i].match(/([^/\s]+\.js):(\d+):/);
      if(q&&q[1]!=='utils.js') return q[1]+':'+q[2];
    }
  }catch(x){}
  return '';
}
window.G = window.G||{};
window.G.utils = U;
})();
