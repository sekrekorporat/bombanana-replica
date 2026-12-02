'use strict';
/* BOMBANANA fan replica - app: screens, host logic, client view, input, emotes, chat, hazards. */
const $=s=>document.querySelector(s);
const show=id=>{for(const s of document.querySelectorAll('.screen'))s.classList.toggle('hidden',s.id!==id);};

/* ===================== HOST ===================== */
const Host={players:{},L:null,S:null,loop:null,last:0,lastBeat:0,nextHaz:0,solo:false,waveTimer:null,
  init(code,solo){
    this.solo=solo;this.players={};
    let cleared=[];try{cleared=JSON.parse(localStorage.getItem('bnr_cleared')||'[]');}catch(e){}
    let times={};try{times=JSON.parse(localStorage.getItem('bnr_times')||'{}')||{};}catch(e){}
    let lvl=0;try{lvl=Math.max(0,Math.min(CAMPAIGN.length-1,+(localStorage.getItem('bnr_level')||0)||0));}catch(e){}   // SPEC SAVE1: campaign progress + best times stay on this device
    this.L={code,solo,mode:'campaign',level:lvl,cleared,times,custom:{time:420,count:4,types:ALL_TYPES.filter(t=>!isChaos(t)).concat(['pressure']),strikes:3,haz:{outage:1},speedup:false}};
    Net.onHost=(id,m)=>this.handle(id,m);
    clearInterval(this.loop);this.loop=setInterval(()=>this.tick(),100);
  },
  pub(){return Object.assign({},this.L,{players:Object.entries(this.players).map(([id,p])=>({id,name:p.name,role:p.role,ready:!!p.ready,gone:!!p.gone,host:id===Net.myId}))});},
  saveLevel(){try{localStorage.setItem('bnr_level',this.L.level);}catch(e){}},
  /* SPEC NET2: a player whose connection dropped mid-bomb keeps the seat for 45 s and gets it back on rejoin */
  purge(now){let ch=false;for(const k in this.players){const p=this.players[k];if(p.gone&&(!this.S||this.S.phase!=='play'||now-p.gone>45000)){delete this.players[k];ch=true;if(this.S)this.fx({k:'sys',text:p.name+' left the jungle'});}}if(ch){this.lobby();if(this.S)this.revoice();}},
  /* SPEC NET5: every 2 s the clients get a snapshot of the room (lobby, bomb, players, successor order) so one of them can take over */
  migBeat(now){if(this.solo||Net.mode!=='host'||now-(this._mig||0)<2000)return;this._mig=now;const ids=Object.keys(Net.conns);if(!ids.length)return;
    const order=Object.keys(this.players).filter(k=>k!==Net.myId&&!this.players[k].gone&&Net.conns[k]);
    const msg={t:'mig',snap:{L:this.L,S:this.S,players:this.players,hostId:Net.myId,order}};for(const k of ids)Net.sendTo(k,msg);},
  /* SPEC NET5: we were first in line and now own the room code: rebuild the host from the last snapshot */
  promote(snap){const code=Net.code;this.init(code,false);Object.assign(this.L,snap.L||{},{code,solo:false});this.players={};
    for(const [id,p] of Object.entries(snap.players||{})){if(id===snap.hostId){this.players[id]=Object.assign({},p,{gone:Date.now(),ready:false});continue;}
      this.players[id===Net.oldId?Net.myId:id]=Object.assign({},p);}
    this.S=snap.S||null;if(this.S&&this.S.phase==='play'){this.last=Date.now();this.lastBeat=0;this.nextHaz=Date.now()+20000;this.S.voice=this.voiceLinks();}
    this.lobby();if(this.S)this.state();
    setTimeout(()=>{let ch=false;for(const k in this.players){if(k!==Net.myId&&!Net.conns[k]&&!this.players[k].gone){this.players[k].gone=Date.now();ch=true;}}if(ch)this.lobby();},20000);},   /* who never came back counts as dropped (NET2) */
  /* SPEC MM1 the card a listed room shows in Public rooms */
  pubCard(){const ps=Object.values(this.players).filter(p=>!p.gone);const h=this.players[Net.myId];const n=ps.length;
    return {code:this.L&&this.L.code,host:h?h.name:'?',n,level:this.L?this.L.level:1,open:n<3&&!(this.S&&this.S.phase==='play')};},
  unready(){for(const k in this.players)this.players[k].ready=false;},
  lobby(){Net.broadcast({t:'lobby',L:this.pub()});},
  state(){Net.broadcast({t:'state',S:this.S,now:Date.now()});},
  fx(o){o.t='fx';o.now=Date.now();Net.broadcast(o);},
  roleOf(id){return this.players[id]&&this.players[id].role;},
  voiceLinks(){return this.solo?[]:voiceLinks(Object.entries(this.players).filter(([id,p])=>!p.gone).map(([id,p])=>({id,role:p.role})));},
  revoice(){if(this.S){this.S.voice=this.voiceLinks();this.state();}},
  handle(id,m){
    const isHost=id===Net.myId;let p=this.players[id];
    switch(m.t){
      case 'hello':{
        const rid=String(m.rid||'').slice(0,24);let back=false;
        if(!p&&rid){const old=Object.entries(this.players).find(([k,x])=>k!==id&&x.rid===rid);if(old){p=this.players[id]=old[1];delete this.players[old[0]];back=!!p.gone;}}   // same monkey, new connection
        if(!p&&Object.keys(this.players).length>=3){Net.sendTo(id,{t:'full'});return;}
        const taken=Object.values(this.players).map(x=>x.role);
        this.players[id]={name:String(m.name||'Monkey').slice(0,14),role:p?p.role:(ROLE_KEYS.find(r=>!taken.includes(r))||null),rid,ready:p?!!p.ready:false};
        if(back){Net.sendTo(id,{t:'welcome',id});this.lobby();this.revoice();this.fx({k:'sys',text:this.players[id].name+' is back'});return;}
        Net.sendTo(id,{t:'welcome',id});this.lobby();if(this.S)this.revoice();
        if(this.S)this.fx({k:'sys',text:this.players[id].name+' joined'});
        return;}
      case 'bye':{if(!p||p.gone)return;if(this.S&&this.S.phase==='play'&&!this.solo&&!m.left){p.gone=Date.now();this.lobby();this.revoice();this.fx({k:'sys',text:p.name+' lost connection – seat kept for 45 s'});return;}
        delete this.players[id];this.lobby();if(this.S){this.revoice();this.fx({k:'sys',text:p.name+' left the jungle'});}return;}
      case 'pickRole':{
        if(!p||!ROLE_KEYS.includes(m.role))return;
        if(!this.solo){const other=Object.entries(this.players).find(([k,x])=>k!==id&&x.role===m.role);
          if(other){if(this.S&&this.S.phase==='play')return;other[1].role=p.role;}}
        p.role=m.role;if(!this.S||this.S.phase!=='play')this.unready();this.lobby();if(this.S&&!this.solo)this.revoice();return;}
      case 'ready':{if(!p)return;p.ready=!!m.v;this.lobby();return;}   // SPEC L2
      case 'randomRoles':{if(!isHost)return;const ids=Object.keys(this.players);const rs=RNG(Date.now()).shuffle(ROLE_KEYS);ids.forEach((k,i)=>this.players[k].role=rs[i]);this.unready();this.lobby();if(this.S)this.revoice();return;}
      case 'setMode':{if(!isHost)return;['mode','level','custom'].forEach(k=>{if(m[k]!==undefined)this.L[k]=m[k];});if(m.level!==undefined)this.saveLevel();this.unready();this.lobby();return;}
      case 'start':{if(!isHost)return;if(!this.solo){const ps=Object.values(this.players);if(ps.length<3||new Set(ps.map(x=>x.role).filter(Boolean)).size<3||ps.some(x=>!x.ready))return;}this.start(m.wave||1);return;}   // SPEC L2: all ready
      case 'toLobby':{if(!isHost)return;clearTimeout(this.waveTimer);this.S=null;Net.broadcast({t:'state',S:null,now:Date.now()});this.lobby();return;}
      case 'next':{if(!isHost)return;if(this.L.mode==='campaign'&&this.L.level<CAMPAIGN.length-1){this.L.level++;this.saveLevel();}this.start(1);return;}
      case 'act':{
        const S=this.S;if(!S||S.phase!=='play'||this.roleOf(id)!=='blind')return;
        const md=S.mods[m.mod];if(!md||md.solved)return;
        const now=Date.now();
        if(S.hazards.some(h=>h.type==='smoke'&&h.mod===m.mod&&h.until>now))return;
        if(!ACT[md.type])return;const res=ACT[md.type](md,m.a,m.arg,S,now);
        if(res==='strike'){this.strike(m.mod);if(S.phase!=='play')return;}
        else if(res==='solve'){md.solved=true;this.fx({k:'solve',mod:m.mod});if(allSolved(S)){this.end('won');return;}}
        if(res)this.state();
        return;}
      case 'point':{const r=this.roleOf(id);if(r!=='blind'||!this.S||this.S.phase!=='play')return;this.fx({k:'point',from:r,mod:+m.mod,el:String(m.el).slice(0,12)});return;} // R5: Blind's hand
      case 'emote':{const r=this.roleOf(id);if(!r)return;const fx={t:'fx',k:'emote',from:r,e:String(m.e).slice(0,12),target:ROLE_KEYS.includes(m.target)?m.target:null,now:Date.now()};
        if(this.solo){Net.broadcast(fx);return;} // solo: one device plays all 3 views, the client filters per view
        for(const pid in this.players){const out=emoteFor(this.players[pid].role,fx);if(out)Net.sendTo(pid,out);}
        return;}
      case 'pose':{const r=this.roleOf(id);if(!r||!this.S||this.S.phase!=='play')return;const pk=posePacket(r,m); // SPEC P2: relay, never to Blind
        for(const pid in this.players){if(pid===id)continue;const o=poseFor(this.players[pid].role,pk);if(o)Net.sendTo(pid,o);}return;}
      case 'chat':{const r=this.roleOf(id);if(r!=='blind'&&r!=='deaf')return;const text=String(m.text||'').trim().slice(0,140);if(!text)return;this.fx({k:'chat',from:r,name:p.name,text});return;}
    }
  },
  cfgFor(wave){
    const L=this.L;
    if(L.mode==='campaign')return mkCfg(CAMPAIGN[L.level]);
    if(L.mode==='endless')return endlessCfg(wave);
    const c=L.custom;return mkCfg({count:Math.max(1,Math.min(8,+c.count||4)),types:c.types&&c.types.length?c.types:ALL_TYPES.filter(t=>!isChaos(t)),time:Math.max(30,Math.min(3600,+c.time||420)),strikes:Math.max(1,Math.min(9,+c.strikes||3)),haz:c.haz,speedup:!!c.speedup});
  },
  start(wave){
    clearTimeout(this.waveTimer);
    const cfg=this.cfgFor(wave);const seed=(Math.random()*2**31)>>>0;const b=newBomb(cfg,seed);
    const L=this.L;
    this.S={phase:'play',mode:L.mode,level:L.level,levelName:L.mode==='campaign'?CAMPAIGN[L.level].name:(L.mode==='endless'?'Wave '+wave:'Custom bomb'),
      wave,cfg,seed,rules:b.rules,mods:b.mods,timeLeft:cfg.time,rate:1,strikes:0,maxStrikes:cfg.strikes,hazards:[],end:null,voice:this.voiceLinks()};
    this.S.cfg.swap=L.mode==='custom'&&!!L.custom.swap;this.swapAt=this.S.cfg.swap?Date.now()+Math.max(15,Math.min(cfg.time-15,cfg.time*(0.2+0.45*Math.random())))*1000:0;
    startBomb(this.S,Date.now());this.last=Date.now();this.nextHaz=Date.now()+(20000+Math.random()*20000)/(cfg.hazFreq||1);
    this.state();this.fx({k:'start'});
  },
  /* SPEC G7 Role Swap (official modifier, Steam news 24 Nov 2026): at a random moment every player's role changes at once */
  swapRoles(){const S=this.S;if(!S||S.phase!=='play')return false;S.swapped=true;
    if(this.solo){this.state();this.fx({k:'swap'});return true;}
    const ids=Object.keys(this.players).filter(k=>!this.players[k].gone&&this.players[k].role);if(ids.length<2)return false;
    const roles=ids.map(k=>this.players[k].role);ids.forEach((k,i)=>{this.players[k].role=roles[(i+1)%ids.length];});
    this.lobby();this.revoice();this.fx({k:'swap'});return true;},
  strike(mod){
    const S=this.S;S.strikes++;if(S.cfg.speedup)S.rate=1+0.25*S.strikes;
    this.fx({k:'strike',mod});
    if(S.strikes>=S.maxStrikes)this.end('boom');
  },
  end(kind){
    const S=this.S;S.phase=kind==='won'?'won':'boom';S.end={kind,timeLeft:S.timeLeft,strikes:S.strikes};
    for(const m of S.mods)if(m.type==='button')m.held=false;
    if(kind==='won'&&S.mode==='campaign'&&!this.L.cleared.includes(S.level)){this.L.cleared.push(S.level);try{localStorage.setItem('bnr_cleared',JSON.stringify(this.L.cleared));}catch(e){}}
    if(kind==='won'&&S.mode==='campaign'){const used=Math.max(1,Math.round(S.cfg.time-S.timeLeft));const prev=this.L.times[S.level];S.end.used=used;S.end.record=prev==null||used<prev;S.end.bestTime=prev==null?used:Math.min(prev,used);
      if(S.end.record){this.L.times[S.level]=used;try{localStorage.setItem('bnr_times',JSON.stringify(this.L.times));}catch(e){}}}
    if(kind==='won'&&S.mode==='endless'){S.end.nextIn=5;this.waveTimer=setTimeout(()=>{if(this.S&&this.S.phase==='won')this.start(S.wave+1);},5000);}
    if(S.mode==='endless'&&kind==='boom'){const best=+(localStorage.getItem('bnr_best')||0);if(S.wave-1>best)try{localStorage.setItem('bnr_best',S.wave-1);}catch(e){}S.end.best=Math.max(best,S.wave-1);}
    this.state();this.fx({k:kind});this.lobby();
  },
  tick(){
    const now=Date.now();const dt=(now-this.last)/1000;this.last=now;this.purge(now);this.migBeat(now);const S=this.S;if(!S||S.phase!=='play')return;
    S.timeLeft-=dt*S.rate;
    if(S.timeLeft<=0){S.timeLeft=0;this.end('boom');return;}
    const before=S.hazards.length;S.hazards=S.hazards.filter(h=>h.until>now);let changed=before!==S.hazards.length;
    const hz=Object.keys(S.cfg.haz||{}).filter(k=>S.cfg.haz[k]);
    if(hz.length&&now>=this.nextHaz){
      const type=hz[Math.floor(Math.random()*hz.length)];const unsolved=S.mods.map((m,i)=>i).filter(i=>!S.mods[i].solved);
      const h={type,until:now+(type==='outage'?9000:type==='alarm'?7000:11000)};
      if(type==='smoke')h.mod=unsolved.length?unsolved[Math.floor(Math.random()*unsolved.length)]:0;
      S.hazards.push(h);changed=true;this.fx({k:'hazard',h});
      this.nextHaz=now+(22000+Math.random()*26000)/(S.cfg.hazFreq||1);
    }
    if(S.cfg.swap&&!S.swapped&&this.swapAt&&now>=this.swapAt)this.swapRoles();   // SPEC G7 Role Swap
    for(const [mid,r] of tickBomb(S,now)){if(r==='strike'){this.strike(mid);if(S.phase!=='play')return;}changed=true;} // chaos modules
    if(changed)this.state();
    else if(now-this.lastBeat>1000){this.lastBeat=now;Net.broadcast({t:'time',tl:S.timeLeft,rate:S.rate,now});}
  }
};

