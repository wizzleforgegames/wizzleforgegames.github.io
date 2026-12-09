/* ai.js — спавн и поведение врагов, боссы, дневные контракты */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, Game=window.G.Game;
var Tr=window.Tr;
var AI={};

AI.pool=function(L,G){ if(G&&G.world&&G.world.chalPool) return G.world.chalPool;
  var i=Math.min(9,Math.floor((L-1)/5)); return C.LVL_POOLS[i]; };

AI.spawn=function(G,type,x,y,opts){
  var def=C.ENEMIES[type]; if(!def) return null;
  var L=G.level;
  var hp=Math.round(def.hp*C.lvlMul.hp(L)*(opts&&opts.hpMul||1));
  var elite=!!(opts&&opts.elite);
  if(elite){ hp=Math.round(hp*3.1); }
  var e={x:x,y:y,vx:0,vy:0,r:def.r*(elite?1.32:1),def:def,type:type,hp:hp,hpMax:hp,elite:elite,
    dmg:Math.round(def.dmg*C.lvlMul.dmg(L)),spr:U.PICK(def.spr),a:Math.random()*U.TAU,
    cool:0.6+Math.random(),alive:true,hitT:0,spawnT:0.7,strafe:(Math.random()<0.5?1:-1),
    burstN:0,burstT:0,ph:Math.random()*6.28,spin:(Math.random()-0.5)*2};
  if(opts&&opts.noSplit) e.noSplit=true;
  /* DS-075: враг, рождённый «по конвою», живёт и рядом с конвоем с первой же
     секунды. Без метки он вычищался фильтром «далеко от игрока» ДО того, как
     у него вообще успевал выставиться tgtCv (поведение считается позже чистки),
     и давление на грузовик исчезало ровно на тех секторах, где игрок стоял в
     другом конце карты. */
  if(opts&&opts.cvAnchor) e.cvAnchor=true;
  /* скорость пули привязана к сектору: иначе на 30-м секторе корпус (330 px/с,
     а с апгрейдом «скорость» и все 500+) улетает вперёд, и пуля его не догоняет */
  e.bspd=Math.round((def.bspd||0)*C.lvlMul.bspd(L));
  if(elite){ e.dmg=Math.round(e.dmg*1.35); e.valMul=3; e.spin*=0.6; }
  /* конвой v2: часть угроз — диверсанты. Они не стреляют и не замечают игрока:
     идут на грузовик и взрываются о него. Без этого «эскорт» снова становится
     «стреляй по ближайшему», а конвой — декорацией с полоской HP. */
  if(!elite && G.world && G.world.mission==='escort' && G.world.convoy &&
     !G.world.convoy.arrived && G.world.convoy.down<=0 &&
     def.ai!=='harvest' && def.ai!=='turret' && def.ai!=='hive' && def.ai!=='mite' &&
     def.ai!=='snipe' && def.ai!=='emp' && Math.random()<0.3){
    e.diver=true; e.valMul=0.4;
    if(!G._diverHint){ G._diverHint=true; G._hint(Tr('diver_hint'),3.4); A.play('diver'); }
  }
  G.enemies.push(e);
  /* «кто нас убил» известно и раньше, но для подсказки на поражении нужно
     ещё, КТО вообще был в секторе: совет строится по составу угроз.
     Не путать с G._seen (там флаг «тип уже показан в подсказке»). */
  G._seenN=G._seenN||{}; G._seenN[type]=(G._seenN[type]||0)+1;
  G._burst(x,y,elite?14:6,elite?'#b388ff':'#ff8fa3',elite?170:120,0.4);
  /* первое появление типа в секторе: одна строка объясняет, почему этот враг
     опасен. 50 секторов не должны учить игрока ценой смертей */
  if(def.tip && !(opts&&opts.quiet)){
    if(!G._seen) G._seen={};
    if(!G._seen[type] && !G.tut){ G._seen[type]=true;
      G._hint(Tr('new_enemy')+': '+Tr(def.name)+' \u2014 '+Tr(def.tip),4.4); }
  }
  if(!G.save.codex) G.save.codex={};
  if(!G.save.codex[type]){ G.save.codex[type]=true; window.S.save(G.save); }
  return e;
};

