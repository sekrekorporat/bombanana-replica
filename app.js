'use strict';
/* BOMBANANA fan replica - app: screens, host logic, client view, input, emotes, chat, hazards. */
const $=s=>document.querySelector(s);
const show=id=>{for(const s of document.querySelectorAll('.screen'))s.classList.toggle('hidden',s.id!==id);mount3d();};
function mount3d(){const S3=window.Scene3D;if(!S3||!S3.ok)return;
  if(!$('#game').classList.contains('hidden'))S3.mount($('#stage3d'),'game');else if(!$('#menu').classList.contains('hidden'))S3.mount($('#menu3d'),'menu');
  const b=$('#btn3d');if(b)b.classList.toggle('on',S3.debug().on);
  $('#menuMonkeys').classList.toggle('hidden',S3.debug().on);}
window.addEventListener('scene3d-ready',()=>mount3d());
function S3do(fn,...a){const S3=window.Scene3D;if(S3&&S3.ok)try{S3[fn](...a);}catch(e){console.warn('3d',e);}}
function emote3d(e){if(isNumEmote(e))return [e.slice(1),null];if(e.startsWith('c_'))return ['',COLORS[e.slice(2)]||'#999'];
  for(const g of EMOTES)for(const it of g.items)if(it[0]===e)return [it[1],null];return ['❔',null];}