/* ===================== CLIENT ===================== */
const C={fxLog:[],id:null,L:null,S:null,base:null,offset:0,role:null,page:'intro',pointMode:false,chat:[],gest:[],points:[],holding:null,
  lastSec:null,haz:new Set(),bombKey:null};
window.BN={C,Host,get Board(){return Board;},chatOpen:v=>chatOpen(v),hudDg:()=>hudDg()};

function myRole(){if(C.L&&C.L.solo)return C.role||'blind';const me=C.L&&C.L.players.find(p=>p.id===C.id);return me?me.role:null;}

Net.onMsg=m=>{
  switch(m.t){
    case 'welcome':C.id=m.id;break;
    case 'full':alert('Room is full (3 monkeys max).');location.href=location.pathname;break;
    case 'lobby':C.L=m.L;if(!C.S||C.S.phase!=='play')renderLobby();if(C.S)renderTop();Voice.sync();break;
    case 'state':
      C.offset=m.now-Date.now();C.S=m.S;
      if(!m.S){C.chat=[];C.gest=[];SFX.music.stop();SFX.amb(false);renderLobby();show('lobby');closeOverlay();Voice.sync();break;}
      C.base={tl:m.S.timeLeft,rate:m.S.rate,now:m.now};renderGame();Voice.sync();break;
    case 'time':C.offset=m.now-Date.now();if(C.S){C.S.timeLeft=m.tl;C.S.rate=m.rate;C.base={tl:m.tl,rate:m.rate,now:m.now};}break;
    case 'fx':onFx(m);break;
    case 'pose':if(window.Avatars3D&&myRole()!=='blind')Avatars3D.remotePose(m);break;
    case 'mig':C.mig=m.snap;break;   /* SPEC NET5 */
  }
};
/* SPEC NET1: lost link -> keep retrying; the host kept our seat (NET2) */
function myRid(){let r='';try{r=sessionStorage.getItem('bnr_rid')||'';if(!r){r=Math.random().toString(36).slice(2,12)+Date.now().toString(36);sessionStorage.setItem('bnr_rid',r);}}catch(e){r=window._rid=window._rid||Math.random().toString(36).slice(2,12);}return r;}
function helloMsg(name){return {t:'hello',name:name||localStorage.getItem('bnr_name')||'Monkey',rid:myRid()};}
function reconBanner(t){let b=$('#recon');if(!t){if(b)b.remove();return;}if(!b){b=document.createElement('div');b.id='recon';b.className='recon';document.body.appendChild(b);}b.textContent=t;}
Net.onDrop=(why,n)=>{C.net=why;if(why==='dead'){reconBanner(null);toast('📡 Lost connection to the host. The room is gone.',8000);}else reconBanner(C.mig&&!C.mig.solo?'👑 Host moved, reconnecting…'+(n?' ('+n+'/8)':''):'📡 Connection lost – reconnecting…'+(n?' (try '+n+'/8)':''));};
/* SPEC NET5 host migration: first in the successor order takes over the room code */
Net.onSucceed=()=>!!(C.mig&&C.mig.order&&C.mig.order[0]===Net.myId);
Net.onPromoted=()=>{const snap=C.mig;C.mig=null;Host.promote(snap);C.id=Net.myId;C.net='ok';reconBanner(null);toast('👑 The host left – you are the new host.',6000);if(window.Voice&&Voice.sync)Voice.sync();};
Net.onRejoin=()=>{C.net='ok';reconBanner(null);Net.send(helloMsg(C.name));toast('📡 Reconnected!');};

