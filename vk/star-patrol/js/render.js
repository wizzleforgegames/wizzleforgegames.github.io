/* render.js — отрисовка мира и сущностей (мировое пространство) */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, WORLD=window.WORLD, Game=window.G.Game;

Game.render=function(){
  var ctx=this.ctx, cam=this.cam, w=this.world;
  ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
  ctx.clearRect(0,0,this.SW,this.SH);
  if(!w){ ctx.fillStyle='#070b16'; ctx.fillRect(0,0,this.SW,this.SH); return; }
  WORLD.drawBack(ctx,cam,this.SW,this.SH,cam.zoom,w,this.t);
  var vw=this.viewW(), vh=this.viewH();
  var x0=cam.x-vw/2-80, x1=cam.x+vw/2+80, y0=cam.y-vh/2-80, y1=cam.y+vh/2+80;
  ctx.save();
  ctx.translate(this.SW/2+cam.sx,this.SH/2+cam.sy);
  ctx.scale(cam.zoom,cam.zoom);
  ctx.translate(-cam.x,-cam.y);
  WORLD.drawBounds(ctx,w,this);
  var i;
  for(i=0;i<w.props.length;i++){ var pr=w.props[i];
    if(pr.x<x0||pr.x>x1||pr.y<y0||pr.y>y1) continue;
    pr.a+=pr.sp*0.016;
    A.drawSpr(ctx,pr.spr,pr.x,pr.y,pr.r*2,pr.a,pr.al);
  }
  for(i=0;i<w.outposts.length;i++) _outpost(ctx,w.outposts[i],this);
  for(i=0;i<w.wrecks.length;i++) _wreck(ctx,w.wrecks[i],this);
  for(i=0;i<w.caches.length;i++) _cache(ctx,w.caches[i]);
  if(w.front) _frontTint(ctx,w,w.front,x0,y0,x1,y1);
  for(i=0;i<(w.nests||[]).length;i++) _nest(ctx,w.nests[i]);
  if(w.convoy) _convoy(ctx,w.convoy,w);
  if(this.event&&this.event.kind==='beacon') _beacon(ctx,this.event);
  for(i=0;i<w.rocks.length;i++){ var r=w.rocks[i];
    if(!r.alive||r.x<x0||r.x>x1||r.y<y0||r.y>y1) continue;
    r.a+=r.sp*0.016; r.hitT=Math.max(0,r.hitT-0.016);
    A.drawSpr(ctx,r.spr,r.x,r.y,r.r*2.2,r.a,1);
    if(r.hitT>0){ ctx.save(); ctx.globalAlpha=_fl(Math.min(0.8,r.hitT*4)); ctx.fillStyle='#fff';
      ctx.beginPath(); ctx.arc(r.x,r.y,r.r*0.9,0,U.TAU); ctx.fill(); ctx.restore(); }
    if(r.hp<r.hpMax){ _bar(ctx,r.x,r.y-r.r-9,r.r*1.6,3,r.hp/r.hpMax,'#cbbfa8'); }
  }
  for(i=0;i<w.vortices.length;i++) _vortex(ctx,w.vortices[i]);
  for(i=0;i<w.storm.length;i++) _storm(ctx,w.storm[i]);
  if(this.gate){ _gate(ctx,this.gate,this);
    if(this.gate.closed){ ctx.save(); ctx.globalAlpha=0.85; ctx.strokeStyle='#8fa3c9';
      ctx.lineWidth=3; ctx.setLineDash([9,9]); ctx.lineDashOffset=window._gt*20;
      ctx.beginPath(); ctx.arc(this.gate.x,this.gate.y,58,0,U.TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.restore(); } }
  for(i=0;i<this.pickups.length;i++){ var k=this.pickups[i];
    if(k.x<x0||k.x>x1||k.y<y0||k.y>y1) continue;
    var def=k.pu?C.PU[k.pu]:(C.RES[k.type]||C.RES.scrap);
    var pulse=1+Math.sin(window._gt*4+k.ph)*0.08;
    if(k.pu){
      /* усиление должно читаться издалека: своё кольцо и свой цвет, иначе оно
        теряется среди обломков, а это самый ценный предмет в забеге */
      ctx.save(); ctx.globalAlpha=0.55+0.25*pulse; ctx.strokeStyle=def.color; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(k.x,k.y,k.r*2.3+4,0,U.TAU); ctx.stroke();
      ctx.globalAlpha=0.18; ctx.fillStyle=def.color;
      ctx.beginPath(); ctx.arc(k.x,k.y,k.r*2.3,0,U.TAU); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.35;
    ctx.fillStyle=def.color; ctx.beginPath(); ctx.arc(k.x,k.y,k.r*1.9*pulse,0,U.TAU); ctx.fill(); ctx.restore();
    if(!A.drawSpr(ctx,k.spr,k.x,k.y,k.r*2.1*pulse,k.a,1)){
      ctx.fillStyle=def.color; ctx.beginPath(); ctx.arc(k.x,k.y,k.r*0.8,0,U.TAU); ctx.fill();
    }
  }
  for(i=0;i<this.ebullets.length;i++){ var eb=this.ebullets[i];
    if(eb.x<x0||eb.x>x1||eb.y<y0||eb.y>y1) continue;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    if(eb.fade!==undefined) ctx.globalAlpha=Math.max(0,Math.min(1,eb.fade));
    if(!A.dir(ctx,eb.spr,eb.x,eb.y,22,eb.a,0.95)){
      ctx.fillStyle=eb.color; ctx.beginPath(); ctx.arc(eb.x,eb.y,5,0,U.TAU); ctx.fill();
    }
    ctx.restore();
  }
  for(i=0;i<this.enemies.length;i++){ var e=this.enemies[i];
    if(!e.alive||e.x<x0||e.x>x1||e.y<y0||e.y>y1) continue;
    _enemy(ctx,e,this);
  }
  /* кольца ЭМ-импульсов: их видно и на телефоне, и на мониторе — иначе глушение
     оружия приходит «ниоткуда» */
  var ers=this.empRings||[];
  for(i=0;i<ers.length;i++){ var er=ers[i]; var f=U.CLAMP(er.t/er.t0,0,1);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.55*f; ctx.strokeStyle='#b388ff'; ctx.lineWidth=3+4*(1-f);
    ctx.beginPath(); ctx.arc(er.x,er.y,er.r,0,U.TAU); ctx.stroke();
    ctx.globalAlpha=0.10*f; ctx.fillStyle='#b388ff';
    ctx.beginPath(); ctx.arc(er.x,er.y,er.r,0,U.TAU); ctx.fill();
    ctx.restore();
  }
  for(i=0;i<this.bullets.length;i++){ var b=this.bullets[i];
    if(b.x<x0||b.x>x1||b.y<y0||b.y>y1) continue;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.35; ctx.strokeStyle=b.color; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(b.x-b.vx*0.022,b.y-b.vy*0.022); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.globalAlpha=1;
    if(!A.dir(ctx,b.spr,b.x,b.y,b.homing?26:20,b.a,1)){
      ctx.fillStyle=b.color; ctx.beginPath(); ctx.arc(b.x,b.y,4,0,U.TAU); ctx.fill();
    }
    ctx.restore();
  }
  for(i=0;i<this.enemies.length;i++){ var be=this.enemies[i];
    if(be.alive&&be.beamOn) _beam(ctx,be);
    if(be.alive&&be.tele>0) _tele(ctx,be);
    if(be.alive&&!be.tele&&be.def.ai==='turret'&&be.cool<0.75&&be.cool>0) _aimline(ctx,be,190);
  }
  if(w.front) _front(ctx,w,w.front);
  /* трасса и кольца — ПОСЛЕ астероидов: пока кольцо рисовалось под камнями,
     «ворота» читались как круг вокруг астероида (увеличенный скрин z_ring.png) */
  if(w.checks&&w.checks.length){ _route(ctx,w);
    for(var ci=0;ci<w.checks.length;ci++) _ring(ctx,w.checks[ci],w,ci); }
  if(this._autoTg&&this._autoTg.alive) _lock(ctx,this._autoTg);
  if(this.player) _player(ctx,this.player,this);
  for(i=0;i<this.parts.length;i++){ var q=this.parts[i];
    var a=U.CLAMP(q.t/q.t0,0,1);
    if(q.spr){ A.drawSpr(ctx,q.spr,q.x,q.y,q.r*4*(1.4-a*0.4),q.rot,a*0.9); }
    else { ctx.globalAlpha=a; ctx.fillStyle=q.col; ctx.beginPath(); ctx.arc(q.x,q.y,q.r*(0.4+a*0.8),0,U.TAU); ctx.fill(); ctx.globalAlpha=1; }
  }
  ctx.textAlign='center';
  for(i=0;i<this.texts.length;i++){ var tx=this.texts[i];
    var al=U.CLAMP(tx.t,0,1);
    ctx.globalAlpha=al;
    ctx.font=(tx.big?'700 20px':'600 14px')+' Rubik,Arial,sans-serif';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.55)';
    ctx.strokeText(tx.s,tx.x,tx.y); ctx.fillStyle=tx.c; ctx.fillText(tx.s,tx.x,tx.y);
    ctx.globalAlpha=1;
  }
  ctx.restore();
  /* выбор модуля замораживает мир: без затемнения кадр за панелью выглядит
     как «игра идёт», и палец тянется стрелять вместо выбора */
  if(this.state==='mods'){ ctx.fillStyle='rgba(2,4,12,0.55)'; ctx.fillRect(0,0,this.SW,this.SH); }
  _fx(this);
  window.HUD.draw(this);
};
/* экранные эффекты: вспышка урона, «красная рамка» при низком HP, виньетка */
function _fx(G){
  var ctx=G.ctx, SW=G.SW, SH=G.SH, p=G.player;
  if(!p) return;
  if(p.hitT>0){
    ctx.save(); ctx.globalAlpha=_fl(Math.min(0.35,p.hitT*1.1));
    var g=ctx.createRadialGradient(SW/2,SH/2,Math.min(SW,SH)*0.25,SW/2,SH/2,Math.max(SW,SH)*0.72);
    g.addColorStop(0,'rgba(255,60,80,0)'); g.addColorStop(1,'rgba(255,60,80,0.9)');
    ctx.fillStyle=g; ctx.fillRect(0,0,SW,SH); ctx.restore();
  }
  var low=p.hull/p.hullMax;
  if(low<0.34 && !p.dead){
    var pulse=0.16+0.12*Math.sin(window._gt*(6+ (1-low)*10));
    ctx.save(); ctx.globalAlpha=pulse*(1-low/0.34);
    var g2=ctx.createRadialGradient(SW/2,SH/2,Math.min(SW,SH)*0.30,SW/2,SH/2,Math.max(SW,SH)*0.75);
    g2.addColorStop(0,'rgba(255,40,60,0)'); g2.addColorStop(1,'rgba(255,40,60,0.95)');
    ctx.fillStyle=g2; ctx.fillRect(0,0,SW,SH); ctx.restore();
  }
  // лёгкая виньетка — читается «рамка» обзора в открытом мире
  var dark=(G.world&&G.world.region.mod&&G.world.region.mod.dark)?0.62:0.45;
  // на телефоне виньетка съедала треть кадра: на маленьком экране она относительнее
  dark*=U.CLAMP(Math.min(SW,SH)/900,0.62,1);
  ctx.save();
  var g3=ctx.createRadialGradient(SW/2,SH/2,Math.min(SW,SH)*(dark>0.5?0.40:0.55),SW/2,SH/2,Math.max(SW,SH)*0.85);
  g3.addColorStop(0,'rgba(0,0,0,0)'); g3.addColorStop(1,'rgba(0,0,0,'+dark+')');
  ctx.fillStyle=g3; ctx.fillRect(0,0,SW,SH);
  ctx.restore();
}

function _bar(ctx,x,y,w,h,f,col){
  f=U.CLAMP(f,0,1);
  ctx.save();
  ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(x-w/2-1,y-1,w+2,h+2);
  ctx.fillStyle=col; ctx.fillRect(x-w/2,y,w*f,h);
  ctx.restore();
}
function _outpost(ctx,op,G){
  if(op.flash>0) op.flash-=0.016;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  var g=ctx.createRadialGradient(op.x,op.y,10,op.x,op.y,op.r*1.9);
  g.addColorStop(0,'rgba(79,209,255,0.14)'); g.addColorStop(1,'rgba(79,209,255,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(op.x,op.y,op.r*1.9,0,U.TAU); ctx.fill();
  ctx.restore();
  A.drawSpr(ctx,op.spr,op.x,op.y,op.r*2.2,Math.sin(window._gt*0.3)*0.06,1);
  /* кольцо продажи и подпись «продать груз» перетягивали на себя взгляд даже в
     900 px от аванпоста (глазал боссовый сектор 1280x800): теперь яркое кольцо
     и подпись включаются только вблизи, а сам аваност виден всегда */
  var p=G.player, od=p?U.DIST(p.x,p.y,op.x,op.y):1e9;
  /* DS-070: кольцо и подпись «продать груз» ложились ровно под большие пальцы —
     на 390x844 аванпост в нижней трети кадра перекрывал стики и кнопку DASH
     (глаза: sec6/sec10_390x844). Нижние 26% экрана на тач-устройстве — мёртвая
     зона для декоративных колец; радиус «близко» урезан с 460 до 300, чтобы
     кольцо включалось, когда до станции реально один рывок. */
  var _z=(G.cam&&G.cam.zoom)||1;
  var _sy=(op.y-((G.cam&&G.cam.y)||op.y))*_z+G.SH/2;
  var lowUI=!!(window.I&&window.I.usingTouch&&window.I.usingTouch())&&_sy>G.SH*0.72;
  var near=od<op.r+C.SELL_RANGE+300;
  var need=p&&p.cargo>0&&near&&!lowUI;
  ctx.save();
  /* далёкое кольцо убрано совсем: на 390x844 оно перетягивало взгляд и
     спорело с кольцом автоне прицела и с воротами гонки (глаза: L7_12s) */
  if(need||(near&&p&&p.cargo>0)){
    ctx.strokeStyle=need?'#ffd166':'rgba(79,209,255,0.10)';
    ctx.lineWidth=need?2:1; ctx.setLineDash(need?[8,7]:[]); if(need)ctx.lineDashOffset=-window._gt*14;
    ctx.beginPath(); ctx.arc(op.x,op.y,op.r+C.SELL_RANGE,0,U.TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.save();
  ctx.font='700 13px Rubik,Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillStyle=need?'#ffd166':'#8fb6d8';
  ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.6)';
  var s=(p&&near&&!lowUI)?(need?window.Tr('sell_here'):window.Tr('outpost')):'';
  // подпись уводим за кольцо продажи: раньше она лежала прямо на корпусе станции
  var ly=op.y+op.r+22;
  if(s){ ctx.strokeText(s,op.x,ly); ctx.fillText(s,op.x,ly); }
  ctx.restore();
}
function _vortex(ctx,v){
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  var g=ctx.createRadialGradient(v.x,v.y,v.r*0.05,v.x,v.y,v.r*1.6);
  g.addColorStop(0,'rgba(179,136,255,0.35)'); g.addColorStop(0.5,'rgba(120,90,200,0.12)'); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(v.x,v.y,v.r*1.6,0,U.TAU); ctx.fill();
  ctx.strokeStyle='rgba(200,170,255,0.5)'; ctx.lineWidth=2;
  for(var k=0;k<4;k++){
    ctx.beginPath();
    ctx.arc(v.x,v.y,v.r*(0.35+k*0.22),v.ph*(1+k*0.25),v.ph*(1+k*0.25)+3.4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.fillStyle='rgba(8,4,16,0.85)';
  ctx.beginPath(); ctx.arc(v.x,v.y,v.r*0.28,0,U.TAU); ctx.fill(); ctx.restore();
}
/* гнездо: крупный силуэт + пульсирующее «горло» + полоса HP. Оно должно
   читаться как цель, а не как декор: у него своё кольцо и вспышки спавна */
/* трасса гонки: линия «кольцо -> кольцо -> портал». Без неё гонка выглядит
   как «три круга в пустом космосе» (скрин 1280x800: кольцо не отличить от
   кольца аванпоста), а маршрут — это то, что делает сектор гонкой. */
function _route(ctx,w){
  var pts=[],i;
  for(i=0;i<w.checks.length;i++){ var ck=w.checks[i]; if(!ck.taken)
    pts.push(ck.mv?{x:ck.bx,y:ck.by,r:ck.r}:ck); }
  if(w.gate0&&pts.length) pts.push(w.gate0);
  if(pts.length<2) return;
  var col=C.CONVOY.color;
  ctx.save(); ctx.globalAlpha=0.30; ctx.strokeStyle=col; ctx.lineWidth=3;
  ctx.setLineDash([26,20]); ctx.lineDashOffset=-window._gt*46;
  ctx.beginPath(); ctx.moveTo(pts[0].x,pts[0].y);
  for(i=1;i<pts.length;i++) ctx.lineTo(pts[i].x,pts[i].y);
  ctx.stroke(); ctx.setLineDash([]);
  /* шевроны по линии: показывают направление, а не просто «тут путь» */
  ctx.globalAlpha=0.5; ctx.lineWidth=2;
  for(i=0;i<pts.length-1;i++){
    var a=pts[i], b=pts[i+1], len=U.DIST(a.x,a.y,b.x,b.y);
    var ang=Math.atan2(b.y-a.y,b.x-a.x), n=Math.max(1,Math.round(len/260));
    for(var k=0;k<n;k++){
      var t=(k+0.5)/n + ((window._gt*0.12)%(1/n));
      var cx=a.x+(b.x-a.x)*t, cy=a.y+(b.y-a.y)*t;
      ctx.beginPath();
      ctx.moveTo(cx-Math.cos(ang-0.5)*13,cy-Math.sin(ang-0.5)*13);
      ctx.lineTo(cx+Math.cos(ang)*9,cy+Math.sin(ang)*9);
      ctx.lineTo(cx-Math.cos(ang+0.5)*13,cy-Math.sin(ang+0.5)*13);
      ctx.stroke();
    }
  }
  ctx.restore();
}
/* кольцо-чекпоинт: «проедь сквозь него». Пунктир крутится, пока кольцо не
   взято; взятое гаснет, чтобы не кричало на весь кадр */
function _ring(ctx,c,w,ci){
  var col=C.CONVOY.color;
  ctx.save();
  if(c.taken){ ctx.globalAlpha=0.16; ctx.strokeStyle=col; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(c.x,c.y,c.r,0,U.TAU); ctx.stroke(); ctx.restore(); return; }
  var pulse=1+Math.sin(c.ph*2)*0.05;
  /* гонка v2: у подвижных ворот видна «рельса» и призрак в точке, куда
     кольцо приедет через 0.7 с — иначе движение читается только задним числом */
  if(c.damp){
    var dx=c.rax?0:1, dy=c.rax?1:0;
    ctx.globalAlpha=0.22; ctx.strokeStyle=col; ctx.lineWidth=3; ctx.setLineDash([7,9]);
    ctx.beginPath();
    ctx.moveTo(c.bx-dx*c.damp,c.by-dy*c.damp); ctx.lineTo(c.bx+dx*c.damp,c.by+dy*c.damp);
    ctx.stroke(); ctx.setLineDash([]);
    var pf=Math.sin(c.dph+0.7*(U.TAU/c.dper))*c.damp;
    ctx.globalAlpha=0.30; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(c.bx+dx*pf,c.by+dy*pf,c.r*pulse,0,U.TAU); ctx.stroke();
    ctx.globalAlpha=1;
  }
  ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.14;
  ctx.fillStyle=col; ctx.beginPath(); ctx.arc(c.x,c.y,c.r*1.15*pulse,0,U.TAU); ctx.fill();
  ctx.globalCompositeOperation='source-over';
  /* широкая лента вместо тонкого пунктира: кольцо должно читаться как ВОРОТА,
     а не как «круг вокруг камня» (увеличенный скрин z_ring.png) */
  ctx.globalAlpha=0.30; ctx.strokeStyle=col; ctx.lineWidth=11;
  ctx.beginPath(); ctx.arc(c.x,c.y,c.r*pulse,0,U.TAU); ctx.stroke();
  ctx.globalAlpha=0.95; ctx.lineWidth=3.5; ctx.setLineDash([18,10]);
  ctx.lineDashOffset=-window._gt*40;
  ctx.beginPath(); ctx.arc(c.x,c.y,c.r*pulse,0,U.TAU); ctx.stroke();
  ctx.setLineDash([]);
  /* «стоки» ворот: два клина поперёк маршрута — видно, сквозь кольцо надо лететь */
  var nx=null;
  if(w&&w.checks){ for(var qi=0;qi<w.checks.length;qi++){ var q=w.checks[qi];
    if(q!==c&&!q.taken){ nx=q; break; } } }
  if(!nx&&w&&w.gate0) nx=w.gate0;
  if(nx){ var aa=Math.atan2(nx.y-c.y,nx.x-c.x);
    for(var sd=-1;sd<=1;sd+=2){
      var px=c.x+Math.cos(aa+sd*1.57)*c.r*pulse, py=c.y+Math.sin(aa+sd*1.57)*c.r*pulse;
      ctx.save(); ctx.translate(px,py); ctx.rotate(aa); ctx.globalAlpha=0.95;
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-7,-9); ctx.lineTo(9,0); ctx.lineTo(-7,9);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    /* стрелка внутри кольца — направление сквозь ворота */
    ctx.save(); ctx.globalAlpha=0.55; ctx.strokeStyle=col; ctx.lineWidth=3;
    var t2=(window._gt*0.9)%1, ox=c.x+Math.cos(aa)*(t2-0.5)*c.r*1.3,
      oy=c.y+Math.sin(aa)*(t2-0.5)*c.r*1.3;
    ctx.beginPath(); ctx.moveTo(ox-Math.cos(aa-0.6)*12,oy-Math.sin(aa-0.6)*12);
    ctx.lineTo(ox+Math.cos(aa)*10,oy+Math.sin(aa)*10);
    ctx.lineTo(ox-Math.cos(aa+0.6)*12,oy-Math.sin(aa+0.6)*12); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
function _nest(ctx,n){
  if(!n.alive) return;
  var col=(n.rage>0)?C.NEST.rageColor:'#ffd166';
  var pulse=1+Math.sin(n.ph*2)*(n.rage>0?0.11:0.06);
  /* вспышка при выводке: без неё «гнездо рождает врагов» не видно, а это
     главная причина, почему сектор надо зачищать именно по гнёздам */
  if(n.pop>0){ var pf=U.CLAMP(n.pop,0,1);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.5*pf; ctx.strokeStyle=col; ctx.lineWidth=2+3*(1-pf);
    ctx.beginPath(); ctx.arc(n.x,n.y,n.r*(1.2+2.4*(1-pf)),0,U.TAU); ctx.stroke();
    ctx.restore(); }
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  var g=ctx.createRadialGradient(n.x,n.y,n.r*0.3,n.x,n.y,n.r*2.4);
  g.addColorStop(0,(n.rage>0?'rgba(255,92,114,0.34)':'rgba(255,209,102,0.30)')); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(n.x,n.y,n.r*2.4,0,U.TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha=0.55; ctx.strokeStyle=col; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(n.x,n.y,n.r*1.5*pulse,n.ph,n.ph+2.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(n.x,n.y,n.r*1.5*pulse,n.ph+U.TAU/3,n.ph+U.TAU/3+2.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(n.x,n.y,n.r*1.5*pulse,n.ph+2*U.TAU/3,n.ph+2*U.TAU/3+2.1); ctx.stroke();
  ctx.restore();
  /* основание: тёмный диск под кольцом, иначе гнездо читается как пустая
     баранка, а не как «логово», из которого лезут враги */
  ctx.save(); ctx.fillStyle='rgba(8,11,20,0.92)';
  ctx.beginPath(); ctx.arc(n.x,n.y,n.r*1.18,0,U.TAU); ctx.fill();
  ctx.globalAlpha=0.45; ctx.strokeStyle=col; ctx.lineWidth=2; ctx.stroke();
  ctx.restore();
  for(var pi=0;pi<3;pi++){ var pa=n.ph*1.4+pi*U.TAU/3;
    ctx.save(); ctx.globalAlpha=0.75; ctx.fillStyle=col;
    ctx.beginPath(); ctx.arc(n.x+Math.cos(pa)*n.r*1.5,n.y+Math.sin(pa)*n.r*1.5,3.2,0,U.TAU); ctx.fill();
    ctx.restore(); }
  if(!A.drawSpr(ctx,n.spr,n.x,n.y,n.r*2.7*pulse,0,1)){
    ctx.save(); ctx.fillStyle=col; ctx.globalAlpha=0.8;
    ctx.beginPath(); ctx.arc(n.x,n.y,n.r,0,U.TAU); ctx.fill(); ctx.restore(); }
  if(n.hitT>0){ ctx.save(); ctx.globalAlpha=_fl(Math.min(0.7,n.hitT*3)); ctx.fillStyle='#fff';
    ctx.beginPath(); ctx.arc(n.x,n.y,n.r*1.1,0,U.TAU); ctx.fill(); ctx.restore(); }
  /* «взбесилось»: красные шипы по кольцу — видно, что гнездо вот-вот выплюнет выводок */
  if(n.rage>0){ ctx.save(); ctx.globalAlpha=0.55+0.35*Math.sin(window._gt*9);
    ctx.strokeStyle=col; ctx.lineWidth=2;
    for(var ri=0;ri<8;ri++){ var ra=n.ph*0.6+ri*U.TAU/8, r0=n.r*1.35, r1=n.r*(1.75+0.12*Math.sin(window._gt*9+ri));
      ctx.beginPath(); ctx.moveTo(n.x+Math.cos(ra)*r0,n.y+Math.sin(ra)*r0);
      ctx.lineTo(n.x+Math.cos(ra)*r1,n.y+Math.sin(ra)*r1); ctx.stroke(); }
    ctx.restore(); }
  _bar(ctx,n.x,n.y-n.r-16,n.r*2.2,4,n.hp/n.hpMax,col);
  return;
}
/* конвой: свой цвет, кольцо «защищай меня», маршрут пунктиром до следующей
   точки и полоса HP. Подбитый — искры и кольцо ремонта, чтобы было понятно,
   что он ещё живёт, а не исчез */
function _convoy(ctx,cv,w){
  var col=C.CONVOY.color;
  ctx.save();
  if(!cv.arrived){
    var tg=cv.wp[Math.min(cv.wi,cv.wp.length-1)];
    ctx.globalAlpha=0.30; ctx.strokeStyle=col; ctx.lineWidth=2; ctx.setLineDash([10,10]);
    ctx.lineDashOffset=-window._gt*22;
    ctx.beginPath(); ctx.moveTo(cv.x,cv.y); ctx.lineTo(tg.x,tg.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha=0.5;
    ctx.beginPath(); ctx.arc(tg.x,tg.y,12+Math.sin(window._gt*3)*3,0,U.TAU); ctx.stroke();
    ctx.globalAlpha=1;
  }
  ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=cv.arrived?0.16:0.26;
  ctx.fillStyle=col; ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r*1.7,0,U.TAU); ctx.fill();
  ctx.restore();
  if(!cv.arrived){
    /* кольцо защиты тоньше и ближе к корпусу: раньше конвой был самым ярким
       объектом кадра и спорил с кораблём игрока (скрин 390x844) */
    ctx.save(); ctx.globalAlpha=0.55; ctx.strokeStyle=col; ctx.lineWidth=1.6;
    ctx.setLineDash([9,7]); ctx.lineDashOffset=-window._gt*18;
    ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r*1.3,0,U.TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    if(Math.random()<0.4) A.drawSpr(ctx,'flame.blue',cv.x-Math.cos(cv.ang)*cv.r*1.2,
      cv.y-Math.sin(cv.ang)*cv.r*1.2,cv.r*1.1,cv.ang+Math.PI,0.7);
  }
  if(!A.drawSpr(ctx,cv.spr,cv.x,cv.y,cv.r*2.9,cv.ang,cv.arrived?0.5:1)){
    ctx.save(); ctx.fillStyle=col; ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r,0,U.TAU); ctx.fill(); ctx.restore(); }
  if(cv.hitT>0){ ctx.save(); ctx.globalAlpha=_fl(Math.min(0.6,cv.hitT*2.5)); ctx.fillStyle='#ff8fa3';
    ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r*1.2,0,U.TAU); ctx.fill(); ctx.restore(); }
  /* DS-075: снаряд игрока вязнет в борту — вспышка должна отличаться от урона
     врага, иначе «по своему бьют» читается как «бьют по конвою» */
  if(cv.selfT>0){ cv.selfT-=1/60; ctx.save(); ctx.globalAlpha=Math.min(0.5,cv.selfT*1.4);
    ctx.strokeStyle='#eaf4ff'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r*1.05,0,U.TAU); ctx.stroke(); ctx.restore(); }
  if(!cv.arrived){ ctx.save(); ctx.globalAlpha=0.7; ctx.textAlign='center';
    ctx.font='700 10px Rubik,Arial,sans-serif'; ctx.fillStyle='#8fe8ff';
    ctx.fillText(window.Tr('convoy_friend'),cv.x,cv.y+cv.r+16); ctx.restore(); }
  if(cv.down>0){
    ctx.save(); ctx.globalAlpha=0.8; ctx.strokeStyle=col; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(cv.x,cv.y,cv.r*1.9,-Math.PI/2,-Math.PI/2+U.TAU*(1-cv.down/C.CONVOY.repair));
    ctx.stroke(); ctx.restore();
  } else if(!cv.arrived) _bar(ctx,cv.x,cv.y-cv.r-16,cv.r*2.2,4,cv.hp/cv.hpMax,col);
  return;
}
/* штормовой фронт: стена с шевронами и молниями, идущая через сектор.
   Полоса должна быть видна издалека и с обеих сторон: игрок обязан понимать,
   где он относительно фронта, не поднимая глаз на HUD */
function _front(ctx,w,f){
  var col=C.FRONT.color, band=110;
  ctx.save();
  var x0,y0,x1,y1;
  if(f.ax){ x0=f.pos; y0=-60; x1=f.pos; y1=w.h+60; }
  else { x0=-60; y0=f.pos; x1=w.w+60; y1=f.pos; }
  ctx.globalCompositeOperation='lighter';
  var g;
  if(f.ax){ var dir=f.dir;
    g=ctx.createLinearGradient(x0-dir*band,0,x0,0);
  } else { var dir2=f.dir; g=ctx.createLinearGradient(0,y0-dir2*band,0,y0); }
  g.addColorStop(0,'rgba(255,92,114,0)'); g.addColorStop(1,'rgba(255,92,114,0.42)');
  ctx.fillStyle=g;
  if(f.ax) ctx.fillRect(Math.min(x0,x0-dir*band),-60,band,w.h+120);
  else ctx.fillRect(-60,Math.min(y0,y0-dir2*band),w.w+120,band);
  ctx.globalAlpha=0.9; ctx.strokeStyle=col; ctx.lineWidth=3;
  ctx.beginPath();
  if(f.ax){ for(var yy=-40;yy<w.h+40;yy+=46){
      var o=Math.sin((yy+window._gt*90)*0.05)*10;
      ctx.moveTo(f.pos+o,yy); ctx.lineTo(f.pos+o+16,yy+18); ctx.lineTo(f.pos+o,yy+36); } }
  else { for(var xx=-40;xx<w.w+40;xx+=46){
      var o2=Math.sin((xx+window._gt*90)*0.05)*10;
      ctx.moveTo(xx,o2+f.pos); ctx.lineTo(xx+18,o2+f.pos+16); ctx.lineTo(xx+36,o2+f.pos); } }
  ctx.stroke();
  ctx.globalAlpha=0.55; ctx.lineWidth=1.5;
  for(var k=0;k<4;k++){
    var t=(window._gt*1.4+k*0.25)%1;
    ctx.globalAlpha=0.5*(1-t);
    if(f.ax){ ctx.beginPath(); ctx.arc(f.pos, w.h*t, 26+t*40, 0, U.TAU); ctx.stroke(); }
    else { ctx.beginPath(); ctx.arc(w.w*t, f.pos, 26+t*40, 0, U.TAU); ctx.stroke(); }
  }
  ctx.restore();
}
/* затемнение уже «съеденной» штормом части сектора: граница читаётся даже
   тогда, когда сама стена ушла за кадр */
function _frontTint(ctx,w,f,x0,y0,x1,y1){
  var col=C.FRONT.color;
  ctx.save(); ctx.globalAlpha=0.16; ctx.fillStyle=col;
  if(f.ax){ var a0=Math.max(0,Math.min(f.pos,w.w)), a1=Math.max(0,Math.min(Math.max(f.pos,0),w.w));
    if(f.dir>0) ctx.fillRect(0,0,f.pos,w.h); else ctx.fillRect(f.pos,0,w.w-f.pos,w.h);
  } else { if(f.dir>0) ctx.fillRect(0,0,w.w,f.pos); else ctx.fillRect(0,f.pos,w.w,w.h-f.pos); }
  ctx.restore();
}
function _storm(ctx,st){
  if(st.warn>0){
    var f=1-st.warn/1.35;
    ctx.save(); ctx.globalAlpha=_fl(0.35+0.35*Math.sin(window._gt*22));
    ctx.strokeStyle='#ffd166'; ctx.lineWidth=3; ctx.setLineDash([12,10]);
    ctx.beginPath(); ctx.arc(st.x,st.y,st.r*(1.15-0.15*f),0,U.TAU); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha=0.12; ctx.fillStyle='#ffd166';
    ctx.beginPath(); ctx.arc(st.x,st.y,st.r,0,U.TAU); ctx.fill(); ctx.restore();
  } else {
    var a=U.CLAMP(st.t/0.6,0,1);
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=a*0.8;
    var g=ctx.createRadialGradient(st.x,st.y,4,st.x,st.y,st.r);
    g.addColorStop(0,'rgba(255,255,255,0.9)'); g.addColorStop(0.4,'rgba(150,200,255,0.5)'); g.addColorStop(1,'rgba(120,160,255,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(st.x,st.y,st.r,0,U.TAU); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,'+a+')'; ctx.lineWidth=3;
    ctx.beginPath();
    var px=st.x,py=st.y;
    for(var k=0;k<5;k++){ px+= (Math.random()-0.5)*st.r*0.8; py+=(Math.random()-0.5)*st.r*0.8; ctx.lineTo(px,py); }
    ctx.stroke();
    ctx.restore();
  }
}
function _cache(ctx,c){
  var pulse=0.5+0.5*Math.sin(window._gt*2.4+c.ph);
  A.drawSpr(ctx,c.spr,c.x,c.y,64,c.ph*0.1+Math.sin(window._gt*0.4)*0.05,c.opened?0.35:0.95);
  if(c.opened) return;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=0.25+0.2*pulse; ctx.strokeStyle='#ffd166'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(c.x,c.y,34+pulse*8,0,U.TAU); ctx.stroke();
  ctx.globalAlpha=0.9; ctx.font='700 12px Rubik,Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillStyle='#ffd166'; ctx.fillText('\u25c7',c.x,c.y-40);
  ctx.restore();
}
function _beacon(ctx,e){
  var f=U.CLAMP(e.t/e.ttl,0,1), pulse=0.5+0.5*Math.sin(window._gt*3+e.ph);
  A.drawSpr(ctx,e.spr,e.x,e.y,74,Math.sin(window._gt*0.4)*0.06,0.95);
  ctx.save(); ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=0.25+0.25*pulse; ctx.strokeStyle='#ffd166'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(e.x,e.y,44+pulse*10,0,U.TAU); ctx.stroke();
  ctx.globalAlpha=0.95; ctx.lineWidth=5; ctx.strokeStyle='#ffd166';
  ctx.beginPath(); ctx.arc(e.x,e.y,62,-Math.PI/2,-Math.PI/2+U.TAU*f); ctx.stroke();
  ctx.globalAlpha=0.25; ctx.strokeStyle='#ffd166'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(e.x,e.y,74+((window._gt*40)%74),0,U.TAU); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.textAlign='center'; ctx.font='700 13px Rubik,Arial,sans-serif';
  ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.6)';
  var s=window.Tr('ev_beacon')+' '+Math.ceil(e.t)+'s';
  ctx.strokeText(s,e.x,e.y-78); ctx.fillStyle='#ffd166'; ctx.fillText(s,e.x,e.y-78);
  ctx.restore();
}
function _wreck(ctx,wr,G){
  if(wr.ore<=0){ A.drawSpr(ctx,wr.spr,wr.x,wr.y,wr.r*2.4,wr.ph,0.35); return; }
  A.drawSpr(ctx,wr.spr,wr.x,wr.y,wr.r*2.4,wr.ph,0.95);
  var f=wr.ore/(6+G.level*0.9);
  var p=G.player;
  // кольцо прогресса рисуем только рядом: на телефоне оно превращалось в шум
  if(p&&U.DIST2(p.x,p.y,wr.x,wr.y)<430*430){
    ctx.save();
    ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(wr.x,wr.y,wr.r+12,0,U.TAU); ctx.stroke();
    ctx.strokeStyle='#7fd0ff'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(wr.x,wr.y,wr.r+12,-Math.PI/2,-Math.PI/2+U.TAU*f); ctx.stroke();
    ctx.restore();
  }
}
function _gate(ctx,gt,G){
  var t=gt.t, r=46;
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  var g=ctx.createRadialGradient(gt.x,gt.y,6,gt.x,gt.y,r*2.6);
  g.addColorStop(0,'rgba(87,224,140,0.45)'); g.addColorStop(1,'rgba(87,224,140,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(gt.x,gt.y,r*2.6,0,U.TAU); ctx.fill();
  ctx.restore();
  ctx.save();
  for(var i=0;i<3;i++){
    ctx.strokeStyle=['#57e08c','#7fd0ff','#57e08c'][i];
    ctx.lineWidth=4-i; ctx.globalAlpha=0.9-i*0.2;
    ctx.beginPath(); ctx.arc(gt.x,gt.y,r-i*9,t*(1+i*0.6),t*(1+i*0.6)+4.2); ctx.stroke();
  }
  ctx.globalAlpha=1;
  ctx.fillStyle='rgba(10,20,16,0.7)'; ctx.beginPath(); ctx.arc(gt.x,gt.y,r-16,0,U.TAU); ctx.fill();
  ctx.font='700 13px Rubik,Arial,sans-serif'; ctx.textAlign='center';
  ctx.fillStyle='#57e08c'; ctx.fillText(window.Tr('gate'),gt.x,gt.y+r+22);
  ctx.restore();
}
function _enemy(ctx,e,G){
  var sp=e.spawnT>0;
  var al=sp?U.CLAMP(1-e.spawnT/0.7,0.15,1):1;
  var ang=(e.def.ai==='turret'||e.tele>0)?(e.aimAng||0):Math.atan2(e.vy,e.vx);
  if(sp&&!e.static){
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.strokeStyle='#ff8fa3';
    ctx.lineWidth=2; ctx.globalAlpha=0.8;
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*(1+e.spawnT*2.2),0,U.TAU); ctx.stroke(); ctx.restore();
  }
  if(e.elite){
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.35+0.15*Math.sin(window._gt*5);
    ctx.strokeStyle='#b388ff'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.35,0,U.TAU); ctx.stroke(); ctx.restore();
  }
  var wob=e.stole?Math.sin(e.wob||0)*0.25:0;
  var size=e.r*(e.boss?2.3:2.2);
  if(e.boss) _bossParts(ctx,e,al);
  if(!A.dir(ctx,e.spr,e.x,e.y,size,ang+wob,al)){
    ctx.save(); ctx.globalAlpha=al; ctx.fillStyle='#ff5c72';
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r,0,U.TAU); ctx.fill(); ctx.restore();
  }
  if(e.hitT>0){ ctx.save(); ctx.globalAlpha=_fl(Math.min(0.85,e.hitT*6)); ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(e.x,e.y,e.r*0.95,0,U.TAU); ctx.fill(); ctx.restore(); }
  /* диверсант: красный пунктир + стрелка на грузовик. Без подписи игрок не
     понимает, почему этот враг летит мимо него, и не снимает его первым */
  if(e.diver){
    var _cv=(window.G&&window.G.Game&&window.G.Game.world)?window.G.Game.world.convoy:null;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle='#ff5c72'; ctx.lineWidth=2.4; ctx.setLineDash([6,5]);
    ctx.globalAlpha=0.7+0.2*Math.sin(window._gt*7);
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.95,0,U.TAU); ctx.stroke();
    ctx.setLineDash([]);
    if(_cv&&!_cv.arrived){ var _da=Math.atan2(_cv.y-e.y,_cv.x-e.x);
      ctx.globalAlpha=0.8; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(e.x+Math.cos(_da)*e.r*1.6,e.y+Math.sin(_da)*e.r*1.6);
      ctx.lineTo(e.x+Math.cos(_da)*e.r*2.6,e.y+Math.sin(_da)*e.r*2.6); ctx.stroke(); }
    ctx.restore();
  }

  if(e.bounty){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.4+0.2*Math.sin(window._gt*4); ctx.strokeStyle='#ffd166'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.7,0,U.TAU); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.font='700 12px Rubik,Arial'; ctx.textAlign='center';
    ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.6)';
    ctx.strokeText('\u25c6 '+e.bounty,e.x,e.y-e.r-22);
    ctx.fillStyle='#ffd166'; ctx.fillText('\u25c6 '+e.bounty,e.x,e.y-e.r-22); ctx.restore();
  }
  if(e.stole){ ctx.save(); ctx.font='700 11px Rubik,Arial'; ctx.textAlign='center';
    ctx.fillStyle='#ffd166'; ctx.fillText('+'+e.stole,e.x,e.y-e.r-8); ctx.restore(); }
  /* рой: нити к матке и её кольцо. Без этого непонятно, почему мелкие враги
     вдруг дохнут после смерти одной большой — игрок должен видеть причину */
  if(e.def.ai==='flocklead'&&e.fl){
    var _fm=e.fl.mites||[];
    var _fp=(e.press||0)>0;   /* бросок роя: нити и кольцо краснеют, иначе
         атаку матку не отличить от её «висения» на дистанции */
    ctx.save(); ctx.strokeStyle=_fp?'#ff8fa3':'#ffd166'; ctx.lineWidth=_fp?1.6:1;
    ctx.globalAlpha=(_fp?0.5:0.30)+0.08*Math.sin(window._gt*(_fp?9:4));
    for(var _fi=0;_fi<_fm.length;_fi++){ var _o=_fm[_fi];
      if(!_o.alive) continue;
      ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(_o.x,_o.y); ctx.stroke(); }
    ctx.globalAlpha=0.55+0.2*Math.sin(window._gt*6); ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.55,0,U.TAU); ctx.stroke();
    /* «слабая точка»: четыре засечки снаружи кольца — читается как прицел,
       а не какdecorативный ореол, и объясняет, почему бить надо именно её */
    ctx.globalAlpha=0.75; ctx.lineWidth=2.5;
    for(var _k=0;_k<4;_k++){ var _ka=U.TAU/4*_k+window._gt*0.6;
      ctx.beginPath();
      ctx.moveTo(e.x+Math.cos(_ka)*e.r*1.75,e.y+Math.sin(_ka)*e.r*1.75);
      ctx.lineTo(e.x+Math.cos(_ka)*e.r*2.15,e.y+Math.sin(_ka)*e.r*2.15);
      ctx.stroke(); }
    ctx.restore();
  }
  if(e.orphanT>0){
    ctx.save(); ctx.globalAlpha=0.5; ctx.strokeStyle='#ff5c72'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*(1.4+0.5*Math.sin(window._gt*14)),0,U.TAU);
    ctx.stroke(); ctx.restore();
  }
  /* ЭМ-буй: заряд показывается растущим кольцом ровно до радиуса поражения —
     игрок за кадром успевает понять, куда нельзя влетать */
  if(e.charge>0&&e.def.ai==='emp'){
    var f=1-e.charge/(e.def.tele||1);
    ctx.save(); ctx.globalAlpha=0.25+0.35*f; ctx.strokeStyle='#b388ff'; ctx.lineWidth=2;
    ctx.setLineDash([9,7]); ctx.lineDashOffset=-window._gt*30;
    ctx.beginPath(); ctx.arc(e.x,e.y,C.EMP.r*f,0,U.TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha=0.5+0.4*Math.sin(window._gt*18);
    ctx.beginPath(); ctx.arc(e.x,e.y,e.r*(1.15+0.25*Math.sin(window._gt*12)),0,U.TAU);
    ctx.strokeStyle='#e6d4ff'; ctx.lineWidth=1.5; ctx.stroke(); ctx.restore();
  }
  /* шахтёр за работой: луч-бур до астероида, иначе непонятно, почему камень тает */
  if(e.job&&e.job.alive&&U.DIST2(e.x,e.y,e.job.x,e.job.y)<(e.job.r+70)*(e.job.r+70)){
    ctx.save(); ctx.globalAlpha=0.55; ctx.strokeStyle='#ffd166'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.job.x,e.job.y); ctx.stroke();
    ctx.globalAlpha=0.35+0.2*Math.sin(window._gt*16); ctx.fillStyle='#ffd166';
    ctx.beginPath(); ctx.arc(e.job.x,e.job.y,7+3*Math.sin(window._gt*14),0,U.TAU); ctx.fill(); ctx.restore();
  }
  if(!e.boss && e.hp<e.hpMax && e.hpMax>8) _bar(ctx,e.x,e.y-e.r-9,Math.max(16,e.r*1.9),3.4,e.hp/e.hpMax,'#ff5c72');
  if(e.boss) _bar(ctx,e.x,e.y-e.r-16,e.r*1.6,4,e.hp/e.hpMax,(e.bdef&&e.bdef.color)||'#ff5c72');
  // индикатор «вне экрана»
  var v=G.viewW()/2, h=G.viewH()/2;
  if(Math.abs(e.x-G.cam.x)>v||Math.abs(e.y-G.cam.y)>h){
    var a=Math.atan2(e.y-G.cam.y,e.x-G.cam.x);
    var mx=G.cam.x+Math.cos(a)*(v*0.92), my=G.cam.y+Math.sin(a)*(h*0.92);
    ctx.save(); ctx.globalAlpha=0.5; ctx.translate(mx,my); ctx.rotate(a);
    ctx.fillStyle='#ff8fa3'; ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(-6,6); ctx.lineTo(-6,-6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
/* «силуэт» босса: 10 боссов на двух спрайтах выглядели клонами.
   Тема (цвет ауры + орбитальные модули) даёт различимый силуэт и читаемый
   узор движения: модули вращаются, и по ним видно, куда босс повернётся */
function _bossParts(ctx,e,al){
  var b=e.bdef||{}, col=b.color||'#ff5c72', pods=b.pods||[];
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.22*al;
  var g=ctx.createRadialGradient(e.x,e.y,e.r*0.4,e.x,e.y,e.r*2.1);
  g.addColorStop(0,col); g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(e.x,e.y,e.r*2.3,0,U.TAU); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.globalAlpha=0.5*al; ctx.strokeStyle=col; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.55,window._gt*0.7,window._gt*0.7+2.4); ctx.stroke();
  ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.55,window._gt*0.7+Math.PI,window._gt*0.7+Math.PI+2.4); ctx.stroke();
  ctx.restore();
  /* DS-070: «венец» босса. Десять боссов рисовались двумя спрайтами (boss.1 /
     boss.2) и различались только цветом — босса опознавали только по имени над
     полосой HP. Теперь у каждого свой процедурный силуэт вокруг корпуса: его
     видно издалека, и по венцу заранее понятно, с кем имеешь дело. */
  var cor=b.cor;
  if(cor){
    var rr=e.r*(cor.r||1.3), kc, n2=cor.n||6;
    ctx.save(); ctx.globalAlpha=0.55*al; ctx.strokeStyle=col; ctx.fillStyle=col;
    ctx.lineWidth=3; ctx.translate(e.x,e.y); ctx.rotate(window._gt*(cor.sp||0.4));
    if(cor.kind==='spike'){ for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.beginPath(); ctx.moveTo(rr*0.86,0); ctx.lineTo(rr*1.34,5); ctx.lineTo(rr*1.34,-5);
        ctx.closePath(); ctx.fill(); ctx.restore(); } }
    else if(cor.kind==='plate'){ for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.fillRect(rr*0.92,-6,rr*0.46,12); ctx.restore(); } }
    else if(cor.kind==='arc'){ ctx.lineWidth=5; for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.beginPath(); ctx.arc(0,0,rr,0,0.75); ctx.stroke(); ctx.restore(); } }
    else if(cor.kind==='ring'){ ctx.setLineDash([6,7]); ctx.beginPath(); ctx.arc(0,0,rr,0,U.TAU);
        ctx.stroke(); ctx.setLineDash([]);
        for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2); ctx.beginPath();
          ctx.arc(rr,0,4.5,0,U.TAU); ctx.fill(); ctx.restore(); } }
    else if(cor.kind==='cross'){ ctx.lineWidth=6; for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.beginPath(); ctx.moveTo(rr*0.7,0); ctx.lineTo(rr*1.5,0); ctx.stroke(); ctx.restore(); } }
    else if(cor.kind==='hex'){ ctx.lineWidth=3; ctx.beginPath();
        for(kc=0;kc<=n2;kc++){ var aac=kc*U.TAU/n2;
          if(kc) ctx.lineTo(Math.cos(aac)*rr,Math.sin(aac)*rr); else ctx.moveTo(rr,0); }
        ctx.stroke(); }
    else if(cor.kind==='fan'){ for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.globalAlpha=0.22*al; ctx.beginPath(); ctx.moveTo(0,0);
        ctx.arc(0,0,rr*1.25,-0.17,0.17); ctx.closePath(); ctx.fill(); ctx.restore(); } }
    else if(cor.kind==='orbit'){ for(kc=0;kc<n2;kc++){ ctx.save(); ctx.rotate(kc*U.TAU/n2);
        ctx.beginPath(); ctx.arc(rr,0,7,0,U.TAU); ctx.fill(); ctx.restore(); } }
    ctx.restore();
  }
  /* «нити» к живым орбитальным модулям: без них модули читаются как отдельные
     враги, а не как часть босса, и игрок не понимает, кого бить в первую очередь */
  var list=e.pods||[];
  if(list.length){
    var aliveN=0; for(var q=0;q<list.length;q++) if(list[q].alive) aliveN++;
    ctx.save(); ctx.globalAlpha=0.20*al; ctx.strokeStyle=col; ctx.lineWidth=1.5;
    for(var i2=0;i2<list.length;i2++){ var pd=list[i2]; if(!pd.alive) continue;
      ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(pd.x,pd.y); ctx.stroke(); }
    ctx.restore();
    if(aliveN){
      /* кольцо подпитки: пока оно горит, босс чинится — причина «почему HP не падает»
         должна быть видна, а не прятаться в описании механики */
      ctx.save(); ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=(0.16+0.10*Math.sin(window._gt*4))*al*(aliveN/Math.max(1,e.podsTotal||aliveN));
      ctx.strokeStyle='#57e08c'; ctx.lineWidth=3; ctx.setLineDash([10,9]);
      ctx.lineDashOffset=window._gt*22;
      ctx.beginPath(); ctx.arc(e.x,e.y,e.r*1.9,0,U.TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }
    if(e.healT>0){
      ctx.save(); ctx.globalAlpha=Math.min(0.7,e.healT*2)*al; ctx.fillStyle='#57e08c';
      ctx.font='700 12px Rubik,Arial'; ctx.textAlign='center';
      ctx.fillText('\u25b2',e.x,e.y-e.r-24); ctx.restore();
    }
  }
}
function _aimline(ctx,e,len){
  var a=e.aimAng||0;
  ctx.save(); ctx.globalAlpha=0.22+0.2*(1-e.cool/0.75);
  ctx.strokeStyle='#ff8fa3'; ctx.lineWidth=1.5; ctx.setLineDash([6,8]);
  ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(a)*len,e.y+Math.sin(a)*len); ctx.stroke();
  ctx.restore();
}
function _tele(ctx,e){
  var a=e.aimAng||0, len=e.def.range||480;
  ctx.save(); ctx.globalAlpha=0.35+0.25*Math.sin(window._gt*18);
  ctx.strokeStyle='#ffd166'; ctx.lineWidth=2; ctx.setLineDash([10,10]);
  ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(a)*len,e.y+Math.sin(a)*len); ctx.stroke();
  ctx.restore();
}
function _beam(ctx,e){
  var a=e.beamAng, len=1000;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  var g=ctx.createLinearGradient(e.x,e.y,e.x+Math.cos(a)*len,e.y+Math.sin(a)*len);
  g.addColorStop(0,'rgba(255,92,114,0.85)'); g.addColorStop(1,'rgba(255,92,114,0.05)');
  ctx.strokeStyle=g; ctx.lineWidth=16+Math.sin(window._gt*30)*4;
  ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(a)*len,e.y+Math.sin(a)*len); ctx.stroke();
  ctx.lineWidth=5; ctx.strokeStyle='rgba(255,240,240,0.9)';
  ctx.beginPath(); ctx.moveTo(e.x,e.y); ctx.lineTo(e.x+Math.cos(a)*len,e.y+Math.sin(a)*len); ctx.stroke();
  ctx.restore();
}
/* маркер автоприцела: автонаведение должно быть видно, иначе игрок думает,
   что стреляет сам, и не понимает, почему снаряды летят «не туда» */
