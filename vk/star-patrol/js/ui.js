/* ui.js — экранные меню (DOM): меню, карта 50 секторов, ангар, контракты, результаты */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, S=window.S, Game=window.G.Game;
function Tr(k,d){ return window.Tr(k,d); }
var UI={root:null};
window.UI=UI;

function el(tag,o){
  var n=document.createElement(tag);
  if(o){
    if(o.cls) n.className=o.cls;
    if(o.text!=null) n.textContent=o.text;
    if(o.html!=null) n.innerHTML=o.html;
    if(o.style) n.style.cssText=o.style;
    for(var k in o){
      if(k==='cls'||k==='text'||k==='html'||k==='style') continue;
      n.setAttribute(k,o[k]);
    }
  }
  return n;
}
function btn(label,cls,fn,dis){
  var b=el('button',{cls:'btn'+(cls?' '+cls:''),text:label});
  b.type='button'; if(dis) b.disabled=true;
  b.onclick=function(){ A.click(); if(fn) fn(); };
  return b;
}
function scr(wide){
  UI.hideOverlay();
  document.body.classList.add('overlay-on');
  var d=el('div',{cls:'screen'+(wide?' wide':'')});
  UI.root.appendChild(d);
  requestAnimationFrame(function(){ UI._scrollHint(d); });
  return d;
}
/* Меню выросло (цель дня, неделя, соперник, рейд) и на 320x568 в экран не
   влезает: без подсказки игрок не знает, что ниже есть «Корабли» и «Настройки».
   Стрелка исчезает, когда доскроллили до конца. */
UI._scrollHint=function(d){
  if(d.scrollHeight<=d.clientHeight+14) return;
  var h=el('div',{cls:'morescroll',html:'\u25be'});
  d.appendChild(h);
  var upd=function(){ h.classList[(d.scrollTop>d.scrollHeight-d.clientHeight-20)?'add':'remove']('gone'); };
  d.addEventListener('scroll',upd); upd();
};
UI.hideOverlay=function(){ if(UI.root) UI.root.innerHTML=''; document.body.classList.remove('overlay-on');
  if(UI._keyH){ window.removeEventListener('keydown',UI._keyH); UI._keyH=null; } };
/* горячие клавиши на экранах: «ещё один заход» не должен требовать прицела мышью */
UI._keys=function(map){
  if(UI._keyH){ window.removeEventListener('keydown',UI._keyH); UI._keyH=null; }
  UI._keyH=function(e){ var k=(e.key||'').toLowerCase(); var f=map[k];
    if(f){ e.preventDefault(); UI.hideOverlay(); f(); } };
  window.addEventListener('keydown',UI._keyH);
};
function head(p,t,sub){
  p.appendChild(el('h1',{text:t}));
  if(sub) p.appendChild(el('p',{cls:'muted',text:sub}));
}
function creditsLine(p){
  var d=el('div',{cls:'muted',style:'display:flex;justify-content:space-between;margin-top:10px;font-size:13px'});
  d.appendChild(el('span',{text:Tr('credits')}));
  d.appendChild(el('b',{text:U.formatNum(Game.save.credits||0)+' \u25c6',style:'color:#ffd166'}));
  p.appendChild(d);
}
/* строка конвоя: готов — кнопка выдачи, идёт — таймер до возвращения */
function convoyRow(sv,box){
  var j=S.jobState(sv);
  if(j.st==='ready'){
    box.appendChild(btn('\u26a1 '+Tr('job_ready')+'  +'+U.formatNum(j.amt)+' \u25c6','gold',function(){
      S.jobClaim(sv); A.confirm(); UI.showMenu();
    }));
  } else if(j.st==='run'){
    box.appendChild(el('div',{cls:'stat',html:'<span>'+Tr('job_run')+'</span><b>'+
      S.jobTime(j.left)+' \u00b7 +'+U.formatNum(j.amt)+' \u25c6</b>'}));
  }
  return j;
}
/* Вечерний рейд: вторая точка входа в тот же день (после школы/работы).
   Показываем строку и до окна — игрок заранее видит, ради чего возвращаться. */
/* цель дня по секторам: незавершённое действие, которое видно ПРИ ЗАПУСКЕ
   (рекомендация из бенчмарков: «surface progress on entry»). Если цель уже
   выполнена — кнопка забрать награду, и тогда смысл строки меняется: игрок
   видит, что день ещё не прожит зря */
function dgoalRow(sv,box){
  var g; try{ g=S.dgoal(sv); }catch(e){ return null; }
  if(g.claimed){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2605 '+Tr('dgoal_word')+
      '</span><b>\u2713 '+g.n+'/'+g.need+'</b>'}));
    return g;
  }
  var b=el('button',{cls:'btn'+(g.done?' gold':''),type:'button'});
  b.innerHTML='\u2605 '+Tr('dgoal_word')+' '+g.n+'/'+g.need+
    (g.done?(' \u00b7 <b style="color:#1a1200">+'+U.formatNum(g.reward)+' \u25c6</b>')
          :(' \u00b7 <b style="color:#8fa3c9">'+Tr('dgoal_left')+' '+(g.need-g.n)+'</b>'));
  if(g.done) b.onclick=function(){ var r=S.dgoalClaim(sv); if(r){ A.confirm();
      try{ window.YSDK.goal('daily_goal_claim'); }catch(e){_e("js/ui.js:97",e)} } UI.showMenu(); };
  else b.onclick=function(){ A.click(); var nx=Math.min(C.LEVELS,(sv.bestLevel||0)+1); Game.startLevel(nx); };
  box.appendChild(b);
  return g;
}
/* Недельная ступень: третий вложенный цикл (сутки -> неделя). Прогресс недели
   виден при запуске, каждая ступень забирается кнопкой — «незавершённое
   действие» на 7 дней, а не только на сутки. */
function weekRow(sv,box){
  var w; try{ w=S.week(sv); }catch(e){ return null; }
  if(w.all){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2b61 '+Tr('week_word')+
      '</span><b>\u2713 '+Tr('week_all')+'</b>'}));
    return w;
  }
  var b=el('button',{cls:'btn'+(w.done?' gold':''),type:'button'});
  b.innerHTML='\u2b61 '+Tr('week_word')+' '+w.n+'/'+w.next+
    (w.done?(' \u00b7 <b style="color:#1a1200">'+Tr('week_take')+' +'+U.formatNum(w.reward)+' \u25c6</b>')
          :(' \u00b7 <b style="color:#8fa3c9">'+Tr('week_left')+' '+w.left+'</b>'));
  if(w.done) b.onclick=function(){ S.weekClaim(sv); A.confirm();
    try{ window.YSDK.goal('week_stage_'+w.idx); }catch(e){_e("js/ui.js:117",e)} UI.showMenu(); };
  else b.onclick=function(){ A.click(); var nx=Math.min(C.LEVELS,(sv.bestLevel||0)+1); Game.startLevel(nx); };
  box.appendChild(b);
  return w;
}
/* Соперник дня: асинхронный вызов для соло-игры (планка детерминирована на
   сутки и привязана к прогрессу). Строка видна и в меню, и на результате. */
function rivalRow(sv,box){
  var r; try{ r=S.rival(sv); }catch(e){ return null; }
  var st=(r.streak>1)?(' \u00b7 '+Tr('rival_streak')+' '+r.streak):'';
  var h='<span>\u265b '+Tr('rival_word');
  if(r.beat) h+='</span><b>\u2713 '+Tr('rival_beat')+st+'</b>';
  else{
    /* та же логика «впритык», что и на экране результата: недобор < 15% планки
       подсвечивается золотым — это «ещё один сектор», а не поражение */
    var _cl=!!(r.miss&&r.miss<r.score*0.15);
    h+=' \u25c6 '+U.formatNum(r.score)+'</span><b style="color:'+(_cl?'#ffd166':'#ff8fa3')+'">'+
      (r.miss?('\u2192 '+Tr('rival_miss')+' \u25c6 '+U.formatNum(r.miss)+(_cl?(' \u00b7 '+Tr('rival_close')):'')+st):
      (Tr('rival_hint')+st))+'</b>';
  }
  box.appendChild(el('div',{cls:'stat',html:h}));
  return r;
}
/* Один блок «Сегодня» вместо трёх кнопок (цель дня / неделя / соперник).
   На телефоне меню — это простыня из 15 элементов, и игрок долистывает до
   «Бесконечного дозора» редко. Сутки, неделя и вызов соперника — один и тот же
   крючок возврата, поэтому они склеены в одну строку прогресса, а награды
   показываются отдельной золотой кнопкой только когда их реально можно взять. */