/* ===================== HOST ===================== */
const Host={players:{},L:null,S:null,loop:null,last:0,lastBeat:0,nextHaz:0,solo:false,waveTimer:null,
  init(code,solo){
    this.solo=solo;this.players={};
    let cleared=[];try{cleared=JSON.parse(localStorage.getItem('bnr_cleared')||'[]');}catch(e){}
    this.L={code,solo,mode:'campaign',level:0,cleared,custom:{time:300,count:4,types:ALL_TYPES.slice(),strikes:3,haz:{outage:1,alarm:1,smoke:1},simonLen:3,speedup:true}};
    Net.onHost=(id,m)=>this.handle(id,m);
    clearInterval(this.loop);this.loop=setInterval(()=>this.tick(),100);
  },
  pub(){return Object.assign({},this.L,{players:Object.entries(this.players).map(([id,p])=>({id,name:p.name,role:p.role,host:id===Net.myId}))});},
  lobby(){Net.broadcast({t:'lobby',L:this.pub()});},
  state(){Net.broadcast({t:'state',S:this.S,now:Date.now()});},
  fx(o){o.t='fx';o.now=Date.now();Net.broadcast(o);},
  roleOf(id){return this.players[id]&&this.players[id].role;},
  voiceLinks(){return this.solo?[]:voiceLinks(Object.entries(this.players).map(([id,p])=>({id,role:p.role})));},
  revoice(){if(this.S){this.S.voice=this.voiceLinks();this.state();}},
  handle(id,m){
    const isHost=id===Net.myId;const p=this.players[id];
    switch(m.t){
      case 'hello':{
        if(!p&&Object.keys(this.players).length>=3){Net.sendTo(id,{t:'full'});return;}
        const taken=Object.values(this.players).map(x=>x.role);
        this.players[id]={name:String(m.name||'Monkey').slice(0,14),role:p?p.role:(ROLE_KEYS.find(r=>!taken.includes(r))||null)};
        Net.sendTo(id,{t:'welcome',id});this.lobby();if(this.S)this.revoice();
        if(this.S)this.fx({k:'sys',text:this.players[id].name+' joined'});
        return;}
      case 'bye':{if(p){delete this.players[id];this.lobby();if(this.S){this.revoice();this.fx({k:'sys',text:p.name+' left the jungle'});}}return;}
      case 'pickRole':{
        if(!p||!ROLE_KEYS.includes(m.role))return;
        if(!this.solo){const other=Object.entries(this.players).find(([k,x])=>k!==id&&x.role===m.role);
          if(other){if(this.S&&this.S.phase==='play')return;other[1].role=p.role;}}
        p.role=m.role;this.lobby();if(this.S&&!this.solo)this.revoice();return;}
      case 'randomRoles':{if(!isHost)return;const ids=Object.keys(this.players);const rs=RNG(Date.now()).shuffle(ROLE_KEYS);ids.forEach((k,i)=>this.players[k].role=rs[i]);this.lobby();if(this.S)this.revoice();return;}
      case 'setMode':{if(!isHost)return;['mode','level','custom'].forEach(k=>{if(m[k]!==undefined)this.L[k]=m[k];});this.lobby();return;}
      case 'start':{if(!isHost)return;this.start(m.wave||1);return;}
      case 'toLobby':{if(!isHost)return;clearTimeout(this.waveTimer);this.S=null;Net.broadcast({t:'state',S:null,now:Date.now()});this.lobby();return;}
      case 'next':{if(!isHost)return;if(this.L.mode==='campaign'&&this.L.level<CAMPAIGN.length-1)this.L.level++;this.start(1);return;}
      case 'act':{
        const S=this.S;if(!S||S.phase!=='play'||this.roleOf(id)!=='blind')return;
        const md=S.mods[m.mod];if(!md||md.solved)return;
        const now=Date.now();
        if(S.hazards.some(h=>h.type==='smoke'&&h.mod===m.mod&&h.until>now)&&m.a!=='up')return;
        const res=ACT[md.type](md,m.a,m.arg,S,now);
        if(res==='strike')this.strike(m.mod);
        else if(res==='solve'){md.solved=true;this.fx({k:'solve',mod:m.mod});if(bombDone(S)){this.end('won');return;}}
        if(res)this.state();
        return;}
      case 'hand':{if(this.roleOf(id)!=='blind'||!this.S||this.S.phase!=='play')return;const fx={t:'fx',k:'hand',mod:+m.mod|0,now:Date.now()};
        if(this.solo){Net.broadcast(fx);return;}
        for(const pid in this.players)if(SENSES.seesHand(this.players[pid].role))Net.sendTo(pid,fx);return;}
      case 'point':{const r=this.roleOf(id);if(r!=='deaf'&&r!=='blind')return;this.fx({k:'point',from:r,mod:m.mod,el:String(m.el).slice(0,12)});return;}
      case 'emote':{const r=this.roleOf(id);if(!r)return;const fx={t:'fx',k:'emote',from:r,e:String(m.e).slice(0,12),target:ROLE_KEYS.includes(m.target)?m.target:null,now:Date.now()};
        if(this.solo){Net.broadcast(fx);return;} // solo: one device plays all 3 views, the client filters per view
        for(const pid in this.players){const out=emoteFor(this.players[pid].role,fx);if(out)Net.sendTo(pid,out);}
        return;}
      case 'chat':{const r=this.roleOf(id);if(r!=='blind'&&r!=='deaf')return;const text=String(m.text||'').trim().slice(0,140);if(!text)return;this.fx({k:'chat',from:r,name:p.name,text});return;}
    }
  },
  cfgFor(wave){
    const L=this.L;
    if(L.mode==='campaign')return mkCfg(CAMPAIGN[L.level]);
    if(L.mode==='endless')return endlessCfg(wave);
    const c=L.custom;return mkCfg({count:Math.max(1,Math.min(12,+c.count||4)),types:c.types.length?c.types:ALL_TYPES,time:Math.max(30,Math.min(3600,+c.time||300)),strikes:Math.max(1,Math.min(9,+c.strikes||3)),haz:c.haz,simonLen:+c.simonLen||3,speedup:!!c.speedup,chaos:c.chaos?1:0});
  },
  start(wave){
    clearTimeout(this.waveTimer);
    const cfg=this.cfgFor(wave);const seed=(Math.random()*2**31)>>>0;const b=newBomb(cfg,seed);
    const L=this.L;
    this.S={phase:'play',mode:L.mode,level:L.level,levelName:L.mode==='campaign'?CAMPAIGN[L.level].name:(L.mode==='endless'?'Wave '+wave:'Custom bomb'),
      wave,cfg,seed,edge:b.edge,rules:b.rules,mods:b.mods,timeLeft:cfg.time,rate:1,strikes:0,maxStrikes:cfg.strikes,hazards:[],end:null,voice:this.voiceLinks()};
    for(const md of this.S.mods)if(md.type==='pressure')pressureReset(md,0.15,Date.now());
    this.last=Date.now();this.nextHaz=Date.now()+(20000+Math.random()*20000)/(cfg.hazFreq||1);
    this.state();this.fx({k:'start'});
  },
  strike(mod){
    const S=this.S;S.strikes++;if(S.cfg.speedup)S.rate=1+0.25*S.strikes;
    this.fx({k:'strike',mod});
    if(S.strikes>=S.maxStrikes)this.end('boom');
  },
  end(kind){
    const S=this.S;S.phase=kind==='won'?'won':'boom';S.end={kind,timeLeft:S.timeLeft,strikes:S.strikes};
    for(const m of S.mods)if(m.type==='button')m.held=false;
    if(kind==='won'&&S.mode==='campaign'&&!this.L.cleared.includes(S.level)){this.L.cleared.push(S.level);try{localStorage.setItem('bnr_cleared',JSON.stringify(this.L.cleared));}catch(e){}}
    if(kind==='won'&&S.mode==='endless'){S.end.nextIn=5;this.waveTimer=setTimeout(()=>{if(this.S&&this.S.phase==='won')this.start(S.wave+1);},5000);}
    if(S.mode==='endless'&&kind==='boom'){const best=+(localStorage.getItem('bnr_best')||0);if(S.wave-1>best)try{localStorage.setItem('bnr_best',S.wave-1);}catch(e){}S.end.best=Math.max(best,S.wave-1);}
    this.state();this.fx({k:kind});this.lobby();
  },
  tick(){
    const now=Date.now();const dt=(now-this.last)/1000;this.last=now;const S=this.S;if(!S||S.phase!=='play')return;
    S.timeLeft-=dt*S.rate;
    if(S.timeLeft<=0){S.timeLeft=0;this.end('boom');return;}
    const before=S.hazards.length;S.hazards=S.hazards.filter(h=>h.until>now);let changed=before!==S.hazards.length;
    for(const md of S.mods)if(md.type==='pressure'&&pressureOver(md,now)){pressureReset(md,0.35,now);this.strike(md.id);if(S.phase!=='play'){return;}changed=true;}
    const hz=Object.keys(S.cfg.haz||{}).filter(k=>S.cfg.haz[k]);
    if(hz.length&&now>=this.nextHaz){
      const type=hz[Math.floor(Math.random()*hz.length)];const unsolved=S.mods.map((m,i)=>i).filter(i=>!S.mods[i].solved);
      const h={type,until:now+(type==='outage'?9000:type==='alarm'?7000:11000)};
      if(type==='smoke')h.mod=unsolved.length?unsolved[Math.floor(Math.random()*unsolved.length)]:0;
      S.hazards.push(h);changed=true;this.fx({k:'hazard',h});
      this.nextHaz=now+(22000+Math.random()*26000)/(S.cfg.hazFreq||1);
    }
    if(changed)this.state();
    else if(now-this.lastBeat>1000){this.lastBeat=now;Net.broadcast({t:'time',tl:S.timeLeft,rate:S.rate,now});}
  }
};

