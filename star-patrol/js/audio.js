/* audio.js — звуки из CC0-семплов (Kenney «Sci-Fi/Interface/Impact/Digital Audio», OpenGameArt)
   с фолбэком на Web Audio-синтез, если файл не загрузился. */
(function(){
"use strict";
var SRC={
  click:'assets/audio/click.ogg',        select:'assets/audio/select.ogg',
  back:'assets/audio/back.ogg',          open:'assets/audio/open.ogg',
  tick:'assets/audio/tick.ogg',          confirm:'assets/audio/confirm.ogg',
  error:'assets/audio/error.ogg',        warn:'assets/audio/warn.ogg',
  collect:'assets/audio/collect.ogg',    collect_rare:'assets/audio/collect_rare.ogg',
  combo:'assets/audio/combo.ogg',        boost:'assets/audio/boost.ogg',
  magnet:'assets/audio/magnet.ogg',      dock:'assets/audio/dock.ogg',
  shoot:'assets/audio/shoot.ogg',        shoot_heavy:'assets/audio/shoot_heavy.ogg',
  hit:'assets/audio/hit.ogg',            hit_heavy:'assets/audio/hit_heavy.ogg',
  explode:'assets/audio/explode.ogg',    explode_big:'assets/audio/explode_big.ogg',
  hurt:'assets/audio/hurt.ogg',          shield:'assets/audio/shield.ogg',
  jingle_win:'assets/audio/jingle_win.ogg',       jingle_lose:'assets/audio/jingle_lose.ogg',
  jingle_contract:'assets/audio/jingle_contract.ogg',
  /* ЭМ-импульс: отдельного файла нет — берём восходящий «magnet», он ближе всех
     по характеру; отдельный 404 в консоли на витрине Яндекса не нужен */
  emp:'assets/audio/magnet.ogg',
  /* Подписи событий: у новых звуков нет своего CC0-файла, поэтому SRC=null —
     _mk не создаёт <audio> (не будет 404 на витрине), а play() сразу уходит
     в SYNTH. Это дёшево и даёт различимый тембр вместо общего warn(). */
  alarm:null, gate_open:null, siren:null, diver:null, swarm:null, storm:null, miner:null,
  steal:null, ms_purge:null, ms_escort:null, ms_sprint:null, nest_rage:null, raid_ready:null, cargo_full:null,
  engine:'assets/audio/engine.ogg',      ambience:'assets/audio/ambience.ogg',
  music_menu:'assets/audio/music_menu.ogg', music_sector:'assets/audio/music_sector.ogg',
  music_boss:'assets/audio/music_boss.ogg'
};
/* [размер пула, громкость, мин. интервал мс, зациклить] */
var CFG={
  click:[2,0.30,45,0],   select:[2,0.26,45,0],  back:[2,0.30,70,0],
  open:[2,0.34,90,0],    tick:[2,0.26,45,0],    confirm:[2,0.42,110,0],
  error:[2,0.34,140,0],  warn:[2,0.34,260,0],
  collect:[4,0.42,45,0], collect_rare:[3,0.40,90,0], combo:[3,0.30,140,0],
  boost:[2,0.40,260,0],  magnet:[2,0.30,300,0], dock:[2,0.42,400,0],
  shoot:[4,0.16,55,0],   shoot_heavy:[3,0.22,120,0],
  hit:[4,0.22,55,0],     hit_heavy:[3,0.26,90,0],
  explode:[3,0.34,90,0], explode_big:[2,0.45,350,0],
  hurt:[3,0.38,180,0],   shield:[2,0.30,240,0],  emp:[2,0.34,320,0],
  jingle_win:[1,0.5,0,0], jingle_lose:[1,0.5,0,0], jingle_contract:[1,0.45,0,0],
  alarm:[1,0.40,600,0], gate_open:[1,0.42,500,0], siren:[1,0.34,900,0],
  diver:[2,0.30,300,0], swarm:[1,0.26,900,0], storm:[2,0.30,420,0], miner:[2,0.26,700,0],
  steal:[2,0.30,260,0], ms_purge:[1,0.40,0,0], ms_escort:[1,0.40,0,0],
  ms_sprint:[1,0.40,0,0], nest_rage:[1,0.34,700,0], raid_ready:[1,0.42,0,0],
  cargo_full:[1,0.30,900,0],
  engine:[1,0.30,0,1],   ambience:[1,0.16,0,1]
};
var SYNTH={
  click:function(){A.tone(520,0.05,'square',0.10,700);},
  select:function(){A.tone(660,0.04,'square',0.08,820);},
  back:function(){A.tone(430,0.06,'square',0.10,300);},
  open:function(){A.tone(380,0.09,'triangle',0.12,620);},
  tick:function(){A.tone(880,0.03,'square',0.08,900);},
  confirm:function(){A.tone(660,0.09,'triangle',0.16,990);},
  error:function(){A.tone(200,0.14,'sawtooth',0.14,120);},
  warn:function(){A.tone(440,0.15,'sawtooth',0.16,440);},
  collect:function(){A.tone(620,0.09,'triangle',0.18,900);},
  collect_rare:function(){A.tone(760,0.14,'triangle',0.18,1300);},
  combo:function(){A.tone(700,0.08,'triangle',0.14,1100);},
  boost:function(){A.tone(300,0.18,'square',0.16,760);},
  magnet:function(){A.tone(500,0.16,'sine',0.14,900);},
  dock:function(){A.tone(240,0.2,'triangle',0.16,420);},
  shoot:function(){A.tone(900,0.06,'square',0.10,300);},
  shoot_heavy:function(){A.tone(700,0.09,'square',0.14,220);},
  hit:function(){A.tone(220,0.09,'sawtooth',0.14,120);},
  hit_heavy:function(){A.tone(180,0.12,'sawtooth',0.16,90);},
  explode:function(){A.tone(140,0.3,'sawtooth',0.20,60);A.noise(0.25,0.22);},
  explode_big:function(){A.tone(90,0.5,'sawtooth',0.24,40);A.noise(0.4,0.28);},
  hurt:function(){A.tone(300,0.18,'square',0.22,120);},
  shield:function(){A.tone(520,0.16,'sine',0.14,300);},
  jingle_win:function(){[523,659,784,1046].forEach(function(f,i){setTimeout(function(){A.tone(f,0.25,'triangle',0.18);},i*130);});},
  jingle_lose:function(){[440,330,262,196].forEach(function(f,i){setTimeout(function(){A.tone(f,0.3,'sawtooth',0.16);},i*160);});},
  emp:function(){A.tone(1400,0.30,'sawtooth',0.16,160);A.noise(0.16,0.12);},
  jingle_contract:function(){[659,880].forEach(function(f,i){setTimeout(function(){A.tone(f,0.18,'triangle',0.16);},i*110);});},
  /* --- подписи событий: у каждого события свой ритм, чтобы игрок слышал
     «что именно» произошло, не поднимая глаз на HUD --- */
  alarm:function(){[880,660,880].forEach(function(f,i){setTimeout(function(){A.tone(f,0.10,'square',0.15);},i*130);});},
  gate_open:function(){[392,523,659,784].forEach(function(f,i){setTimeout(function(){A.tone(f,0.20,'triangle',0.15);},i*90);});},
  siren:function(){[1046,1046,1046,0,784,784].forEach(function(f,i){
      if(!f)return; setTimeout(function(){A.tone(f,0.13,'sine',0.13);},i*150);});},
  diver:function(){A.tone(1200,0.07,'square',0.12,420);setTimeout(function(){A.tone(1000,0.07,'square',0.11,360);},90);},
  swarm:function(){for(var i=0;i<7;i++) setTimeout(function(){A.tone(180+((i*37)%60),0.05,'sawtooth',0.07);},i*55);},
  storm:function(){A.tone(70,0.42,'sawtooth',0.16,48);A.noise(0.34,0.14);},
  miner:function(){A.tone(150,0.22,'square',0.10,210);setTimeout(function(){A.tone(210,0.16,'square',0.09,150);},120)},
  /* DS-070: «согласованность звука» — по исследованию impact feel (arXiv
     2208.06155) одна из трёх вещей, которые сильнее всего портят ощущение боя.
     У миссий, кражи груза и ярости гнезда был общий warn() — игрок не слышал,
     ЧТО именно произошло, не глядя на экран. Теперь у события свой тембр. */
  steal:function(){A.tone(880,0.10,'sine',0.14,320);setTimeout(function(){A.tone(560,0.12,'sine',0.12,240);},80);},
  cargo_full:function(){[784,988].forEach(function(f,i){setTimeout(function(){A.tone(f,0.12,'triangle',0.14);},i*90);});},
  nest_rage:function(){A.tone(120,0.34,'sawtooth',0.16,300);A.noise(0.2,0.10);},
  raid_ready:function(){[440,587,880].forEach(function(f,i){setTimeout(function(){A.tone(f,0.22,'triangle',0.16);},i*120);});},
  ms_purge:function(){[330,262,330,392].forEach(function(f,i){setTimeout(function(){A.tone(f,0.16,'square',0.13);},i*100);});},
  ms_escort:function(){[392,523,440,523].forEach(function(f,i){setTimeout(function(){A.tone(f,0.20,'triangle',0.14);},i*130);});},
  ms_sprint:function(){[660,880,1100].forEach(function(f,i){setTimeout(function(){A.tone(f,0.10,'square',0.12);},i*70);});}
};
var A={
  ctx:null, vol:0.75, music:0.55, sfx:0.85, enabled:true,
  pool:{}, idx:{}, lastAt:{}, bad:{}, loops:{},
  mus:null, musName:'', musWant:'', started:false, musKind:'', musNode:null, musLP:null, musGain:null,
  stats:{total:0, ok:0, fail:0},

  /* тактика на телефоне: короткий виброотклик на урон/смерть/награду.
     На ПК navigator.vibrate либо нет, либо молчит — вызов безопасен. */
  haptic:function(pat){
    try{
      if(window.G&&window.G.Game&&window.G.Game.save&&window.G.Game.save.haptics===false) return;
      if(navigator.vibrate) navigator.vibrate(pat||20);
    }catch(e){_e("js/audio.js:111",e)}
  },
  init:function(){
    if(A.ctx===null){ try{ var AC=window.AudioContext||window.webkitAudioContext; if(AC)A.ctx=new AC(); }catch(e){ A.ctx=null; } }
    if(!A.pool.click) A._build();
  },
  _mk:function(name){
    var cfg=CFG[name]||[2,0.4,0,0];
    var arr=[];
    /* SRC=null: звука в файлах нет, сразу в синтез — без 404 и без <audio> */
    if(SRC[name]===null){ A.bad[name]=true; A.pool[name]=arr; A.idx[name]=0; return arr; }
    for(var i=0;i<cfg[0];i++){
      var el=new Audio();
      el.preload='auto'; el.src=SRC[name]; el.loop=!!cfg[3]; el.volume=0;
      (function(nm){
        el.addEventListener('canplaythrough',function(){ A.stats.ok++; });
        el.addEventListener('error',function(){ if(!A.bad[nm]){A.bad[nm]=true; A.stats.fail++;} });
      })(name);
      arr.push(el);
    }
    A.pool[name]=arr; A.idx[name]=0; A.stats.total+=cfg[0];
    return arr;
  },
  _build:function(){
    for(var n in CFG){ if(CFG.hasOwnProperty(n)) A._mk(n); }
    A.mus=new Audio(); A.mus.preload='auto'; A.mus.loop=true; A.mus.volume=0;
    A.mus.addEventListener('error',function(){ A.bad.music=true; });
  },
  resume:function(){
    if(A.ctx && A.ctx.state==='suspended'){ try{A.ctx.resume();}catch(e){_e("js/audio.js:140",e)} }
    if(A.mus && A.musWant && A.mus.paused){ try{A.mus.play().catch(function(){});}catch(e){_e("js/audio.js:141",e)} }
    for(var n in A.loops){ if(A.loops[n]&&A.pool[n]&&A.pool[n][0]&&A.pool[n][0].paused){ try{A.pool[n][0].play().catch(function(){});}catch(e){_e("js/audio.js:142",e)} } }
  },

  play:function(name,gainMul){
    if(!A.enabled||A.vol<0.01||A._susp)return;
    var cfg=CFG[name]; if(!cfg)return;
    var now=(window.performance&&performance.now)?performance.now():Date.now();
    if(cfg[2] && A.lastAt[name] && now-A.lastAt[name]<cfg[2]) return;
    A.lastAt[name]=now;
    if(A.bad[name]){ var s=SYNTH[name]; if(s)s(); return; }
    var arr=A.pool[name]||A._mk(name);
    var i=A.idx[name]=(A.idx[name]+1)%arr.length;
    var el=arr[i];
    try{
      el.volume=Math.max(0,Math.min(1,A.vol*A.sfx*cfg[1]*(gainMul||1)));
      if(!el.paused){ el.pause(); }
      try{ if(el.currentTime>0)el.currentTime=0; }catch(e){_e("js/audio.js:158",e)}
      var pr=el.play(); if(pr&&pr.catch)pr.catch(function(){});
    }catch(e){ var s2=SYNTH[name]; if(s2)s2(); }
  },
  loop:function(name,on,gainMul){
    var arr=A.pool[name]; if(!arr)return;
    var el=arr[0];
    if(on){
      A.loops[name]=true;
      if(A._susp) return;
      try{ el.volume=Math.max(0,Math.min(1,A.vol*A.sfx*CFG[name][1]*(gainMul||1))); if(el.paused){var p=el.play(); if(p&&p.catch)p.catch(function(){});} }catch(e){_e("js/audio.js:168",e)}
    } else if(A.loops[name]){
      A.loops[name]=false;
      try{ el.pause(); el.volume=0; }catch(e){_e("js/audio.js:171",e)}
    }
  },

  setTrack:function(name){
    if(!A.mus||!SRC[name]||A.musName===name)return;
    A.musWant=name; A.musName=name;
    if(A.bad.music)return;
    // на паузе музыка не стартует: она зазвучит при suspend(false)
    if(A._susp){ try{ A.mus.pause(); A.mus.src=SRC[name]; A.mus.load(); }catch(e){_e("js/audio.js:180",e)} return; }
    var el=A.mus;
    var fadeOut=setInterval(function(){
      el.volume=Math.max(0,el.volume-0.06);
      if(el.volume<=0.001){
        clearInterval(fadeOut);
        try{ el.pause(); el.src=SRC[name]; el.load(); var p=el.play(); if(p&&p.catch)p.catch(function(){}); }catch(e){_e("js/audio.js:186",e)}
        A.started=true;
        var fin=setInterval(function(){
          el.volume=Math.min(A.vol*A.music, el.volume+0.04);
          if(el.volume>=A.vol*A.music-0.001)clearInterval(fin);
        },60);
      }
    },60);
  },
  startMusic:function(){ A.setTrack(A.musWant||'music_menu'); },
  /* DS-071: «согласованность звука» работает и в обратную сторону — 50 секторов
     под одним треком звучат как один длинный сектор. Своего CC0-файла на каждый
     тип миссии нет, поэтому характер задаётся обработкой того же трека:
     темп + фильтр. Разница слышна сразу, а весит ноль байт. */
  MUS_MODE:{ clear:[1.00,0,0], purge:[1.06,900,-2], escort:[0.90,520,-4],
             sprint:[1.17,4200,2], boss:[1.00,0,0], menu:[1.00,0,0] },
  musMode:function(kind){
    kind=A.MUS_MODE[kind]?kind:'clear';
    if(A.musKind===kind) return;
    A.musKind=kind;
    if(!A.mus||A.bad.music) return;
    var m=A.MUS_MODE[kind];
    try{ A.mus.playbackRate=m[0]; }catch(e){_e("js/audio.js:playbackRate",e)}
    /* фильтр вешается один раз на MediaElementSource: дальше только меняем
       частоту среза — это дёшево и не рвёт поток */
    try{
      if(!A.ctx) A.init();
      if(!A.ctx) return;
      /* критично: MediaElementSource отключает обычный вывод элемента.
       Если AudioContext ещё не «running» (автоплей-политика браузера), музыка
       пропадёт совсем. Поэтому подключаем фильтр только на живом контексте,
       а до этого остаёмся на одном playbackRate. */
      /* resume() отказывает из-за autoplay-политики браузера — это норма, а не
         поломка. Молча глотать всё подряд нельзя: настоящая ошибка AudioContext
         утонула бы вместе с отказом, и «музыка просто не играет» снова стала бы
         невидимой. Поэтому отказ игнорируем осознанно, а всё остальное пишем в
         журнал тихих падений. */
      if(A.ctx.state!=='running'){ try{ A.ctx.resume(); }catch(e){ if(e&&e.name==='NotAllowedError'){} else _e("js/audio.js:resume",e) } }
      if(A.ctx.state!=='running') return;
      if(!A.musNode){
        A.musNode=A.ctx.createMediaElementSource(A.mus);
        A.musLP=A.ctx.createBiquadFilter(); A.musLP.type='lowpass'; A.musLP.frequency.value=20000;
        A.musGain=A.ctx.createGain();
        A.musNode.connect(A.musLP); A.musLP.connect(A.musGain); A.musGain.connect(A.ctx.destination);
      }
      if(A.musLP){
        A.musLP.frequency.setTargetAtTime(m[1]||20000, A.ctx.currentTime, 0.6);
        A.musLP.Q.value=(kind==='escort')?1.1:0.7;
      }
      if(A.musGain) A.musGain.gain.setTargetAtTime(Math.pow(10,(m[2]||0)/20), A.ctx.currentTime, 0.6);
    }catch(e){ _e('js/audio.js:musMode',e); }
  },
  // пауза/разморозка всего звука (меню паузы, скрытая вкладка, onPause из SDK Яндекса)
  _susp:false,
  suspend:function(on){
    A._susp=!!on;
    try{
      if(A.mus){
        if(on){ if(!A.mus.paused) A.mus.pause(); }
        else if(A.musWant && A.mus.paused && !A.bad.music){ var p=A.mus.play(); if(p&&p.catch)p.catch(function(){}); }
      }
      for(var n in A.loops){
        var arr=A.pool[n]; if(!arr||!arr[0]) continue; var el=arr[0];
        if(on){ if(!el.paused){ try{el.pause();}catch(e){_e("js/audio.js:249",e)} } }
        else if(A.loops[n] && el.paused){ var q=el.play(); if(q&&q.catch)q.catch(function(){}); }
      }
    }catch(e){_e("js/audio.js:252",e)}
  },
  stopMusic:function(){
    if(!A.mus)return;
    A.musWant=''; A.musName='';
    var el=A.mus; var f=setInterval(function(){ el.volume=Math.max(0,el.volume-0.08); if(el.volume<=0.001){clearInterval(f); try{el.pause();}catch(e){_e("js/audio.js:257",e)} } },60);
  },

  click:function(){A.play('click');}, select:function(){A.play('select');}, back:function(){A.play('back');},
  open:function(){A.play('open');}, tick:function(){A.play('tick');}, confirm:function(){A.play('confirm');},
  error:function(){A.play('error');}, warn:function(){A.play('warn');},
  collect:function(rare){A.play(rare?'collect_rare':'collect');}, combo:function(){A.play('combo');},
  dash:function(){A.play('boost');}, magnet:function(){A.play('magnet');}, dock:function(){A.play('dock');},
  shoot:function(heavy){A.play(heavy?'shoot_heavy':'shoot');}, hit:function(heavy){A.play(heavy?'hit_heavy':'hit');},
  explosion:function(big){A.play(big?'explode_big':'explode');}, hurt:function(){A.play('hurt');},
  shield:function(){A.play('shield');}, buy:function(){A.play('confirm');},
  win:function(){A.play('jingle_win');}, lose:function(){A.play('jingle_lose');}, contract:function(){A.play('jingle_contract');},
  _engLvl:-1,
  engine:function(level){
    if(level<=0.02){ if(A._engLvl!==0){A._engLvl=0;A.loop('engine',false);} return; }
    var v=Math.round(Math.min(1,level)*20)/20;
    if(v===A._engLvl)return;
    A._engLvl=v; A.loop('engine',true,v);
  },
  ambience:function(on){ A.loop('ambience',!!on); },

  tone:function(freq,dur,type,gain,t2){
    if(!A.ctx||!A.enabled)return;
    try{
      var t=A.ctx.currentTime, o=A.ctx.createOscillator(), g=A.ctx.createGain();
      o.type=type||'sine'; o.frequency.setValueAtTime(freq,t);
      if(t2)o.frequency.exponentialRampToValueAtTime(Math.max(20,t2),t+dur);
      var gv=Math.max(0.0001,(gain||0.3)*A.vol*A.sfx);
      g.gain.setValueAtTime(gv,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g);g.connect(A.ctx.destination); o.start(t);o.stop(t+dur+0.02);
    }catch(e){_e("js/audio.js:287",e)}
  },
  noise:function(dur,gain){
    if(!A.ctx||!A.enabled)return;
    try{
      var len=Math.floor(A.ctx.sampleRate*dur), buf=A.ctx.createBuffer(1,len,A.ctx.sampleRate), d=buf.getChannelData(0);
      for(var i=0;i<len;i++)d[i]=(Math.random()*2-1);
      var src=A.ctx.createBufferSource();src.buffer=buf;
      var g=A.ctx.createGain();g.gain.setValueAtTime((gain||0.25)*A.vol*A.sfx,A.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001,A.ctx.currentTime+dur);
      var hp=A.ctx.createBiquadFilter();hp.type='lowpass';hp.frequency.value=1200;
      src.connect(hp);hp.connect(g);g.connect(A.ctx.destination);src.start();
    }catch(e){_e("js/audio.js:299",e)}
  },
  setVol:function(v,m,s){
    A.vol=clamp01(v);A.music=clamp01(m);A.sfx=clamp01(s);
    A.enabled=A.vol>0.01;
    if(A.mus)A.mus.volume=A.enabled?Math.min(A.vol*A.music,A.mus.volume):0;
    if(!A.enabled){ for(var n in A.loops){ if(A.loops[n])A.loop(n,false); } }
  },
  statsReport:function(){ return {total:A.stats.total, ok:A.stats.ok, fail:A.stats.fail, bad:Object.keys(A.bad)}; }
};
function clamp01(v){return v<0?0:(v>1?1:v);}
window.A=A;
})();
