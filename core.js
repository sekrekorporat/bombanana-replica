'use strict';
/* BOMBANANA fan replica - core rules, generation and host-side game logic.
   Original code. Everything is deterministic from a seed except button strip colors. */

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function RNG(seed){
  const f=mulberry32(seed>>>0);
  const r={f,
    int:(a,b)=>a+Math.floor(f()*(b-a+1)),
    pick:arr=>arr[Math.floor(f()*arr.length)],
    shuffle:arr=>{arr=arr.slice();for(let i=arr.length-1;i>0;i--){const j=Math.floor(f()*(i+1));const t=arr[i];arr[i]=arr[j];arr[j]=t;}return arr;},
    chance:p=>f()<p};
  return r;
}

const ROLES={
  blind:{emo:'🙈',name:'Blind Monkey',short:'Blind',desc:'The ONLY one who can touch the bomb. Sees shapes & positions, but no colors, no text/numbers and no gestures. Can talk (voice + chat) and hear.'},
  mute:{emo:'🙊',name:'Mute Monkey',short:'Mute',desc:'The ONLY one with the manual. Can hear (voice + chat), but can\'t talk: answers with gestures only.'},
  deaf:{emo:'🙉',name:'Deaf Monkey',short:'Deaf',desc:'Sees the bomb in full color and the gestures, can point at things. Can talk (voice + chat), but can\'t hear anyone.'}
};
const ROLE_KEYS=['blind','mute','deaf'];
const COLORS={red:'#e53935',blue:'#1e63d6',yellow:'#fdd835',white:'#f4f4f4',black:'#1b1b1b',green:'#2e9e44'};
const WIRE_COLORS=['red','blue','yellow','white','black','green'];
const ORD=['first','second','third','fourth','fifth','sixth'];
const SYMS=['🍌','🐍','⭐','🌙','☂️','⚓','🔔','🎈','🦴','🍄','🌵','🐟','🦀','👑','💎','🔑','🕷️','🌀','🔥','💀','🎃','🦷','🪐','🧲','🐙','🥥','🌶️','🐌','🎩','🧦'];
const ALL_TYPES=['wires','button','keypad','simon','maze','direction'];
const TYPE_NAMES={wires:'Wires',button:'The Button',keypad:'Symbol Keypad',simon:'Simon Says',maze:'Invisible Maze',direction:'Direction',pressure:'Pressure (chaos)'};
const DIR_LIGHTS=['red','blue','green','yellow'];const ARROWS=['up','right','down','left'];
const PRESSURE_DROP=0.22;
const BTN_LABELS=['ABORT','DETONATE','HOLD','PRESS','PEEL'];
const BTN_COLORS=['red','blue','yellow','white','green'];
const STRIP_COLORS=['blue','white','yellow','red','green'];
const SIMON_COLORS=['red','blue','green','yellow'];
const SIMON_POS=['top','right','bottom','left'];
const DIRS={up:[0,-1,1],right:[1,0,2],down:[0,1,4],left:[-1,0,8]};
const INDICATORS=['BNN','APE','PEL','FRK','MNK','CAR'];

function fmtTime(t){t=Math.max(0,Math.ceil(t));const m=Math.floor(t/60),s=t%60;return m+':'+(s<10?'0':'')+s;}

/* ---------- edgework ---------- */
function genEdge(r){
  const L='ABCDEGHJKLMNPRSTUVXZ';
  let s='';for(let i=0;i<5;i++)s+=r.chance(.4)?String(r.int(0,9)):L[r.int(0,L.length-1)];
  s+=String(r.int(0,9));
  const inds=r.shuffle(INDICATORS).slice(0,r.int(0,2)).map(n=>({n,lit:r.chance(.5)}));
  return {serial:s,batteries:r.int(0,4),inds};
}
const edgeOdd=e=>(+e.serial[e.serial.length-1])%2===1;
const edgeVowel=e=>/[AEIOU]/.test(e.serial);
const edgeLit=(e,n)=>e.inds.some(i=>i.n===n&&i.lit);