function todayBlock(sv,box){
  var g=null,w=null,r=null;
  try{ g=S.dgoal(sv); }catch(e){_e("js/ui.js:147",e)}
  try{ w=S.week(sv); }catch(e){_e("js/ui.js:148",e)}
  try{ r=S.rival(sv); }catch(e){_e("js/ui.js:149",e)}
  var claims=[];
  if(g&&g.done) claims.push({rw:g.reward,fn:function(){ S.dgoalClaim(sv);
    try{ window.YSDK.goal('daily_goal_claim'); }catch(e){_e("js/ui.js:152",e)} }});
  if(w&&w.done) claims.push({rw:w.reward,fn:function(){ S.weekClaim(sv);
    try{ window.YSDK.goal('week_stage_'+w.idx); }catch(e){_e("js/ui.js:154",e)} }});
  if(claims.length){
    var cb=el('button',{cls:'btn gold',type:'button'});
    cb.innerHTML='◆ '+Tr('week_take')+': '+claims.map(function(c){
      return '+'+U.formatNum(c.rw)+' ◆';}).join(' · ');
    cb.onclick=function(){ claims.forEach(function(c){ c.fn(); }); A.confirm(); UI.showMenu(); };
    box.appendChild(cb);
  }
  var parts=[];
  /* «осталось 3» рядом с «2/5» — вода; вместо этого показываем, сколько
     заплатят за доводку цели: это и есть причина доиграть ещё один сектор */
  if(g) parts.push('★ '+g.n+'/'+g.need+(g.claimed?'':
    (' · <span style="color:#ffd166">+'+U.formatNum(g.reward)+' ◆</span>')));
  if(w&&!w.all) parts.push('⭡ '+w.n+'/'+w.next);
  if(r) parts.push('♛ '+(r.beat?('✓'+((r.streak>1)?(' x'+r.streak):'')):U.formatNum(r.score)));
  if(!parts.length) return;
  var b=el('button',{cls:'btn',type:'button'});
  b.innerHTML='<b style="color:#8fe8ff">'+Tr('today_word')+'</b> '+
    parts.join(' · ')+(claims.length?'':(' · <b style="color:#8fa3c9">'+Tr('today_go')+'</b>'));
  b.onclick=function(){ A.click(); var nx=Math.min(C.LEVELS,(sv.bestLevel||0)+1); Game.startLevel(nx); };
  box.appendChild(b);
}
function raidRow(sv,box){
  var r; try{ r=S.raidState(sv); }catch(e){ return null; }
  if(r.used){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2694 '+Tr('raid_word')+'</span><b>\u2713 '+Tr('raid_used')+'</b>'}));
  } else if(r.open){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+
      '</span><b>\u25c6 '+Tr('raid_now')+'</b>'}));
  } else if(r.armed){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+
      '</span><b>'+Tr('raid_in')+' '+S.jobTime(r.left)+'</b>'}));
  } else {
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+
      '</span><b>'+Tr('raid_first')+'</b>'}));
  }
  return r;
}
/* Три крючка возврата в одни сутки (конвой 2.5 ч, дрон 25 мин, рейд ×2 4 ч)
   были тремя отдельными строками меню: на 390x844 из-за них футер уезжал за сгиб
   (замер _qa/n70/menu_390x844.png). Теперь это одна полоса из ячеек; рейд — не
   текст, а кнопка: «напоминание без действия» не конвертирует возврат. */
function dailyStrip(sv,box){
  var cells=[],claims=[];
  try{ var j=S.jobState(sv);
    if(j.st==='ready') claims.push({ic:'\u26a1',t:Tr('job_ready'),amt:j.amt,fn:function(){S.jobClaim(sv);}});
    else if(j.st==='run') cells.push({ic:'\u26a1',k:Tr('job_run'),v:S.jobTime(j.left),a:'+'+U.formatNum(j.amt)+' \u25c6'});
  }catch(e){_e("js/ui.js:201",e)}
  try{ var q=S.patrolState(sv);
    if(q.st==='ready') claims.push({ic:'\u2708',t:Tr('patrol_ready'),amt:q.amt,fn:function(){S.patrolClaim(sv);}});
    else if(q.st==='run') cells.push({ic:'\u2708',k:Tr('patrol_run'),v:S.jobTime(q.left),a:'+'+U.formatNum(q.amt)+' \u25c6'});
  }catch(e){_e("js/ui.js:205",e)}
  var rd=null;
  try{ rd=S.raidState(sv); }catch(e){_e("js/ui.js:207",e)}
  if(claims.length){
    var cb=el('button',{cls:'btn gold',type:'button'});
    cb.innerHTML=claims.map(function(c){return c.ic+' +'+U.formatNum(c.amt)+' \u25c6';}).join(' · ');
    cb.onclick=function(){ claims.forEach(function(c){c.fn();}); A.confirm(); UI.showMenu(); };
    box.appendChild(cb);
  }
  if(rd&&!rd.used){
    var rb=el('button',{cls:'btn'+(rd.open?' gold':''),type:'button'});
    /* «откроется через 0:00» — враг доверия: таймер ещё не запущен, а строка
       выглядит как сломанный ноль. Пока таймера нет — говорим, что его запускает */
    rb.innerHTML='\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+' \u00b7 '+
      (rd.open?('<b>'+Tr('raid_now')+'</b>')
              :(rd.armed?('<b style="color:#8fa3c9">'+Tr('raid_in')+' '+S.jobTime(rd.left)+'</b>')
                        :('<b style="color:#8fa3c9">'+Tr('raid_first')+'</b>')));
    rb.onclick=function(){ A.click(); var nx=Math.min(C.LEVELS,(sv.bestLevel||0)+1); Game.startLevel(nx); };
    box.appendChild(rb);
  }
  if(cells.length){
    var st=el('div',{cls:'strip'});
    cells.forEach(function(c){ st.appendChild(el('div',{cls:'cell',html:'<b>'+c.ic+' '+c.v+
      '</b><span>'+c.k+'</span>'})); });
    box.appendChild(st);
  }
  return rd;
}
/* строка дозорного дрона: 25-минутный возврат — самая короткая ступенька
   между «ещё сектор» и конвоем в 2.5 часа */
function patrolRow(sv,box){
  var j; try{ j=S.patrolState(sv); }catch(e){ return null; }
  if(j.st==='ready'){
    box.appendChild(btn('\u2708 '+Tr('patrol_ready')+'  +'+U.formatNum(j.amt)+' \u25c6','gold',function(){
      S.patrolClaim(sv); A.confirm(); UI.showMenu();
    }));
  } else if(j.st==='run'){
    box.appendChild(el('div',{cls:'stat',html:'<span>\u2708 '+Tr('patrol_run')+'</span><b>'+
      S.jobTime(j.left)+' \u00b7 +'+U.formatNum(j.amt)+' \u25c6</b>'}));
  }
  return j;
}

function backBtn(p,fn){ p.appendChild(btn(Tr('back'),'',fn||function(){ A.back(); UI.showMenu(); })); }

/* Лестница серии входов: 7 ячеек, игрок видит, что день 7 дороже дней 1-6,
   и сколько он теряет, пропустив сутки. */
function ladderWidget(sv){
  var L=S.ladder(sv);
  var box=el('div',{cls:'ladder'});
  var cap=el('div',{cls:'ladcap'});
  cap.appendChild(el('span',{text:Tr('ladder')+' '+(sv.streak||1)+' '+Tr('streak_days')}));
  cap.appendChild(el('span',{cls:'muted',text:Tr('ladder_hint')}));
  box.appendChild(cap);
  var row=el('div',{cls:'ladrow'});
  L.cells.forEach(function(c){
    var cell=el('div',{cls:'lad'+(c.done?' done':'')+(c.cur?' cur':'')+(c.chest?' chest':'')});
    cell.appendChild(el('b',{text:(c.done?'\u2713 ':'')+Tr('lad_day')+' '+c.i}));
    cell.appendChild(el('span',{text:(c.chest?'\u25c8 ':'')+'+'+U.formatNum(c.amt+(c.chest||0))}));
    row.appendChild(cell);
  });
  box.appendChild(row);
  return box;
}