AI.spawnAt=function(G,type){
  var L=G.level, pool=AI.pool(L,G);
  /* шахтёров не больше двух, а в регионах с малым числом камней — одного:
     в rg_deep/rg_storm камней мало, и два шахтёра выкачивали всю ресурсную
     цель сектора, пока игрок разбирался с угрозой */
  if(pool.indexOf('miner')>=0){
    var mn=0, arr=G.world.rocks||[];
    for(var mi=0;mi<G.enemies.length;mi++) if(G.enemies[mi].alive&&G.enemies[mi].type==='miner') mn++;
    if(mn>=((G.world.region.mod||{}).rocks<1?1:2))
      pool=pool.filter(function(k){ return k!=='miner'; });
  }
  var t=U.PICK(pool);
  var p=G.player, vw=G.viewW(), vh=G.viewH();
  var rad=Math.max(vw,vh)*0.52+110;
  /* DS-074: точка спавна обязана быть внутри видимого кадра. На телефоне
     390x844 кадр — 566x1226 мировых единиц (зум 0.7), а rad был 748: врага
     ставило в 750 px от игрока, то есть за краем экрана (полукадр по X всего
     283). Стрелок стрелял из-за границы кадра, урон приходил «ниоткуда», и на
     маленьком экране это не играбельно. Теперь спавн зажат внутри кадра. */
  var hw=vw*0.475, hh=vh*0.475;
  var minD=Math.min(280, Math.max(180, Math.min(vw,vh)*0.45));
  /* шанс элиты — в C.eliteChance: там он ограничен сверху (DS-074, L45) */
  var elite=(Math.random()<C.eliteChance(L,G.world));
  /* в миссии «конвой» половина угроз приходит к грузовику: иначе эскорт
     проходится в одиночку прицелом, а конвой — декорация */
  var cx=p.x, cy=p.y, cv=G.world&&G.world.convoy, onCv=false;
  if(cv&&!cv.arrived&&cv.down<=0&&Math.random()<0.62){ cx=cv.x; cy=cv.y; onCv=true; }
  /* DS-075: якорь «у конвоя» нельзя зажимать в кадр игрока. На телефоне 390x844
     кадр — 566x1226 мировых единиц, и CLAMP в кадр игрока превращал «62% угроз
     приходят к грузовику» в «все угрозы приходят к игроку»: конвой уходит на
     1500+ единиц, и урон по нему не проходил, пока игрок сам к нему не придёт. */
  var far2=Math.max(vw,vh)*1.35+400;
  for(var i=0;i<14;i++){
    var a=Math.random()*U.TAU;
    var x=cx+Math.cos(a)*rad*(0.8+Math.random()*0.5);
    var y=cy+Math.sin(a)*rad*(0.8+Math.random()*0.5);
    x=U.CLAMP(x,50,G.world.w-50); y=U.CLAMP(y,50,G.world.h-50);
    if(onCv){ if(U.DIST2(x,y,cx,cy)>far2*far2) continue; }
    else { x=U.CLAMP(x,p.x-hw,p.x+hw); y=U.CLAMP(y,p.y-hh,p.y+hh); }
    // не выпускать врага прямо на игрока (на узких секторах это легко)
    if(U.DIST2(x,y,p.x,p.y)<minD*minD) continue;
    return AI.spawn(G,t,x,y,{elite:elite,cvAnchor:onCv});
  }
  return null;
};

/* Рой спавнится связкой: матка + горсть мелких вокруг неё. Спавн «по одному»
   убивает механику: 11 отдельных мелких — это просто много, а связка — это
   задача: сбить голову, а не перебирать хвосты. */
AI.spawnFlock=function(G){
  var p=G.player, rad=Math.max(G.viewW(),G.viewH())*0.52+130;
  var x=null,y=null;
  for(var i=0;i<16;i++){
    var a=Math.random()*U.TAU, k=0.85+Math.random()*0.45;
    var cx=U.CLAMP(p.x+Math.cos(a)*rad*k,60,G.world.w-60);
    var cy=U.CLAMP(p.y+Math.sin(a)*rad*k,60,G.world.h-60);
    if(U.DIST2(cx,cy,p.x,p.y)<340*340) continue;
    x=cx; y=cy; break;
  }
  if(x===null) return null;
  var lead=AI.spawn(G,'hive',x,y);
  if(!lead) return null;
  var fl={lead:lead, mites:[]}; lead.fl=fl;
  var n=C.SWARM.n(G.level);
  for(var j=0;j<n;j++){
    var aa=j*(U.TAU/n)+Math.random()*0.6, rr=lead.r*1.7+8+Math.random()*24;
    var m=AI.spawn(G,'mite',x+Math.cos(aa)*rr,y+Math.sin(aa)*rr,{quiet:true});
    if(m){ m.fl=fl; m.ox=Math.cos(aa)*rr; m.oy=Math.sin(aa)*rr; fl.mites.push(m); }
  }
  G._flocks=(G._flocks||0)+1;
  A.play('swarm');
  return lead;
};

