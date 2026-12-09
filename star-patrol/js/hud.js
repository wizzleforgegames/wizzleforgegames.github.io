/* hud.js — интерфейс поверх мира: полосы, цели, миникарта, тач-стики, маркеры */
(function(){
"use strict";
var U=window.G.utils, C=window.C, A=window.A, I=window.I, Game=window.G.Game;
var Tr=window.Tr;
var HUD={};
var narrow=false, short=false;
window.HUD=HUD;
var F='Rubik,Arial,sans-serif';
var mmW=0;

function panel(ctx,x,y,w,h,al){
  ctx.save();
  ctx.fillStyle='rgba(4,8,18,'+(al||0.55)+')';
  ctx.beginPath();
  var r=7;
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle='rgba(159,178,216,0.18)'; ctx.lineWidth=1; ctx.stroke();
  ctx.restore();
}
function bar(ctx,x,y,w,h,f,col){
  f=U.CLAMP(f,0,1);
  ctx.fillStyle='rgba(255,255,255,0.12)'; ctx.fillRect(x,y,w,h);
  ctx.fillStyle=col; ctx.globalAlpha=0.92; ctx.fillRect(x,y,w*f,h); ctx.globalAlpha=1;
}

/* Полоски корпуса/щита/энергии/груза.
   DS-071: на телефоне это была ОТДЕЛЬНАЯ панель высотой 72 px, и вместе с
   панелью целей верхний HUD съедал 20% высоты экрана. Теперь на узких экранах
   полоски рисуются ВНУТРИ панели целей сеткой 2x2 (vitalsMini), а на широких
   остаются отдельной вертикальной панелью (vitals). */
function _vdata(G,p){
  return [
    [Math.max(0,p.hull)/p.hullMax,'#ff5c72',Math.max(0,Math.round(p.hull))+'/'+Math.round(p.hullMax),'\u2764'],
    [Math.max(0,p.shield)/p.shieldMax,'#4fd1ff',Math.round(p.shield)+'/'+Math.round(p.shieldMax),'\u25e6'],
    [p.energy/p.energyMax,'#ffd166','','\u26a1'],
    [p.cargo/p.cargoMax,(p.cargo>=p.cargoMax)?'#ffd166':'#9fb2d8',p.cargo+'/'+p.cargoMax,'\u25c6']
  ];
}
/* ряды полосок без панели — внутрь общей панели целей; возвращает высоту */
function vitalsMini(G,ctx,x,y,w,fs){
  var p=G.player; if(!p) return 0;
  var d=_vdata(G,p), rowH=short?11:13, bh=short?5:6;
  ctx.textBaseline='middle';
  for(var i=0;i<4;i++){
    var cw=(w-(i%2?0:6))/2;
    var cx=x+(i%2)*(w/2), cy=y+((i>>1)|0)*rowH;
    bar(ctx,cx,cy,cw-3,bh,d[i][0],d[i][1]);
    /* значок и цифра лежат ПОВЕРХ полоски: под ними тёмная подложка, а не
       «второй текст со сдвигом» — дубль текста удваивает fillText и ломает
       тест на наложения (текст сам с собой в наложении) */
    ctx.font='700 '+(fs-2)+'px '+F; ctx.textAlign='left';
    var iw=ctx.measureText(d[i][3]).width;
    ctx.fillStyle='rgba(4,8,18,0.78)'; ctx.fillRect(cx,cy-1,iw+3,bh+2);
    ctx.fillStyle=d[i][1]; ctx.fillText(d[i][3],cx+1,cy+bh/2);
    if(d[i][2]){
      ctx.textAlign='right'; ctx.font='600 '+(fs-2)+'px '+F;
      var nw=ctx.measureText(d[i][2]).width;
      ctx.fillStyle='rgba(4,8,18,0.78)'; ctx.fillRect(cx+cw-4-nw-2,cy-1,nw+3,bh+2);
      ctx.fillStyle='#e6eefc'; ctx.fillText(d[i][2],cx+cw-4,cy+bh/2);
    }
  }
  var h=2*rowH;
  /* жизни и цена трюма — в той же полосе, что и последняя строка полосок:
     отдельная «нога» у панели стоила ещё 15 px высоты */
  for(var j=0;j<3;j++){
    ctx.save(); ctx.globalAlpha=j<G.lives?0.95:0.22;
    ctx.fillStyle=j<G.lives?'#e8eefc':'#5a6a86';
    ctx.beginPath(); ctx.arc(x+5+j*11,y+h+1,4,0,U.TAU); ctx.fill(); ctx.restore();
  }
  if(p.sellVal>0){
    ctx.textAlign='right'; ctx.font='700 '+(fs-1)+'px '+F; ctx.fillStyle='#ffd166';
    ctx.fillText('\u25c6 '+U.formatNum(p.sellVal),x+w,y+h+1);
  }
  return h+(short?8:9);
}
vitalsMini.h=2*13+9;   /* пересчитывается внутри, см. vitalsMini */
function vitals(G,ctx,x,y,fs){
  var p=G.player; if(!p) return {w:10,h:10};
  var d=_vdata(G,p);
  var bw=Math.min(170,G.SW*0.19), labW=56;
  var w=bw+labW+10, rowH=16, bh=8, h=4*rowH+16;
  panel(ctx,x,y,w,h);
  var cy=y+6;
  ctx.textBaseline='middle';
  function row(f,col,val){
    bar(ctx,x+6,cy,bw,bh,f,col);
    if(val){ ctx.textAlign='right'; ctx.font='600 '+(fs-1)+'px '+F;
      ctx.fillStyle='rgba(230,238,252,0.9)'; ctx.fillText(val,x+w-6,cy+bh/2+1); }
    cy+=rowH;
  }
  row(d[0][0],d[0][1],d[0][2]); row(d[1][0],d[1][1],d[1][2]);
  row(d[2][0],d[2][1],'');      row(d[3][0],d[3][1],d[3][2]);
  for(var i=0;i<3;i++){
    ctx.save(); ctx.globalAlpha=i<G.lives?0.95:0.2;
    ctx.fillStyle=i<G.lives?'#e8eefc':'#5a6a86';
    ctx.beginPath(); ctx.arc(x+11+i*16,y+h-9,5.5,0,U.TAU); ctx.fill(); ctx.restore();
  }
  if(p.sellVal>0){
    ctx.textAlign='left'; ctx.font='700 '+(fs-1)+'px '+F; ctx.fillStyle='#ffd166';
    ctx.fillText('\u25c6 '+U.formatNum(p.sellVal),x+62,y+h-9);
  }
  return {w:w,h:h};
}
/* Чипы активных эффектов (усиления, ЭМ-глушение). Раньше они рисовались прямо
   под панелью полосок и на телефоне ложились ровно на панель целей (скрин
   390x844: «Magnet 13» поверх заголовка «Sector 25»). */
function _buffchips(G,ctx,x,y,fs){
  var p=G.player; if(!p) return 0;
  var chips=[];
  if(p.buff){
    if(p.buff.over>0)   chips.push(['#ffd166',Tr('pu_over'),p.buff.over,'rgba(4,8,18,0.72)']);
    if(p.buff.shield>0) chips.push(['#4fd1ff',Tr('pu_shield'),p.buff.shield,'rgba(4,8,18,0.72)']);
    if(p.buff.magnet>0) chips.push(['#b388ff',Tr('pu_magnet'),p.buff.magnet,'rgba(4,8,18,0.72)']);
  }
  /* чип глушения оружия: без него «я не стреляю» читается как собственный промах */
  if(p.lockT>0) chips.push(['#ff5c72',Tr('emp_lock'),p.lockT,'rgba(30,8,26,0.82)']);
  if(!chips.length) return 0;
  var cxx=x, total=0, i2;
  for(i2=0;i2<chips.length;i2++){
    ctx.font='700 '+(fs-1)+'px '+F;
    chips[i2][4]=ctx.measureText(chips[i2][1]+' '+Math.ceil(chips[i2][2])).width+14;
    total+=chips[i2][4]+5;
  }
  if(x===null) cxx=Math.max(8,(G.SW-total)/2);
  /* перенос строки: на 320 px четыре чипа в один ряд не влезают и залезают
     под кнопку DASH — уводим ряд на строку выше */
  var maxX=G.SW-8, rowY=y;
  cxx=(x===null)?Math.max(8,(G.SW-total)/2):x;
  for(i2=0;i2<chips.length;i2++){
    var c=chips[i2];
    if(cxx+c[4]>maxX){ cxx=(x===null)?8:x; rowY-=(fs+10); }
    ctx.globalAlpha=0.85; ctx.fillStyle=c[3];
    ctx.fillRect(cxx,rowY,c[4],fs+6);
    ctx.globalAlpha=1; ctx.fillStyle=c[0];
    ctx.fillRect(cxx,rowY,3,fs+6);
    ctx.textAlign='left';
    ctx.fillStyle=(c[0]==='#ff5c72')?'#ffd0e0':'#cfe0ff';
    ctx.fillText(c[1]+' '+Math.ceil(c[2]),cxx+7,rowY+(fs+6)/2);
    cxx+=c[4]+5;
  }
  ctx.globalAlpha=1;
  return fs+10;
}

/* верхняя панель целей: зачистка / добыча / бонус-цель + норма времени */
function objectives(G,ctx,x,y,fs,vit){
  var o=G.objective, d=C.level(G.level), b=G.bonus, mk=o.kind||'clear';
  var w=narrow?Math.min(short?430:250,G.SW-2*12):Math.min(330,G.SW*0.34);
  if(mmW) w=Math.min(w,mmW);
  /* первая строка — цель миссии, а не безликая «зачистка»: игрок должен за
     0.2 с понимать, что от него хотят в этом секторе */
  var rows=[];
  var cv=(G.world&&G.world.convoy)||null, f=(G.world&&G.world.front)||null;
  if(mk==='purge') rows.push([C.MISSIONS.purge.icon+' '+Tr('obj_nests'),o.nests+'/'+o.nestsNeed,
    o.nestsNeed?o.nests/o.nestsNeed:1,'#ffd166']);
  else if(mk==='escort'){ var pr=cv?U.CLAMP(cv.wi/cv.wp.length,0,1):0;
    rows.push([C.MISSIONS.escort.icon+' '+Tr('obj_convoy'),Math.round(pr*100)+'%',pr,'#8fe8ff']); }
  else if(mk==='sprint'){
    /* кольцо = прогресс гонки, цифра рядом = сколько осталось до шторма.
       Без второй цифры гонка превращается в «беги прямо и не думай» */
    /* секунды до фронта, а не «расстояние в единицах»: игрок думает «успею ли»,
       а не «сколько пикселей» */
    var fd=f?Math.abs((f.ax?G.player.x:G.player.y)-f.pos)/Math.max(60,Math.abs(f.spd)):0;
    var fcol=(fd>5)?'#57e08c':(fd>2.4?'#ffd166':'#ff5c72');
    var cn=o.checksNeed||1;
    rows.push([C.MISSIONS.sprint.icon+' '+Tr('obj_rings'),
      o.checks+'/'+cn+(f?(' \u00b7 '+fd.toFixed(1)+'s'):''),
      U.CLAMP(o.checks/cn,0,1),fcol]); }
  else rows.push([Tr('obj_kills'),o.kills+'/'+o.killsNeed,o.killsNeed?o.kills/o.killsNeed:1,'#ff8fa3']);
  if(o.oreNeed>0) rows.push([Tr('obj_ore'),o.ore+'/'+o.oreNeed,o.ore/o.oreNeed,'#9fb2d8']);
  if(mk==='escort'&&cv){ var hp=Math.max(0,cv.hp);
    rows.push([Tr('obj_convoy_hull'),Math.round(hp)+'/'+cv.hpMax,hp/cv.hpMax,
      cv.down>0?'#ff6b6b':(cv.atkT>0?'#ff8fa3':(hp/cv.hpMax>0.5?'#57e08c':'#ffd166'))]); }
  if(b){ var pv=_bonusVal(G,b); rows.push(['\u2606 '+Tr('bonus_word'),pv.s,pv.f,pv.c]); }
  /* строки цели: подпись слева, цифра справа, ПОЛНОШИРИННАЯ полоса под ними.
     Раньше полоса вставлялась между подписью и цифрой, а шаг строки был 14 px:
     цифра предыдущей строки ложилась на полосу следующей (скрин 390x844:
     «Convoy hull 645/645» поверх зелёной полосы бонуса в секторе 6) */
  var rowH=narrow?(short?12:((G.SW<360)?13:14)):((fs>=15)?18:16);
  /* DS-071: в ландшафте телефона высота окна 390 px, и 4 строки целей +
     полоски = 130 px = треть экрана. Строки цели раскладываем в две колонки. */
  var cols=(narrow&&(rows.length>=4||(short&&rows.length>=3)))?2:1;
  var rowRows=Math.ceil(rows.length/cols);
  /* DS-070: на телефоне верхний HUD съедал ~22% высоты: панель целей, под ней
     отдельная плашка таймера нормы, над ней панель полосок. Плашку нормы
     встроили в ту же панель (заголовок + строки + строка статуса), заголовок
     на узких экранах стал короче. Итог: минус одна плашка и минус 4 px шапки. */
  var hdrH=narrow?(short?16:18):26, stripH=narrow?(short?fs+7:fs+8):(fs+10);
  /* DS-071: на телефоне полоски корпуса живут ВНУТРИ этой панели — минус
     отдельная панель (16 px) и минус зазор между панелями (6 px). */
  var vitH=vit?vit.h:0;
  if(vit&&short) vitH=2*11+8;
  if(vit) w=Math.max(w,176);
  var h=hdrH+vitH+rowH*rowRows+(vit?3:6)+stripH;
  panel(ctx,x,y,w,h);
  ctx.textBaseline='middle'; ctx.textAlign='center';
  ctx.font='700 '+(fs+1)+'px '+F; ctx.fillStyle='#cfe0ff';
  var _ttl=(G.endless?('\u221e '+Tr('endless_short')+' \u00b7 '):(G.hunt?('\u2620 '+Tr('hunt_short')+' '+((G._hSectors||0)+1)+'/'+C.HUNT.count+' \u00b7 '):''))+Tr('lvl_word')+' '+G.level+(d.boss?' \u2620':'')+' \u00b7 '+(C.levelName(G.level)||'');
  if(narrow){ ctx.font='700 '+fs+'px '+F;
    while(ctx.measureText(_ttl).width>w-10&&_ttl.indexOf(' \u00b7 ')>=0) _ttl=_ttl.slice(0,_ttl.lastIndexOf(' \u00b7 ')); }
  ctx.fillText(_ttl,x+w/2,y+hdrH/2);
  function row(yy,lab,val,f,col,x0,w0){
    ctx.textAlign='left'; ctx.font='600 '+(fs-1)+'px '+F; ctx.fillStyle='#9fb2d8';
    ctx.fillText(lab,x0,yy);
    ctx.textAlign='right'; ctx.fillStyle=col; ctx.fillText(val,x0+w0,yy);
    bar(ctx,x0,yy+(rowH<16?4:5),w0,rowH<16?3.5:4,f,col);
  }
  if(vit) vit(G,ctx,x+6,y+hdrH,w-12,fs);
  var colW=(w-16-(cols-1)*10)/cols;
  for(var ri=0;ri<rows.length;ri++){
    var cc=(cols>1)?(ri<Math.ceil(rows.length/2)?0:1):0;
    row(y+hdrH+vitH+rowH*(ri-rowRows*cc),rows[ri][0],rows[ri][1],rows[ri][2],rows[ri][3],
        x+8+cc*(colW+10),colW);
  }
  objH=h; objTop=y; objBottom=y+h+2;
  // под панелью: время против нормы на вторую звезду
  // (если бонус-цель — «уложиться в время», строка дублирует строку бонуса в панели)
  var par=G.par||d.par||60, tm=G.time;
  /* строка под панелью целей раньше рисовалась прямо по миру: на скрине
     390x844 таймер «0:12 / 0:42» лежал на астероиде и не читался */
  ctx.save(); ctx.globalAlpha=0.5; ctx.strokeStyle='rgba(159,178,216,0.22)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x+6,y+h-stripH-1); ctx.lineTo(x+w-6,y+h-stripH-1); ctx.stroke(); ctx.restore();
  var _sy=y+h-stripH/2-1;
  if(!(b&&b.id==='fast')){
    ctx.textAlign='right'; ctx.font='600 '+(fs-1)+'px '+F;
    ctx.fillStyle=(tm<par)?'#57e08c':'rgba(207,224,255,0.72)';
    ctx.fillText('\u23f1 '+_mmss(tm)+' / '+_mmss(par),x+w-8,_sy);
  }
  if(b){ ctx.textAlign='left';
    /* честная обратная связь по третьей звезде: «ещё достижимо / уже упущено / получено» */
    var ok=_bonusOk(G), lost=_bonusLost(G);
    ctx.fillStyle=lost?'rgba(255,107,107,.85)':(ok&&G.objective.done?'#57e08c':'#ffd166');
    ctx.fillText('\u2606 '+Tr('bonus_word')+' '+(lost?'\u2717':(ok&&G.objective.done?'\u2713':'\u00b7')),x+8,_sy); }
  else if(G.deaths===0){ ctx.textAlign='left'; ctx.fillStyle='#ffd166';
    ctx.fillText('\u2606 '+Tr('no_death_short'),x+8,_sy); }
  return {w:w,h:h};
}
var objH=58, objTop=0, objBottom=0, wpBox=null;
/* тестовый крючок: тестам нужна фактическая высота верхнего HUD, чтобы
   мерить «сколько экрана съедает интерфейс» (цель на телефоне — <=14%) */
HUD._hudBox=function(){ return {top:objTop,bottom:objBottom,h:objH}; };
function _bonusOk(G){ try{ return G._bonusOk&&G._bonusOk(); }catch(e){ return false; } }
function _bonusLost(G){ var b=G.bonus; if(!b) return false;
  if(b.id==='fast') return G.time>b.n;
  if(b.id==='nodeath') return G.deaths>0;
  return false; }
function _bonusVal(G,b){
  if(b.id==='fast'){ var ok=G.time<=b.n;
    return {s:_mmss(G.time)+' / '+_mmss(b.n),ok:ok,f:U.CLAMP(1-G.time/b.n,0,1),
      c:ok?(G.time>b.n*0.7?'#ffd166':'#57e08c'):'#ff6b6b'}; }
  if(b.id==='nodeath'){ var ok2=G.deaths===0;
    return {s:ok2?'\u2713':Tr('lost_word'),ok:ok2,f:ok2?1:0,c:ok2?'#57e08c':'#ff6b6b'}; }
  var v=Math.min(b.prog||0,b.n);
  return {s:v+'/'+b.n,ok:v>=b.n,f:U.CLAMP(v/b.n,0,1),c:v>=b.n?'#57e08c':'#ffd166'};
}
function _mmss(s){ s=Math.max(0,Math.round(s)); return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2); }

HUD.draw=function(G){
  if(G.state!=='playing'&&G.state!=='gameover'&&G.state!=='result') return;
  if(window.UI&&UI.root&&UI.root.children.length) return;
  var ctx=G.ctx, SW=G.SW, SH=G.SH, p=G.player;
  ctx.save();
  ctx.textBaseline='middle';
  narrow=SW<760||SH<460;   /* short = телефон в ландшафте: места по вертикали нет */
  short=SH<460;
  var pad=Math.max(8,Math.min(18,SW*0.014));
  var fs=Math.max(11,Math.min(15,SW*0.013));
  if(G.save&&G.save.hudbig) fs=Math.min(19,fs*1.18);   // тумблер «крупный шрифт HUD»
  var touch=document.body.classList.contains('has-touch')||I.usingTouch();
  _touchbtns(G);
  /* Миникарта на телефоне уходит в правый верх (под кнопку паузы): внизу справа
     стоит большой палец (правый стик) и кнопки DASH/WPN — на скрине 844x390
     миникарта лежала ровно под кнопкой DASH, на 390x844 — под WPN. */
  var mmR=U.CLAMP(Math.min(SW,SH)*0.105,34,62);
  var mmX=SW-pad-mmR, mmY=touch?(pad+62+mmR):(SH-pad-mmR);
  mmW=touch?Math.min(250,SW-2*pad-2*mmR-8):0;
  var v, ox, oy;
  /* модули цепочки: на ПК — под панелью полосок, на телефоне — внизу по центру
     (там же живут чипы усилений, и они же закрывают верх слева) */
  var _bo=p.buff&&(p.buff.over>0||p.buff.shield>0||p.buff.magnet>0)||p.lockT>0;
  var _bossH=(G.boss&&G.boss.alive)?44:0;
  if(narrow){
    /* Телефон: ОДНА панель сверху (заголовок + полоски 2x2 + цели + таймер).
       Иконки модулей — внизу по центру, но над полосой HP босса; чипы
       усилений — в левом нижнем углу, там, где нет кнопок DASH/WPN. */
    ox=pad; oy=pad;
    v=objectives(G,ctx,ox,oy,fs,vitalsMini);
    _modchips(G,ctx,null,SH-pad-30-_bossH,fs);
    if(_bo) _buffchips(G,ctx,pad,SH-pad-(fs+6),fs);
  } else {
    v=vitals(G,ctx,pad,pad,fs);
    var _chipY=pad+v.h+10;
    var _bh=_buffchips(G,ctx,pad,_chipY,fs);
    _modchips(G,ctx,pad,_chipY+_bh,fs);
    ox=SW/2-Math.min(320,SW*0.34)/2; oy=pad;
    objectives(G,ctx,ox,oy,fs);
  }
  /* маркер вечернего рейда: под панелью целей (там же, где строка бонуса) */
  try{ var _rs=window.S.raidState(G.save);
    if(!_rs.used&&(_rs.open||_rs.armed)){
      ctx.textAlign='left'; ctx.font='700 '+(fs)+'px '+F; ctx.fillStyle='#ffd166';
      ctx.fillText('\u2694 '+Tr('raid_word')+' \u00d7'+C.RAID.mult+
        (_rs.open?' \u2713':' \u00b7 '+window.S.jobTime(_rs.left)),
        ox,oy+objH+13);
    } }catch(e){_e("js/hud.js:310",e)}
  // кредиты + комбо справа
  var rx=SW-pad-(document.body.classList.contains('playing')?54:0);
  ctx.textAlign='right'; ctx.font='700 '+(fs+3)+'px '+F;
  ctx.fillStyle='#ffd166';
  ctx.fillText(U.formatNum(G.save.credits||0)+' \u25c6',rx,pad+9);
  if(G.combo>1){
    ctx.font='700 '+(fs+7)+'px '+F;
    ctx.fillStyle=G.combo>=8?'#ff9ff0':'#ffb347';
    ctx.globalAlpha=0.75+0.25*Math.sin(window._gt*8);
    ctx.fillText('x'+G.combo,rx,pad+30); ctx.globalAlpha=1;
    var cw=54;
    ctx.fillStyle='rgba(255,255,255,0.15)'; ctx.fillRect(rx-cw,pad+42,cw,3);
    ctx.fillStyle='#ffb347'; ctx.fillRect(rx-cw,pad+42,cw*U.CLAMP(G.comboT/C.COMBO_WINDOW,0,1),3);
  }
  if(G.chain>0 && !G.chal){
    ctx.textAlign='right'; ctx.font='600 '+(fs-1)+'px '+F; ctx.fillStyle='#57e08c';
    ctx.globalAlpha=0.9;
    var nx1=G.chain+1, left=(C.CHEST_EVERY-(nx1%C.CHEST_EVERY))%C.CHEST_EVERY;
    var s1='\u26a1 '+Tr('chain_word')+' '+nx1+'  +'+C.chainBonus(nx1+1)+' \u25c6';
    var s2=s1+(left>0?('  \u00b7 '+Tr('chest_in')+' '+left):'  \u00b7 \u26a1');
    /* строка не должна наползать на панель полосок слева и на кнопку паузы:
     на 320 px по короткой стороне полный вариант уже не влезает */
    var lim=pad+v.w+6;
    var txt=(rx-ctx.measureText(s2).width>=lim)?s2
      :((rx-ctx.measureText(s1).width>=lim)?s1:('\u26a1 '+nx1+'  +'+C.chainBonus(nx1+1)));
    ctx.fillText(txt,rx,pad+(G.combo>1?60:30));
    ctx.globalAlpha=1;
  }
  if(G.boss&&G.boss.alive){
    var bw2=Math.min(360,SW*0.6), bx=SW/2-bw2/2, by=SH-pad-30;
    ctx.fillStyle='rgba(0,0,0,0.45)'; ctx.fillRect(bx-2,by-2,bw2+4,14);
    ctx.fillStyle=(G.boss.bdef&&G.boss.bdef.color)||'#ff5c72';
    ctx.fillRect(bx,by,bw2*U.CLAMP(G.boss.hp/G.boss.hpMax,0,1),10);
    ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.strokeRect(bx-2,by-2,bw2+4,14);
    ctx.fillStyle='#ffd7de'; ctx.font='700 '+fs+'px '+F;
    /* счётчик живых модулей прямо над полосой HP: игрок видит, что босса чинят */
    var pl=(G.boss.pods||[]), pn=0; for(var pq=0;pq<pl.length;pq++) if(pl[pq].alive) pn++;
    ctx.fillText(Tr(G.boss.name||'boss')+(pn?('  \u00b7 '+Tr('pods_word')+' '+pn+'/'+G.boss.podsTotal):''),SW/2,by-12);
  }
  _minimap(G,ctx,SW,SH,pad,fs,mmX,mmY,mmR);
  _waypoint(G,ctx,SW,SH,pad);
  /* фронт за краем кадра: без красной кромки у края игрок не видит, что шторм
     уже дышит в спину (скрин гонки 1280x800: фронт был за кадром) */
  var fr=G.world&&G.world.front;
  if(fr&&G.player&&!G.player.dead){
    var ps=G.toScreen(G.player.x,G.player.y);
    var fsc=G.toScreen(fr.ax?fr.pos:G.player.x, fr.ax?G.player.y:fr.pos);
    var along=fr.ax?(fsc.x-ps.x):(fsc.y-ps.y);
    if(Math.abs(along)>70){
      var band=U.CLAMP(Math.abs(along)*0.22,26,96);
      var al=U.CLAMP(1-Math.abs(along)/(Math.max(SW,SH)*1.1),0.18,0.7);
      ctx.save(); ctx.globalAlpha=al*0.55;
      if(fr.ax){ var lf=along<0;
        var g1=ctx.createLinearGradient(lf?0:SW,0,lf?band:SW-band,0);
        g1.addColorStop(0,C.FRONT.color); g1.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g1; ctx.fillRect(lf?0:SW-band,0,band,SH);
      } else { var tp=along<0;
        var g2=ctx.createLinearGradient(0,tp?0:SH,0,tp?band:SH-band);
        g2.addColorStop(0,C.FRONT.color); g2.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g2; ctx.fillRect(0,tp?0:SH-band,SW,band); }
      ctx.restore();
    }
  }
  if(G.bannerT>0){
    var a=U.CLAMP(G.bannerT*1.6,0,1);
    ctx.globalAlpha=a; ctx.textAlign='center';
    /* баннер не должен вылезать за экран: на 320 px «Сектор 7 · Астероидный
       пояс · ⏱ Гонка» влезает только с уменьшенным кеглем */
    var bf=Math.round(fs*1.9), maxw=SW-24;
    for(;;){ ctx.font='700 '+bf+'px '+F;
      if(ctx.measureText(G.banner).width<=maxw||bf<=Math.round(fs*1.15)) break; bf-=1; }
    ctx.lineWidth=5; ctx.strokeStyle='rgba(0,0,0,0.6)';
    ctx.strokeText(G.banner,SW/2,SH*0.30); ctx.fillStyle='#ffffff'; ctx.fillText(G.banner,SW/2,SH*0.30);
    ctx.globalAlpha=1;
  }
  if(G.hintT>0){
    ctx.globalAlpha=U.CLAMP(G.hintT,0,1)*0.95; ctx.textAlign='center';
    ctx.font='500 '+fs+'px '+F;
    /* подсказка переносится в 2 строки: на 320 px «New hostile: Lancer — long
       aim: never stand on the line» обрезалась с двух сторон (скрин 320x568) */
    var maxw=SW-28, words=String(G.hint).split(' '), lines=[], cur='';
    for(var wi=0;wi<words.length;wi++){
      var t2=cur?cur+' '+words[wi]:words[wi];
      if(ctx.measureText(t2).width>maxw&&cur){ lines.push(cur); cur=words[wi]; }
      else cur=t2;
    }
    if(cur) lines.push(cur);
    if(lines.length>2){ lines=lines.slice(0,2); lines[1]=lines[1].replace(/\s*\S*$/,'')+'…'; }
    var hw=0; for(var li=0;li<lines.length;li++) hw=Math.max(hw,ctx.measureText(lines[li]).width+22);
    var lh=fs+5, hh=8+lh*lines.length;
    /* подсказка стояла ровно по центру кадра и ложилась на корабль (скрин
       390x844): текст закрывал и сам корабль, и числа урона под ним */
    var hy=SH*0.30+18;
    if(G.player&&!G.player.dead){
      var psy=G.toScreen(G.player.x,G.player.y).y;
      if(Math.abs(psy-(hy+hh/2))<70)
        hy=U.CLAMP((psy>SH*0.5)?(psy-70-hh):(psy+58),SH*0.16,SH*0.74);
    }
    /* и не ложиться на панель целей: на 320x568 текст подсказки шёл ровно по
       строке бонуса под панелью (скрин hint_320.png) */
    if(hy<objBottom && hy+hh>objTop-6) hy=objBottom;
    if(hy+hh>SH-8) hy=Math.max(objTop, SH-8-hh);
    /* и не ложиться на подпись стрелки-указателя: на 320x568 она стоит на
       радиусе 0.36*мин(стороны) от центра, то есть как раз в полосе подсказки */
    function _hitW(y){ return !!(wpBox && y<wpBox.y+wpBox.h+4 && y+hh>wpBox.y-4 &&
      SW/2-hw/2 < wpBox.x+wpBox.w+4 && SW/2+hw/2 > wpBox.x-4); }
    if(_hitW(hy)){
      var cand=[wpBox.y+wpBox.h+8, wpBox.y-8-hh, objBottom, SH*0.16, SH-8-hh];
      var best=null;
      for(var ci=0;ci<cand.length;ci++){
        var cy=U.CLAMP(cand[ci],SH*0.12,SH-8-hh);
        if(cy+hh>SH-8||cy<2) continue;
        if(_hitW(cy)) continue;
        if(cy<objBottom && cy+hh>objTop-6) continue;
        best=cy; break;
      }
      if(best!==null) hy=best;
      else { ctx.globalAlpha*=0.45; }
    }
    ctx.fillStyle='rgba(4,8,18,0.62)';
    ctx.fillRect(SW/2-hw/2,hy,hw,hh);
    ctx.fillStyle='#cfe0ff';
    for(var li2=0;li2<lines.length;li2++) ctx.fillText(lines[li2],SW/2,hy+8+lh*li2+lh/2);
    ctx.globalAlpha=1;
  }
  /* подсказку стиков надо показывать ДО первого касания, иначе новичок на
     телефоне тыкает вслепую: usingTouch() становится true только после
     первого touchstart. Берём тач-устройство, где мышь ещё не трогали. */
  if(I.usingTouch()||(I.capable()&&!I.mouse.used)) _sticks(G,ctx);
  ctx.restore();
};
/* чипы дозор-модулей: иконка в рамке цвета редкости. Без них собранная сборка
   не видна, а это главный «живой» прогресс внутри цепочки секторов. */
function _modchips(G,ctx,x,y,fs){
  var m=G.mods; if(!m||!m.length) return;
  var s=Math.max(18,Math.min(26,fs+11)), n=Math.min(m.length,C.MOD_MAX);
  var total=n*s+(n-1)*4;
  if(x===null) x=Math.max(8,(G.SW-total)/2);
  var cx=x;
  for(var i=0;i<m.length;i++){
    var d=C.MOD_BY[m[i]]; if(!d) continue;
    var col=C.MOD_RAR[d.rar]||'#4fd1ff';
    ctx.save();
    ctx.globalAlpha=0.8; ctx.fillStyle='rgba(4,8,18,0.74)';
    ctx.fillRect(cx,y,s,s);
    ctx.globalAlpha=1; ctx.strokeStyle=col; ctx.lineWidth=1.5;
    ctx.strokeRect(cx+0.75,y+0.75,s-1.5,s-1.5);
    if(!A.drawSpr(ctx,d.spr,cx+s/2,y+s/2,s*0.8,0,1)){
      ctx.fillStyle=col; ctx.beginPath(); ctx.arc(cx+s/2,y+s/2,s*0.3,0,U.TAU); ctx.fill();
    }
    ctx.restore();
    cx+=s+4;
  }
}

function _minimap(G,ctx,SW,SH,pad,fs,mx,my,R){
  var w=G.world; if(!w) return;
  if(R===undefined){ R=Math.max(42,Math.min(88,Math.min(SW,SH)*0.115));
    mx=SW-pad-R; my=SH-pad-R; }
  var sx=(R*2)/w.w, sy=(R*2)/w.h;
  function mp(x,y){ return [mx-R+x*sx, my-R+y*sy]; }
  ctx.save();
  ctx.globalAlpha=0.75; ctx.fillStyle='rgba(4,8,18,0.85)';
  ctx.beginPath(); ctx.arc(mx,my,R,0,U.TAU); ctx.fill();
  ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(159,178,216,0.35)'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.arc(mx,my,R,0,U.TAU); ctx.stroke();
  var i;
  for(i=0;i<w.rocks.length;i++){ var r=w.rocks[i]; if(!r.alive) continue;
    var a=mp(r.x,r.y); ctx.fillStyle='rgba(150,140,120,0.5)'; ctx.fillRect(a[0],a[1],1.6,1.6); }
  for(i=0;i<w.wrecks.length;i++){ var wr=w.wrecks[i]; if(wr.ore<=0) continue;
    var b=mp(wr.x,wr.y); ctx.fillStyle='#7fd0ff'; ctx.fillRect(b[0]-1.5,b[1]-1.5,3.2,3.2); }
  for(i=0;i<w.outposts.length;i++){ var op=w.outposts[i];
    var c=mp(op.x,op.y); ctx.fillStyle='#4fd1ff'; ctx.beginPath(); ctx.arc(c[0],c[1],3,0,U.TAU); ctx.fill(); }
  for(i=0;i<w.vortices.length;i++){ var vx=w.vortices[i]; var vp=mp(vx.x,vx.y);
    ctx.strokeStyle='rgba(200,170,255,0.7)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.arc(vp[0],vp[1],3.2,0,U.TAU); ctx.stroke(); }
  for(i=0;i<w.caches.length;i++){ var ca=w.caches[i]; if(ca.opened) continue;
    var ce=mp(ca.x,ca.y); ctx.save(); ctx.translate(ce[0],ce[1]); ctx.rotate(Math.PI/4);
    ctx.fillStyle='#ffd166'; ctx.fillRect(-2.6,-2.6,5.2,5.2); ctx.restore(); }
  for(i=0;i<G.pickups.length;i++){ var k=G.pickups[i];
    var f2=mp(k.x,k.y);
    if(k.pu){ ctx.fillStyle=C.PU[k.pu].color; ctx.beginPath(); ctx.arc(f2[0],f2[1],2.6,0,U.TAU); ctx.fill(); continue; }
    ctx.fillStyle='rgba(255,209,102,0.5)'; ctx.fillRect(f2[0],f2[1],1.4,1.4); }
  for(i=0;i<G.enemies.length;i++){ var e=G.enemies[i]; if(!e.alive) continue;
    var d=mp(e.x,e.y); ctx.fillStyle=e.boss?'#ff9ff0':'#ff5c72';
    ctx.beginPath(); ctx.arc(d[0],d[1],e.boss?4:2.2,0,U.TAU); ctx.fill(); }
  if(G.event){ var ev=G.event, ep=(ev.kind==='beacon')?ev:ev.e;
    if(ep){ var em=mp(ep.x,ep.y); ctx.fillStyle='#ffd166';
      ctx.beginPath(); ctx.moveTo(em[0],em[1]-5); ctx.lineTo(em[0]+4.5,em[1]+4);
      ctx.lineTo(em[0]-4.5,em[1]+4); ctx.closePath(); ctx.fill(); } }
  for(i=0;i<(w.nests||[]).length;i++){ var ns=w.nests[i]; if(!ns.alive) continue;
    var nsp=mp(ns.x,ns.y); ctx.save(); ctx.translate(nsp[0],nsp[1]); ctx.rotate(window._gt*1.2);
    ctx.strokeStyle='#ffd166'; ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.arc(0,0,3.6,0,U.TAU); ctx.stroke(); ctx.restore(); }
  if(w.convoy&&!w.convoy.arrived){ var cp=mp(w.convoy.x,w.convoy.y);
    var _cvh=w.convoy.down>0, _cvatk=w.convoy.atkT>0;
    ctx.fillStyle=_cvh?'#ff6b6b':(_cvatk?'#ff8fa3':'#8fe8ff');
    ctx.beginPath(); ctx.arc(cp[0],cp[1],3.4,0,U.TAU); ctx.fill();
    /* «по грузовику бьют», а самого грузовика в кадре нет: без пульса на
       миникарте потеря HP выглядит как «урон не проходит» */
    if(_cvatk){ ctx.strokeStyle='#ff6b6b'; ctx.lineWidth=1.4;
      ctx.globalAlpha=0.35+0.45*Math.abs(Math.sin(window._gt*5));
      ctx.beginPath(); ctx.arc(cp[0],cp[1],6.5,0,U.TAU); ctx.stroke(); } }
  for(i=0;i<(w.checks||[]).length;i++){ var ck=w.checks[i]; if(ck.taken) continue;
    var ckm=mp(ck.x,ck.y); ctx.strokeStyle=C.CONVOY.color; ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.arc(ckm[0],ckm[1],3.2,0,U.TAU); ctx.stroke(); }
  if(w.front){ ctx.save(); ctx.strokeStyle=C.FRONT.color; ctx.lineWidth=1.6; ctx.globalAlpha=0.9;
    var fp=w.front.pos;
    if(w.front.ax){ var sA=mp(fp,0), sB=mp(fp,w.h); ctx.beginPath(); ctx.moveTo(sA[0],sA[1]); ctx.lineTo(sB[0],sB[1]); }
    else { var sC=mp(0,fp), sD=mp(w.w,fp); ctx.beginPath(); ctx.moveTo(sC[0],sC[1]); ctx.lineTo(sD[0],sD[1]); }
    ctx.stroke(); ctx.restore(); }
  if(G.gate){ var gt=mp(G.gate.x,G.gate.y);
    ctx.fillStyle='#57e08c'; ctx.beginPath(); ctx.arc(gt[0],gt[1],3.5+Math.sin(window._gt*6),0,U.TAU); ctx.fill(); }
  var vw=G.viewW()*sx, vh=G.viewH()*sy;
  ctx.strokeStyle='rgba(255,255,255,0.22)'; ctx.lineWidth=1;
  var pc=mp(G.cam.x,G.cam.y);
  ctx.strokeRect(pc[0]-vw/2,pc[1]-vh/2,vw,vh);
  if(G.player){ var pp=mp(G.player.x,G.player.y);
    ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.arc(pp[0],pp[1],3,0,U.TAU); ctx.fill(); }
  ctx.restore();
}
function _waypoint(G,ctx,SW,SH,pad){
  var p=G.player; if(!p||p.dead) return;
  var tgt=null,col='#ffd166',lab='';
  if(G.tut&&G._tutTarget){ tgt=G._tutTarget; col='#ffd166';
    lab=Tr('tut_step')+' '+(G.tut.i+1)+'/4'; }
  /* цель миссии важнее портала: в гонке портал открыт с первой секунды, и
     стрелка весь забег смотрела на портал (3780), а не на следующее кольцо —
     трассу нельзя было прочитать по указателю (скрин ring18_390x844) */
  else if(G.boss&&G.boss.alive){ tgt=G.boss; col='#ff5c72'; lab=Tr('boss'); }
  else if(G.objective.kind==='purge'){ var nn=null,nd=1e18,ns=(G.world&&G.world.nests)||[];
    for(var qi=0;qi<ns.length;qi++){ var nx=ns[qi]; if(!nx.alive) continue;
      var qd=U.DIST2(p.x,p.y,nx.x,nx.y); if(qd<nd){ nd=qd; nn=nx; } }
    if(nn){ tgt=nn; col='#ffd166'; lab=Tr('obj_nests'); } }
  else if(G.objective.kind==='sprint'){ var rk=null,rd=1e18,rs=(G.world&&G.world.checks)||[];
    for(var ri2=0;ri2<rs.length;ri2++){ var r2=rs[ri2]; if(r2.taken) continue;
      var r2d=U.DIST2(p.x,p.y,r2.x,r2.y); if(r2d<rd){ rd=r2d; rk=r2; } }
    if(rk){ tgt=rk; col=C.CONVOY.color; lab=Tr('obj_rings'); }
    else if(G.gate&&G.gate.closed){ tgt=G.gate; col='#8fa3c9'; lab=Tr('gate'); } }
  else if(G.objective.kind==='escort'&&G.world&&G.world.convoy&&!G.world.convoy.arrived){
    tgt=G.world.convoy; col=C.CONVOY.color; lab=Tr('obj_convoy'); }
  else if(G.gate){ tgt=G.gate; col='#57e08c'; lab=Tr('gate'); }
  else if(G.event){ var ev=G.event; tgt=(ev.kind==='beacon')?ev:ev.e;
    col='#ffd166'; lab=Tr(ev.kind==='beacon'?'ev_beacon':'ev_pirate'); }
  else if(p.cargo>=p.cargoMax){ var w=G.world, best=null,bd=1e18;
    for(var i=0;i<w.outposts.length;i++){ var d=U.DIST2(p.x,p.y,w.outposts[i].x,w.outposts[i].y); if(d<bd){bd=d;best=w.outposts[i];} }
    tgt=best; col='#4fd1ff'; lab=Tr('sell_here');
  } else {
    var be=null,bd2=1e18;
    for(var j=0;j<G.enemies.length;j++){ var e=G.enemies[j]; if(!e.alive) continue;
      var dd=U.DIST2(p.x,p.y,e.x,e.y); if(dd<bd2){bd2=dd;be=e;} }
    var cw=G.world.caches, bc=null,bcd=1e18;
    for(var m2=0;m2<cw.length;m2++){ if(cw[m2].opened) continue;
      var d3=U.DIST2(p.x,p.y,cw[m2].x,cw[m2].y); if(d3<bcd){bcd=d3;bc=cw[m2];} }
    var bp=null,bpd=1e18;
    for(var m3=0;m3<G.pickups.length;m3++){ var kk=G.pickups[m3]; if(!kk.pu) continue;
      var d4=U.DIST2(p.x,p.y,kk.x,kk.y); if(d4<bpd){bpd=d4;bp=kk;} }
    if(bp && bpd<420*420 && (!bc || bpd<bcd)){ tgt=bp; col=C.PU[bp.pu].color; lab=Tr('pu_'+bp.pu); }
    else if(bc && (!be || bcd<bd2*0.8)){ tgt=bc; col='#ffd166'; lab=Tr('cache'); }
    else if(be){ tgt=be; col='#ff8fa3'; lab=Tr('obj_kills'); }
  }
  wpBox=null;
  if(!tgt) return;
  var sc=G.toScreen(tgt.x,tgt.y), mg=60+(tgt.r||0)*G.cam.zoom;
  if(sc.x>mg&&sc.x<SW-mg&&sc.y>mg&&sc.y<SH-mg) return;
  var a=Math.atan2(tgt.y-p.y,tgt.x-p.x);
  var rad=Math.min(SW,SH)*0.36;
  var sx=SW/2+Math.cos(a)*rad, sy=SH/2+Math.sin(a)*rad;
  ctx.save();
  ctx.translate(sx,sy); ctx.rotate(a);
  ctx.globalAlpha=0.85; ctx.fillStyle=col;
  ctx.beginPath(); ctx.moveTo(14,0); ctx.lineTo(-8,9); ctx.lineTo(-3,0); ctx.lineTo(-8,-9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.globalAlpha=0.9; ctx.textAlign='center';
  ctx.font='700 11px Rubik,Arial,sans-serif';
  var txt=lab+' '+Math.round(U.DIST(p.x,p.y,tgt.x,tgt.y)/10)*10;
  /* подпись у стрелки не должна обрезаться о край экрана */
  var tw=ctx.measureText(txt).width, tx=U.CLAMP(sx,tw/2+4,SW-tw/2-4);
  /* сохраняем рамку подписи: подсказка обязана её обходить (320x568:
     «New hostile: Swarm queen» легла ровно на «Convoy 1310») */
  wpBox={x:tx-tw/2,y:sy+22-8,w:tw,h:16};
  ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.6)';
  ctx.strokeText(txt,tx,sy+22); ctx.fillStyle=col; ctx.fillText(txt,tx,sy+22);
  ctx.restore();
}
/* DS-075: кнопки на телефоне должны показывать состояние, а не быть двумя
   мёртвыми кружками. DASH гаснет, пока рывок на откате или кончилась энергия,
   WPN показывает, что сейчас в стволе, и красится в цвет оружия. */
function _touchbtns(G){
  var p=G.player; if(!p) return;
  var db=document.getElementById('btn-dash');
  if(db){
    var cool=(p.dashT>0)||(p.energy||0)<C.SHIP.dashCost;
    if(db.classList.contains('cool')!==cool) db.classList.toggle('cool',cool);
  }
  var wb=document.getElementById('btn-wpn');
  if(wb&&wb.dataset.w!==p.wpn){
    wb.dataset.w=p.wpn;
    var wd=C.WEAPONS[p.wpn]||C.WEAPONS.blaster, nm=String(Tr(wd.name)||'');
    wb.textContent=nm.length>9?nm.slice(0,8)+'…':nm;
    wb.setAttribute('aria-label',nm);
    wb.style.borderColor=wd.color;
  }
}
function _sticks(G,ctx){
  // до первого касания показываем, где вообще можно держать палец
  /* подсказка живёт, пока новичок проходит обучение в первом секторе, а не 6 секунд:
     игрок успевает прочитать и щупает стики, а не тыкает вслепую */
  var _sh=(I.joyL.id<0&&I.joyR.id<0)&&((G.time<10)||(G.tut&&!G._stickHintDone));
  if(_sh){
    var r=I.R, cx=G.SW*0.22, cy=G.SH-r-70, cx2=G.SW*0.78;
    /* правое кольцо не должно прятаться под кнопками WPN/DASH: поднимаем его
       ровно над нижней кнопкой, где бы она ни стояла на этом экране */
    var cy2=cy;
    try{ var _db=document.getElementById('btn-dash'), _wb=document.getElementById('btn-wpn');
      var _bt=Math.min(_db&&_db.offsetParent!==null?_db.getBoundingClientRect().top:1e9,
                       _wb&&_wb.offsetParent!==null?_wb.getBoundingClientRect().top:1e9);
      if(_bt<1e8) cy2=Math.max(r+40,_bt-r-22);
    }catch(e){_e("js/hud.js:630",e)}
    ctx.save(); ctx.globalAlpha=0.24+0.08*Math.sin(window._gt*3);
    ctx.strokeStyle='#7fd0ff'; ctx.lineWidth=2; ctx.setLineDash([6,8]);
    ctx.beginPath(); ctx.arc(cx,cy,r,0,U.TAU); ctx.stroke();
    ctx.strokeStyle='#ffb347';
    ctx.beginPath(); ctx.arc(cx2,cy2,r,0,U.TAU); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha=0.62; ctx.textAlign='center';
    ctx.font='700 12px '+F;
    /* DS-070: подпись правого стика «Fire» на 320x568 ложилась на подпись
       указателя цели («Convoy 830») — на самом маленьком экране обе надписи
       стоят в правой половине. Уводим подпись стика над рамкой указателя. */
    function _lbl(tx,ty,txt,col){
      if(wpBox){ var hw2=ctx.measureText(txt).width/2;
        if(tx-hw2<wpBox.x+wpBox.w+4&&tx+hw2>wpBox.x-4&&ty-9<wpBox.y+wpBox.h+2&&ty+9>wpBox.y-2)
          ty=wpBox.y-12; }
      ctx.fillStyle=col; ctx.fillText(txt,tx,ty);
    }
    _lbl(cx,cy+4,Tr('stick_fly'),'#7fd0ff');
    _lbl(cx2,cy2+4,Tr('stick_fire'),'#ffb347');
    /* рывок — то же место, что и стик: тапнул коротко — ушёл в рывок */
    ctx.globalAlpha=0.5; ctx.font='600 10px '+F; ctx.fillStyle='#7fd0ff';
    ctx.fillText(Tr('stick_dash'),cx,cy+r+16);
    ctx.restore();
  }
  function stick(j,col){
    if(j.id<0) return;
    /* DS-075: на ярком фоне (станция, астероид, взрыв) стик был почти не виден:
       тонкое кольцо 0.34 и плоская точка. Кольцо с чёрной подложкой и «ручка»
       с обводкой читаются на любом кадре, а направление видно по перемычке. */
    var dx=j.x-j.ox, dy=j.y-j.oy, d=Math.sqrt(dx*dx+dy*dy)||1, m=Math.min(d,I.R);
    var kx=j.ox+dx/d*m, ky=j.oy+dy/d*m;
    ctx.save();
    ctx.globalAlpha=0.30; ctx.fillStyle='#050a14';
    ctx.beginPath(); ctx.arc(j.ox,j.oy,I.R,0,U.TAU); ctx.fill();
    ctx.globalAlpha=0.55; ctx.strokeStyle='rgba(5,10,20,0.85)'; ctx.lineWidth=4.5;
    ctx.beginPath(); ctx.arc(j.ox,j.oy,I.R,0,U.TAU); ctx.stroke();
    ctx.globalAlpha=0.62; ctx.strokeStyle=col; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(j.ox,j.oy,I.R,0,U.TAU); ctx.stroke();
    /* перемычка «куда тяну»: без неё на маленьком экране непонятно, стик это
       точка или кольцо, и сколько хода у пальца */
    ctx.globalAlpha=0.35; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(j.ox,j.oy); ctx.lineTo(kx,ky); ctx.stroke();
    ctx.globalAlpha=0.9; ctx.fillStyle=col;
    ctx.beginPath(); ctx.arc(kx,ky,I.R*0.34,0,U.TAU); ctx.fill();
    ctx.globalAlpha=0.85; ctx.strokeStyle='#050a14'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.arc(kx,ky,I.R*0.34,0,U.TAU); ctx.stroke();
    ctx.restore();
  }
  stick(I.joyL,'#7fd0ff'); stick(I.joyR,'#ffb347');
}
})();