/* ---------------- меню ---------------- */
UI.showMenu=function(){
  document.body.classList.remove('playing');
  Game.state='menu'; Game.paused=false; A.setTrack('music_menu');
  /* DS-071: меню выросло до 13 элементов и на 320x568 / 844x390 не влезало
     (665 px контента при 486 и 541 при 333). Два решения в одном:
     1) панель становится CSS-сеткой из двух колонок, когда по ширине есть 700 px
        (ландшафт телефона и ПК) — на ПК заодно уходит «узкая колонка 558 px»;
     2) колонка «играть» и колонка «навигация» разделены, поэтому на узком
        экране порядок не меняется, а на широком вторичное уходит вправо. */
  var vw=window.innerWidth||800;
  var p=scr(vw>=700); p.classList.add('menu');
  var cA=el('div',{cls:'mcol'}), cB=el('div',{cls:'mcol'});
  p.appendChild(cA); p.appendChild(cB);
  cA.appendChild(el('h1',{text:Tr('title'),style:'letter-spacing:2px'}));
  cA.appendChild(el('p',{cls:'muted sub',text:Tr('subtitle')}));
  var sv=Game.save;
  var next=Math.min(C.LEVELS,(sv.bestLevel||0)+1);
  var firstRun=!sv.stats.runs&&!sv.bestLevel;
  cA.appendChild(btn((sv.bestLevel>0?Tr('cont'):Tr('play'))+' '+next,'primary',function(){ Game.startLevel(next); }));
  var cs0=null;
  if(!firstRun){
    // порядок: сначала «играть», только потом всё ежедневное — иначе игрок
    // тратит первые секунды сессии на разбор меню
    cs0=S.chalState(sv); var rw0=S.chalReward(sv,cs0.ch);
    var ch0=el('button',{cls:'btn'+(cs0.done?'':' gold'),type:'button'});
    ch0.innerHTML=Tr('chal_word')+' '+cs0.ch.L+' \u00b7 '+Tr(cs0.ch.c.name)+
      (cs0.done?(' \u2713'):(' \u00b7 <b style="color:#1a1200">+'+rw0+' \u25c6</b>'));
    ch0.onclick=function(){ A.click(); Game.startLevel(cs0.ch.L,{seed:cs0.ch.seed,chal:cs0.ch.c}); };
    cA.appendChild(ch0);
    if(sv.dailyBonus!==S.dayKey()){
      cA.appendChild(btn(Tr('daily_bonus')+'  +'+U.formatNum(S.dailyAmount(sv))+' \u25c6','gold',function(){
        S.dailyClaim(sv); A.confirm(); UI.showMenu();
      }));
    }
    /* на высоких экранах есть место — там подробные строки с наградами и
       подсказкой соперника; ниже 900 px меню и так длиннее окна */
    /* «сегодня» и лесенка — в правую колонку: на ПК левая остаётся чистой
       («играть → вызов → награда»), а всё расписание стоит справа; на узком
       экране колонки склеиваются в один поток, порядок не меняется */
    if((window.innerHeight||800)>=900){ dgoalRow(sv,cB); weekRow(sv,cB); rivalRow(sv,cB); }
    else todayBlock(sv,cB);
    dailyStrip(sv,cB);
    cB.appendChild(ladderWidget(sv));
  }
  /* «Бесконечный дозор»: после 50 секторов кампания кончается, а привычка — нет.
     Показываем вход в режим и рекорд: цифра рекорда и есть причина зайти ещё раз. */
  if(!firstRun && (sv.bestLevel>=C.LEVELS || (sv.endless&&sv.endless.runs>0))){
    var eb=el('button',{cls:'btn',type:'button'});
    eb.innerHTML='\u221e '+Tr('endless_menu')+
      ((sv.endless&&sv.endless.best)?(' \u00b7 <b style="color:#ffd166">'+Tr('endless_best')+' '+sv.endless.best+'</b>'):'');
    eb.onclick=function(){ A.click(); Game.startEndless(); };
    cB.appendChild(eb);
  }
  /* «Охота на боссов»: спринт из 10 боссов подряд. После DS-052 боссы реально
     разные (орбитальные модули, состав, ритм), поэтому второй режим держит
     игрока без нового контента. Вход — как только пройден первый босс. */
  if(!firstRun && (sv.bestLevel>=C.HUNT.from || (sv.hunt&&sv.hunt.runs>0))){
    var hb=el('button',{cls:'btn',type:'button'});
    hb.innerHTML='\u2620 '+Tr('hunt_menu')+
      ((sv.hunt&&sv.hunt.best)?(' \u00b7 <b style="color:#ffd166">'+Tr('hunt_best')+' '+sv.hunt.best+'/'+C.HUNT.count+'</b>'):'');
    hb.onclick=function(){ A.click(); Game.startHunt(); };
    cB.appendChild(hb);
  }
  if(firstRun){
    // первый запуск: никаких «карты/ангара/контрактов» — только старт и управление,
    // иначе первые 60 секунд уходят на разбор меню вместо игры
    cB.appendChild(btn(Tr('howto'),'',function(){ UI.showHowTo(); }));
    cB.appendChild(btn(Tr('settings'),'',function(){ UI.showSettings(); }));
  } else {
  var ng=el('div',{cls:'navgrid'});
  ng.appendChild(btn(Tr('levels'),'',function(){ UI.showLevels(); }));
  ng.appendChild(btn(Tr('shop'),'',function(){ UI.showShop(); }));
  ng.appendChild(btn(Tr('contracts'),'',function(){ UI.showContracts(); }));
  ng.appendChild(btn(Tr('ach'),'',function(){ UI.showAch(); }));
  ng.appendChild(btn(Tr('skins'),'',function(){ UI.showSkins(); }));
  ng.appendChild(btn(Tr('howto'),'',function(){ UI.showHowTo(); }));
  ng.appendChild(btn(Tr('settings'),'',function(){ UI.showSettings(); }));
  cB.appendChild(ng);
  }
  /* одна строка вместо двух: «пройдено / ранг / звёзды / кредиты / серия» —
     на узком телефоне это минус 28 px, которые раньше уходили на прокрутку */
  var dc=0; for(var k in (sv.contracts||{})) if(!sv.contracts[k].done) dc++;
  var info=el('div',{cls:'muted minfo'});
  info.appendChild(el('span',{text:Tr('best')+': '+(sv.levelsCleared||0)+'/'+C.LEVELS}));
  info.appendChild(el('span',{text:Tr('rank')+': '+Tr('rank_r'+S.rank(sv))}));
  info.appendChild(el('span',{text:'\u2605 '+S.starsTotal(sv)}));
  info.appendChild(el('span',{text:'\u25c6 '+U.formatNum(sv.credits||0)}));
  if(!firstRun) info.appendChild(el('span',{text:Tr('streak_word')+': '+(sv.streak||0)+' '+Tr('streak_days')+
    (sv.streakBest>1?(' \u00b7 '+Tr('welcome_best')+' '+sv.streakBest):'')}));
  if(!firstRun&&dc) info.appendChild(el('span',{style:'color:#ffd166',text:Tr('contracts')+': '+dc}));
  cB.appendChild(info);
  if(firstRun) return;
  if(cs0&&cs0.streak>1) cB.appendChild(el('p',{cls:'muted',style:'font-size:12px',
    text:Tr('chal_streak')+': '+cs0.streak+' '+Tr('streak_days')}));
};

/* ---------------- экран «С возвращением» ----------------
   Возвращаем игрока в контекст: где он бросил, что горит, сколько дней серии. */
UI.showWelcome=function(v){
  var p=scr();
  var sv=Game.save;
  /* вызывали без аргумента -> TypeError на v.away; экран «С возвращением»
     должен жить и в этом случае (его зовут не только из main.js) */
  v=v||{};
  p.appendChild(el('h1',{text:Tr('welcome')}));
  p.appendChild(el('p',{cls:'muted',text:Tr('welcome_away')+' '+S.awayText(v.away||0)}));
  var rows=[
    [Tr('welcome_streak'),(sv.streak||1)+' '+Tr('streak_days')+' \u00b7 '+Tr('welcome_best')+' '+(sv.streakBest||1)],
    [Tr('best'),(sv.levelsCleared||0)+'/'+C.LEVELS+' \u00b7 \u2605 '+S.starsTotal(sv)],
    [Tr('credits'),U.formatNum(sv.credits||0)+' \u25c6'],
  ];
  var done=0,tot=0;
  for(var k in (sv.contracts||{})){ tot++; if(sv.contracts[k].done) done++; }
  if(tot) rows.push([Tr('welcome_daily'),done+'/'+tot]);
  rows.forEach(function(r){ p.appendChild(el('div',{cls:'stat',html:'<span>'+r[0]+'</span><b>'+r[1]+'</b>'})); });
  var next=Math.min(C.LEVELS,(sv.bestLevel||0)+1);
  p.appendChild(btn(Tr('cont')+' '+next,'primary',function(){ Game.startLevel(next); }));
  if(sv.dailyBonus!==S.dayKey()){
    p.appendChild(btn(Tr('daily_bonus')+'  +'+U.formatNum(S.dailyAmount(sv))+' \u25c6','gold',function(){
      S.dailyClaim(sv); A.confirm(); UI.showMenu();
    }));
  }
  p.appendChild(ladderWidget(sv));
  convoyRow(sv,p);
  patrolRow(sv,p);
  raidRow(sv,p);
  p.appendChild(btn(Tr('levels'),'',function(){ UI.showLevels(); }));
  p.appendChild(btn(Tr('menu'),'',function(){ UI.showMenu(); }));
};

/* ---------------- карта секторов (50) ---------------- */
UI.showLevels=function(){
  var p=scr(true);
  head(p,Tr('levels'),(Game.save.levelsCleared||0)+'/'+C.LEVELS+' \u00b7 \u2605 '+S.starsTotal(Game.save));
  var list=el('div',{cls:'list grid sectors'});
  var unlocked=Math.min(C.LEVELS,(Game.save.bestLevel||0)+1);
  var curEl=null;
  for(var L=1;L<=C.LEVELS;L++){
    var d=C.level(L), st=Game.save.stars[L]||0;
    if((L-1)%5===0){
      var h=el('div',{cls:'rghead'});
      h.appendChild(el('span',{text:Tr(d.region.name)}));
      h.appendChild(el('span',{cls:'muted',text:'  '+L+'\u2013'+(L+4)+(d.boss?'  \u2620':'')}));
      list.appendChild(h);
    }
    var open=L<=unlocked, done=!!Game.save.levels[L];
    var c=el('div',{cls:'card'+(open?'':' locked')+(L===unlocked?' cur':'')});
    var im=el('img',{cls:'pthumb',src:'assets/img/planet/planet'+d.region.planet.i+'.jpg',alt:''});
    im.onerror=function(){ this.style.display='none'; };
    c.appendChild(im);
    c.appendChild(el('b',{text:(d.boss?'\u2620 ':'')+L}));
    c.appendChild(el('div',{cls:'muted',style:'font-size:11px',text:Tr(d.region.name)}));
    var _ms=C.missionFor(L);
    c.appendChild(el('div',{style:'font-size:10px;color:'+(_ms==='clear'?'#6d7f9c':'#8fe8ff'),
      text:C.MISSIONS[_ms].icon+' '+Tr('ms_'+_ms)}));
    c.appendChild(el('div',{text:st?'\u2605'.repeat(st)+'\u2606'.repeat(3-st):(done?'\u2606\u2606\u2606':(open?'':'\ud83d\udd12')),
      style:'color:'+(st?'#ffd166':'#6d7f9c')+';font-size:12px'}));
    var rc=(Game.save.rec||{})[L];
    if(rc&&rc.t) c.appendChild(el('div',{cls:'muted',style:'font-size:10px',
      text:'\u23f1 '+Math.floor(rc.t/60)+':'+('0'+(rc.t%60)).slice(-2)+'  \u25c6'+U.formatNum(rc.cr||0)}));
    else if(open) c.appendChild(el('div',{cls:'muted',style:'font-size:10px',
      text:'\u2606 '+((Tr('b_'+(C.bonusFor(L)||{}).id)||'').replace('N',(C.bonusFor(L)||{}).n||''))}));
    if(open) c.onclick=(function(l){ return function(){ A.click(); Game.startLevel(l); }; })(L);
    else c.style.opacity='0.45';
    if(L===unlocked) curEl=c;
    list.appendChild(c);
  }
  p.appendChild(list);
  if(curEl) setTimeout(function(){ curEl.scrollIntoView({block:'center'}); },60);
  backBtn(p);
};

