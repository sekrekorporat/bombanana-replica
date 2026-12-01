// node tests/core.test.js  – unit tests for the real-game modules (SPEC M1-M16, G1-G4) and senses routing (R4a/R4b/R7)
const assert=require('assert');
const C=require('../core.js');
const Mo=require('../modules.js');
const {solve}=require('./solver.js');
let n=0;const t=(name,fn)=>{fn();n++;console.log('ok -',name);};
const NORMAL=Mo.NORMAL_TYPES,CHAOS=Mo.CHAOS_TYPES;
function mkState(cfg,seed){const c=C.mkCfg(cfg);const b=C.newBomb(c,seed);const S={phase:'play',rules:b.rules,mods:b.mods,strikes:0,timeLeft:300,rate:1,cfg:c};C.startBomb(S,1000);return S;}
// run actions like the host does; returns the results
function run(S,m,acts,now){return acts.map(([a,arg])=>{const r=C.ACT[m.type](m,a,arg,S,now||5000);if(r==='solve')m.solved=true;if(r==='strike')S.strikes++;return r;});}

t('M: the 11 normal + 4 MAYDAY + 4 chaos modules of the real game exist',()=>{
  assert.deepStrictEqual(NORMAL.slice().sort(),['buttons','cable','calculator','colorslider','direction','hotbuttons','lock','maze','monkey','morse','piano','rotation','soundboard','switch','symbol']);
  assert.deepStrictEqual(CHAOS.slice().sort(),['alarm','balance','drift','pressure']);
});
t('M16 every normal module is solved by following the manual only (300 seeds each, no strikes)',()=>{
  for(const type of NORMAL)for(let s=1;s<=300;s++){
    const S=mkState({mods:[type,type]},s);
    for(const m of S.mods){const res=run(S,m,solve(m,S));
      assert(res.length>0,type+' seed '+s+' empty plan');
      assert(!res.includes('strike')&&!res.includes(null),type+' seed '+s+' '+res.join(','));
      assert.strictEqual(res[res.length-1],'solve',type+' seed '+s);assert.strictEqual(res.filter(x=>x==='solve').length,1);}
  }
});
t('M1 cable: answer colour present exactly once, 3-4 cables; wrong cut = strike, cut twice = ignored',()=>{
  for(let s=1;s<400;s++){const S=mkState({mods:['cable']},s);const m=S.mods[0];const c=S.rules.cable[m.cables.length][m.light];
    assert(m.cables.length===3||m.cables.length===4);assert.strictEqual(m.cables.filter(x=>x===c).length,1,'seed '+s);}
  const S=mkState({mods:['cable']},3);const m=S.mods[0];const ans=solve(m,S)[0][1];const wrong=ans===0?1:0;
  assert.deepStrictEqual(run(S,m,[['cut',wrong],['cut',wrong]]),['strike',null]);assert.deepStrictEqual(run(S,m,[['cut',ans]]),['solve']);
});
t('M2 calculator: 2-digit sum; wrong entry = strike and entry resets; wrong lookup digit = strike',()=>{
  for(let s=1;s<200;s++){const m=mkState({mods:['calculator']},s).mods[0];assert(m.a+m.b>=10&&m.a+m.b<=99);}
  const S=mkState({mods:['calculator']},4);const m=S.mods[0];const sum=String(m.a+m.b);const bad=(+sum[1]+1)%10;
  assert.deepStrictEqual(run(S,m,[['key',m.keys.indexOf(+sum[0])],['key',m.keys.indexOf(bad)]]),['ok','strike']);assert.strictEqual(m.entry,'');assert.strictEqual(m.stage,1);
  const plan=solve(m,S);run(S,m,plan.slice(0,2));assert.strictEqual(m.stage,2);
  const want=S.rules.calculator[(m.a+m.b)%2?'odd':'even'][m.light];assert.deepStrictEqual(run(S,m,[['key',m.keys.indexOf((want+1)%10)]]),['strike']);
});
t('M3 direction: 4 rounds, table 1-9; a wrong arrow = strike and the rounds start over (real game)',()=>{
  const S=mkState({mods:['direction']},5);const m=S.mods[0];const right=S.rules.direction[m.nums[0]][m.lights[0]];
  const wrong=['up','right','down','left'].find(d=>d!==right);assert.deepStrictEqual(run(S,m,[['arrow',wrong]]),['strike']);assert.strictEqual(m.round,0);
  const pl=solve(m,S);run(S,m,pl.slice(0,2));assert.strictEqual(m.round,2);const r2=S.rules.direction[m.nums[2]][m.lights[2]];run(S,m,[['arrow',['up','right','down','left'].find(d=>d!==r2)]]);assert.strictEqual(m.round,0);
  assert.deepStrictEqual(Object.keys(S.rules.direction).length,9);assert.strictEqual(S.rules.rotation,S.rules.direction);
  assert.deepStrictEqual(run(S,m,solve(m,S)),['ok','ok','ok','solve']);
});
t('M4 color slider: wrong way = strike and slider stays in the middle',()=>{
  const S=mkState({mods:['colorslider']},6);const m=S.mods[0];const w=S.rules.colorslider[m.cols[0]]==='up'?'down':'up';
  assert.deepStrictEqual(run(S,m,[[w,0]]),['strike']);assert.strictEqual(m.pos[0],'mid');
});
t('M5 soundboard: 2 stages, sounding button moves, non-X press = strike',()=>{
  for(let s=1;s<200;s++){const S=mkState({mods:['soundboard']},s);const m=S.mods[0];assert.notStrictEqual(m.snd[0],m.snd[1]);
    for(const st of [0,1]){const k=m.snd[st];const pat=S.rules.soundboard[m.nums[k]][m.cols[k]];const x=pat.filter(Boolean).length;assert(x>=2&&x<=4);}}
  const S=mkState({mods:['soundboard']},8);const m=S.mods[0];const k=m.snd[0];const pat=S.rules.soundboard[m.nums[k]][m.cols[k]];
  assert.deepStrictEqual(run(S,m,[['press',pat.indexOf(false)]]),['strike']);
});
t('M6 symbol: turning moves the pointer, wrong button = strike and back to stage 1',()=>{
  const S=mkState({mods:['symbol']},9);const m=S.mods[0];const p0=m.ptr;run(S,m,[['turn',0]]);assert.strictEqual(m.ptr,(p0+1)%4);
  const plan=solve(m,S);run(S,m,plan.slice(0,2));assert.strictEqual(m.stage,2);
  const want=S.rules.symbol[m.syms[m.snd[2]]][2];assert.deepStrictEqual(run(S,m,[['press',m.btns.findIndex(c=>c!==want)]]),['strike']);assert.strictEqual(m.stage,0);
});
t('M7 piano: wrong note = strike, the 4-note input restarts, stage kept',()=>{
  const S=mkState({mods:['piano']},10);const m=S.mods[0];const plan=solve(m,S);run(S,m,plan.slice(0,5));assert.strictEqual(m.stage,1);assert.strictEqual(m.input,1);
  const want=S.rules.piano[m.nums[1]][m.lights[1]][1];assert.deepStrictEqual(run(S,m,[['key',m.orders[1].findIndex(x=>x!==want)]]),['strike']);
  assert.strictEqual(m.stage,1);assert.strictEqual(m.input,0);
});
t('M8 monkey-says: stage k replays answers 1..k; wrong = strike, completed stages kept',()=>{
  const S=mkState({mods:['monkey']},11);const m=S.mods[0];const plan=solve(m,S);assert.strictEqual(plan.length,10);
  run(S,m,plan.slice(0,3));assert.strictEqual(m.stage,2);
  const ans=[0,1,2,3].map(k=>S.rules.monkey[k+1][m.cols[m.hot[k]]]);
  assert.deepStrictEqual(run(S,m,[['press',m.cols.findIndex(c=>c!==ans[0])]]),['strike']);assert.strictEqual(m.stage,2);
});
t('M9 morse: patterns distinct, wrong ENTER = strike; loop visits all 4 boxes',()=>{
  for(let s=1;s<100;s++){const R=C.genRules(C.RNG(s)).morse;assert.strictEqual(new Set(Object.values(R)).size,10);}
  const S=mkState({mods:['morse']},12);const m=S.mods[0];assert.deepStrictEqual(run(S,m,[['enter',0]]),['strike']);
  const seen=new Set();for(let tt=0;tt<120000;tt+=50)seen.add(Mo.morseAt(m,S,tt).pos);assert.deepStrictEqual([...seen].sort(),[0,1,2,3]);
});
t('M10 maze: goal reachable, wall = strike and the dot goes back to the start (real game)',()=>{
  {const S0=mkState({mods:['maze']},3);assert(S0.rules.maze.mazes.every(c=>c.length===30));assert(S0.mods[0].me<30&&S0.mods[0].goal<30);}   // 6x5 grid
  for(let s=1;s<300;s++){const S=mkState({mods:['maze']},s);const m=S.mods[0];assert(solve(m,S).length>=5,'seed '+s);}
  const S=mkState({mods:['maze']},13);const m=S.mods[0];const cells=S.rules.maze.mazes[m.mz];
  const D={up:1,right:2,down:4,left:8};const blocked=Object.keys(D).find(d=>!(cells[m.me]&D[d]));const before=m.me;
  assert.deepStrictEqual(run(S,m,[['move',blocked]]),['strike']);assert.strictEqual(m.me,before);
  const p2=solve(m,S);run(S,m,p2.slice(0,2));const c2=S.rules.maze.mazes[m.mz];const bl=Object.keys(D).find(d=>!(c2[m.me]&D[d]));if(bl){run(S,m,[['move',bl]]);assert.strictEqual(m.me,m.start);}
});
t('M11 switch: exactly one manual table matches the lights; wrong ENTER = strike',()=>{
  for(let s=1;s<300;s++){const S=mkState({mods:['switch']},s);const m=S.mods[0];
    assert.strictEqual(S.rules.switch.tables.filter(t=>t.seq.join()===m.lights.join()).length,1);}
  const S=mkState({mods:['switch']},14);const m=S.mods[0];const plan=solve(m,S);
  const flip=plan.find(x=>x[0]==='flip');if(flip){assert.deepStrictEqual(run(S,m,[['enter',0]]),['strike']);}
  else{run(S,m,[['flip',0]]);assert.deepStrictEqual(run(S,m,[['enter',0]]),['strike']);}
});
t('M17 MAYDAY: Buttons finishes when every screen hits its lamp target; Hot Buttons wrong = strike; Rotation/Lock wrong ENTER = strike',()=>{
  let S=mkState({mods:['buttons']},21),m=S.mods[0];const pl=solve(m,S);assert(pl.length>0);const res=run(S,m,pl);assert.strictEqual(res[res.length-1],'solve');assert(!res.slice(0,-1).includes('solve'));
  S=mkState({mods:['hotbuttons']},22);m=S.mods[0];const want=S.rules.hotbuttons[m.digits[0]][m.cols[0][m.hots[0]]];assert.deepStrictEqual(run(S,m,[['press',m.cols[0].findIndex(c=>c!==want)]]),['strike']);assert.strictEqual(m.stage,0);
  assert.deepStrictEqual(run(S,m,[['press',m.cols[0].indexOf(want)]]),['ok']);assert.strictEqual(m.stage,1);assert.strictEqual(solve(m,S).length,3);   // four stages, digits 1-9 (real manual page)
  const w1=S.rules.hotbuttons[m.digits[1]][m.cols[1][m.hots[1]]];run(S,m,[['press',m.cols[1].findIndex(c=>c!==w1)]]);assert.strictEqual(m.stage,0);assert.strictEqual(Object.keys(S.rules.hotbuttons).length,9);   // a mistake resets the stages
  S=mkState({mods:['lock']},24);m=S.mods[0];assert.deepStrictEqual(m.vals,[1,1,1,1]);for(let i=0;i<9;i++)run(S,m,[['inc',0]]);assert.strictEqual(m.vals[0],1);assert(Object.values(S.rules.lock).every(o=>Object.values(o).every(v=>v>=1&&v<=9)));   // rings 1..9, wrap 9->1
  S=mkState({mods:['rotation']},25);m=S.mods[0];const rp=solve(m,S);assert.strictEqual(rp.filter(x=>x[0]==='enter').length,2);const rr=run(S,m,rp);assert.strictEqual(rr[rr.length-1],'solve');assert.strictEqual(rr.filter(x=>x==='solve').length,1);   // 2 stages
  S=mkState({mods:['buttons']},23);m=S.mods[0];assert.strictEqual(m.lamps.length,4);assert.deepStrictEqual(m.vals,[0,0,0,0]);
  for(const ty of ['rotation','lock'])for(let s=1;s<60;s++){S=mkState({mods:[ty]},s);m=S.mods[0];const p=solve(m,S);if(p[0][0]!=='enter'){assert.deepStrictEqual(run(S,m,[['enter',0]]),['strike']);break;}}
});
t('M12 pressure: rises, press lowers, full = strike and resets',()=>{
  const S=mkState({mods:['cable','pressure']},15);const m=S.mods.find(x=>x.type==='pressure');const P=Mo.MODS.pressure;
  assert(P.level(m,1000)===0&&P.level(m,20000)>0.4);assert.deepStrictEqual(run(S,m,[['press',0]],20000),['ok']);assert(P.level(m,20000)<0.3);
  assert.strictEqual(P.tick(m,S,20000+60000),'strike');assert(P.level(m,80000)<0.5);
});
t('M13 slider: drifts to red, pull resets, red end = strike',()=>{
  const S=mkState({mods:['cable','drift']},16);const m=S.mods.find(x=>x.type==='drift');const D=Mo.MODS.drift;
  assert.strictEqual(D.tick(m,S,10000),null);run(S,m,[['pull',0]],20000);assert.strictEqual(D.level(m,20000),0);assert.strictEqual(D.tick(m,S,20000+40000),'strike');
});
t('M14 alarm: rings 1-3 buttons, pressing all clears; 10 s timeout = strike',()=>{
  const S=mkState({mods:['cable','alarm']},17);const m=S.mods.find(x=>x.type==='alarm');const A=Mo.MODS.alarm;
  assert.strictEqual(A.tick(m,S,2000),null);assert.strictEqual(A.tick(m,S,1000+40000),'ok');assert(m.ring.length>=1&&m.ring.length<=3);
  const ring=m.ring.slice();assert.strictEqual(run(S,m,[['press',[0,1,2,3,4,5,6,7,8].find(i=>!ring.includes(i))]],41500)[0],null);
  run(S,m,ring.map(i=>['press',i]),42000);assert.strictEqual(m.ring.length,0);
  m.next=0;A.tick(m,S,50000);assert(m.ring.length>0);assert.strictEqual(A.tick(m,S,50000+10500),'strike');assert.strictEqual(m.ring.length,0);
});
t('M15 balance: drifts, nudges move it, edge = strike and recentres',()=>{
  const S=mkState({mods:['cable','balance']},18);const m=S.mods.find(x=>x.type==='balance');const B=Mo.MODS.balance;
  assert.strictEqual(B.pos(m,1000),0);const x1=B.pos(m,5000);assert(x1!==0);run(S,m,[[x1>0?'left':'right',0]],5000);assert(Math.abs(B.pos(m,5000))<Math.abs(x1)+0.31);
  assert.strictEqual(B.tick(m,S,5000+60000),'strike');assert.strictEqual(B.pos(m,65000),0);
});
t('G2 bomb is won when every NORMAL module is solved (chaos never solves)',()=>{
  const S=mkState({mods:['cable','pressure','alarm']},19);assert.strictEqual(C.allSolved(S),false);
  const m=S.mods.find(x=>x.type==='cable');run(S,m,solve(m,S));assert.strictEqual(C.allSolved(S),true);
});
t('G4 campaign: 30 levels, every module type appears, each level has a normal module, outage in later levels',()=>{
  assert.strictEqual(C.CAMPAIGN.length,30);const used=new Set();
  for(const L of C.CAMPAIGN){assert(L.mods.some(x=>!C.isChaos(x)),L.name);L.mods.forEach(x=>{assert(Mo.MODS[x],x);used.add(x);});}
  assert.strictEqual(used.size,19);assert(C.CAMPAIGN.slice(18).some(L=>L.haz&&L.haz.outage));
  const b=C.newBomb(C.mkCfg(C.CAMPAIGN[29]),5);assert.strictEqual(b.mods.length,C.CAMPAIGN[29].mods.length);
});
t('G4 custom/endless: chaos-only selection still gets a normal module; endless grows',()=>{
  const b=C.newBomb(C.mkCfg({count:2,types:['pressure']}),3);assert(b.mods.some(m=>!m.chaos));
  assert(C.endlessCfg(8).count>C.endlessCfg(1).count);
});
// fake canvas: records nothing, lets draw() run in node to collect hit regions
const fakeCtx=new Proxy({},{get:(o,k)=>k in o?o[k]:(k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});
t('V4 every solver action has a clickable region; region centres hit their own region (both roles)',()=>{
  for(const type of NORMAL.concat(CHAOS))for(let s=1;s<=40;s++){
    const S=mkState({mods:[type==='pressure'||C.isChaos(type)?'cable':type,type]},s);const m=S.mods.find(x=>x.type===type);
    for(const role of ['blind','deaf']){
      const regs=Mo.drawModule(fakeCtx,m,role,S,3000,{});
      for(const r of regs){const [x,y]=Mo.regionCenter(r);const h=Mo.hitTest(regs,x,y);assert(h&&h.id===r.id,type+' '+r.id+' centre hits '+(h&&h.id));}
      if(!m.chaos)for(const [a,arg] of solve(m,S))assert(regs.some(r=>r.a===a&&String(r.arg)===String(arg)),type+' no region for '+a+' '+arg);
    }
  }
});
// ---- R4a/R4b/R7: senses routing ----
t('R4a gestures: everyone may send, only Mute and Deaf may see',()=>{
  for(const r of ['blind','mute','deaf'])assert.strictEqual(C.SENSES.canSendGesture(r),true,r);
  assert.strictEqual(C.SENSES.canSeeGesture('blind'),false);
  assert.strictEqual(C.SENSES.canSeeGesture('mute'),true);
  assert.strictEqual(C.SENSES.canSeeGesture('deaf'),true);
});
t('R4a/R4b host emote delivery per recipient role',()=>{
  const fx={t:'fx',k:'emote',from:'mute',e:'n3',target:null,now:1};
  assert.strictEqual(C.emoteFor('blind',fx),null,'blind gets nothing');
  assert.deepStrictEqual(C.emoteFor('deaf',fx),fx);assert.deepStrictEqual(C.emoteFor('mute',fx),fx);
  const ban={t:'fx',k:'emote',from:'deaf',e:'banana',target:'blind',now:2};
  assert.deepStrictEqual(C.emoteFor('blind',ban),{t:'fx',k:'felt',e:'banana',now:2},'felt only, no sender');
  const slap={t:'fx',k:'emote',from:'mute',e:'slap',target:'blind',now:3};
  assert.deepStrictEqual(C.emoteFor('blind',slap),{t:'fx',k:'felt',e:'slap',now:3});
  assert.strictEqual(C.emoteFor('blind',{t:'fx',k:'emote',from:'mute',e:'slap',target:'deaf',now:4}),null,'slap at someone else unseen');
  assert.strictEqual(C.emoteFor('blind',{t:'fx',k:'emote',from:'mute',e:'wave',target:'blind',now:4}),null,'only banana/slap are felt');
  assert.strictEqual(C.emoteFor(null,fx),null,'no role, no gestures');
});
t('R7/A3 voice: Blind talks+hears, Mute hears only, Deaf talks and hears only muffled',()=>{
  const V=C.SENSES;
  assert.deepStrictEqual(['blind','mute','deaf'].map(V.canSpeak),[true,false,true]);
  assert.deepStrictEqual(['blind','mute','deaf'].map(V.canHear),[true,true,true]);
  assert.deepStrictEqual(['blind','mute','deaf'].map(V.hearsClearly),[true,true,false]);
});
t('R7a/A3 voice links: Blind->Mute, Blind->Deaf, Deaf->Blind, Deaf->Mute; Mute never sends',()=>{
  const L=C.voiceLinks([{id:'a',role:'mute'},{id:'b',role:'blind'},{id:'c',role:'deaf'}]);
  const k=L.map(x=>x.from+'>'+x.to).sort();
  assert.deepStrictEqual(k,['b>a','b>c','c>a','c>b']);
  assert(!L.some(x=>x.from==='a'),'mute never sends');
  assert.deepStrictEqual(C.voiceLinks([{id:'a',role:'mute'},{id:'b',role:null}]),[],'unassigned roles get nothing');
  assert.deepStrictEqual(C.voiceLinks([]),[]);
});
t('R7a callAllowed: listener accepts only listed links',()=>{
  const L=[{from:'b',to:'a'},{from:'b',to:'c'},{from:'c',to:'a'},{from:'c',to:'b'}];
  assert.strictEqual(C.callAllowed(L,'c','b','blind'),true);
  assert.strictEqual(C.callAllowed(L,'b','c','deaf'),true,'deaf accepts Blind (muffled on its side)');
  assert.strictEqual(C.callAllowed(L,'a','b','blind'),false,'mute forging a call');
  assert.strictEqual(C.callAllowed(L,'a','c','deaf'),false,'mute forging a call to deaf');
  assert.strictEqual(C.callAllowed(null,'c','b','blind'),false,'no game, no voice');
});
const G=require('../gestures.js');
t('G3D1 every wheel gesture has a body pose (right arm moves away from rest) and ends after DUR',()=>{
  for(const e of ['yes','no','you','wait','again','what','rude','wave','up','down','left','right','banana','slap','n1','n10']){
    const p=G.gesturePose(e,0.8);assert(p,e);
    const moved=['sx','sz','el'].some(k=>Math.abs(p.R[k]-G.REST[k])>0.2||Math.abs(p.L[k]-G.REST[k])>0.2);assert(moved,e+' moves an arm');
    assert.strictEqual(G.gesturePose(e,G.DUR+0.01),null,e+' finishes');
  }
  assert.strictEqual(G.gesturePose('nonsense',0.5),null);
});
t('G3D2 hand shapes: 👍/👎 thumb only, 🫵/arrows index only, 🖕 middle only, 👋 open',()=>{
  const f=e=>G.gesturePose(e,0.8);
  assert.deepStrictEqual(f('yes').R.f,[0,1,1,1,1]);assert.deepStrictEqual(f('no').R.f,[0,1,1,1,1]);
  for(const e of ['you','up','down','right','wait'])assert.deepStrictEqual(f(e).R.f,[1,0,1,1,1],e);
  assert.deepStrictEqual(f('left').L.f,[1,0,1,1,1]);
  assert.deepStrictEqual(f('rude').R.f,[1,1,0,1,1]);assert.strictEqual(G.extended(f('wave').R.f),5);
  assert(G.armDir(f('yes').R.sx,f('yes').R.sz)[2]>0.5,'👍 arm raised forward');
  assert(G.armDir(f('up').R.sx,f('up').R.sz)[1]>0.8,'⬆️ arm points up');assert(G.armDir(f('down').R.sx,f('down').R.sz)[1]<-0.8,'⬇️ arm points down');
  assert(G.armDir(f('right').R.sx,f('right').R.sz)[0]>0.9,'➡️ arm sideways (side applied by the rig)');
});
t('G3D3 numbers 1–10 are finger counts (two hands for 6–10)',()=>{
  for(let n=1;n<=10;n++){const p=G.gesturePose('n'+n,0.5);const c=G.extended(p.R.f)+(n>5?G.extended(p.L.f):0);assert.strictEqual(c,n,'n'+n);assert.strictEqual(p.count,n);}
});
t('G3D4 aimArm inverts armDir (arm reaches where it is told)',()=>{
  for(const d of [[0,0,1],[0.5,0.2,0.8],[-0.7,-0.3,0.6],[0.1,0.9,0.3]]){const a=G.aimArm(d);const v=G.armDir(a.sx,a.sz);const l=Math.hypot(...d);
    d.forEach((x,i)=>assert(Math.abs(v[i]-x/l)<1e-6,JSON.stringify([d,v])));}
});
t('P1–P3 pose packets: clamped, rounded, never forwarded to Blind or back to the sender',()=>{
  const p=C.posePacket('mute',{y:5,p:-0.123456,l:1,r:[0.11111,9,-9],evil:'x'});
  assert.deepStrictEqual(p,{t:'pose',from:'mute',y:1.2,p:-0.12,l:1,r:[0.11,6,-6]});
  assert.strictEqual(C.posePacket('deaf',{r:'nope'}).r,null);assert.strictEqual(C.posePacket(null,{}),null);
  assert.strictEqual(C.poseFor('blind',p),null,'Blind never gets body language');
  assert.strictEqual(C.poseFor('mute',p),null,'not echoed to the sender');assert.deepStrictEqual(C.poseFor('deaf',p),p);
  assert(JSON.stringify(p).length<90,'small message');
});
console.log(n+' tests passed');