/* ---------- rules (the manual) ---------- */
function genWireRules(r){
  const out={};
  for(const n of [3,4,5,6]){
    const cl=[];const k=r.int(2,n>=5?4:3);
    for(let i=0;i<k;i++){
      const X=r.pick(WIRE_COLORS);const type=r.pick(['none','many','one','last','oddhas','bat']);
      const idx=()=>({k:'idx',i:r.int(0,n-1)});let cond,act;
      if(type==='none'){cond={k:'none',X};act=r.chance(.5)?idx():{k:'last'};}
      else if(type==='many'){cond={k:'many',X};act=r.chance(.6)?{k:'lastOf',X}:idx();}
      else if(type==='one'){cond={k:'one',X};act=r.chance(.6)?{k:'firstOf',X}:idx();}
      else if(type==='last'){cond={k:'last',X};act=idx();}
      else if(type==='oddhas'){cond={k:'oddhas',X};act=r.chance(.5)?{k:'firstOf',X}:idx();}
      else {cond={k:'bat',b:r.int(1,3)};act=idx();}
      if(cl.some(x=>JSON.stringify(x.cond)===JSON.stringify(cond))){i--;continue;}
      cl.push({cond,act});
    }
    out[n]={cl,other:{k:'idx',i:r.int(0,n-1)}};
  }
  return out;
}
function wireCond(c,w,e){
  const cnt=X=>w.filter(x=>x.c===X).length;
  switch(c.k){case 'none':return cnt(c.X)===0;case 'many':return cnt(c.X)>1;case 'one':return cnt(c.X)===1;
    case 'last':return w[w.length-1].c===c.X;case 'oddhas':return edgeOdd(e)&&cnt(c.X)>0;case 'bat':return e.batteries>c.b;}
  return false;
}
function wireAct(a,w){
  switch(a.k){case 'idx':return a.i;case 'last':return w.length-1;
    case 'firstOf':return w.findIndex(x=>x.c===a.X);
    case 'lastOf':{for(let i=w.length-1;i>=0;i--)if(w[i].c===a.X)return i;return -1;}}
  return 0;
}
function genButtonRules(r){
  const cl=[];
  for(let i=0;i<4;i++){
    const t=r.pick(['colLab','batLab','col','lit','lab','bat']);let cond;
    if(t==='colLab')cond={k:t,C:r.pick(BTN_COLORS),L:r.pick(BTN_LABELS)};
    else if(t==='batLab')cond={k:t,b:r.int(0,2),L:r.pick(BTN_LABELS)};
    else if(t==='col')cond={k:t,C:r.pick(BTN_COLORS)};
    else if(t==='lit')cond={k:t,n:r.pick(INDICATORS)};
    else if(t==='lab')cond={k:t,L:r.pick(BTN_LABELS)};
    else cond={k:t,b:r.int(1,3)};
    if(cl.some(x=>JSON.stringify(x.cond)===JSON.stringify(cond))){i--;continue;}
    cl.push({cond,act:r.chance(.5)?'tap':'hold'});
  }
  const digits=r.shuffle([1,2,3,4,5]);
  const strip={blue:digits[0],white:digits[1],yellow:digits[2],red:digits[3],other:digits[4]};
  return {cl,other:r.chance(.5)?'tap':'hold',strip};
}
function buttonCond(c,m,e){
  switch(c.k){case 'colLab':return m.color===c.C&&m.label===c.L;case 'batLab':return e.batteries>c.b&&m.label===c.L;
    case 'col':return m.color===c.C;case 'lit':return edgeLit(e,c.n);case 'lab':return m.label===c.L;case 'bat':return e.batteries>c.b;}
  return false;
}
function genKeypadRules(r){const cols=[];for(let i=0;i<5;i++)cols.push(r.shuffle(SYMS).slice(0,6));return {cols};}
function genSimonRules(r){
  const perm=()=>{const s=r.shuffle(SIMON_COLORS);const m={};SIMON_COLORS.forEach((c,i)=>m[c]=s[i]);return m;};
  return {v:[perm(),perm(),perm()],n:[perm(),perm(),perm()]};
}
function genMazeCells(r){
  const N=6,cells=new Array(N*N).fill(0),seen=new Array(N*N).fill(false);
  const D=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
  const st=[r.int(0,N*N-1)];seen[st[0]]=true;
  while(st.length){
    const c=st[st.length-1],x=c%N,y=(c/N)|0;
    const o=D.filter(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<N&&ny<N&&!seen[ny*N+nx];});
    if(!o.length){st.pop();continue;}
    const [dx,dy,b,ob]=r.pick(o);const n=(y+dy)*N+x+dx;cells[c]|=b;cells[n]|=ob;seen[n]=true;st.push(n);
  }
  for(let k=0;k<3;k++){const x=r.int(0,4),y=r.int(0,5),c=y*N+x;cells[c]|=2;cells[c+1]|=8;}
  return cells;
}
function genMazeRules(r){
  const firsts=r.shuffle([...Array(36).keys()]).slice(0,6);const mazes=[];
  for(const a of firsts){let b;do{b=r.int(0,35);}while(b===a);mazes.push({cells:genMazeCells(r),m:[a,b]});}
  return {mazes};
}
function genDirectionRules(r){const t=[];for(let n=0;n<6;n++)t.push(DIR_LIGHTS.map(()=>r.pick(ARROWS)));return t;}
// direction rules use their own stream so older rule sets keep the same values per seed
function genRules(r){const o={wires:genWireRules(r),button:genButtonRules(r),keypad:genKeypadRules(r),simon:genSimonRules(r),maze:genMazeRules(r)};o.direction=genDirectionRules(r);return o;}

