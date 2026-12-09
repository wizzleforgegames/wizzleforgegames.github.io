/* play.js — игрок, оружие, пули, подбор, коллизии, цели уровня */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, I=window.I, Game=window.G.Game;
var Tr=window.Tr;

Game.step=function(dt){
  if(this.state==='playing'){
    if(window.I.consumePause()){ this.togglePause(); return; }
    if(!this.paused) this.update(dt);
  }
  else if(this.state==='menu'){ this._idle(dt); }
};
/* Живой фон меню. Раньше меню висело на абсолютно чёрном поле: за первые 60
   секунд игрок видел панель кнопок, а не игру. Меню показывает настоящий сектор:
   планету, астероиды, аванпост и корабль, идущий по дуге. */
Game._demo=function(){
  var L=U.CLAMP(1+5*((Math.random()*10)|0)-((Math.random()*5)|0),1,C.LEVELS);
  this.level=L;
  this.world=WORLD.build(L,(Math.random()*1e9)|0,null);
  this.enemies=[]; this.bullets=[]; this.ebullets=[]; this.pickups=[]; this.parts=[]; this.texts=[];
  this.gate=null; this.boss=null; this.combo=0; this.bannerT=0; this.hintT=0;
  this._demoA=Math.random()*6.28;
  this._demoR=Math.min(this.world.w,this.world.h)*0.16;
  var op=this.world.outposts[0];
  this.cam.x=op.x; this.cam.y=op.y; this.cam.shake=0;
  for(var i=0;i<10;i++){
    var a=Math.random()*U.TAU, d=120+Math.random()*260;
    this.pickups.push({x:op.x+Math.cos(a)*d,y:op.y+Math.sin(a)*d,vx:(Math.random()-0.5)*18,
      vy:(Math.random()-0.5)*18,type:'scrap',val:4,r:9,t:1e9,spr:U.PICK(C.RES.scrap.spr),
      a:Math.random()*6.28,sp:(Math.random()-0.5)*2,ph:Math.random()*6.28});
  }
};
Game._idle=function(dt){
  var w=this.world;
  if(!w){ this._parts(dt); return; }
  this._demoA=(this._demoA||0)+dt*0.2;
  var op=w.outposts[0];
  var x=op.x+Math.cos(this._demoA)*this._demoR, y=op.y+Math.sin(this._demoA)*this._demoR*0.75;
  var a=this._demoA+Math.PI/2;
  this.player={x:x,y:y,vx:Math.cos(a)*130,vy:Math.sin(a)*130,angle:a,r:16,thrust:0.75,
    hull:1,hullMax:1,shield:1,shieldMax:1,energy:1,energyMax:1,cargo:0,cargoMax:1,
    sellVal:0,inv:9,dead:false,drone:1,droneA:(this.player&&this.player.droneA||0)+dt*1.6,
    hitT:0,tractor:0,aiming:false,dashT:0};
  this._pickups(dt); this._parts(dt);
  var vw=this.viewW(), vh=this.viewH();
  /* корабль уводим в левый нижний третий кадра: иначе он стоит ровно под
     панелью меню и «живой фон» не виден */
  this.cam.x=x+vw*0.16; this.cam.y=y-vh*0.14;
  if(w.w>vw) this.cam.x=U.CLAMP(this.cam.x,vw/2,w.w-vw/2); else this.cam.x=w.w/2;
  if(w.h>vh) this.cam.y=U.CLAMP(this.cam.y,vh/2,w.h-vh/2); else this.cam.y=w.h/2;
};

Game.update=function(dt){
  this.time+=dt;
  var d=dt;
  if(this.hitstop>0){
    /* «мягкие эффекты» (доступность): hit-stop короче и мягче — при чувствительности
       к рывкам кадрирования «остановка кадра» ощущается как толчок */
    if(this._soft()){ this.hitstop-=dt*2.4; d=dt*0.75; }
    else { this.hitstop-=dt; d=dt*0.4; }
  }
  this._player(d); this._weapons(d); this._bullets(d); this._mods(d); this._fx(d);
  window.AI.update(this,d);
  this._nests(d); this._convoy(d); this._front(d); this._checks(d);
  this._pickups(d); this._parts(d); this._collide(d); this._objective(d); this._events(d);
  this._tut(d); this._bonus(d); this._alarm(d); this._camera(dt);
  /* time-to-first-reward: сколько прошло от загрузки игры до первой ◈ в забеге.
     По бенчмаркам это надо мерить так же обязательно, как FPS. */
  if(!this._frDone && this.runCredits>0){
    this._frDone=true;
    var ms=Date.now()-(window._loadT||Date.now());
    if(ms>0 && ms<600000 && (!this.save.tfr||ms<this.save.tfr)) this.save.tfr=ms;
  }
  this.bannerT=Math.max(0,this.bannerT-dt); this.hintT=Math.max(0,this.hintT-dt);
  this._nextHint();
  this.save.stats.time=(this.save.stats.time||0)+dt;
  this._as=(this._as||0)+dt; if(this._as>12){ this._as=0; window.S.save(this.save); }
};

/* ---------------- игрок ---------------- */
Game._player=function(dt){
  var p=this.player; if(!p) return;
  I.sample();
  if(p.dead){
    if(window.A.engine) window.A.engine(0);
    p.respawnT-=dt;
    if(p.respawnT<=0) this._respawn();
    return;
  }
  p.inv=Math.max(0,(p.inv||0)-dt); p.hitT=Math.max(0,p.hitT-dt); p.dashT=Math.max(0,p.dashT-dt);
  p.bodyInv=Math.max(0,(p.bodyInv||0)-dt);
  /* ЭМ-глушение: оружие не стреляет, пока не пройдёт заряд. Игрок должен видеть
     причину (чип в HUD + красная обводка корпуса), иначе это читается как баг */
  p.lockT=Math.max(0,(p.lockT||0)-dt);
  /* активные усиления и стрелки «откуда бьют» живут по таймеру */
  if(p.buff){ for(var bk in p.buff) if(p.buff[bk]>0) p.buff[bk]=Math.max(0,p.buff[bk]-dt); }
  if(p.dmgDirs&&p.dmgDirs.length){ for(var di=p.dmgDirs.length-1;di>=0;di--){
    p.dmgDirs[di].t-=dt; if(p.dmgDirs[di].t<=0) p.dmgDirs.splice(di,1); } }
  // движение
  var ax=I.mv.dx, ay=I.mv.dy, m=I.mv.mag;
  if(m>0){ p.vx+=ax*p.accel*m*dt; p.vy+=ay*p.accel*m*dt; p.thrust=m; } else p.thrust=0;
  if(window.A.engine) window.A.engine(p.thrust*0.85);
  // торможение
  var dr=Math.exp(-C.SHIP.drag*dt*0.9);
  p.vx*=dr; p.vy*=dr;
  if(p.ringBoost>0) p.ringBoost-=dt;
  var sp=U.VLENGTH(p.vx,p.vy), mx=p.maxSpeed*(p.dashT>0?2.1:1)*(1+this._mv('swift'))*(p.ringBoost>0?C.RING_BOOST.k:1);
  if(sp>mx){ var k=Math.max(0,1-(sp-mx)*dt*3.2/sp); p.vx*=k; p.vy*=k; }
  p.x+=p.vx*dt; p.y+=p.vy*dt;
  // рывок
  if(I.consumeDash() && p.dashT<=0 && p.energy>=C.SHIP.dashCost){
    var dx=0,dy=0;
    if(m>0){ dx=ax; dy=ay; } else { dx=Math.cos(p.angle); dy=Math.sin(p.angle); }
    p.vx+=dx*C.SHIP.dashPow; p.vy+=dy*C.SHIP.dashPow;
    p.energy-=C.SHIP.dashCost; p.dashT=p.dashCd*(this._hasMod('swift')?0.75:1); p.inv=Math.max(p.inv,C.SHIP.dashInv);
    A.play('boost'); this._burst(p.x-dx*14,p.y-dy*14,10,'#7fd0ff',180,0.4);
  }
  // прицел
  var aim=this._aimVec(p);
  if(aim){ p.angle=U.ANGerp(p.angle,Math.atan2(aim.y,aim.x),Math.min(1,dt*14)); p.aiming=true; }
  else {
    p.aiming=false;
    // автоприцел: если игрок не целился, нос сам доворачивается к ближайшей цели
    var tg=(I.autoFire)?this._nearestEnemy(p.x,p.y,620):null;
    this._autoTg=tg||null;
    if(tg){ p.angle=U.ANGerp(p.angle,Math.atan2(tg.y-p.y,tg.x-p.x),Math.min(1,dt*5.5)); }
    else if(sp>20) p.angle=U.ANGerp(p.angle,Math.atan2(p.vy,p.vx),Math.min(1,dt*6));
  }
  if(p.aiming) this._autoTg=null;
  // щит / энергия
  p.shieldT+=dt;
  var aeg=this._mv('aegis');
  if(p.shieldT>C.SHIP.shieldDelay*(aeg>0?0.6:1) && p.shield<p.shieldMax){
    var rg=p.sregen*((p.buff&&p.buff.shield>0)?2.2:1)*(1+aeg);
    p.shield=Math.min(p.shieldMax,p.shield+rg*dt);
  }
  p.energy=Math.min(p.energyMax,p.energy+C.SHIP.energyRegen*dt);
  // границы мира
  var w=this.world;
  if(p.x<p.r){ p.x=p.r; p.vx=Math.abs(p.vx)*0.3; } if(p.x>w.w-p.r){ p.x=w.w-p.r; p.vx=-Math.abs(p.vx)*0.3; }
  if(p.y<p.r){ p.y=p.r; p.vy=Math.abs(p.vy)*0.3; } if(p.y>w.h-p.r){ p.y=w.h-p.r; p.vy=-Math.abs(p.vy)*0.3; }
  // спутник-дрон
  if(p.drone>0){ p.droneA+=dt*1.6; }
};

Game._aimVec=function(p){
  // тач-стик справа
  if(I.aim.active && I.aim.mag>0.12){
    var ax=I.aim.dx, ay=I.aim.dy;
    /* подтяжка прицела под большой палец: у сенсорного стика всего ~60 px хода,
       попасть им в конкретного врага нельзя. Если цель почти в направлении стика
       (<22°), доводим прицел к ней на 15-45%: направление задаёт игрок, но
       «промах мимо врага» перестаёт быть наказанием за сенсорный экран. */
    if(I.usingTouch() && this.save.aimassist!==false){
      var sn=this._aimSnap(p,ax,ay);
      if(sn){ ax=ax*(1-sn.w)+sn.x*sn.w; ay=ay*(1-sn.w)+sn.y*sn.w;
        var n=U.VLENGTH(ax,ay)||1; return {x:ax/n,y:ay/n}; }
    }
    return {x:ax,y:ay};
  }
  // мышь
  if(I.aim.mouse){ var m=this.toWorld(I.mouse.x,I.mouse.y); var dx=m.x-p.x, dy=m.y-p.y, d=U.VLENGTH(dx,dy);
    if(d>4) return {x:dx/d,y:dy/d}; }
  return null;
};
Game._aimSnap=function(p,dx,dy){
  var base=Math.atan2(dy,dx), best=null, bs=0;
  for(var i=0;i<this.enemies.length;i++){ var e=this.enemies[i];
    if(!e.alive||e.static) continue;
    var d=U.DIST(p.x,p.y,e.x,e.y); if(d>760||d<40) continue;
    var a=Math.atan2(e.y-p.y,e.x-p.x), off=Math.abs(U.ANGDIST(a,base));
    if(off>0.40) continue;                      // окно 23 градуса
    /* форма кривой: почти полное исправление ошибки вблизи направления стика
       и плавный сход на нет у края окна. 0.7 на малом угле = «прицел липнет
       к цели», но рука всё ещё выбирает, кого бить. */
    var w=0.70*Math.pow(1-Math.pow(off/0.40,1.5),1)*(1-d/1600);
    if(w>bs){ bs=w; best={x:(e.x-p.x)/d,y:(e.y-p.y)/d,w:w}; } }
  return bs>0.05?best:null;
};
Game._nearestEnemy=function(x,y,maxD,ignore){
  var best=null,bd=maxD*maxD;
  for(var i=0;i<this.enemies.length;i++){
    var e=this.enemies[i]; if(!e.alive||e===ignore) continue;
    var d=U.DIST2(x,y,e.x,e.y); if(d<bd){ bd=d; best=e; }
  }
  return best;
};