/* ---------------- ангар: модули + оружие ---------------- */
UI.showShop=function(){
  var p=scr(true);
  head(p,Tr('shop'));
  creditsLine(p);
  /* витрина «копим на следующее»: без цели кредиты превращаются в просто число */
  (function(){
    var sv=Game.save, best=null;
    /* показываем самое «вкусное», а не самое дешёвое: пока не куплено всё
       оружие — цель должна быть в оружии, иначе это бесконечный «+1 к трюму» */
    C.WEAPON_ORDER.forEach(function(k){ var w=C.WEAPONS[k];
      if(sv.weapons.indexOf(k)>=0) return;
      if(!best||w.cost<best.cost) best={k:k,cost:w.cost,name:Tr(w.name),d:Tr(w.desc)}; });
    if(!best) C.UPGRADE_ORDER.forEach(function(k){ var lv=sv.upgrades[k]||0;
      if(lv>=C.UPGRADES[k].max) return;
      var c=C.upgCost(k,lv);
      if(!best||c<best.cost) best={k:k,cost:c,name:Tr(C.STAT_SHOW[C.UPGRADES[k].stat].k)+' +1'}; });
    if(!best) return;
    var f=Math.min(1,(sv.credits||0)/best.cost);
    var box=el('div',{cls:'upg',style:'align-items:flex-start'});
    var info=el('div',{cls:'info'});
    info.appendChild(el('div',{cls:'name',text:Tr('save_for')+': '+best.name}));
    var have=sv.credits||0;
    info.appendChild(el('div',{cls:'lvl',html:'\u25c6 '+U.formatNum(best.cost)+
      (have>=best.cost?(' \u00b7 <b style="color:#57e08c">\u2713 '+Tr('not_enough_ok')+'</b>')
       :(' \u00b7 '+Tr('left_word')+' '+U.formatNum(best.cost-have)))}));
    if(best.d) info.appendChild(el('div',{cls:'desc',text:best.d}));
    var bar=el('div',{cls:'bar'}); var i2=el('i'); i2.style.width=(f*100).toFixed(0)+'%';
    bar.appendChild(i2); info.appendChild(bar);
    box.appendChild(info);
    p.appendChild(box);
  })();
  var tabs=el('div',{cls:'tabs'});
  var t1=el('button',{text:Tr('upgrade')}), t2=el('button',{text:Tr('weapon')});
  var t3=(window.WZ_IAP&&window.WZ_IAP.enabled())?el('button',{text:Tr('iap_tab')}):null;
  t1.className='active';
  tabs.appendChild(t1); tabs.appendChild(t2);
  if(t3) tabs.appendChild(t3);
  p.appendChild(tabs);
  var body=el('div',{cls:'list'});
  p.appendChild(body);
  function drawUpg(){
    body.innerHTML='';
    var sv=Game.save;
    var cur=C.deriveStats(sv);
    C.UPGRADE_ORDER.forEach(function(k){
      var u=C.UPGRADES[k], lv=sv.upgrades[k]||0;
      var cost=C.upgCost(k,lv);
      var row=el('div',{cls:'upg'});
      var info=el('div',{cls:'info'});
      var sh0=C.STAT_SHOW[u.stat];
      info.appendChild(el('div',{cls:'name',text:Tr(sh0?sh0.k:'st_'+k)}));
      info.appendChild(el('div',{cls:'lvl',text:Tr('lvl')+' '+lv+'/'+u.max}));
      if(lv<u.max){
        var nx={}; for(var q in sv.upgrades) nx[q]=sv.upgrades[q];
        nx[k]=lv+1;
        var after=C.deriveStats({upgrades:nx,weapons:sv.weapons,skin:sv.skin});
        var sh=C.STAT_SHOW[u.stat];
        if(sh) info.appendChild(el('div',{cls:'delta',html:Tr(sh.k)+' '+sh.f(cur[u.stat])+' <span class="arr">\u2192</span> <b>'+sh.f(after[u.stat])+'</b>'}));
      }
      row.appendChild(info);
      if(lv>=u.max) row.appendChild(el('div',{cls:'badge',text:Tr('maxl')}));
      else{
        var b=btn(Tr('buy')+' \u25c6'+U.formatNum(cost),'gold',function(){
          if(sv.credits<cost){ A.error(); return; }
          sv.credits-=cost; sv.upgrades[k]=lv+1;
          Game.derive&&Game.derive(); S.save(sv); A.confirm(); drawUpg();
        });
        if(sv.credits<cost) b.disabled=true;
        row.appendChild(b);
      }
      body.appendChild(row);
    });
  }
  function drawWpn(){
    body.innerHTML='';
    var sv=Game.save;
    C.WEAPON_ORDER.forEach(function(k){
      var w=C.WEAPONS[k], own=sv.weapons.indexOf(k)>=0;
      var row=el('div',{cls:'upg'});
      var info=el('div',{cls:'info'});
      info.appendChild(el('div',{cls:'name',text:Tr(w.name)}));
      info.appendChild(el('div',{cls:'desc',text:Tr(w.desc)}));
      info.appendChild(el('div',{cls:'delta',html:'DPS <b>'+Math.round(w.dmg*w.n/w.cd)+'</b> \u00b7 '+w.n+' \u00d7 '+w.dmg+
        (w.pierce?' \u00b7 pierce '+w.pierce:'')+(w.homing?' \u00b7 homing':'')}));
      row.appendChild(info);
      if(own){
        if(sv.weapons[0]===k) row.appendChild(el('div',{cls:'badge',text:Tr('owned')}));
        else row.appendChild(btn(Tr('equip'),'',function(){
          sv.weapons.splice(sv.weapons.indexOf(k),1); sv.weapons.unshift(k); S.save(sv); A.confirm(); drawWpn();
        }));
      } else {
        var b=btn(Tr('buy')+' \u25c6'+U.formatNum(w.cost),'gold',function(){
          if(sv.credits<w.cost){ A.error(); return; }
          sv.credits-=w.cost; sv.weapons.push(k); S.save(sv); A.confirm(); drawWpn();
        });
        if(sv.credits<w.cost) b.disabled=true;
        row.appendChild(b);
      }
      body.appendChild(row);
    });
  }
  /* реальная валюта: «без рекламы» + пакеты кредитов (платёж площадки / резервная платёжка) */
  function drawIap(){
    body.innerHTML='';
    var sv=Game.save;
    var lst=window.WZ_IAP.list();
    for(var q=0;q<lst.length;q++){
      var pr=lst[q];
      var row=el('div',{cls:'upg'});
      var info=el('div',{cls:'info'});
      info.appendChild(el('div',{cls:'name',text:pr.title}));
      if(pr.cr) info.appendChild(el('div',{cls:'lvl',html:'◆ '+U.formatNum(pr.cr)}));
      if(pr.desc) info.appendChild(el('div',{cls:'desc',text:pr.desc}));
      row.appendChild(info);
      if(pr.kind==='noads'&&sv.iap&&sv.iap.noads){
        row.appendChild(el('div',{cls:'badge',text:Tr('bought')}));
      }else{
        var bb=btn('₽'+pr.price,'gold');
        bb.onclick=(function(b,id){ return function(){
          A.click(); b.disabled=true;
          window.WZ_IAP.buy(id).then(function(ok){
            b.disabled=false;
            if(ok){ A.confirm(); drawIap(); }
            else{ A.error(); }
          },function(){ b.disabled=false; A.error(); });
        }; })(bb,pr.id);
        row.appendChild(bb);
      }
      body.appendChild(row);
    }
    body.appendChild(el('div',{cls:'muted',style:'font-size:11px;margin-top:8px',text:Tr('iap_note')}));
  }
  function actab(b){ t1.className=''; t2.className=''; if(t3) t3.className=''; b.className='active'; }
  t1.onclick=function(){ A.click(); actab(t1); drawUpg(); };
  t2.onclick=function(){ A.click(); actab(t2); drawWpn(); };
  if(t3) t3.onclick=function(){ A.click(); actab(t3); drawIap(); };
  drawUpg();
  backBtn(p,function(){ A.back(); UI.showMenu(); });
};

