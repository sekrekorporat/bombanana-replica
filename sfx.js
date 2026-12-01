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