/* ===================== CLIENT ===================== */
const C={fxLog:[],hand:null,reveal:{},id:null,L:null,S:null,base:null,offset:0,role:null,page:'intro',pointMode:false,chat:[],gest:[],points:[],holding:null,
  lastSec:null,haz:new Set(),bombKey:null};
window.BN={C,Host};

function myRole(){if(C.L&&C.L.solo)return C.role||'blind';const me=C.L&&C.L.players.find(p=>p.id===C.id);return me?me.role:null;}

Net.onMsg=m=>{
  switch(m.t){
    case 'welcome':C.id=m.id;break;
    case 'full':alert('Room is full (3 monkeys max).');location.href=location.pathname;break;
    case 'lobby':C.L=m.L;if(!C.S||C.S.phase!=='play')renderLobby();if(C.S)renderTop();Voice.sync();break;
    case 'state':
      C.offset=m.now-Date.now();C.S=m.S;
      if(!m.S){C.chat=[];C.gest=[];renderLobby();show('lobby');closeOverlay();Voice.sync();break;}
      C.base={tl:m.S.timeLeft,rate:m.S.rate,now:m.now};renderGame();Voice.sync();break;
    case 'time':C.offset=m.now-Date.now();if(C.S){C.S.timeLeft=m.tl;C.S.rate=m.rate;C.base={tl:m.tl,rate:m.rate,now:m.now};}break;
    case 'fx':onFx(m);break;
  }
};
Net.onDrop=()=>{toast('📡 Lost connection to the host!',6000);};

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
    try{const code=await Net.host();Host.init(code,false);C.id=Net.myId;Net.send({t:'hello',name:nm()});show('lobby');busy('');}
    catch(e){busy('Could not reach the PeerJS server ('+(e.type||e.message)+'). Try again or use Solo test.');}};
  $('#btnJoin').onclick=async()=>{SFX.init();const code=$('#joinCode').value.trim().toUpperCase();if(code.length<4){busy('Type the 4-letter room code.');return;}
    busy('Joining '+code+'…');
    try{await Net.join(code);C.id=Net.myId;Net.send({t:'hello',name:nm()});show('lobby');busy('');}
    catch(e){busy(e.type==='peer-unavailable'?'No room with code '+code+'.':'Could not connect ('+(e.type||e.message)+'). Different network/NAT? Try Wi-Fi.');}};
  $('#btnSolo').onclick=async()=>{SFX.init();const code=await Net.solo();Host.init(code,true);C.id='me';C.role='blind';Net.send({t:'hello',name:nm()});show('lobby');};
  $('#btnHelp').onclick=()=>openOverlay(helpHTML()+'<button class="big" onclick="closeOverlay()">Got it 🍌</button>');
}
function helpHTML(){
  return `<div class="help"><h2>How to play</h2>
  <p>3 monkeys, 1 bomb. Each monkey is missing a sense:</p>
  ${ROLE_KEYS.map(r=>`<div class="hrole">${monkeySVG(r,48)}<div><b>${ROLES[r].emo} ${ROLES[r].name}</b><br>${ROLES[r].desc}</div></div>`).join('')}
  <p><b>Text chat:</b> 🙈 and 🙉 can type. 🙈 and 🙊 can read it. 🙉 can't read anyone else's messages.</p>
  <p><b>Voice</b> (🎙️ button, online only): 🙈 talks and hears, 🙉 talks but hears nobody, 🙊 only listens. So 🙈 → 🙊 and 🙉 → 🙈+🙊. The 🚨 alarm drowns out voice too.</p>
  <p><b>Gestures</b> (🖐️ button): anyone can send them, but only 🙊 and 🙉 can see them – 🙈 is blind. Numbers, color cards, actions, 🍌 banana throws and slaps (🙈 still feels a banana or a slap).</p>
  <p><b>Pointing:</b> 🙉 taps anything on the bomb to point at it; 🙈 sees the highlight. 🙈 can switch on 👉 point mode to ask "what is THIS?".</p>
  <p><b>Modules:</b> wires, button, symbol keypad, Simon, invisible maze, 🧭 Direction (only 🙈 can read its Braille number by touching it) and the ⏲️ Pressure gauge (chaos: never solved, keep pushing the needle back). 🙉 sees a ✋ on the module 🙈 is touching.</p>
  <p><b>Hazards:</b> 🌑 power outage (screens go dark), 🚨 alarm (nobody can read chat), 💨 smoke (a module is covered).</p>
  <p>Use the in-game voice (it follows the monkeys' rules), not a Discord call — that's the whole joke. Room host keeps the game going; don't close the host tab.</p>
  <p class="muted">Unofficial fan replica inspired by BOMBANANA by Lefto Studio. Original code and art, no assets from the real game.</p></div>`;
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
    if(L.mode==='campaign')h+='<div class="levels">'+CAMPAIGN.map((c,i)=>`<button class="lvl ${L.level===i?'on':''}" data-lvl="${i}">${L.cleared.includes(i)?'⭐':''}${i+1}. ${c.name}<span class="small">${c.count} mod · ${fmtTime(c.time)} · ${c.strikes}✖${Object.keys(c.haz||{}).length?' · hazards':''}</span></button>`).join('')+'</div>';
    else if(L.mode==='endless')h+=`<p>Waves of random bombs, each one bigger and faster. Hazards from wave 3. Best: <b>${localStorage.getItem('bnr_best')||0}</b> waves.</p>`;
    else{const c=L.custom;
      h+=`<div class="custom">
        <label>Timer (sec) <input type="number" id="cTime" min="30" max="3600" value="${c.time}"></label>
        <label>Modules <input type="number" id="cCount" min="1" max="12" value="${c.count}"></label>
        <label>Strikes until 💥 <input type="number" id="cStrikes" min="1" max="9" value="${c.strikes}"></label>
        <label>Simon length <input type="number" id="cSimon" min="2" max="6" value="${c.simonLen}"></label>
        <div class="checks">${ALL_TYPES.map(t=>`<label><input type="checkbox" class="cType" value="${t}" ${c.types.includes(t)?'checked':''}> ${TYPE_NAMES[t]}</label>`).join('')}</div>
        <div class="checks"><label><input type="checkbox" id="hOut" ${c.haz.outage?'checked':''}> 🌑 Power outage</label><label><input type="checkbox" id="hAl" ${c.haz.alarm?'checked':''}> 🚨 Alarm</label><label><input type="checkbox" id="hSm" ${c.haz.smoke?'checked':''}> 💨 Smoke</label><label><input type="checkbox" id="cSpeed" ${c.speedup?'checked':''}> ⏩ Strikes speed up timer</label><label><input type="checkbox" id="cChaos" ${c.chaos?'checked':''}> ⏲️ Pressure gauge (chaos)</label></div></div>`;}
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
  const cust=$('.custom');if(cust)cust.onchange=()=>{const c={time:+$('#cTime').value,count:+$('#cCount').value,strikes:+$('#cStrikes').value,simonLen:+$('#cSimon').value,
    types:[...document.querySelectorAll('.cType:checked')].map(x=>x.value),haz:{outage:$('#hOut').checked?1:0,alarm:$('#hAl').checked?1:0,smoke:$('#hSm').checked?1:0},speedup:$('#cSpeed').checked,chaos:$('#cChaos').checked?1:0};Net.send({t:'setMode',custom:c});};
  const r=$('#btnRand');if(r)r.onclick=()=>Net.send({t:'randomRoles'});
  const s=$('#btnStart');if(s)s.onclick=()=>{SFX.init();Net.send({t:'start'});};
  $('#btnLeave').onclick=()=>{location.href=location.pathname;};
}