AI.spawnBoss=function(G){
  var d=C.level(G.level), b=C.BOSSES[Math.max(0,d.bossIdx)];
  var p=G.player;
  var side=(p.x<G.world.w*0.5)?1:-1;
  var x=U.CLAMP(p.x+380*side,60,G.world.w-60), y=U.CLAMP(p.y,60,G.world.h-60);
  var hp=Math.round(b.hp*(1+(G.level-5)*0.015));
  var bdm=Math.round(b.dmg*(1+(G.level-5)*0.035)); // бьёт растёт медленнее, чем у рядовых врагов
  var e={x:x,y:y,vx:0,vy:0,r:b.r,def:{ai:'boss',cool:1,val:b.val,spr:[b.spr],split:0,dmg:b.dmg},
    type:'boss',boss:true,bdef:b,name:b.name,hp:hp,hpMax:hp,dmg:bdm,
    spr:b.spr,a:0,cool:2,alive:true,hitT:0,spawnT:1.2,atkI:0,atk:null,atkT:0,ph:0,spin:0.4,strafe:1,burstN:0,burstT:0};
  G.enemies.push(e); G.boss=e;
  /* Орбитальные модули раньше были только картинкой: 10 боссов на двух спрайтах,
     силуэт ни на что не влиял. Теперь модули — живые юниты: они стреляют по
     игроку и чинят босса, поэтому «сбить модули» становится задачей фазы боя,
     а не декорацией. Разные составы модулей = разные бои на 50 секторах. */
  e.pods=[];
  var groups=b.pods||[];
  for(var gi=0;gi<groups.length;gi++){
    var pd=groups[gi], n=pd[4]||0, pr=e.r*pd[1]*1.5, sz=Math.max(11,pd[2]*0.42);
    for(var k=0;k<n;k++){
      var pa=k*(U.TAU/Math.max(1,n))+gi*0.7;
      var px=U.CLAMP(x+Math.cos(pa)*pr,40,G.world.w-40), py=U.CLAMP(y+Math.sin(pa)*pr,40,G.world.h-40);
      /* 3% HP босса на модуль: шесть модулей = пятая часть «полосы» боя.
         Больше — бой растягивается и на телефоне превращается в кашу. */
      var php=Math.max(22,Math.round(hp*0.03)), pdm=Math.round(bdm*0.5);
      var pod={x:px,y:py,vx:0,vy:0,r:sz,
        def:{ai:'pod',cool:2.4,val:Math.max(6,Math.round(b.val*0.05)),spr:[pd[0]],split:0,
             dmg:Math.round(b.dmg*0.5),range:520,bspd:340,burst:1,spd:210},
        type:'pod',pod:true,parent:e,podA:pa,podR:pr,podSpd:pd[3],
        hp:php,hpMax:php,dmg:pdm,spr:pd[0],a:pa,cool:1.2+Math.random()*1.8,alive:true,hitT:0,
        spawnT:1.1,ph:Math.random()*6.28,spin:(Math.random()-0.5)*1.2,strafe:1,burstN:0,burstT:0};
      G.enemies.push(pod); e.pods.push(pod);
    }
  }
  e.podsTotal=e.pods.length;
  G._banner(Tr('boss_name')+': '+Tr(b.name),2.6);
  /* строка босса: как с ним играть, а не только имя. Идёт в очередь подсказок,
     чтобы не перекрывать подсказку про модули */
  try{
    var _bi=d.bossIdx||0, _bl=(C.BOSS_LOG&&C.BOSS_LOG[_bi])?Tr(C.BOSS_LOG[_bi]):'';
    if(_bl){ if(G._hintQ) G._hintQ.push([_bl,5.0]); else G._hint(_bl,5.0); }
  }catch(e){_e("js/ai.js:bosslog",e)}
  if(e.podsTotal) G._hint(Tr('pods_hint'),4.6);
  A.play('explode_big'); G._shake(10);
  return e;
};

