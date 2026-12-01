'use strict';
/* Networking: host-authoritative star over WebRTC (PeerJS public broker), or local loopback for solo. */
const PEER_PREFIX='bnnfr-';
// STUN only: PeerJS's old public TURN hosts (eu-0/us-0.turn.peerjs.com) no longer resolve (checked 1 Dec 2026)
const PEER_OPTS={debug:1,config:{iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}]}};
const Net={mode:null,peer:null,conns:{},conn:null,myId:null,onMsg:null,onHost:null,onDrop:null,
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
        c.on('close',()=>{delete this.conns[c.peer];this.onHost&&this.onHost(c.peer,{t:'bye'});});
        c.on('error',()=>{});
      });
      p.on('disconnected',()=>{try{p.reconnect();}catch(e){}});
      p.on('error',e=>{
        if(!opened&&e.type==='unavailable-id'&&tries<4){p.destroy();this.host(tries+1).then(res,rej);return;}
        if(!opened)rej(e);else console.warn('peer error',e.type);
      });
    });
  },
  join(code){
    this.mode='client';
    return new Promise((res,rej)=>{
      const p=new Peer(PEER_OPTS);this.peer=p;let done=false;
      const to=setTimeout(()=>{if(!done){done=true;rej(new Error('timeout'));}},20000);
      p.on('open',id=>{
        this.myId=id;const c=p.connect(PEER_PREFIX+code.toUpperCase(),{reliable:true,serialization:'json'});this.conn=c;
        c.on('open',()=>{if(!done){done=true;clearTimeout(to);res();}});
        c.on('data',d=>{try{this.onMsg&&this.onMsg(typeof d==='string'?JSON.parse(d):d);}catch(e){console.error(e);}});
        c.on('close',()=>{this.onDrop&&this.onDrop();});
      });
      p.on('error',e=>{if(!done){done=true;clearTimeout(to);rej(e);}else console.warn('peer error',e.type);});
    });
  },
  // client -> host
  send(msg){if(this.mode==='client'){if(this.conn&&this.conn.open)this.conn.send(msg);}else{this.onHost&&this.onHost(this.myId,msg);}},
  // host -> everybody (incl. itself)
  broadcast(msg){if(this.mode==='host'){for(const k in this.conns){const c=this.conns[k];if(c.open)c.send(msg);}}this.onMsg&&this.onMsg(msg);},
  sendTo(id,msg){if(id===this.myId){this.onMsg&&this.onMsg(msg);return;}const c=this.conns[id];if(c&&c.open)c.send(msg);}
};
