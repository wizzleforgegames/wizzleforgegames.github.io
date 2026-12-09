/* game.js — ядро: открытый мир, камера за игроком, бой, добыча, 50 уровней */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, I=window.I, WORLD=window.WORLD;
function Tr(k,d){ var L=window.strings[window.curLang]||window.strings.ru; return (L&&L[k]!==undefined)?L[k]:(d!==undefined?d:k); }
window.Tr=Tr;

var Game={
  state:'menu', canvas:null, ctx:null, dpr:1, SW:0, SH:0, zoom:1,
  save:null, level:1, world:null, t:0,
  player:null, cam:{x:0,y:0,zoom:1,sx:0,sy:0,shake:0},
  enemies:[], bullets:[], ebullets:[], pickups:[], parts:[], texts:[],
  objective:{kills:0,killsNeed:0,ore:0,oreNeed:0,done:false},
  combo:0, comboT:0, lives:3, runCredits:0, runOre:0, runKills:0, deaths:0,
  gate:null, paused:false, time:0, hitstop:0, last:0, raf:0, running:false,
  banner:'', bannerT:0, hint:'', hintT:0, toastQ:[], event:null, evT:[],
  mods:[], modOffer:null,

  init:function(canvas,save){
    this.canvas=canvas; this.ctx=canvas.getContext('2d');
    this.save=save||window.S.default();
    A.preload(); this.resize(); I.init(canvas);
    this.running=true; this.last=U.now();
    var self=this;
    function loop(t){
      if(!self.running) return;
      var dt=(t-self.last)/1000; self.last=t;
      window._gt=(window._gt||0)+Math.min(dt,0.25);
      try{ var _st=self._steps(dt); for(var _i=0;_i<_st.length;_i++) self.step(_st[_i]); self.render(); }
      catch(err){ self._errs=(self._errs||0)+1; if(self._errs<4) console.error('frame',err); }
      self.raf=requestAnimationFrame(loop);
    }
    self.raf=requestAnimationFrame(loop);
  },

  /* Разбивка кадра на подшаги. Раньше dt просто резался до 0.05 с: на слабом
     телефоне (<20 fps) игра уходила в slow-mo — физика не догоняла реальное
     время, и весь тач-баланс, замеренный на 60 fps, переставал соответствовать
     тому, во что реально играет человек. Теперь время идёт честно, а коллизии
     становятся только точнее (подшаг меньше = меньше туннелирования). Догонять
     больше 0.25 с (таб-аут) и больше 3 подшагов за кадр незачем: ниже ~12 fps
     это уже не лаг, а слайдшоу, и там замедление честное и сознательное. */
  _steps:function(dt){
    if(!(dt>0)) return [0.016];
    if(dt>0.25) dt=0.25;
    var n=Math.min(3, Math.max(1, Math.ceil(dt/0.034)));
    var out=[]; for(var i=0;i<n;i++) out.push(dt/n);
    return out;
  },

  resize:function(){
    var sw=Math.max(240,window.innerWidth||960), sh=Math.max(240,window.innerHeight||640);
    try{ if(window.visualViewport&&window.visualViewport.height) sh=Math.max(sh,Math.round(window.visualViewport.height)); }catch(e){_e("js/game.js:53",e)}
    var dpr=window.devicePixelRatio||1, maxPx=4.2e6;
    if(sw*sh*dpr*dpr>maxPx) dpr=Math.sqrt(maxPx/(sw*sh));
    dpr=Math.max(1,Math.min(2,dpr));
    this.SW=sw; this.SH=sh; this.dpr=dpr;
    /* нижняя граница зума: на телефоне 390 px при 0.82 в кадр влезало всего
       475 мировых единиц — враг появлялся в 230 px от корабля и долетал за
       секунду, игрок не успевал среагировать. 0.72 даёт 542 единицы. */
    /* Зум раньше был мёртв: _zbase звали на window.G, а живёт он на Game,
       и try/catch глотал ошибку -> cam.zoom всегда 1.0. Из-за этого телефон
       390x844 видел 390x844 мировых единиц, а монитор 1280x800 — 1280x800,
       то есть на телефоне обзор в 3.3 раза меньше и враг прилетает за 0.8 с.
       Теперь зум считается по площади кадра: планшет и монитор видят ~1.0M
       единиц, телефон — 0.67M (дальше уменьшать нельзя, корабль станет точкой). */
    this.zoom=U.CLAMP(Math.sqrt(sw*sh)/1000,0.70,1.25);
    this.cam.zoom=this.zoom;
    try{ (window.G.Game||window.G)._zbase(this.zoom); }catch(e){_e("js/game.js:69",e)}
    this.canvas.width=Math.max(120,Math.floor(sw*dpr));
    this.canvas.height=Math.max(120,Math.floor(sh*dpr));
    this.canvas.style.width=sw+'px'; this.canvas.style.height=sh+'px';
    var rs=document.documentElement.style;
    rs.setProperty('--cvl','0px'); rs.setProperty('--cvr','0px');
    rs.setProperty('--cvt','0px'); rs.setProperty('--cvb','0px');
    I.R=Math.max(56,Math.min(84,Math.min(sw,sh)*0.115)); I.DEAD=I.R*0.16;
  },

  viewW:function(){ return this.SW/this.cam.zoom; },
  viewH:function(){ return this.SH/this.cam.zoom; },
  toWorld:function(sx,sy){ return {x:this.cam.x+(sx-this.SW/2)/this.cam.zoom, y:this.cam.y+(sy-this.SH/2)/this.cam.zoom}; },
  toScreen:function(x,y){ return {x:(x-this.cam.x)*this.cam.zoom+this.SW/2, y:(y-this.cam.y)*this.cam.zoom+this.SH/2}; },

  /* ---------- запуск уровня ---------- */
  startLevel:function(L,opts){
    opts=opts||{}; this._startOpts=opts;
    /* 50 секторов кампании + «Бесконечный дозор» (L>50, сектора идут по кругу)
       + «Охота на боссов» (5,10,...,50 подряд, зачистка урезана) */
    this.endless=!!opts.endless; this.hunt=!!opts.hunt;
    L=U.CLAMP(L|0,1,this.endless?9999:C.LEVELS);
    this.level=L;
    var d=C.level(L);
    var seed=opts.seed||((this.save.seed||0)+L*131+Math.floor(Math.random()*1e6));
    this.chal=opts.chal||null; this._chalWin=0;
    /* тип сектора: разная цель забега, а не только разный состав врагов */
    this.mission=this.hunt?'clear':C.missionFor(L,opts);
    this.mdat=C.missionData(L,this.mission,d);
    this.par=(this.mission==='sprint')?this.mdat.par:d.par;
    this.world=WORLD.build(L,seed,this.chal,this.mission);
    this.enemies=[]; this.bullets=[]; this.ebullets=[]; this.pickups=[]; this.parts=[]; this.texts=[];
    this.gate=null; this.boss=null; this._doubled=false; this._revivedUsed=false; this.lastDeathSrc=null; this.deathBy={}; this._seen={}; this._seenN={};
    this.time=0; this.combo=0; this.comboT=0; this.lives=3; this.deaths=0;
    this.empRings=[];
    this.event=null; this.evT=C.EVENT_AT.slice();
    /* флаги «сделано в этом секторе»: без сброса турели ставились только в первом
       секторе сессии, а страховочный спавн босса не работал после рестарта */
    this._turretsPlaced=false; this._bossPending=false; this._fullHint=false; this._seen={}; this._seenN={};
    this._diverHint=false;
    this._stickHintDone=false; this._frDone=false; this._chest=0;
    this.runCredits=0; this.runOre=0; this.runKills=0; this.hitstop=0;
    this._autoTg=null;
    this.objective={kind:this.mission,
      kills:0,killsNeed:(this.hunt?C.HUNT.kills:(this.mission==='clear'?d.kills:0)),
      ore:0,oreNeed:(this.hunt?0:(this.mdat.ore||0)),done:false,
      nests:0,nestsNeed:(this.world.nests||[]).length,
      checks:0,checksNeed:(this.world.checks||[]).length};
    /* гонка: портал открыт с первой секунды, цель — добежать до него */
    if(this.mission==='sprint'&&this.world.gate0){
      /* портал есть сразу, но закрыт, пока не пройдены кольца-чекпоинты:
         иначе гонка заканчивается за 9 секунд и шторм догонять не успевает */
      this.gate={x:this.world.gate0.x,y:this.world.gate0.y,t:0,closed:true};
      this.objective.done=true;
    }
    this.spawnT=1.2; this.resT=6; this._alarmT=0;
    var st=this.world.outposts[0];
    var p=C.deriveStats(this.save);
    /* дозор-модули: живут всю цепочку секторов, обнуляются вместе с цепочкой.
       Часть эффектов правит стартовые характеристики, остальное читается на ходу. */
    if(!this.chain) this.mods=[];
    var mL=this._mv('life'), mD=this._mv('drone');
    if(mL) p.hullMax=Math.round(p.hullMax*(1+mL));
    if(mD) p.drone=Math.min(4,p.drone+mD);
    this.player={
      x:U.CLAMP(st.x+215,60,this.world.w-60),y:U.CLAMP(st.y,60,this.world.h-60),vx:0,vy:0,angle:0,r:16,
      hull:p.hullMax,hullMax:p.hullMax,shield:p.shieldMax,shieldMax:p.shieldMax,
      buff:{shield:0,over:0,magnet:0},dmgDirs:[],
      energy:p.energyMax,energyMax:p.energyMax,sregen:p.sregen,sregenBase:p.sregen,shieldT:0,
      accel:p.accel,maxSpeed:p.maxSpeed,dmg:p.dmg,fireCd:p.fireCd,tractor:p.tractor,
      cargo:0,cargoMax:p.cargo,dashCd:p.dashCd,dashT:0,inv:p.invuln,lockT:0,jamT:0,
      wpn:(this.save.weapons||['blaster'])[0], fireT:0, dead:false, respawnT:0,
      drone:p.drone, droneA:0, hitT:0, trail:0,
    };
    // бонус-цель сектора (третья звезда) известна с самого начала забега
    this.bonus=C.bonusFor(L);
    if(this.bonus){ this.bonus.prog=0;
      if(this.bonus.id==='cargo') this.bonus.n=Math.round(this.player.cargoMax*0.7); }
    this._bonusDone=false; this._newRec=false;
    // обучение прямо в секторе 1: четыре задачи с наградой, без отдельных экранов
    this.tut=(L===1&&!this.save.tutDone)?{i:0,rew:[40,40,60,80],started:false}:null;
    /* в первом секторе игрок и так занят обучением: «уложиться в 0.7 par» или
       «без потерь» он выиграть не успевает, и третья звезда превращается в мусор */
    if(this.tut){ this.bonus={id:'rocks',n:6,prog:0}; }
    this._tutTarget=null;
    this.cam.x=this.player.x; this.cam.y=this.player.y; this.cam.shake=0;
    this.state='playing'; this.paused=false;
    document.body.classList.add('playing');
    if(window.UI) window.UI.hideOverlay();
    this.save.stats.runs=(this.save.stats.runs||0)+1;
    this._banner((this.endless?Tr('endless_word')+' · ':'')+Tr('lvl_word')+' '+L+' — '+(C.levelName(L)||'')+
    ((this.mission&&this.mission!=='clear')?(' · '+C.MISSIONS[this.mission].icon+' '+Tr('ms_'+this.mission)):''),2.4);
    this._hintQ=[];
    /* подсказка, поставленная ещё на экране результата, должна дожить до
       старта сектора: _hintQ на старте обнуляется */
    if(this._pendHint&&this._pendHint.length) this._hintQ=this._pendHint.splice(0);
  this._hint((I.usingTouch()||I.capable())?Tr('hint_touch2'):Tr('hint_pc2'),4.2);
  /* цель миссии звучит сразу: игрок должен знать, что от него хотят, до того
     как начнёт стрелять во всё подряд */
  /* звуковая подпись типа сектора: игрок слышит, ЧТО за сектор, ещё до того,
     как прочитал баннер (согласованность звука = impact feel) */
  try{ if(this.mission&&this.mission!=='clear') A.play('ms_'+this.mission); }catch(e){_e("js/game.js:170",e)}
  if(this.mission&&this.mission!=='clear'&&!this.chal){
    this._hintQ.push([Tr('ms_'+this.mission+'_d').replace('N',this._missionN()),5.4]);
  }
  var hz=_hazard(d);
  if(hz) this._hintQ.push([Tr(hz),4.5]);
  if(d.boss) this._hintQ.push([Tr('boss_incoming'),4.0]);
  if(this.chal){ this._banner(Tr('chal_word')+': '+Tr(this.chal.name),2.6);
    this._hintQ.push([Tr(this.chal.desc),5.0]); }

  if(this.bonus) this._hintQ.push([Tr('bonus_s')+': '+Tr('b_'+this.bonus.id).replace('N',this.bonus.n),5.0]);
    /* «легенда» региона: первая строка на первом секторе региона. 50 секторов
       должны читаться как путь по карте, а не как 50 одинаковых арен */
    if(!this.chal && !this.endless && L>1 && (L-1)%5===0){
      try{ this._hintQ.unshift([Tr(C.RG_LOG[Math.min(9,Math.floor(((L-1)%C.LEVELS)/5))]),5.0]); }catch(e){_e("js/game.js:184",e)}
    }
    /* строка самого сектора — после строки региона, перед подсказкой миссии */
    if(!this.chal && !this.endless && C.SEC_LOG && C.SEC_LOG[L-1]){
      try{
        var _sl=Tr(C.SEC_LOG[L-1]);
        if((L-1)%5===0) this._hintQ.push([_sl,4.6]); else this._hintQ.unshift([_sl,4.6]);
      }catch(e){_e("js/game.js:seclog",e)}
    }
    A.setTrack(d.boss?'music_boss':'music_sector');
    /* музыка по типу сектора: гонка звучит быстрее и злее, конвой — медленнее
       и глуше, зачистка гнёзд — чуть плотнее */
    A.musMode(d.boss?'boss':(this.mission||'clear'));
    try{ window.YSDK.goal('level_'+L+'_start'); }catch(e){_e("js/game.js:197",e)}
  this._adGate=(this._adGate||0)+1;
  },

  /* ---------- подсказки/баннеры ---------- */
  /* ---------- дозор-модули (роглайт-слой цепочки) ---------- */
  _mv:function(id){ var m=this.mods, s=0; if(!m) return 0;
    for(var i=0;i<m.length;i++){ if(m[i]!==id) continue; var d=C.MOD_BY[m[i]]; if(d) s+=d.v; } return s; },
  _hasMod:function(id){ var m=this.mods||[]; for(var i=0;i<m.length;i++) if(m[i]===id) return true; return false; },
  _banner:function(t,d){ this.banner=t; this.bannerT=d||2; },
  _nextHint:function(){
    // во время обучения очередь общих подсказок молчит: шаг обучения важнее
    if(this.tut||this.hintT>0||!this._hintQ||!this._hintQ.length) return;
    /* DS-070: unshift([строка],5.4) вставлял в очередь не только подсказку, но и
       число 5.4 отдельным элементом — на первом секторе каждого региона (L6, L11,
       L16...) через пару секунд по центру экрана висело слово «undefined»
       (замер _qa/n70/txt2.js: hud.js:356 fillText('undefined')). Защита: в очередь
       попадают только пары [текст, длительность]. */
    var h=this._hintQ.shift();
    if(!h||!h.length) return;
    if(typeof h[0]!=='string'||!h[0]) return;
    this._hint(h[0],h[1]);
  },
  _hint:function(t,d){ this.hint=t; this.hintT=d||3; },
  /* Всплывающие числа на телефоне превращались в кашу (40 штук на экране):
     держим не больше ~14 и склеиваем одинаковые рядом в одну строку «-9 x3». */
  _text:function(x,y,s,col,big){
    for(var i=this.texts.length-1;i>=0&&i>=this.texts.length-8;i--){ var q=this.texts[i];
      if(q.k===s&&q.c===col&&Math.abs(q.x-x)<70&&Math.abs(q.y-y)<46){
        q.n=(q.n||1)+1; q.s=s+' \u00d7'+q.n; q.x=(q.x+x)/2; q.y=(q.y+y)/2-7;
        q.t=Math.max(q.t,1.0); return; } }
    /* страховка: подпись с undefined/NaN игрок видит как баг управления */
    if((''+s).indexOf('undefined')>=0||(''+s).indexOf('NaN')>=0) return;
    while(this.texts.length>14) this.texts.shift();
    this.texts.push({x:x,y:y,s:s,k:s,n:1,c:col||'#fff',t:1.0,big:!!big}); },
  _soft:function(){ return !!(this.save&&this.save.soft); },
  _shake:function(v){ if(this.save&&this.save.shake===false) return;
    if(this._soft()) v*=0.3; this.cam.shake=Math.min(26,this.cam.shake+v); },
  setLang:function(l){ window.curLang=l; },
  _burst:function(x,y,n,col,spd,life,spr){
    if(this._soft()) n=Math.max(1,Math.round(n*0.5));   // «мягкие эффекты»: меньше частиц
    for(var i=0;i<n;i++){
      if(this.parts.length>420) break;
      var a=Math.random()*U.TAU, s=spd*(0.35+Math.random()*0.8);
      this.parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:life*(0.6+Math.random()*0.7),
        t0:life,col:col||'#ffd166',r:1.5+Math.random()*2.5,rot:Math.random()*6.28,spr:spr||null});
    }
  },
};
function _hazard(defs){
  var m=defs.region.mod||{};
  if(m.pull) return 'haz_pull';
  if(m.storm) return 'haz_storm';
  if(m.heat) return 'haz_heat';
  if(m.dark) return 'haz_dark';
  if(m.wrecks) return 'haz_ruins';
  if(m.drift) return 'haz_ice';
  if(m.rocks>1.3) return 'haz_belt';
  if(m.caches>1.5) return 'haz_ring';
  return '';
}
window.G.Game=Game;
})();