AI.update=function(G,dt){
  var L=G.level;
  // поддержание плотности
  var alive=0;
  for(var i=0;i<G.enemies.length;i++){ var en0=G.enemies[i];
    if(en0.alive && !en0.pod) alive++; }
  G.spawnT-=dt;
  var d=C.level(L);
  var cap=d.live+(G.boss?2:0);
  /* DS-073: бой с боссом не должен тонуть в подкреплении. Замер L45
     (_qa/n73/tl45_2.log): 25 живых врагов вокруг босса, и пули автопилота
     (в т.ч. самонаводящиеся ракеты) стреляют по ним, а не по боссу: по боссу
     выходило ~14 HP/с при 5000 HP остатка за 330 с. Регенерация от модулей к
     тому времени уже выгорела. То есть сектор не «сложный» — он бесконечный. */
  if(G.boss&&G.boss.alive) cap=Math.max(3, Math.round(cap*0.45));
  /* в секторе «гнёзда» основная спавн-машина спавнит меньше: врагов уже
     производят гнёзда, иначе суммарная плотность улетает вверх и сектор
     превращается в бесконечную мясорубку (замер L4: 10 живых врагов всегда) */
  var _nests=0, _nw=G.world.nests||[];
  for(var _ni=0;_ni<_nw.length;_ni++) if(_nw[_ni].alive) _nests++;
  if(_nests) cap=Math.max(3, cap-Math.min(3,_nests));
  var md=(G.world.region.mod||{});
  if(!G.objective.done && G.spawnT<=0 && alive<Math.round(cap*(md.spawn?1+md.spawn*0.25:1))){ /* модули не в счётчике */
    G.spawnT=Math.max(0.45,(1.6-L*0.012)/(md.spawn||1));
    AI.spawnAt(G);
  } else if(G.objective.done && G.spawnT<=0 && alive<Math.max(3,cap*(G.boss?0.25:0.5))){
    /* DS-073: пока жив босс, фоновый поток подкрепления режется: интервал
       3.2 с -> 7 с, потолок живых с половины кэпа до четверти. Замер на трёх
       затравках (_qa/n73/fin4_s*.log): L45#1 — 228 убийств за 326 с, и босс
       (8800 HP) так и не умер; автопилот и живой игрок одинаково стреляют по
       тому, что ближе, и бесконечная очередь «мяса» съедает весь DPS боя.
       Поток оставлен, а не выключен: без него бой с боссом превращается в
       стрельбу по груше. */
    G.spawnT=G.boss?7:3.2; AI.spawnAt(G);
  }
  /* рой: отдельная волна, а не строка пула. Приходит в регионах с меткой
     swarm и не раньше 4-го сектора; в секторе с боссом не мешает */
  if(((G.world.region.mod||{}).swarm||0)>0 && L>=4 && !G.objective.done && !G.boss){
    if(G._swarmT===undefined) G._swarmT=C.SWARM.first;
    G._swarmT-=dt;
    if(G._swarmT<=0){
      G._swarmT=C.SWARM.gap(L);
      if(alive+4<=cap+4) AI.spawnFlock(G);
    }
  }
  // турели у аванпостов (статичные) — по одной на аванпост с 3 уровня
  var tur=(G.world.region.mod||{}).turrets||(L>=3?1:0);
  if(tur>0 && !G._turretsPlaced){
    G._turretsPlaced=true;
    for(var q=0;q<G.world.outposts.length;q++){
      var op=G.world.outposts[q];
      for(var tq=0;tq<tur;tq++){
        var ang=q*2.1+tq*2.4;
        var t=AI.spawn(G,'turret',op.x+Math.cos(ang)*130,op.y+Math.sin(ang)*130);
        // турель у аванпоста не должна стрелять по игроку с первой секунды:
        // аванпост — это место, куда игрок всегда возвращается сдать груз
        if(t){ t.static=true; t.cool=3.2; t.def={ai:'turret',cool:t.def.cool,val:t.def.val,spr:t.def.spr,
          split:0,dmg:t.def.dmg,range:330,bspd:t.def.bspd,burst:1}; }
      }
    }
  }
  // чистка + «резет» улетевших далеко врагов (кроме боссов): бой всегда рядом
  var far=Math.max(G.viewW(),G.viewH())*1.35+400;
  var _cv=G.world&&G.world.convoy, _cvOk=!!(_cv&&!_cv.arrived&&_cv.down<=0);
  G.enemies=G.enemies.filter(function(e){
    if(!e.alive) return false;
    /* DS-075: враг, который бьёт по конвою, живёт и рядом с конвоем. Без этого
       фильтр «далеко от игрока» вычищал всю атаку на грузовик, и урон по конвою
       не проходил там, где игрок стоит в другом конце сектора. */
    var d2=U.DIST2(e.x,e.y,G.player.x,G.player.y);
    if(_cvOk&&(e.cvAnchor||e.diver||e.tgtCv)) d2=Math.min(d2,U.DIST2(e.x,e.y,_cv.x,_cv.y));
    if(!e.boss && !e.pod && d2>far*far){
      G._burst(e.x,e.y,4,'#5a6a86',80,0.3); return false;
    }
    return true;
  });
  /* модули чинят босса: если их игнорировать, полоса HP перестаёт падать.
     Это дешевле новых механик и сразу делает 10 боссов разными по ритму боя */
  if(G.boss&&G.boss.alive&&G.boss.podsTotal){
    var ph2=0, pl=G.boss.pods;
    for(var pi=0;pi<pl.length;pi++) if(pl[pi].alive) ph2++;
    G.boss.fightT=(G.boss.fightT||0)+dt;
    /* 0.12% HP/с на живой модуль, НО не больше чем от трёх модулей сразу, и
       регенерация «выгорает» через 90 с боя. Раньше у финального босса было
       8 модулей = 0.96% HP/с (174 HP/с при 18 090 HP) при DPS игрока ~240:
       бой превращался в перестрелку в ноль, и сектор 50 не проходил за 286 с
       (замер tests/sweep.js, лог _qa/n72). Игнорировать модули по-прежнему
       дорого, но стагнация полосы HP больше невозможна. */
    var cap=Math.min(3,ph2), burn=G.boss.fightT>90?0:1;
    if(cap&&burn&&G.boss.hp<G.boss.hpMax){
      G.boss.hp=Math.min(G.boss.hpMax,G.boss.hp+G.boss.hpMax*0.0012*cap*dt);
      G.boss.healT=0.4;
    }
    if(!G.boss._burnHint&&G.boss.fightT>90){ G.boss._burnHint=1;
      G._hint(Tr('regen_down'),3.4); }
  }
  // поведение
  for(var j=0;j<G.enemies.length;j++){
    var e=G.enemies[j];
    if(e.spawnT>0){ e.spawnT-=dt; continue; }
    e.hitT=Math.max(0,e.hitT-dt);
    e.a+=e.spin*dt;
    AI._beh(G,e,dt);
    e.x+=e.vx*dt; e.y+=e.vy*dt;
    var w=G.world;
    if(e.static){ continue; }
    if(e.x<e.r){ e.x=e.r; e.vx=Math.abs(e.vx); } if(e.x>w.w-e.r){ e.x=w.w-e.r; e.vx=-Math.abs(e.vx); }
    if(e.y<e.r){ e.y=e.r; e.vy=Math.abs(e.vy); } if(e.y>w.h-e.r){ e.y=w.h-e.r; e.vy=-Math.abs(e.vy); }
  }
};

/* прицельный выстрел: пуля должна быть быстрее корпуса, иначе «просто улетать
   вперёд» превращается в неуязвимость и урон от пуль «не проходит» вовсе */
AI._bs=function(G,e){
  var base=(e&&e.bspd)||(e&&e.def&&e.def.bspd)||320;
  var ms=(G.player&&G.player.maxSpeed)||C.SHIP.maxSpeed;
  return Math.max(base,Math.round(ms*1.08));};

AI._aimShot=function(G,e,ang,spd,dmg,color,spr){
  /* Потолок в 220 пуль раньше срезал самую старую пулю мгновенно: в плотном
     bullet-hell снаряд исчезал прямо в воздухе (визуальный прыжок и нечестное
     уклонение: пуля, которая уже почти попала, вдруг пропадала). Теперь при
     переполнении снимается та пуля, которая дальше всех от игрока, и она
     гаснет за 0.22 с, а не исчезает. */
  var _act=0;
  for(var _k=0;_k<G.ebullets.length;_k++) if(G.ebullets[_k].fade===undefined) _act++;
  if(_act>=220){
    var _px=G.player?G.player.x:0, _py=G.player?G.player.y:0, _far=null, _fd=-1;
    for(var _i=0;_i<G.ebullets.length;_i++){ var _b=G.ebullets[_i];
      if(_b.fade!==undefined) continue;
      var _d=(_b.x-_px)*(_b.x-_px)+(_b.y-_py)*(_b.y-_py);
      if(_d>_fd){ _fd=_d; _far=_b; } }
    if(_far){ _far.fade=1; _far.vx=_far.vy=0; _far.life=Math.min(_far.life,0.22); }
  }
  G.ebullets.push({x:e.x+Math.cos(ang)*(e.r+6),y:e.y+Math.sin(ang)*(e.r+6),
    vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,dmg:dmg,life:3.2,color:color||'#ff8fa3',
    spr:spr||'laser.red',r:6,a:ang,src:e.boss?e.name:('e_'+e.type)});
};