/* ---------------- оружие ---------------- */
Game._weapons=function(dt){
  var p=this.player; if(!p||p.dead) return;
  p.fireT-=dt;
  var wd=C.WEAPONS[p.wpn]||C.WEAPONS.blaster;
  var want=I.fire.hold;
  if(p.lockT>0){
    want=false;
    p.jamT=(p.jamT||0)-dt;
    if(p.jamT<=0){ p.jamT=0.35; this._burst(p.x+Math.cos(p.angle)*p.r,p.y+Math.sin(p.angle)*p.r,1,'#b388ff',40,0.3); }
  }
  if(!want && I.autoFire){
    var t=this._nearestEnemy(p.x,p.y,wd===C.WEAPONS.laser?760:620);
    if(t){ var a=Math.atan2(t.y-p.y,t.x-p.x); if(Math.abs(U.ANGDIST(a,p.angle))<0.6) want=true; }
  }
  var ov=(p.buff&&p.buff.over>0);
  if(want && p.fireT<=0){
    p.fireT=wd.cd*(p.fireCd/C.SHIP.fireCd)*(ov?0.62:1)*Math.max(0.5,1-this._mv('rate'));
    this._shoot(p,wd,ov?1.35:1);
  }
  // выбор оружия: кнопка на телефоне / цифры 1-4 на ПК
  var wp=I.consumeWpn();
  if(wp===1) this._cycleWpn();
  else if(wp>=0) this._setWpn(wp);
  // дрон: автосожжение ближайшего
  if(p.drone>0){
    p.droneCd=(p.droneCd||0)-dt;
    if(p.droneCd<=0){
      var t2=this._nearestEnemy(p.x,p.y,420);
      if(t2){ p.droneCd=Math.max(0.35,0.9-p.drone*0.12); this._spawnBullet(p.x+Math.cos(p.droneA)*26,p.y+Math.sin(p.droneA)*26,
        Math.atan2(t2.y-p.y,t2.x-p.x),{dmg:p.dmg*0.45*(0.7+p.drone*0.35),speed:520,life:1.1,color:'#9ff0ff',spr:'laser.blue2',pierce:0}); }
      else p.droneCd=0.4;
    }
  }
};
Game._cycleWpn=function(){
  var p=this.player; if(!p) return;
  var own=this.save.weapons||['blaster'];
  var i=own.indexOf(p.wpn); p.wpn=own[(i+1)%own.length];
  this._text(p.x,p.y-26,(C.WEAPONS[p.wpn]?Tr(C.WEAPONS[p.wpn].name):''),'#7fd0ff');
  A.play('select');
};
Game._setWpn=function(i){
  var p=this.player, own=this.save.weapons||['blaster'];
  var k=own[Math.min(i,own.length-1)];
  if(!k||p.wpn===k) return;
  p.wpn=k; this._text(p.x,p.y-26,Tr(C.WEAPONS[k].name),'#7fd0ff'); A.play('select');
};
Game._shoot=function(p,wd,mul){
  var n=wd.n, base=p.angle; mul=mul||1;
  var mD=1+this._mv('dmg'), mP=this._mv('pierce'), mc=this._mv('crit');
  for(var i=0;i<n;i++){
    var off=(n>1)?(i-(n-1)/2)*wd.spread:0;
    var a=base+off+(Math.random()-0.5)*wd.spread*0.5;
    var crit=(mc>0 && Math.random()<mc);
    this._spawnBullet(p.x+Math.cos(base)*p.r,p.y+Math.sin(base)*p.r,a,
      {dmg:p.dmg*(wd.dmg/C.SHIP.dmg)*mul*mD*(crit?2:1),speed:wd.speed,life:1.4,
       color:crit?'#ffffff':wd.color,spr:wd.spr,pierce:(wd.pierce||0)+mP,
       homing:wd.homing||0,crit:crit});
  }
  A.play(n>2?'shoot_heavy':'shoot');
  this._burst(p.x+Math.cos(base)*p.r*1.2,p.y+Math.sin(base)*p.r*1.2,2,wd.color,90,0.18);
};
Game._spawnBullet=function(x,y,a,o){
  if(this.bullets.length>140) this.bullets.shift();
  this.bullets.push({x:x,y:y,px:x,py:y,vx:Math.cos(a)*o.speed,vy:Math.sin(a)*o.speed,a:a,
    dmg:o.dmg,life:o.life,color:o.color,spr:o.spr,pierce:o.pierce||0,homing:o.homing||0,
    crit:!!o.crit,hit:[]});
};

/* ---------------- пули игрока ---------------- */
Game._bullets=function(dt){
  var w=this.world;
  this.bullets=this.bullets.filter(function(b){
    b.life-=dt;
    if(b.homing){
      var t=Game._nearestEnemy(b.x,b.y,420);
      if(t){ var ta=Math.atan2(t.y-b.y,t.x-b.x); b.a=U.ANGerp(b.a,ta,Math.min(1,dt*b.homing));
        var sp=U.VLENGTH(b.vx,b.vy); b.vx=Math.cos(b.a)*sp; b.vy=Math.sin(b.a)*sp; }
    }
    b.px=b.x; b.py=b.y; b.x+=b.vx*dt; b.y+=b.vy*dt;
    if(b.life<=0) return false;
    if(b.x<-40||b.y<-40||b.x>w.w+40||b.y>w.h+40) return false;
    return true;
  });
};

/* ---------------- подбор ресурсов ---------------- */
Game._drop=function(x,y,type,val){
  if(this.pickups.length>220) this.pickups.shift();
  var a=Math.random()*U.TAU, s=40+Math.random()*90;
  var def=C.RES[type]||C.RES.scrap;
  this.pickups.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,type:type,val:val||def.value,
    r:def.r*0.75,t:42,spr:U.PICK(def.spr),a:Math.random()*6.28,sp:(Math.random()-0.5)*3,ph:Math.random()*6.28});
};
Game._pickups=function(dt){
  var p=this.player, w=this.world, tr=p?(p.tractor*((p.buff&&p.buff.magnet>0)?2:1)*(1+this._mv('magnet'))):0;
  this.pickups=this.pickups.filter(function(k){
    k.t-=dt; k.a+=k.sp*dt;
    if(p && !p.dead){
      var d=U.DIST(k.x,k.y,p.x,p.y);
      if(d<tr*2.2){
        var pull=(1-d/(tr*2.2));
        var a=Math.atan2(p.y-k.y,p.x-k.x);
        k.vx+=Math.cos(a)*C.SHIP.pickupSpeed*pull*dt*3;
        k.vy+=Math.sin(a)*C.SHIP.pickupSpeed*pull*dt*3;
      }
    }
    var dr=Math.exp(-1.6*dt); k.vx*=dr; k.vy*=dr;
    k.x+=k.vx*dt; k.y+=k.vy*dt;
    if(k.x<6||k.y<6||k.x>w.w-6||k.y>w.h-6){ k.vx*=-0.5; k.vy*=-0.5; k.x=U.CLAMP(k.x,6,w.w-6); k.y=U.CLAMP(k.y,6,w.h-6); }
    return k.t>0;
  });
};

/* ---------------- частицы и тексты ---------------- */
Game._parts=function(dt){
  this.parts=this.parts.filter(function(q){
    q.t-=dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.rot+=dt*3;
    var dr=Math.exp(-1.4*dt); q.vx*=dr; q.vy*=dr;
    return q.t>0;
  });
  this.texts=this.texts.filter(function(q){ q.t-=dt*0.9; q.y-=26*dt; return q.t>0; });
};

/* ---------------- модификаторы региона ---------------- */
Game._mods=function(dt){
  var w=this.world, p=this.player; if(!w||!p) return;
  var md=w.region.mod||{};
  p.sregen=p.sregenBase*(md.heat?0.68:1);
  // гравитационные воронки: тянут корабль и груз, урон в ядре
  for(var i=0;i<w.vortices.length;i++){
    var v=w.vortices[i]; v.ph+=dt*v.spin;
    var d=U.DIST(p.x,p.y,v.x,v.y);
    if(!p.dead && d<v.r*2.4){
      var f=(1-d/(v.r*2.4))*300, a=Math.atan2(v.y-p.y,v.x-p.x);
      p.vx+=Math.cos(a)*f*dt; p.vy+=Math.sin(a)*f*dt;
      p.vx+=Math.cos(a+1.57)*f*0.55*dt; p.vy+=Math.sin(a+1.57)*f*0.55*dt;
      if(d<v.r*0.4){ v.tick=(v.tick||0)-dt;
        if(v.tick<=0){ v.tick=0.6; this._hurtPlayer(v.dmg,p.x,p.y,'src_vortex'); } }
    }
    for(var k=0;k<this.pickups.length;k++){ var pk=this.pickups[k];
      var dd=U.DIST(pk.x,pk.y,v.x,v.y);
      if(dd<v.r*1.7){ var aa=Math.atan2(v.y-pk.y,v.x-pk.x); pk.vx+=Math.cos(aa)*140*dt; pk.vy+=Math.sin(aa)*140*dt; }
    }
  }
  // штормовые разряды: предупреждение -> удар по площади
  if(md.storm){
    w.stormT-=dt;
    if(w.stormT<=0){
      w.stormT=11/md.storm+Math.random()*5;
      var a2=Math.random()*U.TAU, rr=140+Math.random()*300;
      w.storm.push({x:U.CLAMP(p.x+Math.cos(a2)*rr,40,w.w-40),y:U.CLAMP(p.y+Math.sin(a2)*rr,40,w.h-40),
        r:120+Math.random()*80,warn:1.35,t:0.6,hit:false,seed:Math.random()*9});
    }
    for(var j=w.storm.length-1;j>=0;j--){ var st=w.storm[j];
      if(st.warn>0){ st.warn-=dt;
        if(st.warn<=0){ this._boom(st.x,st.y,2.4); this._shake(6); A.play('explode');
          if(!p.dead && U.DIST2(p.x,p.y,st.x,st.y)<st.r*st.r) this._hurtPlayer(16+this.level*0.7,p.x,p.y,'src_storm'); } }
      else { st.t-=dt; if(st.t<=0) w.storm.splice(j,1); }
    }
  } else if(w.storm.length) w.storm.length=0;
};

/* ---------------- гнёзда (миссия «зачистка гнёзд») ----------------
   Гнездо само производит врагов, пока живо: сектор перестаёт быть «ареной,
   куда приносят врагов» и становится ульем, который надо выжигать. Игрок
   охотится по всему сектору, а не ждёт спавн у порога. */
Game._nests=function(dt){
  var w=this.world; if(!w||!w.nests||!w.nests.length) return;
  var d=C.level(this.level), live=0,i;
  for(i=0;i<this.enemies.length;i++) if(this.enemies[i].alive) live++;
  var cap=d.live+C.NEST.cap*w.nests.length;
  for(i=0;i<w.nests.length;i++){ var n=w.nests[i]; if(!n.alive) continue;
    n.ph+=dt*(n.rage>0?3.1:1.7); n.hitT=Math.max(0,n.hitT-dt);
    if(n.pop>0) n.pop-=dt*1.6;
    /* игрок прошёл мимо и не бьёт по гнезду — гнездо «взрывается» выводком:
       прятать сектор «в стороне от гнёзд» больше нельзя */
    /* «игнорирует гнездо» = игрок далеко и не бьёт. Подход к гнезду не должен
       злить его: иначе гонка «долететь до первого гнезда» уже рожает выводок
       (замер L4: 98 с при норме 42 с) */
    var _pp=this.player;
    if(_pp&&!_pp.dead&&U.DIST2(_pp.x,_pp.y,n.x,n.y)<620*620) n.calm=0; else n.calm+=dt;
    if(n.rage>0) n.rage-=dt;
    else if(n.calm>C.NEST.rage){
      n.rage=C.NEST.rage*1.6; n.spawnT=Math.min(n.spawnT,0.6);
      this._banner(Tr('nest_rage'),2.0); this._hint(Tr('nest_rage_d'),3.6);
      this._burst(n.x,n.y,16,C.NEST.rageColor,190,0.7); A.play('nest_rage');
      for(var wi=0;wi<C.NEST.wave&&live<cap;wi++){
        var sw=window.AI.spawn(this,U.PICK(window.AI.pool(this.level,this)),
          n.x+(Math.random()-0.5)*150,n.y+(Math.random()-0.5)*150);
        if(sw){ sw.spawnT=0.35; live++; }
      }
      n.pop=1;
    }
    if(n.suppress>0){ n.suppress-=dt; continue; }
    n.spawnT-=dt;
    if(n.spawnT<=0 && live<cap){
      n.spawnT=(n.rage>0?C.NEST.rageInt:C.NEST.int)*(this.level<10?1.3:1);
      var s=window.AI.spawn(this,U.PICK(window.AI.pool(this.level,this)),
        n.x+(Math.random()-0.5)*110,n.y+(Math.random()-0.5)*110);
      if(s){ s.spawnT=0.4; live++; n.pop=1; this._burst(n.x,n.y,4,
        n.rage>0?C.NEST.rageColor:'#ffd166',110,0.45); }
    }
  }
};
Game._hurtNest=function(n,dmg,x,y){
  if(!n.alive) return;
  n.hp-=dmg; n.hitT=0.2; n.calm=0;
  /* бьёшь по гнезду — оно не рожает: выводок прерван ударом. Без этого бой
     с гнездом бесконечен (замер L4: 84 с при норме 42 с, 16 убийств) */
  n.suppress=C.NEST.suppress;
  this._text(x,y-8,String(Math.round(dmg)),'#ffd166');
  this._burst(x,y,2,'#ffd166',90,0.22);
  if(n.hp<=0) this._killNest(n);
};
Game._killNest=function(n){
  n.alive=false;
  var o=this.objective; o.nests++;
  this.save.stats.nests=(this.save.stats.nests||0)+1;
  this._boom(n.x,n.y,2.2); this._shake(7); A.play('explode_big');
  this._burst(n.x,n.y,26,'#ffd166',230,0.8);
  for(var i=0;i<9;i++) this._drop(n.x,n.y,U.PICK(['crystal','alloy','fuel','scrap']),
    Math.round(C.RES.crystal.value*1.3));
  /* гнёзда v2: выводок наружу. Мелкие разлетаются от гнезда и живут
     C.NEST.burstLife секунд — окно награды, а не новая волна. */
  var nb=C.NEST.burst+(this.level>=26?2:0);
  for(var bi=0;bi<nb;bi++){
    var ba=(bi/nb)*U.TAU+Math.random()*0.7;
    var bs=window.AI.spawn(this,C.NEST.burstType,n.x+Math.cos(ba)*46,n.y+Math.sin(ba)*46,{quiet:true,hpMul:C.NEST.burstHp});
    if(bs){ bs.burst=C.NEST.burstLife; bs.hx=n.x; bs.hy=n.y; bs.spawnT=0.12; bs.valMul=(bs.valMul||1)*C.NEST.burstVal;
      bs.vx=Math.cos(ba)*210; bs.vy=Math.sin(ba)*210; bs.spin=(Math.random()-0.5)*6; }
  }
  if(nb) this._hint(Tr('nest_burst'),2.8);
  this._text(n.x,n.y-42,Tr('nest_down'),'#ffd166',true);
  this._banner(Tr('nest_down')+'  '+o.nests+'/'+o.nestsNeed,2.0);
  this._checkAch();
};

