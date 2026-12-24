/* world.js — генерация открытого сектора: астероиды, обломки, аванпосты, декор, фон */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A;
var W={};
function hash(a,b,c){ var h=(a*374761393+b*668265263+c*1442695040)>>>0; h=(h^(h>>13))*1274126177>>>0; return (h^(h>>16))>>>0; }
function prand(a,b,c){ return hash(a,b,c)/4294967296; }

W.build=function(L, seed, chal, mission){
  var d=C.level(L), rng=U.seedRandom((seed*2654435761 ^ (L*40503))>>>0);
  var md={}; for(var mk in (d.region.mod||{})) md[mk]=d.region.mod[mk];
  if(chal){ for(var ck in chal) md[ck]=chal[ck]; }
  d.caches=Math.max(1,Math.round(d.caches*(md.caches||1)/((d.region.mod||{}).caches||1)));
  // форма сектора подстраивается под экран: вертикальный телефон -> высокий сектор,
  // широкий монитор -> широкий. Площадь (и плотность объектов) остаётся прежней.
  var Gm=window.G&&window.G.Game, vw=0, vh=0;
  if(Gm&&Gm.viewW){ vw=Gm.viewW(); vh=Gm.viewH(); }
  var viewArea=(vw>100&&vh>100)? vw*vh : 0;
  if(viewArea){
    var ar=U.CLAMP(vw/vh,0.4,2.4);
    var war=U.CLAMP(1+(ar-1)*0.55,0.7,1.7);
    var area=d.w*d.h;
    d.w=Math.round(Math.sqrt(area*war)); d.h=Math.round(Math.sqrt(area/war));
  }
  /* гонка: сектор растянут вдоль оси бега. На обычной карте вся дистанция
     проходится за 5-9 секунд (замер автопилота), и штормовой фронт догонять
     не успевает вообще. Плотность считается уже после растяжки. */
  if((mission||'clear')==='sprint'){
    if(d.w>=d.h) d.w=Math.round(d.w*C.FRONT.stretch); else d.h=Math.round(d.h*C.FRONT.stretch);
  }
  var w0=d.w,h0=d.h, wArea=w0*h0;
  /* Сколько объектов нужно, чтобы их нужное число было в КАДРЕ, а не в секторе:
     count = target * areaSector / areaView. Раньше count считался от площади
     сектора, и на телефоне в кадре было 7 астероидов против 26 на мониторе. */
  function byScreen(target,min){
    if(!viewArea) return null;
    return Math.max(min,Math.round(target*wArea/viewArea));
  }
  var rocksN=byScreen(C.DENSITY.rocks,24); if(rocksN===null) rocksN=d.rocks;
  var wrecksN=byScreen(C.DENSITY.wrecks,3); if(wrecksN===null) wrecksN=d.wrecks;
  var propsN=(byScreen(C.DENSITY.props,4)||Math.max(4,Math.round(wArea/300000)));
  d.rocks=Math.min(420,Math.max(20,Math.round(rocksN*(md.rocks||1))));
  d.wrecks=Math.max(2,Math.round(wrecksN*(md.wrecks||1)));
  var caches=d.caches||1;
  // декор (тарелки, купола, солнечные панели): раньше propsN считался до объявления
  // w0/h0 -> NaN -> цикл не выполнялся ни разу, и декора в секторе не было вовсе
  propsN=Math.max(4,Math.round(propsN*(md.props||1)));
  var w={w:d.w,h:d.h,region:d.region,level:d,L0:L,vortices:[],storm:[],stormT:6,rocks:[],wrecks:[],outposts:[],props:[],caches:[],neb:[],gate:null,
         chal:chal||null,chalPool:(chal&&chal.pool)?chal.pool:null};
  var i,k;
  for(i=0;i<d.outposts;i++){
    var best=null,bd=-1;
    for(k=0;k<40;k++){
      var x=(rng()*0.8+0.1)*w.w, y=(rng()*0.8+0.1)*w.h;
      var dd;
      if(i===0) dd=Math.min(U.DIST(x,y,w.w*0.5,w.h*0.5), w.w*0.4);
      else dd=best?U.DIST(x,y,best.x,best.y):0;
      if(dd>bd){ bd=dd; best={x:x,y:y}; }
    }
    w.outposts.push({x:best.x,y:best.y,r:44,flash:0,spr:rng()<0.5?'station.base':'prop.station_yellow'});
  }
  window._drift=md.drift||1; window._oreMul=md.ore||1;
  // Астероиды: сетка с дрожью вместо куч. Прежняя генерация собирала камни
  // в кластеры по 6 штук — в кадре то 1 астероид, то 34 (замер 390x844 и 1280x800).
  var cs=Math.sqrt(w.w*w.h/Math.max(1,d.rocks));
  var cols=Math.max(1,Math.round(w.w/cs)), rows=Math.max(1,Math.round(w.h/cs));
  var cells=[]; for(var ci=0;ci<cols;ci++) for(var rj=0;rj<rows;rj++) cells.push(ci*rows+rj);
  for(var si=cells.length-1;si>0;si--){ var sj=Math.floor(rng()*(si+1)); var tv=cells[si]; cells[si]=cells[sj]; cells[sj]=tv; }
  var placed=0;
  for(var qi=0; qi<cells.length && placed<d.rocks; qi++){
    var cc=cells[qi], gx=cc%cols, gy=Math.floor(cc/cols);
    var x=U.CLAMP((gx+0.12+rng()*0.76)*cs,30,w.w-30), y=U.CLAMP((gy+0.12+rng()*0.76)*cs,30,w.h-30);
    if(_nearOutpost(w,x,y,120)) continue;
    w.rocks.push(_mkRock(U.PICK(d.region.rocks),x,y,rng)); placed++;
  }
  // пояса: несколько сгустков сверх сетки — сектор читается как астероидное поле
  var belts=3+Math.floor(rng()*4);
  for(var bi=0;bi<belts;bi++){
    var bx=rng()*w.w, by=rng()*w.h, br=200+rng()*280, bn=3+Math.floor(rng()*5);
    for(var bj=0;bj<bn;bj++){
      var ba=rng()*U.TAU, brr=Math.pow(rng(),0.55)*br;
      var xb=U.CLAMP(bx+Math.cos(ba)*brr,30,w.w-30), yb=U.CLAMP(by+Math.sin(ba)*brr,30,w.h-30);
      if(_nearOutpost(w,xb,yb,120)) continue;
      w.rocks.push(_mkRock(U.PICK(d.region.rocks),xb,yb,rng));
    }
  }
  var guard=0;
  while(w.rocks.length<d.rocks && guard++<800){
    var xr=rng()*w.w, yr=rng()*w.h;
    if(_nearOutpost(w,xr,yr,150)) continue;
    w.rocks.push(_mkRock(U.PICK(d.region.rocks),xr,yr,rng));
  }
  for(var q=0;q<d.wrecks;q++){
    w.wrecks.push({x:rng()*w.w*0.8+w.w*0.1,y:rng()*w.h*0.8+w.h*0.1,r:30,
      ore:Math.round(6+L*0.9),hp:1,cool:0,ph:rng()*6.28,
      spr:U.PICK(['prop.derelict','deb.hull1','deb.hull2','deb.module1','deb.module2'])});
  }
  
  for(var p=0;p<propsN;p++){
    w.props.push({x:rng()*w.w,y:rng()*w.h,r:26+rng()*24,
      spr:U.PICK(['prop.dish','prop.dome','prop.relay','prop.solar_blue']),
      a:rng()*U.TAU, sp:(rng()-0.5)*0.12, al:0.15+rng()*0.13});
  }
  // тайники: награда за исследование открытого мира
  
  for(var ci=0;ci<caches;ci++){
    var cx2=0,cy2=0,best2=null,bd2=-1;
    /* старт игрока — у первого аванпоста (+215 по x). Тайник не должен
       открываться на второй секунде сектора: тогда выбор дозор-модуля
       всплывает раньше, чем игрок понял, где он (это же делало flaky
       tests/zip_smoke.js) */
    var sp=(w.outposts&&w.outposts[0])?{x:w.outposts[0].x+215,y:w.outposts[0].y}:null;
    for(var ck=0;ck<24;ck++){
      var x=rng()*w.w*0.9+w.w*0.05, y=rng()*w.h*0.9+w.h*0.05;
      if(sp && U.DIST2(x,y,sp.x,sp.y)<560*560) continue;
      var dd=Math.min(U.DIST(x,y,w.w*0.5,w.h*0.5),w.w*0.45);
      if(dd>bd2){ bd2=dd; best2={x:x,y:y}; }
    }
    if(!best2) best2={x:w.w*0.5,y:w.h*0.12};
    w.caches.push({x:best2.x,y:best2.y,opened:false,ph:rng()*6.28,
      spr:U.PICK(['prop.relay','prop.dish','prop.dome']),val:Math.round(120+L*22)});
  }
  /* ---------- сущности типа сектора ----------
     Гнёзда, конвой и штормовой фронт появляются в самой генерации: их надо
     разнести по сектору так же честно, как астероиды и тайники (подальше от
     точки появления игрока и друг от друга). */
  w.mission=mission||'clear'; w.nests=[]; w.convoy=null; w.front=null; w.gate0=null;
  var mdat=C.missionData(L,w.mission,d);
  var sp=w.outposts[0];
  function farPoint(minD,avoid){
    var best=null,bd=-1;
    for(var q=0;q<60;q++){
      var x=w.w*(0.08+rng()*0.84), y=w.h*(0.08+rng()*0.84);
      var ok=true, dd=U.DIST(x,y,sp.x,sp.y);
      for(var oj=0;oj<avoid.length;oj++) if(U.DIST(x,y,avoid[oj].x,avoid[oj].y)<340) ok=false;
      if(dd<minD) ok=false;
      if(ok) return {x:x,y:y};
      if(dd>bd){ bd=dd; best={x:x,y:y}; }
    }
    return best||{x:w.w*0.5,y:w.h*0.12};
  }
  if(w.mission==='purge'){
    var minD=Math.min(w.w,w.h)*0.42;
    for(var ni=0;ni<mdat.nests;ni++){
      var pt=farPoint(minD,w.nests);
      w.nests.push({x:pt.x,y:pt.y,r:C.NEST.r,hp:mdat.nestHp,hpMax:mdat.nestHp,
        ph:rng()*6.28,spawnT:1.6+rng()*2.4,alive:true,hitT:0,pop:0,calm:0,rage:0,
        spr:U.PICK(C.NEST.spr)});
    }
  }
  if(w.mission==='escort'){
    /* маршрут через весь сектор: старт у одного края, финиш у противоположного,
       середина со сломанной линией — конвой не едет «по линейке» */
    var ax=w.w>=w.h, s0,s1;
    /* маршрут по диагонали: конвой проходит весь сектор, а не полосу посередине */
    if(ax){ var L0=sp.x<w.w*0.5, hi=rng()<0.5;
      s0={x:w.w*(L0?0.1:0.9), y:w.h*(hi?0.16:0.84)};
      s1={x:w.w*(L0?0.9:0.1), y:w.h*(hi?0.84:0.16)};
    } else { var T0=sp.y<w.h*0.5, lf=rng()<0.5;
      s0={x:w.w*(lf?0.16:0.84), y:w.h*(T0?0.1:0.9)};
      s1={x:w.w*(lf?0.84:0.16), y:w.h*(T0?0.9:0.1)};
    }
    var wps=[];
    for(var wi=0;wi<mdat.wp;wi++){ var f=(wi+1)/mdat.wp;
      wps.push({x:s0.x+(s1.x-s0.x)*f, y:s0.y+(s1.y-s0.y)*f}); }
    if(wps.length>1){ wps[0].x=U.CLAMP(wps[0].x+(rng()-0.5)*w.w*0.34,60,w.w-60);
      wps[0].y=U.CLAMP(wps[0].y+(rng()-0.5)*w.h*0.34,60,w.h-60); }
    w.convoy={x:s0.x,y:s0.y,vx:0,vy:0,r:C.CONVOY.r,hp:mdat.convoyHp,hpMax:mdat.convoyHp,
      wp:wps,wi:0,spd:mdat.convoySpd,down:0,cool:0,ph:rng()*6.28,repairs:0,arrived:false,
      spr:C.CONVOY.spr,ang:Math.atan2(s1.y-s0.y,s1.x-s0.x),hitT:0};
  }
  if(w.mission==='sprint'){
    /* Трасса гонки: ось бега A через весь сектор + поперечная координата B.
       Кольца идут ЗИГЗАГОМ поперёк оси, портал — за последним кольцом, с
       противоположной стороны. Замер автопилота на трёх кольцах по прямой давал
       5-9 с на сектор при норме 44-62 с: «гонка» была переездом из точки A in B.
       Зигзаг поперёк оси удваивает путь и заставляет выбирать линию, а не жать вперёд. */
    var ax2=w.w>=w.h, dir2=ax2?(sp.x<w.w*0.5?1:-1):(sp.y<w.h*0.5?1:-1);
    var A0=ax2?sp.x:sp.y, B0=ax2?sp.y:sp.x;
    var spanA=ax2?w.w:w.h, spanB=ax2?w.h:w.w;
    var Aend=(dir2>0)?spanA*0.94:spanA*0.06;
    var cB=spanB*0.5, amp=spanB*C.FRONT.amp;
    var side0=(B0>cB)?-1:1;                 /* первый вираж — от края, где появился */
    /* Фронт: скорость привязана к скорости корабля и растёт к концу трассы.
       Старая скорость (130-190) против 330+ у корабля — догнать невозможно,
       фронт был декорацией. Теперь он 0.52 -> 0.78 от хода корабля: стоять
       и добивать камни = получить шторм в спину. */
    var fspd=C.SHIP.maxSpeed*C.FRONT.spd0;
    var fpos0=A0-dir2*640;
    w.front={ax:ax2,dir:dir2,pos:fpos0,pos0:fpos0,end:(dir2>0)?(spanA+200):-200,
      spd:fspd,seed:rng()*9,tick:0};
    w.checks=[];
    var nC=mdat.checks;
    for(var cI=0;cI<nC;cI++){
      var f2=(cI+1)/(nC+1);
      var a2=A0+(Aend-A0)*f2;
      var b2=U.CLAMP(cB+side0*((cI%2)?-1:1)*amp, spanB*0.12, spanB*0.88);
      /* гонка v2: дальние кольца ездят поперёк трассы. Первое — нет. */
      var mv=(L>=C.RING_MOVE.from && cI>0);
      var damp=mv?Math.min(C.RING_MOVE.ampMax,spanB*C.RING_MOVE.amp*(0.7+rng()*0.6)):0;
      var per=mv?(C.RING_MOVE.per0-(C.RING_MOVE.per0-C.RING_MOVE.per1)*((cI/(nC||1)))):0;
      w.checks.push({x:ax2?a2:b2, y:ax2?b2:a2, bx:ax2?a2:b2, by:ax2?b2:a2,
        r:mv?C.RING_MOVE.r:46, taken:false, ph:rng()*6.28,
        rax:ax2, damp:damp, dper:per, dph:rng()*U.TAU, mv:mv});
    }
    /* портал — на дальнем краю и с противоположной от последнего кольца стороны:
       последний манёвр идёт через весь сектор, «просто довернуть» не выходит */
    var lastSide=side0*(((nC-1)%2)?-1:1);
    var gB=U.CLAMP(cB-lastSide*amp*0.62, spanB*0.14, spanB*0.86);
    w.gate0={x:ax2?Aend:gB, y:ax2?gB:Aend};
  }

  for(var n2=0;n2<7;n2++) w.neb.push({x:rng()*w.w,y:rng()*w.h,r:300+rng()*700,al:0.10+rng()*0.12});
  /* За барьером — не пустота, а внешнее поле: силуэты камней в полосе у края.
     Камера у края сектора отодвигается от мира (кламп корабля), и без этого
     30-40% кадра на телефоне были чёрной пустотой (скрины 390x844, 844x390). */
  w.outer=[];
  var per=Math.max(5,Math.round((w.w+w.h)/300));
  for(var oi=0;oi<per*4;oi++){
    var side=oi%4, t2=rng(), d2=20+rng()*118, rr=16+rng()*62, ox2, oy2;
    if(side===0){ ox2=t2*w.w; oy2=-d2; }
    else if(side===1){ ox2=t2*w.w; oy2=w.h+d2; }
    else if(side===2){ ox2=-d2; oy2=t2*w.h; }
    else { ox2=w.w+d2; oy2=t2*w.h; }
    w.outer.push({x:ox2,y:oy2,r:rr,a:rng()*6.28,sp:(rng()-0.5)*0.25,
      al:0.10+rng()*0.13,spr:U.PICK(['rock.big1','rock.big3','rock.big4','rockbrown.big2'])});
  }
  // гравитационные воронки (аномалии)
  var vp=md.pull||0;
  for(var vi=0;vi<vp;vi++){
    w.vortices.push({x:w.w*(0.2+rng()*0.6),y:w.h*(0.2+rng()*0.6),r:110+rng()*70,
      ph:rng()*6.28,spin:0.6+rng()*0.8,dmg:14+L*0.5});
  }
  return w;
};
function _nearOutpost(w,x,y,d){
  for(var i=0;i<w.outposts.length;i++) if(U.DIST2(x,y,w.outposts[i].x,w.outposts[i].y)<d*d) return true;
  return false;
}
function _mkRock(kind,x,y,rng){
  var t=C.ROCKS[kind]||C.ROCKS.med;
  var DRIFT=window._drift||1, ORE=window._oreMul||1;
  return {kind:kind,x:x,y:y,vx:(rng()-0.5)*14*DRIFT,vy:(rng()-0.5)*14*DRIFT,r:t.r*(0.8+rng()*0.4),
    hp:t.hp,hpMax:t.hp,ore:Math.max(1,Math.round(t.ore*ORE)),spr:U.PICK(t.spr),a:rng()*U.TAU,sp:(rng()-0.5)*0.5,alive:true,hitT:0};
}

