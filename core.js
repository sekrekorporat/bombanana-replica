'use strict';
/* BOMBANANA fan replica - core rules, generation and host-side game logic.
   Original code. Bombs are deterministic from a seed; modules live in modules.js. */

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
  blind:{emo:'🙈',name:'Blind Monkey',short:'Blind',desc:'The ONLY one who touches the bomb. Sees white outlines only (no colours, screens or timer). Reads Braille and hears the module sounds. Talks, hears. Sees no gestures.'},
  mute:{emo:'🙊',name:'Mute Monkey',short:'Mute',desc:'The ONLY one with the manual, never sees the bomb. Hears everything, but can\'t talk: gesture wheel + numbers only.'},
  deaf:{emo:'🙉',name:'Deaf Monkey',short:'Deaf',desc:'Sees the bomb in full colour and where Blind\'s hand is. Can\'t read Braille, can\'t hear anything. Talks.'}
};
const ROLE_KEYS=['blind','mute','deaf'];
const COLORS={red:'#e53935',blue:'#1e63d6',yellow:'#fdd835',white:'#f4f4f4',black:'#1b1b1b',green:'#2e9e44'};

function fmtTime(t){t=Math.max(0,Math.ceil(t));const m=Math.floor(t/60),s=t%60;return m+':'+(s<10?'0':'')+s;}

const MM=(typeof module!=='undefined'&&typeof require!=='undefined')?require('./modules.js'):{MODS,NORMAL_TYPES,CHAOS_TYPES};
const ALL_TYPES=MM.NORMAL_TYPES.concat(MM.CHAOS_TYPES);
const TYPE_NAMES={};for(const k of ALL_TYPES)TYPE_NAMES[k]=MM.MODS[k].name+(MM.MODS[k].chaos?' (chaos)':'');
const isChaos=t=>!!(MM.MODS[t]&&MM.MODS[t].chaos);

/* ---------- config, campaign (30 levels like the real game), endless ---------- */
const DEFAULT_CFG={count:3,types:MM.NORMAL_TYPES.slice(),time:300,strikes:3,haz:{},hazFreq:1,speedup:false};
function mkCfg(c){return Object.assign({},DEFAULT_CFG,c,{haz:Object.assign({},(c&&c.haz)||{})});}
const HAZ_ALL={outage:1,alarm:1,smoke:1};
const L_=(name,mods,o)=>Object.assign({name,mods,count:mods.filter(t=>!isChaos(t)).length,time:90+80*mods.filter(t=>!isChaos(t)).length,strikes:3},o||{});
const CAMPAIGN=[
  L_('First Cut',['cable'],{time:180}),L_('Do the Math',['calculator','cable']),L_('Which Way?',['direction','cable']),
  L_('Slide to Defuse',['colorslider','calculator']),L_('Easy Peel',['cable','direction','colorslider']),L_('Can You Hear It?',['soundboard','cable']),
  L_('Signs',['symbol','calculator']),L_('Banana Sonata',['piano','direction']),L_('Medium Rare',['soundboard','symbol','colorslider']),
  L_('Under Pressure',['pressure','cable','piano']),L_('Monkey See',['monkey','calculator']),L_('Beep Boop',['morse','direction']),
  L_('Lost in the Jungle',['maze','cable']),L_('Flip It',['switch','colorslider']),L_('Hard Shell',['monkey','morse','cable']),
  L_('Slippery',['drift','maze','symbol']),L_('Wake Up!',['alarm','switch','piano']),L_('Steady Hands',['balance','soundboard','direction']),
  L_('Lights Out',['maze','morse','calculator'],{haz:{outage:1}}),L_('Monkey Business',['monkey','switch','symbol','cable']),
  L_('Double Trouble',['pressure','drift','hotbuttons','calculator']),L_('Concert Hall',['piano','soundboard','morse','colorslider'],{haz:{outage:1}}),
  L_('Maze Runner',['maze','rotation','direction','alarm']),L_('Switcheroo',['switch','lock','cable','balance']),
  L_('Jungle Chaos',['monkey','morse','maze','pressure','alarm'],{haz:{outage:1}}),L_('Total Recall',['symbol','monkey','buttons','soundboard','drift']),
  L_('Blackout Banana',['switch','maze','calculator','colorslider','balance'],{haz:{outage:1},strikes:2}),
  L_('Monkey Panic',['monkey','morse','symbol','piano','pressure','drift'],{haz:HAZ_ALL,strikes:2}),
  L_('Almost Ripe',['lock','maze','soundboard','monkey','rotation','alarm','balance'],{haz:{outage:1},strikes:2}),
  L_('Banana King',['morse','maze','switch','monkey','piano','hotbuttons','pressure','alarm'],{haz:HAZ_ALL,strikes:2})
];
function endlessCfg(wave){
  const count=Math.min(1+wave,8);const chaos=wave>=6?2:wave>=3?1:0;
  return mkCfg({count,types:MM.NORMAL_TYPES.concat(chaos?MM.CHAOS_TYPES:[]),chaosCount:chaos,time:Math.max(100,90+80*count-8*wave),strikes:3,haz:wave>=4?{outage:1}:{},hazFreq:1+wave*0.08});
}