/* ---------------- конвой (миссия «эскорт») ----------------
   Тихоходный грузовик идёт через весь сектор сам. Игрок не может пройти
   миссию, просто убивая врагов: часть угроз приходит за конвоем, и платить
   приходится вниманием, а не только прицелом. Конвой не «проигрывает» сектор:
   подбитый — чинится, но теряет время (а длинный сектор включает тревогу). */
Game._convoy=function(dt){
  var w=this.world, cv=w.convoy; if(!cv||cv.arrived) return;
  cv.ph+=dt*2; cv.hitT=Math.max(0,cv.hitT-dt); cv.atkT=Math.max(0,(cv.atkT||0)-dt);
  if(cv.down>0){
    cv.down-=dt; cv.vx*=0.86; cv.vy*=0.86;
    cv.x+=cv.vx*dt; cv.y+=cv.vy*dt;
    if(Math.random()<dt*7) this._burst(cv.x,cv.y,1,'#8fe8ff',40,0.5);
    if(cv.down<=0){ cv.hp=Math.round(cv.hpMax*0.45); this._hint(Tr('convoy_back'),2.6); A.play('dock'); }
    return;
  }
  var tg=cv.wp[cv.wi];
  if(U.DIST2(cv.x,cv.y,tg.x,tg.y)<30*30){
    cv.wi++;
    if(cv.wi>=cv.wp.length){ this._convoyArrive(cv); return; }
    tg=cv.wp[cv.wi];
  }
  var a=Math.atan2(tg.y-cv.y,tg.x-cv.x);
  cv.ang=U.ANGerp(cv.ang,a,Math.min(1,dt*2.2));
  cv.vx=Math.cos(a)*cv.spd; cv.vy=Math.sin(a)*cv.spd;
  cv.x=U.CLAMP(cv.x+cv.vx*dt,30,w.w-30); cv.y=U.CLAMP(cv.y+cv.vy*dt,30,w.h-30);
  if(Math.random()<dt*9) this._burst(cv.x-Math.cos(cv.ang)*cv.r,cv.y-Math.sin(cv.ang)*cv.r,
    1,'#8fb0ff',40,0.5);
  /* конвой отстреливается: иначе он выглядит мешком с HP, а не юнитом */
  cv.cool-=dt;
  if(cv.cool<=0){
    var e=this._nearestEnemy(cv.x,cv.y,C.CONVOY.range);
    if(e){ cv.cool=C.CONVOY.cool;
      this._spawnBullet(cv.x,cv.y,Math.atan2(e.y-cv.y,e.x-cv.x),
        {dmg:C.CONVOY.dmg*(1+this.level*0.06),speed:430,life:1.1,
         color:C.CONVOY.color,spr:'laser.blue',pierce:0});
      A.play('shoot'); }
  }
};
Game._inView=function(o,pad){
  var hw=this.viewW()/2+(pad||60), hh=this.viewH()/2+(pad||60);
  return Math.abs(o.x-this.cam.x)<=hw&&Math.abs(o.y-this.cam.y)<=hh;
};
Game._hurtConvoy=function(dmg,x,y,src){
  var cv=this.world&&this.world.convoy;
  if(!cv||cv.arrived||cv.down>0) return;
  cv.hp-=dmg; cv.hitT=0.25; cv.atkT=3.2;
  this._burst(x,y,3,C.CONVOY.color,110,0.3);
  /* DS-075: грузовик обычно за краем кадра, и удары по нему игрок не видит:
     полоса HP в панели целей падает на 3 px, а «урон по конвою не проходит»
     читается как баг. Поэтому — маркер атаки на миникарте + одна строка. */
  if(!this._inView(cv)&&(this.time-(this._cvAtkHint||-99))>14){
    this._cvAtkHint=this.time; this._hint(Tr('convoy_hit'),3.4); A.play('hurt');
  }
  if(cv.hp<=0){
    cv.hp=0; cv.down=C.CONVOY.repair; cv.repairs++;
    this._boom(cv.x,cv.y,1.8); this._shake(6); A.play('hurt');
    this._banner(Tr('convoy_down'),2.4); this._hint(Tr('convoy_down_d'),4.2);
  }
};
Game._convoyArrive=function(cv){
  cv.arrived=true;
  this.objective.done=true;
  this._banner(Tr('convoy_arrived'),2.6); A.play('jingle_contract');
  this._burst(cv.x,cv.y,18,C.CONVOY.color,180,0.7);
  this._openGateAt(cv.x,cv.y+80);
};

/* ---------------- штормовой фронт (миссия «гонка») ----------------
   Фронт идёт от точки появления к дальнему краю: за ним — шторм, который
   жрёт корпус. Смысл не в таймере в HUD, а в том, что «постоять и побить
   камни» стоит дороже, чем бег вперёд. */
Game._front=function(dt){
  var w=this.world, f=w.front; if(!f) return;
  var p=this.player;
  /* скорость фронта = доля хода игрока, растущая к концу трассы: 0.52 -> 0.78.
     Привязка к ходу корабля (а не к константе) делает давление одинаковым и на
     телефоне, и на мониторе, и после прокачки скорости */
  var ms=(p&&p.maxSpeed)||C.SHIP.maxSpeed;
  var prog=U.CLAMP((f.pos-f.pos0)/Math.max(1,Math.abs(f.end-f.pos0)),0,1);
  var k=C.FRONT.spd0+(C.FRONT.spd1-C.FRONT.spd0)*prog;
  f.spd=ms*k;
  f.pos+=f.spd*dt*(f.dir>0?1:-1);
  if(p&&!p.dead){
    var pp=f.ax?p.x:p.y;
    var behind=(f.dir>0)?(pp<f.pos):(pp>f.pos);
    if(behind){
      /* первое касание шторма — предупреждение и половина урона: иначе «почему я
         умираю, не понимая откуда» (смерть от фронта была главной причиной смертей
         в гонке по замерам sweep) */
      if(!f.warn){ f.warn=true; f.grace=2; this._banner(Tr('front_on'),2.2);
        this._hint(Tr('front_on_d'),3.4); A.haptic(35); A.play('storm'); }
      f.tick-=dt;
      if(f.tick<=0){ f.tick=C.FRONT.tick;
        var dm=Math.round(C.FRONT.dmg0+C.FRONT.dmg1*this.level);
        if(f.grace>0){ f.grace--; dm=Math.round(dm*0.5); }
        this._hurtPlayer(dm,p.x,p.y,'src_front'); this._shake(3); A.play('storm'); } }
    else { f.tick=0; if(f.warn){ f.warn=false; this._hint(Tr('front_ahead'),2.6); } }
  }
  /* фронт сносит мелких врагов на пути: прятаться за астероидом бессмысленно */
  for(var i=0;i<this.enemies.length;i++){ var e=this.enemies[i];
    if(!e.alive||e.boss) continue;
    var ep=f.ax?e.x:e.y;
    if((f.dir>0)?(ep<f.pos-30):(ep>f.pos+30)) this._hurtEnemy(e,e.hpMax*3,e.x,e.y);
  }
  if((f.dir>0&&f.pos>f.end)||(f.dir<0&&f.pos<f.end)){
    w.front=null; this._hint(Tr('front_gone'),2.4);
  }
};

/* ---------------- кольца-чекпоинты (миссия «гонка») ----------------
   Три отрезка вместо одного длинного: кольцо даёт кредиты, задаёт маршрут и
   не даёт свернуть за астероидом. Портал открывается последним кольцом. */
Game._checks=function(dt){
  var w=this.world; if(!w.checks||!w.checks.length) return;
  var p=this.player; if(!p||p.dead) return;
  for(var i=0;i<w.checks.length;i++){ var c=w.checks[i]; if(c.taken) continue;
    c.ph+=dt*2;
    /* гонка v2: кольцо едет поперёк трассы — игрок берёт его с упреждением */
    if(c.damp){ c.dph+=dt*(U.TAU/c.dper); var off=Math.sin(c.dph)*c.damp;
      if(c.rax){ c.y=c.by+off; } else { c.x=c.bx+off; } }
    if(U.DIST2(p.x,p.y,c.x,c.y)<(c.r+20)*(c.r+20)){
      c.taken=true; this.objective.checks++;
      /* кольцо даёт короткий разгон: гонка — это связка «прошёл кольцо ->
         оторвался от шторма», а не просто подсчёт кругов */
      p.ringBoost=C.RING_BOOST.t; this._text(c.x,c.y-64,'+'+Tr('ring_boost'),'#7fd0ff');
      var rw=Math.round((this.mdat.pay||200)*0.2);
      this.runCredits+=rw; this.save.credits+=rw;
      this.save.stats.earned=(this.save.stats.earned||0)+rw;
      this._text(c.x,c.y-42,'+'+rw+' \u25c6','#ffd166',true);
      this._burst(c.x,c.y,18,C.CONVOY.color,210,0.7);
      A.play('jingle_contract'); this._shake(4);
      if(this.objective.checks>=this.objective.checksNeed){
        if(this.gate) this.gate.closed=false;
        this._banner(Tr('rings_done'),2.4); A.play('gate_open');
      } else {
        this._banner(Tr('ring_pass')+' '+this.objective.checks+'/'+this.objective.checksNeed,2.0);
        this._hint(Tr('ring_next'),3.2);
      }
    }
  }
};

