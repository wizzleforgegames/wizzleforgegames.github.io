/* save.js — сохранение прогресса (localStorage) + дневные контракты */
(function(){
"use strict";
var KEY='starpatrol_save_v1';
var C=window.C;
var S={
  VERSION:3,
  default:function(){
    return {
      v:this.VERSION, lang:null, vol:0.7, music:0.5, sfx:0.8, shake:true, haptics:true, autofire:true, tapdash:true,
      soft:false, hudbig:false, bigship:false, noflash:false,
      aimassist:true,
      credits:0, upgrades:{}, weapons:['blaster'], skin:'default', skins:['default'],
      iap:{noads:false,bought:{}},
      levels:{}, stars:{}, bestLevel:0, levelsCleared:0,
      ach:{}, codex:{}, contracts:{}, dailyReset:'',
      stats:{runs:0,kills:0,ore:0,bosses:0,earned:0,levels:0,bestCombo:0,flawless:0,raiders:0,
             time:0,contractsDone:0,deaths:0,rocks:0,sells:0},
      seed:(Math.random()*1e9)|0, lastVisit:0, lastDay:'',
      streak:0, streakBest:0, dailyBonus:'', rec:{}, tutDone:false, tfr:0, job:{t0:0,dur:0,amt:0}, patrol:{t0:0,dur:0,amt:0}, chal:{key:'',done:false,streak:0,best:0,day:0}, raid:{day:'',used:0},
      endless:{best:0,cr:0,runs:0}, hunt:{best:0,cr:0,runs:0},
      weekId:'', week:null, rivalDay:'', rival:null, rivalStreak:0, recent:[]
    };
  },
  load:function(){
    try{
      var raw=localStorage.getItem(KEY);
      var d=raw?this.migrate(JSON.parse(raw)):this.default();
      return this.ensureDaily(d);
    }catch(e){ return this.ensureDaily(this.default()); }
  },
  save:function(d){
    try{ localStorage.setItem(KEY,JSON.stringify(d)); }catch(e){_e("js/save.js:32",e)}
    try{
      if(window.YSDK&&window.YSDK.available()){
        clearTimeout(S._ct);
        S._ct=setTimeout(function(){ try{ window.YSDK.playerSave(d); }catch(e){_e("js/save.js:36",e)} },4000);
      }
    }catch(e){_e("js/save.js:38",e)}
  },
  // облачное сохранение Яндекса: если там данные «свежее» — используем их
  cloudLoad:function(cb){
    try{
      if(!window.YSDK||!window.YSDK.available()){ cb(null); return; }
      window.YSDK.playerLoad(function(d){ cb(d&&typeof d==='object'?d:null); });
    }catch(e){ cb(null); }
  },
  migrate:function(d){
    if(!d||typeof d!=='object') d={};
    var def=this.default();
    for(var k in def) if(!(k in d)) d[k]=def[k];
    if(typeof d.upgrades!=='object') d.upgrades={};
    if(!Array.isArray(d.weapons)||!d.weapons.length) d.weapons=['blaster'];
    if(!Array.isArray(d.skins)||!d.skins.length) d.skins=['default'];
    if(typeof d.levels!=='object') d.levels={};
    if(typeof d.stars!=='object') d.stars={};
    if(typeof d.ach!=='object') d.ach={};
    if(typeof d.codex!=='object') d.codex={};
    if(typeof d.contracts!=='object'||Array.isArray(d.contracts)) d.contracts={};
    if(typeof d.rec!=='object'||Array.isArray(d.rec)) d.rec={};
    if(typeof d.iap!=='object'||Array.isArray(d.iap)) d.iap={noads:false,bought:{}};
    if(typeof d.iap.bought!=='object'||Array.isArray(d.iap.bought)) d.iap.bought={};
    if(typeof d.tutDone!=='boolean') d.tutDone=false;
    if(typeof d.chal!=='object'||Array.isArray(d.chal)) d.chal={key:'',done:false,streak:0,best:0,day:0};
    if(typeof d.endless!=='object'||Array.isArray(d.endless)) d.endless={best:0,cr:0,runs:0};
    d.endless.best=this._int(d.endless.best,0,0,100000);
    d.endless.cr=this._int(d.endless.cr,0,0,1e9);
    d.endless.runs=this._int(d.endless.runs,0,0,1e6);
    if(typeof d.hunt!=='object'||Array.isArray(d.hunt)) d.hunt={best:0,cr:0,runs:0};
    /* история последних забегов кормит медиану «соперника дня»: если в неё
       попадёт мусор из облачного сейва, планка вызова станет NaN или 1e9 */
    if(!Array.isArray(d.recent)) d.recent=[];
    d.hunt.best=this._int(d.hunt.best,0,0,100);
    d.hunt.cr=this._int(d.hunt.cr,0,0,1e9);
    d.hunt.runs=this._int(d.hunt.runs,0,0,1e6);
    if(typeof d.stats!=='object') d.stats=def.stats;
    d.v=this.VERSION;
    return this.sanitize(d);
  },
  _int:function(x,defV,min,max){ var n=Math.round(Number(x)); if(!isFinite(n))n=defV; return Math.max(min,Math.min(max,n)); },
  _unit:function(x,dv){ var n=parseFloat(x); return isFinite(n)?Math.max(0,Math.min(1,n)):dv; },
  sanitize:function(d){
    d.credits=this._int(d.credits,0,0,1e9);
    d.bestLevel=this._int(d.bestLevel,0,0,C.LEVELS);
    d.levelsCleared=this._int(d.levelsCleared,0,0,C.LEVELS);
    for(var k in d.upgrades){
      var u=C.UPGRADES[k];
      if(!u){ delete d.upgrades[k]; continue; }
      d.upgrades[k]=this._int(d.upgrades[k],0,0,u.max);
    }
    d.weapons=d.weapons.filter(function(w){ return C.WEAPONS[w]; });
    if(d.weapons.indexOf('blaster')<0) d.weapons.unshift('blaster');
    if(!C.SKINS[d.skin]) d.skin='default';
    d.skins=d.skins.filter(function(s){ return C.SKINS[s]; });
    if(d.skins.indexOf('default')<0) d.skins.unshift('default');
    d.vol=this._unit(d.vol,0.7); d.music=this._unit(d.music,0.5); d.sfx=this._unit(d.sfx,0.8);
    if(typeof d.autofire!=='boolean') d.autofire=true;
    if(typeof d.shake!=='boolean') d.shake=true;
    if(typeof d.haptics!=='boolean') d.haptics=true;
    if(typeof d.tapdash!=='boolean') d.tapdash=true;
    /* доступность: «крупный корабль» и «без мигания» — два тумблера, которых
       не хватало игрокам с плохим зрением и чувствительностью к стробоскопу */
    if(typeof d.bigship!=='boolean') d.bigship=false;
    if(typeof d.noflash!=='boolean') d.noflash=false;
    d.recent=(d.recent||[]).filter(function(x){ return isFinite(Number(x))&&Number(x)>0; })
      .map(function(x){ return Math.min(1e7,Math.round(Number(x))); }).slice(-5);
    return d;
  },
  dayKey:function(){ var d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); },
  _dayNum:function(ms){ return Math.floor((ms||0)/86400000); },
  visit:function(d){
    var now=Date.now(), today=this.dayKey();
    var away=Math.max(0,now-(d.lastVisit||now));
    var res={away:away,isNewDay:d.lastDay!==today,grew:false};
    if(d.lastDay!==today){
      var gap=this._dayNum(now)-this._dayNum(d.lastVisit||0);
      if(!d.lastDay) d.streak=1;
      else if(gap<=1){ d.streak=(d.streak||0)+1; res.grew=true; }
      else d.streak=1;
      d.lastDay=today;
      d.streakBest=Math.max(d.streakBest||0,d.streak||1);
      this.save(d);
    }
    d.lastVisit=now;
    return res;
  },
  awayText:function(ms){
    var m=Math.floor(ms/60000);
    if(m<60) return m+' '+window.Tr('away_min');
    var h=Math.floor(m/60);
    if(h<24) return h+' '+window.Tr('away_h');
    return Math.floor(h/24)+' '+window.Tr('away_d');
  },
  dailyBase:function(d){ return 150+50*Math.min(6,Math.floor((d.levelsCleared||0)/8)); },
  /* Лестница серии: 7 дней, цикл. Якорь — 7-й день: по данным про удержание
     награда 7-го дня должна перекрывать суммарные награды дней 1-6, иначе
     пропустить день ничего не стоит. Сунуки: день 3, 5 и 7. */
  ladder:function(d){
    var st=Math.max(1,d.streak||1), pos=((st-1)%7)+1, base=this.dailyBase(d), cells=[];
    for(var i=1;i<=7;i++){
      var amt=Math.round(base*(1+0.3*(i-1))/10)*10;
      /* якорь серии: 7-й день должен перекрывать дни 1-6 вместе (16 базовых
         наград с учётом сундуков 3-го и 5-го), поэтому сундук 7-го дня 14x */
      var mul=(i===3)?2:(i===5)?4:(i===7)?14:0;
      cells.push({i:i,amt:amt,chest:Math.round(base*mul/10)*10,
        done:i<pos||(i===pos&&d.dailyBonus===this.dayKey()),cur:i===pos&&d.dailyBonus!==this.dayKey()});
    }
    return {pos:pos,cells:cells,base:base,cycle:Math.floor((st-1)/7)+1};
  },
  dailyAmount:function(d){
    var L=this.ladder(d), c=L.cells[L.pos-1];
    return c.amt+(c.chest||0);
  },
  dailyClaim:function(d){
    var L=this.ladder(d), c=L.cells[L.pos-1], amt=c.amt+(c.chest||0);
    d.credits+=amt; d.dailyBonus=this.dayKey();
    d.stats.earned=(d.stats.earned||0)+amt;
    this.save(d);
    return {amt:amt,base:c.amt,chest:c.chest||0,pos:L.pos};
  },
  /* Цель дня по секторам. По бенчмаркам GameAnalytics (2026, 16k+ игр) медианная
     сессия 3.1-3.5 мин при 3.8 сессиях в сутки: удержание держит не «длинный
     забег», а связка коротких заходов. Цель в сутках держит игрока внутри
     сессии («ещё один сектор до награды») и оставляет незавершённое действие
     на завтра — его видно при запуске, а не только на экране результата. */
  dgoalNeed:function(d){ var L=d.bestLevel||1; return L<=6?4:(L<=18?5:(L<=34?6:8)); },
  dgoal:function(d){
    var k=this.dayKey();
    if(d.dgoalDay!==k||!d.dgoal){ d.dgoalDay=k; d.dgoal={n:0,claimed:false}; this.save(d); }
    var need=this.dgoalNeed(d), n=d.dgoal.n||0;
    return {n:n, need:need, done:n>=need, claimed:!!d.dgoal.claimed,
      reward:Math.round((380+(d.levelsCleared||0)*20+need*80)/10)*10};
  },
  dgoalHit:function(d){ var g=this.dgoal(d); d.dgoal.n=(d.dgoal.n||0)+1; this.save(d);
    return this.dgoal(d); },
  dgoalClaim:function(d){ var g=this.dgoal(d);
    if(!g.done||g.claimed) return null;
    d.dgoal.claimed=true; d.credits+=g.reward; d.stats.earned=(d.stats.earned||0)+g.reward;
    this.save(d); return g; },
  /* Третий вложенный цикл — НЕДЕЛЯ. По разбору отчёта GameAnalytics (2026):
     у держаших игр три цикла, и третий живёт дни/недели. Ступени недели
     намеренно длиннее суточной цели (в 2-3 раза), награда ступеней растёт,
     а прогресс виден при запуске — это «незавершённое действие» на неделю. */
  weekKey:function(){ var n=new Date(), day=new Date(n.getFullYear(),n.getMonth(),n.getDate());
    day.setDate(day.getDate()-((day.getDay()+6)%7));
    return day.getFullYear()+'-'+(day.getMonth()+1)+'-'+day.getDate(); },
  weekTiers:function(d){ var L=d.bestLevel||1;
    return L<=6?[6,14,26]:(L<=18?[10,22,40]:[14,30,52]); },
  /* ступени недели дорожают квадратично: третья ступень должна стоить
     пропускa недели, а не «ещё чуть-чуть» (лестница наград из исследования) */
  weekReward:function(d,i){ return Math.round((600+(d.levelsCleared||0)*30+(i+1)*(i+1)*650)/10)*10; },
  week:function(d){ var k=this.weekKey();
    if(d.weekId!==k||!d.week){ d.weekId=k; d.week={n:0,claim:0}; this.save(d); }
    var t=this.weekTiers(d), n=d.week.n||0, c=d.week.claim||0;
    var next=(c<t.length)?t[c]:null;
    return {n:n,tiers:t,claim:c,idx:c,next:next,done:next!==null&&n>=next,
      reward:(next!==null)?this.weekReward(d,c):0, all:c>=t.length,
      left:(next===null)?0:Math.max(0,next-n)};
  },
  weekHit:function(d){ this.week(d); d.week.n=(d.week.n||0)+1; this.save(d); return this.week(d); },
  weekClaim:function(d){ var w=this.week(d); if(!w.done) return null;
    d.week.claim=(d.week.claim||0)+1; d.credits+=w.reward;
    d.stats.earned=(d.stats.earned||0)+w.reward; this.save(d); return w; },
  /* Асинхронный вызов «Соперник дня». Для соло-игры социальные механики,
     которые выживают при малой популяции, — асинхронные вызовы и лидерборды,
     заполняемые когортами (исследование удержания, DS-059). Соперник
     детерминирован на сутки и привязан к прогрессу: его планка всегда
     «чуть выше твоего среднего результата за сектор». */
  rival:function(d){ var k=this.dayKey();
    if(d.rivalDay!==k||!d.rival){
      if(d.rivalDay && d.rival && !d.rival.beat) d.rivalStreak=0;   // пропуск = сброс серии
      var r=this._rng('rv'+k), L=Math.max(1,d.bestLevel||1);
      /* Замер tests/sweep.js all (автопилот, ◈ за один забег) показал: доход
         зависит от ТИПА сектора, а не от номера — clear приносит в 3-4 раза
         больше escort/sprint/purge того же номера (L36: escort 5.5k, clear 18.9k).
         Старая кривая по номеру сектора ставила планку x2-x4 выше реального
         дохода на 27 секторах из 41 — соперник стал недостижим с L16, и строка
         «побей чужой результат» превратилась в обещание наказания.
         Теперь основа — история самого игрока («соберёшь чуть больше обычного»),
         кривая по номеру сектора только страхует новичка без истории. */
      var hist=(d.recent&&d.recent.length)?this._med(d.recent):0;
      var fit=(300+190*L+11*L*L)*0.22;                 // ~22% автопилота: планка без истории
      var base=hist? hist : fit;
      if(hist) base=Math.max(base,Math.min(fit*0.35,hist*1.5)); // провальная серия не должна обнулять вызов
      var cap=hist? hist*2.4 : fit*2.2;
      /* разброс вокруг медианы игрока: ~половина забегов планку берут,
         т.е. вызов «побей соперника» выигрывается примерно через раз */
      var sc=Math.round(Math.max(200,Math.min(cap,base*(0.84+r()*0.34)))/10)*10;
      d.rivalDay=k; d.rival={score:sc, beat:false};
      this.save(d);
    }
    var st=d.rivalStreak||0;
    return {score:d.rival.score, beat:!!d.rival.beat, miss:d.rival.miss||0, streak:st,
      reward:Math.round((300+Math.max(1,d.bestLevel||1)*95+(st>=3?900:0))/10)*10};
  },
  _med:function(a){ var s=a.slice().sort(function(x,y){return x-y;});
    return s.length%2?s[(s.length-1)/2]:Math.round((s[s.length/2-1]+s[s.length/2])/2); },
  recentHit:function(d,cr){ d.recent=d.recent||[]; d.recent.push(Math.round(cr||0));
    if(d.recent.length>5) d.recent.shift(); this.save(d); return d.recent; },
  rivalBeat:function(d,credits){ var r=this.rival(d);
    if(r.beat||credits<r.score){
      /* «не хватило N» — единственная причина проиграть вызов ещё раз.
         Без цифры провал выглядит случайностью, и игрок бросает попытку */
      if(!r.beat){ var ms=Math.max(0,d.rival.score-Math.round(credits||0));
        if(d.rival.miss==null||ms<d.rival.miss){ d.rival.miss=ms; this.save(d); } }
      return null;
    }
    d.rival.beat=true; d.rivalStreak=(d.rivalStreak||0)+1;
    var rr=this.rival(d); d.credits+=rr.reward; d.stats.earned=(d.stats.earned||0)+rr.reward;
    this.save(d); return rr; },
  /* Метрика сессии: «секторов за сессию» и «минут в сессии». Без замера всё
     «улучшение сессии» остаётся мнением: цель по бенчмаркам — 4-8 секторов
     за сессию при медиане рынка 3.3 минуты */
  sessStart:function(d){ d.sess={t:Date.now(),n:0}; },
  sessHit:function(d){
    if(!d.sess||Date.now()-d.sess.t>3*3600*1000) d.sess={t:Date.now(),n:0};
    d.sess.n++;
    d.sessBest=d.sessBest||{n:0,t:0};
    var mins=Math.round((Date.now()-d.sess.t)/6000)/10;
    if(d.sess.n>(d.sessBest.n||0)||(d.sess.n===(d.sessBest.n||0)&&mins>(d.sessBest.t||0)))
      d.sessBest={n:d.sess.n,t:mins};
    this.save(d); return {n:d.sess.n,min:mins,best:d.sessBest};
  },
  ensureDaily:function(d){
    var k=this.dayKey();
    if(d.dailyReset!==k||!d.contracts||!Object.keys(d.contracts).length){
      d.dailyReset=k; d.contracts={};
      var pool=C.CONTRACTS.slice(), rng=this._rng(k);
      for(var i=0;i<3;i++){
        var idx=Math.floor(rng()*pool.length);
        var c=pool.splice(idx,1)[0]; if(!c) break;
        var tier=Math.min(2,Math.floor((d.bestLevel||0)/17));
        d.contracts[c.id]={type:c.id,goal:c.goal[tier],prog:0,done:false,reward:c.reward[tier],name:c.name};
      }
      this.save(d);
    }
    return d;
  },
  _rng:function(str){ var a=0; for(var i=0;i<str.length;i++) a=(a*31+str.charCodeAt(i))|0;
    return window.G.utils.seedRandom(a>>>0); },
  nextResetText:function(){
    var now=new Date(), nx=new Date(now); nx.setHours(24,0,0,0);
    var s=Math.max(0,Math.floor((nx-now)/1000));
    var h=Math.floor(s/3600), m=Math.floor((s%3600)/60);
    return (h<10?'0'+h:h)+':'+(m<10?'0'+m:m);
  },
  /* испытание дня: детерминировано от календарной даты */
  chalToday:function(){
    var k=this.dayKey();
    var dn=this._dayNum(Date.now());
    var ch=window.C.chalFor(dn);
    return {key:k, L:ch.L, c:ch.c, seed:ch.seed, reward:ch.reward, day:dn};
  },
  chalState:function(d){
    var ch=this.chalToday();
    if(d.chal.key!==ch.key) return {key:ch.key, done:false, streak:d.chal.streak||0, best:d.chal.best||0, ch:ch};
    return {key:ch.key, done:!!d.chal.done, streak:d.chal.streak||0, best:d.chal.best||0, ch:ch};
  },
  /* награда испытания растёт за серию: пропуск дня стоит игроку ощутимых денег */
  chalReward:function(d,ch){
    var live=(d.chal.day&&ch.day-(d.chal.day)<=1)?(d.chal.streak||0):0;
    return Math.round(ch.reward*(1+0.15*Math.min(5,live))/10)*10;
  },
  chalWin:function(d){
    var ch=this.chalToday();
    var prev=d.chal.key===ch.key?d.chal.streak||0:0;
    // серия растёт только за подряд идущие дни
    var last=d.chal.day||0;
    var st=(ch.day-last<=1 && ch.day-last>0)?prev+1:1;
    d.chal={key:ch.key, done:true, streak:st, best:Math.max(st,d.chal.best||0), day:ch.day};
    this.save(d);
    return st;
  },
  /* «Конвой»: офлайн-прогресс. Уходя, игрок отправляет конвой; он идёт ~2.5 ч.
     Возврат через 2-3 часа даёт ощутимую награду — это вторая сессия в день,
     а не только «завтра»: по бенчмаркам медиана — 3.8 сессии в сутки при
     3.3 минутах в сессии, и рвать её надо таймерами в часах, а не в сутках. */
  JOB_DUR:150*60*1000,
  jobAmount:function(d){
    var base=180+35*Math.min(50,d.levelsCleared||0);
    var st=1+0.08*Math.min(6,Math.max(0,(d.streak||1)-1));
    return Math.round(base*st/10)*10;
  },
  jobStart:function(d){
    if(!d.job||typeof d.job!=='object') d.job={t0:0,dur:0,amt:0};
    var now=Date.now();
    if(d.job.t0 && now-d.job.t0 < (d.job.dur||0)) return false;   // уже в пути
    if(d.job.t0 && now-d.job.t0 >= (d.job.dur||0)) return false;  // ждёт выдачи
    d.job={t0:now,dur:this.JOB_DUR,amt:this.jobAmount(d)}; this.save(d); return true;
  },
  jobState:function(d){
    if(!d.job||typeof d.job!=='object'||!d.job.t0) return {st:'none',amt:0,left:0};
    var left=d.job.t0+(d.job.dur||this.JOB_DUR)-Date.now();
    if(left<=0) return {st:'ready',amt:d.job.amt||0,left:0};
    return {st:'run',amt:d.job.amt||0,left:left};
  },
  jobClaim:function(d){
    var j=this.jobState(d); if(j.st!=='ready') return 0;
    var amt=d.job.amt||0;
    d.credits+=amt; d.stats.earned=(d.stats.earned||0)+amt;
    d.job={t0:0,dur:0,amt:0}; this.save(d); return amt;
  },
  /* «Дозорный дрон»: короткий офлайн-сбор на 25 минут. Конвой идёт 2.5 ч, рейд
     взводится на 4 ч, а между ними — яма: игрок, который вернулся через полчаса,
     не находил ничего готового. Лесенка таймеров (минуты/часы/сутки) — прямая
     рекомендация бенчмарков по частоте возвратов. */
  PATROL_DUR:25*60*1000,
  patrolAmount:function(d){ return Math.round((60+18*Math.min(50,d.levelsCleared||0))/10)*10; },
  patrolArm:function(d){
    if(!d.patrol||typeof d.patrol!=='object') d.patrol={t0:0,dur:0,amt:0};
    if(!(d.levelsCleared>0)) return false;
    var now=Date.now();
    if(d.patrol.t0 && now-d.patrol.t0 < (d.patrol.dur||0)) return false;   // уже летит
    if(d.patrol.t0 && now-d.patrol.t0 >= (d.patrol.dur||0)) return false;   // ждёт выдачи
    d.patrol={t0:now,dur:this.PATROL_DUR,amt:this.patrolAmount(d)}; this.save(d); return true;
  },
  patrolState:function(d){
    if(!d.patrol||typeof d.patrol!=='object'||!d.patrol.t0) return {st:'none',amt:0,left:0};
    var left=d.patrol.t0+(d.patrol.dur||this.PATROL_DUR)-Date.now();
    if(left<=0) return {st:'ready',amt:d.patrol.amt||0,left:0};
    return {st:'run',amt:d.patrol.amt||0,left:left};
  },
  patrolClaim:function(d){
    var j=this.patrolState(d); if(j.st!=='ready') return 0;
    var amt=d.patrol.amt||0;
    d.credits+=amt; d.stats.earned=(d.stats.earned||0)+amt;
    d.patrol={t0:0,dur:0,amt:0}; this.save(d); return amt;
  },
  /* вечерний рейд: один сектор с x2 наградой в сутки, окно вечером */
  raidState:function(d){
    var k=this.dayKey(), now=Date.now();
    if(!d.raid||typeof d.raid!=='object') d.raid={day:'',used:0,open:0,until:0};
    if(d.raid.day!==k) d.raid={day:k,used:0,open:0,until:0};
    var due=(d.raid.until||0)>0 && now>=(d.raid.until||0);
    return {open:due, used:(d.raid.used||0)>0,
            armed:(d.raid.until||0)>0,          // таймер запущен, но ещё не истёк
            at:(d.raid.until||0),               // когда включится ×2
            left:Math.max(0,(d.raid.until||0)-now)};
  },
  raidArm:function(d){
    var st=this.raidState(d);
    if(st.armed||st.used) return false;
    d.raid.open=Date.now(); d.raid.until=d.raid.open+window.C.RAID.gap;
    this.save(d); return true;
  },
  raidTake:function(d){
    var st=this.raidState(d);
    if(!st.open||st.used) return false;
    d.raid.used=1; this.save(d); return true;
  },
  jobTime:function(ms){
    var s=Math.max(0,Math.round(ms/1000)), h=Math.floor(s/3600), m=Math.floor((s%3600)/60);
    return h>0?(h+':'+('0'+m).slice(-2)):m+':'+('0'+(s%60)).slice(-2);
  },
  /* рекорд «Бесконечного дозора»: сколько секторов подряд пройдено за один забег */
  endlessUpdate:function(d,sectors,credits){
    var e=d.endless||{best:0,cr:0,runs:0};
    e.runs=(e.runs||0)+1;
    var beat=sectors>(e.best||0), crb=credits>(e.cr||0);
    e.best=Math.max(e.best||0,sectors); e.cr=Math.max(e.cr||0,credits);
    d.endless=e; this.save(d);
    return {beat:beat,crb:crb,best:e.best,cr:e.cr};
  },
  /* рекорд охоты: сколько боссов подряд сбито за один заход (10 = зачёт) */
  huntUpdate:function(d,sectors,credits,cleared){
    var h=d.hunt||{best:0,cr:0,runs:0};
    h.runs=(h.runs||0)+1;
    var beat=sectors>(h.best||0);
    h.best=Math.max(h.best||0,sectors); h.cr=Math.max(h.cr||0,credits);
    d.hunt=h;
    if(cleared){ d.stats=d.stats||{}; d.stats.hunts=(d.stats.hunts||0)+1; }
    this.save(d);
    return {beat:beat,best:h.best,cr:h.cr,cleared:!!cleared};
  },
  rank:function(d){ var lv=d.levelsCleared||0;
    return lv>=45?4:lv>=30?3:lv>=15?2:lv>=5?1:0; },
  progressCount:function(d){ var n=0; for(var k in (d.levels||{})) if(d.levels[k]) n++; return n; },
  starsTotal:function(d){ var t=0; for(var k in (d.stars||{})) t+=d.stars[k]||0; return t; }
};
window.S=S;
})();
