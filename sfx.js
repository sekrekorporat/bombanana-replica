'use strict';
/* BOMBANANA fan replica – sound (SPEC SND1–SND6). Everything is synthesised with WebAudio: layered effects, a van-idle
   ambience and a generative "jungle heist" music loop. No audio files and nothing taken from the real game.
   Every voice ends in ctx.destination, which audiobus.js redirects into the role bus (A1), so the Deaf monkey hears
   all of it only muffled (incl. ticking and music) and nothing can bypass that.
   Volumes come from localStorage 'bnr_settings' {master, sfx, music} (Settings panel) and apply live. */
const SFX={ctx:null,_on:true,vol:{master:1,sfx:0.8,music:0.5},_nb:null,_tk:0,_amb:null,count:0,
  get on(){return this._on;},set on(v){this._on=!!v;this.applyVol();},
  load(){try{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');for(const k of ['master','sfx','music'])if(typeof s[k]==='number')this.vol[k]=Math.max(0,Math.min(1,s[k]));}catch(e){}},
  init(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}this.load();}
    if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
  setVol(k,v){if(k in this.vol){this.vol[k]=Math.max(0,Math.min(1,+v||0));this.applyVol();}},
  applyVol(){if(this._amb&&this.ctx)this._amb.g.gain.setTargetAtTime(this.k('amb'),this.ctx.currentTime,0.1);if(!this._on&&this.music.on)this.music.stop(true);},
  // loudness factor of a voice kind; the old fixed levels equal the defaults (master 1, effects 0.8)
  k(kind){if(!this._on)return 0;const v=this.vol;return kind==='music'?v.master*v.music*1.6*(this.duck||1):kind==='amb'?v.master*v.sfx*0.05:v.master*v.sfx/0.8;},
  nbuf(){const c=this.ctx;if(!this._nb){const n=c.sampleRate*2,b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=Math.random()*2-1;this._nb=b;}return this._nb;},
  /* one oscillator voice: tone(freq, dur, type, vol, slideHz, delay, kind, {lp, att, to}) */
  tone(f,d,type,vol,slide,delay,kind,opt){const c=this.ctx,k=this.k(kind);if(!c||!k)return;opt=opt||{};const t0=c.currentTime+(delay||0);
    const o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t0);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(25,f+slide),t0+d);
    const v=Math.max(0.0002,(vol||0.08)*k),att=opt.att||0.004;
    g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(v,t0+att);g.gain.exponentialRampToValueAtTime(0.0001,t0+Math.max(d,att+0.01));
    let last=o;if(opt.lp){const fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.setValueAtTime(opt.lp,t0);if(opt.to)fl.frequency.exponentialRampToValueAtTime(opt.to,t0+d);o.connect(fl);last=fl;}
    last.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+d+0.05);this.count++;},
  /* filtered noise burst: noise(dur, vol, lowpassHz, delay, kind, {type, q, to}) */
  noise(d,vol,lp,delay,kind,opt){const c=this.ctx,k=this.k(kind);if(!c||!k)return;opt=opt||{};const t0=c.currentTime+(delay||0);
    const s=c.createBufferSource();s.buffer=this.nbuf();const f=c.createBiquadFilter();f.type=opt.type||'lowpass';f.frequency.setValueAtTime(lp||1200,t0);f.Q.value=opt.q||0.7;
    if(opt.to)f.frequency.exponentialRampToValueAtTime(opt.to,t0+d);
    const g=c.createGain();const v=Math.max(0.0002,(vol||0.4)*k);g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    s.connect(f);f.connect(g);g.connect(c.destination);s.start(t0,Math.random()*1.5);s.stop(t0+d+0.05);this.count++;},
  /* ---------- effects ---------- */
  tick(fast,last10){const tock=(this._tk++)%2;                       // clockwork tick-tock; beeps when time runs out
    this.noise(0.018,0.10,5200,0,null,{type:'highpass'});this.tone(tock?1180:1560,0.028,'sine',0.035);
    if(fast)this.tone(2100,0.07,'square',0.022);if(last10)this.tone(2100,0.07,'square',0.022,0,0.5);},
  strike(){this.tone(140,0.5,'sawtooth',0.10,-48,0,null,{lp:1800});this.tone(148,0.5,'sawtooth',0.09,-50,0,null,{lp:1800});this.tone(72,0.42,'square',0.07,-22);this.noise(0.12,0.28,1400);},
  solve(){[784,1175,1568].forEach((f,i)=>{this.tone(f,0.42,'sine',0.085,0,i*0.07);this.tone(f*2,0.22,'triangle',0.02,0,i*0.07);});},
  boom(){this.noise(0.06,0.9,9000);this.noise(2.6,0.85,2600,0,null,{to:90});this.tone(74,1.9,'sine',0.5,-44);this.tone(46,2.3,'triangle',0.28,-16);
    for(let i=0;i<14;i++)this.noise(0.03+Math.random()*0.06,0.12+Math.random()*0.2,1800+Math.random()*3000,0.25+Math.random()*1.9,null,{type:'bandpass',q:2});},
  win(){[523,659,784,1046,784,1046,1318].forEach((f,i)=>{this.tone(f,0.24,'triangle',0.1,0,i*0.11);this.tone(f/2,0.2,'sine',0.05,0,i*0.11);});
    [523,659,784].forEach(f=>this.tone(f,1.1,'sine',0.045,0,0.8));for(let i=0;i<8;i++)this.noise(0.04,0.08,7000,i*0.11,null,{type:'highpass'});},
  slap(){this.noise(0.09,0.7,1900,0,null,{type:'bandpass',q:1.2});this.tone(230,0.09,'sine',0.2,-130);},
  banana(){this.tone(300,0.3,'triangle',0.09,620);this.noise(0.14,0.3,850,0.28);this.tone(160,0.1,'sine',0.12,-80,0.28);},
  burst(){this.noise(0.1,0.13,3200,0,null,{type:'highpass'});this.tone(620,0.14,'triangle',0.06,760);this.tone(1240,0.2,'sine',0.035,520,0.05);},   /* v14 FL3: solve pop/burst (synth, same bus as every sound) */
  pop(){this.tone(520,0.07,'sine',0.07,300);},
  click(){this.tone(250,0.045,'sine',0.085,-120);this.noise(0.012,0.07,2800,0,null,{type:'highpass'});},
  cut(){this.noise(0.03,0.3,4200,0,null,{type:'highpass'});this.tone(900,0.16,'triangle',0.05,-500,0.02);},
  alarm(sec){const c=this.ctx,k=this.k();if(!c||!k)return;const t0=c.currentTime;const o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();
    o.type='sawtooth';f.type='lowpass';f.frequency.value=2400;o.frequency.setValueAtTime(650,t0);
    for(let t=0;t<sec;t+=0.8){o.frequency.linearRampToValueAtTime(1080,t0+t+0.4);o.frequency.linearRampToValueAtTime(650,t0+t+0.8);}
    g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(0.055*k,t0+0.05);g.gain.setValueAtTime(0.055*k,t0+sec-0.1);g.gain.exponentialRampToValueAtTime(0.0001,t0+sec);
    o.connect(f);f.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+sec+0.05);this.count++;},
  outage(){this.noise(0.05,0.35,6000);this.tone(330,0.95,'sawtooth',0.09,-295,0.02,null,{lp:1200,to:120});this.tone(60,0.5,'sine',0.12,-25,0.05);},
  powerUp(){this.noise(0.04,0.3,6000);this.tone(70,0.55,'sawtooth',0.06,300,0.02,null,{lp:400,to:2400});this.tone(880,0.12,'sine',0.04,0,0.5);},
  caseOpen(){this.noise(0.02,0.4,3500,0,null,{type:'highpass'});this.noise(0.02,0.4,3500,0.13,null,{type:'highpass'});this.tone(170,0.5,'triangle',0.035,95,0.22);this.tone(95,0.12,'sine',0.12,-40,0.72);},
  /* ---------- ambience: the van idling (brown noise through a low filter, slow wobble) ---------- */
  amb(on){const c=this.ctx;if(!c)return;if(!on){if(this._amb){const a=this._amb;this._amb=null;a.g.gain.setTargetAtTime(0,c.currentTime,0.2);setTimeout(()=>{try{a.s.stop();a.l.stop();}catch(e){}},900);}return;}
    if(this._amb)return;const n=c.sampleRate*3,b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);let l=0;for(let i=0;i<n;i++){l=(l+0.02*(Math.random()*2-1))/1.02;a[i]=l*3.5;}
    const s=c.createBufferSource();s.buffer=b;s.loop=true;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=210;const g=c.createGain();g.gain.value=0;
    const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=0.23;lg.gain.value=40;lfo.connect(lg);lg.connect(f.frequency);
    s.connect(f);f.connect(g);g.connect(c.destination);s.start();lfo.start();g.gain.setTargetAtTime(this.k('amb'),c.currentTime,0.6);this._amb={s,g,l:lfo};this.count++;},
  /* ---------- music: generative 8-bar loop, scheduled a little ahead of the audio clock (SND4) ---------- */
  music:{on:false,timer:null,step:0,next:0,bpm:104,tense:false,steps:0,
    // C major pentatonic: a 40 s sample of real gameplay audio sits on C (steady partials at 131 / 262 / 392 / 523 Hz; measured 2 Dec 2026). Melody, pattern and sounds are ours.
    BASS_A:[65.4,0,0,65.4,0,0,82.4,0,87.3,0,0,98,0,55,0,0],BASS_B:[65.4,0,0,65.4,0,65.4,0,0,110,0,98,0,87.3,0,82.4,0],
    PENT:[261.6,293.7,329.6,392,440,523.3,659.3],
    M1:[5,-1,-1,3,-1,4,-1,-1,5,-1,6,-1,4,-1,-1,-1,3,-1,-1,1,-1,2,-1,-1,3,-1,4,-1,0,-1,-1,-1],
    M2:[0,-1,2,-1,3,-1,-1,5,-1,-1,4,-1,3,-1,-1,-1,6,-1,5,-1,4,-1,-1,3,-1,-1,2,-1,0,-1,-1,-1],
    start(){const S=SFX;if(this.on||!S.ctx||!S._on)return;this.on=true;this.step=0;this.next=S.ctx.currentTime+0.15;this.tense=false;clearInterval(this.timer);this.timer=setInterval(()=>this.sched(),60);},
    stop(){this.on=false;clearInterval(this.timer);this.timer=null;},
    setTense(v){this.tense=!!v;},
    sched(){const S=SFX,c=S.ctx;if(!this.on||!c)return;if(c.state!=='running')return;if(this.next<c.currentTime-0.5)this.next=c.currentTime+0.05;   // tab was asleep: don't burst
      const spb=60/(this.tense?126:this.bpm)/4;
      while(this.next<c.currentTime+0.25){this.play(this.step,this.next-c.currentTime,spb);this.step=(this.step+1)%128;this.next+=spb;this.steps++;}},
    play(st,dl,spb){const S=SFX;const bar=Math.floor(st/16)%8,i=st%16;
      const b=(bar%4===2?this.BASS_B:this.BASS_A)[i];if(b){S.tone(b,spb*2.6,'triangle',0.085,0,dl,'music',{lp:520});S.tone(b*2,spb*1.5,'sine',0.03,0,dl,'music');}
      const two=Math.floor(st/32)%4,m=(two===2?this.M2:this.M1)[st%32];if(m>=0&&bar>=1){const f=this.PENT[m];S.tone(f,0.32,'sine',0.05,0,dl,'music');S.tone(f*4,0.07,'sine',0.012,0,dl,'music');}   // marimba-ish pluck
      if(i===0||i===8||(bar%4===2&&i===10)){S.tone(118,0.16,'sine',0.11,-74,dl,'music');}                                   // kick
      if(i===4||i===7||i===12||i===14)S.tone(i===7||i===14?250:190,0.11,'sine',0.045,-40,dl,'music');                       // bongos
      if(i%2===0)S.noise(0.035,i%4===2?0.035:0.018,7500,dl,'music',{type:'highpass'});                                      // shaker
      if(this.tense&&i%2===0)S.tone(659.3,0.06,'square',0.012,0,dl,'music');}}
};
/* ---------- v9 SND7: recorded CC0 clips (assets/sfx, assets/music; sources + licences in CREDITS.md) ----------
   Kenney audio packs (CC0) for the effects, MintoDog's "Joyful Jungle" (CC0, OpenGameArt) for the music: normal loop + climax
   loop when time runs short. The synth versions above stay as the fallback until a clip is decoded (offline, old browsers).
   Module signals (Morse, piano, soundboard, alarm buttons) stay synthesised: they carry pitch the puzzles need.
   Clips go through the same ctx.destination redirect (A1), so Deaf hears them muffled like everything else. */