/* ---------- module generation ---------- */
const GEN={
  wires(r,cfg,e,R){
    const n=r.int(Math.max(3,cfg.wmin||3),Math.min(6,cfg.wmax||6));
    const w=[];for(let i=0;i<n;i++)w.push({c:r.pick(WIRE_COLORS),cut:false});
    const rr=R.wires[n];let sol=-1;
    for(const c of rr.cl){if(wireCond(c.cond,w,e)){sol=wireAct(c.act,w);break;}}
    if(sol<0)sol=wireAct(rr.other,w);
    return {w,sol};
  },
  button(r,cfg,e,R){
    const m={color:r.pick(BTN_COLORS),label:r.pick(BTN_LABELS),held:false,strip:null};
    let sol=null;for(const c of R.button.cl){if(buttonCond(c.cond,m,e)){sol=c.act;break;}}
    m.sol=sol||R.button.other;return m;
  },
  keypad(r,cfg,e,R){
    const cols=R.keypad.cols;
    for(let tries=0;tries<200;tries++){
      const ci=r.int(0,cols.length-1);const syms=r.shuffle(cols[ci]).slice(0,4);
      const others=cols.filter((c,i)=>i!==ci&&syms.every(s=>c.includes(s)));
      if(others.length)continue;
      const order=syms.slice().sort((a,b)=>cols[ci].indexOf(a)-cols[ci].indexOf(b));
      return {syms,order,done:[false,false,false,false],prog:0};
    }
    return {syms:cols[0].slice(0,4),order:cols[0].slice(0,4),done:[false,false,false,false],prog:0};
  },
  simon(r,cfg){
    const s=r.shuffle(SIMON_COLORS);const pos={};SIMON_POS.forEach((p,i)=>pos[p]=s[i]);
    const len=Math.max(2,Math.min(6,cfg.simonLen||3));const seq=[];for(let i=0;i<len;i++)seq.push(r.pick(SIMON_COLORS));
    return {pos,seq,stage:1,input:0};
  },
  direction(r){
    const rounds=[];for(let i=0;i<4;i++)rounds.push({n:r.int(1,6),light:r.pick(DIR_LIGHTS)});
    return {rounds,round:0,reveal:0};
  },
  pressure(r,cfg){return {chaos:true,solved:false,rise:(cfg.pressureRise||1/40),p0:0.15,t0:0};},
  maze(r,cfg,e,R){
    const idx=r.int(0,R.maze.mazes.length-1);let me,goal;
    do{me=r.int(0,35);goal=r.int(0,35);}while(Math.abs(me%6-goal%6)+Math.abs(((me/6)|0)-((goal/6)|0))<5);
    return {mz:idx,me,goal};
  }
};