/* ---------- game view ---------- */
function renderTop(){
  const S=C.S;if(!S)return;const L=C.L;const me=myRole();
  const av=ROLE_KEYS.map(r=>{const p=L&&L.players.find(x=>x.role===r);const name=L&&L.solo?(r===me?'you':'(you)'):(p?p.name:'empty');
    return `<div class="av ${r===me?'me':''}" data-role="${r}">${monkeySVG(r,42)}<span class="avn">${ROLES[r].emo} ${esc(name)}</span><div class="bubble"></div></div>`;}).join('');
  $('#avatars').innerHTML=av;
}
function strikesHTML(S){let h='';for(let i=0;i<S.maxStrikes;i++)h+=`<i class="x ${i<S.strikes?'on':''}">✖</i>`;return h;}
function renderGame(){
  const S=C.S;if(!S)return;show('game');const role=myRole();
  const g=$('#game');g.className='screen role-'+role+(C.L&&C.L.solo?' solo':'');
  renderTop();
  $('#strikes').innerHTML=strikesHTML(S);
  $('#lvlname').innerHTML=role==='blind'?'<span class="scribble">▒▒▒▒▒</span>':esc(S.levelName);
  if(role==='mute'){
    const key=S.seed+':manual';
    if(C.bombKey!==key||!$('#main .manual')){$('#main').innerHTML=manualHTML(S,C.page);C.bombKey=key;}
  }else{
    const key=S.seed+':bomb:'+role;const cur=document.querySelectorAll('#main .mod');
    if(C.bombKey===key&&cur.length===S.mods.length){
      // patch module by module; never replace the module being held (keeps touch/pointer capture on phones)
      S.mods.forEach((m,i)=>{
        if(i===C.holding){const el=cur[i];const btn=el.querySelector('.bigbtn'),st=el.querySelector('.strip');
          if(st){st.classList.toggle('lit',m.held);st.style.setProperty('--sc',m.held?(role==='blind'?'#d9d9d9':(COLORS[m.strip]||'#fff')):'#333');}
          if(btn)btn.classList.toggle('held',m.held||C.holding===i);el.classList.toggle('solved',m.solved);return;}
        const tmp=document.createElement('div');tmp.innerHTML=modHTML(m,role,i,S);cur[i].replaceWith(tmp.firstElementChild);
      });
    }else{const sc=$('#main').scrollTop;$('#main').innerHTML='<div class="bomb">'+bombHTML(S,role)+'</div>';$('#main').scrollTop=sc;C.bombKey=key;}
  }
  applyPoints();applyHand();applyHazards(true);
  // chat input rights
  const canType=role==='blind'||role==='deaf';
  $('#chatform').classList.toggle('hidden',!canType);$('#mutenote').classList.toggle('hidden',canType);
  $('#btnPoint').classList.toggle('hidden',role!=='blind');$('#btnPoint').classList.toggle('on',C.pointMode);
  $('#solobar').classList.toggle('hidden',!(C.L&&C.L.solo));
  for(const b of document.querySelectorAll('#solobar button'))b.classList.toggle('on',b.dataset.role===role);
  renderChat();renderGest();Voice.ui();
  if(S.phase==='won'||S.phase==='boom')showResult();else closeOverlay(true);
}
function renderChat(){
  const role=myRole();const alarm=C.haz.has('alarm');
  let h='';
  if(alarm)h='<div class="alarmtxt">🚨 WEE-OOO-WEE-OOO! Nobody can hear anything!</div>';
  else for(const c of C.chat.slice(-30)){
    if(c.sys){h+=`<div class="cl sys">${esc(c.text)}</div>`;continue;}
    const canRead=role!=='deaf'||c.from==='deaf';
    h+=`<div class="cl">${ROLES[c.from].emo} <b>${esc(c.name)}</b>: ${canRead?esc(c.text):'<span class="mumble">🗯️ *mouth moving* (you can\'t hear)</span>'}</div>`;
  }
  const log=$('#chatlog');log.innerHTML=h||'<div class="cl sys">'+(role==='deaf'?'You can type, but you can\'t hear the others.':'Chat is empty.')+'</div>';log.scrollTop=log.scrollHeight;
}
function renderGest(){
  const role=myRole();
  const blind=!SENSES.canSeeGesture(role);$('#gest').classList.toggle('hidden',blind);
  if(blind){$('#gest').innerHTML='';for(const b of document.querySelectorAll('.bubble.gb')){b.innerHTML='';b.classList.remove('pop','gb');}return;} // R4a
  $('#gest').innerHTML=C.gest.slice(-10).map(g=>`<span class="gi">${ROLES[g.from].emo}${g.target?'→'+ROLES[g.target].emo:''} ${emoteFace(g.e,role)}</span>`).join('')||'<span class="muted small">Gestures show up here</span>';
  $('#gest').scrollLeft=1e6;
}

