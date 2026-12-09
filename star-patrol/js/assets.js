/* assets.js — визуальный слой: растровые спрайты (Kenney, CC0) + процедурные эффекты.
   Все спрайты — из одного набора (Kenney Space Shooter / UFO), единый стиль.
   Загрузка через new Image() с относительными путями (работает через file://). */
(function(){
"use strict";

/* ---------- ЕДИНАЯ ПАЛИТРА (эффекты, UI, подсветки) ---------- */
var P = {
  bg:        '#070b16',
  hull:      '#e8eefc', hullDark:'#8d9ab8',
  accent:    '#4fd1ff', accentDim:'#2b6f96',
  engine:    '#7fd0ff', engineHot:'#eaf7ff',
  shield:    '#4fd1ff', shieldDim:'#33507a',
  bullet:    '#b6f2ff', enemyBullet:'#ff8fa3',
  star:      '#cfe0ff', starHot:'#ffffff',
  station:   '#4fd1ff', stationWarm:'#ffd166',
  ok:        '#57e08c', warn:'#ffb347', bad:'#ff5c72',
  res: {
    scrap:   {base:'#8fa3c9', edge:'#c9d6ee', glow:'rgba(143,163,201,0.55)'},
    circuit: {base:'#2f8f5f', edge:'#57e08c', glow:'rgba(87,224,140,0.55)'},
    magnet:  {base:'#2b6f96', edge:'#4fd1ff', glow:'rgba(79,209,255,0.6)'},
    crystal: {base:'#6b4fb0', edge:'#b388ff', glow:'rgba(179,136,255,0.6)'},
    fuel:    {base:'#a8762a', edge:'#ffd166', glow:'rgba(255,209,102,0.55)'},
    quantum: {base:'#a8459b', edge:'#ff9ff0', glow:'rgba(255,159,240,0.6)'},
  },
  haz: {
    rock:     {base:'#4a4238', edge:'#7d7161', glow:'rgba(0,0,0,0.45)'},
    asteroid: {base:'#5b5145', edge:'#93866f', glow:'rgba(0,0,0,0.5)'},
    drone:    {base:'#3a2430', edge:'#ff5c72', glow:'rgba(255,92,114,0.55)'},
    mine:     {base:'#3d3320', edge:'#e0a12a', glow:'rgba(224,161,42,0.55)'},
    boss:     {base:'#40202c', edge:'#ff5c72', glow:'rgba(255,92,114,0.6)'},
    vortex:   {base:'#2a2338', edge:'#ffd166', glow:'rgba(255,209,102,0.55)'},
    turret:   {base:'#3a2028', edge:'#ff5c72', glow:'rgba(255,92,114,0.5)'},

  },
};

/* ---------- РЕЕСТР СПРАЙТОВ ---------- */
var FILES = {
  ship:       {dir:'ship/',   pre:'ship_',  names:['blue','green','orange','red','void','gold','dmg1','dmg2','dmg3']},
  rock:       {dir:'rock/',   pre:'rock_',  names:['big1','big2','big3','big4','med1','med2','small1','small2','tiny1','tiny2']},
  rockbrown:  {dir:'rock/',   pre:'rock_brown_', names:['big1','big2','big3','big4','med1','med2','small1','small2']},
  enemyred:   {dir:'enemy/',  pre:'enemy_red', names:['1','2','3','4','5']},
  enemyblack: {dir:'enemy/',  pre:'enemy_black', names:['1','2','3','4','5']},
  enemyblue:  {dir:'enemy/',  pre:'enemy_blue', names:['1','2','3']},
  mine:       {dir:'mine/',   pre:'mine_',  names:['1','2']},
  ufo:        {dir:'ufo/',    pre:'ufo_',   names:['blue','green','red','yellow']},
  turret:     {dir:'turret/', pre:'turret_base_', names:['big','small']},
  boss:       {dir:'boss/',   pre:'boss_',  names:['1','2']},
  station:    {dir:'station/',pre:'station_',names:['base']},
  planet:     {dir:'planet/', pre:'planet', ext:'jpg', names:['00','01','02','03','04','05','06','07','08','09']},
  prop:       {dir:'prop/',   pre:'prop_',  names:['derelict','dish','dome','relay','solar_blue','solar_yellow','station_yellow']},
  bio:        {dir:'bio/',    pre:'astronaut_', names:['orange','white']},
  deb:        {dir:'debris/', pre:'deb_',   names:['circuit1','circuit2','crystal1','crystal2','fuel1','fuel2',
                'girder1','girder2','girder3','hull1','hull2','magnet1','magnet2','module1','module2',
                'panel1','panel2','quantum1','quantum2','scrap1','scrap2','scrap3']},
  laser:      {dir:'laser/',  pre:'laser_', names:['blue','blue2','red','red2']},
  flame:      {dir:'flame/',  pre:'flame_', names:['blue','blue2','yellow']},
  pu:         {dir:'powerup/',pre:'',       names:['star_gold','star_silver','star_bronze','powerupBlue_star',
                'powerupBlue_bolt','pill_blue']},
  fx:         {dir:'fx/',     pre:'',       names:['cloud1','cloud2','cloud3','shield1','shield2','shield3',
                'smoke1','smoke2','smoke3','smoke4','spark1','spark2','spark3','speed',
                'beam_soft1','beam_soft2','beam_soft3']},
};
var IMG={}, ST={total:0,ok:0,fail:0,started:false};
function loadAll(){
  if(ST.started) return; ST.started=true;
  Object.keys(FILES).forEach(function(g){
    var f=FILES[g];
    f.names.forEach(function(n){
      var key=g+'.'+n, path='assets/img/'+f.dir+f.pre+n+'.'+(f.ext||'png');
      var im=new Image();
      im.onload=function(){ ST.ok++; A._neb=null; A._nebKey=''; };
      im.onerror=function(){ ST.fail++; };
      im.src=path;
      IMG[key]=im;
    });
  });
  ST.total=Object.keys(IMG).length;
}
function url(k){
  var i=k.indexOf('.'); if(i<0) return '';
  var f=FILES[k.slice(0,i)]; if(!f) return '';
  return 'assets/img/'+f.dir+f.pre+k.slice(i+1)+'.'+(f.ext||'png');
}
function spr(k){ var im=IMG[k]; return (im && im.complete && im.naturalWidth>0) ? im : null; }
// рисует спрайт по центру; size = желаемый максимальный габарит в px
function drawSpr(ctx,k,x,y,size,ang,alpha){
  var im=spr(k); if(!im) return false;
  var w=im.naturalWidth,h=im.naturalHeight;
  var s=size/Math.max(w,h);
  var dw=Math.max(1,w*s), dh=Math.max(1,h*s);
  ctx.save();
  ctx.translate(x,y);
  if(ang) ctx.rotate(ang);
  if(alpha!=null) ctx.globalAlpha=alpha;
  ctx.drawImage(im,-dw*0.5,-dh*0.5,dw,dh);
  ctx.restore();
  return true;
}
/* Спрайты с «носом» (корабль, враги, боссы, пули) в исходных файлах смотрят
   ВВЕРХ, а игровой угол отсчитывается от +X. Без доворота на 90° нос смотрит
   вбок: на скрине ship.blue при angle=0 «ёлкой» вверх (жалоба «корабль криво»).
   dir() — единственный способ нарисовать направленный спрайт. */
function dir(ctx,k,x,y,size,ang,alpha){
  return drawSpr(ctx,k,x,y,size,(ang||0)+Math.PI/2,alpha);
}
function pick(list,seed){
  if(!list||!list.length) return null;
  var i=Math.abs(Math.floor(seed||0))%list.length;
  return list[i];
}

/* ---------- маппинг игровых сущностей на спрайты ---------- */
var DEB_SPR={
  scrap:   ['deb.scrap1','deb.scrap2','deb.scrap3','deb.girder1','deb.girder2','deb.girder3','deb.hull1','deb.hull2'],
  circuit: ['deb.circuit1','deb.circuit2','deb.panel1','deb.panel2'],
  magnet:  ['deb.magnet1','deb.magnet2','pu.powerupBlue_bolt'],
  crystal: ['deb.crystal1','deb.crystal2','pu.pill_blue'],
  fuel:    ['deb.fuel1','deb.fuel2'],
  quantum: ['pu.star_gold','pu.star_silver','deb.quantum1','deb.quantum2'],
};
var HAZ_SPR={
  asteroid:['rock.big1','rock.big2','rock.big3','rock.big4'],
  rock:    ['rockbrown.big1','rockbrown.big2','rockbrown.med1','rockbrown.med2','rock.med1','rock.med2'],
  drone:   ['enemyred.1','enemyred.2','enemyred.3','enemyred.4','enemyred.5'],
  mine:    ['mine.1','mine.2'],
  boss:    ['boss.1','boss.2'],
  vortex:  ['ufo.yellow','ufo.green'],
  turret:  ['ufo.red'],
};
var SKIN_SPR={default:'ship.blue',gold:'ship.orange',red:'ship.red',green:'ship.green',void:'ship.void'};
var PROP_SETS=[
  ['prop.relay','prop.solar_blue','bio.astronaut_white','prop.relay'],
  ['prop.solar_yellow','prop.relay','prop.dish','bio.astronaut_orange'],
  ['prop.derelict','prop.dish','bio.astronaut_white','prop.relay'],
  ['prop.dish','prop.station_yellow','prop.derelict','prop.dome'],
  ['prop.station_yellow','prop.solar_blue','prop.derelict','bio.astronaut_orange'],
  ['prop.derelict','prop.dome','prop.dish','bio.astronaut_white'],
  ['prop.derelict','prop.dish','prop.station_yellow','prop.relay'],
];

function pickDebrisSpr(type,rnd){ var l=DEB_SPR[type]||DEB_SPR.scrap; return l[Math.floor(rnd()*l.length)]; }
// Кодекс обломков: все варианты спрайтов (22 шт.) — коллекционная цель «собрать все виды».
if(window.C) C.CODEX=(function(){ var out=[]; var ord=window.C.DEBRIS_ORDER||Object.keys(DEB_SPR);
  for(var i=0;i<ord.length;i++){ var t=ord[i], l=DEB_SPR[t]||[];
    for(var j=0;j<l.length;j++) out.push({spr:l[j], type:t}); }
  return out; })();
function pickHazardSpr(type,r,rnd){
  if(type==='asteroid') return r>=22 ? pick(HAZ_SPR.asteroid, rnd()*4) : pick(['rock.med1','rock.med2','rock.small1','rock.small2'], rnd()*4);
  if(type==='rock')     return r>=16 ? pick(HAZ_SPR.rock, rnd()*6) : pick(['rockbrown.small1','rockbrown.small2','rock.tiny1','rock.tiny2'], rnd()*4);
  if(type==='drone')    return pick(HAZ_SPR.drone, rnd()*5);
  if(type==='mine')     return pick(HAZ_SPR.mine, rnd()*2);
  if(type==='boss')     return pick(HAZ_SPR.boss, rnd()*2);
  if(type==='vortex')   return pick(HAZ_SPR.vortex, rnd()*2);
  if(type==='turret')   return 'ufo.red';
  return null;
}
var PROP_SIZE={
  'prop.derelict':[130,190], 'prop.dish':[110,160], 'prop.dome':[50,80],
  'prop.relay':[40,62], 'prop.solar_blue':[110,150], 'prop.solar_yellow':[110,150],
  'prop.station_yellow':[120,165], 'bio.astronaut_orange':[26,38], 'bio.astronaut_white':[26,38],
};
function propSize(key,rnd){
  var r=PROP_SIZE[key]||[50,90];
  return r[0]+rnd()*(r[1]-r[0]);
}
function pickProps(sectorIdx,rnd){
  var set=PROP_SETS[(sectorIdx||0)%PROP_SETS.length];
  var out=[], n=3+Math.floor(rnd()*3);
  for(var i=0;i<n;i++) out.push(set[Math.floor(rnd()*set.length)]);
  return out;
}

var A={
  PAL:P,
  preload:loadAll,
  img:spr,
  spr:spr,
  drawSpr:drawSpr,
  dir:dir,
  pickDebrisSpr:pickDebrisSpr,
  // путь к файлу спрайта по ключу — нужен DOM-интерфейсу (<img src=...>), canvas тут ни при чём
  path:function(k){
    var d=String(k||'').split('.'); var g=d[0], n=d.slice(1).join('_');
    var f=FILES[g]; if(!f) return '';
    var pre=f.pre||''; if(f.pre) pre=f.pre;
    // группы с pre:'' используют имя как есть, остальные — pre+имя
    var file=(f.pre? f.pre+n : n);
    return 'assets/img/'+f.dir+file+'.'+(f.ext||'png');
  },
  url:function(k){ return A.path(k); },
  has:function(k){ return !!IMG[k]; },
  pickHazardSpr:pickHazardSpr,
  pickProps:pickProps,
  propSize:propSize,
  sprStats:function(){return ST;},

  /* ---------- фон: параллакс звёзд (3 слоя) ---------- */
  stars:function(count,w,h){
    w=w||1280; h=h||720;
    var arr=[];
    for(var i=0;i<count;i++){
      var layer=1+(Math.random()*3|0);          // 1..3 — три слоя параллакса
      var r=Math.random();
      arr.push({x:Math.random()*w, y:Math.random()*h,
                s:0.35+r*r*1.7,                  // мелких звёзд больше, крупных меньше
                b:Math.random()*0.5+0.32, layer:layer, tw:Math.random()*6.28});
    }
    return arr;
  },
  // Параллакс считается от НАКОПЛЕННОГО смещения камеры (parx/pary), а не от скорости
  // за кадр. Раньше вызов был A.stars(n, H) — ширина мира попадала в аргумент w, а h
  // оставался undefined: все звёзды рождались в полоске y∈[0,1] у верхней кромки и
  // уползали вниз, не заворачиваясь (в правой части экрана звёзд не было вовсе).
  drawStars:function(ctx,stars,parx,pary,w,h,t,circ){
    parx=parx||0; pary=pary||0;
    for(var i=0;i<stars.length;i++){
      var s=stars[i], f=0.25+s.layer*0.33;
      var x=s.x-parx*f, y=s.y-pary*f-t*0.0012*s.layer;   // + медленный дрейф покоя
      x=((x%w)+w)%w; y=((y%h)+h)%h;
      // планета ближе к камере, чем звёзды: за её диском (и кольцом атмосферы) звёзд нет
      if(circ){ var ddx=x-circ.x, ddy=y-circ.y, rr=circ.r*1.02; if(ddx*ddx+ddy*ddy<rr*rr) continue; }
      var a=Math.min(1,s.b*(0.6+0.4*Math.sin(t*0.002+s.tw))*1.25);
      if(s.s>1.6){
        // яркие звёзды — спрайты звёзд из того же набора
        var k=s.s>2.0?'fx.spark1':'fx.spark2';
        if(drawSpr(ctx,k,x,y,s.s*6,0,a*0.85)) continue;
      }
      ctx.globalAlpha=a;
      ctx.fillStyle=s.b>0.8?P.starHot:P.star;
      ctx.beginPath();ctx.arc(x,y,s.s,0,Math.PI*2);ctx.fill();
      if(s.s>1.4){
        ctx.globalAlpha=a*0.4;ctx.strokeStyle=P.star;ctx.lineWidth=0.6;
        ctx.beginPath();ctx.moveTo(x-s.s*2.4,y);ctx.lineTo(x+s.s*2.4,y);
        ctx.moveTo(x,y-s.s*2.4);ctx.lineTo(x,y+s.s*2.4);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
  },
  // туманность: спрайт + индивидуальный оттенок сектора (различимые зоны).
// Фон статичен, а на 1920x1080 это два полноэкранных градиента + пять больших
// спрайтов с 'lighter' каждый кадр — поэтому результат кэшируется в offscreen
// (перерисовка только при смене размера/зума/сектора). Замер: 1920x1080 сектор 11
// был 31 fps, после кэша — см. docs/PROGRESS.md.
  _neb:null, _nebKey:'', _nebCirc:null, _lastCirc:null,
  nebula:function(ctx,w,h,sector,planetCfg){
    var tints=[
      ['rgba(40,20,80,0.26)','rgba(20,60,120,0.20)'],
      ['rgba(60,40,20,0.22)','rgba(20,50,110,0.20)'],
      ['rgba(70,20,60,0.22)','rgba(30,40,110,0.20)'],
      ['rgba(20,70,90,0.24)','rgba(60,20,90,0.20)'],
      ['rgba(30,90,70,0.22)','rgba(20,50,120,0.20)'],
      ['rgba(90,40,30,0.24)','rgba(40,20,90,0.22)'],
      ['rgba(110,30,50,0.28)','rgba(30,20,80,0.24)'],
    ];
    var sc=1;
    try{ var m=ctx.getTransform?ctx.getTransform():null; if(m&&m.a) sc=m.a; }catch(e){_e("js/assets.js:258",e)}
    var key=w+'x'+h+'@'+(Math.round(sc*100)/100)+'#'+(sector||0)+'p'+((planetCfg&&planetCfg.i)||'-');
    if(this._neb && this._nebKey===key){ ctx.drawImage(this._neb,0,0,w,h); return; }
    var target=ctx, tsc=sc;
    if(ctx.getTransform){
      var cw=Math.max(64,Math.round(w*sc)), chh=Math.max(64,Math.round(h*sc));
      var cc=document.createElement('canvas'); cc.width=cw; cc.height=chh;
      target=cc.getContext('2d'); target.setTransform(sc,0,0,sc,0,0);
    }
    var tt=tints[Math.abs(sector||0)%tints.length];
    var g=target.createRadialGradient(w*0.3,h*0.32,40,w*0.3,h*0.32,w*0.62);
    g.addColorStop(0,tt[0]);g.addColorStop(1,'rgba(7,11,22,0)');
    target.fillStyle=g;target.fillRect(0,0,w,h);
    var g2=target.createRadialGradient(w*0.76,h*0.72,30,w*0.76,h*0.72,w*0.5);
    g2.addColorStop(0,tt[1]);g2.addColorStop(1,'rgba(7,11,22,0)');
    target.fillStyle=g2;target.fillRect(0,0,w,h);
    // спрайтовые туманности из набора Kenney
    // «пыль» из спрайтовых облаков того же набора (мягкая текстура фона)
    target.save();
    target.globalCompositeOperation='lighter';
    var puff=['fx.cloud2','fx.cloud1','fx.cloud3'];
    for(var q=0;q<5;q++){
      var px=w*(0.12+0.2*q), py=h*(0.2+0.16*((q*7)%5));
      drawSpr(target,puff[q%3],px,py,Math.max(w,h)*(0.18+0.05*(q%3)),q*1.3,0.05+0.02*(q%2));
    }
    target.restore();
    // планета сектора — печатается прямо в кэш фона: за кадр это один blit,
    // а не огромный clip + поворот спрайта 2600x2600 (замер: 21.6 fps на 1920x1080)
    var planetReady=true;
    if(planetCfg) planetReady=A._paintPlanet(target,planetCfg,w,h);
    // тонкая «орбитальная сетка» — единый технический акцент
    target.strokeStyle='rgba(79,209,255,0.05)';target.lineWidth=1;
    for(var y=(h*0.25);y<h;y+=h*0.25){target.beginPath();target.moveTo(0,y);target.lineTo(w,y);target.stroke();}
    // «дальний» мусор: очень тусклые камни того же набора — появляется глубина,
    // игрок не путает их с игровыми объектами (они статичны и почти чёрные)
    var sd=(Math.abs(sector||0)*7919+1013)|0;
    function rnd(){ sd=(sd*1103515245+12345)&0x7fffffff; return sd/0x7fffffff; }
    var far=['rock.tiny1','rock.tiny2','rock.small1','rock.small2','rock.med1','rock.med2',
             'rockbrown.small1','rockbrown.small2','rockbrown.med1','rockbrown.med2'];
    for(var q2=0;q2<14;q2++){
      drawSpr(target,far[Math.floor(rnd()*far.length)],rnd()*w,rnd()*h,
              14+rnd()*54,rnd()*6.28,0.07+rnd()*0.10);
    }
    // виньетка: края темнее, центр читаемее
    var vg=target.createRadialGradient(w*0.5,h*0.5,Math.min(w,h)*0.42,w*0.5,h*0.5,Math.max(w,h)*0.78);
    vg.addColorStop(0,'rgba(2,4,10,0)');vg.addColorStop(1,'rgba(2,4,10,0.62)');
    target.fillStyle=vg;target.fillRect(0,0,w,h);
    // если планеты ещё нет в памяти — не запечатываем фон: перерисуем, когда доедет
    if(target!==ctx && planetReady){ this._neb=target.canvas; this._nebKey=key; this._nebCirc=A._lastCirc||null; ctx.drawImage(this._neb,0,0,w,h); }
    else if(target!==ctx){ ctx.drawImage(target.canvas,0,0,w,h); }
  },

  /* ---------- планета сектора: фон, глубина и узнаваемость зоны ----------
     cfg: {i:'03', x:0.9, y:1.15, r:0.8, a:0.9, glow:'rgba(79,209,255,0.30)'}
     Спрайт — квадратный JPEG (Kenney Planets, CC0), рисуется по круговой маске.
     В бою вызывается не каждый кадр, а один раз при сборке кэша фона (см. nebula). */
  _paintPlanet:function(ctx,cfg,W,H){
    A._lastCirc=null;
    if(!cfg) return true;
    var im=spr('planet.'+cfg.i);
    if(!im) return false;
    var R=(cfg.r||0.7)*Math.max(W,H);
    var cx=cfg.x*W, cy=cfg.y*H;
    A._lastCirc={x:cx,y:cy,r:R};   // звёзды не рисуются поверх диска планеты
    ctx.save();
    ctx.beginPath();ctx.arc(cx,cy,R*1.004,0,6.2832);ctx.clip();
    ctx.globalAlpha=(cfg.a==null?0.88:cfg.a);
    ctx.drawImage(im,cx-R,cy-R,2*R,2*R);
    // притемнение: поверх планеты должны читаться обломки и угрозы
    ctx.globalAlpha=1;ctx.fillStyle='rgba(6,10,20,0.58)';ctx.fillRect(cx-R,cy-R,2*R,2*R);
    ctx.restore();
    // атмосфера по краю — оттенок сектора
    ctx.save();
    var g=ctx.createRadialGradient(cx,cy,R*0.84,cx,cy,R*1.10);
    g.addColorStop(0,'rgba(0,0,0,0)');
    g.addColorStop(0.70,cfg.glow||'rgba(79,209,255,0.26)');
    g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,R*1.10,0,6.2832);ctx.fill();
    ctx.restore();
    return true;
  },
  // для сцены меню/экранов: планета рисуется сразу (там объектов мало)
  planet:function(ctx,cfg,W,H){ this._paintPlanet(ctx,cfg,W,H); },

  /* ---------- декорации сектора (фон, без коллизий) ---------- */
  decor:function(ctx,list,t){
    for(var i=0;i<list.length;i++){
      var d=list[i];
      drawSpr(ctx,d.k,d.x,d.y,d.s,d.a+Math.sin(t*0.0002+i)*0.04,d.o||0.3);
    }
  },
  // сцена главного меню: станция + корабль + обломки (из тех же спрайтов)
  menuScene:function(ctx,w,h,t,skinKey){
    var sk=SKIN_SPR[skinKey||'default']||'ship.blue';
    // композиция: панель меню стоит по центру, поэтому всё «живое» — по краям
    drawSpr(ctx,'prop.solar_blue',w*0.90,h*0.14,150,0.35,0.5);
    drawSpr(ctx,'prop.derelict',w*0.08,h*0.86,170,-0.4,0.45);
    drawSpr(ctx,'station.base',w*0.16,h*0.30,190,t*0.00012,0.85);
    drawSpr(ctx,'deb.girder1',w*0.62,h*0.14,44,t*0.0004,0.7);
    drawSpr(ctx,'deb.circuit1',w*0.86,h*0.62,52,-t*0.0003,0.7);
    drawSpr(ctx,'deb.panel2',w*0.30,h*0.90,60,t*0.0002,0.6);
    drawSpr(ctx,'rock.big2',w*0.72,h*0.92,90,t*0.0002,0.8);
    // корабль у правого края панели, смотрит вверх и работает двигателем
    var sx=w*0.80, sy=h*0.40+Math.sin(t*0.0007)*10;   // правее панели меню, иначе его не видно
    drawSpr(ctx,sk,sx,sy,86,Math.PI*0.5+Math.sin(t*0.0006)*0.12,1);
    drawSpr(ctx,'flame.blue',sx-27,sy,34,Math.PI*0.5,0.75);
  },

  /* ---------- корабль игрока ---------- */
  ship:function(ctx,x,y,angle,size,skin,t,engineOn,extra){
    extra=extra||{};
    var key=(skin&&skin.spr)||SKIN_SPR[(skin&&skin.key)||'default']||'ship.blue';
    var im=spr(key);
    var L=Math.max(0.5,size);
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);
    // пламя двигателя (спрайт + процедурное мерцание)
    if(engineOn!==false){
      var fl=0.85+Math.random()*0.45;
      var fk=(skin&&skin.accent==='#fff1c2')?'flame.yellow':'flame.blue';
      ctx.save(); ctx.globalCompositeOperation='lighter';
      var drawn=drawSpr(ctx,fk,-L*0.72,0,L*1.35*fl,-Math.PI/2,0.85);
      ctx.restore();
      if(!drawn){
        var fg=ctx.createLinearGradient(0,-L*0.18,0,-L*0.18-L*0.6*fl);
        fg.addColorStop(0,P.engineHot);fg.addColorStop(0.4,P.engine);fg.addColorStop(1,'rgba(40,90,255,0)');
        ctx.fillStyle=fg;ctx.beginPath();
        ctx.moveTo(-L*0.16,-L*0.18);ctx.lineTo(-L*0.16,L*0.18);ctx.lineTo(-L*0.18-L*0.6*fl,0);ctx.closePath();ctx.fill();
      }
    }
    if(im){
      var w=im.naturalWidth,h=im.naturalHeight;
      var s=(L*1.7)/Math.max(w,h);
      var dw=w*s,dh=h*s;
      if(engineOn===false){}
      ctx.rotate(Math.PI/2);            // спрайт смотрит «вверх» → разворачиваем по курсу
      if(extra.tint){ ctx.globalAlpha=0.55; }
      ctx.drawImage(im,-dw*0.5,-dh*0.5,dw,dh);
      ctx.globalAlpha=1;
      ctx.rotate(-Math.PI/2);
    } else {
      A._shipFallback(ctx,L,skin);
    }
    // линии скорости на высоком ходу (спрайт из того же набора)
    if(extra.speed>260){
      ctx.save(); ctx.globalCompositeOperation='lighter';
      var al=Math.min(0.45,(extra.speed-260)/900);
      for(var q=0;q<3;q++){
        drawSpr(ctx,'fx.speed',-L*0.9-q*L*0.5,(q-1)*L*0.34,L*1.6,Math.PI/2,al);
      }
      ctx.restore();
    }
    // индикатор груза (растёт вместе с трюмом)
    if(extra.cargoFrac!=null){
      ctx.fillStyle='rgba(6,10,20,0.6)';ctx.fillRect(-L*0.28,L*0.42,L*0.56,L*0.12);
      ctx.fillStyle=extra.cargoFrac>=1?P.ok:P.accent;
      ctx.fillRect(-L*0.28,L*0.42,L*0.56*clamp01(extra.cargoFrac),L*0.12);
    }
    ctx.restore();
  },
  _shipFallback:function(ctx,L,skin){
    var body=(skin&&(skin.color||skin.body))||P.hull, acc=(skin&&skin.accent)||P.accent;
    ctx.lineJoin='round';ctx.strokeStyle='rgba(6,10,20,0.85)';ctx.lineWidth=2.4;
    ctx.beginPath();
    ctx.moveTo(L*0.55,0);ctx.lineTo(L*0.07,-L*0.2);ctx.lineTo(-L*0.3,-L*0.3);ctx.lineTo(-L*0.17,-L*0.07);
    ctx.lineTo(-L*0.4,-L*0.07);ctx.lineTo(-L*0.4,L*0.07);ctx.lineTo(-L*0.17,L*0.07);
    ctx.lineTo(-L*0.3,L*0.3);ctx.lineTo(L*0.07,L*0.2);ctx.closePath();
    ctx.fillStyle=litFill(ctx,L*0.55,body);ctx.stroke();ctx.fill();
    ctx.fillStyle=acc;ctx.beginPath();ctx.ellipse(L*0.14,0,L*0.17,L*0.11,0,0,Math.PI*2);ctx.fill();
  },
  // кольца щита (уровень апгрейда виден физически)
  shield:function(ctx,x,y,r,strong,rings){
    rings=rings||1;
    ctx.save();ctx.translate(x,y);
    var col=strong?P.shield:P.shieldDim;
    var pulse=0.5+0.5*Math.sin(performance.now()*0.004);
    var g=ctx.createRadialGradient(0,0,r*0.45,0,0,r);
    g.addColorStop(0,'rgba(120,200,255,0)');
    g.addColorStop(1,col);
    ctx.globalAlpha=0.18+0.14*pulse;
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=0.5+0.22*pulse;
    ctx.strokeStyle=col;ctx.lineWidth=1.6;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    // дуги-щиты из набора: физически виден каждый уровень апгрейда
    var t=performance.now()*0.0012;
    for(var k=1;k<rings;k++){
      var rr=r+k*4;
      var sk='fx.shield'+(1+((k-1)%3));
      ctx.save(); ctx.globalCompositeOperation='lighter';
      var okArc=drawSpr(ctx,sk,0,0,rr*2,t*(1+k*0.25),0.30+0.22*strong);
      ctx.restore();
      if(!okArc){
        ctx.globalAlpha=0.25;
        ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);ctx.stroke();
      }
    }
    ctx.restore();
  },

  /* ---------- угрозы: единый диспетчер ---------- */
  hazard:function(ctx,h,t){
    if(h.boss)return A.boss(ctx,h,t);
    if(h.type==='drone')return A.drone(ctx,h,t);
    if(h.type==='mine')return A.mine(ctx,h,t);
    if(h.type==='vortex')return A.vortex(ctx,h,t);
    if(h.type==='turret')return A.turret(ctx,h,t);
    return A.asteroid(ctx,h.x,h.y,h.r,h.angle,h.wob,h.hp,h.maxHp,(P.haz[h.type]||P.haz.asteroid).base,h.spr);
  },
  asteroid:function(ctx,x,y,r,angle,seed,hp,maxHp,color,key){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    if(!key) key = r>=22 ? pick(HAZ_SPR.asteroid,seed) : pick(['rock.med1','rock.med2','rock.small1','rock.small2'],seed);
    if(!drawSpr(ctx,key,0,0,r*2.35,0,1)){
      var pal=P.haz[Object.keys(P.haz).filter(function(k){return P.haz[k].base===color;})[0]]||P.haz.asteroid;
      var n=7+(Math.abs(Math.floor(seed))%3);
      polyPath(ctx,n,r,seed||1,0.42);
      ctx.lineJoin='round';
      ctx.strokeStyle='rgba(4,8,16,0.8)';ctx.lineWidth=Math.max(1.4,r*0.1);
      ctx.fillStyle=litFill(ctx,r,pal.base);
      ctx.shadowColor=pal.glow;ctx.shadowBlur=r*0.5;ctx.fill();ctx.shadowBlur=0;ctx.stroke();
    }
    if(maxHp>1&&hp<maxHp){
      ctx.rotate(-angle);
      ctx.fillStyle='rgba(4,8,16,0.65)';ctx.fillRect(-r,-r-9,r*2,4);
      ctx.fillStyle=hp>maxHp*0.4?P.ok:P.bad;
      ctx.fillRect(-r,-r-9,r*2*Math.max(0,hp/maxHp),4);
    }
    ctx.restore();
  },
  drone:function(ctx,h,t){
    ctx.save();ctx.translate(h.x,h.y);
    var r=h.r,pal=P.haz.drone;
    // сигнал опасности под корпусом
    var pulse=0.5+0.5*Math.sin((t||0)*0.008+h.wob);
    ctx.globalAlpha=0.25+0.25*pulse;ctx.fillStyle=pal.glow;
    ctx.beginPath();ctx.arc(0,0,r*1.25,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    ctx.rotate(h.angle+Math.PI/2);
    var key=h.spr||pick(HAZ_SPR.drone,h.wob);
    if(!drawSpr(ctx,key,0,0,r*2.5,0,1)){
      ctx.rotate(-Math.PI/2);
      ctx.beginPath();
      ctx.moveTo(r,0);ctx.lineTo(-r*0.7,-r*0.8);ctx.lineTo(-r*0.35,0);ctx.lineTo(-r*0.7,r*0.8);ctx.closePath();
      ctx.strokeStyle='rgba(4,8,16,0.85)';ctx.lineWidth=Math.max(1.4,r*0.12);
      ctx.fillStyle=litFill(ctx,r,pal.base);ctx.fill();ctx.stroke();
      ctx.rotate(Math.PI/2);
    }
    ctx.restore();
    // мигающий сигнал угрозы под корпусом (не перекрывает спрайт)
    ctx.save();ctx.globalAlpha=0.35+0.45*pulse;ctx.fillStyle=pal.edge;
    ctx.beginPath();ctx.arc(h.x-Math.cos(h.angle+Math.PI/2)*r*0.95,h.y-Math.sin(h.angle+Math.PI/2)*r*0.95,r*0.16,0,Math.PI*2);ctx.fill();
    ctx.restore();
    // мини-босс (пиратский дрон): кольцо опасности и полоса HP — его надо отличать от мусора
    if(h.mini){
      ctx.save();
      ctx.strokeStyle=P.bad;ctx.lineWidth=2;ctx.globalAlpha=0.35+0.3*pulse;
      ctx.beginPath();ctx.arc(h.x,h.y,r*1.7,0,6.2832);ctx.stroke();
      var bw=r*2.0, bx=h.x-bw*0.5, by=h.y-r*1.95;
      ctx.globalAlpha=1;
      ctx.fillStyle='rgba(4,8,16,0.85)';ctx.fillRect(bx-2,by-2,bw+4,8);
      ctx.strokeStyle='rgba(255,92,114,0.8)';ctx.lineWidth=1;ctx.strokeRect(bx-2.5,by-2.5,bw+5,9);
      ctx.fillStyle=P.bad;ctx.fillRect(bx,by,bw*Math.max(0,h.hp/h.maxHp),5);
      ctx.restore();
    }
  },
  mine:function(ctx,h,t){
    var r=h.r,pal=P.haz.mine;
    var pulse=0.5+0.5*Math.sin((t||0)*0.012+h.wob);
    ctx.save();
    ctx.globalAlpha=0.2+0.3*pulse;ctx.fillStyle=pal.glow;
    ctx.beginPath();ctx.arc(h.x,h.y,r*1.6,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.angle);
    if(!drawSpr(ctx,h.spr||pick(HAZ_SPR.mine,h.wob),0,0,r*2.4,0,1)){
      ctx.strokeStyle=pal.edge;ctx.lineWidth=Math.max(1.2,r*0.16);ctx.lineCap='round';
      for(var i=0;i<8;i++){
        var a=i/8*Math.PI*2;
        ctx.beginPath();ctx.moveTo(Math.cos(a)*r*0.6,Math.sin(a)*r*0.6);
        ctx.lineTo(Math.cos(a)*r*1.25,Math.sin(a)*r*1.25);ctx.stroke();
      }
      ctx.beginPath();ctx.arc(0,0,r*0.62,0,Math.PI*2);
      ctx.fillStyle=litFill(ctx,r*0.7,pal.base);ctx.fill();
      ctx.strokeStyle='rgba(4,8,16,0.85)';ctx.lineWidth=Math.max(1,r*0.1);ctx.stroke();
    }
    ctx.restore();
    ctx.save();ctx.globalAlpha=0.35+0.6*pulse;ctx.fillStyle=pal.edge;
    ctx.beginPath();ctx.arc(h.x,h.y,r*0.22,0,Math.PI*2);ctx.fill();ctx.restore();
  },
  /* Гравитационная воронка. Тело — готовый спрайт Kenney (ufo_*, CC0): кольцо с тёмной
     сердцевиной. Спираль, пунктирное поле притяжения и «горло» — эффекты движка. */
  vortex:function(ctx,h,t){
    var r=h.r, pal=P.haz.vortex, tt=(t||0)*0.001+h.wob, pr=h.pullR||r*7;
    ctx.save();                                  // граница поля притяжения
    ctx.globalAlpha=0.10+0.05*Math.sin(tt*2.2);
    ctx.strokeStyle=pal.edge; ctx.lineWidth=1.4;
    ctx.setLineDash([7,12]); ctx.lineDashOffset=-tt*46;
    ctx.beginPath();ctx.arc(h.x,h.y,pr,0,6.2832);ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation='lighter';   // спираль: всё падает внутрь
    for(var i=0;i<8;i++){
      var k=(tt*0.42+i*0.125)%1;
      var rr=pr*(1-k)*(1-k)+r*0.5, a=tt*1.1+i*0.78+k*3.4;
      ctx.globalAlpha=0.07+0.24*k;
      ctx.fillStyle=(i%3===0)?pal.edge:'#c9b6ff';
      ctx.beginPath();ctx.arc(h.x+Math.cos(a)*rr,h.y+Math.sin(a)*rr,1.4+2.4*k,0,6.2832);ctx.fill();
    }
    ctx.restore();
    ctx.save(); ctx.translate(h.x,h.y); ctx.rotate(h.angle);
    if(!drawSpr(ctx,h.spr||'ufo.yellow',0,0,r*2.7,0,1)){
      ctx.strokeStyle=pal.edge; ctx.lineWidth=Math.max(2,r*0.22);
      ctx.beginPath();ctx.arc(0,0,r,0,6.2832);ctx.stroke();
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation='multiply'; ctx.globalAlpha=0.6;  // горловина
    var g=ctx.createRadialGradient(h.x,h.y,0,h.x,h.y,r*1.0);
    g.addColorStop(0,'#04050b'); g.addColorStop(0.65,'#15112a'); g.addColorStop(1,'rgba(21,17,42,0)');
    ctx.fillStyle=g; ctx.beginPath();ctx.arc(h.x,h.y,r*1.0,0,6.2832);ctx.fill();
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation='lighter';   // «дыхание» воронки
    ctx.globalAlpha=0.14+0.10*Math.sin(tt*3);
    ctx.strokeStyle=pal.glow; ctx.lineWidth=r*0.3;
    ctx.beginPath();ctx.arc(h.x,h.y,r*1.3,0,6.2832);ctx.stroke();
    ctx.restore();
  },

  /* Орбитальная турель. Корпус — спрайт Kenney ufo_red (CC0), ступица — turretBase_big (CC0),
     луч — спрайт fx/beam_soft2 (Kenney, CC0) плюс градиентная подсветка движка. */
  turret:function(ctx,h,t){
    var r=h.r, pal=P.haz.turret, tt=(t||0)*0.001+h.wob;
    var st=h.beamState||'cool', bt=h.beamT||0, L=h.beamLen||320, ang=h.beamAng||0;
    if(st==='charge'){
      var k=Math.min(1,bt/(h.chargeT||1.1));
      ctx.save(); ctx.translate(h.x,h.y); ctx.rotate(ang);
      ctx.globalAlpha=0.16+0.34*k; ctx.strokeStyle=pal.edge; ctx.lineWidth=1.2;
      ctx.setLineDash([6,9]); ctx.lineDashOffset=-tt*70;
      ctx.beginPath();ctx.moveTo(r*0.6,0);ctx.lineTo(L,0);ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.22+0.4*k;
      ctx.strokeStyle=pal.edge; ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(h.x,h.y,r*(1.6-0.7*k),0,6.2832);ctx.stroke();
      ctx.restore();
    } else if(st==='fire'){
      var fade=Math.max(0.15,Math.min(1,bt/0.12))*Math.max(0.2,Math.min(1,((h.fireT||2.4)-bt)/0.25));
      var w=r*0.6;
      ctx.save(); ctx.translate(h.x,h.y); ctx.rotate(ang);
      ctx.globalCompositeOperation='lighter';
      var g=ctx.createLinearGradient(0,-w,0,w);
      g.addColorStop(0,'rgba(255,92,114,0)');
      g.addColorStop(0.5,'rgba(255,126,146,'+(0.55*fade).toFixed(3)+')');
      g.addColorStop(1,'rgba(255,92,114,0)');
      ctx.fillStyle=g; ctx.fillRect(r*0.4,-w,L,w*2);
      var im=spr('fx.beam_soft2');
      if(im){ ctx.globalAlpha=0.32*fade; ctx.save(); ctx.rotate(Math.PI/2);
        var bl=L, bw=bl*im.width/im.height;
        ctx.drawImage(im,-bw*0.5,-bl,bw,bl); ctx.restore(); }
      ctx.globalAlpha=0.8*fade; ctx.strokeStyle='#ffe6ea'; ctx.lineWidth=Math.max(1.4,r*0.13);
      ctx.beginPath();ctx.moveTo(r*0.5,0);ctx.lineTo(L,0);ctx.stroke();
      ctx.restore();
    }
    ctx.save(); ctx.translate(h.x,h.y); ctx.rotate(h.angle);
    if(!drawSpr(ctx,h.spr||'ufo.red',0,0,r*2.6,0,1)){
      ctx.strokeStyle=pal.edge; ctx.lineWidth=Math.max(2,r*0.2);
      ctx.beginPath();ctx.arc(0,0,r,0,6.2832);ctx.stroke();
    }
    drawSpr(ctx,'turret.big',0,0,r*1.0,0,1);
    ctx.restore();
    var pulse=0.5+0.5*Math.sin(tt*4);
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.25+0.35*pulse;
    ctx.fillStyle=pal.edge; ctx.beginPath();ctx.arc(h.x,h.y,r*0.2,0,6.2832);ctx.fill();
    ctx.restore();
    if(h.maxHp>1&&h.hp<h.maxHp){
      ctx.save();
      ctx.fillStyle='rgba(4,8,16,0.65)'; ctx.fillRect(h.x-r,h.y-r*1.7,r*2,4);
      ctx.fillStyle=h.hp>h.maxHp*0.4?P.ok:P.bad;
      ctx.fillRect(h.x-r,h.y-r*1.7,r*2*Math.max(0,h.hp/h.maxHp),4);
      ctx.restore();
    }
  },

  boss:function(ctx,h,t){
    var pal=P.haz.boss;
    ctx.save();
    var g=ctx.createRadialGradient(h.x,h.y,h.r*0.4,h.x,h.y,h.r*1.5);
    g.addColorStop(0,'rgba(255,92,114,0.28)');g.addColorStop(1,'rgba(255,92,114,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(h.x,h.y,h.r*1.5,0,Math.PI*2);ctx.fill();
    ctx.restore();
    ctx.save();ctx.translate(h.x,h.y);ctx.rotate(h.angle+Math.PI/2);
    if(!drawSpr(ctx,h.spr||'boss.1',0,0,h.r*2.3,0,1)){
      ctx.rotate(-Math.PI/2);
      var r=h.r;
      ctx.beginPath();
      ctx.moveTo(r,0);ctx.lineTo(r*0.3,-r*0.55);ctx.lineTo(-r*0.7,-r*0.75);
      ctx.lineTo(-r*0.45,-r*0.2);ctx.lineTo(-r*0.95,-r*0.2);ctx.lineTo(-r*0.95,r*0.2);
      ctx.lineTo(-r*0.45,r*0.2);ctx.lineTo(-r*0.7,r*0.75);ctx.lineTo(r*0.3,r*0.55);ctx.closePath();
      ctx.lineJoin='round';ctx.strokeStyle='rgba(4,8,16,0.9)';ctx.lineWidth=r*0.09;
      ctx.fillStyle=litFill(ctx,r,pal.base);ctx.fill();ctx.stroke();
    }
    ctx.restore();
    // полоса HP босса (рамка + сегменты)
    ctx.save();
    var bw=h.r*1.8, bx=h.x-bw*0.5, by=h.y-h.r-22;
    ctx.fillStyle='rgba(4,8,16,0.85)';ctx.fillRect(bx-2,by-2,bw+4,10);
    ctx.strokeStyle='rgba(255,92,114,0.8)';ctx.lineWidth=1;ctx.strokeRect(bx-2.5,by-2.5,bw+5,11);
    ctx.fillStyle=P.bad;ctx.fillRect(bx,by,bw*Math.max(0,h.hp/h.maxHp),6);
    ctx.fillStyle='rgba(4,8,16,0.55)';
    for(var q=1;q<6;q++) ctx.fillRect(bx+bw*q/6,by,1,6);
    ctx.restore();
  },

  /* ---------- событийные объекты: аварийный маяк и торговец ----------
     спрайты те же, что в декорациях секторов (prop.derelict / prop.station_yellow),
     кольцо-таймер и подпись — технический оверлей, не арт */
  loot:function(ctx,l,t,label){
    var beacon=l.kind==='beacon';
    var col=beacon?P.stationWarm:P.ok;
    var pulse=0.5+0.5*Math.sin((t||0)*(beacon?0.006:0.003)+l.bob);
    ctx.save();
    ctx.globalAlpha=beacon?(0.14+0.24*pulse):(0.12+0.08*pulse);
    ctx.fillStyle=col;
    ctx.beginPath();ctx.arc(l.x,l.y,l.r*2.2,0,6.2832);ctx.fill();
    ctx.restore();
    ctx.save();ctx.translate(l.x,l.y);ctx.rotate(l.ang);
    if(!drawSpr(ctx,l.spr,0,0,l.r*(beacon?3.1:3.4),0,1)){
      ctx.strokeStyle=col;ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,l.r,0,6.2832);ctx.stroke();
    }
    ctx.restore();
    // кольцо-таймер: сколько осталось до конца сигнала
    var frac=Math.max(0,Math.min(1,(l.t||0)/(l.tMax||1)));
    ctx.save();
    ctx.strokeStyle=col;ctx.lineWidth=2.2;ctx.globalAlpha=0.8;
    ctx.beginPath();ctx.arc(l.x,l.y,l.r*1.55,-Math.PI/2,-Math.PI/2+6.2832*frac);ctx.stroke();
    ctx.globalAlpha=0.16;ctx.beginPath();ctx.arc(l.x,l.y,l.r*1.55,0,6.2832);ctx.stroke();
    ctx.restore();
    if(label){
      ctx.save();ctx.textAlign='center';ctx.font='bold 11px Segoe UI,Arial';
      ctx.fillStyle=col;ctx.globalAlpha=0.92;
      ctx.fillText(label,l.x,(l.y<120)?(l.y+l.r*2.7):(l.y-l.r*2.5));
      ctx.restore();
    }
  },
  /* ---------- магнитная буря: движущиеся полосы заряда (пост-эффект) ---------- */
  stormFx:function(ctx,W,H,t){
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(var i=0;i<3;i++){
      var y=((t*0.05+i*H/3)%(H+80))-40;
      var g=ctx.createLinearGradient(0,y-46,0,y+46);
      g.addColorStop(0,'rgba(79,209,255,0)');
      g.addColorStop(0.5,'rgba(79,209,255,0.075)');
      g.addColorStop(1,'rgba(79,209,255,0)');
      ctx.fillStyle=g;ctx.fillRect(0,y-46,W,92);
    }
    ctx.restore();
  },

  /* ---------- ресурсы: спрайты обломков + подсветка редких типов ---------- */
  debris:function(ctx,x,y,type,size,ang,key){
    var pal=P.res[type]||P.res.scrap;
    if(!key) key=pick(DEB_SPR[type], (x*0.37+y*0.91));
    ctx.save();
    // тёмная подложка: обломок читается и на тёмном космосе, и на светлом диске планеты
    ctx.globalAlpha=0.55;ctx.fillStyle='rgba(4,8,16,0.55)';
    ctx.beginPath();ctx.arc(x,y,size*0.62,0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=0.45;ctx.fillStyle=pal.glow;
    ctx.beginPath();ctx.arc(x,y,size*0.5,0,Math.PI*2);ctx.fill();
    ctx.restore();
    if(drawSpr(ctx,key,x,y,size*1.5,ang,1)) return;
    // фолбэк: силуэт того же типа
    var s=size/24;
    ctx.save();ctx.translate(x,y);ctx.rotate(ang||0);
    ctx.lineJoin='round';ctx.strokeStyle='rgba(4,8,16,0.75)';ctx.lineWidth=Math.max(1,1.2*s);
    ctx.fillStyle=pal.base;
    if(type==='circuit'){ ctx.beginPath();ctx.rect(-7*s,-7*s,14*s,14*s); }
    else if(type==='crystal'){ ctx.beginPath();ctx.moveTo(0,-10*s);ctx.lineTo(7*s,-3*s);ctx.lineTo(4*s,9*s);
      ctx.lineTo(-5*s,7*s);ctx.lineTo(-8*s,-2*s);ctx.closePath(); }
    else if(type==='fuel'){ ctx.beginPath();ctx.moveTo(-6*s,-8*s);ctx.lineTo(6*s,-8*s);ctx.lineTo(8*s,6*s);ctx.lineTo(-8*s,6*s);ctx.closePath(); }
    else if(type==='quantum'){ ctx.beginPath();ctx.moveTo(0,-9*s);ctx.lineTo(9*s,0);ctx.lineTo(0,9*s);ctx.lineTo(-9*s,0);ctx.closePath(); }
    else { polyPath(ctx,5,9*s,3.1,0.5); }
    ctx.fill();ctx.stroke();ctx.restore();
  },

  /* ---------- станция «Гелиос» ---------- */
  station:function(ctx,x,y,r,t,full,label){
    ctx.save();ctx.translate(x,y);
    var pulse=0.5+0.5*Math.sin(t*0.003);
    // мягкое свечение станции — её видно в любом углу поля
    var gl=ctx.createRadialGradient(0,0,r*0.2,0,0,r*1.9);
    gl.addColorStop(0,(full?'rgba(87,224,140,0.22)':'rgba(79,209,255,0.18)'));
    gl.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=gl;ctx.beginPath();ctx.arc(0,0,r*1.9,0,6.2832);ctx.fill();
    // док-кольцо (эффект стыковки)
    ctx.strokeStyle='rgba(4,8,16,0.7)';ctx.lineWidth=9;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=full?P.ok:P.station;ctx.lineWidth=3;
    ctx.globalAlpha=0.55+0.35*pulse;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=1;
    var im=spr('station.base');
    if(im){
      var w=im.naturalWidth,h=im.naturalHeight;
      var s=(r*2.1)/Math.max(w,h);
      ctx.save();ctx.rotate(t*0.00012);
      ctx.drawImage(im,-w*s*0.5,-h*s*0.5,w*s,h*s);
      ctx.restore();
    } else {
      A._stationFallback(ctx,r,full,pulse);
    }
    // бегущие огни станции
    ctx.fillStyle=P.stationWarm;
    for(var k=0;k<6;k++){
      var a2=k/6*Math.PI*2+pulse*0.6;
      ctx.globalAlpha=0.45+0.5*Math.sin(t*0.004+k);
      ctx.beginPath();ctx.arc(Math.cos(a2)*r*0.92,Math.sin(a2)*r*0.92,2.4,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    if(label){
      ctx.fillStyle='#cfe0ff';ctx.font='bold 11px Segoe UI,Arial';ctx.textAlign='center';
      ctx.fillText(label,0,r+16);
    }
    ctx.restore();
  },
  _stationFallback:function(ctx,r,full,pulse){
    ctx.strokeStyle='rgba(43,111,150,0.9)';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(0,0,r*0.62,0,Math.PI*2);ctx.stroke();
    var g=ctx.createRadialGradient(0,0,3,0,0,r*0.5);
    g.addColorStop(0,full?P.ok:P.station);g.addColorStop(1,'rgba(79,209,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r*0.5,0,Math.PI*2);ctx.fill();
  },

  /* ---------- пули ---------- */
  bullet:function(ctx,b){
    var ang=Math.atan2(b.vy,b.vx);
    var key=b.enemy?'laser.red':'laser.blue';
    if(drawSpr(ctx,key,b.x,b.y,b.r*7,ang+Math.PI/2,1)) return;
    ctx.save();
    ctx.fillStyle=b.enemy?P.enemyBullet:P.bullet;
    ctx.shadowColor=b.enemy?P.bad:P.accent;ctx.shadowBlur=8;
    ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill();
    ctx.restore();
  },

  /* ---------- частицы / числа / сканер ---------- */
  particle:function(ctx,p){
    var a=Math.max(0,Math.min(1,p.life));
    if(p.spr){
      if(drawSpr(ctx,p.spr,p.x,p.y,Math.max(2,p.r*6*Math.max(0.35,p.life)),p.rot||0,a*0.9)) return;
    }
    ctx.globalAlpha=a;
    ctx.fillStyle=p.color||'#ffffff';
    ctx.beginPath();ctx.arc(p.x,p.y,Math.max(0.4,p.r*Math.max(0.2,p.life)),0,Math.PI*2);ctx.fill();
    ctx.globalAlpha=1;
  },
  floattext:function(ctx,x,y,text,color,size,alpha){
    ctx.save();
    ctx.font='bold '+size+'px Segoe UI, Arial';
    ctx.textAlign='center';
    ctx.globalAlpha=Math.max(0,alpha==null?1:alpha);
    ctx.lineWidth=3;ctx.strokeStyle='rgba(4,8,16,0.75)';
    ctx.strokeText(text,x,y);
    ctx.fillStyle=color;ctx.fillText(text,x,y);
    ctx.restore();
  },
  scanner:function(ctx,x,y,r,a){
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha=0.3;
    ctx.strokeStyle=P.ok;ctx.lineWidth=1.4;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='rgba(87,224,140,0.16)';
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,r,a,a+0.6);ctx.closePath();ctx.fill();
    ctx.restore();
  },
  arrow:function(ctx,x,y,ang,color,scale){
    ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.scale(scale||1,scale||1);
    ctx.fillStyle=color;ctx.globalAlpha=0.9;
    ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-7,-7);ctx.lineTo(-3,0);ctx.lineTo(-7,7);ctx.closePath();ctx.fill();
    ctx.restore();
  },
};
function clamp01(v){return v<0?0:(v>1?1:v);}
function litFill(ctx,r,base){
  var g=ctx.createLinearGradient(-r,-r,r*0.6,r);
  g.addColorStop(0,shade(base,1.35));
  g.addColorStop(0.55,base);
  g.addColorStop(1,shade(base,0.55));
  return g;
}
function shade(hex,f){
  var c=hex.replace('#','');
  if(c.length===3)c=c[0]+c[0]+c[1]+c[1]+c[2]+c[2];
  var r=Math.min(255,Math.max(0,parseInt(c.substr(0,2),16)*f))|0;
  var g=Math.min(255,Math.max(0,parseInt(c.substr(2,2),16)*f))|0;
  var b=Math.min(255,Math.max(0,parseInt(c.substr(4,2),16)*f))|0;
  return 'rgb('+r+','+g+','+b+')';
}
function polyPath(ctx,n,r,seed,jag){
  ctx.beginPath();
  for(var i=0;i<n;i++){
    var a=i/n*Math.PI*2;
    var k=0.72+((Math.sin(seed*12.9+i*3.3)*0.5+0.5)*jag);
    var px=Math.cos(a)*r*k, py=Math.sin(a)*r*k;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();
}

window.A = window.A||{};
Object.keys(A).forEach(function(k){ window.A[k]=A[k]; });
})();