function hostNow(){return Date.now()+C.offset;}
function timeLeft(){const S=C.S;if(!S||!C.base)return 0;if(S.phase!=='play')return S.timeLeft;return Math.max(0,C.base.tl-(hostNow()-C.base.now)/1000*C.base.rate);}

/* ---------- menu ---------- */
function initMenu(){
  $('#menuMonkeys').innerHTML=ROLE_KEYS.map(r=>`<div class="mm">${monkeySVG(r,70)}<span>${ROLES[r].emo} ${ROLES[r].short}</span></div>`).join('');
  $('#name').value=localStorage.getItem('bnr_name')||'';
  const q=new URLSearchParams(location.search).get('room');if(q)$('#joinCode').value=q.toUpperCase();
  const nm=()=>{const n=($('#name').value.trim()||'Monkey'+Math.floor(Math.random()*90+10));localStorage.setItem('bnr_name',$('#name').value.trim());return n;};
  const busy=t=>{$('#menuMsg').textContent=t;};
  $('#btnCreate').onclick=async()=>{SFX.init();busy('Opening a room…');
    try{const code=await Net.host();Host.init(code,false);C.id=Net.myId;Net.send(helloMsg(C.name=nm()));show('lobby');busy('');if($('#pubList').checked)Net.list(()=>Host.pubCard());}
    catch(e){busy('Could not reach the PeerJS server ('+(e.type||e.message)+'). Try again or use Solo test.');}};
  $('#btnJoin').onclick=async()=>{SFX.init();const code=$('#joinCode').value.trim().toUpperCase();if(code.length<4){busy('Type the 4-letter room code.');return;}
    busy('Joining '+code+'…');
    try{await Net.join(code);C.id=Net.myId;Net.send(helloMsg(C.name=nm()));show('lobby');busy('');}
    catch(e){busy(e.type==='peer-unavailable'?'No room with code '+code+'.':'Could not connect ('+(e.type||e.message)+'). Different network/NAT? Try Wi-Fi.');}};
  /* SPEC MM1 matchmaking: optional public listing + browse + quick join (no server of our own, PeerJS slots) */
  try{$('#pubList').checked=localStorage.getItem('bnr_publist')==='1';$('#pubList').onchange=()=>localStorage.setItem('bnr_publist',$('#pubList').checked?'1':'0');}catch(e){}
  const joinCode=code=>{$('#joinCode').value=code;$('#btnJoin').click();};
  const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  const browse=async quick=>{SFX.init();const box=$('#pubRooms');box.classList.remove('hidden');box.innerHTML='<div class="pm">🔎 Looking for public rooms…</div>';
    await Net.loadRelay();const rooms=(await Net.browse(4500)).sort((x,y)=>(y.open-x.open)||(y.n-x.n));C.pub=rooms;
    if(quick){const r=rooms.find(x=>x.open);if(r){box.innerHTML='<div class="pm">⚡ Joining '+esc(r.code)+'…</div>';joinCode(r.code);return;}}
    box.innerHTML=rooms.length?rooms.map(r=>'<div class="pr'+(r.open?'':' full')+'"><span><b>'+esc(r.code)+'</b> · '+esc(r.host)+' · '+(r.n|0)+'/3 · Lv '+(r.level|0)+'</span>'+(r.open?'<button data-code="'+esc(r.code)+'">🚪 Join</button>':'<span>'+(r.n>=3?'full':'playing')+'</span>')+'</div>').join('')
      :'<div class="pm">'+(quick?'No open public room right now. Create one and tick "List my room"!':'No public rooms right now.')+'</div>';
    for(const b of box.querySelectorAll('button[data-code]'))b.onclick=()=>joinCode(b.dataset.code);};
  $('#btnBrowse').onclick=()=>browse(false);$('#btnQuick').onclick=()=>browse(true);
  $('#btnSolo').onclick=async()=>{SFX.init();const code=await Net.solo();Host.init(code,true);C.id='me';C.role='blind';Net.send(helloMsg(C.name=nm()));show('lobby');};
  $('#btnHelp').onclick=()=>openOverlay(helpHTML()+'<button class="big" onclick="closeOverlay()">Got it 🍌</button>');
}
function helpHTML(){
  return `<div class="help"><h2>How to play</h2>
  <p>3 monkeys, 1 bomb, like the real BOMBANANA! Each monkey is missing a sense:</p>
  ${ROLE_KEYS.map(r=>`<div class="hrole">${monkeySVG(r,48)}<div><b>${ROLES[r].emo} ${ROLES[r].name}</b><br>${ROLES[r].desc}</div></div>`).join('')}
  <p><b>Talking:</b> 🙈 and 🙉 can type and use 🎙️ voice. 🙈 and 🙊 hear it clearly. 🙉 hears everything (voice, ticking, alarms) only muffled – no words. 🙊 only has the gesture wheel (👍 👎 🫵 🤫 🔄 🤔, arrows, numbers 1–10, 10 = 0). 🙈 is blind: no gestures. Your monkey acts out every gesture in 3D; 👀 pad = look around, 🎥 = seat/orbit view.</p>
  <p><b>Braille & sounds:</b> only 🙈 can read the Braille numbers and hear the modules (Soundboard, Symbol, Morse). On a computer just hover; on a phone switch on <b>✋ Feel</b> to touch without pressing. 🙉 sees where 🙈's hand is (🖐).</p>
  <p><b>3D:</b> you sit on your stool in the van. Drag the van to look around (double-tap = look back at the bomb), drag the case to turn it, ⟲ flips it, tap a module to lean in, tap again to press. 🎮 Controller: right stick looks, left stick moves the cursor, A = press, B = back, X = flip, Y = gestures. 🟦 2D switches to a light flat view.</p>
  <p><b>Modules:</b> Cable, Calculator, Direction, Color Slider, Soundboard, Symbol, Piano, Monkey-Says, Morse, Maze, Switch, plus chaos modules (Pressure, Slider, Alarm, Balance) that never finish: keep them under control. 🌑 Power outages turn the lights off for a few seconds.</p>
  <p>Room host keeps the game going; don't close the host tab.</p>
  <p class="muted">Unofficial fan replica inspired by BOMBANANA! by Lefto Studio. Original code and art, no assets from the real game.</p></div>`;
}