AI._beh=function(G,e,dt){
  var p=G.player, def=e.def;
  if(!p) return;
  /* выводок из разбитого гнезда: разлетается в стороны и сгорает через N с.
     Не атакует игрока — это окно награды, а не наказание за зачистку. */
  if(e.burst){
    e.burst-=dt;
    if(e.burst<=0){ e.alive=false; G._burst(e.x,e.y,7,'#ffd166',150,0.5); return; }
    var bx=e.x-(e.hx||e.x), by=e.y-(e.hy||e.y);
    var bl=U.VLENGTH(bx,by)||1;
    e.vx=U.LERP(e.vx,bx/bl*230,Math.min(1,dt*2.2));
    e.vy=U.LERP(e.vy,by/bl*230,Math.min(1,dt*2.2));
    if(Math.random()<dt*6) G._burst(e.x,e.y,1,'#ffd166',40,0.3);
    return;
  }
  var dx=p.x-e.x, dy=p.y-e.y, dist=U.VLENGTH(dx,dy)||1;
  var toP=Math.atan2(dy,dx);
  var spd=(def.spd||0)*C.lvlMul.spd(G.level||1);
  /* конвой: часть угроз идёт за грузовиком, а не за игроком. Иначе «эскорт»
     проходится в одиночку прицелом, и защищать приходится только себя */
  var cv=G.world&&G.world.convoy;
  e.tgtCv=false;
  if(cv&&!cv.arrived&&cv.down<=0&&def.ai!=='harvest'&&def.ai!=='turret'){
    var cd=U.DIST(e.x,e.y,cv.x,cv.y);
    if(e.diver||(cd<430&&cd<dist*0.85)){
      dx=cv.x-e.x; dy=cv.y-e.y; dist=U.VLENGTH(dx,dy)||1;
      toP=Math.atan2(dy,dx); e.tgtCv=true;
    }
  }
  if(e.boss){ AI._boss(G,e,dt,dist,toP); return; }
  /* диверсант не маневрирует: разворот на грузовик и разгон до упора.
     Игрок читает это по прямой траектории и успевает перехватить */
  if(e.diver&&e.tgtCv){
    e.vx+=Math.cos(toP)*spd*3.0*dt; e.vy+=Math.sin(toP)*spd*3.0*dt;
    AI._limit(e,spd*1.55);
    return;
  }
  switch(def.ai){
    case 'ram': case 'mine':
      var acc=spd*2.2;
      e.vx+=Math.cos(toP)*acc*dt; e.vy+=Math.sin(toP)*acc*dt;
      AI._limit(e,spd*(def.ai==='mine'?1:1.15));
      break;
    case 'shoot':
      var want=(def.range||320)*0.62;
      var push=(dist<want?-1:1);
      e.vx+=Math.cos(toP)*spd*1.6*push*dt; e.vy+=Math.sin(toP)*spd*1.6*push*dt;
      var side=toP+Math.PI/2*e.strafe;
      e.vx+=Math.cos(side)*spd*0.9*dt; e.vy+=Math.sin(side)*spd*0.9*dt;
      if(Math.random()<dt*0.5) e.strafe*=-1;
      AI._limit(e,spd);
      AI._burstFire(G,e,dt,dist,toP);
      break;
    case 'steal':
      if(e.flee>0){ e.flee-=dt; var away=Math.atan2(-dy,-dx);
        e.vx+=Math.cos(away)*spd*2*dt; e.vy+=Math.sin(away)*spd*2*dt; }
      else { e.vx+=Math.cos(toP)*spd*2*dt; e.vy+=Math.sin(toP)*spd*2*dt; }
      AI._limit(e,spd);
      if(e.stole) e.wob=(e.wob||0)+dt*8;
      AI._burstFire(G,e,dt,dist,toP);
      break;
    case 'snipe':
      var want2=(def.range||480)*0.75;
      var push2=(dist<want2?-1:1);
      e.vx+=Math.cos(toP)*spd*1.4*push2*dt; e.vy+=Math.sin(toP)*spd*1.4*push2*dt;
      e.vx+=Math.cos(toP+1.57*e.strafe)*spd*0.7*dt; e.vy+=Math.sin(toP+1.57*e.strafe)*spd*0.7*dt;
      AI._limit(e,spd);
      if(e.tele>0){ e.tele-=dt; e.aimAng=toP;
        if(e.tele<=0){ AI._aimShot(G,e,toP,AI._bs(G,e),e.dmg,'#ffd166','laser.yellow'); A.play('shoot'); } }
      else { e.cool-=dt; if(e.cool<=0 && dist<(def.range||480)){ e.tele=def.tele; e.cool=def.cool; A.play('warn'); } }
      break;
    case 'flock': {
      /* рой: cohesion к матке + расталкивание + перехват игрока вблизи.
         Без расталкивания мелкие слипаются в одно пятно и перестают читаться */
      var fl=e.fl, lead=(fl&&fl.lead&&fl.lead.alive)?fl.lead:null;
      if(!lead){
        e.orphanT=(e.orphanT===undefined?C.SWARM.orphan:e.orphanT)-dt;
        var away=Math.atan2(-dy,-dx)+(Math.random()-0.5)*1.4;
        e.vx+=Math.cos(away)*spd*1.7*dt; e.vy+=Math.sin(away)*spd*1.7*dt;
        AI._limit(e,spd*1.25);
        if(e.orphanT<=0){ e.hp=0; G._killEnemy(e); }
        break;
      }
      /* мелкий украл груз -> несёт добычу к границе сектора; его стоит
         сбить: украденное падает обратно на землю (_killEnemy) */
      if(e.flee>0){ e.flee-=dt; var aw4=Math.atan2(-dy,-dx);
        e.vx+=Math.cos(aw4)*spd*2.2*dt; e.vy+=Math.sin(aw4)*spd*2.2*dt;
        AI._limit(e,spd*1.3); break; }
      /* пока матка бросила рой, мелкий не держит слот — он идёт на игрока */
      var _pr=(lead.press||0)>0;
      var tx=lead.x+e.ox*(_pr?0.22:0.5), ty=lead.y+e.oy*(_pr?0.22:0.5);
      if((dist<C.SWARM.leash && dist<U.DIST(e.x,e.y,tx,ty)) ||
         (_pr && dist<C.SWARM.leash*1.8)){ tx=p.x; ty=p.y; }
      var ax=tx-e.x, ay=ty-e.y, ad=U.VLENGTH(ax,ay)||1;
      e.vx+=ax/ad*spd*2.6*dt; e.vy+=ay/ad*spd*2.6*dt;
      var sep=e.r*3.4, ms=fl.mites||[];
      for(var fi=0;fi<ms.length;fi++){ var o=ms[fi];
        if(o===e||!o.alive) continue;
        var ddx=e.x-o.x, ddy=e.y-o.y, dd2=ddx*ddx+ddy*ddy;
        if(dd2<sep*sep && dd2>4){ var dd=Math.sqrt(dd2);
          e.vx+=ddx/dd*spd*1.5*dt; e.vy+=ddy/dd*spd*1.5*dt; } }
      AI._limit(e,spd);
      break;
    }
    case 'flocklead': {
      /* v2: матка не висит статично в 200 px — она периодически «бросает рой».
         На броске она заходит вплотную, и мелкие идут на игрока, а не в свой
         слот строя. Без этого рой читается как декорация, которая стреляет
         издалека: игрок не понимает, что рой вообще можно «поджать». */
      e.pushT=(e.pushT||0)-dt;
      var pressing=(e.press||0)>0;
      if(e.pushT<=0){ e.pushT=5.5+Math.random()*4; e.press=2.4+Math.random()*1.2;
        if(!e._ann){ e._ann=1; try{ G._hint(Tr('swarm_press'),2.2); }catch(err){_e("js/ai.js:432",err)} } }
      if(pressing) e.press-=dt;
      var want4=(def.range||300)*(pressing?0.34:0.72), push4=(dist<want4?-1:1);
      e.vx+=Math.cos(toP)*spd*1.3*(pressing?2.1:1)*push4*dt;
      e.vy+=Math.sin(toP)*spd*1.3*(pressing?2.1:1)*push4*dt;
      var side4=toP+Math.PI/2*e.strafe;
      e.vx+=Math.cos(side4)*spd*(pressing?0.35:0.75)*dt;
      e.vy+=Math.sin(side4)*spd*(pressing?0.35:0.75)*dt;
      if(Math.random()<dt*(pressing?0.15:0.4)) e.strafe*=-1;
      AI._limit(e,spd*(pressing?1.35:1));
      AI._burstFire(G,e,dt,dist,toP);
      break;
    }
    case 'tank':
      var want3=(def.range||300)*0.7;
      var push3=(dist<want3?-0.6:1);
      e.vx+=Math.cos(toP)*spd*1.4*push3*dt; e.vy+=Math.sin(toP)*spd*1.4*push3*dt;
      AI._limit(e,spd);
      AI._burstFire(G,e,dt,dist,toP,def.spread||0);
      break;
    case 'pod':
      var par=e.parent;
      if(!par||!par.alive){ e.alive=false; G._burst(e.x,e.y,6,'#ffd166',120,0.4); break; }
      e.podA+=(e.podSpd||1)*dt;
      var tx=par.x+Math.cos(e.podA)*e.podR, ty=par.y+Math.sin(e.podA)*e.podR*0.92;
      /* пружина к орбитальной позиции, а не «тяга к точке»: иначе после рывка
         босса модуль отстаёт на 400+ px и перестаёт читаться как часть босса */
      var ex=tx-e.x, ey=ty-e.y, ed=U.VLENGTH(ex,ey);
      if(ed>4){ var rate=Math.min(1,dt*(ed>150?7:2.6));
        e.x+=ex*rate; e.y+=ey*rate; }
      e.vx=ex*2.2; e.vy=ey*2.2;
      if(dist<(def.range||520)){ e.cool-=dt;
        if(e.cool<=0){ e.cool=2.2+Math.random()*1.2;
          AI._aimShot(G,e,toP,AI._bs(G,e),e.dmg,'#ffb347','laser.yellow'); A.play('shoot'); } }
      break;
    case 'harvest':
      AI._miner(G,e,dt,dist,toP,spd);
      break;
    case 'emp':
      AI._siren(G,e,dt,dist,toP,spd);
      break;
    case 'turret':
      e.aimAng=U.ANGerp(e.aimAng||toP,toP,Math.min(1,dt*2.2));
      e.cool-=dt;
      if(e.cool<=0 && dist<(def.range||420)){ e.cool=def.cool;
        AI._aimShot(G,e,e.aimAng||toP,AI._bs(G,e),e.dmg,'#ff8fa3','laser.red'); A.play('shoot'); }
      break;
  }
};
AI._limit=function(e,mx){ var s=U.VLENGTH(e.vx,e.vy); if(s>mx){ e.vx*=mx/s; e.vy*=mx/s; } };

