'use strict';
/* Networking: host-authoritative star over WebRTC (PeerJS public broker), or local loopback for solo. */
const PEER_PREFIX='bnnfr-';
// STUN only: PeerJS's old public TURN hosts (eu-0/us-0.turn.peerjs.com) no longer resolve (checked 1 Dec 2026)
const PEER_OPTS={debug:1,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}};
/* SPEC NET3: optional TURN relay for strict NATs / mobile data. No free keyless TURN exists that we could verify, so bring your own:
   open the game once with ?turn=turn:host:3478&turnuser=USER&turnpass=PASS (kept in localStorage 'bnr_turn'; ?turn=off forgets it). */
(function(){try{const q=new URLSearchParams(location.search);const t=q.get('turn');
  if(t==='off')localStorage.removeItem('bnr_turn');else if(t)localStorage.setItem('bnr_turn',JSON.stringify({urls:t.split(','),username:q.get('turnuser')||'',credential:q.get('turnpass')||''}));
  const s=JSON.parse(localStorage.getItem('bnr_turn')||'null');if(s&&s.urls)PEER_OPTS.config.iceServers.push(s);}catch(e){}})();
const Net={mode:null,peer:null,conns:{},conn:null,myId:null,onMsg:null,onHost:null,onDrop:null,onRejoin:null,code:null,left:false,recon:false,
  genCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let s='';for(let i=0;i<4;i++)s+=A[Math.floor(Math.random()*A.length)];return s;},
  solo(){this.mode='solo';this.myId='me';return Promise.resolve('SOLO');},
  host(tries){
    tries=tries||0;this.mode='host';const code=this.genCode();
    return new Promise((res,rej)=>{
      const p=new Peer(PEER_PREFIX+code,PEER_OPTS);this.peer=p;let opened=false;
      p.on('open',id=>{opened=true;this.myId=id;res(code);});
      p.on('connection',c=>{
        c.on('open',()=>{this.conns[c.peer]=c;});
        c.on('data',d=>{try{this.onHost&&this.onHost(c.peer,typeof d==='string'?JSON.parse(d):d);}catch(e){console.error(e);}});
        c.on('close',()=>{if(this.conns[c.peer]!==c)return;delete this.conns[c.peer];this.onHost&&this.onHost(c.peer,{t:'bye'});});   // a newer link from the same peer wins
        c.on('error',()=>{});
      });
      p.on('disconnected',()=>{try{p.reconnect();}catch(e){}});
      p.on('error',e=>{
        if(!opened&&e.type==='unavailable-id'&&tries<4){p.destroy();this.host(tries+1).then(res,rej);return;}
        if(!opened)rej(e);else console.warn('peer error',e.type);
      });
    });
  },
  join(code){this.mode='client';this.code=code.toUpperCase();this.left=false;return this.link(false);},
  // open (or re-open) the data link to the host; reuses our Peer when it is still alive so the host sees the same id
  link(again){
    return new Promise((res,rej)=>{
      let done=false;const fail=e=>{if(!done){done=true;clearTimeout(to);this._rej=null;rej(e);}};
      const to=setTimeout(()=>fail(new Error('timeout')),again?9000:20000);this._rej=fail;
      const go=()=>{const c=this.peer.connect(PEER_PREFIX+this.code,{reliable:true,serialization:'json'});this.conn=c;
        c.on('open',()=>{if(!done){done=true;clearTimeout(to);this._rej=null;res();}});
        c.on('data',d=>{try{this.onMsg&&this.onMsg(typeof d==='string'?JSON.parse(d):d);}catch(e){console.error(e);}});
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
    const attempt=()=>{if(this.left)return;n++;this.onDrop&&this.onDrop('retry',n);
      this.link(true).then(()=>{this.recon=false;this.onRejoin&&this.onRejoin();},()=>{if(n<8)setTimeout(attempt,1200+n*400);else{this.recon=false;this.onDrop&&this.onDrop('dead',n);}});};
    setTimeout(attempt,500);},
  leave(){this.left=true;try{if(this.mode==='client'&&this.conn&&this.conn.open)this.conn.send({t:'bye',left:1});}catch(e){}},
  // client -> host
  send(msg){if(this.mode==='client'){if(this.conn&&this.conn.open)this.conn.send(msg);}else{this.onHost&&this.onHost(this.myId,msg);}},
  // host -> everybody (incl. itself)
  broadcast(msg){if(this.mode==='host'){for(const k in this.conns){const c=this.conns[k];if(c.open)c.send(msg);}}this.onMsg&&this.onMsg(msg);},
  sendTo(id,msg){if(id===this.myId){this.onMsg&&this.onMsg(msg);return;}const c=this.conns[id];if(c&&c.open)c.send(msg);}
};