SFX.VER='v9';
SFX.CLIPS=['tick','tock','beep','strike','strike2','solve','boom','boom2','win','lose','slap','banana','banana2','pop','click','cut','outage','outage2','powerup','latch','open','amb'];
SFX.buf={};SFX._clipsLoading=false;
SFX.loadClips=function(){if(this._clipsLoading||!this.ctx||typeof fetch!=='function')return;this._clipsLoading=true;const c=this.ctx;
  const get=(path,name)=>fetch(path+'?v='+SFX.VER).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(a=>new Promise((ok,no)=>{const p=c.decodeAudioData(a,ok,no);if(p&&p.catch)p.catch(no);})).then(b=>{SFX.buf[name]=b;}).catch(()=>{});
  for(const n of this.CLIPS)get('assets/sfx/'+n+'.mp3',n);get('assets/music/jungle.mp3','m_norm');get('assets/music/jungle_climax.mp3','m_tense');};
SFX.ready=function(n){return !!this.buf[n];};
/* play one clip: clip(name, vol, delay, kind, rate) -> false when it isn't loaded (caller falls back to synth) */
SFX.clip=function(n,vol,delay,kind,rate){const c=this.ctx,b=this.buf[n];if(!c||!b)return false;const k=this.k(kind);if(!k)return true;
  const s=c.createBufferSource();s.buffer=b;if(rate)s.playbackRate.value=rate;const g=c.createGain();g.gain.value=Math.max(0.0001,(vol==null?1:vol)*k);
  s.connect(g);g.connect(c.destination);s.start(c.currentTime+(delay||0));this.count++;return true;};