const DEFAULT_CFG={count:3,types:ALL_TYPES.slice(),time:300,strikes:3,haz:{},hazFreq:1,wmin:3,wmax:6,simonLen:3,speedup:true};
function mkCfg(c){return Object.assign({},DEFAULT_CFG,c,{haz:Object.assign({},(c&&c.haz)||{})});}
const HAZ_ALL={outage:1,alarm:1,smoke:1};
const CAMPAIGN=[
  {name:'First Banana',count:1,types:['wires'],time:300,strikes:3,wmax:4},
  {name:'Big Red Button',count:2,types:['wires','button'],time:300,strikes:3},
  {name:'Weird Symbols',count:3,types:['wires','button','keypad'],time:300,strikes:3},
  {name:'Simon Ape',count:3,types:['simon','direction','keypad'],time:300,strikes:3},
  {name:'Invisible Maze',count:4,types:['maze','wires','button','keypad'],time:330,strikes:3,haz:{outage:1}},
  {name:'Blackout',count:4,types:ALL_TYPES,time:300,strikes:3,haz:{outage:1,alarm:1}},
  {name:'Jungle Chaos',count:5,types:ALL_TYPES,time:330,strikes:2,haz:HAZ_ALL,simonLen:4,chaos:1},
  {name:'Monkey Panic',count:5,types:ALL_TYPES,time:330,strikes:2,haz:HAZ_ALL,hazFreq:1.4,simonLen:4,chaos:1},
  {name:'Almost Ripe',count:6,types:ALL_TYPES,time:360,strikes:2,haz:HAZ_ALL,hazFreq:1.4,simonLen:4,chaos:1},
  {name:'Banana King',count:7,types:ALL_TYPES,time:390,strikes:2,haz:HAZ_ALL,hazFreq:1.8,simonLen:5,chaos:1}
];
function endlessCfg(wave){
  const count=Math.min(wave+1,9);
  return mkCfg({count,types:ALL_TYPES,time:Math.max(90,60+55*count-6*wave),strikes:3,chaos:wave>=4?1:0,haz:wave>=3?HAZ_ALL:{},hazFreq:1+wave*0.08,simonLen:Math.min(5,3+Math.floor(wave/4))});
}

function newBomb(cfg,seed){
  const r=RNG(seed);const rules=genRules(RNG(Math.imul(seed,2654435761)>>>0));const edge=genEdge(r);
  const types=(cfg.types&&cfg.types.length)?cfg.types:ALL_TYPES;const list=[];let pool=[];
  for(let i=0;i<cfg.count;i++){if(!pool.length)pool=r.shuffle(types);list.push(pool.pop());}
  const order=r.shuffle(list);if(cfg.chaos)order.push('pressure');
  const mods=order.map((t,i)=>Object.assign({id:i,type:t,solved:false},GEN[t](r,cfg,edge,rules)));
  return {edge,rules,mods};
}