/* ---------------- корабли ---------------- */
UI.showSkins=function(){
  var p=scr(true);
  head(p,Tr('skins'));
  creditsLine(p);
  var g=el('div',{cls:'list grid'});
  Object.keys(C.SKINS).forEach(function(k){
    var sk=C.SKINS[k], own=Game.save.skins.indexOf(k)>=0, sel=Game.save.skin===k;
    var okReq=!sk.req || (sk.req==='hunt' && ((Game.save.hunt&&Game.save.hunt.best)||0)>=C.HUNT.count);
    var c=el('div',{cls:'card'});
    var im=el('img',{src:A.url(sk.spr),alt:'',style:'width:64px;height:64px;object-fit:contain'});
    im.onerror=function(){ this.style.display='none'; };
    c.appendChild(im);
    c.appendChild(el('b',{text:Tr(sk.name)}));
    if(sel) c.appendChild(el('div',{cls:'badge',text:'\u2713'}));
    else if(own){ c.appendChild(el('div',{cls:'muted',style:'font-size:11px',text:Tr('owned')})); }
    else c.appendChild(el('div',{cls:'muted',style:'font-size:11px',
      text:okReq?(sk.cost?('\u25c6 '+sk.cost):Tr('free')):('\u2620 '+Tr('sk_'+k+'_req'))}));
    if(own&&!sel) c.onclick=function(){ Game.save.skin=k; S.save(Game.save); A.confirm(); UI.showSkins(); };
    else if(!own){
      c.onclick=function(){
        if(!okReq){ A.error(); return; }
        if(Game.save.credits<sk.cost){ A.error(); return; }
        Game.save.credits-=sk.cost; Game.save.skins.push(k); Game.save.skin=k;
        S.save(Game.save); A.confirm(); UI.showSkins();
      };
    }
    g.appendChild(c);
  });
  p.appendChild(g);
  backBtn(p);
};

/* ---------------- контракты ---------------- */
UI.showContracts=function(){
  var p=scr();
  head(p,Tr('daily'),Tr('daily_in')+' '+S.nextResetText());
  creditsLine(p);
  var sv=Game.save;
  for(var id in (sv.contracts||{})){
    var c=sv.contracts[id];
    var row=el('div',{cls:'upg'});
    var info=el('div',{cls:'info'});
    info.appendChild(el('div',{cls:'name',text:Tr(c.name)}));
    info.appendChild(el('div',{cls:'lvl',text:c.prog+'/'+c.goal}));
    var bar=el('div',{cls:'bar'}); var i2=el('i'); i2.style.width=Math.min(100,(c.prog/c.goal)*100)+'%';
    bar.appendChild(i2); info.appendChild(bar);
    row.appendChild(info);
    row.appendChild(el('div',{cls:'rw',html:c.done?'<span class="badge">'+Tr('done')+'</span>':'\u25c6 '+c.reward,style:'color:#ffd166'}));
    p.appendChild(row);
  }
  backBtn(p);
};

/* ---------------- достижения + бестиарий ---------------- */
UI.showAch=function(){
  var p=scr(true);
  head(p,Tr('ach'),Tr('ach_hint'));
  var st=Game._achStats();
  var list=el('div',{cls:'list'});
  C.ACHIEVEMENTS.forEach(function(a){
    var got=!!Game.save.ach[a.id];
    var row=el('div',{cls:'ach'+(got?' got':' locked')});
    var im=el('img',{src:A.url(a.icon),alt:''});
    im.onerror=function(){ this.style.visibility='hidden'; };
    row.appendChild(im);
    var info=el('div',{cls:'info'});
    info.appendChild(el('div',{cls:'name',text:Tr('a_'+a.stat)+' \u2265 '+a.goal}));
    info.appendChild(el('div',{cls:'prg',text:(got?Tr('ach_got'):Math.min(st[a.stat]||0,a.goal)+' / '+a.goal)}));
    row.appendChild(info);
    row.appendChild(el('div',{cls:'rw',text:'\u25c6 '+a.reward}));
    list.appendChild(row);
  });
  p.appendChild(list);
  var g=el('div',{cls:'codexgrid',style:'margin-top:12px'});
  Object.keys(C.ENEMIES).forEach(function(k){
    var found=!!(Game.save.codex||{})[k];
    var cell=el('div',{cls:'cell'+(found?' found':' miss')});
    var sp=C.ENEMIES[k].spr[0];
    var im=el('img',{src:A.url(sp),alt:''});
    im.onerror=function(){ this.style.visibility='hidden'; };
    cell.appendChild(im);
    cell.appendChild(el('div',{text:found?Tr('e_'+k):'?'}));
    if(found&&C.ENEMIES[k].tip) cell.appendChild(el('div',{cls:'tip',text:Tr(C.ENEMIES[k].tip)}));
    g.appendChild(cell);
  });
  p.appendChild(g);
  backBtn(p);
};

/* ---------------- как играть ---------------- */
UI.showHowTo=function(){
  var p=scr();
  head(p,Tr('howto'));
  for(var i=1;i<=7;i++){   // 7-й блок — мета-слой (цель дня, серия, режимы): без него
                         // крючки возврата остаются невидимыми для игрока
    p.appendChild(el('h2',{text:Tr('howto_t'+i)}));
    p.appendChild(el('p',{text:Tr('howto_d'+i)}));
  }
  backBtn(p);
};

/* ---------------- настройки (без кнопки «на весь экран») ---------------- */
UI.showSettings=function(){
  var p=scr();
  head(p,Tr('settings'));
  var sv=Game.save;
  var lg=el('div',{cls:'lang-toggle'});
  ['ru','en'].forEach(function(l){
    var b=el('button',{text:l.toUpperCase()});
    if(window.curLang===l) b.className='active';
    b.onclick=function(){ window.strings_set(l); Game.setLang(l); sv.lang=l; S.save(sv); A.click(); UI.showSettings(); };
    lg.appendChild(b);
  });
  p.appendChild(lg);
  function slider(label,key){
    p.appendChild(el('div',{cls:'stat',html:'<span>'+label+'</span><b id="v_'+key+'">'+Math.round(sv[key]*100)+'%</b>'}));
    var r=el('input',{cls:'rng'}); r.type='range'; r.min='0'; r.max='100'; r.value=String(Math.round(sv[key]*100));
    r.oninput=function(){ sv[key]=+r.value/100; document.getElementById('v_'+key).textContent=r.value+'%'; A.setVol(sv.vol,sv.music,sv.sfx); };
    r.onchange=function(){ S.save(sv); };
    p.appendChild(r);
  }
  slider(Tr('volume'),'vol'); slider(Tr('music'),'music'); slider(Tr('sfx'),'sfx');
  function toggle(label,key,fn){
    var row=el('div',{cls:'stat'});
    row.appendChild(el('span',{text:label}));
    var b=btn(sv[key]?Tr('on'):Tr('off'),'',function(){ sv[key]=!sv[key]; S.save(sv); if(fn)fn(); UI.showSettings(); });
    b.style.width='auto'; b.style.margin='0'; b.style.padding='6px 14px';
    row.appendChild(b); p.appendChild(row);
  }
  toggle(Tr('autofire'),'autofire',function(){ window.I.autoFire=Game.save.autofire; });
  toggle(Tr('tapdash'),'tapdash');
  toggle(Tr('aimassist'),'aimassist');
  toggle(Tr('shake_on'),'shake');
  if(navigator.vibrate!==undefined) toggle(Tr('haptics'),'haptics');
  toggle(Tr('soft_on'),'soft');
  toggle(Tr('hudbig_on'),'hudbig');
  toggle(Tr('bigship_on'),'bigship');
  toggle(Tr('noflash_on'),'noflash');
  /* window.confirm на витрине Яндекс Игр — риск модерации (нативный диалог
     поверх игры) и сломанный вид на телефоне. Делаем подтверждение самой игрой:
     то же «сбросить?» второй кнопкой в том же ряду. */
  var rrow=el('div',{cls:'row'});
  var rbtn=btn(Tr('reset'),'',function(){
    rbtn.textContent=Tr('reset_q'); rbtn.className='btn danger';
    rbtn.onclick=function(){
      var lang=sv.lang;
      var d=S.default(); d.lang=lang; S.save(d); Game.save=d; window.I.autoFire=d.autofire;
      A.confirm(); UI.showMenu();
    };
    setTimeout(function(){ if(rbtn.isConnected){ rbtn.textContent=Tr('reset'); rbtn.className='btn'; } },4000);
  });
  rrow.appendChild(rbtn); p.appendChild(rrow);
  backBtn(p);
};

/* ---------------- выбор модуля в тайнике ----------------
   Мир на время выбора стоит: это не «магазин», а решение внутри забега.
   Карточки — те же .upg-строки, что в ангаре, чтобы не учить новый язык UI. */
UI.showMods=function(){
  var p=scr(); p.classList.add('mods');
  head(p,Tr('mods_title'),Tr('mods_sub')+' \u00b7 '+(Game.mods.length)+'/'+C.MOD_MAX);
  var list=el('div',{cls:'modlist'});
  (Game.modOffer||[]).forEach(function(m){
    var c=el('div',{cls:'upg mod',style:'border-color:'+(C.MOD_RAR[m.rar]||'#4fd1ff')+'55'});
    c.appendChild(el('img',{cls:'cicon',src:A.url(m.spr),alt:''}));
    var info=el('div',{cls:'info'});
    info.appendChild(el('div',{cls:'name',text:Tr(m.name)}));
    info.appendChild(el('div',{cls:'desc',text:Tr(m.desc)}));
    info.appendChild(el('div',{cls:'lvl',style:'color:'+(C.MOD_RAR[m.rar]||'#4fd1ff'),text:Tr('rar_'+m.rar)}));
    c.appendChild(info);
    c.appendChild(btn(Tr('mods_take'),'primary',function(){ Game._takeMod(m.id); }));
    list.appendChild(c);
  });
  p.appendChild(list);
  var sk=C.MOD_SKIP(Game.level);
  p.appendChild(btn(Tr('mods_skip')+'  +'+sk+' \u25c6','',function(){ Game._skipMod(); }));
  p.appendChild(el('p',{cls:'muted',style:'font-size:12px;margin-top:8px',text:Tr('mods_hint')}));
};

