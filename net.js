'use strict';
/* Networking: host-authoritative star over WebRTC (PeerJS public broker), or local loopback for solo. */
const PEER_PREFIX='bnnfr-';
// STUN only: PeerJS's old public TURN hosts (eu-0/us-0.turn.peerjs.com) no longer resolve (checked 1 Dec 2026)
const PEER_OPTS={debug:1,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}};
/* SPEC NET3: TURN relay for strict NATs / mobile data. Default (v10): Metered's free tier (project "bombanana-replica"); the browser fetches
   short-lived iceServers from Metered's REST endpoint, which Metered documents for front-end use (the key only issues relay credentials).
   Own server instead: ?turn=turn:host:3478&turnuser=USER&turnpass=PASS (kept in localStorage 'bnr_turn'); ?turn=off = STUN only. */
const TURN_API='https://bombanana-replica.metered.live/api/v1/turn/credentials?apiKey=ef8155728546ddc0208688e3e790fd7ecdcf';
let RELAY='auto';
(function(){try{const q=new URLSearchParams(location.search);const t=q.get('turn');
  if(t==='off'){localStorage.removeItem('bnr_turn');localStorage.setItem('bnr_noturn','1');}
  else if(t==='on'){localStorage.removeItem('bnr_turn');localStorage.removeItem('bnr_noturn');}
  else if(t){localStorage.removeItem('bnr_noturn');localStorage.setItem('bnr_turn',JSON.stringify({urls:t.split(','),username:q.get('turnuser')||'',credential:q.get('turnpass')||''}));}
  const s=JSON.parse(localStorage.getItem('bnr_turn')||'null');if(s&&s.urls){PEER_OPTS.config.iceServers.push(s);RELAY='own';}
  else if(localStorage.getItem('bnr_noturn'))RELAY='off';}catch(e){}})();