/* ---------- lobby ---------- */
function renderLobby(){
  const L=C.L;if(!L)return;const isHost=Net.mode!=='client';const role=myRole();
  const link=location.origin+location.pathname+'?room='+L.code;
  let h=L.solo?`<h2>🧪 Solo test</h2><p class="muted">You play all three monkeys and can switch view any time during the game.</p>`
    :`<h2>Room <span class="code">${L.code}</span></h2><div class="row"><button id="btnShare">📤 Share link</button><span class="muted small">${esc(link)}</span></div>`;
  if(!L.solo){
    h+='<div class="roles">'+ROLE_KEYS.map(r=>{const p=L.players.find(x=>x.role===r);
      return `<div class="rolecard ${p&&p.id===C.id?'mine':''}" data-role="${r}">${monkeySVG(r,64)}<div><b>${ROLES[r].emo} ${ROLES[r].name}</b><div class="small">${ROLES[r].desc}</div>
      <div class="who">${p?'🐵 '+esc(p.name)+(p.host?' (host)':''):'<i>free – tap to pick</i>'}</div></div></div>`;}).join('')+'</div>';
    const unassigned=L.players.filter(p=>!p.role);
    if(unassigned.length)h+=`<p class="small">No role yet: ${unassigned.map(p=>esc(p.name)).join(', ')}</p>`;
    h+=`<p class="small">${L.players.length}/3 monkeys in the room.</p>`;
  }
  h+='<div class="modebox">';
  if(isHost){
    h+=`<div class="tabs">${['campaign','endless','custom'].map(m=>`<button class="mode ${L.mode===m?'on':''}" data-mode="${m}">${m==='campaign'?'🗺️ Campaign':m==='endless'?'♾️ Endless':'🛠️ Custom'}</button>`).join('')}</div>`;
    if(L.mode==='campaign')h+='<div class="levels">'+CAMPAIGN.map((c,i)=>`<button class="lvl ${L.level===i?'on':''}" data-lvl="${i}">${L.cleared.includes(i)?'⭐':''}${i+1}. ${c.name}<span class="small">${c.mods.map(t=>TYPE_NAMES[t].replace(' (chaos)','⚡')).join(', ')} · ${fmtTime(c.time)} · ${c.strikes}✖${Object.keys(c.haz||{}).length?' · 🌑':''}</span></button>`).join('')+'</div>';
    else if(L.mode==='endless')h+=`<p>Waves of random bombs, each one bigger. Chaos modules from wave 3, power outages from wave 4. Best: <b>${localStorage.getItem('bnr_best')||0}</b> waves.</p>`;
    else{const c=L.custom;
      h+=`<div class="custom">
        <label>Timer (sec) <input type="number" id="cTime" min="30" max="3600" value="${c.time}"></label>
        <label>Modules <input type="number" id="cCount" min="1" max="8" value="${c.count}"></label>
        <label>Strikes until 💥 <input type="number" id="cStrikes" min="1" max="9" value="${c.strikes}"></label>
        <div class="checks">${ALL_TYPES.map(t=>`<label><input type="checkbox" class="cType" value="${t}" ${c.types.includes(t)?'checked':''}> ${TYPE_NAMES[t]}</label>`).join('')}</div>
        <div class="checks"><label><input type="checkbox" id="hOut" ${c.haz.outage?'checked':''}> 🌑 Power outage</label><label><input type="checkbox" id="hAl" ${c.haz.alarm?'checked':''}> 🚨 Siren (fan extra)</label><label><input type="checkbox" id="hSm" ${c.haz.smoke?'checked':''}> 💨 Smoke (fan extra)</label><label><input type="checkbox" id="cSpeed" ${c.speedup?'checked':''}> ⏩ Strikes speed up timer</label><label><input type="checkbox" id="cSwap" ${c.swap?'checked':''}> 🔀 Role Swap (everyone's role changes once, mid-bomb)</label></div></div>`;}
    const ready=L.solo||(L.players.length===3&&ROLE_KEYS.every(r=>L.players.some(p=>p.role===r)));
    h+=`<div class="row">${L.solo?'':'<button id="btnRand">🎲 Random roles</button>'}<button id="btnStart" class="big go" ${ready?'':'disabled'}>💣 START</button></div>`;
    if(!ready)h+='<p class="small muted">Need 3 monkeys with 3 different roles to start.</p>';
  }else{
    h+=`<p>Mode: <b>${L.mode==='campaign'?'Campaign – level '+(L.level+1)+' '+CAMPAIGN[L.level].name:L.mode==='endless'?'Endless':'Custom'}</b></p><p class="muted">Waiting for the host to start…</p>`;
  }
  h+='</div><button id="btnLeave" class="small">⬅️ Leave</button>';
  $('#lobby').innerHTML=h;
  if(!$('#lobby').classList.contains('hidden')||!C.S)show('lobby');
  // events
  const b=$('#btnShare');if(b)b.onclick=()=>{if(navigator.share)navigator.share({title:'BOMBANANA fan replica',text:'Join my bomb room '+L.code,url:link}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(link);toast('Link copied');}};
  for(const el of document.querySelectorAll('.rolecard'))el.onclick=()=>Net.send({t:'pickRole',role:el.dataset.role});
  for(const el of document.querySelectorAll('.mode'))el.onclick=()=>Net.send({t:'setMode',mode:el.dataset.mode});
  for(const el of document.querySelectorAll('.lvl'))el.onclick=()=>Net.send({t:'setMode',level:+el.dataset.lvl});
  const cust=$('.custom');if(cust)cust.onchange=()=>{const c={time:+$('#cTime').value,count:+$('#cCount').value,strikes:+$('#cStrikes').value,
    types:[...document.querySelectorAll('.cType:checked')].map(x=>x.value),haz:{outage:$('#hOut').checked?1:0,alarm:$('#hAl').checked?1:0,smoke:$('#hSm').checked?1:0},speedup:$('#cSpeed').checked,swap:$('#cSwap').checked};Net.send({t:'setMode',custom:c});};
  const r=$('#btnRand');if(r)r.onclick=()=>Net.send({t:'randomRoles'});
  const s=$('#btnStart');if(s)s.onclick=()=>{SFX.init();Net.send({t:'start'});};
  $('#btnLeave').onclick=()=>{Net.leave();location.href=location.pathname;};
  if(window.Parts&&!L.solo)comicLobby(L,isHost,link);
}
/* SPEC L1: comic lobby on top; the old mode/custom panel lives behind MODS */
function comicLobby(L,isHost,link){
  const lb=$('#lobby');const old=[...lb.children];const mods=document.createElement('div');mods.id='modsbox';mods.className='hidden';
  for(const el of old){if(el.classList&&el.classList.contains('modebox')){for(const x of el.querySelectorAll('.row'))if(x.querySelector('#btnStart,#btnRand'))x.remove();for(const x of el.querySelectorAll('p.small'))x.remove();mods.appendChild(el);}else el.remove();}
  const close=document.createElement('button');close.className='small';close.textContent='close';close.onclick=()=>mods.classList.add('hidden');mods.appendChild(close);
  const box=document.createElement('div');box.id='comic';lb.prepend(box);lb.appendChild(mods);lb.classList.add('comic');
  const camp=L.mode==='campaign';
  const levels=camp?CAMPAIGN.map(c=>({name:c.name,time:c.time,strikes:c.strikes})):[{name:L.mode==='endless'?'Endless waves':'Custom bomb',time:L.mode==='custom'?L.custom.time:300,strikes:L.mode==='custom'?L.custom.strikes:3}];
  const model={code:L.code,me:C.id,isHost,players:L.players.map(p=>({id:p.id,name:p.name,role:p.role,ready:p.ready,vol:Math.round(((window.Voice&&Voice.pvol&&Voice.pvol[p.id])==null?1:Voice.pvol[p.id])*100)})),level:camp?L.level:0,levels,cleared:camp?L.cleared:[]};
  Parts.renderComicLobby(box,model,{role:r=>Net.send({t:'pickRole',role:r}),ready:v=>{SFX.init();Net.send({t:'ready',v});},random:()=>Net.send({t:'randomRoles'}),
    level:i=>Net.send({t:'setMode',mode:'campaign',level:i}),start:()=>{SFX.init();Net.send({t:'start'});},
    invite:()=>{if(navigator.share)navigator.share({title:'BOMBANANA fan replica',text:'Join my bomb room '+L.code,url:link}).catch(()=>{});else{navigator.clipboard&&navigator.clipboard.writeText(link);toast('Invite link copied');}},
    back:()=>{Net.leave();location.href=location.pathname;},manual:()=>{const b=$('#btnHelp');if(b)b.click();},settings:()=>openSettings(),volume:(id,v)=>{Voice.pvol=Voice.pvol||{};Voice.pvol[id]=Math.max(0,Math.min(1,+v||0));if(Voice.applyMute)Voice.applyMute();},   // SPEC A9 per-player voice volume
    mods:()=>{if(isHost)mods.classList.toggle('hidden');else toast('Only the host changes the mode');}});
}
window.addEventListener('parts-ready',()=>{if(C.L&&(!C.S||C.S.phase!=='play'))renderLobby();});

