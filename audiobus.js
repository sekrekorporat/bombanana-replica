'use strict';
/* SPEC A1–A5: ONE audio bus for the whole page. Every sound (SFX, module sounds, alarms, timer ticks, remote voice)
   ends in ABus.input -> role chain -> ABus.out -> speakers. Nothing else may reach the speakers:
   - window.AudioContext is replaced by a factory that always returns the one shared context;
   - AudioNode.connect(ctx.destination) is redirected to ABus.input (counted in ABus.routed).
   Deaf gets the "muffle" chain (A2): 2× lowpass 340 Hz (24 dB/oct), quieter, short room reverb + faint rumble, so you can
   tell that someone talks or the bomb ticks but can't make out words. Blind/Mute get a clear pass-through chain. */
(function(){
  const NativeAC=window.AudioContext||window.webkitAudioContext;
  if(!NativeAC){window.ABus={ok:false,setRole(){},debug(){return {ok:false};}};return;}
  const nativeConnect=AudioNode.prototype.connect;
  const ABus={ok:true,ctx:null,role:null,muffled:false,input:null,out:null,routed:0,bypass:0,voice:0,nodes:{},
    MUFFLE:{lowpass:340,q:0.6,gain:0.45,reverb:0.35,rumble:0.012},
    get(){
      if(!this.ctx){this.ctx=new NativeAC();this.build();}
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
      return this.ctx;
    },
    build(){
      const c=this.ctx,M=this.MUFFLE;
      this.input=c.createGain();this.out=c.createGain();
      nativeConnect.call(this.out,c.destination);
      // muffle chain (Deaf)
      const lp1=c.createBiquadFilter();lp1.type='lowpass';lp1.frequency.value=M.lowpass;lp1.Q.value=M.q;
      const lp2=c.createBiquadFilter();lp2.type='lowpass';lp2.frequency.value=M.lowpass;lp2.Q.value=M.q;
      const g=c.createGain();g.gain.value=M.gain;
      const conv=c.createConvolver();conv.buffer=this.impulse(c,0.9);const wet=c.createGain();wet.gain.value=M.reverb;
      nativeConnect.call(lp1,lp2);nativeConnect.call(lp2,g);nativeConnect.call(g,this.out);
      nativeConnect.call(lp2,conv);nativeConnect.call(conv,wet);nativeConnect.call(wet,this.out);
      // faint low rumble ("ears full of cotton"), only audible on the Deaf chain
      const n=c.createBufferSource();n.buffer=this.brown(c,2);n.loop=true;const nl=c.createBiquadFilter();nl.type='lowpass';nl.frequency.value=160;
      const ng=c.createGain();ng.gain.value=0;nativeConnect.call(n,nl);nativeConnect.call(nl,ng);nativeConnect.call(ng,this.out);try{n.start();}catch(e){}
      // probe (tests): analyser after the chain
      const an=c.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=0;nativeConnect.call(this.out,an);
      this.nodes={lp1,lp2,g,conv,wet,rumble:ng,an};
      this.apply();
    },
    impulse(c,sec){const n=Math.floor(c.sampleRate*sec),b=c.createBuffer(2,n,c.sampleRate);
      for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);}return b;},
    brown(c,sec){const n=Math.floor(c.sampleRate*sec),b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);let l=0;
      for(let i=0;i<n;i++){l=(l+0.02*(Math.random()*2-1))/1.02;a[i]=l*3.5;}return b;},
    apply(){
      if(!this.input)return;const N=this.nodes;
      try{this.input.disconnect();}catch(e){}
      if(this.muffled){nativeConnect.call(this.input,N.lp1);N.rumble.gain.value=this.MUFFLE.rumble;}
      else{nativeConnect.call(this.input,this.out);N.rumble.gain.value=0;}
    },
    setRole(r){this.role=r||null;const m=r==='deaf';if(m===this.muffled&&this.input)return;this.muffled=m;this.apply();},
    // remote voice stream -> bus (A3). Returns {src,gain,an}; the caller keeps a muted <audio> playing the stream (Chrome quirk).
    voiceIn(stream){const c=this.get();const src=c.createMediaStreamSource(stream);const g=c.createGain();const an=c.createAnalyser();an.fftSize=512;
      nativeConnect.call(src,g);nativeConnect.call(g,an);nativeConnect.call(g,this.input);this.voice++;return {src,gain:g,an};},
    // tests: level (dBFS) of one frequency after the role chain
    probe(freq){const an=this.nodes.an;if(!an)return -200;const d=new Float32Array(an.frequencyBinCount);an.getFloatFrequencyData(d);
      const bin=Math.round(freq/(this.ctx.sampleRate/an.fftSize));let m=-200;for(let i=Math.max(0,bin-2);i<=bin+2;i++)m=Math.max(m,d[i]);return m;},
    debug(){
      const N=this.nodes;
      return {ok:true,role:this.role,muffled:this.muffled,shared:!!(window.SFX&&SFX.ctx===this.ctx)||!window.SFX||!SFX.ctx,
        state:this.ctx?this.ctx.state:null,lowpassHz:this.muffled&&N.lp1?Math.round(N.lp1.frequency.value):null,
        stages:this.muffled?['lowpass','lowpass','gain+reverb+rumble']:['clear'],gain:this.muffled?this.MUFFLE.gain:1,
        routed:this.routed,bypass:this.bypass,voiceSources:this.voice};
    }
  };
  // every context is the shared one
  function SharedAC(){return ABus.get();}
  SharedAC.prototype=NativeAC.prototype;
  window.AudioContext=SharedAC;if(window.webkitAudioContext)window.webkitAudioContext=SharedAC;
  // every connection to the speakers goes into the bus instead
  AudioNode.prototype.connect=function(dest,...rest){
    if(dest instanceof AudioDestinationNode){
      if(this===ABus.out)return nativeConnect.call(this,dest,...rest);
      if(dest.context===ABus.ctx&&ABus.input){ABus.routed++;return nativeConnect.call(this,ABus.input,...rest);}
      ABus.bypass++;
    }
    return nativeConnect.call(this,dest,...rest);
  };
  window.ABus=ABus;
})();