/* ---------- bomb generation ---------- */
function genRules(r){const R={};for(const t of ALL_TYPES)R[t]=MM.MODS[t].rules(r);if(R.direction&&R.rotation)R.rotation=R.direction;return R;}   // Rotation reads the Direction table
function newBomb(cfg,seed){
  const r=RNG(seed);const rules=genRules(RNG(Math.imul(seed,2654435761)>>>0));
  let list;
  if(cfg.mods)list=cfg.mods.slice();
  else{
    const types=(cfg.types&&cfg.types.length?cfg.types:MM.NORMAL_TYPES);
    let normal=types.filter(t=>!isChaos(t));if(!normal.length)normal=MM.NORMAL_TYPES.slice();
    const chaos=types.filter(isChaos);
    list=[];let pool=[];for(let i=0;i<Math.max(1,cfg.count||1);i++){if(!pool.length)pool=r.shuffle(normal);list.push(pool.pop());}
    const nChaos=cfg.chaosCount!==undefined?Math.min(cfg.chaosCount,chaos.length):chaos.length;
    list=list.concat(r.shuffle(chaos).slice(0,nChaos));
  }
  const mods=r.shuffle(list).map((t,i)=>Object.assign({id:i,type:t,solved:false},MM.MODS[t].chaos?{chaos:true}:{},MM.MODS[t].gen(r,rules,cfg)));
  return {rules,mods};
}
function startBomb(S,now){for(const m of S.mods){const M=MM.MODS[m.type];if(M.start)M.start(m,now);}}
const allSolved=S=>S.mods.every(m=>m.chaos||m.solved);
/* host-side actions: returns 'strike' | 'solve' | 'ok' | null */
const ACT=new Proxy({},{get:(o,t)=>MM.MODS[t]?((m,a,arg,S,now)=>MM.MODS[t].act(m,a,arg,S,now===undefined?Date.now():now)):undefined});
function tickBomb(S,now){const out=[];for(const m of S.mods){const M=MM.MODS[m.type];if(M.tick){const r=M.tick(m,S,now);if(r)out.push([m.id,r]);}}return out;}

/* ---- senses routing (SPEC R4a/R4b/R7) ---- */
const SENSES={
  canSendGesture:r=>!!r,
  canSeeGesture:r=>r==='mute'||r==='deaf',   // Blind can't see
  canSpeak:r=>r==='blind'||r==='deaf',       // Mute can't speak
  canHear:r=>!!r,                            // A3: everybody receives audio...
  hearsClearly:r=>r==='blind'||r==='mute'     // ...but Deaf only through the muffle filter (audiobus.js)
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
/* ---- avatar pose sync (SPEC P1–P4): small, clamped, host-relayed, never to Blind ---- */
const rnd2=v=>Math.round(v*100)/100,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function posePacket(role,m){
  if(!role||!m)return null;const num=v=>typeof v==='number'&&isFinite(v);
  const out={t:'pose',from:role,y:rnd2(clamp(num(m.y)?m.y:0,-1.2,1.2)),p:rnd2(clamp(num(m.p)?m.p:0,-0.7,0.7)),l:m.l?1:0,r:null};
  if(Array.isArray(m.r)&&m.r.length===3&&m.r.every(num))out.r=m.r.map(v=>rnd2(clamp(v,-6,6)));
  if(role==='mute'&&num(m.pg))out.pg=clamp(Math.round(m.pg),0,63);   /* SPEC B11b page-flip counter */
  return out;
}
// what a recipient with role r gets (R4a: Blind sees no body language at all)
function poseFor(r,pkt){if(!r||!pkt||r==='blind'||r===pkt.from)return null;return pkt;}
if(typeof module!=='undefined')module.exports={SENSES,posePacket,poseFor,emoteFor,voiceLinks,callAllowed,RNG,newBomb,startBomb,tickBomb,allSolved,ACT,mkCfg,CAMPAIGN,endlessCfg,fmtTime,ALL_TYPES,TYPE_NAMES,isChaos,genRules,MM};