/* ---------------- коллизии ---------------- */
Game._collide=function(dt){
  var p=this.player, w=this.world, i,j, cv=w.convoy;
  /* Пуля проверяется ОТРЕЗКОМ за кадр, а не точкой. На 30 fps пуля-лазер
     (900 px/с) проходит за кадр 45 px, а радиус мита — 14 px: выстрел в упор
     проходил сквозь врага, и урон «не проходил». На 60 fps разницы нет,
     на слабом телефоне — есть. */
  var hit=function(b,cx,cy,r){ return U.SEGD2(b.px===undefined?b.x:b.px,b.py===undefined?b.y:b.py,
                                              b.x,b.y,cx,cy) < r*r; };
  // пули игрока -> враги
  for(i=0;i<this.bullets.length;i++){
    var b=this.bullets[i]; if(b.dead) continue;
    for(j=0;j<this.enemies.length;j++){
      var e=this.enemies[j]; if(!e.alive) continue;
      if(hit(b,e.x,e.y,e.r+5)){
        if(b.hit.indexOf(e)>=0) continue;
        b.hit.push(e);
        this._hurtEnemy(e,b.dmg,b.x,b.y,b.crit);
        if(b.pierce>0) b.pierce--; else { b.dead=true; break; }
      }
    }
    if(b.dead) continue;
    var nst=w.nests||[];
    for(j=0;j<nst.length;j++){ var nn=nst[j]; if(!nn.alive) continue;
      if(hit(b,nn.x,nn.y,nn.r+6)){
        if(b.hit.indexOf(nn)>=0) continue;
        b.hit.push(nn); this._hurtNest(nn,b.dmg,b.x,b.y);
        if(b.pierce>0) b.pierce--; else { b.dead=true; break; }
      }
    }
    if(b.dead) continue;
    for(j=0;j<w.rocks.length;j++){
      var r=w.rocks[j]; if(!r.alive) continue;
      if(hit(b,r.x,r.y,r.r+5)){
        r.hp-=b.dmg; r.hitT=0.18;
        this._burst(b.x,b.y,3,'#cbbfa8',120,0.25);
        if(b.pierce>0) b.pierce--; else { b.dead=true; break; }
      }
    }
    /* DS-075: конвой — свой, но физически плотный: снаряд вязнет в борту.
       До этого большой жёлтый корпус с полосой HP пропускал пули сквозь себя,
       и «урон по конвою не проходит» было правдой в буквальном смысле. */
    if(!b.dead&&cv&&!cv.arrived&&hit(b,cv.x,cv.y,cv.r)){
      b.dead=true; cv.hitT=Math.max(cv.hitT,0.16); cv.selfT=0.4;
      this._burst(b.x,b.y,2,'#d8ecff',90,0.25);
      if(!this._cvFF){ this._cvFF=true; this._hint(Tr('convoy_ff'),3.8); }
    }
  }
  this.bullets=this.bullets.filter(function(b){ return !b.dead; });
  // разрушенные астероиды
  for(i=0;i<w.rocks.length;i++){
    var rk=w.rocks[i];
    if(rk.alive && rk.hp<=0){ this._breakRock(rk); }
  }
  if(!p||p.dead) return;
  // враги -> игрок (контакт)
  for(i=0;i<this.enemies.length;i++){
    var en=this.enemies[i]; if(!en.alive) continue;
    en.cool=(en.cool||0)-dt;
    if(U.DIST2(p.x,p.y,en.x,en.y)<(p.r+en.r)*(p.r+en.r)){
      /* DS-074: корпусная пауза. У каждого врага свой cool, поэтому в упоре
         толпа била по 3-4 раза в секунду и сносила корпус за 2.5 с (замер
         _qa/n74/probe45_s1.log). Теперь любой урон от корпуса/тарана гаснет на
         C.SHIP.bodyInv: пули, камни, шторм и лучи бьют как раньше. */
      if(en.def.ai==='mine'){ this._hurtEnemy(en,en.hp*2,en.x,en.y); if(p.bodyInv<=0){ this._hurtPlayer(en.dmg,en.x,en.y,en.boss?en.name:('e_'+en.type)); p.bodyInv=C.SHIP.bodyInv; } en.alive=false; this._boom(en.x,en.y,1.2); continue; }
      if(en.cool<=0&&p.bodyInv<=0){ en.cool=en.def.cool; p.bodyInv=C.SHIP.bodyInv; this._hurtPlayer(en.dmg,en.x,en.y,en.boss?en.name:('e_'+en.type));
        if(en.def.ai==='steal') this._steal(en);
        else if(en.type==='mite') this._steal(en,C.SWARM.steal);
        var aa=Math.atan2(p.y-en.y,p.x-en.x); en.vx-=Math.cos(aa)*90; en.vy-=Math.sin(aa)*90; }
    }
  }
  // враги бьют и по конвою: иначе «эскорт» проходится одним прицелом
  if(cv&&!cv.arrived&&cv.down<=0){
    for(i=0;i<this.enemies.length;i++){ var ec=this.enemies[i]; if(!ec.alive) continue;
      var cd=p?U.DIST2(p.x,p.y,ec.x,ec.y):1e18;
      if(cd<(p.r+ec.r)*(p.r+ec.r)) continue;
      var dd2=cv.r+ec.r;
      if(U.DIST2(cv.x,cv.y,ec.x,ec.y)<dd2*dd2){
        /* диверсант бьёт один раз и сгорает: иначе он стоит на грузовике и
           «жуёт» его по таймеру, как обычный враг */
        if(ec.diver){ this._hurtConvoy(ec.dmg*2.0,ec.x,ec.y,ec.type);
          this._boom(ec.x,ec.y,0.9); this._killEnemy(ec); continue; }
        ec.cool2=(ec.cool2||0)-dt;
        if(ec.cool2<=0){ ec.cool2=ec.def.cool; this._hurtConvoy(ec.dmg*0.9,ec.x,ec.y,ec.type);
          var ca=Math.atan2(ec.y-cv.y,ec.x-cv.x); ec.vx+=Math.cos(ca)*80; ec.vy+=Math.sin(ca)*80; }
      }
    }
  }
  // пули врагов -> игрок
  var hr=p.r*C.SHIP.hitK;   // DS-074: хитбокс меньше нарисованного корпуса
  this.ebullets=this.ebullets.filter(function(b){
    b.life-=dt; b.px=b.x; b.py=b.y; b.x+=b.vx*dt; b.y+=b.vy*dt;
    /* «вытесненная» пуля: стоит на месте и гаснет, бить уже не может */
    if(b.fade!==undefined){ b.fade-=dt/0.22; return b.fade>0 && b.life>0; }
    if(b.life<=0) return false;
    /* тот же протянутый хитбокс: на 30 fps пуля в 520 px/с проскакивала
       корпус (r=16) насквозь, и «урон от пуль не проходил» уже игроку */
    if(!(p.inv>0) && U.SEGD2(b.px,b.py,b.x,b.y,p.x,p.y)<hr*hr){ Game._hurtPlayer(b.dmg,b.x,b.y,b.src||'src_unknown'); return false; }
    if(cv&&!cv.arrived&&cv.down<=0&&U.SEGD2(b.px,b.py,b.x,b.y,cv.x,cv.y)<(cv.r+6)*(cv.r+6)){
      Game._hurtConvoy(b.dmg,b.x,b.y,b.src||'src_unknown'); return false; }
    return b.x>-40&&b.y>-40&&b.x<w.w+40&&b.y<w.h+40;
  });
  // астероиды -> игрок (таран)
  for(i=0;i<w.rocks.length;i++){
    var rr=w.rocks[i]; if(!rr.alive) continue;
    var dd=p.r+rr.r;
    if(U.DIST2(p.x,p.y,rr.x,rr.y)<dd*dd){
      var a=Math.atan2(p.y-rr.y,p.x-rr.x);
      p.x=rr.x+Math.cos(a)*dd; p.y=rr.y+Math.sin(a)*dd;
      var rel=U.VLENGTH(p.vx-rr.vx,p.vy-rr.vy);
      p.vx=Math.cos(a)*Math.max(60,rel*0.4); p.vy=Math.sin(a)*Math.max(60,rel*0.4);
      rr.vx-=Math.cos(a)*rel*0.25; rr.vy-=Math.sin(a)*rel*0.25;
      if(rel>110){ this._hurtPlayer(3+rel*0.022,rr.x,rr.y,'src_rock'); rr.hp-=rel*0.05; rr.hitT=0.2; }
    }
  }
  /* корпус игрока о борт конвоя: грузовик нельзя пролететь насквозь. Толкаться
     с ним можно (это способ закрыть борт корпусом), но не больно */
  if(cv&&!cv.arrived&&p){
    var cdd=cv.r*0.92+p.r;
    if(U.DIST2(p.x,p.y,cv.x,cv.y)<cdd*cdd){
      var ca2=Math.atan2(p.y-cv.y,p.x-cv.x);
      p.x=cv.x+Math.cos(ca2)*cdd; p.y=cv.y+Math.sin(ca2)*cdd;
      var rel2=U.VLENGTH(p.vx-cv.vx,p.vy-cv.vy);
      p.vx=cv.vx+Math.cos(ca2)*Math.max(50,rel2*0.35);
      p.vy=cv.vy+Math.sin(ca2)*Math.max(50,rel2*0.35);
      cv.hitT=Math.max(cv.hitT,0.18);
      if(rel2>120){ this._shake(2); this._burst(p.x,p.y,3,C.CONVOY.color,90,0.3); }
    }
  }
  // обломки-крушения: вытягивание груза
  for(i=0;i<w.wrecks.length;i++){
    var wr=w.wrecks[i]; if(wr.ore<=0) continue;
    if(U.DIST2(p.x,p.y,wr.x,wr.y)<(wr.r+46)*(wr.r+46)){
      wr.cool-=dt;
      if(wr.cool<=0){ wr.cool=0.28; wr.ore--;
        if(wr.ore<=0&&this.bonus&&this.bonus.id==='wrecks') this.bonus.prog++; this._drop(wr.x,wr.y,'scrap',C.RES.scrap.value*1.4);
        this._burst(wr.x,wr.y,2,'#c9d6ee',60,0.4); A.play('collect'); }
    }
  }
  // тайники: открываются при подлёте, охрана появляется рядом
  for(i=0;i<w.caches.length;i++){
    var ca=w.caches[i]; if(ca.opened) continue;
    if(U.DIST2(p.x,p.y,ca.x,ca.y)<170*170){
      ca.opened=true;
      this.save.stats.caches=(this.save.stats.caches||0)+1;
      if(this.bonus&&this.bonus.id==='caches') this.bonus.prog++;
      this.runCredits+=ca.val; this.save.credits+=ca.val;
      this.save.stats.earned=(this.save.stats.earned||0)+ca.val;
      this._text(ca.x,ca.y-46,'+'+ca.val+' \u25c6','#ffd166',true);
      this._banner(Tr('cache_found'),2.2);
      var types=['crystal','alloy','fuel','scrap','quantum'];
      for(var q2=0;q2<7;q2++) this._drop(ca.x,ca.y,types[q2%types.length],Math.round(C.RES[types[q2%types.length]].value*1.3));
      var guards=1+(this.level>15?1:0);
      for(var g2=0;g2<guards;g2++) window.AI.spawn(this,U.PICK(window.AI.pool(this.level,this)),
        ca.x+(Math.random()-0.5)*160,ca.y+(Math.random()-0.5)*160,{elite:this.level>8&&Math.random()<0.5});
      A.play('jingle_contract'); this._shake(5);
      this._offerMod();
    }
  }
  // аванпост: продажа груза
  for(i=0;i<w.outposts.length;i++){
    var op=w.outposts[i];
    if(p.cargo>0 && U.DIST2(p.x,p.y,op.x,op.y)<(op.r+C.SELL_RANGE)*(op.r+C.SELL_RANGE)){
      this._sell(p,op);
    }
  }
  // варп-портал
  if(this.gate && !this.gate.closed && U.DIST2(p.x,p.y,this.gate.x,this.gate.y)<52*52) this._win();
};

Game._sell=function(p,op){
  if(this.tut&&TUT[this.tut.i]&&TUT[this.tut.i].want==='sell'&&p.cargo>0){
    this._tutStep();
    /* связка «груз \u2192 деньги \u2192 прокачка» раньше не объяснялась нигде:
       обучение вело к аванпосту, но не говорило, зачем вообще собирать груз */
    this._hintQ.push([Tr('tut_money'),5.2]);
  }
  var val=0, n=p.cargo;
  // стоимость уже накоплена в p.sellVal
  val=p.sellVal||0; p.sellVal=0; p.cargo=0;
  var bonus=(n>=p.cargoMax)?Math.round(val*0.15):0;
  val+=bonus;
  val=Math.round(val*(1+this._mv('greed')));
  this.runCredits+=val; this.save.credits+=val; this.save.stats.earned=(this.save.stats.earned||0)+val;
  this.save.stats.sells=(this.save.stats.sells||0)+1;
  op.flash=0.6;
  this._text(op.x,op.y-40,'+'+U.formatNum(val),'#ffd166',true);
  this._text(op.x,op.y-20,'+'+n+' '+Tr('u_units'),'#9fb2d8');
  A.play('dock'); A.play('collect_rare');
  window.AI.contract('sell',1);
  this._checkAch();
};

/* ---------------- дозор-модули: выбор в тайнике ----------------
   Пауза мира на выбор — самая дешёвая точка для решения «какая сборка в этом
   забеге»: награда уже в кармане, мир стоит, следующий сектор рядом. */
Game._offerMod=function(){
  if(!this.mods) this.mods=[];
  if(this.mods.length>=C.MOD_MAX || !this.player) return;
  var p=this.player, self=this;
  var pool=C.MODS.filter(function(m){
    if(self._hasMod(m.id)) return false;
    if(m.id==='drone' && (p.drone||0)>=4) return false;
    return true;
  });
  if(!pool.length) return;
  var out=[], guard=0;
  while(out.length<3 && pool.length && guard++<40){
    var ws=0,i; for(i=0;i<pool.length;i++) ws+=pool[i].w;
    var r=Math.random()*ws, k=0;
    while(k<pool.length-1 && r>0){ r-=pool[k].w; k++; }
    out.push(pool.splice(k,1)[0]);
  }
  this.modOffer=out;
  /* авто-выбор для тестов-автопилотов: без него бот зависает на модальном окне */
  if(window.__autoMod){ this.state='mods'; this._takeMod(out[0].id); return; }
  this.state='mods';
  A.play('confirm');
  if(window.UI) window.UI.showMods();
};
Game._takeMod=function(id){
  var m=C.MOD_BY[id], p=this.player;
  if(!m||!p) return this._resumeAfterMod();
  this.mods.push(id);
  if(id==='life'){ var add=Math.round(p.hullMax*m.v); p.hullMax+=add; p.hull=Math.min(p.hullMax,p.hull+add); }
  if(id==='drone'){ p.drone=Math.min(4,(p.drone||0)+1); }
  var col=C.MOD_RAR[m.rar]||'#4fd1ff';
  this._banner(Tr('mods_got')+' \u00b7 '+Tr(m.name),2.0);
  this._text(p.x,p.y-32,Tr(m.name),col,true);
  this._burst(p.x,p.y,16,col,210,0.6);
  A.play('collect_rare'); A.haptic(30);
  this._resumeAfterMod();
};
Game._skipMod=function(){
  var v=C.MOD_SKIP(this.level);
  this.runCredits+=v; this.save.credits+=v;
  this.save.stats.earned=(this.save.stats.earned||0)+v;
  this._banner('+'+v+' \u25c6',1.6);
  this._resumeAfterMod();
};
Game._resumeAfterMod=function(){
  this.modOffer=null; this.state='playing'; this.paused=false;
  if(window.UI) window.UI.hideOverlay();
};

/* ---------------- усиления ----------------
   Выпадают из элиты и боссов (гарантированно) и иногда из рядовых. Чинят корпус,
   дают щит, форсаж огня или магнит. Это и выбор «рискнуть ради бонуса», и шанс
   выжить для новичка в первых секторах. */