const Net={relay:RELAY,relayP:null,
  /* SPEC NET3: fetch Metered relay credentials once (cached 6 h in sessionStorage, 3 s timeout, STUN-only on failure) */
  loadRelay(){if(this.relay!=='auto')return Promise.resolve(this.relay);if(this.relayP)return this.relayP;
    const add=l=>{const a=(l||[]).filter(x=>x&&x.urls&&/^turns?:/.test(String(x.urls)));for(const x of a)PEER_OPTS.config.iceServers.push(x);this.relay=a.length?'metered':'none';return this.relay;};
    try{const c=JSON.parse(sessionStorage.getItem('bnr_relay')||'null');if(c&&Date.now()-c.at<6*3600e3)return this.relayP=Promise.resolve(add(c.l));}catch(e){}
    this.relayP=new Promise(res=>{let done=false;const fin=v=>{if(!done){done=true;res(v);}};setTimeout(()=>fin(this.relay==='auto'?(this.relay='none'):this.relay),3000);
      fetch(TURN_API).then(r=>r.ok?r.json():null).then(l=>{if(done||!Array.isArray(l))return fin(done?this.relay:(this.relay='none'));try{sessionStorage.setItem('bnr_relay',JSON.stringify({at:Date.now(),l}));}catch(e){}fin(add(l));}).catch(()=>fin(this.relay==='auto'?(this.relay='none'):this.relay));});
    return this.relayP;},
  onSucceed:null,onPromoted:null,oldId:null,mode:null,peer:null,conns:{},conn:null,myId:null,onMsg:null,onHost:null,onDrop:null,onRejoin:null,code:null,left:false,recon:false,
  genCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s;},
  solo(){this.mode='solo';this.myId='me';return Promise.resolve('SOLO');},
  host(tries){
    if(!tries&&this.relay==='auto')return this.loadRelay().then(()=>this.host(1));
    tries=tries||0;this.mode='host';const code=this.genCode();
    return new Promise((res,rej)=>{
      const p=new Peer(PEER_PREFIX+code,PEER_OPTS);this.peer=p;let opened=false;
      p.on('open',id=>{opened=true;this.myId=id;res(code);});
      p.on('connection',c=>this.wire(c));
      p.on('disconnected',()=>{try{p.reconnect();}catch(e){}});
      p.on('error',e=>{
        if(!opened&&e.type==='unavailable-id'&&tries<4){p.destroy();this.host(tries+1).then(res,rej);return;}
        if(!opened)rej(e);else console.warn('peer error',e.type);
      });
    });
  },
  /* host side of one client link (also used after a host migration) */
  wire(c){
    c.on('open',()=>{this.conns[c.peer]=c;});
    c.on('data',d=>{try{this.onHost&&this.onHost(c.peer,typeof d==='string'?JSON.parse(d):d);}catch(e){console.error(e);}});
    c.on('close',()=>{if(this.conns[c.peer]!==c)return;delete this.conns[c.peer];this.onHost&&this.onHost(c.peer,{t:'bye'});});   /* a newer link from the same peer wins */
    c.on('error',()=>{});},
  /* SPEC NET5 host migration: the successor claims the room code itself (the old host's id is free once its tab is gone) and becomes the
     host; the other clients' NET1 reconnect loop then lands on it with their old peer ids. Resolves true when we are the new host. */
  takeover(tries){tries=tries||0;const code=this.code;
    return new Promise(res=>{const p=new Peer(PEER_PREFIX+code,PEER_OPTS);let opened=false;
      p.on('open',id=>{opened=true;const old=this.peer;this.peer=p;this.mode='host';this.oldId=this.myId;this.myId=id;this.conns={};this.conn=null;this.recon=false;
        try{if(old&&old!==p)old.destroy();}catch(e){}res(true);});
      p.on('connection',c=>this.wire(c));
      p.on('disconnected',()=>{try{p.reconnect();}catch(e){}});
      p.on('error',e=>{if(opened){console.warn('peer error',e.type);return;}try{p.destroy();}catch(x){}
        if(e.type==='unavailable-id'&&tries<6)setTimeout(()=>this.takeover(tries+1).then(res),1500);else res(false);});});},
  /* SPEC MM1 matchmaking without a server of our own: a listed room also holds one of PUB_SLOTS well-known PeerJS ids; browsing
     connects to every slot at once and each listing answers with its room card, then hangs up. */
  PUB_SLOTS:12,pubPeer:null,pubInfo:null,
  /* tests use their own namespace (?pubns=xyz) so they never meet real players' rooms */
  pubId(k){let ns='';try{ns=(new URLSearchParams(location.search).get('pubns')||'').replace(/[^a-z0-9]/gi,'').slice(0,12);}catch(e){}return PEER_PREFIX+'pub-'+(ns?ns+'-':'')+k;},
  list(info){this.pubInfo=info;if(this.pubPeer)return Promise.resolve(this.pubSlot);
    const tryK=k=>new Promise(res=>{if(k>=this.PUB_SLOTS){res(-1);return;}const p=new Peer(this.pubId(k),PEER_OPTS);let ok=false;
      p.on('open',()=>{ok=true;this.pubPeer=p;this.pubSlot=k;res(k);});
      p.on('connection',c=>{c.on('open',()=>{try{c.send(Object.assign({t:'room'},typeof this.pubInfo==='function'?this.pubInfo():this.pubInfo));}catch(e){}setTimeout(()=>{try{c.close();}catch(e){}},1500);});c.on('error',()=>{});});
      p.on('disconnected',()=>{if(this.pubPeer===p)try{p.reconnect();}catch(e){}});
      p.on('error',e=>{if(ok)return;try{p.destroy();}catch(x){}res(tryK(k+1));});});
    return tryK(0);},
  unlist(){const p=this.pubPeer;this.pubPeer=null;this.pubSlot=null;if(p)try{p.destroy();}catch(e){}},
  browse(ms){ms=ms||5000;return new Promise(res=>{const out={};let p;try{p=new Peer(PEER_OPTS);}catch(e){res([]);return;}
      const done=()=>{clearTimeout(to);try{p.destroy();}catch(e){}res(Object.values(out));};const to=setTimeout(done,ms);
      p.on('error',()=>{});
      p.on('open',()=>{for(let k=0;k<this.PUB_SLOTS;k++){const c=p.connect(this.pubId(k),{reliable:true,serialization:'json'});
        c.on('data',d=>{try{const m=typeof d==='string'?JSON.parse(d):d;if(m&&m.t==='room'&&/^[A-Z]{4}$/.test(m.code||''))out[m.code]=m;}catch(e){}});c.on('error',()=>{});}});});},
  join(code){this.mode='client';this.code=code.toUpperCase();this.left=false;return this.loadRelay().then(()=>this.link(false));},
  // open (or re-open) the data link to the host; reuses our Peer when it is still alive so the host sees the same id
  link(again){
    return new Promise((res,rej)=>{
      let done=false;const fail=e=>{if(!done){done=true;clearTimeout(to);this._rej=null;rej(e);}};
      const to=setTimeout(()=>fail(new Error('timeout')),again?9000:20000);this._rej=fail;
      const go=()=>{const c=this.peer.connect(PEER_PREFIX+this.code,{reliable:true,serialization:'json'});this.conn=c;
        c.on('open',()=>{if(!done){done=true;clearTimeout(to);this._rej=null;res();}});
        c.on('data',d=>{try{const m=typeof d==='string'?JSON.parse(d):d;if(this.conn===c){this._rx=Date.now();if(m&&m.t==='mig')this._hb=true;}this.onMsg&&this.onMsg(m);}catch(e){console.error(e);}});
        c.on('close',()=>{if(this.conn===c)this.dropped();});c.on('error',()=>{});};
      if(this.peer&&!this.peer.destroyed&&this.peer.open&&!this.peer.disconnected){go();return;}
      if(this.peer){try{this.peer.destroy();}catch(e){}}
      const p=new Peer(PEER_OPTS);this.peer=p;
      p.on('open',id=>{this.myId=id;go();});
      p.on('disconnected',()=>{if(!this.left)try{p.reconnect();}catch(e){}});
      p.on('error',e=>{if(this._rej)this._rej(e);else console.warn('peer error',e.type);});
    });
  },
  // SPEC NET1: the link died without us leaving -> retry up to 8 times, then give up
  dropped(){if(this.left||this.recon||this.mode!=='client')return;this.recon=true;let n=0;this.onDrop&&this.onDrop('lost',0);
    if(this.onSucceed&&!this._migFail&&this.onSucceed()){setTimeout(()=>this.takeover().then(ok=>{if(ok){this.onPromoted&&this.onPromoted();}else{this.recon=false;this._migFail=true;this.dropped();}}),1200);return;}   /* SPEC NET5 */
    const attempt=()=>{if(this.left)return;n++;this.onDrop&&this.onDrop('retry',n);
      this.link(true).then(()=>{this.recon=false;this.onRejoin&&this.onRejoin();},()=>{if(n<8)setTimeout(attempt,1200+n*400);else{this.recon=false;this.onDrop&&this.onDrop('dead',n);}});};
    setTimeout(attempt,500);},
  /* SPEC NET5a: a closed host tab often leaves the WebRTC channel 'open' for 30 s+; the host beats every 2 s ('mig'), so 12 s of silence = host gone */
  watchdog(){if(this.mode!=='client'||!this._hb||!this.conn||this.recon||this.left)return;if(Date.now()-(this._rx||Date.now())<12000)return;
    const c=this.conn;this._hb=false;try{c.close();}catch(e){}if(this.conn===c)this.dropped();},
  leave(){this.left=true;try{if(this.mode==='client'&&this.conn&&this.conn.open)this.conn.send({t:'bye',left:1});}catch(e){}},
  // client -> host
  send(msg){if(this.mode==='client'){if(this.conn&&this.conn.open)this.conn.send(msg);}else{this.onHost&&this.onHost(this.myId,msg);}},
  // host -> everybody (incl. itself)
  broadcast(msg){if(this.mode==='host'){for(const k in this.conns){const c=this.conns[k];if(c.open)c.send(msg);}}this.onMsg&&this.onMsg(msg);},
  sendTo(id,msg){if(id===this.myId){this.onMsg&&this.onMsg(msg);return;}const c=this.conns[id];if(c&&c.open)c.send(msg);}
};
setInterval(()=>{try{Net.watchdog();}catch(e){}},1000);   /* SPEC NET5a */
