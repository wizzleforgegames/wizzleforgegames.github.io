/* config.js — 50 уровней, враги, ресурсы, апгрейды (window.C) */
(function(){
"use strict";
var C = {};

C.LEVELS = 50;

/* ---------- игрок: базовые характеристики ---------- */
C.SHIP = {
  hull: 100, shield: 40, shieldRegen: 7, shieldDelay: 2.4,
  energy: 100, energyRegen: 12,
  /* Отзыв руля. Со старым (620/2.4) корабль выходил на 95% скорости за 1.38 с
     и так же долго останавливался — на телефоне палец не успевает за корпусом
     (жалоба «управление плохое»). Теперь разгон до 95% за 0.58 с, остановка за
     0.55 с, верхняя скорость та же (330). Рывок компенсирован: с возросшим
     трением он проносил бы только 190 px, поэтому dashPow 760 -> 1050 (~260 px). */
  accel: 1400, maxSpeed: 330, drag: 4.5, turn: 9.0,
  r: 15, dashPow: 1050, dashCd: 2.2, dashCost: 22, dashInv: 0.35,
  cargo: 60, tractor: 105, fireCd: 0.30, dmg: 8, bulletSpeed: 620, bullets: 1,
  pickupSpeed: 420, invuln: 1.2,
  /* DS-074: пауза между уроном от КОРПУСОВ врагов. Раньше i-frames не было
     именно у контакта: у каждого врага свой личный cool (0.9-2.2 с), и толпа из
     трёх сплиттеров на 45-м секторе валила игрока за 2.5 с (замер
     _qa/n74/probe45_s1.log: 7 попаданий по 37 урона с t=29.2 по t=31.7, при
     корпусе 340 и щите 200). Пули и камни продолжают бить по своим правилам,
     запрет только на «точение корпусом». */
  bodyInv: 0.55,
  /* DS-074: хитбокс снарядов = hitK * r корпуса, а не r+5. Было 21 px при
     нарисованном корабле 16 px: снаряд «проходил мимо» визуально и всё равно
     бил. На телефоне (390x844, зум 0.7) корпус — 11 px, и попадать по такому
     кораблю с 21-пиксельным хитбоксом — лотерея. 0.8 — стандартная схема
     «хитбокс меньше спрайта»: игрок прощает «не засчитали», но не «прилетело
     ниоткуда». */
  hitK: 0.8,
  /* DS-074: короткие i-frames после ЛЮБОГО попадания. Замер _qa/n74/burst.js
     на 45-м секторе (автопилот, телефон 390x844, 91 с): 39 попаданий, из них
     13 приходят менее чем через 0.45 с после предыдущего — это 27% всего
     входящего урона «залпами» (залп файтера = 2 снаряда, тяжёлого = 3, рой
     клещей = 4). Без паузы на телефоне это читается как «в меня попали восемь
     раз за кадр». До починки урона (см. DS-074, NaN в p.inv) половина урона
     вообще не проходила, и игра казалась мягкой. */
  hitInv: 0.45
};

/* ---------- оружие (открывается покупкой) ---------- */
C.WEAPONS = {
  blaster: {name:'w_blaster', cost:0,    cd:0.30, dmg:8,  speed:620, n:1, spread:0.04, pierce:0, color:'#b6f2ff', spr:'laser.blue',  desc:'w_blaster_d'},
  spread:  {name:'w_spread',  cost:1400, cd:0.42, dmg:4,  speed:540, n:3, spread:0.22, pierce:0, color:'#ffd166', spr:'laser.yellow', desc:'w_spread_d'},
  laser:   {name:'w_laser',   cost:5200, cd:0.70, dmg:18, speed:900, n:1, spread:0.0,  pierce:3, color:'#ff8fa3', spr:'laser.red',   desc:'w_laser_d'},
  missile: {name:'w_missile', cost:14000,cd:0.80, dmg:14, speed:430, n:2, spread:0.5,  pierce:0, homing:2.4, color:'#7fd0ff', spr:'laser.blue2', desc:'w_missile_d'},
};
C.WEAPON_ORDER = ['blaster','spread','laser','missile'];

/* ---------- апгрейды ---------- */
C.UPGRADES = {
  hull:    {max:15, base:120, growth:1.46, per:24, stat:'hullMax',   icon:'shield'},
  shield:  {max:15, base:150, growth:1.46, per:16, stat:'shieldMax', icon:'shield'},
  sregen:  {max:10, base:180, growth:1.48, per:4,  stat:'sregen',    icon:'energy'},
  engine:  {max:12, base:140, growth:1.44, per:38, stat:'accel',     icon:'engine'},
  speed:   {max:11, base:130, growth:1.44, per:17, stat:'maxSpeed',  icon:'boost'},
  dmg:     {max:18, base:130, growth:1.44, per:3,  stat:'dmg',       icon:'gun'},
  firerate:{max:12, base:170, growth:1.46, per:0.018, stat:'fireCd', icon:'fire'},
  tractor: {max:10, base:110, growth:1.42, per:22, stat:'tractor',   icon:'magnet'},
  cargo:   {max:15, base:100, growth:1.40, per:14, stat:'cargo',     icon:'cargo'},
  dash:    {max:8,  base:160, growth:1.48, per:0.16, stat:'dashCd',  icon:'boost'},
  energy:  {max:10, base:150, growth:1.44, per:16, stat:'energyMax', icon:'cell'},
  drone:   {max:3,  base:900, growth:2.2,  per:1,  stat:'drone',     icon:'scan'},
};
C.UPGRADE_ORDER = ['hull','shield','sregen','engine','speed','dmg','firerate','tractor','cargo','dash','energy','drone'];

C.STAT_SHOW = {
  hullMax:   {k:'st_hull',   f:function(v){return String(Math.round(v));}},
  shieldMax: {k:'st_shield', f:function(v){return String(Math.round(v));}},
  sregen:    {k:'st_sregen', f:function(v){return String(Math.round(v));}},
  accel:     {k:'st_accel',  f:function(v){return String(Math.round(v));}},
  maxSpeed:  {k:'st_speed',  f:function(v){return String(Math.round(v));}},
  dmg:       {k:'st_dmg',    f:function(v){return String(Math.round(v));}},
  fireCd:    {k:'st_shots',  f:function(v){return (1/Math.max(0.05,v)).toFixed(1);}},
  tractor:   {k:'st_tractor',f:function(v){return String(Math.round(v));}},
  cargo:     {k:'st_cargo',  f:function(v){return String(Math.round(v));}},
  dashCd:    {k:'st_dash',   f:function(v){return v.toFixed(1)+'s';}},
  energyMax: {k:'st_energy', f:function(v){return String(Math.round(v));}},
  drone:     {k:'st_drone',  f:function(v){return String(Math.round(v));}},
};

C.upgCost = function(key, lvl){
  var u = C.UPGRADES[key]; if(!u) return 0;
  return Math.round(u.base * Math.pow(u.growth, lvl));
};

/* одна формула для боя и магазина */
C.deriveStats = function(save){
  var u = (save && save.upgrades) || {}, S = C.SHIP, d = function(k){ return u[k]||0; };
  var fireCd = Math.max(0.09, S.fireCd - d('firerate')*C.UPGRADES.firerate.per);
  return {
    hullMax:   S.hull + d('hull')*C.UPGRADES.hull.per,
    shieldMax: S.shield + d('shield')*C.UPGRADES.shield.per,
    sregen:    S.shieldRegen + d('sregen')*C.UPGRADES.sregen.per,
    accel:     S.accel + d('engine')*C.UPGRADES.engine.per,
    maxSpeed:  S.maxSpeed + d('speed')*C.UPGRADES.speed.per,
    dmg:       S.dmg + d('dmg')*C.UPGRADES.dmg.per,
    fireCd:    fireCd,
    tractor:   S.tractor + d('tractor')*C.UPGRADES.tractor.per,
    cargo:     S.cargo + d('cargo')*C.UPGRADES.cargo.per,
    dashCd:    Math.max(0.7, S.dashCd - d('dash')*C.UPGRADES.dash.per),
    /* DS-074: здесь не было invuln вовсе. game.js собирает игрока как
       inv: p.invuln -> undefined, а дальше p.inv = Math.max(0, undefined-dt) = NaN.
       Шлюз урона от пуль — p.inv<=0, и NaN такое сравнение всегда отклоняет:
       снаряды врагов и лучи боссов НЕ наносили урон до первой смерти игрока
       (после респавна inv становится числом — и пули «внезапно» начинают бить).
       Все нормы C.PAR_T и замеры баланса сняты с этого сломанного боя. */
    invuln:    S.invuln,
    energyMax: S.energy + d('energy')*C.UPGRADES.energy.per,
    drone:     d('drone'),
    weapons:   (save && save.weapons) || ['blaster'],
    skin:      (save && save.skin) || 'default',
  };
};

/* ---------- ресурсы ---------- */
C.RES = {
  scrap:   {name:'r_scrap',   color:'#9fb2d8', edge:'#d6e2f7', value:4,  r:11, weight:52, spr:['deb.scrap1','deb.scrap2','deb.scrap3','deb.girder1','deb.girder2','deb.hull1']},
  alloy:   {name:'r_alloy',   color:'#57e08c', edge:'#c8ffd4', value:9,  r:12, weight:26, spr:['deb.circuit1','deb.circuit2','deb.panel1','deb.panel2']},
  crystal: {name:'r_crystal', color:'#b388ff', edge:'#e6d4ff', value:18, r:13, weight:14, spr:['deb.crystal1','deb.crystal2','pu.pill_blue']},
  fuel:    {name:'r_fuel',    color:'#ffd166', edge:'#fff0c2', value:30, r:14, weight:6,  spr:['deb.fuel1','deb.fuel2']},
  quantum: {name:'r_quantum', color:'#ff9ff0', edge:'#ffd9f6', value:60, r:15, weight:2,  spr:['deb.quantum1','deb.quantum2','pu.star_gold']},
};
C.RES_ORDER = ['scrap','alloy','crystal','fuel','quantum'];

/* ---------- астероиды (добыча) ---------- */
C.ROCKS = {
  small: {r:16, hp:14, ore:1, spr:['rock.med1','rock.med2','rockbrown.med1','rockbrown.med2']},
  med:   {r:26, hp:34, ore:2, spr:['rock.big1','rock.big2','rockbrown.big1','rockbrown.big2']},
  big:   {r:38, hp:70, ore:4, spr:['rock.big3','rock.big4','rockbrown.big3','rockbrown.big4']},
  ice:   {r:24, hp:26, ore:2, spr:['rock.small1','rock.small2','rock.tiny1','rock.tiny2']},
  ore:   {r:28, hp:48, ore:5, spr:['rock.big1','rock.big3','rockbrown.big3']},
};

/* ---------- враги ---------- */
// hp/dmg — базовые на 1 уровне; дальше множитель C.lvlMul()
C.ENEMIES = {
  drone:   {name:'e_drone', tip:'tip_drone',   hp:16,  dmg:9,  spd:150, r:14, val:8,  spr:['enemyred.1','enemyred.2','ufo.red'],      ai:'ram',    cool:0.9},
  fighter: {name:'e_fighter', tip:'tip_fighter', hp:26,  dmg:7,  spd:120, r:16, val:14, spr:['enemyblue.1','enemyblue.2','enemyblue.3'],ai:'shoot',  cool:1.6, range:340, bspd:370, burst:2},
  raider:  {name:'e_raider', tip:'tip_raider',  hp:34,  dmg:10, spd:190, r:17, val:20, spr:['enemyblack.1','enemyblack.2','enemyblack.3'],ai:'steal',cool:1.0, range:260, bspd:350, burst:1},
  lancer:  {name:'e_lancer', tip:'tip_lancer',  hp:40,  dmg:16, spd:80,  r:18, val:22, spr:['ufo.blue','ufo.green'],                    ai:'snipe',  cool:2.6, range:520, bspd:560, tele:0.9},
  splitter:{name:'e_splitter', tip:'tip_splitter',hp:44,  dmg:10, spd:110, r:22, val:18, spr:['ufo.yellow','ufo.green'],                  ai:'ram',    cool:1.0, split:2},
  heavy:   {name:'e_heavy', tip:'tip_heavy',   hp:120, dmg:18, spd:70,  r:26, val:38, spr:['enemyred.4','enemyred.5','enemyblack.4'],  ai:'tank',   cool:2.2, range:300, bspd:350, burst:3, spread:0.35},
  mine:    {name:'e_mine', tip:'tip_mine',    hp:10,  dmg:30, spd:26,  r:13, val:6,  spr:['mine.1','mine.2'],                         ai:'mine',   cool:0.5, explode:true},
  turret:  {name:'e_turret', tip:'tip_turret',  hp:80,  dmg:14, spd:0,   r:20, val:24, spr:['turret.big','ufo.red'],               ai:'turret', cool:2.0, range:460, bspd:450, burst:1},
  spitter: {name:'e_spitter', tip:'tip_spitter', hp:14,  dmg:8,  spd:170, r:11, val:5,  spr:['enemyred.1','enemyred.3'],                 ai:'shoot',  cool:1.9, range:280, bspd:340, burst:1},
  /* шахтёр: выкачивает астероид и уносит добычу за границу сектора. Пока он
     живёт в кадре, игрок теряет часть ресурсной цели — «прятаться и бить камни»
     больше не выгодно */
  miner:   {name:'e_miner', tip:'tip_miner',   hp:78,  dmg:12, spd:132, r:19, val:46, spr:['enemyblack.5','enemyblack.2'],               ai:'harvest',cool:1.1, drill:34, range:900},
  /* ЭМ-буй: заряжается и бьёт импульсом — оружие игрока глохнет на 1.8 с.
     Заставляет двигаться и приоритизировать цели, а не стоять в упор */
  siren:   {name:'e_siren', tip:'tip_siren',   hp:54,  dmg:13, spd:126, r:17, val:40, spr:['ufo.blue','enemyblue.3'],                   ai:'emp',    cool:5.4, tele:1.05, range:340, bspd:0},
  /* рой: горсть мелких и слабых, но они держатся кучей и слушают одну матку.
     Матка — общая слабая точка: без неё рой рассыпается и гибнет сам. Одиночные
     мелкие враги не страшны, страшна связка, поэтому рой бьют по голове, а не
     по хвостам. Это меняет задачу боя на «разобрать связку» вместо «отстреливать
     по одному» — чего не давал ни один из предыдущих типов угроз. */
  mite:    {name:'e_mite', tip:'tip_mite',    hp:9,   dmg:5,  spd:238, r:9,  val:3,  spr:['enemyred.1','enemyred.2','enemyred.3'], ai:'flock', cool:0.7},
  hive:    {name:'e_hive', tip:'tip_hive',    hp:74,  dmg:11, spd:152, r:19, val:36, spr:['ufo.yellow','ufo.green'],               ai:'flocklead', cool:1.6, range:300, bspd:360, burst:1},
};
/* параметры ЭМ-импульса: радиус, время глушения, сколько энергии сжигает */
/* сколько врагов и ИИ реально в игре — нужно, чтобы документация и тесты
   ссылались на фактические числа, а не на «9 типов врагов» из плана годичной
   давности */
C.ENEMY_N = Object.keys(C.ENEMIES).length;
C.AI_N = Object.keys((function(){ var o={}; for(var k in C.ENEMIES) o[C.ENEMIES[k].ai]=1; return o; })()).length;
C.EMP = {r:250, lock:1.8, energy:26, keep:300};
/* рой приходит ВОЛНОЙ, а не по одному: матка + горсть мелких. Интервал и размер
   растут с уровнем; метка региона — swarm. Раньше 4-го сектора не пускаем: там
   ещё нет ни трактора, ни нормального оружия */
C.SWARM = {first:5, steal:4, gap:function(L){ return Math.max(15, 33-L*0.32); },
  n:function(L){ return Math.min(11, 5+Math.round(L*0.13)); },
  orphan:2.4, leash:300};
// кто в какой мере появляется
C.LVL_POOLS = [
  ['drone','fighter'],
  ['drone','fighter','mine'],
  ['drone','fighter','raider','mine'],
  ['drone','fighter','raider','lancer','mine','miner'],
  ['fighter','raider','lancer','splitter','mine','miner'],
  ['raider','lancer','splitter','heavy','turret','miner','siren'],
  ['fighter','lancer','splitter','heavy','turret','mine','miner','siren'],
  ['drone','raider','lancer','splitter','heavy','turret','miner','siren'],
  ['fighter','raider','lancer','heavy','turret','mine','splitter','miner','siren'],
  ['raider','lancer','splitter','heavy','turret','fighter','miner','siren'],
];
C.lvlMul = { hp:function(L){ return 1 + (L-1)*0.14 + Math.pow(Math.max(0,L-20),1.2)*0.015; },
              dmg:function(L){ return 1 + (L-1)*0.062; },
              val:function(L){ return 1 + (L-1)*0.05; },
              /* Раньше скорость вражеской пули не росла вовсе: 300-420 px/с против
                 330 px/с корпуса (и до 594 с апгрейдом «скорость»). Игрок улетал
                 вперёд, пуля его не догоняла — «урон от пуль не проходит».
                 Теперь скорость растёт вместе с сектором. */
              bspd:function(L){ return 1 + (L-1)*0.012; },
              /* скорость врагов тоже обязана расти, иначе на 40-м секторе к ним
                 можно подъезжать пешком */
              spd:function(L){ return 1 + (L-1)*0.008; } };

/* ---------- боссы (каждый 5-й уровень) ---------- */
C.BOSSES = [
  {name:'b_mother',   spr:'boss.1', hp:520,  dmg:20, r:52, spd:95,  val:220, atk:['radial','dash'],
   color:'#ff5c72', cor:{n:6,kind:'spike',r:1.25,sp:0.5}, pods:[['enemyred.1',0.95,26,1.1,4]]},
  {name:'b_warden',   spr:'boss.2', hp:900,  dmg:24, r:56, spd:80,  val:320, atk:['radial','beam','adds'],
   color:'#4fd1ff', cor:{n:4,kind:'plate',r:1.30,sp:-0.3}, pods:[['turret.big',1.05,34,0.7,3]]},
  {name:'b_hive',     spr:'boss.1', hp:1400, dmg:26, r:58, spd:110, val:430, atk:['spiral','dash','adds'],
   color:'#ffd166', cor:{n:8,kind:'orbit',r:1.35,sp:0.9}, pods:[['ufo.yellow',1.0,22,1.9,6]]},
  {name:'b_lancer',   spr:'boss.2', hp:2100, dmg:30, r:60, spd:90,  val:560, atk:['beam','snipe','radial'],
   color:'#b388ff', cor:{n:6,kind:'cross',r:1.15,sp:0.35}, pods:[['ufo.blue',1.1,26,1.3,4]]},
  {name:'b_titan',    spr:'boss.1', hp:3000, dmg:34, r:66, spd:75,  val:720, atk:['radial','beam','dash','adds'],
   color:'#ff9a5c', cor:{n:3,kind:'plate',r:1.45,sp:0.25}, pods:[['enemyred.5',1.05,40,0.5,2],['enemyred.1',1.35,20,1.6,4]]},
  {name:'b_void',     spr:'boss.2', hp:4200, dmg:38, r:68, spd:120, val:900, atk:['spiral','beam','dash','adds'],
   color:'#8f8fff', cor:{n:5,kind:'fan',r:1.30,sp:-0.6}, pods:[['enemyblack.3',1.0,28,1.4,5]]},
  {name:'b_storm',    spr:'boss.1', hp:5600, dmg:42, r:70, spd:100, val:1100,atk:['radial','spiral','beam','dash'],
   color:'#8fe8ff', cor:{n:4,kind:'arc',r:1.40,sp:0.8}, pods:[['ufo.green',1.05,26,1.7,4],['prop.dish',1.4,34,0.4,2]]},
  {name:'b_devourer', spr:'boss.2', hp:7400, dmg:46, r:74, spd:115, val:1350,atk:['dash','beam','adds','spiral'],
   color:'#ff9ff0', cor:{n:7,kind:'spike',r:1.20,sp:-0.9}, pods:[['enemyblack.1',1.0,24,2.1,6]]},
  {name:'b_colossus', spr:'boss.1', hp:8800, dmg:50, r:78, spd:85,  val:1650,atk:['radial','beam','dash','adds','spiral'],
   color:'#57e08c', cor:{n:6,kind:'hex',r:1.30,sp:0.2}, pods:[['prop.relay',1.1,40,0.6,3],['enemyred.4',1.4,26,1.2,4]]},
  {name:'b_singular', spr:'boss.2', hp:10800,dmg:52, r:84, spd:130, val:2200,atk:['spiral','radial','beam','dash','adds'],
   color:'#ffffff', cor:{n:12,kind:'ring',r:1.45,sp:0.6}, pods:[['ufo.red',1.0,22,2.4,8]]},
];

/* ---------- регионы (10 тем по 5 уровней) ---------- */
C.REGIONS = [
  {name:'rg_orbit',   bg:'#070b16', neb:'rgba(90,150,255,0.10)',  planet:{i:'03',r:0.55}, rocks:['small','med','big'],    tint:'#7fb0ff', mod:{rocks:1.0}},
  {name:'rg_belt',    bg:'#0b0a14', neb:'rgba(255,170,90,0.09)',  planet:{i:'04',r:0.42}, rocks:['small','med','ore'],    tint:'#ffb35c', mod:{rocks:1.45,ore:1.25,swarm:1}},
  {name:'rg_ice',     bg:'#06101a', neb:'rgba(120,230,255,0.10)', planet:{i:'08',r:0.5},  rocks:['ice','small','med'],    tint:'#8fe8ff', mod:{drift:1.8,rocks:1.15,ore:1.15}},
  {name:'rg_ruins',   bg:'#0a0810', neb:'rgba(180,120,255,0.10)', planet:{i:'06',r:0.46}, rocks:['med','big','ore'],      tint:'#c9a0ff', mod:{wrecks:2.4,props:1.8,turrets:2,swarm:1}},
  {name:'rg_storm',   bg:'#100a12', neb:'rgba(255,90,140,0.11)',  planet:{i:'02',r:0.6},  rocks:['small','med','big'],    tint:'#ff7a9c', mod:{storm:1.6,rocks:0.9}},
  {name:'rg_core',    bg:'#12080a', neb:'rgba(255,120,60,0.13)',  planet:{i:'09',r:0.62}, rocks:['med','ore','big'],      tint:'#ff9a5c', mod:{heat:1,elites:0.05,spawn:1.35,swarm:1}},
  {name:'rg_deep',    bg:'#05070f', neb:'rgba(80,255,200,0.08)',  planet:{i:'00',r:0.4},  rocks:['big','med','ice'],      tint:'#7fffd4', mod:{dark:1,elites:0.09,rocks:0.75,caches:1.5}},
  {name:'rg_ring',    bg:'#0a0a18', neb:'rgba(255,220,120,0.10)', planet:{i:'01',r:0.5},  rocks:['med','ore','big'],      tint:'#ffe08a', mod:{caches:2.2,rocks:1.1}},
  {name:'rg_anomaly', bg:'#0d0616', neb:'rgba(255,110,255,0.12)', planet:{i:'07',r:0.52}, rocks:['ice','ore','big'],      tint:'#ff9ff0', mod:{pull:2,rocks:0.9,elites:0.05,swarm:1}},
  {name:'rg_edge',    bg:'#04050c', neb:'rgba(150,180,255,0.14)', planet:{i:'05',r:0.7},  rocks:['big','ore','med'],      tint:'#cfe0ff', mod:{storm:1,elites:0.08,spawn:1.25,heat:0.5,swarm:1}},
];

/* Шанс элитного врага. До DS-074 был не ограничен сверху: на L45 в rg_edge
   это 0.06+45*0.0025+0.08 = 0.25, а в испытании дня «элита» (elites:0.42) — до
   0.59. Элитный враг — это x3.1 HP, x1.35 урона и x1.32 радиуса (ai.js:spawn),
   то есть при трети элитных врагов плотность входящего огня удваивается. Замер
   DS-073 (_qa/n73/boss2_s1..3.log): 45-й сектор автопилот проигрывал 2 раза из
   3, и смерти шли от обычных e_splitter/e_raider, а не от босса. Кап держим
   раздельным: в кампании/дозоре/охоте — 0.20 (иначе сектор превращается в
   стену танков), в испытании дня — 0.45 (там элита и есть условие). */
C.ELITE_CAP = 0.20;
C.ELITE_CAP_CHAL = 0.45;
C.eliteChance = function(L, world){
  var mod = (world && world.region && world.region.mod) || {};
  var v = 0.06 + L*0.0025 + (mod.elites || 0);
  return Math.min(world && world.chal ? C.ELITE_CAP_CHAL : C.ELITE_CAP, v);
};

/* ---------- уровень: параметры генерации ---------- */
/* Уровень. Для кампании L=1..50. Для «Бесконечного дозора» L>50: регион и босс
   идут по кругу (сектор 51 = сектор 1 по составу, но с выросшими множителями),
   а цели сектора намеренно ограничены сверху, чтобы забег не превращался в марафон:
   по бенчмаркам длинная сессия держится не «длинным сектором», а связкой секторов. */
C.level = function(L){
  L = Math.max(1, L|0);
  var cyc = (L-1)%C.LEVELS;
  var rg = Math.min(9, Math.floor(cyc/5));
  var t = (L-1)/(C.LEVELS-1);
  var boss = (L % 5 === 0);
  /* для бесконечного дозора размер/цели берутся из позиции в цикле, а не из
     номера сектора: иначе 51-й сектор сразу оказывается картой 3700x2900 с
     37 убийствами, и «ещё один заход» превращается в марафон */
  var gL = (L<=C.LEVELS) ? L : (((L-1)%C.LEVELS)+1 + 6*Math.floor((L-1)/C.LEVELS));
  var w = Math.round(2200 + (gL-1)*30);
  var h = Math.round(1700 + (gL-1)*24);
  var kills = Math.min(40, Math.round(6 + (gL-1)*0.62 + (boss?3:0)));
  // добыча: по замерам автопилота (130-200 ед. на L10-20) цель = ~30% того, что реально
  // собирается по пути, иначе «добыча» не является второй осью забега
  var ore   = Math.min(180, Math.round(20 + (gL-1)*2.9));
  // плотность задаётся на площадь, а не на номер уровня: на любом экране
  // в поле зрения должно быть ~11 астероидов (замер по скринам 390x844 и 1280x800)
  var area  = w*h;
  var rocks = Math.round(area/42000);
  var live  = Math.min(24, Math.round(7 + (L-1)*0.36));
  var out   = (area > 4.0e6) ? 2 : 1;
  var wrecks= Math.max(2, Math.round(area/300000));
  var caches= Math.max(1, Math.round((1+(boss?1:0)+(L>12?1:0))*(C.REGIONS[rg].mod.caches||1)));
  return {L:L, rg:rg, boss:boss, w:w, h:h, area:area, kills:kills, ore:ore, rocks:rocks, live:live,
          outposts:out, wrecks:wrecks, caches:caches,
          region:C.REGIONS[rg], bossIdx:Math.floor(cyc/5),
          par: C.parFor(L, gL, C.missionFor(L))};
};
/* ---------- норма времени сектора (par) ----------
   Раньше par = 40 + L*0.6 (+бонус босса) — одна кривая на все четыре типа
   сектора. Замер tests/sweep.js all (50 секторов автопилотом, 0 поражений,
   0 смертей) показал: норма завышена в 1.5-4.3 раза и по-разному для разных
   типов (sprint/purge проходятся за 0.4 нормы, escort за 0.64). Из-за этого
   вторая звезда и бонус-цель «уложиться в время» доставались автоматически.
   Теперь par — медиана автопилота, умноженная на 1.35, отдельно для каждого
   типа сектора. Множитель 1.35, а не 1.0: par — это порог второй звезды
   (play.js:_stars даёт её при time < par), и равняться медиане значит оставить
   половину игроков со одной звездой.
   C.PAR_T — таблица по 50 секторам кампании. Переснята в DS-073 прогоном
   tests/sweep.js all на ТРЁХ затравках (SEED=1..3, каждый сектор на свежей
   загрузке страницы, профиль корабля пересобирается под сектор):
   _qa/n73/fin4_s1..3.log, а боссовые сектора ещё раз после правки потока
   спавна — _qa/n73/boss2_s1..3.log; сборка таблицы — _qa/n73/apply_par.js.
   Прежняя таблица (DS-072) была снята с одного прогона без затравки и с
   «заражением» секторов внутри одной страницы.
   C.PAR_FIT — сглаженные кривые того же замера для секторов, где тип подменён
   (испытание дня, охота, бесконечный дозор). */
C.PAR_T = [54,74,65,47,99,61,31,31,46,112,28,38,49,32,97,41,45,36,65,154,42,34,57,49,190,36,57,49,36,167,81,43,36,68,352,43,38,85,45,281,39,80,47,38,360,73,47,39,84,346];
C.PAR_FIT = {clear:[117.5,4.050], purge:[31.1,1.195], escort:[40.5,0.270], sprint:[27,0.284]};
C.parFor = function(L, gL, mission){
  var cyc = ((L-1)%C.LEVELS)+1;
  var v;
  var cap = 150;
  if(L<=C.LEVELS*3 && C.missionFor(cyc)===mission){ v = C.PAR_T[cyc-1]; cap = 360; }
  else { var f = C.PAR_FIT[mission] || C.PAR_FIT.clear; v = f[0] + f[1]*gL; }
  /* DS-073: потолок 150 с обрезал норму боссовых секторов L35/L40 — автопилот
     тратит на них 175 и 241 с (медиана затравленных прогонов,
     _qa/n73/fin4_s*.log + _qa/n73/boss2_s*.log), то есть не успевал взять
     вторую звезду даже при идеальной игре. Для секторов кампании потолок поднят
     DS-074: потолок поднят ещё раз, 240 -> 360 с. После починки урона
     (снаряды и лучи боссов начали бить) боссовые сектора у автопилота на трёх
     затравках занимают 208-469 с (L40 208, L35 261, L50 256, L45 469), и при
     потолке 240 вторая звезда на них была недостижима даже у «медианного»
     игрока: par получался ниже 1.3x замера, то есть норма врала.
     Для охоты/дозора/испытания дня (кривые PAR_FIT) остаётся 150 с:
     там сектор конечный и четырёхминутная норма не нужна. */
  return Math.max(26, Math.min(cap, Math.round(v)));
};
C.levelName = function(L){ var r=C.REGIONS[Math.min(9,Math.floor(((L-1)%C.LEVELS)/5))]; return r ? (window.strings[window.curLang]||window.strings.ru)[r.name] : ''; };
/* короткая «легенда» региона: одна строка на первый сектор региона. Это не сюжет,
   а причина чувствовать движение по 50 секторам и повод вернуться за следующим регионом */
C.RG_LOG = ['rglog_0','rglog_1','rglog_2','rglog_3','rglog_4','rglog_5','rglog_6','rglog_7','rglog_8','rglog_9'];

/* Нарратив по секторам: 50 строк кампании + 10 строк боссов.
   Строка сектора — первая подсказка после названия региона: игрок должен
   понимать, куда он летит, а не только сколько врагов убить. */
C.SEC_LOG = (function(){ var a=[]; for(var i=0;i<50;i++) a.push('seclog_'+i); return a; })();
C.BOSS_LOG = (function(){ var a=[]; for(var i=0;i<10;i++) a.push('bosslog_'+i); return a; })();

/* ---------- бонус-цель на сектор: третья звезда и причина переиграть ----------
   Выбор детерминирован по уровню, поэтому «что за цель в секторе 17» известно заранее,
   а прогресс честный: игрок видит её в HUD с самого начала забега. */
C.BONUS = [
  {id:'rocks',   n:function(L,d){ return Math.round(10+L*0.5); }},
  {id:'combo',   n:function(L,d){ return Math.min(9, 4+Math.floor(L/7)); }},
  {id:'caches',  n:function(L,d){ return Math.min(2, d.caches); }},
  {id:'wrecks',  n:function(L,d){ return Math.min(3, d.wrecks); }},
  {id:'raiders', n:function(L,d){ return (C.LVL_POOLS[Math.min(9,d.rg)].indexOf('raider')>=0)?3:0; }},
  {id:'elite',   n:function(L,d){ return L<10?1:2; }},
  {id:'cargo',   n:function(L,d){ return Math.round(C.SHIP.cargo*0.7); }},
  /* 0.72, а не 0.85: par теперь плотнее к реальному времени сектора, и старая
     доля делала «быструю» цель подарком (замер: медиана t/par = 0.55) */
  {id:'fast',    n:function(L,d){ return Math.round(d.par*0.72); }},
  {id:'nodeath', n:function(L,d){ return 1; }},
];
C.bonusFor = function(L){
  var d = C.level(L), pool = C.BONUS.filter(function(b){ var n=b.n(L,d); return n>0; });
  /* в гонке «уложиться в время» — уже и так условие миссии: третья звезда
     превратилась бы в дубль */
  if(C.missionFor(L)==='sprint') pool = pool.filter(function(b){ return b.id!=='fast'; });
  if(!pool.length) return null;
  var h = (L*2654435761 ^ 0x9E3779B9) >>> 0; h = (h ^ (h>>13))*1274126177>>>0;
  var b = pool[(h>>>7) % pool.length];
  return {id:b.id, n:b.n(L,d)};
};

/* ---------- рейд дня: вторая точка входа в тот же день ----------
   Не по часам, а от собственной сессии игрока: первый за день сектор открывает
   таймер, через 4 часа включается ×2 на один сектор. Конвой — 2.5 часа, рейд —
   4 часа: таймеры разнесены, у игрока две разные причины вернуться в одни сутки.
   Работает и для утренних, и для вечерних заходов (в отличие от окна 17:00-24:00). */
C.RAID = {gap:4*3600*1000, mult:2};

/* ---------- усиления (выпадают из элиты, боссов и иногда из рядовых) ----------
   Нужны, чтобы в забеге появлялся выбор «рискнуть ради бонуса или нет», и чтобы
   слабый игрок в первых секторах имел шанс выжить (прямая работа над D1). */
C.PU = {
  repair: {name:'pu_repair', desc:'pu_repair_d', spr:'pu.pill_blue',       color:'#57e08c', dur:0},
  shield: {name:'pu_shield', desc:'pu_shield_d', spr:'pu.powerupBlue_star',color:'#4fd1ff', dur:8},
  over:   {name:'pu_over',   desc:'pu_over_d',   spr:'pu.powerupBlue_bolt',color:'#ffd166', dur:10},
  magnet: {name:'pu_magnet', desc:'pu_magnet_d', spr:'pu.star_silver',     color:'#b388ff', dur:14}
};
C.PU_ORDER = ['repair','shield','over','magnet'];
C.PU_CHANCE = 0.035;          // с рядового врага
C.PU_W = {repair:34, shield:24, over:22, magnet:20};

/* ---------- дозор-модули: роглайт-слой внутри цепочки секторов ----------
   Тайник в секторе = выбор одного модуля, который действует до конца цепочки
   секторов (пока не потеряешь корабль в последней попытке). Без этого слоя игрок
   проходит 50 секторов с одними и теми же характеристиками: рост силы есть только
   в метe (кредиты/ангар), а между «зашёл — вышел» ничего не накапливается.
   Модули — это и сборки (выбор), и причина сделать «ещё один сектор». */
C.MODS = [
  {id:'dmg',    name:'md_dmg',    desc:'md_dmg_d',    rar:1, w:14, spr:'laser.red',          v:0.22},
  {id:'rate',   name:'md_rate',   desc:'md_rate_d',   rar:1, w:14, spr:'pu.powerupBlue_bolt',v:0.18},
  {id:'magnet', name:'md_magnet', desc:'md_magnet_d', rar:1, w:12, spr:'deb.magnet1',        v:0.5},
  {id:'greed',  name:'md_greed',  desc:'md_greed_d',  rar:1, w:12, spr:'pu.star_gold',       v:0.3},
  {id:'aegis',  name:'md_aegis',  desc:'md_aegis_d',  rar:1, w:12, spr:'fx.shield',          v:0.6},
  {id:'swift',  name:'md_swift',  desc:'md_swift_d',  rar:1, w:12, spr:'fx.speed',           v:0.12},
  {id:'pierce', name:'md_pierce', desc:'md_pierce_d', rar:2, w:9,  spr:'laser.blue',         v:2},
  {id:'crit',   name:'md_crit',   desc:'md_crit_d',   rar:2, w:9,  spr:'pu.star_silver',     v:0.18},
  {id:'boom',   name:'md_boom',   desc:'md_boom_d',   rar:2, w:9,  spr:'fx.spark2',          v:1},
  {id:'thorn',  name:'md_thorn',  desc:'md_thorn_d',  rar:2, w:8,  spr:'mine.1',             v:1},
  {id:'life',   name:'md_life',   desc:'md_life_d',   rar:2, w:8,  spr:'pu.pill_blue',       v:0.25},
  {id:'drone',  name:'md_drone',  desc:'md_drone_d',  rar:3, w:6,  spr:'prop.solar_blue',    v:1},
];
C.MOD_BY = {}; C.MODS.forEach(function(m){ C.MOD_BY[m.id]=m; });
C.MOD_RAR = {1:'#9fb2d8', 2:'#4fd1ff', 3:'#ffd166'};
C.MOD_MAX = 8;
C.MOD_SKIP = function(L){ return Math.round(60+L*18); };

/* ---------- «Охота на боссов»: второй режим после кампании ----------
   10 боссов подряд (сектора 5,10,...,50), обычная зачистка урезана до 4 целей,
   добыча не нужна. Смысл: боссы после DS-052 реально разные (модули, состав,
   ритм), и это единственный контент, который можно пройти «спринтом».
   Смерть = конец охоты; рекорд — сколько боссов подряд. */
C.HUNT = {from:5, step:5, count:10, kills:4, reward:5200};

/* ---------- «Бесконечный дозор»: что делать после 50 секторов ----------
   Кампания заканчивается, а привычка — нет. Бесконечный режим даёт причину
   возвращаться и после финала: один забег до смерти, секторы по кругу,
   локальный рекорд. Смерть = конец забега (lives не восстанавливаются). */
C.ENDLESS = {from:51};
/* лидерборды Яндекса: имена таблиц настраиваются в консоли площадки.
   Обёртка в ysdk.js есть (lbSet/lbEnabled), но вызовов не было — таблиц нет. */
C.LB = {levels:'levels', endless:'endless', hunt:'hunt'};

/* ---------- скины ---------- */
C.SKINS = {
  default:{name:'sk_default', spr:'ship.blue',   color:'#e8eefc', cost:0},
  gold:   {name:'sk_gold',    spr:'ship.orange', color:'#f2c14e', cost:800},
  red:    {name:'sk_red',     spr:'ship.red',    color:'#e5556a', cost:800},
  green:  {name:'sk_green',   spr:'ship.green',  color:'#57e08c', cost:1500},
  void:   {name:'sk_void',    spr:'ship.void',   color:'#b388ff', cost:3000},
  /* не покупается за кредиты: только за пройденную «Охоту на боссов».
     Кредитов к концу игры всегда в избытке, а редкая вещь должна требовать
     конкретного подвига, иначе ангар не даёт причины возвращаться */
  hunter: {name:'sk_hunter',  spr:'ship.gold',   color:'#ffd166', accent:'#fff1c2', cost:0, req:'hunt'},
};

/* ---------- достижения ---------- */
C.ACHIEVEMENTS = [
  {id:'lvl1',   stat:'levels',   goal:1,   reward:60,  icon:'ship.blue'},
  {id:'lvl5',   stat:'levels',   goal:5,   reward:200, icon:'ship.orange'},
  {id:'lvl10',  stat:'levels',   goal:10,  reward:400, icon:'station.base'},
  {id:'lvl25',  stat:'levels',   goal:25,  reward:1200,icon:'prop.derelict'},
  {id:'lvl40',  stat:'levels',   goal:40,  reward:2500,icon:'prop.relay'},
  {id:'lvl50',  stat:'levels',   goal:50,  reward:5000,icon:'pu.star_gold'},
  {id:'kill50', stat:'kills',    goal:50,  reward:80,  icon:'enemyred.1'},
  {id:'kill500',stat:'kills',    goal:500, reward:300, icon:'enemyred.4'},
  {id:'kill3k', stat:'kills',    goal:3000,reward:900, icon:'enemyblack.4'},
  {id:'boss1',  stat:'bosses',   goal:1,   reward:250, icon:'boss.1'},
  {id:'boss5',  stat:'bosses',   goal:5,   reward:800, icon:'boss.2'},
  {id:'boss10', stat:'bosses',   goal:10,  reward:2500,icon:'ufo.red'},
  {id:'ore500', stat:'ore',      goal:500, reward:150, icon:'deb.scrap1'},
  {id:'ore5k',  stat:'ore',      goal:5000,reward:600, icon:'deb.crystal1'},
  {id:'ore25k', stat:'ore',      goal:25000,reward:1800,icon:'deb.quantum1'},
  {id:'cred10k',stat:'earned',   goal:10000, reward:300, icon:'pu.star_silver'},
  {id:'cred100k',stat:'earned',  goal:100000,reward:1200,icon:'pu.star_gold'},
  {id:'upg10',  stat:'upg',      goal:10,  reward:200, icon:'pu.powerupBlue_bolt'},
  {id:'upg40',  stat:'upg',      goal:40,  reward:700, icon:'fx.shield2'},
  {id:'combo8', stat:'combo',    goal:8,   reward:200, icon:'pu.star_silver'},
  {id:'combo15',stat:'combo',    goal:15,  reward:600, icon:'pu.star_gold'},
  {id:'noDeath5',stat:'flawless',goal:5,   reward:500, icon:'fx.shield1'},
  {id:'steal10',stat:'raiders',  goal:10,  reward:250, icon:'enemyblack.1'},
  {id:'drones3',stat:'drone',    goal:3,   reward:600, icon:'prop.solar_blue'},
  {id:'time3h', stat:'time',     goal:10800,reward:600, icon:'deb.circuit2'},
  {id:'codex5', stat:'codex',    goal:5,   reward:200, icon:'ufo.blue'},
  {id:'codexall',stat:'codex',   goal:9,   reward:800, icon:'boss.2'},
  {id:'daily5', stat:'contracts',goal:5,   reward:400, icon:'prop.dish'},
  {id:'cache8', stat:'caches',   goal:8,   reward:300, icon:'prop.relay'},
  {id:'cache40',stat:'caches',   goal:40,  reward:900, icon:'prop.dome'},
  {id:'beacon3',stat:'beacons',  goal:3,    reward:200, icon:'prop.dish'},
  {id:'beacon12',stat:'beacons', goal:12,   reward:700, icon:'prop.derelict'},
  {id:'hunt3',  stat:'pirates',  goal:3,    reward:250, icon:'enemyblack.2'},
  {id:'hunt12', stat:'pirates',  goal:12,   reward:800, icon:'enemyblack.4'},
  {id:'pod25',  stat:'pods',    goal:25,   reward:600, icon:'turret.big'},
  {id:'pod70',  stat:'pods',    goal:70,   reward:1400,icon:'ufo.red'},
  {id:'miner12',stat:'miners',  goal:12,   reward:450, icon:'enemyblack.5'},
  {id:'miner40',stat:'miners',  goal:40,   reward:1100,icon:'prop.relay'},
  {id:'siren15',stat:'sirens',  goal:15,   reward:500, icon:'ufo.blue'},
  {id:'nest15', stat:'nests',    goal:15,   reward:400, icon:'ufo.yellow'},
  {id:'nest60', stat:'nests',    goal:60,   reward:1200,icon:'ufo.green'},
  {id:'esc10',  stat:'escorts',  goal:10,   reward:450, icon:'prop.station_yellow'},
  {id:'esc30',  stat:'escorts',  goal:30,   reward:1300,icon:'station.base'},
  {id:'spr8',   stat:'sprints',  goal:8,    reward:400, icon:'flame.blue2'},
  {id:'spr25',  stat:'sprints',  goal:25,   reward:1100,icon:'pu.powerupBlue_bolt'},
  {id:'swarm12',stat:'swarms',   goal:12,   reward:500, icon:'ufo.yellow'},
  {id:'swarm40',stat:'swarms',   goal:40,   reward:1300,icon:'ufo.green'},
  {id:'mite150',stat:'mites',    goal:150,  reward:400, icon:'enemyred.1'},
  {id:'bhunt1', stat:'hunts',    goal:1,    reward:1500,icon:'boss.1'},
  {id:'bhunt3', stat:'hunts',    goal:3,    reward:3500,icon:'boss.2'},
];

/* ---------- контракты (ежедневные) ---------- */
C.CONTRACTS = [
  {id:'kill',   goal:[15,30,50],   reward:[220,420,700],  name:'c_kill'},
  {id:'ore',    goal:[40,90,150],  reward:[200,400,650],  name:'c_ore'},
  {id:'combo',  goal:[6,9,13],     reward:[250,450,750],  name:'c_combo'},
  {id:'sell',   goal:[2,4,7],      reward:[200,380,600],  name:'c_sell'},
  {id:'boss',   goal:[1,1,2],      reward:[400,700,1100], name:'c_boss'},
  {id:'lvl',    goal:[2,4,6],      reward:[260,480,800],  name:'c_lvl'},
];

/* ---------- события сектора: то, что происходит прямо во время забега ---------- */
C.EVENT_AT = [38, 108];                 // секунды, когда игра пытается запустить событие
C.EVENT_CHANCE = function(L){ return Math.min(0.9, 0.4 + L*0.012); };
C.EVENTS = {
  beacon:{ name:'ev_beacon', desc:'ev_beacon_d', ttl:38, val:function(L){ return 140+26*L; } },
  pirate:{ name:'ev_pirate', desc:'ev_pirate_d', ttl:48, val:function(L){ return 200+30*L; } },
};

/* ---------- испытание дня: один сектор на сутки, сид от даты ----------
   Даёт причину зайти «на 3 минуты» и на следующий день, и после 50 секторов
   кампания не заканчивается: испытание всегда своё. */
C.CHALS = [
  {id:'drones', pool:['drone','spitter','fighter'], rocks:0.8,  name:'chal_drones', desc:'chal_drones_d'},
  {id:'belt',   rocks:2.0, ore:1.35,                              name:'chal_belt',   desc:'chal_belt_d'},
  {id:'elite',  elites:0.42, rocks:0.9,                           name:'chal_elite',  desc:'chal_elite_d'},
  {id:'storm',  storm:2.4, rocks:1.1,                             name:'chal_storm',  desc:'chal_storm_d'},
  {id:'dark',   dark:1, caches:2.6, spawn:1.25,                   name:'chal_dark',   desc:'chal_dark_d'},
];
C.chalFor = function(dayNum){
  var L = 6 + (dayNum % 45);
  var c = C.CHALS[dayNum % C.CHALS.length];
  return {L:L, c:c, seed:(dayNum*2654435761 ^ 0x51ED2701)>>>0, reward:Math.round(500+L*45)};
};

/* ---------- прочее ---------- */
/* Плотность задаётся на ВИДИМЫЙ ЭКРАН, а не на номер уровня: игрок на телефоне
   390x844 и на мониторе 1280x800 должен видеть примерно одинаковое количество
   объектов. Замеры до правки: в кадре телефона 7-8 астероидов, на десктопе 26. */
C.DENSITY = { rocks:12, wrecks:1.4, props:2.4 };
C.SAVE_VERSION = 3;
C.COMBO_WINDOW = 3.2;      // сек между убийствами, чтобы комбо не упало
C.SELL_TAX = 0;            // станция берёт всё
C.SELL_RANGE = 70;
C.DEATH_KEEP = 0.6;        // доля кредитов при проигрыше
/* Бонус за секторы подряд: медианная сессия в казуалке 3.3 мин, то есть 2-3
   сектора. Платим именно за «ещё один заход» внутри текущей сессии. */
C.chainBonus = function(n){ return Math.max(0, Math.min(600, 120*((n|0)-1))); };
/* Ящик за каждые 3 сектора подряд: «ещё один заход» должен быть виден заранее,
   иначе цепочка превращается в абстрактную цифру. */
C.CHEST_EVERY = 3;
C.chestReward = function(L){ return Math.round(250+L*35); };
/* ---------- типы секторов: разный «что делать», а не только «кто мешает» ----------
   50 секторов сливаются в один, если везде один и тот же цикл «убей N, накопай N».
   Тип сектора детерминирован: игрок видит его заранее (карта секторов, баннер,
   HUD) и планирует заход, а не получает сюрприз.
     clear  — обычный цикл: зачистка + добыча (обучение, босс-сектора, один
              сектор на регион — знакомая опора посреди разнообразия);
     purge  — гнёзда: они сами производят врагов, цель — выжечь все гнёзда;
     escort — конвой: тихоходный грузовик идёт через сектор, его надо довести;
     sprint — гонка: портал открыт сразу, за спиной идёт штормовой фронт. */
C.MISSIONS = {
  clear:  {name:'ms_clear',  desc:'ms_clear_d',  icon:'\u2694'},
  purge:  {name:'ms_purge',  desc:'ms_purge_d',  icon:'\u2b21'},
  escort: {name:'ms_escort', desc:'ms_escort_d', icon:'\u2b31'},
  sprint: {name:'ms_sprint', desc:'ms_sprint_d', icon:'\u23f1'},
};
C.MISSION_ROT = ['purge','escort','sprint'];
C.missionFor = function(L,opts){
  opts=opts||{};
  if(opts.hunt||opts.chal) return 'clear';
  if(L<=3) return 'clear';                    // обучение: только привычный цикл
  var cyc=(L-1)%C.LEVELS, i=0,k;
  if(cyc%5===4) return 'clear';               // босс-сектор: у него свой ритм
  /* позиция считаем среди НЕбосс-секторов цикла: тогда типы идут строго
     чередующейся цепочкой и в кампании, и в бесконечном дозоре. Считали
     позицию в самом цикле — на L51+ подряд вставало четыре «гнезда» кряду */
  for(k=0;k<cyc;k++) if(k%5!==4) i++;
  return C.MISSION_ROT[i%C.MISSION_ROT.length];
};
/* параметры миссии под сектор: сколько гнёзд, какой конвой, какой фронт */
C.missionData = function(L,m,d){
  /* прочность гнезд меряем не «как у мини-босса», а как долю от общего HP
     сектора: иначе зачистка гнёзд выходит в 2-3 нормы по времени (замер
     автопилота на L17: 142 с при норме 50 с) */
  if(m==='purge') return {nests:(L<14?2:(L<30?3:4)),
    /* с 10-го сектора прочность гнёзд растёт чуть быстрее множителя уровня:
       замер автопилота (sw58_purge_before) давал 11-31 с при норме 47-65 с,
       то есть «зачистка гнёзд» на средних секторах превращалась в 15-секундный
       переезд. Ранние сектора оставляем быстрыми — там короткая цепочка и есть
       цель (4-8 секторов за сессию по бенчмарку) */
    nestHp:Math.round(180*C.lvlMul.hp(L)*(L<10?1:(1+(L-9)*0.035))),
    ore:Math.round(d.ore*0.5)};
  if(m==='escort') return {wp:3,
    convoyHp:Math.round((300+L*36)*(1+(L-1)*0.05)),
    convoySpd:Math.round(78+Math.min(30,L*0.7)), ore:Math.round(d.ore*0.45)};
  if(m==='sprint'){
    /* трасса: 4-5 колец зигзагом. Замер автопилота на 3 кольцах по прямой —
       5-9 с на сектор, это не гонка, а переезд. Кольца поперёк оси бега
       удваивают путь и заставляют выбирать линию, а не жать вперёд. */
    return {ore:0, checks:(L<14?4:5), par:Math.max(26,d.par),
      pay:Math.round(200+L*26)}; }
  return {ore:d.ore};
};
C.NEST = {r:34, spr:['ufo.yellow','ufo.green','ufo.red'], int:7.5, cap:1, color:'#ffd166',
  /* «взбесившееся» гнездо: если по нему не били N секунд, оно начинает
     рожать чаще и выбрасывает волну. Замер автопилота: purge-сектора
     проходились за 17-33 с при норме 59-69 с — гнёзда убивали слишком легко,
     и сектор «зачистка гнёзд» превращался в охоту за баффами */
  rage:13, rageInt:3.4, wave:3, suppress:2.2, rageColor:'#ff5c72',
  /* гнёзда v2: разбитое гнездо выбрасывает выводок. Мелкие разлетаются от
     гнезда и живут 7 с: это окно награды («успел сбить — твои кредиты»),
     а не ещё одна волна, которая тянет сектор. Без этого «зачистка гнёзд»
     заканчивается одним большим взрывом и ничем больше. */
  burst:4, burstLife:7.0, burstType:'drone', burstHp:0.55, burstVal:1.4};
C.RING_BOOST = {t:3.2, k:1.22};
/* гонка v2: кольца-ворота не стоят на месте, а ездят поперёк трассы.
   Первое кольцо всегда неподвижно (обучающее), дальние ездят быстрее.
   Амплитуда клампится 190 единицами: на 390x844 (обзор 542 единицы)
   кольцо, уехавшее на 400, просто не влезает в кадр. */
C.RING_MOVE = {from:9, amp:0.055, ampMax:190, per0:9.0, per1:5.5, r:52};
C.CONVOY = {r:30, spr:'prop.station_yellow', dmg:7, range:250, cool:1.4, repair:9, color:'#8fe8ff'};
C.FRONT = {color:'#ff5c72', spd0:0.38, spd1:0.50, dmg0:4, dmg1:0.4, tick:0.5,
  stretch:1.8, amp:0.30};

if (typeof module !== "undefined" && module.exports) module.exports = C;
window.C = C;
})();