/* ---------- game view ---------- */
function renderTop(){
  const S=C.S;if(!S)return;const L=C.L;const me=myRole();
  const av=ROLE_KEYS.map(r=>{const p=L&&L.players.find(x=>x.role===r);const name=L&&L.solo?(r===me?ROLES[r].short+' · you':ROLES[r].short):(p?p.name:'empty');
    return `<div class="av ${r===me?'me':''}" data-role="${r}">${monkeySVG(r,42)}<span class="avn">${ROLES[r].emo} ${esc(name)}</span><div class="bubble"></div></div>`;}).join('');
  $('#avatars').innerHTML=av;
}
function strikesHTML(S){if(S.maxStrikes>4)return `<i class="x ${S.strikes?'on':''}">✖</i><b class="sn">${S.strikes}/${S.maxStrikes}</b>`;let h='';for(let i=0;i<S.maxStrikes;i++)h+=`<i class="x ${i<S.strikes?'on':''}">✖</i>`;return h;}
function renderGame(){
  const S=C.S;if(!S)return;show('game');const role=myRole();
  const g=$('#game');g.className='screen role-'+role+(C.L&&C.L.solo?' solo':'');
  if(window.Bomb3D&&!Bomb3D.onProp)Bomb3D.onProp=w=>{if(w==='radio'){$('#btnSound').click();toast('📻 '+(SFX.on?'🔊':'🔇'));}else if(w==='exit')$('#btnMenu').click();else if(w==='walkie'){const b=$('#btnMic');if(b&&!b.classList.contains('hidden'))b.click();else toast('📻 voice chat is off here');}else if(w==='tv'){const b=$('#btnView');if(b&&!b.classList.contains('hidden'))b.click();}};   /* v14 PR1: walkie-talkie = mic, TV = 2D view */   /* v12 BK5: radio = sound, EXIT sign = leave */
  renderTop();if(window.ABus)ABus.setRole(role);SFX.duck=role==='blind'?0.45:1;   // Blind needs to hear the module sounds over the music // A2: Deaf hears everything through the muffle filter
  $('#strikes').innerHTML=strikesHTML(S);
  $('#lvlname').innerHTML=role==='blind'?'<span class="scribble">▒▒▒▒▒</span>':esc(S.levelName);
  if(role==='mute'){
    Board.unmount();const key=S.seed+':manual';
    if(muteBook()){   /* SPEC v12 BK1: Mute sits in the van full screen; the manual is the right page of the 3D binder (CSS3D) */
      const old=$('#main > .manual');if(old)old.remove();$('#main').classList.remove('m3d');
      if(!document.getElementById('mute3d'))Avatars3D.mountMute($('#main'));g.classList.add('mbook','dg');if(Book3D.lean)g.classList.add('lean');Book3D.show(true);   /* dg/lean before show(): show() measures the box, and className was just reset */
      const body=Book3D.body;if(C.bombKey!==key||!body.querySelector('.manual')){body.innerHTML=manualHTML(S,C.page);C.bombKey=key;}
      {const b=$('#btnView');if(b){b.textContent='🟦 2D';b.classList.remove('hidden');}}
    }else{
      if(window.Book3D)Book3D.show(false);if(!$('#main > .manual'))C.bombKey=null;
      if(C.bombKey!==key||!$('#main > .manual')){$('#main').classList.remove('m3d');$('#main').innerHTML=manualHTML(S,C.page);C.bombKey=key;}
      if(window.Avatars3D&&Board.pref()!=='2d')Avatars3D.mountMute($('#main')); // van cam: Mute sees the monkeys' gestures, not the bomb
    }
  }else{C.bombKey=null;if(window.Book3D)Book3D.show(false);Board.show(S,role);}
  applyPoints();applyHazards(true);
  // chat input rights
  const canType=role==='blind'||role==='deaf';
  $('#chatform').classList.toggle('hidden',!canType);$('#mutenote').classList.toggle('hidden',canType);
  $('#btnPoint').classList.toggle('hidden',role!=='blind');$('#btnPoint').classList.toggle('on',C.pointMode);$('#btnPoint').textContent=C.pointMode?'✋ Feel: ON':'✋ Feel';
  $('#solobar').classList.toggle('hidden',!(C.L&&C.L.solo));
  for(const b of document.querySelectorAll('#solobar button'))b.classList.toggle('on',b.dataset.role===role);
  renderChat();renderGest();Voice.ui();hudSync();
  if(S.phase==='won'||S.phase==='boom')showResult();else closeOverlay(true);
}
/* SPEC v11 DG1/DG5: the in-world HUD. `dg` = bare scene for Blind and Deaf in 3D on every screen size (Mute keeps the v10 page until the
   3D book, but gets plates + bubbles in its van cam). Settings -> Classic HUD or ?hud=classic brings the v10 layout back. */