/* ---------- fx from host ---------- */
function onFx(m){
  const role=myRole();C.fxLog.push(m.k);if(C.fxLog.length>200)C.fxLog.shift();
  switch(m.k){
    case 'start':S3do('reset');C.chat=[];C.gest=[];C.points=[];C.hand=null;C.reveal={};C.page='intro';C.bombKey=null;closeOverlay(true);toast('💣 '+(C.S?C.S.levelName:'')+' – go go go!');renderChat();renderGest();break;
    case 'strike':S3do('strike');SFX.strike();flash('strike');vibrate([200,80,200]);{const el=document.querySelector(`.mod[data-mod="${m.mod}"]`);if(el){el.classList.add('shake');setTimeout(()=>el.classList.remove('shake'),600);}}break;
    case 'solve':SFX.solve();break;
    case 'won':S3do('won');SFX.win();break;
    case 'boom':S3do('boom');SFX.boom();flash('boom');vibrate([500]);break;
    case 'hazard':break;
    case 'sys':C.chat.push({sys:1,text:m.text});renderChat();break;
    case 'chat':C.chat.push({from:m.from,name:m.name,text:m.text});if(!C.haz.has('alarm'))SFX.pop();renderChat();
      bubble(m.from,role==='deaf'&&m.from!=='deaf'?'🗯️':'💬');break;
    case 'emote':{
      const solo=C.L&&C.L.solo;
      if(!SENSES.canSeeGesture(role)){ // R4a: Blind never sees gestures (online the host doesn't even send them)
        if(solo)C.gest.push(m);
        if(m.target===role&&(m.e==='banana'||m.e==='slap'))onFx({k:'felt',e:m.e});
        break;}
      C.gest.push(m);renderGest();bubble(m.from,emoteFace(m.e,role)+(m.target?' → '+ROLES[m.target].emo:''),true);SFX.pop();
      if(m.e==='banana'&&m.target)S3do('banana',m.from,m.target);else if(m.e==='slap'&&m.target)S3do('slap',m.from,m.target);else S3do('gesture',m.from,...emote3d(m.e));
      if(m.e==='banana'&&m.target===role){SFX.banana();bananaHit(m.from);}
      if(m.e==='slap'&&m.target===role){SFX.slap();slapped(m.from);}
      break;}
    case 'felt': // R4b: Blind feels the hit, nothing else
      S3do('slap',null,role);
      if(m.e==='banana'){SFX.banana();bananaHit(null);}else{SFX.slap();slapped(null);}
      break;
    case 'hand':if(!SENSES.seesHand(role))break;S3do('reach');C.hand={mod:m.mod,until:Date.now()+4000};applyHand();setTimeout(applyHand,4100);break;
    case 'point':
      C.points.push({mod:m.mod,el:m.el,from:m.from,until:Date.now()+3500});applyPoints();setTimeout(applyPoints,3600);
      if(m.from!==role)SFX.click();break;
  }
}
function bubble(role,html,gesture){
  const b=document.querySelector(`.av[data-role="${role}"] .bubble`);if(!b)return;
  b.classList.toggle('gb',!!gesture);b.innerHTML=html;b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');
}
function applyPoints(){
  const now=Date.now();C.points=C.points.filter(p=>p.until>now);
  for(const el of document.querySelectorAll('.pointed'))el.classList.remove('pointed','pb','pd');
  for(const p of C.points){
    const el=document.querySelector(`[data-mod="${p.mod}"] [data-el="${p.el}"]`);if(el)el.classList.add('pointed',p.from==='blind'?'pb':'pd');
  }
}
function applyHand(){
  const h=C.hand&&C.hand.until>Date.now()?C.hand:null;
  for(const el of document.querySelectorAll('.mod.hand'))if(!h||+el.dataset.mod!==h.mod)el.classList.remove('hand');
  if(h&&SENSES.seesHand(myRole())){const el=document.querySelector(`.mod[data-mod="${h.mod}"]`);if(el)el.classList.add('hand');}
}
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
    if(is&&!was){if(t==='alarm')SFX.alarm(7);if(t==='outage')SFX.outage();toast(t==='outage'?'🌑 POWER OUTAGE!':t==='alarm'?'🚨 ALARM! Can\'t hear!':'💨 SMOKE!');}
  }
  const alarmChanged=act.has('alarm')!==C.haz.has('alarm');
  Voice.setAlarm(act.has('alarm'));
  C.haz=act;g.classList.toggle('outage',act.has('outage'));g.classList.toggle('alarm',act.has('alarm'));
  for(const el of document.querySelectorAll('.mod'))el.classList.toggle('smoked',+el.dataset.mod===smokeMod&&myRole()!=='mute');
  if(alarmChanged&&!force)renderChat();
}

