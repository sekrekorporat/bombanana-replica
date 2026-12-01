'use strict';
/* Voice chat (SPEC R7): one-way PeerJS media calls along host-computed links S.voice=[{from,to}].
   Blind talks+hears, Mute hears only (mic never captured), Deaf talks and hears everything only through the muffle filter (A2/A3). */
const Voice={
  mic:null,micOn:false,listen:true,alarm:false,gum:0,
  out:{},      // peerId -> MediaConnection we started (our mic -> them)
  inc:{},      // peerId -> {call,stream,audio,an}
  pending:[],  // calls that arrived before we knew the links
  lastTry:{},ac:null,localAn:null,bound:false,timer:null,
  role(){return typeof myRole==='function'?myRole():null;},
  links(){return C.S&&C.S.phase?C.S.voice||null:null;},
  active(){return Net.mode&&Net.mode!=='solo'&&!!C.S&&!!Net.peer;},
  bind(){
    if(this.bound||!Net.peer)return;this.bound=true;
    Net.peer.on('call',call=>this.onCall(call));
    clearInterval(this.timer);this.timer=setInterval(()=>this.sync(),3000);
    // mobile autoplay: any tap restarts paused remote audio
    window.addEventListener('pointerdown',()=>this.resume(),true);
  },
  onCall(call){
    if(this.decide(call)===null)this.pending.push({call,t:Date.now()});
  },
  // true = answered, false = rejected, null = can't tell yet
  decide(call){
    const me=Net.myId,role=this.role(),L=this.links();
    if(!this.active()||!L){return null;}
    if(!SENSES.canHear(role)||!callAllowed(L,call.peer,me,role)){try{call.close();}catch(e){}return false;}
    const old=this.inc[call.peer];if(old&&old.call!==call)this.dropIn(call.peer);
    const rec={call,stream:null,audio:null,an:null};this.inc[call.peer]=rec;
    call.on('stream',st=>{rec.stream=st;this.attach(call.peer,rec);});
    call.on('close',()=>{if(this.inc[call.peer]===rec)this.dropIn(call.peer);});
    call.on('error',()=>{if(this.inc[call.peer]===rec)this.dropIn(call.peer);});
    call.answer(); // receive-only: we never send audio back on this call
    return true;
  },
  attach(id,rec){
    if(!SENSES.canHear(this.role())){this.dropIn(id);return;}
    // A3: the <audio> element only keeps the remote stream flowing (Chrome needs it); it is ALWAYS muted.
    // What you hear goes stream -> WebAudio -> ABus (Deaf: muffle chain) -> speakers, so nothing bypasses the role filter.
    const a=document.createElement('audio');a.autoplay=true;a.setAttribute('playsinline','');a.className='rvoice';a.dataset.peer=id;
    a.srcObject=rec.stream;a.muted=true;document.body.appendChild(a);rec.audio=a;
    const p=a.play();if(p&&p.catch)p.catch(()=>this.needTap(true));
    try{const v=ABus.voiceIn(rec.stream);rec.an=v.an;rec.g=v.gain;rec.src=v.src;rec.g.gain.value=(this.alarm||!this.listen)?0:(this.vol==null?1:this.vol);this.applyMute();}catch(e){console.warn('voice bus',e);}
  },
  dropIn(id){const r=this.inc[id];if(!r)return;delete this.inc[id];try{r.call.close();}catch(e){}try{if(r.src)r.src.disconnect();if(r.g)r.g.disconnect();}catch(e){}if(r.audio){r.audio.srcObject=null;r.audio.remove();}},
  dropOut(id){const c=this.out[id];if(!c)return;delete this.out[id];try{c.close();}catch(e){}},
  ctx(){if(!this.ac){const A=window.AudioContext||window.webkitAudioContext;this.ac=new A();}if(this.ac.state==='suspended')this.ac.resume().catch(()=>{});return this.ac;},
  needTap(on){const b=document.getElementById('btnHear');if(b)b.classList.toggle('hidden',!on);},
  resume(){
    let blocked=false;
    for(const id in this.inc){const a=this.inc[id].audio;if(a&&a.paused){const p=a.play();if(p&&p.catch)p.catch(()=>{blocked=true;});}}
    if(this.ac&&this.ac.state==='suspended')this.ac.resume().catch(()=>{});
    setTimeout(()=>{if(!blocked)this.needTap(false);},50);
  },
  // the 🎙️ / 🔈 button
  async toggle(){
    const role=this.role();
    if(!SENSES.canSpeak(role)){this.listen=!this.listen;this.applyMute();this.resume();this.ui();toast(this.listen?'🔈 Listening to voice':'🔇 Voice muted for you');return;}
    if(this.micOn){this.micOn=false;if(this.mic)this.mic.getAudioTracks().forEach(t=>t.enabled=false);this.ui();return;}
    if(!this.mic){
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('🎙️ No mic support here. Text chat still works.',4000);return;}
      try{this.gum++;this.mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});}
      catch(e){this.mic=null;toast(e&&e.name==='NotAllowedError'?'🎙️ Mic blocked. Allow the microphone in your browser to talk – text chat still works.':'🎙️ Mic not available ('+(e&&e.name||'error')+'). Text chat still works.',5000);this.ui();return;}
      try{const ac=this.ctx();const src=ac.createMediaStreamSource(this.mic);const an=ac.createAnalyser();an.fftSize=512;src.connect(an);this.localAn=an;}catch(e){}
    }
    if(!SENSES.canSpeak(this.role())){this.stopMic();this.ui();return;} // role changed while asking
    this.mic.getAudioTracks().forEach(t=>t.enabled=true);this.micOn=true;this.resume();this.ui();this.sync();
  },
  stopMic(){if(this.mic)this.mic.getTracks().forEach(t=>t.stop());this.mic=null;this.micOn=false;this.localAn=null;for(const id in this.out)this.dropOut(id);},
  applyMute(){for(const id in this.inc){const r=this.inc[id];if(r.g)r.g.gain.value=(this.alarm||!this.listen)?0:(this.vol==null?1:this.vol)*((this.pvol&&this.pvol[id])==null?1:this.pvol[id]);}},
  setAlarm(on){if(this.alarm===on)return;this.alarm=on;this.applyMute();},
  ui(){
    const b=document.getElementById('btnMic');if(!b)return;const role=this.role();
    const show=Net.mode&&Net.mode!=='solo'&&!!C.S;b.classList.toggle('hidden',!show);
    if(!SENSES.canSpeak(role)){b.textContent=this.listen?'🔈':'🔇';b.title='Voice: you can only listen';b.classList.toggle('on',this.listen);}
    else{b.textContent=this.micOn?'🎙️':'🎙️✖';b.title=this.micOn?'Mic on – tap to mute':'Mic off – tap to talk';b.classList.toggle('on',this.micOn);}
    const n=document.getElementById('voicenote');
    if(n){n.classList.toggle('hidden',!(show&&role==='deaf'));n.textContent='🙉 You talk to 🙈 and 🙊. You hear everything muffled – no words.';}
  },
  // reconcile calls with S.voice + my role (called on every state/lobby msg and every 3 s)
  sync(){
    this.ui();
    if(!this.active()){for(const id in this.out)this.dropOut(id);for(const id in this.inc)this.dropIn(id);this.pending=[];return;}
    this.bind();
    const me=Net.myId,role=this.role(),L=this.links()||[];
    if(!SENSES.canSpeak(role)&&this.mic)this.stopMic();
    // incoming: drop anything no longer allowed
    for(const id in this.inc)if(!callAllowed(L,id,me,role))this.dropIn(id);
    // pending calls
    const now=Date.now();this.pending=this.pending.filter(p=>{const r=this.decide(p.call);if(r!==null)return false;if(now-p.t>6000){try{p.call.close();}catch(e){}return false;}return true;});
    // outgoing
    const want=(this.mic&&SENSES.canSpeak(role))?L.filter(l=>l.from===me).map(l=>l.to):[];
    for(const id in this.out)if(!want.includes(id))this.dropOut(id);
    for(const id of want){
      const c=this.out[id];if(c&&(c.open||now-(this.lastTry[id]||0)<8000))continue;
      if(c)this.dropOut(id);
      this.lastTry[id]=now;
      try{const call=Net.peer.call(id,this.mic);if(!call)continue;this.out[id]=call;
        call.on('close',()=>{if(this.out[id]===call)delete this.out[id];});call.on('error',()=>{if(this.out[id]===call)delete this.out[id];});}catch(e){console.warn('voice call failed',e);}
    }
  },
  level(an){if(!an)return 0;const d=new Uint8Array(an.fftSize);an.getByteTimeDomainData(d);let s=0;for(const v of d){const x=(v-128)/128;s+=x*x;}return Math.sqrt(s/d.length);},
  // roles currently audible to me (talking glow, R7b)
  talking(){
    const set=new Set();if(!this.active())return set;const players=(C.L&&C.L.players)||[];
    if(this.micOn&&this.level(this.localAn)>0.02)set.add(this.role());
    if(!this.alarm&&this.listen)for(const id in this.inc){const r=this.inc[id];if(this.level(r.an)>0.02){const p=players.find(x=>x.id===id);if(p&&p.role)set.add(p.role);}}
    return set;
  },
  // for tests (J7)
  async debug(){
    const players=(C.L&&C.L.players)||[];const roleOf=id=>{const p=players.find(x=>x.id===id);return p?p.role:null;};
    let outBytes=0,inBytes=0;
    for(const id in this.out){const pc=this.out[id].peerConnection;if(!pc)continue;(await pc.getStats()).forEach(r=>{if(r.type==='outbound-rtp'&&r.kind==='audio')outBytes+=r.bytesSent||0;});}
    let inLive=0;
    for(const id in this.inc){const r=this.inc[id];const pc=r.call.peerConnection;if(r.stream&&r.stream.getAudioTracks().some(t=>t.readyState==='live'))inLive++;
      if(pc)(await pc.getStats()).forEach(s=>{if(s.type==='inbound-rtp'&&s.kind==='audio')inBytes+=s.bytesReceived||0;});}
    const els=[...document.querySelectorAll('audio.rvoice')];
    return {micOn:this.micOn,micLive:!!(this.mic&&this.micOn&&this.mic.getAudioTracks().some(t=>t.readyState==='live'&&t.enabled)),gum:this.gum,
      outCalls:Object.keys(this.out).length,outRoles:Object.keys(this.out).map(roleOf).sort(),outBytes,
      inLive,inRoles:Object.keys(this.inc).filter(id=>this.inc[id].stream).map(roleOf).sort(),inBytes,
      audioEls:els.length,playing:els.filter(a=>!a.paused).length,mutedEls:Object.values(this.inc).filter(r=>r.g&&r.g.gain.value===0).length,elsMuted:els.filter(a=>a.muted).length,
      viaBus:Object.keys(this.inc).filter(id=>this.inc[id].g).length,bus:window.ABus?ABus.debug():null};
  }
};
window.Voice=Voice;