/* ---------------- пауза ---------------- */
UI.showPause=function(){
  var p=scr();
  head(p,Tr('pause'),Tr('lvl_word')+' '+Game.level);
  /* пауза — это часто момент «может, хватит на сегодня». Крючки возврата
     (сутки / неделя / соперник / счётчик за заход) должны быть видны именно
     здесь, а не только в меню, куда игрок ещё не вернулся */
  try{
    var _sv=Game.save, _pt=[], _S=window.S;
    var _g=_S.dgoal(_sv); _pt.push('\u2605 '+_g.n+'/'+_g.need);
    var _w=_S.week(_sv); if(!_w.all) _pt.push('\u2b61 '+_w.n+'/'+_w.next);
    var _r=_S.rival(_sv); _pt.push('\u265b '+(_r.beat?'\u2713':U.formatNum(_r.score)));
    var _ss=_sv.sess||{n:0};
    p.appendChild(el('div',{cls:'stat',html:'<span>'+Tr('today_word')+'</span><b style="color:#8fe8ff">'+
      parts_join(_pt)+' \u00b7 '+Tr('sess_word')+' '+(_ss.n||0)+'</b>'}));
  }catch(e){_e("js/ui.js:744",e)}
  p.appendChild(btn(Tr('resume'),'primary',function(){ Game.togglePause(); }));
  p.appendChild(btn(Tr('restart'),'',function(){ UI.hideOverlay(); Game.retry(); }));
  p.appendChild(btn(Tr('shop'),'',function(){ UI.showShop(); }));
  p.appendChild(btn(Tr('exit'),'',function(){ Game.quitToMenu(); UI.showMenu(); }));
  p.appendChild(el('p',{cls:'muted',style:'font-size:12px;margin-top:10px',
    /* на тач-устройстве, где ещё не трогали экран, usingTouch() false —
       и пауза подсказывала бы мышь человеку с телефоном в руках */
    text:(window.I.usingTouch()||(window.I.capable()&&!window.I.mouse.used))?
      Tr('hint_touch2'):Tr('hint_pc2')}));
};

/* ---------------- результат уровня ----------------
   Порядок кнопок — под удержание: после победы сразу «следующий сектор»,
   после поражения сразу «ещё раз» (мгновенный рестарт дешевле рекламы). */