/* ---------- result ---------- */
function showResult(){
  const S=C.S;const isHost=Net.mode!=='client';const won=S.phase==='won';
  let h=won?`<div class="res won"><div class="big-emo">🎉🍌🎉</div><h2>BOMB DEFUSED!</h2><p>${esc(S.levelName)} · ${fmtTime(S.end.timeLeft)} left · ${S.end.strikes} strike(s)</p>`
          :`<div class="res boom"><div class="big-emo boomemo">💥</div><h2>KABOOM!</h2><p>${esc(S.levelName)} · the monkeys are now banana smoothie.</p>`;
  if(!won){h+='<details><summary>What was the answer?</summary><ul class="small">'+S.mods.map((m,i)=>`<li>${i+1}. ${TYPE_NAMES[m.type]}: ${m.solved?'✅':solutionText(m,S)}</li>`).join('')+'</ul></details>';}
  if(S.mode==='endless'&&won)h+=`<p>Next wave in 5 s…</p>`;
  if(S.mode==='endless'&&!won)h+=`<p>Waves cleared: <b>${S.wave-1}</b> (best ${S.end.best||0})</p>`;
  if(isHost){
    h+='<div class="row">';
    if(won&&S.mode==='campaign'&&S.level<CAMPAIGN.length-1)h+='<button class="big go" id="rNext">➡️ Next level</button>';
    if(!(won&&S.mode==='endless'))h+='<button class="big" id="rRetry">🔁 '+(won?'Play again':'Retry')+'</button>';
    h+='<button id="rLobby">🏠 Lobby</button></div>';
  }else h+='<p class="muted">Waiting for the host…</p>';
  if(won&&S.mode==='campaign'&&S.level===CAMPAIGN.length-1)h+='<p>👑 You beat the whole campaign! Banana Kings.</p>';
  h+='<button class="small" id="rPeek">👀 look at the bomb</button></div>';
  openOverlay(h);
  const n=$('#rNext');if(n)n.onclick=()=>Net.send({t:'next'});
  const r=$('#rRetry');if(r)r.onclick=()=>Net.send({t:'start',wave:S.mode==='endless'?1:1});
  const l=$('#rLobby');if(l)l.onclick=()=>Net.send({t:'toLobby'});
  $('#rPeek').onclick=()=>closeOverlay();
}
function solutionText(m,S){
  switch(m.type){case 'wires':return 'cut wire '+(m.sol+1);case 'button':return m.sol;case 'keypad':return m.order.join(' ');
    case 'simon':{const t=S.rules.simon[edgeVowel(S.edge)?'v':'n'][Math.min(S.strikes,2)];return m.seq.map(c=>t[c]).join(', ');}
    case 'maze':return 'maze '+(m.mz+1);
    case 'direction':{const r=m.rounds[m.round]||m.rounds[0];return 'round '+(m.round+1)+': '+r.n+' × '+r.light+' → '+S.rules.direction[r.n-1][DIR_LIGHTS.indexOf(r.light)];}
    case 'pressure':return 'keep pressing the button (chaos)';}return '';
}
function openOverlay(h){const o=$('#overlay');o.innerHTML='<div class="ovin">'+h+'</div>';o.classList.remove('hidden');}
function closeOverlay(){$('#overlay').classList.add('hidden');}
window.closeOverlay=closeOverlay;