/* ---------------- шахтёр: ворует добычу прямо из сектора ----------------
   Ресурсная цель сектора («добыча») держится на астероидах. Шахтёр выкачивает
   астероид, уносит груз и пытается уйти за границу: игрок теряет часть цели,
   если не собьёт его. Это превращает «много камней» из фона в угрозу. */
AI._miner=function(G,e,dt,dist,toP,spd){
  var def=e.def, w=G.world;
  if(e.fleeT>0){
    var tx=(e.x<w.w*0.5)?34:w.w-34, ty=(e.y<w.h*0.5)?34:w.h-34;
    var aa=Math.atan2(ty-e.y,tx-e.x);
    e.vx+=Math.cos(aa)*spd*2.4*dt; e.vy+=Math.sin(aa)*spd*2.4*dt;
    AI._limit(e,spd*1.75);
    if(e.x<36||e.y<36||e.x>w.w-36||e.y>w.h-36){
      e.alive=false; e.escaped=true;
      G._burst(e.x,e.y,10,'#ffd166',130,0.5);
      G._hint(Tr('miner_gone'),3.0); A.play('error');
    }
    return;
  }
  if(!e.job||!e.job.alive||e.job.hp<=0) e.job=AI._minerPick(G,e);
  if(!e.job){
    var want=250, push=(dist<want?-1:1);
    e.vx+=Math.cos(toP)*spd*1.3*push*dt; e.vy+=Math.sin(toP)*spd*1.3*push*dt;
    e.vx+=Math.cos(toP+1.57*e.strafe)*spd*0.7*dt; e.vy+=Math.sin(toP+1.57*e.strafe)*spd*0.7*dt;
    if(Math.random()<dt*0.5) e.strafe*=-1;
    AI._limit(e,spd);
    return;
  }
  var jx=e.job.x-e.x, jy=e.job.y-e.y, jd=U.VLENGTH(jx,jy)||1;
  if(jd>e.job.r+22){
    e.vx+=Math.cos(Math.atan2(jy,jx))*spd*2.2*dt; e.vy+=Math.sin(Math.atan2(jy,jx))*spd*2.2*dt;
    AI._limit(e,spd*1.2);
  } else {
    e.vx*=0.86; e.vy*=0.86;
    e.job.hp-=def.drill*dt*(1+(G.level-1)*0.05); e.job.hitT=0.2;
    e.drillT=(e.drillT||0)-dt;
    if(e.drillT<=0){ e.drillT=0.24;
      G._burst(e.job.x+(Math.random()-0.5)*e.job.r,e.job.y+(Math.random()-0.5)*e.job.r,2,'#cbbfa8',90,0.3);
      A.play('hit'); }
    if(e.job.hp<=0){
      var ore=Math.max(1,e.job.ore||1);
      e.carried=(e.carried||0)+ore*2; e.stole=e.carried;
      G._minerTake(e.job); e.job=null;
      if(e.carried>=6){ e.fleeT=1; G._hint(Tr('miner_flee'),2.8); A.play('miner'); }
    }
  }
};
AI._minerPick=function(G,e){
  var best=null,bs=1e18,lim=(e.def.range||800); lim=lim*lim;
  for(var i=0;i<G.world.rocks.length;i++){ var r=G.world.rocks[i];
    if(!r.alive||r.hp<=0) continue;
    var d=U.DIST2(r.x,r.y,e.x,e.y); if(d>lim) continue;
    var o=(r.ore||1); var sc=d/(1+o*o);   // ближе к рудным камням, чем к пустым
    if(sc<bs){ bs=sc; best=r; } }
  return best;
};