function hudWorld(){let q='';try{q=new URLSearchParams(location.search).get('hud')||'';}catch(e){}if(q==='classic')return false;if(q==='world')return true;let st={};try{st=JSON.parse(localStorage.getItem('bnr_settings')||'{}');}catch(e){}return st.hud!=='classic';}
function hudDg(){return hudWorld()&&(myRole()==='mute'?muteBook():Board.is3d());}
/* SPEC v12 BK1: Mute gets the 3D book (full-screen van) when the world HUD is on and 3D works; Classic HUD / 2D keep the v10 page */
function muteBook(){return hudWorld()&&!!window.Book3D&&!!window.Avatars3D&&Board.pref()!=='2d'&&Board.can3d();}
function manualBox(){const b=window.Book3D&&Book3D.body;return b&&b.isConnected&&$('#game').classList.contains('mbook')?b:$('#main');}
function chatOpen(v){const g=$('#game');C.chatOpen=!!v&&hudDg()&&!$('#chatform').classList.contains('hidden');g.classList.toggle('chatopen',C.chatOpen);const b=$('#btnChat');if(b)b.classList.toggle('on',C.chatOpen);const i=$('#chatin');if(C.chatOpen){try{i.focus({preventScroll:true});}catch(e){i.focus();}}else if(document.activeElement===i)i.blur();return C.chatOpen;}
function dockIcons(){for(const b of document.querySelectorAll('#controls button')){const t=(b.textContent||'').trim();const ico=t.split(/\s+/)[0]||'';if(b.dataset.ico!==ico)b.dataset.ico=ico;const two=/\s/.test(t);if(b.classList.contains('ico')!==two)b.classList.toggle('ico',two);}}
function hudSync(){
  const g=$('#game'),S=C.S,L=C.L,role=myRole();if(!S)return;if(role==='mute'&&muteBook()!==g.classList.contains('mbook')&&!C._hs){C._hs=1;try{renderGame();}finally{C._hs=0;}return;}   /* v12: Classic HUD / 2D switch while viewing Mute */const dg=hudDg();const T=s=>{try{return window.I18N&&I18N.t?I18N.t(s):s;}catch(e){return s;}};
  g.classList.toggle('dg',dg);g.classList.toggle('lean',(Board.is3d()&&!!window.Bomb3D&&Bomb3D.focus>=0)||(role==='mute'&&!!window.Book3D&&Book3D.on&&Book3D.lean));if(!dg)C.chatOpen=false;g.classList.toggle('chatopen',!!C.chatOpen);
  const canType=role==='blind'||role==='deaf';const bc=$('#btnChat');if(bc){bc.classList.toggle('hidden',!(dg&&canType));bc.classList.toggle('on',!!C.chatOpen);}
  dockIcons();
  if(window.Bomb3D&&Bomb3D.hud&&Bomb3D.ok){const names={};for(const r of ROLE_KEYS){const p=L&&L.players.find(x=>x.role===r);names[r]=L&&L.solo?T(ROLES[r].short):(p?p.name:'');}
    Bomb3D.hud.setInfo({on:hudWorld()&&(Board.is3d()||role==='mute'),names,level:role==='blind'?'':T(String(S.levelName||''))});}
}
function hudChat(m){const role=myRole();const hud=window.Bomb3D&&Bomb3D.hud;if(!hud||!hud.on||!hudDg())return;   /* v12: Mute gets bubbles too once its view is the full-screen book scene (classic Mute keeps the chat log) */
  const own=m.from===role,canRead=role!=='deaf'||m.from==='deaf',alarm=C.haz.has('alarm');
  hud.say(m.from,m.text,{kind:own?'own':(alarm||!canRead?'muffled':'text'),name:m.name,blind:role==='blind'});}
function renderChat(){
  const role=myRole();const alarm=C.haz.has('alarm');
  let h='';
  if(alarm)h='<div class="alarmtxt">🚨 WEE-OOO-WEE-OOO! Nobody can hear anything!</div>';
  else for(const c of C.chat.slice(-30)){
    if(c.sys){h+=`<div class="cl sys">${esc(c.text)}</div>`;continue;}
    const canRead=role!=='deaf'||c.from==='deaf';
    h+=`<div class="cl">${ROLES[c.from].emo} <b>${esc(c.name)}</b>: ${canRead?esc(c.text):'<span class="mumble">🗯️ *mouth moving* (muffled, no words)</span>'}</div>`;
  }
  const log=$('#chatlog');log.innerHTML=h||'<div class="cl sys">'+(role==='deaf'?'You can type. The others only sound muffled to you – no words.':'Chat is empty.')+'</div>';log.scrollTop=log.scrollHeight;
  log.classList.toggle('empty',!h);if(h!==C._chatH){C._chatH=h;C._chatT=Date.now();}ovIdle();
  const ci=$('#chatin');if(ci){const ph=role==='deaf'&&matchMedia('(min-width:900px)').matches?'Say something… (the others sound muffled to you)':'Say something…';if(ci.dataset.ph!==ph){ci.dataset.ph=ph;ci.placeholder=ph;}}
}
function renderGest(){
  const role=myRole();
  const blind=!SENSES.canSeeGesture(role);$('#gest').classList.toggle('hidden',blind);
  if(blind){$('#gest').innerHTML='';for(const b of document.querySelectorAll('.bubble.gb')){b.innerHTML='';b.classList.remove('pop','gb');}return;} // R4a
  $('#gest').innerHTML=C.gest.slice(-10).map(g=>`<span class="gi">${ROLES[g.from].emo}${g.target?'→'+ROLES[g.target].emo:''} ${emoteFace(g.e,role)}</span>`).join('')||'<span class="muted small">Gestures show up here</span>';
  $('#gest').scrollLeft=1e6;
  const gh=C.gest.length?C.gest[C.gest.length-1]:null;$('#gest').classList.toggle('empty',!gh);if(gh!==C._gestL){C._gestL=gh;C._gestT=Date.now();}ovIdle();
}
/* v10 UI1: the floating chat log / gesture strip of the desktop 3D HUD fade out 15 s after their last new line (they come back on the next one) */
function ovIdle(){const n=Date.now(),lg=$('#chatlog'),gs=$('#gest');if(lg)lg.classList.toggle('idle',n-(C._chatT||0)>15000);if(gs)gs.classList.toggle('idle',n-(C._gestT||0)>15000);}
setInterval(ovIdle,1000);

/* ---------- fx from host ---------- */
function onFx(m){
  const role=myRole();C.fxLog.push(m.k);if(C.fxLog.length>200)C.fxLog.shift();
  switch(m.k){
    case 'start':C.chat=[];C.gest=[];C.points=[];C.page='intro';C.bombKey=null;Board.feel=null;if(window.Bomb3D&&Bomb3D.ok)Bomb3D.pose(null);SFX.caseOpen();SFX.music.start();SFX.amb(true);closeOverlay(true);toast('💣 '+(C.S?C.S.levelName:'')+' – go go go!');renderChat();renderGest();break;
    case 'strike':SFX.strike();flash('strike');vibrate([200,80,200]);Board.strikeFx(m.mod);break;
    case 'solve':SFX.solve();Board.solveFx(m.mod);break;
    case 'won':SFX.music.stop();SFX.win();if(Board.is3d())Bomb3D.pose('won');break;
    case 'boom':SFX.music.stop();SFX.boom();flash('boom');vibrate([500]);if(window.Parts)Parts.boom(document.body);if(Board.is3d())Bomb3D.pose('boom');break;
    case 'hazard':break;
    case 'swap':{C.pointMode=false;C.bombKey=null;Board.feel=null;
      if(C.L&&C.L.solo){C.role=ROLE_KEYS[(ROLE_KEYS.indexOf(C.role||'blind')+1)%3];Net.send({t:'pickRole',role:C.role});}
      const r=myRole();SFX.tone(392,0.12,'square',0.07);SFX.tone(587,0.12,'square',0.07,0,0.12);SFX.tone(880,0.2,'square',0.07,0,0.24);flash('strike');
      toast('🔀 ROLE SWAP! You are now '+(r?ROLES[r].emo+' '+ROLES[r].name:'?'),5000);renderGame();break;}
    case 'sys':C.chat.push({sys:1,text:m.text});renderChat();if(hudDg())toast(m.text,3500);break;
    case 'chat':C.chat.push({from:m.from,name:m.name,text:m.text});if(!C.haz.has('alarm'))SFX.pop();renderChat();hudChat(m);
      bubble(m.from,role==='deaf'&&m.from!=='deaf'?'🗯️':'💬');break;
    case 'emote':{
      const solo=C.L&&C.L.solo;
      if(!SENSES.canSeeGesture(role)){ // R4a: Blind never sees gestures (online the host doesn't even send them)
        if(solo)C.gest.push(m);
        if(m.target===role&&(m.e==='banana'||m.e==='slap'))onFx({k:'felt',e:m.e});
        break;}
      C.gest.push(m);renderGest();bubble(m.from,emoteFace(m.e,role)+(m.target?' → '+ROLES[m.target].emo:''),true);SFX.pop();
      if(window.Avatars3D&&Avatars3D.installed&&(Board.is3d()||role==='mute'))Avatars3D.gesture(m.from,m.e,m.target,role); // G3D: the sender's monkey acts it out
      else if(Board.is3d()){if(m.e==='banana')Bomb3D.throwBanana(m.from===role?'me':m.from,m.target===role?'me':m.target);else if(m.from!==role)Bomb3D.bubble(m.from,emoteText(m.e));}
      if(m.e==='banana'&&m.target===role){SFX.banana();bananaHit(m.from);}
      if(m.e==='slap'&&m.target===role){SFX.slap();slapped(m.from);}
      break;}
    case 'felt': // R4b: Blind feels the hit, nothing else
      if(m.e==='banana'){SFX.banana();bananaHit(null);}else{SFX.slap();slapped(null);}
      break;
    case 'point': // R5: Blind's hand on a module part; Deaf sees it (drawn by Board)
      C.points=C.points.filter(p=>p.until>Date.now()&&p.mod!==m.mod);C.points.push({mod:m.mod,el:m.el,from:m.from,until:Date.now()+1600});break;
  }
}
function bubble(role,html,gesture){
  const b=document.querySelector(`.av[data-role="${role}"] .bubble`);if(!b)return;
  b.classList.toggle('gb',!!gesture);b.innerHTML=html;b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');
}
function applyPoints(){const now=Date.now();C.points=C.points.filter(p=>p.until>now);}
function flash(kind){const f=$('#flash');f.className='flash '+kind;void f.offsetWidth;f.classList.add('go');}
function vibrate(p){try{navigator.vibrate&&navigator.vibrate(p);}catch(e){}}
function bananaHit(from){
  if(!from){const g=$('#game');g.classList.add('slapped');setTimeout(()=>g.classList.remove('slapped'),600);vibrate([60]);toast('🍌 Something squishy hit you!');return;}
  const b=document.createElement('div');b.className='banana-fly';b.textContent='🍌';document.body.appendChild(b);
  setTimeout(()=>{b.className='banana-splat';b.textContent='🍌';},700);setTimeout(()=>b.remove(),2600);
  toast(from?ROLES[from].emo+' threw a banana at you!':'🍌 Something squishy hit you!');
}
function slapped(from){
  const g=$('#game');g.classList.add('slapped');setTimeout(()=>g.classList.remove('slapped'),600);
  if(from){const s=document.createElement('div');s.className='slap-fx';s.textContent='🖐️💥';document.body.appendChild(s);setTimeout(()=>s.remove(),900);}
  vibrate([80,40,80]);toast(from?ROLES[from].emo+' SLAPPED you!':'🖐️ Something slapped you!');
}
function toast(t,ms){const el=document.createElement('div');el.className='toast';el.textContent=t;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),ms||2500);}

