'use strict';
/* Tiny WebAudio sound effects, all synthesized (no audio files). */
const SFX={ctx:null,on:true,
  init(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}
    if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
  tone(f,d,type,vol,slide,delay){const c=this.ctx;if(!c||!this.on)return;const t0=c.currentTime+(delay||0);
    const o=c.createOscillator(),g=c.createGain();o.type=type||'square';o.frequency.setValueAtTime(f,t0);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t0+d);
    g.gain.setValueAtTime(vol||0.08,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+d);
    o.connect(g);g.connect(c.destination);o.start(t0);o.stop(t0+d+0.05);},
  noise(d,vol,lp){const c=this.ctx;if(!c||!this.on)return;const n=Math.floor(c.sampleRate*d);const b=c.createBuffer(1,n,c.sampleRate);
    const a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
    const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp||1200;
    const g=c.createGain();g.gain.value=vol||0.4;s.connect(f);f.connect(g);g.connect(c.destination);s.start();},
  tick(fast){this.tone(fast?2200:1700,0.035,'square',0.025);},
  strike(){this.tone(150,0.5,'sawtooth',0.14,-70);this.tone(110,0.5,'square',0.08,-40,0.05);},
  solve(){this.tone(660,0.1,'sine',0.12);this.tone(990,0.18,'sine',0.12,0,0.1);},
  boom(){this.noise(2.2,0.9,500);this.tone(90,1.4,'sawtooth',0.25,-55);},
  win(){[523,659,784,1046].forEach((f,i)=>this.tone(f,0.18,'triangle',0.12,0,i*0.12));},
  slap(){this.noise(0.15,0.8,3000);},
  banana(){this.tone(300,0.3,'triangle',0.1,600);},
  pop(){this.tone(520,0.07,'sine',0.07,300);},
  click(){this.tone(900,0.03,'square',0.04);},
  alarm(sec){for(let i=0;i<sec*4;i++)this.tone(i%2?720:980,0.22,'sawtooth',0.05,0,i*0.25);},
  outage(){this.tone(220,0.6,'sine',0.12,-180);}
};
