'use strict';
/* Board (SPEC V1/V4/R5): draws every module face with modules.js (drawModule) either into the 3D bomb (view3d.js)
   or into flat 2D canvases, and turns taps/hover into host messages. One drawing + input path for both views. */
const Board={mode:null,root:null,cvs:[],regions:[],keys:[],seed:null,n:0,role:null,feel:null,feelSent:'',feelT:0,beepAt:{},morseOn:{},ro:null,
  pref(){try{return localStorage.getItem('bnr_view')||'3d';}catch(e){return '3d';}},
  setPref(v){try{localStorage.setItem('bnr_view',v);}catch(e){}},
  is3d(){return this.mode==='3d';},
  /* v10 UI1: the 2D board scales so every module row fits (no clipped bottom row); falls back to scrolling when the cells would drop under 150 px */
  fit2d(){const root=this.root,main=$('#main');if(!root||!main||this.is3d()||!root.classList)return;const n=this.n||root.children.length;if(!n)return;
    const W=main.clientWidth-8,H=main.clientHeight-8,g=8;let best=0,bc=1;for(let c=1;c<=n;c++){const r=Math.ceil(n/c);const s=Math.min((W-(c-1)*g)/c,(H-(r-1)*g)/r);if(s>best){best=s;bc=c;}}
    const ok=best>=150;root.classList.toggle('fit',ok);if(ok){root.style.setProperty('--cols',bc);root.style.setProperty('--cell',Math.floor(best)+'px');}},
  can3d(){if(!window.Bomb3D)return false;if(Bomb3D.ok)return true;if(Bomb3D.failed)return false;if(!Bomb3D.init(document.createElement('div')))Bomb3D.failed=true;return Bomb3D.ok;},
  show(S,role){
    const mode=this.pref()!=='2d'&&this.can3d()?'3d':'2d';
    if(this.mode!==mode||!this.root||!$('#main').contains(this.root)||S.seed!==this.seed||S.mods.length!==this.n)this.build(S,role,mode);
    if(role!==this.role){this.role=role;this.keys=[];this.feel=null;if(mode==='3d')Bomb3D.setRole(role);}
    const b=$('#btnView');if(b){b.textContent=mode==='3d'?'🟦 2D':'🧊 3D';b.classList.remove('hidden');}
  },
  unmount(){const b=$('#btnView');if(b)b.classList.add('hidden');this.root=null;this.mode=null;this.role=null;},
  build(S,role,mode){
    const main=$('#main');main.innerHTML='';main.classList.toggle('m3d',mode==='3d');
    this.mode=mode;this.seed=S.seed;this.n=S.mods.length;this.keys=[];this.regions=[];this.role=null;this.cvs=[];
    const root=document.createElement('div');this.root=root;
    if(mode==='3d'){
      root.className='b3d';const box=document.createElement('div');box.className='b3c';box.appendChild(Bomb3D.renderer.domElement);root.appendChild(box);main.appendChild(root);
      Bomb3D.el=box;Bomb3D.setBomb(S.mods.length);Bomb3D.role=null;Bomb3D.setRole(role);Bomb3D.addEggs();Bomb3D.pose(null);
      Bomb3D.onTap=(h,e)=>this.tap(h.slot,h.x,h.y,e);
      Bomb3D.onHover=h=>{if(h&&h.slot!==undefined)this.hover(h.slot,h.x,h.y);else this.hover(null);};
      Bomb3D.onFocus=i=>{const z=$('#b3back');if(z)z.classList.toggle('hidden',i<0);$('#game').classList.toggle('lean',i>=0||!!(window.Book3D&&Book3D.on&&Book3D.lean));};   /* v11: `lean` = leaned in on a module */
      const ui=document.createElement('div');ui.className='b3ui';
      ui.innerHTML='<button id="b3flip" title="Turn the bomb around">⟲ flip</button><button id="b3back" class="hidden" title="Back to the whole bomb">🔍 all</button><span class="b3keys"><span><kbd class="m">🖱</kbd>INTERACT</span><span><kbd class="m">⇕</kbd>ZOOM</span><span><kbd>E</kbd>EMOTE</span><span class="kchat"><kbd>T</kbd>CHAT</span></span><span class="b3hint">drag van = look · drag case = turn · tap module = lean in</span>';
      root.appendChild(ui);$('#b3flip').onclick=()=>Bomb3D.flip();$('#b3back').onclick=()=>Bomb3D.overview();
      Bomb3D.resize();Bomb3D.home();
      if(this.ro)this.ro.disconnect();if(window.ResizeObserver){this.ro=new ResizeObserver(()=>{if(this.is3d())Bomb3D.resize();});this.ro.observe(box);}
    }else{
      root.className='b2d';
      S.mods.forEach((m,i)=>{const c=document.createElement('canvas');c.width=c.height=512;c.className='mod2d';c.dataset.mod=i;root.appendChild(c);this.cvs.push(c);
        const xy=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.left)/b.width*512,(e.clientY-b.top)/b.height*512];};
        c.addEventListener('pointerup',e=>{const [x,y]=xy(e);this.tap(i,x,y,e);});
        c.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){const [x,y]=xy(e);this.hover(i,x,y);}});
        c.addEventListener('pointerleave',()=>this.hover(null));
        c.addEventListener('contextmenu',e=>e.preventDefault());c.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false});});
      main.appendChild(root);this.fit2d();
      if(this.ro)this.ro.disconnect();if(window.ResizeObserver){this.ro=new ResizeObserver(()=>{if(!this.is3d())this.fit2d();});this.ro.observe(main);}
    }
  },
  tap(mod,x,y){
    const S=C.S;if(!S)return;SFX.init();const role=myRole();const r=hitTest(this.regions[mod]||[],x,y);
    if(role!=='blind'){if(role==='deaf')toast('🙉 Only the Blind monkey can touch the bomb. Tell them where!');return;}
    if(!r||S.phase!=='play')return;
    this.feelAt(mod,r.id,true);
    if(C.pointMode)return; // ✋ feel mode (phones): touch without pressing
    if(r.a){SFX.click();if(this.is3d()&&Bomb3D.press)Bomb3D.press(mod,x,y);Net.send({t:'act',mod,a:r.a,arg:r.arg});}   /* v14 FL1: the part sinks under the finger */
  },
  hover(mod,x,y){
    if(myRole()!=='blind'||!C.S||C.S.phase!=='play')return;
    const r=mod===null?null:hitTest(this.regions[mod]||[],x,y);
    if(!r){this.feel=null;return;}this.feelAt(mod,r.id,false);
  },
  feelAt(mod,el,force){
    const key=mod+':'+el,now=Date.now();this.feel={mod,el,t:now};
    if(force||key!==this.feelSent||now-this.feelT>1000){if(now-this.feelT<110&&!force&&key===this.feelSent)return;this.feelSent=key;this.feelT=now;Net.send({t:'point',mod,el});}
  },
  attention(i){return (this.feel&&this.feel.mod===i&&Date.now()-this.feel.t<2500)||(this.is3d()&&Bomb3D.focus===i);},
  strikeFx(mod){
    if(this.is3d()){if(Bomb3D.strikeFx)Bomb3D.strikeFx(mod);const b=Bomb3D.bomb;Bomb3D.fx.push({t:0,dur:0.45,step:k=>{b.position.x=Math.sin(k*Math.PI*10)*0.08*(1-k);}});}
    else{const c=this.cvs[mod];if(c){c.classList.add('shake');setTimeout(()=>c.classList.remove('shake'),600);}}
  },
  solveFx(mod){if(this.is3d()&&Bomb3D.solveFx)Bomb3D.solveFx(mod);else if(window.SFX&&SFX.burst)SFX.burst();},   /* v14 FL3 */
  smoked(S,i,now){return (S.hazards||[]).some(h=>h.type==='smoke'&&h.mod===i&&h.until>now);},
  frame(){
    const S=C.S;if(!S||!this.root||$('#game').classList.contains('hidden'))return;
    const role=myRole();if(role==='mute')return;const now=hostNow();const B=role==='blind';const real=Date.now();
    for(let i=0;i<S.mods.length;i++){
      const m=S.mods[i];const M=MODS[m.type];
      const feel=B&&this.feel&&this.feel.mod===i&&real-this.feel.t<1500?this.feel.el:null;
      const hand=role==='deaf'?C.points.filter(p=>p.mod===i&&p.until>real).pop():null;
      const sm=this.smoked(S,i,now);
      const dyn=M.chaos||m.type==='morse'||(B&&(m.type==='symbol'||m.type==='soundboard'))||sm;
      const key=JSON.stringify(m)+'|'+role+'|'+(feel||'')+'|'+(hand?hand.el:'')+'|'+(dyn?Math.floor(now/60):'')+'|'+sm+(globalThis.BN_CB?'|cb':'');
      if(key===this.keys[i])continue;this.keys[i]=key;
      const slot=this.is3d()?Bomb3D.canvasOf(i):null;const ctx=slot?slot.ctx:(this.cvs[i]&&this.cvs[i].getContext('2d'));if(!ctx)continue;
      const regs=drawModule(ctx,m,role,S,now,{feel});this.regions[i]=regs;
      if(hand){const r=regs.find(x=>x.id===hand.el);if(r){const [x,y]=regionCenter(r);ctx.save();ctx.strokeStyle='rgba(255,213,79,.95)';ctx.lineWidth=7;ctx.setLineDash([14,9]);ctx.beginPath();ctx.arc(x,y,50,0,7);ctx.stroke();ctx.setLineDash([]);
        ctx.font='40px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('🖐',x+46,y+44);ctx.restore();}}
      if(sm){ctx.save();ctx.fillStyle='rgba(200,200,200,.93)';ctx.fillRect(0,0,512,512);ctx.font='120px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('💨',256,256);ctx.restore();}
      if(slot){Bomb3D.touched(i);this.dirty=true;}
    }
    if(B&&S.phase==='play')this.sounds(S,now);
    if(this.is3d()){Bomb3D.timer(fmtTime(timeLeft()),S.strikes,S.maxStrikes,B);Bomb3D.frame(this.dirty);this.dirty=false;}
  },
  /* Blind hears the modules (SPEC R1): Morse beeps, the sounding symbol, the sounding soundboard button */
  sounds(S,now){
    const real=Date.now();
    S.mods.forEach((m,i)=>{
      if(m.solved||!this.attention(i)){this.morseOn[i]=false;return;}
      if(m.type==='morse'){const st=morseAt(m,S,now-m.t0);if(st.on&&!this.morseOn[i])SFX.tone(660,st.sym==='-'?3*MORSE_UNIT/1000:MORSE_UNIT/1000,'sine',0.11);this.morseOn[i]=st.on;return;}
      const ring=(m.type==='symbol'&&MODS.symbol.sounding(m))||(m.type==='soundboard'&&this.feel&&this.feel.mod===i&&this.feel.el==='b'+MODS.soundboard.sounding(m));
      if(ring&&real-(this.beepAt[i]||0)>650){this.beepAt[i]=real;SFX.tone(m.type==='symbol'?880:520,0.18,'triangle',0.12);SFX.tone(m.type==='symbol'?1320:780,0.12,'triangle',0.08,0,0.2);}
    });
  },
  /* test/automation helper: screen point of a module element (focuses the module first in 3D) */
  where(mod,el){const r=(this.regions[mod]||[]).find(x=>x.id===el);if(!r)return null;const [x,y]=regionCenter(r);
    if(this.is3d()){if(Bomb3D.focus!==mod)Bomb3D.focusOn(mod,true);const p=Bomb3D.project(mod,x,y);return p?{x:p[0],y:p[1]}:null;}
    const c=this.cvs[mod];if(!c)return null;c.scrollIntoView({block:'center'});const b=c.getBoundingClientRect();return {x:b.left+x/512*b.width,y:b.top+y/512*b.height};}
};