/* ---------- фон: туманности, планета, слои звёзд ---------- */
W.drawBack=function(ctx,cam,SW,SH,zoom,world,t){
  var rg=world.region;
  ctx.fillStyle=rg.bg; ctx.fillRect(0,0,SW,SH);
  var f=0.18;
  for(var i=0;i<world.neb.length;i++){
    var n=world.neb[i];
    var sx=(n.x-cam.x*f)*zoom+SW*0.5, sy=(n.y-cam.y*f)*zoom+SH*0.5, rr=n.r*zoom;
    if(sx<-rr||sx>SW+rr||sy<-rr||sy>SH+rr) continue;
    var g=ctx.createRadialGradient(sx,sy,rr*0.05,sx,sy,rr);
    g.addColorStop(0,rg.neb); g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx,sy,rr,0,U.TAU); ctx.fill();
  }
  var pl=rg.planet;
  if(pl){
    var pr=Math.min(SW,SH)*(0.20+pl.r*0.26);
    var px=SW*0.5+Math.sin(world.L0*1.7)*SW*0.66-cam.x*0.004*zoom;
    var py=SH*0.5+Math.cos(world.L0*2.3)*SH*0.70-cam.y*0.004*zoom;
    var key='planet'+pl.i;
    ctx.save(); ctx.globalAlpha=0.9;
    if(A.spr(key)) A.drawSpr(ctx,key,px,py,pr*2,0,0.9);
    else { ctx.fillStyle=rg.tint; ctx.globalAlpha=0.16; ctx.beginPath(); ctx.arc(px,py,pr,0,U.TAU); ctx.fill(); }
    ctx.restore();
    // лимб: свет «звезды» с одной стороны
    ctx.save();
    var la=world.L0*1.1;
    var lg=ctx.createRadialGradient(px+Math.cos(la)*pr*0.75,py+Math.sin(la)*pr*0.75,pr*0.1,px,py,pr*1.02);
    lg.addColorStop(0,'rgba(255,240,220,0.20)'); lg.addColorStop(0.55,'rgba(0,0,0,0)');
    lg.addColorStop(1,'rgba(0,0,0,0.34)');
    ctx.beginPath(); ctx.arc(px,py,pr,0,U.TAU); ctx.fillStyle=lg; ctx.fill();
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation='lighter';
    var g2=ctx.createRadialGradient(px,py,pr*0.62,px,py,pr*1.22);
    g2.addColorStop(0,'rgba(0,0,0,0)'); g2.addColorStop(1,rg.neb);
    ctx.fillStyle=g2; ctx.beginPath(); ctx.arc(px,py,pr*1.22,0,U.TAU); ctx.fill(); ctx.restore();
  }
  _starLayer(ctx,cam,SW,SH,0.10,760,3,0.30,1.0);
  _starLayer(ctx,cam,SW,SH,0.26,520,4,0.55,1.4);
  _starLayer(ctx,cam,SW,SH,0.55,340,3,0.85,1.9);
};
function _starLayer(ctx,cam,SW,SH,f,tile,count,alpha,size){
  var i0=Math.floor((cam.x*f)/tile), j0=Math.floor((cam.y*f)/tile);
  var cols=Math.ceil(SW/tile)+2, rows=Math.ceil(SH/tile)+2;
  ctx.save();
  for(var i=0;i<cols;i++) for(var j=0;j<rows;j++){
    var gx=i0+i-1, gy=j0+j-1;
    for(var k=0;k<count;k++){
      var sx=(gx*tile+prand(gx,gy,k*3+1)*tile)-cam.x*f+SW*0.5;
      var sy=(gy*tile+prand(gx,gy,k*3+2)*tile)-cam.y*f+SH*0.5;
      if(sx<-4||sx>SW+4||sy<-4||sy>SH+4) continue;
      var b=0.55+prand(gx,gy,k*3+3)*0.45;
      var tw=1;
      if(prand(gx,gy,k)>0.86) tw=0.6+0.4*Math.sin(gx*7+gy*13+k*3+window._gt*2.2);
      ctx.globalAlpha=alpha*b*tw;
      ctx.fillStyle= prand(gx,gy,k+99)>0.85 ? '#ffe9c2' : '#cfe0ff';
      var s=size*(0.7+prand(gx,gy,k+7)*0.6);
      ctx.fillRect(sx,sy,s,s);
    }
  }
  ctx.restore();
}
W.drawBounds=function(ctx,world,G){
  var rg=world.region, B=46, OW=150;
  ctx.save();
  /* внешнее поле за барьером (рисуем до затемнения полосы, чтобы читалось
     как «далеко снаружи», а не как объекты сектора) */
  var outs=world.outer||[];
  if(outs.length&&G){
    var vx=G.viewW()/2+OW, vy=G.viewH()/2+OW;
    for(var oi=0;oi<outs.length;oi++){ var o=outs[oi];
      if(Math.abs(o.x-G.cam.x)>vx||Math.abs(o.y-G.cam.y)>vy) continue;
      o.a+=o.sp*0.016;
      ctx.globalAlpha=o.al;
      if(!A.drawSpr(ctx,o.spr,o.x,o.y,o.r*2,o.a,1)){
        ctx.fillStyle='#2a2f3d'; ctx.beginPath(); ctx.arc(o.x,o.y,o.r,0,U.TAU); ctx.fill();
      }
    }
    ctx.globalAlpha=1;
  }
  /* за краем сектора — не пустой космос, а «стена»: у края мира половина кадра
     на телефоне выглядела пустой, и игрок не понимал, где кончается поле (проверено глазами на 390x844). */
  ctx.globalAlpha=0.62; ctx.fillStyle='#01030a';
  ctx.fillRect(-OW,-OW,world.w+2*OW,OW);
  ctx.fillRect(-OW,world.h,world.w+2*OW,OW);
  ctx.fillRect(-OW,0,OW,world.h);
  ctx.fillRect(world.w,0,OW,world.h);
  ctx.globalAlpha=0.22; ctx.strokeStyle=rg.tint; ctx.lineWidth=3;
  var step=70, off=(window._gt*26)%step, cx2, cy2;
  ctx.beginPath();
  for(cx2=-off;cx2<world.w+OW;cx2+=step){
    ctx.moveTo(cx2,-16); ctx.lineTo(cx2+14,-3); ctx.lineTo(cx2+28,-16);
    ctx.moveTo(cx2,world.h+16); ctx.lineTo(cx2+14,world.h+3); ctx.lineTo(cx2+28,world.h+16);
  }
  for(cy2=-off;cy2<world.h+OW;cy2+=step){
    ctx.moveTo(-16,cy2); ctx.lineTo(-3,cy2+14); ctx.lineTo(-16,cy2+28);
    ctx.moveTo(world.w+16,cy2); ctx.lineTo(world.w+3,cy2+14); ctx.lineTo(world.w+16,cy2+28);
  }
  ctx.stroke();
  // мягкая «стена»: полоса внутри края + пунктир, который движется
  var g;
  g=ctx.createLinearGradient(0,0,0,B); g.addColorStop(0,rg.tint); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.globalAlpha=0.10; ctx.fillStyle=g; ctx.fillRect(0,0,world.w,B);
  g=ctx.createLinearGradient(0,world.h,0,world.h-B); g.addColorStop(0,rg.tint); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.fillRect(0,world.h-B,world.w,B);
  g=ctx.createLinearGradient(0,0,B,0); g.addColorStop(0,rg.tint); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.fillRect(0,0,B,world.h);
  g=ctx.createLinearGradient(world.w,0,world.w-B,0); g.addColorStop(0,rg.tint); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.fillRect(world.w-B,0,B,world.h);
  ctx.globalAlpha=0.45; ctx.strokeStyle=rg.tint; ctx.lineWidth=2;
  ctx.setLineDash([16,12]); ctx.lineDashOffset=-window._gt*18;
  ctx.strokeRect(0,0,world.w,world.h);
  ctx.setLineDash([]);
  ctx.globalAlpha=0.18; ctx.lineWidth=10;
  ctx.strokeRect(0,0,world.w,world.h);
  ctx.restore();
};
window.WORLD=W;
})();