/* ---------- hazards ---------- */
function applyHazards(force){
  const S=C.S;const now=hostNow();const act=new Set();let smokeMod=-1;
  if(S&&S.phase==='play')for(const h of S.hazards||[])if(h.until>now){act.add(h.type);if(h.type==='smoke')smokeMod=h.mod;}
  const g=$('#game');
  for(const t of ['outage','alarm','smoke']){
    const was=C.haz.has(t),is=act.has(t);
    if(was&&!is&&t==='outage')SFX.powerUp();
    if(is&&!was){if(t==='alarm')SFX.alarm(7);if(t==='outage')SFX.outage();toast(t==='outage'?'🌑 POWER OUTAGE!':t==='alarm'?'🚨 ALARM! Can\'t hear!':'💨 SMOKE!');}
  }
  const alarmChanged=act.has('alarm')!==C.haz.has('alarm');
  Voice.setAlarm(act.has('alarm'));
  if(window.Bomb3D&&Bomb3D.ok&&Bomb3D.setPower)Bomb3D.setPower(!act.has('outage'));   // SPEC V9
  C.haz=act;g.classList.toggle('outage',act.has('outage'));g.classList.toggle('o3d',Board.is3d()&&myRole()!=='mute');g.classList.toggle('dg',hudDg());g.classList.toggle('alarm',act.has('alarm'));
  for(const el of document.querySelectorAll('.mod'))el.classList.toggle('smoked',+el.dataset.mod===smokeMod&&myRole()!=='mute');
  if(alarmChanged&&!force)renderChat();
}

/* ---------- result ---------- */
/* SPEC A11a: REPORT card like the real game's end screen (LEVEL / TIME / MISTAKE + a stamped grade). The grade rule is ours: F = exploded,
   S = no mistake with half the time left, A = no mistake, B = one, C = more. */
function gradeOf(S){if(S.phase!=='won')return 'F';const s=S.end.strikes,left=S.end.timeLeft/(S.cfg.time||1);return s===0&&left>=0.5?'S':s===0?'A':s===1?'B':'C';}
function reportHTML(S){const used=Math.max(0,Math.round((S.cfg.time||0)-S.end.timeLeft));const g=gradeOf(S);
  return `<div class="report"><div class="rp-title">REPORT</div><div class="rp-row"><span>LEVEL</span><b>${S.mode==='campaign'?S.level+1:S.mode==='endless'?'wave '+S.wave:'custom'}</b></div>
    <div class="rp-row"><span>TIME</span><b>${fmtTime(used)}</b></div><div class="rp-row"><span>MISTAKE</span><b>${S.end.strikes}</b></div><div class="rp-grade g${g}">${g}</div></div>`;}
function showResult(){
  const S=C.S;const isHost=Net.mode!=='client';const won=S.phase==='won';
  let h=won?`<div class="res won"><div class="big-emo">🎉🍌🎉</div><h2>BOMB DEFUSED!</h2><p>${esc(S.levelName)} · ${fmtTime(S.end.timeLeft)} left · ${S.end.strikes} strike(s)</p>${S.end.used?`<p class="besttime">⏱ Defused in <b>${fmtTime(S.end.used)}</b> · best ${fmtTime(S.end.bestTime)}${S.end.record?' · 🏆 new record!':''}</p>`:''}`
          :`<div class="res boom"><div class="big-emo boomemo">💥</div><h2>KABOOM!</h2><p>${esc(S.levelName)} · the monkeys are now banana smoothie.</p>`;
  h+=reportHTML(S);
  if(!won){h+='<details><summary>What was the answer?</summary><ul class="small">'+S.mods.filter(m=>!m.chaos).map(m=>`<li>${TYPE_NAMES[m.type]}: ${m.solved?'✅':esc(MODS[m.type].answer(m,S))}</li>`).join('')+'</ul></details>';}
  if(S.mode==='endless'&&won)h+=`<p>Next wave in 5 s…</p>`;
  if(S.mode==='endless'&&!won)h+=`<p>Waves cleared: <b>${S.wave-1}</b> (best ${S.end.best||0})</p>`;
  if(isHost){
    h+='<div class="row">';
    if(won&&S.mode==='campaign'&&S.level<CAMPAIGN.length-1)h+='<button class="big go" id="rNext">➡️ Next level</button>';
    if(!(won&&S.mode==='endless'))h+='<button class="big" id="rRetry">🔁 '+(won?'Play again':'Retry')+'</button>';
    h+='<button id="rLobby">🏠 Return to lobby</button></div>';
  }else h+='<p class="muted">Waiting for the host…</p>';
  if(won&&S.mode==='campaign'&&S.level===CAMPAIGN.length-1)h+='<p>👑 You beat the whole campaign! Banana Kings.</p>';
  h+='<button class="small" id="rPeek">👀 look at the bomb</button></div>';
  openOverlay(h);
  const n=$('#rNext');if(n)n.onclick=()=>Net.send({t:'next'});
  const r=$('#rRetry');if(r)r.onclick=()=>Net.send({t:'start',wave:S.mode==='endless'?1:1});
  const l=$('#rLobby');if(l)l.onclick=()=>Net.send({t:'toLobby'});
  $('#rPeek').onclick=()=>closeOverlay();
}
function openOverlay(h){const o=$('#overlay');if(o.classList.contains('hidden'))o.dataset.at=Date.now();o.innerHTML='<div class="ovin">'+h+'</div>';o.classList.remove('hidden');}
function closeOverlay(){$('#overlay').classList.add('hidden');}
window.closeOverlay=closeOverlay;