SFX.syn={};
(function(){const S=SFX,_init=S.init;S.init=function(){_init.call(this);this.loadClips();};
  const wrap=(name,fn)=>{S.syn[name]=S[name];S[name]=function(...a){if(!fn.apply(S,a))return S.syn[name].apply(S,a);};};
  wrap('tick',function(fast,last10){if(!this.ready('tick')||!this.ready('tock'))return false;const tock=(this._tk++)%2;this.clip(tock?'tock':'tick',0.55);
    if(fast)this.clip('beep',0.35,0,null,1.25);if(last10)this.clip('beep',0.35,0.5,null,1.25);return true;});
  wrap('strike',function(){if(!this.ready('strike'))return false;this.clip('strike',0.9);this.clip('strike2',0.7);return true;});
  wrap('solve',function(){return this.clip('solve',0.8);});
  wrap('boom',function(){if(!this.ready('boom')||!this.ready('boom2'))return false;this.clip('boom',1);this.clip('boom2',1);this.clip('boom',0.7,0.18,null,0.7);this.clip('lose',0.45,1.6);return true;});
  wrap('win',function(){return this.clip('win',0.75);});
  wrap('slap',function(){return this.clip('slap',0.9);});
  wrap('banana',function(){if(!this.ready('banana'))return false;this.clip('banana',0.8);this.clip('banana2',0.9,0.28);return true;});
  wrap('pop',function(){return this.clip('pop',0.6);});
  wrap('click',function(){return this.clip('click',0.7);});
  wrap('cut',function(){return this.clip('cut',0.9);});
  wrap('outage',function(){if(!this.ready('outage2'))return false;this.clip('outage',0.8);this.clip('outage2',0.9,0.05,null,0.8);return true;});
  wrap('powerUp',function(){return this.clip('powerup',0.6);});
  wrap('caseOpen',function(){if(!this.ready('latch')||!this.ready('open'))return false;this.clip('latch',0.7);this.clip('latch',0.7,0.13,null,1.1);this.clip('open',0.6,0.3);return true;});
  /* ambience: the recorded low engine loop, low-passed, very quiet */
  const _amb=S.amb;S.syn.amb=_amb;S.amb=function(on){const c=this.ctx;if(!c)return;if(!on||!this.buf.amb||this._amb)return _amb.call(this,on);
    const s=c.createBufferSource();s.buffer=this.buf.amb;s.loop=true;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=700;const g=c.createGain();g.gain.value=0;
    s.connect(f);f.connect(g);g.connect(c.destination);s.start();g.gain.setTargetAtTime(this.k('amb')*5,c.currentTime,0.6);this._amb={s,g,l:{stop(){}},rec:true};this.count++;};
  const _av=S.applyVol;S.applyVol=function(){_av.call(this);if(this._amb&&this._amb.rec&&this.ctx)this._amb.g.gain.setTargetAtTime(this.k('amb')*5,this.ctx.currentTime,0.1);};
  /* music: recorded loops when decoded; the synth scheduler only runs until then. steps keeps counting either way. */
  const M=S.music,_sched=M.sched,_stop=M.stop;M.rec=null;M.level=0.3;
  M.sched=function(){const S=SFX,c=S.ctx;if(!this.on||!c)return;const want=this.tense?'m_tense':'m_norm';
    if(!S.buf.m_norm||!S.buf[want])return _sched.call(this);
    if(c.state!=='running')return;this.steps++;const lv=this.level*S.k('music');
    if(!this.rec||this.rec.name!==want){const old=this.rec;const s=c.createBufferSource();s.buffer=S.buf[want];s.loop=true;const g=c.createGain();g.gain.value=0.0001;
      s.connect(g);g.connect(c.destination);s.start();g.gain.setTargetAtTime(Math.max(0.0001,lv),c.currentTime,0.25);S.count++;this.rec={name:want,s,g};
      if(old){old.g.gain.setTargetAtTime(0.0001,c.currentTime,0.25);setTimeout(()=>{try{old.s.stop();}catch(e){}},1500);}}
    else this.rec.g.gain.setTargetAtTime(Math.max(0.0001,lv),c.currentTime,0.08);};
  M.stop=function(){_stop.call(this);const r=this.rec,c=SFX.ctx;this.rec=null;if(r&&c){r.g.gain.setTargetAtTime(0.0001,c.currentTime,0.15);setTimeout(()=>{try{r.s.stop();}catch(e){}},900);}};
})();
/* SPEC B11b: page turn in Mute's binder: a short paper swish (synth, band-passed noise sweep) */
SFX.page=function(){this.noise(0.16,0.06,1800,0,null,{type:'bandpass',q:0.8,to:5200});this.noise(0.05,0.03,6000,0.12,null,{type:'highpass'});};