function _lock(ctx,e){
  var r=e.r*1.5+6, a=window._gt*1.6;
  ctx.save(); ctx.globalAlpha=0.55; ctx.strokeStyle='#7fd0ff'; ctx.lineWidth=1.6;
  ctx.translate(e.x,e.y); ctx.rotate(a);
  for(var i=0;i<4;i++){
    ctx.rotate(Math.PI/2);
    ctx.beginPath(); ctx.moveTo(r,r*0.45); ctx.lineTo(r,r); ctx.lineTo(r*0.45,r); ctx.stroke();
  }
  ctx.restore();
}
/* «без мигания»: приглушает быстрые вспышки (попадания, строб фронта).
   Полностью убирать подсветку попаданий нельзя — игрок перестаёт понимать,
   что попал, поэтому оставляем след на 40% яркости. */
function _fl(v){ return (Game&&Game.save&&Game.save.noflash)?v*0.4:v; }
function _player(ctx,p,G){
  if(p.dead) return;
  /* маркер «это я»: на 1280x800 корабль — крошечная точка в огромном кадре,
     и игрок каждый раз ищет себя. Четыре короткие дуги дешевле стрелки
     и не спорят с кольцом щита и подсветкой усилений. */
  var _z=(G.cam&&G.cam.zoom)||1, _touch=(window.I&&window.I.usingTouch&&window.I.usingTouch());
  /* На маленьком экране при зуме 0.70 корпус игрока — 22 px: «где я» и
     «куда смотрю» читаются плохо. Рисуем игрока крупнее, пока зум меньше 0.85
     (максимум в 1.3 раза). Хитбокс остаётся прежним (p.r): игрок чаще
     «удивляется, что не получил», чем «получил невидимо». */
  var _ps=(_z<0.85)?Math.min(1.3,0.85/_z):1, pr=p.r*_ps;
  /* тумблер доступности «крупный корабль»: визуальный размер +30%, хитбокс
     не меняется — иначе «крупный» означал бы «чаще получаешь» */
  if(G.save&&G.save.bigship) _ps*=1.3, pr=p.r*_ps;
  /* маркер «это я»: радиус держим в ЭКРАННых пикселях (34 px), а не в мировых —
     на телефоне зум 0.82, и «мировой» маркер на 390x844 превращался в точку,
     корабль не находился глазами за 1-2 с (скрин lk55_m_L7_12s.png) */
  var mr=Math.max(pr+17, 34/_z);
  ctx.save();
  /* тёмный диск под кораблём: на пёстром фоне (астроиды, планета, шторм)
     корпус не отделялся от фона ни на 390x844, ни на 1280x800 */
  ctx.globalAlpha=0.45; ctx.fillStyle='#04080f';
  ctx.beginPath(); ctx.arc(p.x,p.y,mr*0.95,0,U.TAU); ctx.fill();
  ctx.globalAlpha=0.5; ctx.strokeStyle='rgba(232,238,252,0.55)'; ctx.lineWidth=1/_z;
  ctx.beginPath(); ctx.arc(p.x,p.y,mr*0.95,0,U.TAU); ctx.stroke();
  ctx.globalAlpha=_touch?0.78:0.42; ctx.strokeStyle='#e8eefc'; ctx.lineWidth=2.2/_z;
  for(var mi=0;mi<4;mi++){ var ma=window._gt*0.7+mi*Math.PI/2;
    ctx.beginPath(); ctx.arc(p.x,p.y,mr,ma-0.26,ma+0.26); ctx.stroke(); }
  ctx.restore();
  var sk=C.SKINS[G.save.skin]||C.SKINS.default;
  // след двигателя
  if(p.thrust>0.05){
    var a=p.angle+Math.PI;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    var fl=(18+p.thrust*22+Math.sin(window._gt*30)*4)*_ps;
    var g=ctx.createRadialGradient(p.x+Math.cos(a)*pr,p.y+Math.sin(a)*pr,2,p.x+Math.cos(a)*pr,p.y+Math.sin(a)*pr,fl);
    g.addColorStop(0,'rgba(234,247,255,0.9)'); g.addColorStop(0.4,'rgba(127,208,255,0.5)'); g.addColorStop(1,'rgba(127,208,255,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(p.x+Math.cos(a)*pr,p.y+Math.sin(a)*pr,fl,0,U.TAU); ctx.fill();
    ctx.restore();
  }
  // щит
  if(p.shield>0){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=0.16+0.10*(p.shield/p.shieldMax);
    ctx.strokeStyle='#4fd1ff'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.arc(p.x,p.y,pr+9,0,U.TAU); ctx.stroke();
    ctx.globalAlpha=0.07; ctx.fillStyle='#4fd1ff';
    ctx.beginPath(); ctx.arc(p.x,p.y,pr+9,0,U.TAU); ctx.fill();
    ctx.restore();
  }
  // активные усиления: подсветка корпуса, чтобы бафф не был «невидимкой»
  if(p.buff){
    var bs=[]; if(p.buff.over>0) bs.push(['#ffd166',p.buff.over]);
    if(p.buff.shield>0) bs.push(['#4fd1ff',p.buff.shield]);
    if(p.buff.magnet>0) bs.push(['#b388ff',p.buff.magnet]);
    for(var bi=0;bi<bs.length;bi++){
      var col=bs[bi][0];
      ctx.save(); ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=0.30+0.18*Math.sin(window._gt*7+bi);
      ctx.strokeStyle=col; ctx.lineWidth=2;
      ctx.beginPath(); ctx.arc(p.x,p.y,pr+13+bi*5,0,U.TAU); ctx.stroke(); ctx.restore();
    }
  }
  // дуги «откуда прилетел урон»
  if(p.dmgDirs&&p.dmgDirs.length){
    ctx.save(); ctx.lineWidth=4; ctx.lineCap='round';
    for(var q2=0;q2<p.dmgDirs.length;q2++){ var dd=p.dmgDirs[q2];
      var al=U.CLAMP(dd.t/1.8,0,1);
      ctx.globalAlpha=al*0.8; ctx.strokeStyle='#ff5c72';
      ctx.beginPath(); ctx.arc(p.x,p.y,pr+18,dd.a-0.42,dd.a+0.42); ctx.stroke(); }
    ctx.restore();
  }
  /* оружие заглушено ЭМ-импульсом: красная пунктирная обводка + крест у носа.
     Без этого выстрелы «не идут» и управление ощущается сломанным */
  if(p.lockT>0){
    ctx.save(); ctx.globalAlpha=0.55+0.25*Math.sin(window._gt*16);
    ctx.strokeStyle='#b388ff'; ctx.lineWidth=2; ctx.setLineDash([6,6]);
    ctx.beginPath(); ctx.arc(p.x,p.y,pr+13,0,U.TAU); ctx.stroke(); ctx.setLineDash([]);
    var lx=p.x+Math.cos(p.angle)*(pr+16), ly=p.y+Math.sin(p.angle)*(pr+16);
    ctx.strokeStyle='#ff5c72'; ctx.lineWidth=2.5;
    ctx.beginPath(); ctx.moveTo(lx-6,ly-6); ctx.lineTo(lx+6,ly+6);
    ctx.moveTo(lx+6,ly-6); ctx.lineTo(lx-6,ly+6); ctx.stroke();
    ctx.restore();
  }
  // tractor (рисуем только когда рядом есть лут — иначе это просто шум)
  var _nearLoot=false,_pl=G.pickups||[];
  for(var _li=0;_li<_pl.length;_li++){ var _k=_pl[_li];
    if(_k.dead)continue; var _dd=U.DIST2(p.x,p.y,_k.x,_k.y),_rr=p.tractor+_k.r;
    if(_dd<_rr*_rr*6.5){ _nearLoot=true; break; } }
  if(_nearLoot){ ctx.save(); ctx.globalAlpha=0.06; ctx.strokeStyle='#7fd0ff'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.tractor*((p.buff&&p.buff.magnet>0)?2:1),0,U.TAU); ctx.stroke(); ctx.restore(); }
  var blink=p.inv>0 && (Math.floor(window._gt*14)%2===0);
  ctx.save(); if(blink) ctx.globalAlpha=0.45;
  if(!A.dir(ctx,sk.spr,p.x,p.y,p.r*2.7*_ps,p.angle,1)){
    ctx.fillStyle=sk.color; ctx.beginPath();
    ctx.moveTo(p.x+Math.cos(p.angle)*p.r*1.4,p.y+Math.sin(p.angle)*p.r*1.4);
    ctx.lineTo(p.x+Math.cos(p.angle+2.4)*p.r,p.y+Math.sin(p.angle+2.4)*p.r);
    ctx.lineTo(p.x+Math.cos(p.angle-2.4)*p.r,p.y+Math.sin(p.angle-2.4)*p.r);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if(p.hitT>0){ ctx.save(); ctx.globalAlpha=Math.min(0.7,p.hitT*2.4); ctx.fillStyle='#ff5c72';
    ctx.beginPath(); ctx.arc(p.x,p.y,pr*1.2,0,U.TAU); ctx.fill(); ctx.restore(); }
  // дрон
  if(p.drone>0){
    var dx=p.x+Math.cos(p.droneA)*28, dy=p.y+Math.sin(p.droneA)*28;
    ctx.save(); ctx.globalAlpha=0.9;
    if(!A.dir(ctx,'ship.green',dx,dy,18,p.droneA,0.95)){
      ctx.fillStyle='#57e08c'; ctx.beginPath(); ctx.arc(dx,dy,7,0,U.TAU); ctx.fill();
    }
    ctx.restore();
  }
}
})();