/* ---------------- ЭМ-буй: глохнет оружие ----------------
   Заставляет двигаться и сбивать приоритеты: стоять в упор и стрелять больше
   нельзя. Telegraph (заряд) обязателен — иначе «непонятно, почему я без оружия». */
AI._siren=function(G,e,dt,dist,toP,spd){
  var def=e.def, keep=C.EMP.keep;
  var push=(dist<keep*0.72?-1:(dist>keep?1:0));
  e.vx+=Math.cos(toP)*spd*1.5*push*dt; e.vy+=Math.sin(toP)*spd*1.5*push*dt;
  e.vx+=Math.cos(toP+1.57*e.strafe)*spd*0.95*dt; e.vy+=Math.sin(toP+1.57*e.strafe)*spd*0.95*dt;
  if(Math.random()<dt*0.4) e.strafe*=-1;
  AI._limit(e,spd);
  if(e.charge>0){
    e.charge-=dt;
    if(e.charge<=0){ G._empPulse(e); e.cool=def.cool+Math.random()*1.6; }
    return;
  }
  e.cool-=dt;
  if(e.cool<=0 && dist<(def.range||340)+200){ e.charge=def.tele; A.play('siren'); }
};
AI._burstFire=function(G,e,dt,dist,toP,spread){
  var def=e.def;
  if(e.burstN>0){
    e.burstT-=dt;
    if(e.burstT<=0){ e.burstN--; e.burstT=0.14;
      AI._aimShot(G,e,toP+(Math.random()-0.5)*(spread||0.12),AI._bs(G,e),e.dmg); A.play('shoot'); }
    return;
  }
  e.cool-=dt;
  if(e.cool<=0 && dist<(def.range||340)*1.15){
    e.cool=def.cool+Math.random()*0.6; e.burstN=def.burst||1; e.burstT=0.05;
  }
};