function parts_join(a){ return a.join(' \u00b7 '); }
function _deathTip(k){
  if(!k) return '';
  if(k.indexOf('e_')===0){ var e=C.ENEMIES[k.slice(2)]; if(e&&e.tip) return Tr(e.tip); }
  if(k.indexOf('b_')===0) return Tr('tip_boss');
  if(k==='src_rock') return Tr('tip_rock');
  if(k==='src_front') return Tr('tip_front');
  if(k==='src_storm') return Tr('tip_storm');
  if(k==='src_vortex') return Tr('tip_vortex');
  if(k==='src_mine') return Tr('tip_mine');
  return Tr('tip_generic');
}
UI.showResult=function(win){
  var p=scr(); p.classList.add('res');
  var sv=Game.save;
  p.appendChild(el('h1',{text:win?Tr('win'):Tr('lose'),style:win?'color:#57e08c':'color:#ff5c72'}));
  p.appendChild(el('p',{cls:'muted',text:Tr('lvl_word')+' '+Game.level+' \u00b7 '+(C.levelName(Game.level)||'')}));
  if(win){
    var st=Game.resultStars||1;
    p.appendChild(el('div',{cls:'stars',text:'\u2605'.repeat(st)+'\u2606'.repeat(3-st),
      style:'font-size:'+((window.innerHeight||800)<640?22:34)+'px;text-align:center;color:#ffd166;margin:8px 0;letter-spacing:6px'}));
  }
  var rows=[
    [Tr('earned'),'\u25c6 '+U.formatNum(Game.runCredits)],
    [Tr('time_s'),Math.floor(Game.time/60)+':'+('0'+(Math.floor(Game.time)%60)).slice(-2)],
  ];
  var _mk=Game.objective&&Game.objective.kind;
  if(_mk&&_mk!=='clear'){
    /* строка про тип сектора: что именно игрок сделал и сколько это дало.
       Без этого награда за миссию тонет в общей сумме «Earned» */
    var _st=(_mk==='purge')?('+'+Game.objective.nests+'/'+Game.objective.nestsNeed+' '+Tr('obj_nests'))
          :(_mk==='escort')?(Tr('ms_escort_ok')+' '+Math.round(100*U.CLAMP(((Game.world&&Game.world.convoy)?Game.world.convoy.hp:0)/
              Math.max(1,(Game.world&&Game.world.convoy)?Game.world.convoy.hpMax:1)),0,1)+'%')
          :(_mk==='sprint')?(Game.objective.checks+'/'+Game.objective.checksNeed+' '+Tr('obj_rings')):'';
    rows.push([C.MISSIONS[_mk].icon+' '+Tr('ms_'+_mk),
      '<span style="color:'+(win?'#57e08c':'#ff8fa3')+'">'+_st+
      (win?(' \u00b7 +'+U.formatNum(Game._mBonus||0)+' \u25c6'):(' \u00b7 '+Tr('off')))+'</span>']);
  }
  if(Game.mods&&Game.mods.length){
    var mnames=Game.mods.map(function(id){ var m=C.MOD_BY[id]; return m?Tr(m.name):id; });
    rows.push([Tr('mods_s'),'<span style="color:'+(win?'#4fd1ff':'#ff8fa3')+'">'+
      mnames.join(' \u00b7 ')+'</span>']);
    if(!win) rows.push(['', '<span style="color:#ff8fa3;font-size:12px">'+Tr('mods_lost')+'</span>']);
  }
  if(Game.endless){
    var eS=(Game._eSectors||0);
    rows.push([Tr('endless_run'),'<span style="color:#57e08c">'+eS+' · '+Tr('endless_best')+': '+
      ((Game.save.endless&&Game.save.endless.best)||0)+'</span>']);
  }
  if(Game.hunt){
    rows.push([Tr('hunt_run'),'<span style="color:#57e08c">'+(Game._hSectors||0)+'/'+C.HUNT.count+
      ' · '+Tr('hunt_best')+': '+((Game.save.hunt&&Game.save.hunt.best)||0)+'</span>']);
  }
  /* На коротких экранах (320x568 и ландшафт телефона) экран результата не влезает,
     а главная кнопка «следующий сектор» уезжает за сгиб — это прямая потеря D1.
     Статистика боя склеивается в одну строку. */
  if((window.innerHeight||800)<640){
    rows.push([Tr('kills_s')+' / '+Tr('ore_s'),Game.runKills+' / '+Game.runOre]);
  } else {
    rows.push([Tr('kills_s'),String(Game.runKills)]);
    rows.push([Tr('ore_s'),String(Game.runOre)]);
  }
  /* после поражения важно показать, как близко были цели сектора: «12/20»
     тянет переиграть, «проиграл всухую» — нет */
  function convoyProgress(){
    var cv=(Game.world&&Game.world.convoy)||null;
    if(!cv) return 0;
    return Math.round(100*U.CLAMP(cv.wi/(cv.wp.length||1),0,1));
  }
  /* DS-071: «что сделать», а не только «кто убил». Совет строится по составу
     угроз сектора — это план на следующий заход, а не отчёт о прошлом. */
  if(!win){ try{
    var adv=Game._advice?Game._advice():[];
    if(adv.length){
      var ab=el('div',{cls:'adv'});
      ab.appendChild(el('b',{text:Tr('adv_title')}));
      for(var ai=0;ai<adv.length;ai++) ab.appendChild(el('span',{text:'\u2022 '+adv[ai]}));
      p.appendChild(ab);
    } }catch(e){_e("js/ui.js:adv",e)} }
  if(!win){
    var o=Game.objective;
    /* цели зависят от типа сектора: «12/0» в гонке или «0/0» в зачистке
       гнёзд выглядят как сломанный экран */
    var main=(o.kind==='purge')?[Tr('obj_nests'),o.nests+'/'+o.nestsNeed]
           :(o.kind==='escort')?[Tr('obj_convoy'),convoyProgress()+'%']
           :(o.kind==='sprint')?[Tr('obj_front'),Math.floor(Game.time/60)+':'+('0'+(Math.floor(Game.time)%60)).slice(-2)]
           :[Tr('obj_kills'),o.kills+'/'+o.killsNeed];
    rows.splice(1,0,main);
    if(o.oreNeed>0) rows.splice(2,0,[Tr('obj_ore'),o.ore+'/'+o.oreNeed]);
  }
  if(!Game.chal && (Game.chain||0)>1){
    rows.push([Tr('chain_word'),'<span style="color:#57e08c">'+Game.chain+' \u00b7 +'+
      U.formatNum(Game._chainBonus||0)+' \u25c6</span>']);
  }
  /* «ещё один заход» должен быть виден до нажатия «Дальше»: бонус серии растёт,
     и цифра следующего шага — главный крючок текущей сессии */
  if(Game._chest) rows.push([Tr('chest_word'),'<span style="color:#ffd166">\u26a1 +'+
    U.formatNum(Game._chest)+' \u25c6</span>']);
  /* цель суток: «ещё N секторов и награда» — самый дешёвый способ удержать
     внутри текущей сессии, и её видно на экране результата */
  if(!Game.chal){ try{
    var _dg=S.dgoal(sv);
    if(_dg.claimed) rows.push([Tr('dgoal_word'),'<span style="color:#57e08c">\u2713 '+
      _dg.n+'/'+_dg.need+'</span>']);
    else if(_dg.done) rows.push([Tr('dgoal_word'),'<span style="color:#ffd166">\u2605 '+_dg.n+'/'+
      _dg.need+' \u00b7 +'+U.formatNum(_dg.reward)+' \u25c6 \u00b7 '+Tr('dgoal_take')+'</span>']);
    else rows.push([Tr('dgoal_word'),'<span style="color:#8fe8ff">'+_dg.n+'/'+_dg.need+
      ' \u00b7 '+Tr('dgoal_left')+' '+(_dg.need-_dg.n)+'</span>']);
    var _ss=sv.sess||{n:0,t:0};
    /* строка про сессию — справочная: на очень низком экране её нет, чтобы
       «следующий сектор» оставался единственным решением */
    rows.push([Tr('sess_word'),'<span style="color:#8fa3c9">'+_ss.n+' \u00b7 '+
      Math.max(1,Math.round((Date.now()-_ss.t)/60000))+' '+Tr('min_word')+
      ((sv.sessBest&&sv.sessBest.n)?(' \u00b7 '+Tr('sess_best')+' '+sv.sessBest.n):'')+'</span>',1]);
    /* соперник дня: «побей чужой результат за сектор» — асинхронный вызов,
       его видно и здесь, и в меню; серия побед даёт надбавку */
    var _rv=S.rival(sv), _close=!!(_rv.miss&&_rv.miss<_rv.score*0.15);
    var _rvs;
    if(_rv.beat){
      _rvs='<span style="color:#57e08c">\u2713 '+Tr('rival_beat');
      if(_rv.streak>1) _rvs+=' \u00b7 '+Tr('rival_streak')+' '+_rv.streak;
      _rvs+='</span>';
    } else {
      /* «впритык» подсвечивается золотым: проиграть 3% планки — это не поражение,
         а «ещё один сектор», и это надо видеть одним взглядом */
      _rvs='<span style="color:'+(_close?'#ffd166':'#ff8fa3')+'">\u25c6 '+U.formatNum(_rv.score);
      if(_rv.miss){ _rvs+=' \u00b7 '+Tr('rival_miss')+' '+U.formatNum(_rv.miss);
        if(_close) _rvs+=' \u00b7 '+Tr('rival_close'); }
      _rvs+='</span>';
    }
    var _wk=S.week(sv), _wks=(!_wk.all)?(_wk.done?('<span style="color:#ffd166">'+_wk.n+'/'+_wk.next+
      ' \u00b7 +'+U.formatNum(_wk.reward)+' \u25c6</span>')
      :('<span style="color:#8fa3c9">'+_wk.n+'/'+_wk.next+'</span>')):null;
    /* на телефоне экран результата и так длиннее окна: три крючка возврата
       (сутки / неделя / соперник) склеиваются в одну строку «сегодня» */
    if((window.innerHeight||800)<900){
      var _dgs=_dg.n+'/'+_dg.need;
      rows.push([Tr('today_word'),'<span style="color:#8fe8ff">\u2605 '+_dgs+
        (_wks?(' \u00b7 \u2b61 '+_wk.n+'/'+_wk.next):'')+(' \u00b7 \u265b ')+
        (_rv.beat?'<span style="color:#57e08c">\u2713</span>':
          ('<span style="color:'+((_rv.miss&&_rv.miss<_rv.score*0.15)?'#ffd166':'#ff8fa3')+'">'+
           U.formatNum(_rv.score)+(_rv.miss?(' \u2212'+U.formatNum(_rv.miss)):'')+
           ((_rv.miss&&_rv.miss<_rv.score*0.15)?(' '+Tr('rival_close')):'')+'</span>'))+'</span>']);
    } else {
      if(_wks) rows.push([Tr('week_word'),_wks,1]);
      rows.push([Tr('rival_word'),_rvs]);
    }
  }catch(e){_e("js/ui.js:906",e)} }
  if(win && !Game.chal && Game.level<C.LEVELS){
    var nx1=(Game.chain||0)+1, left=(C.CHEST_EVERY-(nx1%C.CHEST_EVERY))%C.CHEST_EVERY;
    rows.push([Tr('chain_next'),'<span style="color:#57e08c">'+nx1+
      ' \u00b7 +'+U.formatNum(C.chainBonus(nx1+1))+' \u25c6'+
      (left>0?(' \u00b7 '+Tr('chest_in')+' '+left):(' \u00b7 \u26a1 '+Tr('chest_word')))+
      '</span>']);
  }
  /* рейд дня: на экране результата игрок решает, идти ли ещё раз —
     поэтому напоминание о ×2 должно быть здесь, а не только в меню */
  if(!Game.chal){ try{
    var _rr=S.raidState(sv);
    if(Game._raid) rows.push([Tr('raid_word'),'<span style="color:#ffd166">\u2694 \u00d7'+
      C.RAID.mult+' \u00b7 +'+U.formatNum(Game._raid)+' \u25c6</span>']);
    else if(_rr.used) rows.push([Tr('raid_word'),'<span style="color:#8fa3c9">\u2713 '+Tr('raid_used')+'</span>']);
    else if(_rr.open) rows.push([Tr('raid_word'),'<span style="color:#ffd166">\u2694 \u00d7'+
      C.RAID.mult+' \u00b7 '+Tr('raid_now')+'</span>']);
    else if(_rr.armed) rows.push([Tr('raid_word'),'<span style="color:#8fa3c9">\u2694 \u00d7'+
      C.RAID.mult+' \u00b7 '+Tr('raid_in')+' '+S.jobTime(_rr.left)+'</span>']);
  }catch(e){_e("js/ui.js:925",e)} }
  if(Game.bonus){
    var b=Game.bonus, ok=Game._bonusOk();
    rows.push([Tr('bonus_s'),'<span style="color:'+(ok?'#57e08c':'#ff8fa3')+'">'+
      (Tr('b_'+b.id)||'').replace('N',b.n)+' \u00b7 '+(ok?Tr('done'):Tr('off'))+'</span>']);
  }
  rows.forEach(function(r){ p.appendChild(el('div',{cls:'stat'+(r[2]?' opt':''),
    html:'<span>'+r[0]+'</span><b>'+r[1]+'</b>'})); });
  if(!win && Game.lastDeathSrc){
    var k=Game.lastDeathSrc;
    p.appendChild(el('div',{cls:'stat',html:'<span>'+Tr('killed_by')+'</span><b style="color:#ff8fa3">'+Tr(k)+'</b>'}));
    /* «смерть должна учить» (бенчмарк death-loop): не только кто убил, но и что
       с этим делать в следующий заход — иначе поражение = «неповезло» */
    var tip=_deathTip(k);
    if(tip) p.appendChild(el('div',{cls:'stat opt',html:'<span>'+Tr('lose_tip')+
      '</span><b style="color:#8fe8ff">'+tip+'</b>'}));
  }
  /* цель суток выполнена в этом забеге — награду забирают СРАЗУ здесь, а не
     через меню: каждый лишний экран между «заработал» и «получил» стоит
     части игроков (исследование: награда должна быть в естественной точке
     решения — конец сектора) */
  if(!Game.chal){ try{
    var _dg2=S.dgoal(sv);
    if(_dg2.done&&!_dg2.claimed){
      var bg=el('button',{cls:'btn gold',type:'button',style:'margin-top:6px'});
      bg.innerHTML='\u2605 '+Tr('dgoal_word')+' '+_dg2.n+'/'+_dg2.need+
        '  +'+U.formatNum(_dg2.reward)+' \u25c6';
      bg.onclick=function(){ var r=S.dgoalClaim(sv); if(r){ A.confirm();
          try{ window.YSDK.goal('daily_goal_claim'); }catch(e){_e("js/ui.js:953",e)} }
        UI.showResult(true); };
      p.appendChild(bg);
    } }catch(e){_e("js/ui.js:956",e)} }
  var rec=sv.rec&&sv.rec[Game.level];
  if(rec&&rec.t){
    var line=Tr('rec_word')+' \u23f1 '+Math.floor(rec.t/60)+':'+('0'+(rec.t%60)).slice(-2)+
      ' \u00b7 \u25c6 '+U.formatNum(rec.cr||0)+(rec.cb?(' \u00b7 x'+rec.cb):'');
    p.appendChild(el('div',{cls:'stat opt',html:'<span>'+line+'</span><b style="color:'+(Game._newRec?'#57e08c':'#8fa3c9')+'">'+
      (Game._newRec?Tr('new_rec'):'')+'</b>'}));
  }
  creditsLine(p);
  var primary=function(){ if(win&&Game.chal){ Game.quitToMenu(); UI.showMenu(); }
    else if(win&&(Game.endless||Game.hunt||Game.level<C.LEVELS)) Game._spendAd(function(){ Game.nextLevel(); });
    else if(Game.endless&&!win) Game.startEndless();
    else if(Game.hunt&&!win) Game.startHunt();
    else Game.retry(); };
  UI._keys({'enter':primary,'r':function(){ Game.retry(); },
            'escape':function(){ Game.quitToMenu(); UI.showMenu(); }});
  /* если итоги не влезают в панель — переносим главную кнопку в конец списка
     и приклеиваем к низу: игрок всегда видит, куда идти дальше */
  /* (старая «приклейка» главной кнопки в конец удалена: DS-070 делает
     липкую панель действий UI._resBar — она ниже всего списка) */
  var nx=UI._nextStep(sv);
  if(win && Game.chal){
    p.appendChild(el('div',{cls:'stat',html:'<span>'+Tr('chal_word')+': '+Tr(Game.chal.name)+
      '</span><b style="color:#57e08c">'+Tr('chal_done')+' \u00b7 '+Tr('chal_streak')+' '+Game._chalWin+'</b>'}));
    p.appendChild(btn(Tr('menu'),'primary',function(){ Game.quitToMenu(); UI.showMenu(); }));
    p.appendChild(btn(Tr('chal_again'),'',function(){ Game.retry(); }));
  }
  else if(win && (Game.endless||(Game.hunt&&Game.level<C.LEVELS)||Game.level<C.LEVELS)){
    /* если соперник был «впритык», главной становится кнопка повторить сектор:
       цель почти достигнута, а «следующий сектор» уводит игрока от неё */
    var _closeTry=!!(_rv&&!_rv.beat&&_rv.miss&&_rv.miss<_rv.score*0.15);
    if(_closeTry) p.appendChild(btn('\u265b '+Tr('rival_again'),'primary',function(){ Game.retry(); }));
    p.appendChild(btn(Tr('next'),_closeTry?'':'primary',function(){ Game._spendAd(function(){ Game.nextLevel(); }); }));
  }
  if(win && Game.hunt && Game.level>=C.LEVELS){
    p.appendChild(el('p',{text:Tr('hunt_done'),style:'color:#ffd166;font-weight:700;text-align:center;margin:10px 0'}));
    p.appendChild(btn('☠ '+Tr('hunt_again'),'primary',function(){ Game.startHunt(); }));
    var hR=Game._hRes||null;
    p.appendChild(el('p',{cls:'muted',style:'font-size:12px',
      text:Tr('hunt_hint')+(hR&&hR.beat?(' · '+Tr('endless_new')+' '+hR.best):'')}));
  }
  if(!win && Game.hunt){
    p.appendChild(btn('☠ '+Tr('hunt_again'),'primary',function(){ Game.startHunt(); }));
    var hR2=Game._hRes||null;
    p.appendChild(el('p',{cls:'muted',style:'font-size:12px',
      text:Tr('hunt_hint')+(hR2&&hR2.beat?(' · '+Tr('endless_new')+' '+hR2.best):'')}));
  }
  if(!win && Game.endless){
    p.appendChild(btn('∞ '+Tr('endless_again'),'primary',function(){ Game._spendAd(function(){ Game.startEndless(); }); }));
    var eR=Game._eRes||null;
    p.appendChild(el('p',{cls:'muted',style:'font-size:12px',
      text:Tr('endless_hint')+(eR&&eR.beat?(' · '+Tr('endless_new')+' '+eR.best):'')}));
  }
  if(win && Game.level>=C.LEVELS && !Game.endless && !Game.hunt){
    p.appendChild(el('p',{text:Tr('campaign_done'),style:'color:#57e08c;font-weight:700;text-align:center;margin:10px 0'}));
    p.appendChild(btn('∞ '+Tr('endless_go'),'primary',function(){ Game.startEndless(); }));
    p.appendChild(btn(Tr('levels'),'',function(){ UI.showLevels(); }));
  }
  /* в бесконечном забеге «заново» означало бы «продолжать уже засчитанный забег»,
     поэтому там одна кнопка — новый забег с 51-го сектора */
  if(!win && !Game.endless && !Game.hunt) p.appendChild(btn(Tr('retry'),'primary',function(){ Game.retry(); }));
  var _adOK=!!(window.YSDK&&window.YSDK.adsOk&&window.YSDK.adsOk());
  if(win && !Game._doubled && _adOK) p.appendChild(btn('\u25c6\u00d72  '+Tr('ad_x2'),'gold adbtn',function(){ Game._adDouble(); }));
  if(!win && !Game._revivedUsed && _adOK) p.appendChild(btn('\u21ba  '+Tr('ad_revive'),'gold adbtn',function(){ Game._adRevive(); }));
  /* DS-071: первые два сектора игрок держит кредиты и не понимает, что их
     можно потратить. Кнопка ангара подсвечивается, пока не куплен хоть один
     модуль — это самый дешёвый способ довести игрока до первой прокачки. */
  var _nobuy=0; for(var _uk in (sv.upgrades||{})) if(sv.upgrades[_uk]>0) _nobuy++;
  var _firstBuy=(_nobuy===0 && (sv.credits||0)>=60);
  var _shopBtn=btn(Tr('shop'),_firstBuy?'secbtn gold':'secbtn',function(){ UI.showShop(); });
  p.appendChild(_shopBtn);
  if(_firstBuy && Game.level<=3){
    Game._pendHint=Game._pendHint||[]; Game._pendHint.push([Tr('tut_shop_first'),4.2]);
  }
  if(!(win && Game.chal)) p.appendChild(btn(Tr('menu'),'secbtn',function(){ Game.quitToMenu(); UI.showMenu(); }));
  if(nx){
    p.appendChild(el('h2',{text:Tr('next_step'),style:'margin-top:12px'}));
    nx.forEach(function(r){ p.appendChild(el('div',{cls:'stat',html:'<span>'+r[0]+'</span><b style="color:#ffd166">'+r[1]+'</b>'})); });
  }
  if(!win) p.appendChild(el('p',{cls:'muted',style:'font-size:12px',
    text:Tr('lose_kept')+' \u00b7 \u25c6 '+U.formatNum(Game.runCredits)}));
  UI._resBar(p);
};
/* P0 DS-070: на телефоне экран результата длиннее окна, и главная кнопка
   («следующий сектор») оказывалась под «Ангаром» и «Меню» — игрок не видел,
   куда идти дальше (замер _qa/n70/result_390x844.png: «Next sector» под сгибом).
   Все действия собраны в липкую нижнюю панель: [главная] [реклама ×2/ревайв],
   вторичные — текстовыми ссылками. Панель приклеена к низу панели результата,
   поэтому решение всегда под большим пальцем. */
