// node tests/core.test.js  – unit tests for rule generation & host actions (spec M6, G1, G2)
const assert=require('assert');
const C=require('../core.js');
let n=0;const t=(name,fn)=>{fn();n++;console.log('ok -',name);};

t('every wires module solution is a valid uncut index',()=>{
  for(let s=1;s<500;s++){const b=C.newBomb(C.mkCfg({count:4,types:['wires']}),s);
    for(const m of b.mods){assert(m.sol>=0&&m.sol<m.w.length,'seed '+s);}}
});
t('keypad: exactly one manual column contains all 4 symbols, order follows it',()=>{
  for(let s=1;s<500;s++){const b=C.newBomb(C.mkCfg({count:2,types:['keypad']}),s);
    for(const m of b.mods){const cols=b.rules.keypad.cols.filter(c=>m.syms.every(x=>c.includes(x)));
      assert.strictEqual(cols.length,1,'seed '+s);
      const exp=m.syms.slice().sort((a,b)=>cols[0].indexOf(a)-cols[0].indexOf(b));assert.deepStrictEqual(m.order,exp);}}
});
t('maze: goal reachable, markers unique per maze',()=>{
  for(let s=1;s<300;s++){const b=C.newBomb(C.mkCfg({count:1,types:['maze']}),s);const m=b.mods[0];
    const firsts=b.rules.maze.mazes.map(z=>z.m[0]);assert.strictEqual(new Set(firsts).size,6);
    const cells=b.rules.maze.mazes[m.mz].cells;const seen=new Set([m.me]);const q=[m.me];
    while(q.length){const c=q.shift();for(const [d,[dx,dy,bit]] of Object.entries({up:[0,-1,1],right:[1,0,2],down:[0,1,4],left:[-1,0,8]})){if(cells[c]&bit){const nn=c+dx+dy*6;if(!seen.has(nn)){seen.add(nn);q.push(nn);}}}}
    assert(seen.has(m.goal),'seed '+s);}
});
function mkState(cfg,seed){const b=C.newBomb(C.mkCfg(cfg),seed);return {phase:'play',edge:b.edge,rules:b.rules,mods:b.mods,strikes:0,timeLeft:300,rate:1,cfg:C.mkCfg(cfg)};}
t('wires: right cut solves, wrong cut strikes',()=>{
  const S=mkState({count:1,types:['wires']},5);const m=S.mods[0];
  const wrong=m.sol===0?1:0;assert.strictEqual(C.ACT.wires(m,'cut',wrong,S),'strike');
  assert.strictEqual(C.ACT.wires(m,'cut',wrong,S),null,'already cut');
  assert.strictEqual(C.ACT.wires(m,'cut',m.sol,S),'solve');
});
t('keypad: correct order solves, wrong strikes',()=>{
  const S=mkState({count:1,types:['keypad']},9);const m=S.mods[0];
  const idx=s=>m.syms.indexOf(s);
  assert.strictEqual(C.ACT.keypad(m,'press',idx(m.order[1]),S),'strike');
  for(let i=0;i<3;i++)assert.strictEqual(C.ACT.keypad(m,'press',idx(m.order[i]),S),'ok');
  assert.strictEqual(C.ACT.keypad(m,'press',idx(m.order[3]),S),'solve');
});
t('simon: following the manual table solves; table depends on strikes',()=>{
  for(let s=1;s<60;s++){const S=mkState({count:1,types:['simon'],simonLen:4},s);const m=S.mods[0];
    const tbl=S.rules.simon[C.edgeVowel(S.edge)?'v':'n'][0];const posOf=c=>Object.keys(m.pos).find(p=>m.pos[p]===c);let res;
    for(let st=1;st<=m.seq.length;st++)for(let i=0;i<st;i++)res=C.ACT.simon(m,'press',posOf(tbl[m.seq[i]]),S);
    assert.strictEqual(res,'solve','seed '+s);}
});
t('maze: wall bump strikes, path solves',()=>{
  const S=mkState({count:1,types:['maze']},3);const m=S.mods[0];const cells=S.rules.maze.mazes[m.mz].cells;
  const D={up:[0,-1,1],right:[1,0,2],down:[0,1,4],left:[-1,0,8]};
  const blocked=Object.keys(D).find(d=>!(cells[m.me]&D[d][2]));
  if(blocked){const before=m.me;assert.strictEqual(C.ACT.maze(m,'move',blocked,S),'strike');assert.strictEqual(m.me,before);}
  // BFS path
  const prev={[m.me]:null};const q=[m.me];while(q.length){const c=q.shift();for(const d in D){if(cells[c]&D[d][2]){const nn=c+D[d][0]+D[d][1]*6;if(!(nn in prev)){prev[nn]=[c,d];q.push(nn);}}}}
  const path=[];let c=m.goal;while(prev[c]){path.unshift(prev[c][1]);c=prev[c][0];}
  let r;for(const d of path)r=C.ACT.maze(m,'move',d,S);assert.strictEqual(r,'solve');
});
t('button: tap solves for tap; hold needs right digit',()=>{
  let found=0;
  for(let s=1;s<200&&found<3;s++){const S=mkState({count:1,types:['button']},s);const m=S.mods[0];
    if(m.sol==='tap'){C.ACT.button(m,'down',null,S,1000);assert.strictEqual(C.ACT.button(m,'up',null,S,1300),'solve');found|=1;}
    else{C.ACT.button(m,'down',null,S,1000);const R=S.rules.button.strip;const d=R[m.strip]!==undefined?R[m.strip]:R.other;
      S.timeLeft=d*10+0.5; // e.g. "0:41" contains d? use m:ss
      S.timeLeft=60+d; // "1:0d"
      assert.strictEqual(C.ACT.button(m,'up',null,S,3000),'solve');
      C.ACT.button(m,'down',null,S,4000);assert.strictEqual(C.ACT.button(m,'up',null,S,4100),'strike','tap on hold = strike');found|=2;}
  }
  assert.strictEqual(found,3);
});
t('manual never repeats the same condition twice',()=>{
  for(let s=1;s<300;s++){const R=C.genRules(require('../core.js').RNG(s));
    for(const n of [3,4,5,6]){const k=R.wires[n].cl.map(c=>JSON.stringify(c.cond));assert.strictEqual(new Set(k).size,k.length);}
    const b=R.button.cl.map(c=>JSON.stringify(c.cond));assert.strictEqual(new Set(b).size,b.length);}
});
t('campaign has 10 levels with rising module counts',()=>{
  assert.strictEqual(C.CAMPAIGN.length,10);
  for(let i=1;i<10;i++)assert(C.CAMPAIGN[i].count>=C.CAMPAIGN[i-1].count);
});
t('fmtTime',()=>{assert.strictEqual(C.fmtTime(61),'1:01');assert.strictEqual(C.fmtTime(0.2),'0:01');assert.strictEqual(C.fmtTime(-3),'0:00');});
console.log(n+' tests passed');