/* ---------- actions (host only). return 'strike' | 'solve' | 'ok' | null ---------- */
const ACT={
  wires(m,a,arg){if(a!=='cut')return null;const i=+arg;if(!m.w[i]||m.w[i].cut)return null;m.w[i].cut=true;return i===m.sol?'solve':'strike';},
  button(m,a,arg,S,now){
    if(a==='down'){if(m.held)return null;m.held=true;m.downAt=now;m.strip=STRIP_COLORS[Math.floor(Math.random()*STRIP_COLORS.length)];return 'ok';}
    if(a==='up'){
      if(!m.held)return null;m.held=false;const dur=now-m.downAt;const strip=m.strip;m.strip=null;
      if(m.sol==='tap')return dur<1500?'solve':'strike';
      if(dur<800)return 'strike';
      const R=S.rules.button.strip;const d=R[strip]!==undefined?R[strip]:R.other;
      return fmtTime(S.timeLeft).includes(String(d))?'solve':'strike';
    }
    return null;
  },
  keypad(m,a,arg){if(a!=='press')return null;const i=+arg;if(m.done[i])return null;
    if(m.syms[i]===m.order[m.prog]){m.done[i]=true;m.prog++;return m.prog>=4?'solve':'ok';}return 'strike';},
  simon(m,a,arg,S){
    if(a!=='press'||!m.pos[arg])return null;const color=m.pos[arg];
    const tbl=S.rules.simon[edgeVowel(S.edge)?'v':'n'][Math.min(S.strikes,2)];
    m.lastPress={p:arg,t:Date.now()};
    if(color===tbl[m.seq[m.input]]){m.input++;if(m.input>=m.stage){m.stage++;m.input=0;if(m.stage>m.seq.length)return 'solve';}return 'ok';}
    m.input=0;return 'strike';
  },
  direction(m,a,arg,S){
    if(m.solved||a!=='press'||!ARROWS.includes(arg))return null;const r=m.rounds[m.round];if(!r)return null;
    const want=S.rules.direction[r.n-1][DIR_LIGHTS.indexOf(r.light)];
    if(arg!==want)return 'strike';m.round++;return m.round>=m.rounds.length?'solve':'ok';
  },
  pressure(m,a,arg,S,now){if(a!=='press')return null;now=now||Date.now();pressureReset(m,Math.max(0,pressureAt(m,now)-PRESSURE_DROP),now);return 'ok';},
  maze(m,a,arg,S){
    if(a!=='move'||!DIRS[arg])return null;const [dx,dy,bit]=DIRS[arg];
    const cells=S.rules.maze.mazes[m.mz].cells;const x=m.me%6,y=(m.me/6)|0;
    if(!(cells[m.me]&bit)){m.bump={d:arg,t:Date.now()};return 'strike';}
    m.me=(y+dy)*6+x+dx;return m.me===m.goal?'solve':'ok';
  }
};


/* ---- chaos: pressure gauge (M8) ---- */
function pressureAt(m,now){return Math.min(1,Math.max(0,m.p0+(now-m.t0)/1000*m.rise));}
function pressureReset(m,p,now){m.p0=p;m.t0=now;}
function pressureOver(m,now){return pressureAt(m,now)>=1;}
function bombDone(S){return S.mods.every(x=>x.solved||x.chaos);}
const isNumEmote=e=>/^n([1-9]|10)$/.test(e);
/* ---- senses routing (SPEC R4a/R4b/R7) ---- */
const SENSES={
  canSendGesture:r=>!!r,
  canSeeGesture:r=>r==='mute'||r==='deaf',   // Blind can't see
  canSpeak:r=>r==='blind'||r==='deaf',       // Mute can't speak
  canHear:r=>r==='blind'||r==='mute',        // Deaf can't hear
  seesHand:r=>r==='deaf'||r==='blind'        // R8: Deaf sees which module Blind is touching
};
// what the host forwards to a recipient with role r for an emote fx (null = nothing)
function emoteFor(r,fx){
  if(!r)return null;
  if(SENSES.canSeeGesture(r))return fx;
  if(r==='blind'&&fx.target==='blind'&&(fx.e==='banana'||fx.e==='slap'))return {t:'fx',k:'felt',e:fx.e,now:fx.now};
  return null;
}
// one-way audio links between players [{id,role}] -> [{from,to}] peer ids
function voiceLinks(players){
  const out=[];
  for(const a of players||[])for(const b of players||[])
    if(a.id!==b.id&&a.role&&b.role&&SENSES.canSpeak(a.role)&&SENSES.canHear(b.role))out.push({from:a.id,to:b.id});
  return out;
}
function callAllowed(links,from,to,myRole){
  if(!links||!SENSES.canHear(myRole))return false;
  return links.some(l=>l.from===from&&l.to===to);
}
if(typeof module!=='undefined')module.exports={DIR_LIGHTS,PRESSURE_DROP,pressureAt,pressureReset,pressureOver,bombDone,isNumEmote,SENSES,emoteFor,voiceLinks,callAllowed,RNG,newBomb,ACT,mkCfg,CAMPAIGN,endlessCfg,fmtTime,ALL_TYPES,genRules,edgeVowel};