UI._resBar=function(p){
  try{
    var old=p.querySelector('.resbar'); if(old) old.remove();
    var prim=p.querySelector('.btn.primary'), ad=p.querySelector('.btn.adbtn');
    var secs=[].slice.call(p.querySelectorAll('.btn.secbtn'));
    if(!prim&&!ad) return;
    var bar=el('div',{cls:'resbar'}), main=el('div',{cls:'rbmain'}), links=el('div',{cls:'rblinks'});
    if(prim) main.appendChild(prim);
    if(ad) main.appendChild(ad);
    bar.appendChild(main);
    secs.forEach(function(b){ b.classList.add('link'); links.appendChild(b); });
    if(links.childNodes.length) bar.appendChild(links);
    p.appendChild(bar); p.classList.add('hasbar');
    p.scrollTop=0;
  }catch(e){_e("js/ui.js:1058",e)}
};

/* ---------------- «что делать дальше»: самая дешёвая покупка, контракт, достижение -------- */
UI._nextStep=function(sv){
  var out=[];
  var best=null;
  C.UPGRADE_ORDER.forEach(function(k){
    var lv=sv.upgrades[k]||0; if(lv>=C.UPGRADES[k].max) return;
    var c=C.upgCost(k,lv);
    if(!best||c<best.c) best={k:k,c:c,lv:lv};
  });
  if(best){
    var sh=C.STAT_SHOW[C.UPGRADES[best.k].stat];
    out.push([Tr('n_shop'),Tr(sh?sh.k:('st_'+best.k))+' \u00b7 \u25c6'+U.formatNum(best.c)+(sv.credits>=best.c?' \u2713':'')]);
  }
  var bc=null;
  for(var id in (sv.contracts||{})){
    var c=sv.contracts[id]; if(c.done) continue;
    var f=(c.prog||0)/c.goal;
    if(!bc||f>bc.f) bc={f:f,c:c};
  }
  if(bc) out.push([Tr('n_contract'),Tr(bc.c.name)+' \u00b7 '+bc.c.prog+'/'+bc.c.goal+' \u00b7 \u25c6'+bc.c.reward]);
  var st=Game._achStats(), ba=null;
  C.ACHIEVEMENTS.forEach(function(a){
    if(sv.ach[a.id]) return;
    var cur=st[a.stat]||0, f=cur/a.goal;
    if(f>0.35 && (!ba||f>ba.f)) ba={f:f,a:a,cur:cur};
  });
  if(ba) out.push([Tr('n_ach'),Tr('a_'+ba.a.stat)+' \u2265 '+ba.a.goal+' \u00b7 '+ba.cur+'/'+ba.a.goal]);
  return out.slice(0,3);
};

/* ---------------- тост достижения ----------------
   Очередь: на экране живёт не больше трёх, остальные выходят по очереди. */
var _tq=[], _tbusy=false;
UI.toast=function(a,label){ _tq.push([a,label]); UI._flushT(); };
UI._flushT=function(){
  var box=document.getElementById('toasts'); if(!box||_tbusy) return;
  var live=box.querySelectorAll('.toast').length;
  if(live>=3||!_tq.length) return;
  _tbusy=true;
  var item=_tq.shift(); var a=item[0], label=item[1];
  var t=el('div',{cls:'toast'});
  var im=el('img',{src:window.A.url(a.icon),alt:''});
  im.onerror=function(){ this.style.display='none'; };
  t.appendChild(im);
  var d=el('div');
  d.appendChild(el('b',{text:label}));
  d.appendChild(el('span',{text:Tr('a_'+a.stat)+' \u2265 '+a.goal+'  \u00b7  \u25c6 '+a.reward}));
  t.appendChild(d);
  box.appendChild(t);
  setTimeout(function(){ if(t.parentNode) t.parentNode.removeChild(t); _tbusy=false; UI._flushT(); },4000);
  UI._flushT();
};

UI.init=function(){
  UI.root=document.getElementById('overlay');
};
})();