Game._dropPU=function(x,y,kind){
  kind=kind&&C.PU[kind]?kind:U.PICKW(C.PU_W);
  var d=C.PU[kind]; if(!d) return;
  if(this.pickups.length>220) this.pickups.shift();
  var a=Math.random()*U.TAU, sp=30+Math.random()*60;
  this.pickups.push({x:x,y:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,pu:kind,type:'crystal',val:0,
    r:14,t:26,spr:U.PICK([d.spr]),a:Math.random()*6.28,sp:(Math.random()-0.5)*2,ph:Math.random()*6.28});
};
Game._takePU=function(kind,x,y){
  var p=this.player, d=C.PU[kind]; if(!p||!d) return;
  p.buff=p.buff||{shield:0,over:0,magnet:0};
  var txt='';
  if(kind==='repair'){ var add=Math.round(p.hullMax*0.35);
    p.hull=Math.min(p.hullMax,p.hull+add); txt='+'+add; }
  else if(kind==='shield'){ p.shield=p.shieldMax; p.buff.shield=d.dur; p.shieldT=0; }
  else if(kind==='over'){ p.buff.over=d.dur; }
  else if(kind==='magnet'){ p.buff.magnet=d.dur; }
  this._text(x,y-18,Tr(d.name)+(txt?(' '+txt):''),d.color,true);
  this._burst(x,y,14,d.color,170,0.5);
  A.play('collect_rare'); A.haptic(25);
  this._hint(Tr(d.name)+' · '+Tr(d.desc),2.6);
};
/* шахтёр унёс астероид: он разрушен, но груз в сектор не падает — его унесли */
Game._minerTake=function(rk){
  if(!rk.alive) return;
  rk.alive=false; rk.hp=0;
  this.save.stats.rocks=(this.save.stats.rocks||0)+1;
  if(this.bonus&&this.bonus.id==='rocks') this.bonus.prog++;
  this._burst(rk.x,rk.y,8,'#a89a80',120,0.45);
  A.play('hit_heavy');
};
/* ЭМ-импульс: видимое кольцо, гасит снаряды игрока в радиусе и глушит оружие */
Game._empPulse=function(e){
  this.empRings=this.empRings||[];
  this.empRings.push({x:e.x,y:e.y,r:0,mx:C.EMP.r,t:0.55,t0:0.55});
  A.play('emp'); this._shake(3);
  for(var i=this.bullets.length-1;i>=0;i--){ var b=this.bullets[i];
    if(U.DIST2(b.x,b.y,e.x,e.y)<C.EMP.r*C.EMP.r){
      this.bullets.splice(i,1); this._burst(b.x,b.y,2,'#b388ff',70,0.25); } }
  var p=this.player;
  if(p&&!p.dead&&U.DIST2(p.x,p.y,e.x,e.y)<C.EMP.r*C.EMP.r) this._empHit(e);
};
Game._empHit=function(e){
  var p=this.player; if(!p||p.dead) return;
  p.lockT=C.EMP.lock;
  p.energy=Math.max(0,p.energy-C.EMP.energy);
  var a=Math.atan2(p.y-e.y,p.x-e.x); p.vx+=Math.cos(a)*110; p.vy+=Math.sin(a)*110;
  this._text(p.x,p.y-32,Tr('emp_lock'),'#b388ff',true);
  this._hint(Tr('emp_hit'),2.6);
  this._burst(p.x,p.y,12,'#b388ff',210,0.45);
  A.play('shield'); A.haptic([40,30,40]); this._shake(5);
};
Game._fx=function(dt){
  var rs=this.empRings; if(!rs||!rs.length) return;
  for(var i=rs.length-1;i>=0;i--){ var q=rs[i]; q.t-=dt;
    q.r=q.mx*(1-q.t/q.t0); if(q.t<=0) rs.splice(i,1); }
};
Game._breakRock=function(r){
  r.alive=false;
  if(this.bonus&&this.bonus.id==='rocks') this.bonus.prog++;
  if(this.tut&&TUT[this.tut.i]&&TUT[this.tut.i].want==='rock') this._tutStep();
  var t=['scrap','scrap','alloy','alloy','crystal'];
  for(var i=0;i<r.ore;i++){
    var type=t[Math.min(t.length-1,Math.floor(Math.random()*t.length))];
    this._drop(r.x,r.y,type,Math.round((C.RES[type]?C.RES[type].value:4)*(1+this.level*0.02)));
  }
  this._burst(r.x,r.y,10,'#a89a80',150,0.5);
  A.play('hit_heavy'); this._shake(2);
  this.save.stats.rocks=(this.save.stats.rocks||0)+1;
};

/* ---------------- урон ---------------- */
Game._hurtEnemy=function(e,dmg,x,y,crit){
  e.hp-=dmg; e.hitT=0.14;
  /* числа урона сливаются в одно: за очередь попаданий по одному врагу раньше
     летело 6 отдельных «-20», кадр превращался в кашу (проверено глазами 1280x800) */
  e.dmgAcc=(e.dmgAcc||0)+dmg;
  if(!e.dmgAt || (window._gt||0)-e.dmgAt>0.24){
    e.dmgAt=window._gt||0;
    this._text(x,y-8,'-'+Math.round(e.dmgAcc),crit?'#ffe27a':'#ffffff',e.dmgAcc>60||crit);
    e.dmgAcc=0;
  }
  this._burst(x,y,3,'#ffd166',140,0.25);
  A.play('hit');
  if(e.hp<=0){ this._killEnemy(e); }
};
Game._killEnemy=function(e){
  if(!e.alive) return;
  e.alive=false;
  if(e.pod) this.save.stats.pods=(this.save.stats.pods||0)+1;
  if(e.def.ai==='harvest') this.save.stats.miners=(this.save.stats.miners||0)+1;
  if(e.def.ai==='emp') this.save.stats.sirens=(this.save.stats.sirens||0)+1;
  if(e.type==='mite') this.save.stats.mites=(this.save.stats.mites||0)+1;
  /* матка — общая слабая точка роя: сбитая, она роняет всех мелких в рассыпную,
     и те дохнут сами. Игрок получает цепочку комбо и видит, за что убил именно
     её, а не хвосты */
  if(e.type==='hive'&&e.fl){
    this.save.stats.swarms=(this.save.stats.swarms||0)+1;
    var _ms=e.fl.mites||[];
    for(var _mi=0;_mi<_ms.length;_mi++){ var _mm=_ms[_mi];
      if(_mm&&_mm.alive){ _mm.orphanT=C.SWARM.orphan; this._burst(_mm.x,_mm.y,3,'#ffd166',130,0.3); } }
    this._text(e.x,e.y-e.r-30,Tr('swarm_lost'),'#ffd166',true);
    /* матка обязана платить ощутимо: иначе «бить по голове» выглядит как
       работа ради чужих комбо, а не как цель. 30% на усиление + трофеи */
    if(Math.random()<0.3) this._dropPU(e.x,e.y);
    A.play('warn');
  }
  var L=this.level, val=Math.round(e.def.val*C.lvlMul.val(L)*(e.valMul||1));
  this.combo++; this.comboT=C.COMBO_WINDOW;
  if(this.bonus){
    if(this.bonus.id==='combo') this.bonus.prog=Math.max(this.bonus.prog,this.combo);
    if(this.bonus.id==='raiders'&&e.def.ai==='steal') this.bonus.prog++;
    if(this.bonus.id==='elite'&&e.elite) this.bonus.prog++;
  }
  if(this.tut&&TUT[this.tut.i]&&TUT[this.tut.i].want==='kill') this._tutStep();
  var mult=1+Math.min(1.5,(this.combo-1)*0.12);
  var cr=Math.round(val*mult);
  this.runCredits+=cr; this.save.credits+=cr;
  this.save.stats.earned=(this.save.stats.earned||0)+cr;
  this.runKills++; this.objective.kills++;
  this.save.stats.kills=(this.save.stats.kills||0)+1;
  this._text(e.x,e.y-e.r-6,'+'+cr,'#ffd166',this.combo>2);
  if(this.combo>2) this._text(e.x,e.y-e.r-24,'x'+this.combo,'#ff9ff0');
  // трофеи
  var n=1+Math.floor(Math.random()*2)+(e.boss?12:0)+(e.elite?3:0);
  for(var i=0;i<n;i++){
    var r=Math.random(), type='scrap';
    if(r>0.86) type='crystal'; else if(r>0.6) type='alloy';
    if(e.boss && r>0.7) type='quantum';
    if(r<0.06) type='fuel';
    this._drop(e.x,e.y,type);
  }
  if(e.boss){ this._dropPU(e.x-34,e.y,'repair'); this._dropPU(e.x+34,e.y,U.PICK(['over','shield','magnet'])); }
  else if(e.elite) this._dropPU(e.x,e.y);
  else if(Math.random()<C.PU_CHANCE) this._dropPU(e.x,e.y);
  this._boom(e.x,e.y,e.boss?2.4:(e.r/18));
  /* модуль «несстабильный реактор»: цепные взрывы меняют ритм боя — стоять
     в толпе становится опаснее, чем вытягивать врагов по одному */
  if(this._hasMod('boom') && !e.boss){
    var br=64+e.r*2.4, bd=Math.round(e.def.dmg*C.lvlMul.dmg(L)*0.7);
    for(var bi=0;bi<this.enemies.length;bi++){ var ob=this.enemies[bi];
      if(!ob.alive||ob===e) continue;
      if(U.DIST2(ob.x,ob.y,e.x,e.y)<br*br) this._hurtEnemy(ob,bd,ob.x,ob.y);
    }
    this._boom(e.x,e.y,0.7);
  }
  /* босс умер — его орбитальные модули теряют опору и разлетаются с трофеями */
  if(e.boss&&e.pods){ for(var pi=0;pi<e.pods.length;pi++){ var pd=e.pods[pi];
      if(pd.alive){ pd.hp=0; this._killEnemy(pd); } } }
  if(e.def.ai==='harvest'&&e.carried){
    var mt=['scrap','alloy','crystal','fuel'];
    for(var mi=0;mi<e.carried;mi++){ var tp=mt[Math.min(3,Math.floor(Math.random()*4))];
      this._drop(e.x,e.y,tp,Math.round(C.RES[tp].value*1.5)); }
    this._text(e.x,e.y-e.r-30,Tr('miner_drop')+' '+e.carried,'#ffd166',true);
  }
  if(e.boss){ this.save.stats.bosses=(this.save.stats.bosses||0)+1; this.boss=null; this._banner(Tr('boss_down'),2.4);
    window.AI.contract('boss',1); this._openGate(); }
  if(e.bounty){
    this.runCredits+=e.bounty; this.save.credits+=e.bounty;
    this.save.stats.earned=(this.save.stats.earned||0)+e.bounty;
    this.save.stats.pirates=(this.save.stats.pirates||0)+1;
    this._text(e.x,e.y-e.r-34,'+'+e.bounty+' \u25c6','#ffd166',true);
    this._banner(Tr('ev_pirate_got')+'  +'+e.bounty+' \u25c6',2.2);
    A.play('jingle_contract');
  }
  if(e.stole){ // вор (рейдер или мелкий из роя) возвращает украденное
    for(var k=0;k<e.stole;k++) this._drop(e.x,e.y,'scrap',C.RES.scrap.value*1.6);
    this.save.stats.raiders=(this.save.stats.raiders||0)+1;
    this._text(e.x,e.y-30,Tr('loot_back'),'#7fd0ff');
  }
  if(e.def.split && !e.noSplit){
    for(var s=0;s<e.def.split;s++){
      var sp=window.AI.spawn(this,'spitter',e.x+(Math.random()-0.5)*40,e.y+(Math.random()-0.5)*40);
      if(sp) sp.noSplit=true;
    }
  }
  window.AI.contract('kill',1);
  if(this.combo>=C.CONTRACTS[2].goal[0]) window.AI.contract('combo',this.combo);
  A.play(e.boss?'explode_big':'explode');
  this._shake(e.boss?18:4); this.hitstop=e.boss?0.35:0.05;
  this._checkAch();
};
Game._boom=function(x,y,s){
  this._burst(x,y,Math.round(10*s+6),'#ffb347',180*s,0.55);
  this._burst(x,y,Math.round(6*s+3),'#ff5c72',120*s,0.8);
  this.parts.push({x:x,y:y,vx:0,vy:0,t:0.32,t0:0.32,col:'#ffffff',r:16*s,rot:0,spr:'fx.spark1'});
};
Game._hurtPlayer=function(dmg,x,y,src){
  var p=this.player; if(!p||p.dead||p.inv>0) return;
  if(src) p.lastHitSrc=src;
  /* дуга «откуда прилетело»: на маленьком телефоне источник урона часто за кадром,
     и без такой подсказки смерть ощущается как «ниоткуда» (глажал D1) */
  p.dmgDirs=p.dmgDirs||[];
  if(p.dmgDirs.length<6) p.dmgDirs.push({a:Math.atan2(p.y-y,p.x-x),t:1.8});
  if(p.buff&&p.buff.shield>0) dmg*=0.7;
  p.shieldT=0; p.hitT=0.3;
  this._shake(5); A.haptic(35);
  /* impact feel (arXiv 2208.06155): hit stop + согласованный звук — две из трёх
     вещей, которые сильнее всего определяют «ощущение удара». Раньше hit stop
     был только на убийствах, а урон игроку звучал одинаково что от дрона, что от
     лансера. Теперь сильный удар (>=12% корпуса) даёт короткий freeze и другой
     тембр — игрок слышит опасность, не глядя на полоски. */
  var _big=dmg>=p.hullMax*0.12;
  A.play(_big?'hit_heavy':'hurt');
  this.hitstop=Math.max(this.hitstop,_big?0.09:0.045);
  this._shake(_big?9:5);
  this.combo=0; this.comboT=0;
  if(p.shield>0){
    var s=Math.min(p.shield,dmg); p.shield-=s; dmg-=s;
    if(p.buff&&p.buff.shield>0) p.shield=Math.min(p.shieldMax,p.shield+s*0.4);
    this._text(p.x,p.y-24,'-'+Math.round(s),'#4fd1ff');
    A.play('shield');
    this._burst(p.x,p.y,6,'#4fd1ff',150,0.35);
  }
  if(dmg>0){ p.hull-=dmg; this._text(p.x,p.y-24,'-'+Math.round(dmg),'#ff5c72'); }
  /* DS-074: пауза после попадания — см. C.SHIP.hitInv. Ставится после
     применения урона, чтобы сам удар засчитался всегда. */
  p.inv=Math.max(p.inv||0, C.SHIP.hitInv);
  /* модуль «иглы»: ответный разряд — слабые враги не могут безнаказанно
     таранить в упор, у новичка появляется шанс выжить в толпе */
  var th=this._mv('thorn');
  if(th>0 && p.hull>0){
    var td=(8+this.level*1.1)*th;
    for(var ti=0;ti<this.enemies.length;ti++){ var te=this.enemies[ti];
      if(!te.alive) continue;
      if(U.DIST2(te.x,te.y,p.x,p.y)<150*150) this._hurtEnemy(te,td,te.x,te.y);
    }
    this._burst(p.x,p.y,10,'#7fd0ff',230,0.35);
  }
  if(p.hull<=0) this._die();
};
Game._steal=function(e,fixed){
  var p=this.player;
  if(p.cargo<=0) return;
  var take=Math.min(p.cargo,fixed||(8+Math.floor(this.level*0.2)));
  p.cargo-=take; p.sellVal=Math.max(0,(p.sellVal||0)-take*4);
  e.stole=(e.stole||0)+take; e.flee=4.5;
  this._text(e.x,e.y-26,Tr('stolen')+' '+take,'#ff8fa3');
  A.play('steal'); A.haptic([40,40,40]);
};
Game._die=function(){
  var p=this.player;
  p.dead=true; p.respawnT=2.2; this.deaths++; this.lives--; A.haptic([70,50,90]);
  this.lastDeathSrc=p.lastHitSrc||'src_unknown';
  this.deathBy=this.deathBy||{}; this.deathBy[this.lastDeathSrc]=(this.deathBy[this.lastDeathSrc]||0)+1;
  this._boom(p.x,p.y,2.6); this._shake(20); this.hitstop=0.3;
  A.play('explode_big'); A.play('jingle_lose');
  // часть груза рассыпается вокруг
  var lost=Math.min(p.cargo,Math.round(p.cargo*0.5));
  for(var i=0;i<lost;i++) this._drop(p.x,p.y,'scrap',4);
  p.cargo-=lost; p.sellVal=Math.max(0,(p.sellVal||0)-lost*4);
  if(this.lives>0) this._banner(Tr('ship_lost')+'  '+Tr('lives_left')+': '+this.lives,2.2);
  else this._lose();
};
Game._respawn=function(){
  var p=this.player, w=this.world, op=w.outposts[0], best=op, bd=1e18;
  for(var i=0;i<w.outposts.length;i++){ var d=U.DIST2(p.x,p.y,w.outposts[i].x,w.outposts[i].y); if(d<bd){bd=d;best=w.outposts[i];} }
  p.x=U.CLAMP(best.x+170,60,w.w-60); p.y=U.CLAMP(best.y,60,w.h-60); p.vx=0; p.vy=0;
  var st=C.deriveStats(this.save);
  p.hull=p.hullMax; p.shield=p.shieldMax*0.6; p.energy=p.energyMax*0.5;
  p.dead=false; p.inv=C.SHIP.invuln*2; p.bodyInv=0;
  /* Милосердие на респавне: смерть сразу после возрождения — самый частый
     повод закрыть игру (D1). Раньше расталкивание врагов работало только в
     первых трёх секторах, и на L25-L35 это выглядело как «сектор не проходится»:
     автопилот терял все три жизни за один бой с боссом (замер DS-073,
     _qa/n73/base_s1.log: L30 - 3 смерти от b_void за 16 с, L35 - 2 от b_storm).
     Возрождение рядом с аванпостом, а босс никогда не despawn-ится и приходит
     следом - то есть игрок трижды подряд появлялся ровно под рывком босса.
     Теперь расталкивание и чистка пуль работают на всех секторах, а боссу
     гасится начатый рывок. */
  for(var ei=0;ei<this.enemies.length;ei++){ var e=this.enemies[ei];
    if(!e.alive) continue;
    var d2=U.DIST(p.x,p.y,e.x,e.y);
    if(d2<360){ var a2=Math.atan2(e.y-p.y,e.x-p.x), nd=Math.max(d2,40)+(e.boss?520:380);
      e.x=U.CLAMP(p.x+Math.cos(a2)*nd,40,w.w-40);
      e.y=U.CLAMP(p.y+Math.sin(a2)*nd,40,w.h-40);
      e.vx=e.vy=0; e.cool=Math.max(e.cool||0,1.4);
      if(e.boss){ e.atk=null; e.atkDur=0; e.atkT=Math.max(e.atkT||0,1.8); } } }
  for(var bi=0;bi<this.ebullets.length;bi++){ var b2=this.ebullets[bi];
    if(U.DIST2(p.x,p.y,b2.x,b2.y)<420*420) b2.dead=true; }
  this._banner(Tr('respawn'),1.4);
};