/* ---------- input ---------- */
function initGameInput(){
  const main=$('#main');
  main.addEventListener('pointerdown',e=>{
    SFX.init();
    {const mm=e.target.closest('.mod');if(mm&&myRole()==='blind')sendHand(+mm.dataset.mod);}
    const t=e.target.closest('[data-el]');if(!t)return;const modEl=t.closest('[data-mod]');if(!modEl)return;
    const role=myRole();const mod=+modEl.dataset.mod;
    if(role==='deaf'||(role==='blind'&&C.pointMode)){Net.send({t:'point',mod,el:t.dataset.el});e.preventDefault();return;}
    if(role!=='blind'||!C.S||C.S.phase!=='play')return;
    if(t.dataset.a==='hold'){C.holding=mod;t.classList.add('held');Net.send({t:'act',mod,a:'down'});e.preventDefault();}
  });
  const up=()=>{if(C.holding!==null){Net.send({t:'act',mod:C.holding,a:'up'});C.holding=null;}};
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  main.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse'||myRole()!=='blind')return;const mm=e.target.closest('.mod');if(mm)sendHand(+mm.dataset.mod);});
  main.addEventListener('click',e=>{
    const rd=e.target.closest('[data-read]');if(rd&&myRole()==='blind'&&!C.pointMode){const mod=+rd.closest('[data-mod]').dataset.mod;C.reveal[mod]=Date.now()+2500;SFX.click();rerenderMod(mod);setTimeout(()=>rerenderMod(mod),2600);return;}
    const tab=e.target.closest('.mtab');if(tab){C.page=tab.dataset.page;$('#main').innerHTML=manualHTML(C.S,C.page);$('#main').scrollTop=0;return;}
    const t=e.target.closest('[data-a]');if(!t||t.dataset.a==='hold')return;
    const role=myRole();if(role!=='blind'||C.pointMode||!C.S||C.S.phase!=='play')return;
    const modEl=t.closest('[data-mod]');SFX.click();Net.send({t:'act',mod:+modEl.dataset.mod,a:t.dataset.a,arg:t.dataset.arg});S3do('reach');
  });
  main.addEventListener('contextmenu',e=>e.preventDefault());
  $('#chatform').onsubmit=e=>{e.preventDefault();const i=$('#chatin');if(C.haz.has('alarm')){toast('🚨 Too loud!');return;}if(i.value.trim())Net.send({t:'chat',text:i.value});i.value='';};
  $('#btnPoint').onclick=()=>{C.pointMode=!C.pointMode;$('#btnPoint').classList.toggle('on',C.pointMode);toast(C.pointMode?'👉 Point mode: taps point instead of touching':'✋ Hands mode');};
  $('#btnEmote').onclick=()=>openWheel();
  $('#btnMic').onclick=()=>{SFX.init();Voice.toggle();};
  $('#btnHear').onclick=()=>Voice.resume();
  for(const b of document.querySelectorAll('#solobar button'))b.onclick=()=>{C.role=b.dataset.role;C.pointMode=false;C.bombKey=null;Net.send({t:'pickRole',role:C.role});renderGame();};
  $('#btnMenu').onclick=()=>{if(confirm('Leave the game?'))location.href=location.pathname;};
  $('#btn3d').onclick=()=>{const S3=window.Scene3D;if(!S3||!S3.ok){toast('3D needs WebGL – not available here');return;}const on=S3.toggle();$('#btn3d').classList.toggle('on',on);toast(on?'🧊 3D view on':'🧊 3D view off');};
  $('#btnSound').onclick=()=>{SFX.on=!SFX.on;$('#btnSound').textContent=SFX.on?'🔊':'🔇';};
}
let lastHand={mod:-9,t:0};
function sendHand(mod){const now=Date.now();if(mod===lastHand.mod&&now-lastHand.t<1500)return;lastHand={mod,t:now};Net.send({t:'hand',mod});}
function rerenderMod(i){const S=C.S;if(!S||!S.mods[i])return;const el=document.querySelector(`.mod[data-mod="${i}"]`);if(!el)return;const tmp=document.createElement('div');tmp.innerHTML=modHTML(S.mods[i],myRole(),i,S);el.replaceWith(tmp.firstElementChild);applyHand();applyPoints();}
function openWheel(){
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

/* ---------- frame loop: timer, simon flashes, hazards ---------- */
function frame(){
  const S=C.S;
  if(S&&!$('#game').classList.contains('hidden')){
    const role=myRole();const tl=timeLeft();const sec=Math.ceil(tl);
    const tEl=$('#timer');tEl.innerHTML=role==='blind'?'<span class="scribble">▒:▒▒</span>':fmtTime(tl);
    tEl.classList.toggle('low',tl<30&&S.phase==='play');
    if(S.phase==='play'&&sec!==C.lastSec){C.lastSec=sec;SFX.tick(tl<30);}
    // simon
    if(role!=='mute')for(const m of S.mods){if(m.type!=='simon')continue;
      const el=document.querySelector(`.mod[data-mod="${m.id}"]`);if(!el)continue;
      let lit=null;
      if(!m.solved&&S.phase==='play'){const n=Math.min(m.stage,m.seq.length);const period=n*700+2200;const t=Date.now()%period;const i=Math.floor(t/700);if(i<n&&t%700<450)lit=m.seq[i];}
      const lp=m.lastPress&&hostNow()-m.lastPress.t<250?m.lastPress.p:null;
      for(const p of el.querySelectorAll('.pad'))p.classList.toggle('lit',p.dataset.color===lit||p.dataset.el==='s'+lp);
    }
    for(const n of document.querySelectorAll('.needle')){const md=S.mods[+n.dataset.mod];if(!md)continue;const p=S.phase==='play'?pressureAt(md,hostNow()):md.p0;n.setAttribute('transform',`rotate(${-90+180*p} 60 60)`);}
    applyHazards(false);
    if(Voice.active()){const tk=Voice.talking();for(const a of document.querySelectorAll('.av'))a.classList.toggle('talking',tk.has(a.dataset.role));S3do('setTalking',tk);}
    if(C.points.length&&C.points[0].until<Date.now())applyPoints();
  }
  requestAnimationFrame(frame);
}

window.addEventListener('load',()=>{initMenu();initGameInput();requestAnimationFrame(frame);mount3d();
  window.addEventListener('beforeunload',e=>{if(Net.mode==='host'&&Host.S&&Host.S.phase==='play'){e.preventDefault();e.returnValue='';}});
});