/* ---------- input ---------- */
function initGameInput(){
  const main=$('#main');
  main.addEventListener('click',e=>{
    const tab=e.target.closest('.mtab');if(tab&&tab.dataset.page!==C.page){C.page=tab.dataset.page;const mb=manualBox();mb.innerHTML=manualHTML(C.S,C.page);mb.scrollTop=0;const mp=mb.querySelector('.mpage');if(mp)mp.classList.add('flip');if(window.Avatars3D&&Avatars3D.turnPage)Avatars3D.turnPage();if(SFX.page)SFX.page();}   /* SPEC B11b page flip */
  });
  main.addEventListener('contextmenu',e=>e.preventDefault());
  // a tap that ends the game must not land on the result buttons that pop up under the finger
  $('#overlay').addEventListener('click',e=>{if(Date.now()-(+$('#overlay').dataset.at||0)<350){e.stopPropagation();e.preventDefault();}},true);
  $('#chatform').onsubmit=e=>{e.preventDefault();const i=$('#chatin');if(C.haz.has('alarm')){toast('🚨 Too loud!');return;}if(i.value.trim())Net.send({t:'chat',text:i.value});i.value='';if(C.chatOpen)chatOpen(false);};
  $('#btnChat').onclick=()=>chatOpen(!C.chatOpen);
  $('#chatin').addEventListener('keydown',e=>{if(e.key==='Escape'&&C.chatOpen){e.preventDefault();chatOpen(false);}});
  window.addEventListener('keydown',e=>{const tg=document.activeElement?document.activeElement.tagName:'';if((e.key==='t'||e.key==='T'||(e.key==='Enter'&&!/BUTTON|SELECT|A/.test(tg)))&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&C.S&&C.S.phase==='play'&&hudDg()&&!C.chatOpen&&!/INPUT|TEXTAREA/.test(tg)&&!$('#game').classList.contains('hidden')&&$('#overlay').classList.contains('hidden')&&!$('#chatform').classList.contains('hidden')){e.preventDefault();chatOpen(true);}});
  new MutationObserver(dockIcons).observe($('#controls'),{subtree:true,childList:true,characterData:true});
  $('#btnPoint').onclick=()=>{C.pointMode=!C.pointMode;$('#btnPoint').classList.toggle('on',C.pointMode);$('#btnPoint').textContent=C.pointMode?'✋ Feel: ON':'✋ Feel';toast(C.pointMode?'✋ Feel mode: taps only touch (read Braille, listen) without pressing':'👆 Press mode');};
  $('#btnView').onclick=()=>{const is=myRole()==='mute'?Board.pref()!=='2d':Board.is3d();Board.setPref(is?'2d':'3d');if(C.S)renderGame();};   /* v12: Mute's 🟦 2D = the flat manual page */
  window.addEventListener('resize',()=>{if(Board.is3d())Bomb3D.resize();});
  $('#btnEmote').onclick=()=>openWheel();
  window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='e'&&!e.repeat&&C.S&&C.S.phase==='play'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&!$('#game').classList.contains('hidden'))openWheel();});
  {const b=$('#btnSettings');if(b)b.onclick=()=>openSettings();}
  $('#btnMic').onclick=()=>{SFX.init();Voice.toggle();};
  $('#btnHear').onclick=()=>Voice.resume();
  for(const b of document.querySelectorAll('#solobar button'))b.onclick=()=>{C.role=b.dataset.role;C.pointMode=false;C.bombKey=null;Net.send({t:'pickRole',role:C.role});renderGame();};
  $('#btnMenu').onclick=()=>{if(confirm('Leave the game?')){Net.leave();location.href=location.pathname;}};
  $('#btnSound').onclick=()=>{SFX.init();SFX.on=!SFX.on;$('#btnSound').textContent=SFX.on?'🔊':'🔇';if(SFX.on&&C.S&&C.S.phase==='play'){SFX.music.start();SFX.amb(true);}else{SFX.music.stop();SFX.amb(false);}};
}
/* SPEC L3: settings apply live (volumes, look speed, key hints) */
function applySettings(s){if(!s)return;globalThis.BN_CB=!!s.cb;if(C.S&&!$('#game').classList.contains('hidden')){try{hudSync();}catch(e){}}SFX.init();for(const k of ['master','sfx','music'])if(typeof s[k]==='number')SFX.setVol(k,s[k]);if(window.Bomb3D)Bomb3D.sens=+s.sens||1;const kh=$('#keyhints');if(kh)kh.classList.toggle('hidden',s.hints===false);document.body.classList.toggle('nohints',s.hints===false);
  if(window.Voice){Voice.vol=s.voice==null?1:Math.max(0,Math.min(1,+s.voice));if(Voice.applyMute)Voice.applyMute();}}
function openSettings(){if(window.Parts)Parts.openSettings(document.body,{onChange:applySettings});}
window.addEventListener('parts-ready',()=>{try{const s=Parts.loadSettings();globalThis.BN_CB=!!s.cb;if(window.Bomb3D)Bomb3D.sens=+s.sens||1;if(window.Voice)Voice.vol=s.voice==null?1:+s.voice;const kh=$('#keyhints');if(kh)kh.classList.toggle('hidden',s.hints===false);document.body.classList.toggle('nohints',s.hints===false);}catch(e){}});
function openWheel(){   // SPEC C7: radial gesture wheel; '🍌 more' opens the full panel (arrows, wave, banana, slap)
  if(window.Parts){Parts.wheel({onPick:id=>Net.send({t:'emote',e:id,target:null}),onMore:()=>openPanel()}).open('gesture');return;}
  openPanel();
}
function openPanel(){
  const role=myRole();
  let h='<div class="wheel"><div class="wh">'+(SENSES.canSeeGesture(role)?'Gesture (🙊 and 🙉 see it)':'Gesture – the others see it, you won\'t (you\'re blind)')+'</div>';
  for(const g of EMOTES)h+=`<div class="wg"><div class="wgt">${g.g}</div>${g.items.map(([k])=>`<button class="we" data-e="${k}">${emoteFace(k,role)}</button>`).join('')}</div>`;
  const others=ROLE_KEYS.filter(r=>r!==role);
  h+=`<div class="wg"><div class="wgt">Chaos</div>${others.map(r=>`<button class="we wide" data-e="banana" data-target="${r}">🍌→${ROLES[r].emo}</button><button class="we wide" data-e="slap" data-target="${r}">🖐️→${ROLES[r].emo}</button>`).join('')}</div>`;
  h+='<button class="small" onclick="closeWheel()">close</button></div>';
  const w=$('#wheelbox');w.innerHTML=h;w.classList.remove('hidden');
  for(const b of w.querySelectorAll('.we'))b.onclick=()=>{Net.send({t:'emote',e:b.dataset.e,target:b.dataset.target||null});closeWheel();};
}
function closeWheel(){$('#wheelbox').classList.add('hidden');}
window.closeWheel=closeWheel;

/* ---------- frame loop: timer, module faces (Board), hazards ---------- */
function frame(){
  const S=C.S;
  if(S&&!$('#game').classList.contains('hidden')){
    const role=myRole();const tl=timeLeft();const sec=Math.ceil(tl);
    const tEl=$('#timer');tEl.innerHTML=role==='blind'?'<span class="scribble">▒:▒▒</span>':fmtTime(tl);
    tEl.classList.toggle('low',tl<30&&S.phase==='play');
    if(S.phase==='play'&&sec!==C.lastSec){C.lastSec=sec;SFX.tick(tl<30,tl<10);SFX.music.setTense(tl<30);}
    Board.frame();
    if(role==='mute'&&window.Avatars3D&&Avatars3D.installed&&Board.pref()!=='2d'){if(!document.getElementById('mute3d'))Avatars3D.mountMute($('#main'));Avatars3D.muteFrame();}
    applyHazards(false);
    if(Voice.active()){const tk=Voice.talking();for(const a of document.querySelectorAll('.av'))a.classList.toggle('talking',tk.has(a.dataset.role));}
    if(C.points.length&&C.points[0].until<Date.now())applyPoints();
  }
  requestAnimationFrame(frame);
}

window.addEventListener('load',()=>{initMenu();initGameInput();requestAnimationFrame(frame);
  window.addEventListener('beforeunload',e=>{if(Net.mode==='host'&&Host.S&&Host.S.phase==='play'){e.preventDefault();e.returnValue='';}});
});
