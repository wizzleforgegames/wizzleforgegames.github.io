/* input.js — ввод: WASD+мышь (ПК), два плавающих джойстика (тач), кнопки действий */
(function(){
"use strict";
var I = {
  keys:{},
  mouse:{x:0,y:0,down:false,used:false,lastMove:-9999},
  mv:{dx:0,dy:0,mag:0},
  aim:{dx:0,dy:0,active:false,mag:0,mouse:false},
  fire:{hold:false},
  dashQueued:false, wpnQueued:0, wpnPick:-1, pauseQueued:false,
  joyL:{id:-1,ox:0,oy:0,x:0,y:0},
  joyR:{id:-1,ox:0,oy:0,x:0,y:0},
  R:64, DEAD:8,
  /* тап по правой зоне (короткий, без перетаскивания) = рывок, двойной тап =
     смена оружия. Без этого на телефоне рывок стоит убрать палец со стика:
     игрок тянется к кнопке DASH, прицел проседает, и «увернуться» не выходит. */
  tapT:0, tapX:0, tapY:0, tapMoved:false, tapId:-1, lastTap:0,
  /* левая зона: короткий тап = рывок (тот же тумблер tapdash). Без этого
     на телефоне рывок всегда стоит убрать палец со стика прицела */
  tapL:{id:-1,t:0,x:0,y:0,moved:false},
  tapDashOn:function(){ var G=window.G&&window.G.Game; return !(G&&G.save&&G.save.tapdash===false); },
  _tapDown:function(id,p){ this.tapId=id; this.tapT=Date.now(); this.tapX=p.x; this.tapY=p.y; this.tapMoved=false; },
  _tapMove:function(id,p){ if(id!==this.tapId) return;
    if(Math.abs(p.x-this.tapX)>16||Math.abs(p.y-this.tapY)>16) this.tapMoved=true; },
  _tapDown2:function(sl,id,p){ sl.id=id; sl.t=Date.now(); sl.x=p.x; sl.y=p.y; sl.moved=false; },
  _tapMove2:function(sl,id,p){ if(id!==sl.id) return;
    if(Math.abs(p.x-sl.x)>16||Math.abs(p.y-sl.y)>16) sl.moved=true; },
  _tapUp2:function(sl,id){ if(id!==sl.id) return; sl.id=-1;
    if(sl.moved||!this.tapDashOn()) return;
    if(Date.now()-sl.t<=200) this.dashQueued=true; },
  _tapUp:function(id){
    if(id!==this.tapId) return;
    this.tapId=-1;
    if(this.tapMoved||!this.tapDashOn()) return;
    var now=Date.now(), dur=now-this.tapT;
    if(dur>240) return;
    if(now-this.lastTap<340){ this.wpnQueued=1; this.lastTap=0; }
    else { this.dashQueued=true; this.lastTap=now; }
  },
  isTouch:false,
  autoFire:true,

  init:function(canvas){
    var self=this;
    if(window.PointerEvent) self._pointer(canvas); else self._legacy(canvas);
    window.addEventListener('keydown',function(e){
      var k=(e.key||'').toLowerCase();
      if(['arrowup','arrowdown','arrowleft','arrowright',' '].indexOf(k)>=0) e.preventDefault();
      if(self.keys[k]) return;
      self.keys[k]=true;
      if(k===' '||k==='shift') self.dashQueued=true;
      if(k==='1') self.wpnPick=0; if(k==='2') self.wpnPick=1;
      if(k==='3') self.wpnPick=2; if(k==='4') self.wpnPick=3;
      if(k==='q'||k==='e') self.wpnQueued=1;
      if(k==='escape'||k==='p') self.pauseQueued=true;
    });
    window.addEventListener('keyup',function(e){ self.keys[(e.key||'').toLowerCase()]=false; });
    window.addEventListener('blur',function(){ self.keys={}; self.mouse.down=false; self._reset(); });
    self._buttons();
    if(navigator.maxTouchPoints>0 || ('ontouchstart' in window)) document.body.classList.add('has-touch');
  },

  pt:function(el,e){
    var r=el.getBoundingClientRect();
    return {x:(e.clientX-r.left), y:(e.clientY-r.top)};
  },
  splitX:function(){ var G=window.G&&window.G.Game; return (G&&G.SW?G.SW:900)*0.42; },
  _joyDown:function(j,id,p){ j.id=id; j.ox=p.x; j.oy=p.y; j.x=p.x; j.y=p.y; },
  _joyUp:function(j){ j.id=-1; j.ox=j.oy=j.x=j.y=0; },
  _reset:function(){ this._joyUp(this.joyL); this._joyUp(this.joyR); },

  _pointer:function(canvas){
    var self=this;
    canvas.addEventListener('pointerdown',function(e){
      var p=self.pt(canvas,e);
      if(e.pointerType==='touch'){
        self.isTouch=true;
        if(p.x<self.splitX()){ if(self.joyL.id<0){ self._joyDown(self.joyL,e.pointerId,p); self._tapDown2(self.tapL,e.pointerId,p); } }
        else if(self.joyR.id<0){ self._joyDown(self.joyR,e.pointerId,p); self._tapDown(e.pointerId,p); }
      } else {
        self.mouse.down=true; self.mouse.used=true;
        self.mouse.x=p.x; self.mouse.y=p.y; self.mouse.lastMove=Date.now();
        if(e.button===2) self.dashQueued=true;
      }
    });
    canvas.addEventListener('pointermove',function(e){
      var p=self.pt(canvas,e);
      if(e.pointerId===self.joyL.id){ self.joyL.x=p.x; self.joyL.y=p.y; self._tapMove2(self.tapL,e.pointerId,p); }
      else if(e.pointerId===self.joyR.id){ self.joyR.x=p.x; self.joyR.y=p.y; self._tapMove(e.pointerId,p); }
      else if(e.pointerType!=='touch'){ self.mouse.x=p.x; self.mouse.y=p.y; self.mouse.used=true; self.mouse.lastMove=Date.now(); }
    });
    var up=function(e){
      if(e.pointerId===self.joyL.id){ self._joyUp(self.joyL); self._tapUp2(self.tapL,e.pointerId); }
      else if(e.pointerId===self.joyR.id){ self._joyUp(self.joyR); self._tapUp(e.pointerId); }
      else if(e.pointerType!=='touch') self.mouse.down=false;
    };
    canvas.addEventListener('pointerup',up);
    canvas.addEventListener('pointercancel',up);
    canvas.addEventListener('contextmenu',function(e){ e.preventDefault(); });
  },

  _legacy:function(canvas){
    var self=this;
    function find(t){ if(t.identifier===self.joyL.id) return self.joyL; if(t.identifier===self.joyR.id) return self.joyR; return null; }
    canvas.addEventListener('touchstart',function(e){
      e.preventDefault(); self.isTouch=true;
      for(var i=0;i<e.changedTouches.length;i++){
        var t=e.changedTouches[i], p=self.pt(canvas,t);
        if(p.x<self.splitX()){ if(self.joyL.id<0){ self._joyDown(self.joyL,t.identifier,p); self._tapDown2(self.tapL,t.identifier,p); } }
        else if(self.joyR.id<0){ self._joyDown(self.joyR,t.identifier,p); self._tapDown(t.identifier,p); }
      }
    },{passive:false});
    canvas.addEventListener('touchmove',function(e){
      e.preventDefault();
      for(var i=0;i<e.changedTouches.length;i++){
        var t=e.changedTouches[i], j=find(t); if(!j) continue;
        var p=self.pt(canvas,t); j.x=p.x; j.y=p.y;
        if(j===self.joyR) self._tapMove(t.identifier,p); else self._tapMove2(self.tapL,t.identifier,p);
      }
    },{passive:false});
    var end=function(e){
      for(var i=0;i<e.changedTouches.length;i++){
        var t=e.changedTouches[i];
        if(t.identifier===self.joyL.id){ self._joyUp(self.joyL); self._tapUp2(self.tapL,t.identifier); }
        if(t.identifier===self.joyR.id){ self._joyUp(self.joyR); self._tapUp(t.identifier); }
      }
    };
    canvas.addEventListener('touchend',end); canvas.addEventListener('touchcancel',end);
    canvas.addEventListener('mousemove',function(e){ var p=self.pt(canvas,e); self.mouse.x=p.x;self.mouse.y=p.y;self.mouse.used=true;self.mouse.lastMove=Date.now(); });
    canvas.addEventListener('mousedown',function(e){ var p=self.pt(canvas,e); self.mouse.down=true;self.mouse.x=p.x;self.mouse.y=p.y;self.mouse.used=true; });
    window.addEventListener('mouseup',function(){ self.mouse.down=false; });
  },

  _stick:function(j,out){
    if(j.id<0){ out.dx=0; out.dy=0; out.mag=0; return false; }
    var dx=j.x-j.ox, dy=j.y-j.oy, d=Math.sqrt(dx*dx+dy*dy);
    out.active=true;
    if(d<this.DEAD){ out.dx=0; out.dy=0; out.mag=0; return true; }
    var m=Math.min(d,this.R)/this.R;
    out.dx=dx/d; out.dy=dy/d; out.mag=m; return true;
  },

  sample:function(){
    var k=this.keys, ax=0, ay=0;
    if(k['arrowleft']||k['a'])ax-=1; if(k['arrowright']||k['d'])ax+=1;
    if(k['arrowup']||k['w'])ay-=1; if(k['arrowdown']||k['s'])ay+=1;
    var lActive=this._stick(this.joyL,this.mv);
    if(lActive && this.mv.mag>0){ ax=this.mv.dx*this.mv.mag; ay=this.mv.dy*this.mv.mag; }
    else if(ax||ay){ var d=Math.sqrt(ax*ax+ay*ay); ax/=d; ay/=d; this.mv.mag=1; }
    else this.mv.mag=0;
    this.mv.dx=ax; this.mv.dy=ay;
    this.aim.active=false; this.aim.mag=0;
    var rActive=this._stick(this.joyR,this.aim);
    this.aim.mouse = this.mouse.used && (Date.now()-this.mouse.lastMove<20000 || this.mouse.down);
    this.fire.hold = this.mouse.down || (rActive && this.aim.mag>0.12);
  },
  consumeDash:function(){ var v=this.dashQueued; this.dashQueued=false; return v; },
  consumePause:function(){ var v=this.pauseQueued; this.pauseQueued=false; return v; },
  consumeWpn:function(){ var p=this.wpnPick; this.wpnPick=-1; if(p>=0) return p;
    var q=this.wpnQueued; this.wpnQueued=0; return q?1:-1; },
  usingTouch:function(){ return this.isTouch || this.joyL.id>=0 || this.joyR.id>=0; },
  // устройство с тачем, но игрок ещё ничего не трогал — подсказку надо показывать тачевую
  capable:function(){ return ('ontouchstart' in window)||(navigator.maxTouchPoints>0); },

  _buttons:function(){
    var self=this;
    var hasPtr=!!window.PointerEvent;
    function bind(id,down){
      var el=document.getElementById(id); if(!el) return;
      var d=function(e){ e.preventDefault(); e.stopPropagation(); if(down) down(e); };
      if(hasPtr) el.addEventListener('pointerdown',d);
      else { el.addEventListener('touchstart',d,{passive:false}); el.addEventListener('mousedown',d); }
      el.addEventListener('click',function(e){ e.preventDefault(); });
    }
    bind('btn-dash', function(){ self.dashQueued=true; });
    bind('btn-wpn',  function(){ self.wpnQueued=1; });
    bind('btn-pause',function(){ self.pauseQueued=true; });
  }
};
window.I=I;
})();