/* ---------------- босс ---------------- */
AI._boss=function(G,e,dt,dist,toP){
  var b=e.bdef;
  var want=300;
  var push=(dist<want?-1:1);
  e.vx+=Math.cos(toP)*(b.spd*1.5*push)*dt; e.vy+=Math.sin(toP)*(b.spd*1.5*push)*dt;
  e.vx+=Math.cos(toP+1.57*e.strafe)*b.spd*0.8*dt; e.vy+=Math.sin(toP+1.57*e.strafe)*b.spd*0.8*dt;
  if(Math.random()<dt*0.4) e.strafe*=-1;
  if(e.atk!=='dash') AI._limit(e,b.spd);
  e.atkT-=dt;
  if(!e.atk && e.atkT<=0){
    var list=b.atk||['radial'];
    var kind=list[(e.atkI++)%list.length];
    e.atk=kind; e.atkDur=kind==='beam'?2.2:(kind==='dash'?1.1:(kind==='adds'?0.8:1.4));
    e.atkPh=0;
    if(kind==='beam'){ e.beamAng=toP; e.beamOn=false; A.play('warn'); }
    if(kind==='dash'){ e.dashTo=toP; A.play('boost'); }
    if(kind==='adds'){
      /* «подкрепление» босса не должно превращать бой в очередь: если вокруг
         и так тесно, фаза adds просто не спавнит (остальные фазы работают) */
      var _al=0; for(var _q=0;_q<G.enemies.length;_q++) if(G.enemies[_q].alive&&!G.enemies[_q].pod) _al++;
      if(_al<12) for(var i=0;i<3;i++){ var s=AI.spawn(G,U.PICK(AI.pool(G.level,G)),e.x+(Math.random()-0.5)*160,e.y+(Math.random()-0.5)*160); if(s) s.spawnT=0.5; } }
  }
  if(e.atk){
    e.atkDur-=dt; e.atkPh+=dt;
    if(e.atk==='radial'){
      if(e.atkPh>0.35){ e.atkPh=0;
        var n=10+Math.floor(G.level/4);
        for(var q=0;q<n;q++){ var a=e.ph+q/n*U.TAU; AI._aimShot(G,e,a,260,e.dmg*0.7,'#ff8fa3','laser.red'); }
        e.ph+=0.4; A.play('shoot_heavy');
      }
    } else if(e.atk==='spiral'){
      if(e.atkPh>0.08){ e.atkPh=0; e.ph+=0.42;
        AI._aimShot(G,e,e.ph,300,e.dmg*0.6,'#ffd166','laser.yellow');
        AI._aimShot(G,e,e.ph+Math.PI,300,e.dmg*0.6,'#ffd166','laser.yellow');
      }
    } else if(e.atk==='beam'){
      if(e.atkPh<0.9){ e.beamOn=false; }
      else {
        e.beamOn=true; e.beamAng+=dt*1.15*e.strafe;
        e.beamCd=(e.beamCd||0)-dt;
        var d2=AI._lineDist(e.x,e.y,e.beamAng,1000,G.player.x,G.player.y);
        /* 8 — половина ширины нарисованного луча (render._beam, lineWidth 16),
         дальше радиус хитбокса игрока и 4 px запаса */
        if(d2 < 8 + G.player.r*C.SHIP.hitK + 4 && e.beamCd<=0 && !(G.player.inv>0)){ e.beamCd=0.5; G._hurtPlayer(e.dmg,G.player.x,G.player.y,e.boss?e.name:('e_'+e.type)); }
      }
    } else if(e.atk==='dash'){
      if(e.atkPh<0.35){ AI._limit(e,b.spd*0.4); }
      else { e.vx=Math.cos(e.dashTo)*b.spd*4.2; e.vy=Math.sin(e.dashTo)*b.spd*4.2;
        G._burst(e.x,e.y,2,'#ff8fa3',60,0.3); }
    }
    if(e.atkDur<=0){ e.atk=null; e.beamOn=false; e.atkT=1.4+Math.random()*1.2; }
  }
};
AI._lineDist=function(x,y,ang,len,px,py){
  var t=((px-x)*Math.cos(ang)+(py-y)*Math.sin(ang));
  t=U.CLAMP(t,0,len);
  return U.DIST(px,py,x+Math.cos(ang)*t,y+Math.sin(ang)*t);
};

/* ---------------- дневные контракты ---------------- */
AI.contract=function(type,n){
  var save=Game.save; if(!save) return;
  var cs=save.contracts||{};
  for(var id in cs){
    var c=cs[id]; if(c.done) continue;
    if(c.type!==type) continue;
    if(c.type==='combo') c.prog=Math.max(c.prog||0,Math.min(c.goal,n));
    else c.prog=Math.min(c.goal,(c.prog||0)+n);
    if(c.prog>=c.goal && !c.done){
      c.done=true; save.credits+=c.reward; save.stats.contractsDone=(save.stats.contractsDone||0)+1;
      Game._banner(Tr('contract_done')+': +'+c.reward,2.6);
      A.play('jingle_contract');
      try{ window.YSDK.goal('contract_done'); }catch(e){_e("js/ai.js:644",e)}
    }
  }
  window.S.save(save);
};
window.AI=AI;
})();