/* ---------------- сбор груза ---------------- */
Game._collect=function(){
  var p=this.player; if(!p||p.dead) return;
  var full=false;
  for(var i=this.pickups.length-1;i>=0;i--){
    var k=this.pickups[i];
    if(U.DIST2(p.x,p.y,k.x,k.y)<(p.r+k.r+6)*(p.r+k.r+6)){
      if(k.pu){ this.pickups.splice(i,1); this._takePU(k.pu,k.x,k.y); continue; }
      if(p.cargo>=p.cargoMax){ full=true; continue; }
      this.pickups.splice(i,1);
      p.cargo++; p.sellVal=(p.sellVal||0)+k.val;
      if(this.bonus&&this.bonus.id==='cargo') this.bonus.prog=Math.max(this.bonus.prog,p.cargo);
      if(this.tut&&TUT[this.tut.i]&&TUT[this.tut.i].want==='ore') this._tutStep();
      this.runOre++; this.objective.ore++;
      this.save.stats.ore=(this.save.stats.ore||0)+1;
      var def=C.RES[k.type]||C.RES.scrap;
      if(k.type==='crystal'||k.type==='fuel'||k.type==='quantum'){
        this._text(k.x,k.y-10,'+'+Tr(def.name),'',false);
        this.texts[this.texts.length-1].c=def.edge;
      }
      A.play(k.type==='quantum'||k.type==='fuel'?'collect_rare':'collect');
      window.AI.contract('ore',1);
    }
  }
  if(full && !this._fullHint){ this._fullHint=true; this._hint(Tr('cargo_full'),2.4); A.play('cargo_full'); A.haptic(30); }
  if(!full && p.cargo<p.cargoMax*0.6) this._fullHint=false;
};

/* ---------------- цели уровня ---------------- */
Game._objective=function(dt){
  this._collect();
  this.comboT-=dt;
  if(this.comboT<=0 && this.combo>0){ this.combo=0; }
  var o=this.objective;
  if(!o.done){
    /* у миссии своя цель: гнёзда — выжечь, конвой — довести (он сам откроет
       портал прибытием), гонка — добежать до уже открытого портала */
    var ready=(o.kind==='purge')?(o.nests>=o.nestsNeed)
             :(o.kind==='escort'||o.kind==='sprint')?false
             :(o.kills>=o.killsNeed && o.ore>=o.oreNeed);
    if(ready){ o.done=true; this._complete(); }
  }
  if(o.done && C.level(this.level).boss && !this.boss && !this.gate && !this._bossPending){
    this._bossPending=true; this._banner(Tr('boss_incoming'),2.6); A.play('alarm'); A.haptic(60); window.AI.spawnBoss(this);
  }
  if(this.gate){ this.gate.t+=dt; }
};
Game._complete=function(){
  var d=C.level(this.level);
  if(d.boss && !this.boss){ this._banner(Tr('boss_incoming'),2.6); A.play('alarm'); window.AI.spawnBoss(this); }
  else this._openGate();
};
Game._missionN=function(){
  var o=this.objective;
  if(o.kind==='purge') return o.nestsNeed;
  if(o.kind==='escort') return (this.world.convoy&&this.world.convoy.wp.length)||3;
  if(o.kind==='sprint') return o.checksNeed||2;
  return 0;
};
Game._openGate=function(){
  var w=this.world, p=this.player, best=null, bd=-1;
  for(var i=0;i<24;i++){
    var x=w.w*(0.12+Math.random()*0.76), y=w.h*(0.12+Math.random()*0.76);
    var d=U.DIST(x,y,p.x,p.y);
    if(d<420) continue;
    if(d>bd){ bd=d; best={x:x,y:y}; }
  }
  if(!best) best={x:w.w*0.5,y:w.h*0.12};
  this._openGateAt(best.x,best.y);
};
Game._openGateAt=function(x,y){
  var w=this.world;
  x=U.CLAMP(x,60,w.w-60); y=U.CLAMP(y,60,w.h-60);
  this.gate={x:x,y:y,t:0};
  this._banner(Tr('gate_open'),3.0);
  this._hint(Tr('gate_hint'),4.0);
  A.play('confirm'); A.play('jingle_contract');
  try{ window.YSDK.goal('gate_open'); }catch(e){_e("js/play.js:1180",e)}
};

/* ---------------- события сектора ----------------
   Маяк: долети до обломка до конца таймера -> кредиты и обломки.
   Охота: элитный рейдер с наградой -> сбить, иначе уйдёт. */
Game._events=function(dt){
  var p=this.player;
  if(this.event){
    var e=this.event; e.t-=dt;
    if(e.kind==='beacon'){
      if(!p.dead && U.DIST2(p.x,p.y,e.x,e.y)<74*74){ this._takeBeacon(e); this.event=null; }
      else if(e.t<=0){ this._hint(Tr('ev_faded'),2.6); this.event=null; }
    } else {
      if(!e.e||!e.e.alive) this.event=null;
      else if(e.t<=0){ e.e.flee=999; this._hint(Tr('ev_escaped'),2.6); this.event=null; }
    }
    return;
  }
  if(this.evT && this.evT.length && this.time>=this.evT[0]){
    this.evT.shift();
    if(!this.objective.done && Math.random()<C.EVENT_CHANCE(this.level)) this._startEvent();
  }
};
Game._farSpot=function(minFrac){
  var p=this.player, w=this.world, best=null, bd=-1;
  for(var i=0;i<20;i++){
    var x=w.w*(0.08+Math.random()*0.84), y=w.h*(0.08+Math.random()*0.84);
    var d=U.DIST(x,y,p.x,p.y);
    if(d<Math.min(w.w,w.h)*minFrac) continue;
    if(d>bd){ bd=d; best={x:x,y:y}; }
  }
  return best||{x:w.w*0.5,y:w.h*0.12};
};
Game._startEvent=function(){
  var kind=(this.level%2===0)?'pirate':'beacon';
  var def=C.EVENTS[kind], spot=this._farSpot(0.4);
  if(kind==='beacon'){
    this.event={kind:'beacon',x:spot.x,y:spot.y,t:def.ttl,ttl:def.ttl,ph:Math.random()*6.28,
      spr:U.PICK(['prop.derelict','prop.dish','deb.hull2'])};
    this._banner(Tr('ev_beacon'),2.4); this._hint(Tr('ev_beacon_d'),4.2);
  } else {
    var e=window.AI.spawn(this,'raider',spot.x,spot.y,{elite:true,hpMul:2.4});
    if(!e) return;
    e.hpMax=Math.round(e.hpMax); e.hp=e.hpMax;
    e.bounty=def.val(this.level); e.mark='pirate';
    this.event={kind:'pirate',e:e,t:def.ttl,ttl:def.ttl};
    this._banner(Tr('ev_pirate'),2.4); this._hint(Tr('ev_pirate_d'),4.2);
  }
  A.play('warn');
  try{ window.YSDK.goal('sector_event'); }catch(err){_e("js/play.js:1230",err)}
};
Game._takeBeacon=function(e){
  var val=C.EVENTS.beacon.val(this.level);
  this.runCredits+=val; this.save.credits+=val;
  this.save.stats.earned=(this.save.stats.earned||0)+val;
  this.save.stats.beacons=(this.save.stats.beacons||0)+1;
  this._text(e.x,e.y-44,'+'+val+' \u25c6','#ffd166',true);
  this._banner(Tr('ev_beacon_got')+'  +'+val+' \u25c6',2.2);
  for(var i=0;i<6;i++) this._drop(e.x,e.y,'alloy',C.RES.alloy.value*1.3);
  this._burst(e.x,e.y,16,'#ffd166',170,0.6); A.play('jingle_contract'); this._shake(4);
  this._checkAch();
};

/* ---------------- обучение в первом секторе ----------------
   Не экран с текстом, а четыре задачи в живом секторе: разбить астероид,
   подобрать груз, продать его на аванпосте, сбить дрона. Каждая — с наградой. */
var TUT=[
  {k:'tut_1',want:'rock'},{k:'tut_2',want:'ore'},{k:'tut_3',want:'sell'},{k:'tut_4',want:'kill'}
];
Game._tut=function(dt){
  var T=this.tut; if(!T) return;
  var p=this.player; if(!p||p.dead) return;
  var step=TUT[T.i]; if(!step){ this.tut=null; return; }
  if(!T.started){
    T.started=true;
    this._hint(Tr('tut_step')+' '+(T.i+1)+'/4: '+Tr(step.k),4.5);
    if(step.want==='kill'){
      var near=false;
      for(var z=0;z<this.enemies.length;z++) if(this.enemies[z].alive) near=true;
      if(!near) window.AI.spawn(this,'drone',p.x+240,p.y+140);
    }
  }
  // цель шага всегда живая и рядом: указатель HUD ведёт именно к ней
  var best=null,bd=1e18,i;
  if(step.want==='rock'){ for(i=0;i<this.world.rocks.length;i++){ var r=this.world.rocks[i];
      if(!r.alive) continue; var d=U.DIST2(p.x,p.y,r.x,r.y); if(d<bd){bd=d;best=r;} } }
  else if(step.want==='ore'){ for(i=0;i<this.pickups.length;i++){ var k=this.pickups[i];
      var d2=U.DIST2(p.x,p.y,k.x,k.y); if(d2<bd){bd=d2;best=k;} } }
  else if(step.want==='sell'){ best=this.world.outposts[0]; }
  else { for(i=0;i<this.enemies.length;i++){ var e=this.enemies[i];
      if(!e.alive) continue; var d3=U.DIST2(p.x,p.y,e.x,e.y); if(d3<bd){bd=d3;best=e;} } }
  this._tutTarget=best||null;
  if(!best && step.want==='ore' && p.cargo>0) this._tutStep();
};
Game._tutStep=function(){
  var T=this.tut; if(!T) return;
  var step=TUT[T.i]; if(!step) return;
  var rw=T.rew[T.i]||40;
  this.save.credits+=rw; this.runCredits+=rw;
  this.save.stats.earned=(this.save.stats.earned||0)+rw;
  this._text(this.player.x,this.player.y-30,'+'+rw+' \u25c6','#ffd166',true);
  T.i++; T.started=false; this._tutTarget=null;
  if(T.i>=TUT.length){
    this.tut=null; this.save.tutDone=true; window.S.save(this.save);
    this._banner(Tr('tut_done'),2.6); A.play('jingle_contract');
  } else {
    this._banner(Tr('tut_ok')+'  +'+rw+' \u25c6',1.8);
    this._hint(Tr('tut_step')+' '+(T.i+1)+'/4: '+Tr(TUT[T.i].k),4.5);
    A.play('jingle_contract');
  }
};

/* ---------------- бонус-цель сектора ----------------
   Прогресс копится по ходу забега, цель видна в HUD с первой секунды. */
Game._bonus=function(dt){
  var b=this.bonus; if(!b||this._bonusDone) return;
  if(b.id==='nodeath'){ b.prog=(this.deaths===0)?1:0; return; }
  if(b.id==='fast'){ b.prog=(this.time<=b.n)?1:0; return; }
  if((b.prog||0)>=b.n){
    this._bonusDone=true;
    this._banner(Tr('bonus_done'),2.2); A.play('jingle_contract');
    try{ window.YSDK.goal('bonus_done'); }catch(e){_e("js/play.js:1302",e)}
  }
};
Game._bonusOk=function(){
  var b=this.bonus; if(!b) return false;
  if(b.id==='fast') return this.time<=b.n;
  if(b.id==='nodeath') return this.deaths===0;
  return (b.prog||0)>=b.n;
};

/* ---------------- камера ---------------- */
var G_zoom_base=1;
Game._zbase=function(z){ G_zoom_base=z; };
Game._camera=function(dt){
  var p=this.player, c=this.cam, w=this.world;
  if(!p) return;
  var la=0.30, maxla=170;
  var tx=p.x+U.CLAMP(p.vx*la,-maxla,maxla), ty=p.y+U.CLAMP(p.vy*la,-maxla,maxla);
  /* упреждение камеры в сторону прицела: на телефоне кадр маленький, и без этого
     «то, куда я стреляю» въезжает в кадр только с самого края */
  var av=this._aimVec(p);
  if(av&&isFinite(av.x)&&isFinite(av.y)){
    var lead=U.CLAMP(Math.min(this.viewW(),this.viewH())*0.10,40,110);
    tx+=av.x*lead; ty+=av.y*lead;
  }
  var k=1-Math.exp(-6.5*dt);
  c.x+=(tx-c.x)*k; c.y+=(ty-c.y)*k;
  // динамический зум: быстрее — чуть шире обзор
  var sp=U.VLENGTH(p.vx,p.vy), f=U.CLAMP(sp/p.maxSpeed,0,1.6);
  var z=G_zoom_base*(1-0.055*Math.min(1,f));
  c.zoom+=(z-c.zoom)*Math.min(1,dt*3);
  var vw=this.viewW(), vh=this.viewH();
  if(w.w>vw) c.x=U.CLAMP(c.x,vw/2,w.w-vw/2); else c.x=w.w/2;
  if(w.h>vh) c.y=U.CLAMP(c.y,vh/2,w.h-vh/2); else c.y=w.h/2;
  /* корабль не должен уезжать к самому краю экрана: край мира + упреждение камеры
     раньше прижимали игрока к рамке, и на телефоне половина корпуса была за кадром */
  var psx=(p.x-c.x)*c.zoom+this.SW/2, psy=(p.y-c.y)*c.zoom+this.SH/2;
  var mgx=this.SW*0.30, mgy=this.SH*0.30, ddx=0, ddy=0;
  if(psx<mgx) ddx=mgx-psx; else if(psx>this.SW-mgx) ddx=this.SW-mgx-psx;
  if(psy<mgy) ddy=mgy-psy; else if(psy>this.SH-mgy) ddy=this.SH-mgy-psy;
  if(ddx||ddy){ c.x-=ddx/c.zoom; c.y-=ddy/c.zoom; }
  c.shake=Math.max(0,c.shake-dt*38);
  var s=c.shake;
  c.sx=(Math.random()-0.5)*s; c.sy=(Math.random()-0.5)*s;
};

/* ---------------- тревога: длинный сектор не должен быть прогулкой ----------
   Если зачистка тянется дольше 1.45 нормы, в кадр приходит охотничья волна:
   «прятаться в углу и бить астероиды» перестаёт быть стратегией, а сессия
   (медиана 3.3 минуты = 2 сектора) не раздувается до бесконечности. */
Game._alarm=function(dt){
  var d=C.level(this.level);
  if(this.objective.done||this.boss||this.tut||this.player&&this.player.dead) return;
  /* в гонке давление уже создаёт фронт: вторая волха поверх него превращает
     сектор в мясную лавку */
  if(this.mission==='sprint') return;
  var par=this.par||d.par;
  if(this.time<par*1.45) return;
  this._alarmT=(this._alarmT||0)-dt;
  if(this._alarmT>0) return;
  this._alarmT=Math.max(16,par*0.45);
  var n=Math.min(4,1+Math.floor((this.time-par*1.45)/(par*0.5)));
  var pool=window.AI.pool(this.level,this), got=0;
  for(var i=0;i<n;i++){
    var s=this._farSpot(0.4); if(!s) break;
    if(window.AI.spawn(this,U.PICK(pool),s.x,s.y,{elite:this.level>10&&Math.random()<0.35})) got++;
  }
  if(got){ this._hint(Tr('alarm_hunt'),3.4); A.play('confirm'); this._shake(3); }
};

/* ---------------- конец уровня ---------------- */
Game._stars=function(){
  var d=C.level(this.level), s=1, par=this.par||d.par;
  if(this.time<par) s++;
  if(this._bonusOk()) s++;
  return s;
};
/* локальные рекорды на сектор: время/добыча/комбо — «побей себя» работает
   и без таблиц лидербордов */
Game._rec=function(){
  var sv=this.save; if(!sv.rec) sv.rec={};
  return sv.rec[this.level]||(sv.rec[this.level]={t:0,cr:0,cb:0});
};
Game._lb=function(){
  try{
    var sv=this.save, Y=window.YSDK;
    if(!Y||!Y.available||!Y.available()) return;
    var t=[[C.LB.levels,sv.levelsCleared||0],[C.LB.endless,(sv.endless&&sv.endless.best)||0],
      [C.LB.hunt,(sv.hunt&&sv.hunt.best)||0]];
    for(var i=0;i<t.length;i++) if(t[i][1]>0&&Y.lbEnabled(t[i][0])) Y.lbSet(t[i][0],t[i][1]);
  }catch(e){_e("js/play.js:1392",e)}
};
Game._win=function(){
  if(this.state!=='playing') return;
  this.state='result'; this.result=true; this.resultStars=this._stars();
  var bonus=200+this.level*40+(this.resultStars-1)*150;
  /* награда за тип сектора: гонка платит за скорость, конвой — за целость
     грузовика, зачистка гнёзд — за сам факт. Без этого миссии ощущаются
     как «тот же сектор, только сложнее» */
  this._mBonus=0;
  var mk=this.objective.kind;
  if(mk==='sprint'){
    var par0=this.par||C.level(this.level).par, left=Math.max(0,par0*1.25-this.time);
    this._mBonus=Math.round((this.mdat.pay||0)*U.CLAMP(left/(par0*0.9),0.25,1));
    this.save.stats.sprints=(this.save.stats.sprints||0)+1;
  } else if(mk==='escort'){
    var cv0=this.world&&this.world.convoy;
    var fr=cv0?U.CLAMP(cv0.hp/Math.max(1,cv0.hpMax),0,1):0;
    this._mBonus=Math.round((220+this.level*24)*(0.35+0.65*fr));
    this.save.stats.escorts=(this.save.stats.escorts||0)+1;
  } else if(mk==='purge'){
    this._mBonus=Math.round(160+this.level*18);
  }
  bonus+=this._mBonus;
  /* серия секторов подряд без гибели: платим за «ещё один заход» прямо в сессии.
     Медианная сессия в казуалке 3-3.5 мин = 2-3 сектора, поэтому бонус растёт
     именно со 2-го и 3-го подряд идущего сектора */
  this.chain=(this.chain||0)+1;
  this.save.chain=Math.max(this.save.chain||0,this.chain);
  var chainBonus=this.chal?0:C.chainBonus(this.chain);
  this._chainBonus=chainBonus; bonus+=chainBonus;
  /* вечерний рейд: x2 на один сектор в сутки (окно вечером) */
  this._raid=0;
  if(!this.chal){ try{
    var rs=window.S.raidState(this.save);
    if(rs.open&&!rs.used&&window.S.raidTake(this.save)){
      this._raid=Math.round(bonus*(C.RAID.mult-1)); bonus+=this._raid;
      this._banner('\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+'  +'+this._raid+' \u25c6',2.8);
      try{ window.YSDK.goal('evening_raid'); }catch(e){_e("js/play.js:1430",e)}
    } else if(window.S.raidArm(this.save)){
      /* первый сектор дня запускает таймер: игрок видит, когда вернётся ×2 */
      this._banner('\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+' \u00b7 '+
        Tr('raid_in')+' '+window.S.jobTime(C.RAID.gap),2.6);
      A.play('raid_ready');
    } }catch(e){_e("js/play.js:1436",e)} }
  /* цель суток + метрика сессии: «сколько секторов я прошёл сегодня/за заход»
     должно быть видно игроку, а не только аналитике */
  this._dg=null; this._sess=null;
  if(!this.chal){ try{
    this._dg=window.S.dgoalHit(this.save);
    var ss=window.S.sessHit(this.save); this._sess=ss;
    if(this._dg.done&&!this._dg.claimed)
      this._banner('\u2605 '+Tr('dgoal_done')+'  +'+U.formatNum(this._dg.reward)+' \u25c6',3.0);
    else if(this._dg.n===1) window.YSDK.goal('daily_sector_1');
    else if(this._dg.done) window.YSDK.goal('daily_sector_'+this._dg.need);
  }catch(e){_e("js/play.js:1447",e)} }
  this.save.credits+=bonus; this.runCredits+=bonus;
  this.save.stats.earned=(this.save.stats.earned||0)+bonus;
  /* третий цикл (неделя) + асинхронный вызов (соперник суток). Соперника считаем
     после начисления: он меряется с итоговым результатом за сектор. */
  this._wk=null; this._rv=null;
  if(!this.chal){ try{
    window.S.recentHit(this.save,this.runCredits);
    this._wk=window.S.weekHit(this.save);
    if(this._wk.done) this._banner('\u2b61 '+Tr('week_done')+'  +'+
      U.formatNum(this._wk.reward)+' \u25c6',3.0);
    var _r=window.S.rival(this.save);
    if(!_r.beat){
      /* rivalBeat сам решает, победа это или промах: при промахе он пишет
         «не хватило N» в сейв, и строка соперника в меню перестаёт быть
         абстрактной цифрой — игрок видит, до чего не дотянулся */
      this._rv=window.S.rivalBeat(this.save,this.runCredits);
      if(this._rv){ this._banner('\u265b '+Tr('rival_done')+'  +'+
        U.formatNum(this._rv.reward)+' \u25c6',3.0);
        try{ window.YSDK.goal('rival_beat'); }catch(e){_e("js/play.js:1466",e)} }
    }
  }catch(e){_e("js/play.js:1468",e)} }
  /* охота не двигает кампанию вперёд: иначе зачёт на L50 открывает 50 секторов
     игроку, который в кампании до них ещё не дожил */
  if(!this.chal && !this.endless && !this.hunt){
    this.save.levelsCleared=Math.max(this.save.levelsCleared||0,this.level);
    this.save.bestLevel=Math.max(this.save.bestLevel||0,this.level);
  }
  /* «Охота на боссов»: считаем секторов охоты и кредиты; 10-й босс = зачёт */
  if(this.hunt){
    this._hSectors=(this._hSectors||0)+1; this._hCr=(this._hCr||0)+this.runCredits;
    if(this.level>=C.LEVELS && !this._hClear){
      this._hClear=true;
      var hrw=C.HUNT.reward;
      this.save.credits+=hrw; this.runCredits+=hrw;
      this.save.stats.earned=(this.save.stats.earned||0)+hrw;
      this._banner('\u2620 '+Tr('hunt_done')+'  +'+hrw+' \u25c6',3.2);
      A.play('jingle_win');
      try{ window.YSDK.goal('boss_hunt_clear'); }catch(e){_e("js/play.js:1485",e)}
    }
    if(this._hClear) this._hRes=window.S.huntUpdate(this.save,this._hSectors,this._hCr,true);
  }
  if(!this.chal && !this.endless && !this.hunt){
    if((this.save.levels||{})[this.level]===undefined||(this.save.stars[this.level]||0)<this.resultStars)
      this.save.stars[this.level]=this.resultStars;
    this.save.levels[this.level]=true;
  }
  this.save.stats.levels=(this.save.stats.levels||0)+1;
  /* «Бесконечный дозор»: считаем секторы и кредиты текущего забега */
  if(this.endless){ this._eSectors=(this._eSectors||0)+1; this._eCr=(this._eCr||0)+this.runCredits; }
  var rec=(this.chal||this.endless)?{t:0,cr:0,cb:0}:this._rec(), best=false;
  if(!rec.t||this.time<rec.t){ rec.t=Math.round(this.time); best=true; }
  if((rec.cr||0)<this.runCredits){ rec.cr=this.runCredits; best=true; }
  if((rec.cb||0)<(this.save.stats.bestCombo||0)) rec.cb=this.save.stats.bestCombo||0;
  this._newRec=best&&!this.chal&&!this.endless;
  this._chest=0;
  if(!this.chal && this.chain%C.CHEST_EVERY===0){
    this._chest=C.chestReward(this.level);
    this.save.credits+=this._chest; this.runCredits+=this._chest;
    this.save.stats.earned=(this.save.stats.earned||0)+this._chest;
    this._banner('\u26a1 '+Tr('chest_word')+'  +'+this._chest+' \u25c6',2.6);
    A.play('jingle_contract');
    try{ window.YSDK.goal('chain_chest'); }catch(e){_e("js/play.js:1509",e)}
  }
  if(this.deaths===0) this.save.stats.flawless=(this.save.stats.flawless||0)+1;
  if(C.level(this.level).boss) window.AI.contract('boss',1);
  window.AI.contract('lvl',1);
  if(this.endless){ try{ window.YSDK.goal('endless_sector'); }catch(e){_e("js/play.js:1514",e)} }
  if(this.chal){
    var rw=window.S.chalReward(this.save,{L:this.level,reward:this.chal.reward||500});
    this.save.credits+=rw; this.runCredits+=rw;
    this.save.stats.earned=(this.save.stats.earned||0)+rw;
    this._chalWin=window.S.chalWin(this.save);
    this._banner(Tr('chal_done')+'  +'+rw+' \u25c6',3.0);
    try{ window.YSDK.goal('daily_challenge'); }catch(e){_e("js/play.js:1521",e)}
  }
  this._checkAch();
  A.play('jingle_win'); A.setTrack('music_menu');
  try{ window.YSDK.goal('level_'+this.level+'_win'); }catch(e){_e("js/play.js:1525",e)}
  this._lb();
  var self=this;
  var show=function(){ if(self.state==='result') window.UI.showResult(true); };
  // реклама: не чаще одного раза на 3 уровня и только на боссовых/юбилейных
  // interstitial не раньше 6-го сектора и не чаще раза на 5 уровней:
  // первые забеги — то место, где игрок решает, остаться ли (D1)
  var milestone=this.level>=6&&((this.level%5===0)||(this._adGate||0)>=4);
  /* Экран результата — главная точка возврата (награда, «не хватило N», «×2»,
     «что дальше»), и показывать поверх него полноэкранную рекламу — значит
     обрезать именно тот момент, где игрок решает, остаться ли. Плюс требование
     площадки 4.4: реклама в реальном времени с короткими уровнями — только после
     неигрового действия и с задержкой не больше 2 с. Поэтому реклама не перед
     экраном, а по нажатию кнопки на экране результата (Game._spendAd). */
  this._adPending=!!(milestone && window.YSDK && window.YSDK.available() && window.YSDK.adsOk());
  setTimeout(show,450);
};
/* Реклама «по кнопке»: вызывается из обработчиков экрана результата. */
Game._spendAd=function(cb){
  var self=this, done=false;
  var go=function(){ if(done) return; done=true; cb(); };
  if(!this._adPending || !(window.YSDK&&window.YSDK.available()&&window.YSDK.adsOk())){ this._adPending=false; go(); return; }
  this._adPending=false; this._adGate=0;
  var t=setTimeout(go,2500);   // страховка: if (onDone) not called
  try{ window.YSDK.adv({onDone:function(){ clearTimeout(t); go(); }}); }
  catch(e){ _e("js/play.js:spendAd",e); clearTimeout(t); go(); }
};
/* Подсказка на поражении. Раньше экран говорил только «кто убил» — это
   объяснение прошлого забега, а не план на следующий. Совет строится по
   фактическому составу угроз сектора (G._seenN) и по тому, чем игрока
   добивали: игрок видит 2-3 конкретных действия, а не «старайся лучше». */
Game._advice=function(){
  var out=[], seen=this._seenN||{}, by=this.deathBy||{}, self=this;
  function cnt(k){ return seen[k]||0; }
  function has(k){ return (seen[k]||0)>0; }
  var mix=[];
  for(var k in seen) if(C.ENEMIES[k]) mix.push([k,seen[k]]);
  mix.sort(function(a,b){ return b[1]-a[1]; });
  /* 1) совет по самой частой угрозе сектора */
  var top=mix.length?mix[0][0]:null;
  var key={heavy:'adv_heavy',turret:'adv_turret',siren:'adv_emp',hive:'adv_hive',
    splitter:'adv_split',raider:'adv_cargo',mine:'adv_mine',fighter:'adv_dash'}[top];
  if(has('hive')) out.push(Tr('adv_hive'));
  else if(has('siren')) out.push(Tr('adv_emp'));
  else if(has('turret')) out.push(Tr('adv_turret'));
  else if(has('heavy')) out.push(Tr('adv_heavy'));
  else if(has('splitter')) out.push(Tr('adv_split'));
  else if(has('raider')) out.push(Tr('adv_cargo'));
  else if(has('mine')) out.push(Tr('adv_mine'));
  else if(key) out.push(Tr(key));
  /* 2) оружие против состава: если тяжёлых/турелей много, а лазер не взят */
  var hard=cnt('heavy')+cnt('turret')+cnt('lancer');
  var wpn=(this.save.weapons||[]).concat(['blaster']);
  if(hard>=3 && wpn.indexOf('laser')<0) out.push(Tr('adv_laser'));
  else if((cnt('mite')+cnt('splitter')+cnt('fighter'))>=6 && wpn.indexOf('spread')<0)
    out.push(Tr('adv_spread'));
  /* 3) гнёзда и фронт — отдельные механики, их совет важнее совета про врагов */
  if(this.world&&this.world.nests&&this.world.nests.length) out.push(Tr('adv_nest'));
  if(this.world&&this.world.front) out.push(Tr('adv_front'));
  /* 4) если умер быстро и без уворота — это прокачка, а не реакция */
  var up=this.save.upgrades||{};
  if(this.time<45 && (up.dash||0)<2) out.push(Tr('adv_dash'));
  else if((up.hull||0)+Math.max(0,this.level-1)*0 > 0 && this.deaths>=2 && (up.hull||0)<Math.max(2,this.level/4))
    out.push(Tr('adv_hull'));
  /* не больше трёх строк: экран поражения читают 3 секунды */
  return out.slice(0,3);
};
Game._lose=function(){
  if(this.state==='gameover') return;
  this.state='gameover'; this.result=false; this.chain=0; this._chainBonus=0;
  if(this.endless){
    /* забег окончен: фиксируем рекорд «секторов подряд» и показываем его сразу */
    try{ this._eRes=window.S.endlessUpdate(this.save,this._eSectors||0,this._eCr||0); }catch(e){_e("js/play.js:1597",e)}
    try{ this._lb(); }catch(e){_e("js/play.js:1598",e)}
  }
  if(this.hunt){
    try{ this._hRes=window.S.huntUpdate(this.save,this._hSectors||0,this._hCr||0,!!this._hClear); }catch(e){_e("js/play.js:1601",e)}
    try{ this._lb(); }catch(e){_e("js/play.js:1602",e)}
  }
  this.save.stats.deaths=(this.save.stats.deaths||0)+1;
  this._checkAch();
  A.play('jingle_lose'); A.setTrack('music_menu');
  var self=this;
  setTimeout(function(){ window.UI.showResult(false); },400);
};
/* ---------------- реклама по кнопке игрока ---------------- */
Game._adDouble=function(){
  var self=this;
  if(this._doubled) return;
  this._banner(Tr('loading'),1.0);
  window.YSDK.advReward(function(){
    self._doubled=true;
    var add=Math.round(self.runCredits);
    self.save.credits+=add; self.save.stats.earned=(self.save.stats.earned||0)+add;
    self.runCredits+=add;
    self._hint(Tr('ad_done'),2.5);
    window.S.save(self.save);
    window.UI.showResult(true);
  });
};
Game._adRevive=function(){
  var self=this;
  if(this._revivedUsed) return;
  this._revivedUsed=true;
  this._banner(Tr('loading'),1.0);
  window.YSDK.advReward(function(){ self._reviveNow(); });
};
Game._reviveNow=function(){
  var p=this.player; if(!p) return;
  var w=this.world, best=null, bd=1e18, px=p.x, py=p.y;
  for(var i=0;i<w.outposts.length;i++){ var d=U.DIST2(px,py,w.outposts[i].x,w.outposts[i].y); if(d<bd){bd=d;best=w.outposts[i];} }
  if(best){ p.x=U.CLAMP(best.x+170,60,w.w-60); p.y=U.CLAMP(best.y,60,w.h-60); }
  p.vx=p.vy=0; p.dead=false; p.respawnT=0;
  p.hull=Math.max(1,Math.round(p.hullMax*0.6)); p.shield=p.shieldMax; p.shieldT=0; p.inv=3; p.hitT=0;
  this.lives=1; this.state='playing'; this.result=false; this.paused=false;
  this.cam.x=p.x; this.cam.y=p.y; this.cam.shake=0;
  for(var j=0;j<this.enemies.length;j++){ var e=this.enemies[j];
    if(!e.alive) continue;
    var dd=U.DIST(e.x,e.y,p.x,p.y);
    if(dd<420){ var a=Math.atan2(e.y-p.y,e.x-p.x); e.x=p.x+Math.cos(a)*520; e.y=p.y+Math.sin(a)*520; } }
  this.ebullets=this.ebullets.filter(function(b){ return U.DIST2(b.x,b.y,p.x,p.y)>380*380; });
  document.body.classList.add('playing');
  if(window.UI) window.UI.hideOverlay();
  A.setTrack(C.level(this.level).boss?'music_boss':'music_sector');
  A.musMode(C.level(this.level).boss?'boss':(this.mission||'clear'));
  this._banner(Tr('revived'),2.2);
  this._hint(Tr('revived_hint'),3.5);
};

Game.togglePause=function(){
  if(this.state!=='playing') return;
  this.paused=!this.paused;
  A.suspend(this.paused);
  if(this.paused) window.UI.showPause(); else window.UI.hideOverlay();
};
Game.quitToMenu=function(){
  /* если игрока вынесло из бесконечного забега на середине — рекорд всё равно честный */
  if(this.endless && this.state==='playing' && (this._eSectors||0)>0){
    try{ window.S.endlessUpdate(this.save,this._eSectors,this._eCr||0); }catch(e){_e("js/play.js:1663",e)}
    this._eSectors=0;
  }
  if(this.hunt && this.state==='playing' && (this._hSectors||0)>0){
    try{ window.S.huntUpdate(this.save,this._hSectors,this._hCr||0,!!this._hClear); }catch(e){_e("js/play.js:1667",e)}
    this._hSectors=0;
  }
  this.state='menu'; this.paused=false; A.setTrack('music_menu'); A.musMode('menu'); window.UI.hideOverlay();
  this._demo();
};
Game.retry=function(){ this.startLevel(this.level,this._startOpts); };
Game.nextLevel=function(){
  if(this.endless){ this.startLevel(this.level+1,{endless:true,_cont:true}); return; }
  if(this.hunt){
    var nh=this.level+C.HUNT.step;
    if(nh>C.LEVELS){ this.quitToMenu(); return; }
    this.startLevel(nh,{hunt:true,_cont:true}); return;
  }
  var n=Math.min(C.LEVELS,this.level+1);
  this.startLevel(n);
};
/* «Охота на боссов»: 10 боссов подряд, смерть = конец охоты */
Game.startHunt=function(){
  this._hSectors=0; this._hCr=0; this._hClear=false;
  this.startLevel(C.HUNT.from,{hunt:true});
};
/* старт «Бесконечного дозора»: забег начинается с 51-го сектора и идёт,
   пока не кончатся жизни; рекорд — сколько секторов подряд пройдено */
Game.startEndless=function(){
  this._eSectors=0; this._eCr=0;
  this.startLevel(C.ENDLESS.from,{endless:true});
};

/* ---------------- достижения ---------------- */
Game._achStats=function(){
  var s=this.save.stats, u=this.save.upgrades||{}, n=0;
  for(var k in u) n+=u[k];
  var cx=0; for(var c in (this.save.codex||{})) cx++;
  return {levels:s.levels||0,kills:s.kills||0,bosses:s.bosses||0,ore:s.ore||0,earned:s.earned||0,
    upg:n,combo:s.bestCombo||0,flawless:s.flawless||0,raiders:s.raiders||0,drone:u.drone||0,
    time:s.time||0,codex:cx,contracts:s.contractsDone||0,
    beacons:s.beacons||0,pirates:s.pirates||0,pods:s.pods||0,miners:s.miners||0,sirens:s.sirens||0,
    hunts:s.hunts||0,nests:s.nests||0,escorts:s.escorts||0,sprints:s.sprints||0,
    caches:s.caches||0,swarms:s.swarms||0,mites:s.mites||0};
};
Game._checkAch=function(){
  var st=this._achStats(), self=this;
  this.save.stats.bestCombo=Math.max(this.save.stats.bestCombo||0,this.combo);
  var list=C.ACHIEVEMENTS, out=[];
  for(var i=0;i<list.length;i++){
    var a=list[i];
    if(this.save.ach[a.id]) continue;
    if((st[a.stat]||0)>=a.goal){ this.save.ach[a.id]=true; out.push(a); }
  }
  if(out.length){
    window.S.save(this.save);
    out.forEach(function(a){ self.save.credits+=a.reward; window.UI.toast(a,Tr('achieved')); });
  }
};
})();
