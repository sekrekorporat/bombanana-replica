'use strict';
/* BOMBANANA fan replica - the real game's modules (researched from bombanana.cc, Dec 2026).
   Each module: rules(r) -> manual table, gen(r,R,cfg) -> state, act(m,a,arg,S,now) -> 'strike'|'solve'|'ok'|null,
   optional start(m,now) / tick(m,S,now) (chaos + timed), draw(P,m,S,now,loc) paints a 512x512 face and registers hit regions,
   manual(S) -> HTML for the Mute, answer(m,S) -> short text. Original code; no assets from the real game. */

const PAL={red:'#e53935',blue:'#1e63d6',yellow:'#fdd835',green:'#2e9e44',white:'#f4f4f4',black:'#1b1b1b',purple:'#8e44ad',orange:'#fb8c00',grey:'#9aa0a6'};
const CBL={red:'R',blue:'B',yellow:'Y',green:'G',white:'W',black:'K',purple:'P',orange:'O'};
const LIGHTS4=['red','green','blue','yellow'];
const CABLE_COLS=['red','blue','yellow','green','white','black'];
const SLIDER_COLS=['red','blue','yellow','green','white','purple'];
const SYMBOL_BTN=['red','green','yellow'];
const PIANO_LIGHTS=['yellow','green','red','blue'];
const NOTES=['C','D','E','F','G','A','B'];
const SWITCH_LIGHTS=['red','yellow','green','blue'];
const ARROWS=['up','right','down','left'];
const ARROW_CH={up:'⬆️',right:'➡️',down:'⬇️',left:'⬅️'};
const SYMBOLS=['star','starO','hour','hourR','slash','ring','tri','triO','moon','cross'];
const SYMBOL_NAMES={star:'filled star',starO:'hollow star',hour:'sharp hourglass',hourR:'round hourglass',slash:'slashed circle',ring:'ring in circle',tri:'filled triangle',triO:'hollow triangle',moon:'moon',cross:'plus'};
const MAZE_DIRS={up:[0,-1,1],right:[1,0,2],down:[0,1,4],left:[-1,0,8]};
const BRAILLE={1:[1],2:[1,2],3:[1,4],4:[1,4,5],5:[1,5],6:[1,2,4],7:[1,2,4,5],8:[1,2,5],9:[2,4],0:[2,4,5]};
const MORSE_UNIT=200;
const ORDN=['1st','2nd','3rd','4th'];

function swatch(c){return `<span class="cw" style="--c:${PAL[c]||'#999'}">${c}</span>`;}
function permOf(r,arr){return r.shuffle(arr);}

/* ---------- maze cells (perfect maze + a few loops), bit 1=up 2=right 4=down 8=left open ---------- */
function mazeCells(r){
  const N=6,H=5,cells=new Array(N*H).fill(0),seen=new Array(N*H).fill(false);   // 6 columns x 5 rows, like the real module
  const D=[[0,-1,1,4],[1,0,2,8],[0,1,4,1],[-1,0,8,2]];
  const st=[r.int(0,N*H-1)];seen[st[0]]=true;
  while(st.length){
    const c=st[st.length-1],x=c%N,y=(c/N)|0;
    const o=D.filter(([dx,dy])=>{const nx=x+dx,ny=y+dy;return nx>=0&&ny>=0&&nx<N&&ny<H&&!seen[ny*N+nx];});
    if(!o.length){st.pop();continue;}
    const [dx,dy,b,ob]=r.pick(o);const n=(y+dy)*N+x+dx;cells[c]|=b;cells[n]|=ob;seen[n]=true;st.push(n);
  }
  for(let k=0;k<3;k++){const x=r.int(0,4),y=r.int(0,H-1),c=y*N+x;cells[c]|=2;cells[c+1]|=8;}
  return cells;
}
function morseDur(p){let u=0;for(let i=0;i<p.length;i++)u+=(p[i]==='-'?3:1)+(i<p.length-1?1:0);return u;}
/* where the Morse loop is at time t (ms since t0): {pos, on} ; each box's code plays twice, 7-unit gaps */
function morseAt(m,S,t){
  const pats=m.target.map(d=>S.rules.morse[d]);
  const slot=pats.map(p=>2*(morseDur(p)+7));const cyc=slot.reduce((a,b)=>a+b,0);
  let u=Math.floor(Math.max(0,t)/MORSE_UNIT)%cyc,pos=0;
  while(u>=slot[pos]){u-=slot[pos];pos++;}
  const p=pats[pos],one=morseDur(p)+7;u%=one;let on=false,k=0;
  for(let i=0;i<p.length;i++){const len=p[i]==='-'?3:1;if(u>=k&&u<k+len){on=true;break;}k+=len+1;}
  return {pos,on,sym:on?(p[Math.min(p.length-1,(()=>{let kk=0;for(let i=0;i<p.length;i++){const len=p[i]==='-'?3:1;if(u>=kk&&u<kk+len)return i;kk+=len+1;}return 0;})())]):null};
}
function switchCond(c,m,i){
  const n=m.nums[i];const under=col=>m.nums[m.lights.indexOf(col)];
  switch(c.k){case 'odd':return n%2===1;case 'even':return n%2===0;case 'in':return c.l.includes(n);
    case 'gt5':return n>5;case 'lt5':return n<5;case 'gtL':return n>under(c.c);case 'ltL':return n<under(c.c);}
  return false;
}
function switchCondText(c){
  switch(c.k){case 'odd':return 'odd';case 'even':return 'even';case 'in':return 'is '+c.l.join(', ');case 'gt5':return '&gt; 5';case 'lt5':return '&lt; 5';
    case 'gtL':return '&gt; number under '+swatch(c.c)+' light';case 'ltL':return '&lt; number under '+swatch(c.c)+' light';}return '?';
}
function switchWant(m,S){
  const T=S.rules.switch.tables[m.table];
  return [0,1,2,3].map(i=>{const col=T.cols[i];for(const row of col.rows)if(switchCond(row.c,m,i))return row.d;return col.other;});
}
/* chaos helpers: value p(t)=p0+rate*(t-t0) */
const lin=(m,now)=>m.p0+m.rate*Math.max(0,now-m.t0)/1000;

const MODS={
/* ================= EASY ================= */
cable:{name:'Cable',diff:'easy',
  rules(r){const o={};for(const n of [3,4]){o[n]={};for(const L of LIGHTS4)o[n][L]=r.pick(CABLE_COLS);}return o;},
  gen(r,R){const n=r.int(3,4),light=r.pick(LIGHTS4),ans=R.cable[n][light],at=r.int(0,n-1);
    const others=CABLE_COLS.filter(c=>c!==ans);const cables=[];for(let i=0;i<n;i++)cables.push(i===at?ans:r.pick(others));
    return {cables,light,cut:cables.map(()=>false)};},
  act(m,a,arg,S){if(a!=='cut')return null;const i=+arg;if(!(i>=0&&i<m.cables.length)||m.cut[i])return null;m.cut[i]=true;
    return m.cables[i]===S.rules.cable[m.cables.length][m.light]?'solve':'strike';},
  answer(m,S){const c=S.rules.cable[m.cables.length][m.light];return 'cut the '+c+' cable (#'+(m.cables.indexOf(c)+1)+')';},
  draw(P,m){const n=m.cables.length;
    P.light(440,70,26,m.light,true);
    for(let i=0;i<n;i++){const yy=n===3?170+i*110:140+i*95;
      P.rect(40,yy-16,26,32,{fill:'#777'});P.rect(400,yy-16,26,32,{fill:'#777'});
      P.cable(66,yy,400,yy,m.cables[i],m.cut[i]);
      P.hit('c'+i,'rect',[66,yy-34,334,68],'cut',i);}
  },
  manual(S){const R=S.rules.cable;
    return `<h3>✂️ Cable</h3><p>Count the connected cables (3 or 4) and read the light beside them. Cut the ONE cable of the colour in the cell. The light is only a clue.</p>
    <table class="stbl"><tr><th>cables \\ light</th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${[3,4].map(n=>`<tr><td>${'〰️'.repeat(n)} ${n}</td>${LIGHTS4.map(L=>'<td>✂️ '+swatch(R[n][L])+'</td>').join('')}</tr>`).join('')}</table>`;}
},
calculator:{name:'Calculator',diff:'easy',
  rules(r){const o={even:{},odd:{}};for(const k of ['even','odd'])for(const L of LIGHTS4)o[k][L]=r.int(0,9);return o;},
  gen(r){const a=r.int(10,79),b=r.int(2,19);return {a,b,keys:r.shuffle([0,1,2,3,4,5,6,7,8,9]),light:r.pick(LIGHTS4),stage:1,entry:''};},
  act(m,a,arg,S){if(a!=='key')return null;const i=+arg;if(!(i>=0&&i<10))return null;const d=m.keys[i];
    if(m.stage===1){m.entry+=String(d);const want=String(m.a+m.b);if(m.entry.length<want.length)return 'ok';
      if(m.entry===want){m.stage=2;m.entry='';return 'ok';}m.entry='';return 'strike';}
    const want=S.rules.calculator[(m.a+m.b)%2?'odd':'even'][m.light];return d===want?'solve':'strike';},
  answer(m,S){return 'type '+(m.a+m.b)+', then press '+S.rules.calculator[(m.a+m.b)%2?'odd':'even'][m.light];},
  draw(P,m){
    P.screen(60,40,330,90,m.stage===1?(m.a+' + '+m.b+(m.entry?'  = '+m.entry:'')):'✓ '+(m.a+m.b));
    P.light(445,85,24,m.light,m.stage===2);
    P.stages(20,240,2,m.stage-1+(m.solved?1:0),'v');
    for(let i=0;i<10;i++){const x=80+(i%5)*80,y=190+Math.floor(i/5)*130;P.rect(x,y,64,100,{fill:'#d9d9d9',r:10});P.braille(x+32,y+50,m.keys[i]);P.hit('k'+i,'rect',[x,y,64,100],'key',i);}
  },
  manual(S){const R=S.rules.calculator;
    return `<h3>🧮 Calculator</h3><p><b>Stage 1:</b> the Deaf monkey reads the sum on the screen; the Blind monkey types the result with the Braille keys. A light turns on.</p>
    <p><b>Stage 2:</b> is the result even or odd? Row = even/odd, column = light colour → press that digit.</p>
    <table class="stbl"><tr><th></th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${['even','odd'].map(k=>`<tr><td>${k}</td>${LIGHTS4.map(L=>'<td><b>'+R[k][L]+'</b></td>').join('')}</tr>`).join('')}</table>`;}
},
direction:{name:'Direction',diff:'easy',
  rules(r){const o={};for(let n=1;n<=9;n++){o[n]={};for(const L of LIGHTS4)o[n][L]=r.pick(ARROWS);}return o;},
  gen(r){const nums=[],lights=[];for(let i=0;i<4;i++){nums.push(r.int(1,9));lights.push(r.pick(LIGHTS4));}return {nums,lights,round:0};},
  act(m,a,arg,S){if(a!=='arrow'||!ARROWS.includes(arg))return null;const k=m.round;
    if(arg===S.rules.direction[m.nums[k]][m.lights[k]]){m.round++;return m.round>=4?'solve':'ok';}m.round=0;return 'strike';},   // real game: a wrong arrow resets the finished rounds
  answer(m,S){return [0,1,2,3].slice(m.round).map(k=>S.rules.direction[m.nums[k]][m.lights[k]]).join(', ');},
  draw(P,m){const k=Math.min(3,m.round);
    P.stages(24,330,4,m.round,'v');P.light(450,62,24,m.lights[k],!m.solved);
    P.rect(196,196,120,120,{fill:'#cfcfcf',r:14});if(!m.solved)P.braille(256,256,m.nums[k],1.2);
    const A={up:[256,110],down:[256,402],left:[110,256],right:[402,256]};
    for(const d of ARROWS){const [x,y]=A[d];P.arrow(x,y,58,d);P.hit(d,'circle',[x,y,62],'arrow',d);}
  },
  manual(S){const R=S.rules.direction;
    return `<h3>🧭 Direction</h3><p>The Blind monkey reads the Braille number in the middle; the Deaf monkey reads the light. Row = number, column = light → press that arrow. 4 rounds (the left lights fill up from the bottom). A wrong arrow is a strike and starts the rounds over.</p>
    <table class="stbl"><tr><th>#</th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${[1,2,3,4,5,6,7,8,9].map(n=>`<tr><td><b>${n}</b></td>${LIGHTS4.map(L=>'<td>'+ARROW_CH[R[n][L]]+'</td>').join('')}</tr>`).join('')}</table>`;}
},
colorslider:{name:'Color Slider',diff:'easy',
  rules(r){let o;do{o={};for(const c of SLIDER_COLS)o[c]=r.chance(.5)?'up':'down';}while(new Set(Object.values(o)).size<2);return o;},
  gen(r){return {cols:r.shuffle(SLIDER_COLS).slice(0,4),pos:['mid','mid','mid','mid']};},
  act(m,a,arg,S){if(a!=='up'&&a!=='down')return null;const i=+arg;if(!(i>=0&&i<4)||m.pos[i]!=='mid')return null;
    if(S.rules.colorslider[m.cols[i]]===a){m.pos[i]=a;return m.pos.every(p=>p!=='mid')?'solve':'ok';}return 'strike';},
  answer(m,S){return m.cols.map((c,i)=>(i+1)+' '+S.rules.colorslider[c]).join(', ');},
  draw(P,m,S){
    for(let i=0;i<4;i++){const x=78+i*112;P.arrow(x,62,30,'up');P.arrow(x,452,30,'down');
      P.rect(x-9,104,18,304,{fill:'#333',r:9});const y=m.pos[i]==='up'?130:m.pos[i]==='down'?382:256;
      P.rect(x-34,y-22,68,44,{fill:m.cols[i],r:8});
      P.light(x+44,256,11,'green',m.pos[i]!=='mid',true);
      P.hit('u'+i,'circle',[x,62,40],'up',i);P.hit('d'+i,'circle',[x,452,40],'down',i);}
  },
  manual(S){const R=S.rules.colorslider;
    return `<h3>🎚️ Color Slider</h3><p>Each slider has a colour. Move it the way the table says for its colour. The light beside a slider turns green when it is right.</p>
    <table class="stbl"><tr>${SLIDER_COLS.map(c=>'<th>'+swatch(c)+'</th>').join('')}</tr><tr>${SLIDER_COLS.map(c=>'<td>'+ARROW_CH[R[c]]+'</td>').join('')}</tr></table>`;}
},
/* ================= MEDIUM ================= */
soundboard:{name:'Soundboard',diff:'medium',
  rules(r){const o={};for(let n=1;n<=9;n++){o[n]={};for(const c of LIGHTS4){const k=r.int(2,4);const s=r.shuffle([0,1,2,3,4,5,6,7,8]).slice(0,k);o[n][c]=[0,1,2,3,4,5,6,7,8].map(i=>s.includes(i));}}return o;},
  gen(r){const s1=r.int(0,8);let s2;do{s2=r.int(0,8);}while(s2===s1);
    const cols=[];for(let i=0;i<9;i++)cols.push(r.pick(LIGHTS4));return {cols,nums:r.shuffle([1,2,3,4,5,6,7,8,9]),snd:[s1,s2],stage:0,pressed:new Array(9).fill(false)};},
  pattern(m,S){const s=m.snd[Math.min(1,m.stage)];return S.rules.soundboard[m.nums[s]][m.cols[s]];},
  act(m,a,arg,S){if(a!=='press')return null;const i=+arg;if(!(i>=0&&i<9)||m.pressed[i])return null;const pat=MODS.soundboard.pattern(m,S);
    if(!pat[i])return 'strike';m.pressed[i]=true;
    if(pat.every((x,k)=>!x||m.pressed[k])){m.stage++;m.pressed=new Array(9).fill(false);return m.stage>=2?'solve':'ok';}return 'ok';},
  sounding(m){return m.solved?-1:m.snd[Math.min(1,m.stage)];},
  answer(m,S){const p=MODS.soundboard.pattern(m,S);return 'press positions '+p.map((x,i)=>x?i+1:0).filter(Boolean).join(', ');},
  draw(P,m,S,now,loc){P.stages(24,300,2,m.stage,'v');const snd=MODS.soundboard.sounding(m);
    for(let i=0;i<9;i++){const x=112+(i%3)*120,y=60+Math.floor(i/3)*140;
      P.rect(x,y,100,110,{fill:m.cols[i],r:12,lit:m.pressed[i]});P.braille(x+50,y+55,m.nums[i]);
      if(loc&&loc.feel===('b'+i)&&i===snd)P.sound(x+50,y+55,now);
      P.hit('b'+i,'rect',[x,y,100,110],'press',i);}
  },
  manual(S){const R=S.rules.soundboard;
    const mini=p=>'<span class="mini3">'+p.map(x=>`<i class="${x?'x':''}">${x?'✕':''}</i>`).join('')+'</span>';
    return `<h3>🔊 Soundboard</h3><p>One button makes a sound when the Blind monkey touches it. Row = its Braille number, column = its colour (Deaf). The small grid shows which positions to press (✕), in any order. A wrong button = strike. Two stages; the sound moves to another button.</p>
    <table class="stbl sb"><tr><th>#</th>${LIGHTS4.map(c=>'<th>'+swatch(c)+'</th>').join('')}</tr>${[1,2,3,4,5,6,7,8,9].map(n=>`<tr><td><b>${n}</b></td>${LIGHTS4.map(c=>'<td>'+mini(R[n][c])+'</td>').join('')}</tr>`).join('')}</table>`;}
},
symbol:{name:'Symbol',diff:'medium',
  rules(r){const o={};for(const s of SYMBOLS)o[s]=[0,1,2,3].map(()=>r.pick(SYMBOL_BTN));return o;},
  gen(r){const syms=r.shuffle(SYMBOLS).slice(0,4);return {syms,ptr:r.int(0,3),snd:[0,1,2,3].map(()=>r.int(0,3)),btns:r.shuffle(SYMBOL_BTN),stage:0};},
  act(m,a,arg,S){if(a==='turn'){m.ptr=(m.ptr+1)%4;return 'ok';}if(a!=='press')return null;const i=+arg;if(!(i>=0&&i<3))return null;
    const want=S.rules.symbol[m.syms[m.snd[m.stage]]][m.stage];
    if(m.btns[i]===want){m.stage++;return m.stage>=4?'solve':'ok';}m.stage=0;return 'strike';},
  sounding(m){return m.solved?false:m.ptr===m.snd[Math.min(3,m.stage)];},
  answer(m,S){return [0,1,2,3].slice(m.stage).map(k=>S.rules.symbol[m.syms[m.snd[k]]][k]).join(', ');},
  draw(P,m,S,now){P.stages(24,330,4,m.stage,'v');
    const C=[200,240],pos=[[200,110],[330,240],[200,370],[70,240]];
    P.circle(C[0],C[1],70,{fill:'#bbb'});
    for(let i=0;i<4;i++)P.symbol(pos[i][0],pos[i][1],44,m.syms[i]);
    const [px,py]=pos[m.ptr];P.pointer(C[0],C[1],px,py);
    if(MODS.symbol.sounding(m))P.sound(C[0],C[1],now);
    P.hit('dial','circle',[C[0],C[1],72],'turn',0);
    for(let i=0;i<3;i++){const y=95+i*125;P.rect(410,y,80,90,{fill:m.btns[i],r:12});P.hit('btn'+i,'rect',[410,y,80,90],'press',i);}
  },
  manual(S){const R=S.rules.symbol;
    return `<h3>🔣 Symbol</h3><p>The Blind monkey turns the pointer until a symbol makes a sound. The Deaf monkey describes that symbol (careful: look-alikes!). Row = symbol, column = current stage → button colour. Wrong button = strike and back to stage 1. 4 stages.</p>
    <table class="stbl"><tr><th>symbol</th>${[1,2,3,4].map(k=>'<th>stage '+k+'</th>').join('')}</tr>${SYMBOLS.map(s=>`<tr><td>${symbolImg(s)} <span class="small">${SYMBOL_NAMES[s]}</span></td>${R[s].map(c=>'<td>'+swatch(c)+'</td>').join('')}</tr>`).join('')}</table>`;}
},
piano:{name:'Piano',diff:'medium',
  rules(r){const o={};for(let n=1;n<=7;n++){o[n]={};for(const L of PIANO_LIGHTS)o[n][L]=[0,1,2,3].map(()=>r.pick(NOTES));}return o;},
  gen(r){const nums=[],lights=[],orders=[];for(let i=0;i<4;i++){nums.push(r.int(1,7));lights.push(r.pick(PIANO_LIGHTS));orders.push(r.shuffle(NOTES));}return {nums,lights,orders,stage:0,input:0};},
  act(m,a,arg,S){if(a!=='key')return null;const i=+arg;if(!(i>=0&&i<7))return null;const k=m.stage;
    const want=S.rules.piano[m.nums[k]][m.lights[k]];
    if(m.orders[k][i]===want[m.input]){m.input++;if(m.input>=4){m.stage++;m.input=0;return m.stage>=4?'solve':'ok';}return 'ok';}
    m.input=0;return 'strike';},
  answer(m,S){const k=Math.min(3,m.stage);return 'stage '+(k+1)+': '+S.rules.piano[m.nums[k]][m.lights[k]].join('-');},
  draw(P,m){const k=Math.min(3,m.stage);P.stages(24,320,4,m.stage,'v');P.light(450,62,26,m.lights[k],!m.solved);
    for(let i=0;i<7;i++){const x=70+i*58;P.rect(x,150,54,300,{fill:'#f4f4f4',r:6,lit:false});
      P.braille(x+27,400,null,0.8,m.orders[k][i]+m.nums[k]);P.hit('k'+i,'rect',[x,150,54,300],'key',i);}
    for(const i of [0,1,3,4,5]){const x=70+i*58+38;P.rect(x,150,30,170,{fill:'#1b1b1b',r:4});}
    if(m.input>0&&!m.solved)P.dots(256,110,m.input,4);
  },
  manual(S){const R=S.rules.piano;
    return `<h3>🎹 Piano</h3><p>The Blind monkey touches a key: its Braille label is a note and a number (like G3). Row = that number, column = light colour (Deaf) → play the 4 notes in order (repeats count). The keys move every stage. Wrong note = strike, start the 4 notes again. 4 stages.</p>
    <table class="stbl"><tr><th>#</th>${PIANO_LIGHTS.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${[1,2,3,4,5,6,7].map(n=>`<tr><td><b>${n}</b></td>${PIANO_LIGHTS.map(L=>'<td>'+R[n][L].join(' ')+'</td>').join('')}</tr>`).join('')}</table>
    <p class="small">Team code for gestures: C=1 D=2 E=3 F=4 G=5 A=6 B=7.</p>`;}
},
/* ================= HARD ================= */
monkey:{name:'Monkey-Says',diff:'hard',
  rules(r){const o={};for(let k=1;k<=4;k++){o[k]={};for(const c of LIGHTS4)o[k][c]=r.pick(LIGHTS4);}return o;},
  gen(r){return {cols:['yellow','green','red','blue'],hot:[0,1,2,3].map(()=>r.int(0,3)),stage:0,input:0};},   // real game: always top yellow, right green, left red, bottom blue
  answers(m,S){return [0,1,2,3].map(k=>S.rules.monkey[k+1][m.cols[m.hot[k]]]);},
  act(m,a,arg,S){if(a!=='press')return null;const i=+arg;if(!(i>=0&&i<4))return null;const ans=MODS.monkey.answers(m,S);
    if(m.cols[i]===ans[m.input]){m.input++;if(m.input>m.stage){m.stage++;m.input=0;return m.stage>=4?'solve':'ok';}return 'ok';}
    m.input=0;return 'strike';},
  answer(m,S){return MODS.monkey.answers(m,S).join(' → ');},
  draw(P,m){P.stages(24,330,4,m.stage,'v');const hot=m.solved?-1:m.hot[Math.min(3,m.stage)];
    for(let i=0;i<4;i++){P.petal(270,256,170,i,m.cols[i],i===hot);P.hit('q'+i,'quadx',[270,256,172,i],'press',i);}
    P.circle(270,256,36,{fill:'#444'});
  },
  manual(S){const R=S.rules.monkey;
    return `<h3>🐵 Monkey-Says</h3><p>One part of the round button is hot (only the Blind monkey feels it). The Deaf monkey says its colour. Column = hot colour, row = stage → answer colour. Each stage press ALL answers so far, in order (stage 3 = answer 1, 2, 3). Wrong = strike, redo the current stage.</p>
    <table class="stbl"><tr><th>stage \\ hot</th>${LIGHTS4.map(c=>'<th>'+swatch(c)+'</th>').join('')}</tr>${[1,2,3,4].map(k=>`<tr><td>${k}</td>${LIGHTS4.map(c=>'<td>'+swatch(R[k][c])+'</td>').join('')}</tr>`).join('')}</table>`;}
},
morse:{name:'Morse',diff:'hard',
  rules(r){const all=[];const rec=s=>{if(s.length>=2)all.push(s);if(s.length<4){rec(s+'.');rec(s+'-');}};rec('');const p=r.shuffle(all).slice(0,10);const o={};for(let d=0;d<10;d++)o[d]=p[d];return o;},
  gen(r){const target=[0,1,2,3].map(()=>r.int(0,9));let cur;do{cur=[0,1,2,3].map(()=>r.int(0,9));}while(cur.every((d,i)=>d===target[i]));return {target,cur,t0:0};},
  start(m,now){m.t0=now;},
  act(m,a,arg){if(a==='inc'){const i=+arg;if(!(i>=0&&i<4))return null;m.cur[i]=(m.cur[i]+1)%10;return 'ok';}
    if(a==='enter')return m.cur.every((d,i)=>d===m.target[i])?'solve':'strike';return null;},
  answer(m){return 'code '+m.target.join('');},
  draw(P,m,S,now){const st=m.solved?null:morseAt(m,S,now-m.t0);
    for(let i=0;i<4;i++){const x=60+i*100;P.arrow(x+40,90,30,'up');P.hit('t'+i,'circle',[x+40,90,42],'inc',i);
      P.screen(x,150,80,110,String(m.cur[i]),st&&st.pos===i?'green':null);}
    P.rect(150,330,200,90,{fill:'#c62828',r:14});P.label(250,375,'ENTER');P.hit('enter','rect',[150,330,200,90],'enter',0);
    if(st&&st.on)P.sound(440,375,now,st.sym);
  },
  manual(S){const R=S.rules.morse;
    return `<h3>📡 Morse</h3><p>Each of the 4 boxes has its own Morse code; the box whose code is playing lights green (Deaf sees it, Blind hears it: short = dot, long = dash). Decode each digit, set every box with the ▲ above it (+1 per press, 9→0), then press ENTER. Wrong ENTER = strike.</p>
    <table class="stbl"><tr><th>digit</th><th>code</th></tr>${[0,1,2,3,4,5,6,7,8,9].map(d=>`<tr><td><b>${d}</b></td><td class="morse">${R[d].replace(/\./g,'●').replace(/-/g,'▬').split('').join(' ')}</td></tr>`).join('')}</table>`;}
},
maze:{name:'Maze',diff:'hard',
  rules(r){return {mazes:[0,1,2,3,4,5].map(()=>mazeCells(r))};},
  gen(r){const mz=r.int(0,5);let me,goal;do{me=r.int(0,29);goal=r.int(0,29);}while(Math.abs(me%6-goal%6)+Math.abs(((me/6)|0)-((goal/6)|0))<5);return {mz,me,goal,start:me};},
  act(m,a,arg,S){if(a!=='move'||!MAZE_DIRS[arg])return null;const [dx,dy,bit]=MAZE_DIRS[arg];const cells=S.rules.maze.mazes[m.mz];
    if(!(cells[m.me]&bit)){m.bump=Date.now();m.me=m.start;return 'strike';}m.me=m.me+dx+dy*6;   // real game: hitting a wall sends the dot back to the start
   return m.me===m.goal?'solve':'ok';},
  answer(m){return 'maze '+(m.mz+1);},
  draw(P,m){P.braille(56,60,m.mz+1,0.9);P.rect(26,26,60,70,{fill:null});
    for(let c=0;c<30;c++){const x=110+(c%6)*46,y=72+((c/6)|0)*50;
      if(c===m.me)P.circle(x,y,13,{fill:'red',blindOnly:true});
      if(c===m.goal&&!m.solved)P.light(x,y,13,'green',true,false,true);
      P.circle(x,y,5,{fill:'#777'});}
    P.light(30,440,14,'green',m.solved,true);
    const cx=256,cy=420;P.circle(cx,cy,74,{fill:'#bbb'});
    for(const d of ARROWS){const [dx,dy]=MAZE_DIRS[d];P.arrow(cx+dx*46,cy+dy*46,22,d);P.hit(d,'circle',[cx+dx*46,cy+dy*46,30],'move',d);}
    P.text('✕',cx,cy+2,30,'#333');
  },
  manual(S){return `<h3>🌀 Maze</h3><p>The Blind monkey reads the Braille maze number and sees the red dot; the Deaf monkey sees the green light. Columns from the left, rows from the top. Move the red dot to the green light without crossing a wall (= strike).</p>
    <div class="mazes">${S.rules.maze.mazes.map((cells,i)=>`<div class="mzbox"><div class="kh">Maze ${i+1}</div>${mazeSVG(cells)}</div>`).join('')}</div>`;}
},
switch:{name:'Switch',diff:'hard',
  rules(r){const seqs=[];while(seqs.length<4){const s=r.shuffle(SWITCH_LIGHTS);if(!seqs.some(x=>x.join()===s.join()))seqs.push(s);}
    const condGen=(seq,i)=>{const t=r.pick(['odd','even','in','gt5','lt5','gtL','ltL']);if(t==='in')return {k:t,l:r.shuffle([0,1,2,3,4,5,6,7,8,9]).slice(0,3).sort((a,b)=>a-b)};
      if(t==='gtL'||t==='ltL')return {k:t,c:r.pick(seq.filter((c,j)=>j!==i))};return {k:t};};
    return {tables:seqs.map(seq=>({seq,cols:[0,1,2,3].map(i=>{const rows=[];while(rows.length<2){const c=condGen(seq,i);if(rows.some(x=>JSON.stringify(x.c)===JSON.stringify(c)))continue;rows.push({c,d:r.pick(['up','down'])});}return {rows,other:r.pick(['up','down'])};})}))};},
  gen(r,R){const table=r.int(0,3);return {table,lights:R.switch.tables[table].seq.slice(),nums:[0,1,2,3].map(()=>r.int(0,9)),st:[0,1,2,3].map(()=>r.pick(['up','down']))};},
  act(m,a,arg,S){if(a==='flip'){const i=+arg;if(!(i>=0&&i<4))return null;m.st[i]=m.st[i]==='up'?'down':'up';return 'ok';}
    if(a==='enter'){const w=switchWant(m,S);return w.every((d,i)=>d===m.st[i])?'solve':'strike';}return null;},
  answer(m,S){return switchWant(m,S).join(', ');},
  draw(P,m){for(let i=0;i<4;i++){const x=80+i*100;P.light(x,70,22,m.lights[i],true);
      P.rect(x-24,130,48,170,{fill:'#555',r:10});const up=m.st[i]==='up';P.rect(x-18,up?140:220,36,70,{fill:'#ddd',r:8});
      P.braille(x,340,m.nums[i],0.9);P.hit('s'+i,'rect',[x-30,120,60,190],'flip',i);}
    P.rect(160,400,190,80,{fill:'#c62828',r:14});P.label(255,440,'ENTER');P.hit('enter','rect',[160,400,190,80],'enter',0);
  },
  manual(S){const T=S.rules.switch.tables;
    return `<h3>🎛️ Switch</h3><p>Deaf reads the 4 light colours left→right and picks the table with that order. Blind reads the 4 Braille numbers under the switches. For each switch, the first condition in its column that is true gives ⬆️ or ⬇️ (else the last row). "&gt; number under red light" compares with the number under the red light. Set all 4, then ENTER.</p>`+
    T.map(t=>`<div class="rule"><h4>${t.seq.map(swatch).join(' ')}</h4><table class="stbl"><tr>${[1,2,3,4].map(i=>'<th>switch '+i+'</th>').join('')}</tr>
      ${[0,1].map(k=>'<tr>'+t.cols.map(c=>'<td>'+switchCondText(c.rows[k].c)+' → '+ARROW_CH[c.rows[k].d]+'</td>').join('')+'</tr>').join('')}
      <tr>${t.cols.map(c=>'<td>otherwise → '+ARROW_CH[c.other]+'</td>').join('')}</tr></table></div>`).join('');}
},
/* ================= MAYDAY (v1.1.0) – RECONSTRUCTIONS. Layout + rule shape follow the fan wikis (bombanana.cc goals; bombanana-wiki.de drafts
   "from players' manual screenshots, not verified in-game", read 1 Dec 2026). The real tables are not public; ours are random per bomb. ================= */
buttons:{name:'Buttons',diff:'mayday',
  rules(r){const o={};let n=0;do{n=0;for(const L of LIGHTS4){o[L]=r.int(0,9);if(o[L])n++;}}while(n<2);return o;},   // real manual page: lamp colour -> 0..9 presses (0 = don't touch)
  gen(r,R){let lamps;do{lamps=[0,1,2,3].map(()=>r.pick(LIGHTS4));}while(lamps.every(L=>R.buttons[L]===0));return {lamps,vals:[0,0,0,0]};},   // four buttons, each display counts its presses
  act(m,a,arg,S){if(a!=='press')return null;const i=+arg;if(!(i>=0&&i<4))return null;m.vals[i]=(m.vals[i]+1)%10;
    return m.vals.every((v,k)=>v===S.rules.buttons[m.lamps[k]])?'solve':'ok';},
  answer(m,S){return 'targets '+m.lamps.map(L=>S.rules.buttons[L]).join(', ');},
  draw(P,m){for(let i=0;i<4;i++){const x=76+i*120;P.light(x,62,18,m.lamps[i],true);P.screen(x-46,110,92,116,String(m.vals[i]));
      P.rect(x-44,290,88,100,{fill:'#c9c9c9',r:44});P.hit('p'+i,'rect',[x-44,290,88,100],'press',i);}},
  manual(S){const R=S.rules.buttons;
    return `<h3>🔢 Buttons <span class="small">(MAYDAY)</span></h3><p>Four buttons, each with a lamp and a display that counts its presses. The lamp colour says how often to press that button (one more press after 9 goes back to 0). Only the 🙉 Deaf monkey can read the displays. The module finishes when all four are right.</p>
    <table class="stbl"><tr>${LIGHTS4.map(L=>'<th>'+swatch(L)+' lamp</th>').join('')}</tr><tr>${LIGHTS4.map(L=>'<td><b>'+R[L]+'</b></td>').join('')}</tr></table>`;}
},
hotbuttons:{name:'Hot Buttons',diff:'mayday',
  rules(r){const o={};for(let d=1;d<=9;d++){o[d]={};for(const L of LIGHTS4)o[d][L]=r.pick(LIGHTS4);}return o;},
  gen(r){const digits=[],hots=[];for(let i=0;i<4;i++){digits.push(r.int(1,9));hots.push(r.int(0,3));}return {digits,hots,cols:[0,1,2,3].map(()=>r.shuffle(LIGHTS4)),stage:0};},   // four stages, screen + heat are new every stage
  act(m,a,arg,S){if(a!=='press')return null;const i=+arg;if(!(i>=0&&i<4))return null;const k=m.stage;
    if(m.cols[k][i]===S.rules.hotbuttons[m.digits[k]][m.cols[k][m.hots[k]]]){m.stage++;return m.stage>=4?'solve':'ok';}m.stage=0;return 'strike';},   // real game: colours reshuffle every stage, a mistake resets the stages
  answer(m,S){return 'press '+[0,1,2,3].slice(m.stage).map(k=>S.rules.hotbuttons[m.digits[k]][m.cols[k][m.hots[k]]]).join(', ');},
  draw(P,m){const k=Math.min(3,m.stage);P.screen(176,40,160,110,m.solved?'-':String(m.digits[k]));P.stages(24,300,4,m.stage,'v');
    for(let i=0;i<4;i++){const x=76+i*100;P.rect(x,230,84,150,{fill:m.cols[k][i],r:14,hotBlind:!m.solved&&i===m.hots[k]});P.hit('h'+i,'rect',[x,230,84,150],'press',i);}},
  manual(S){const R=S.rules.hotbuttons;
    return `<h3>🔥 Hot Buttons <span class="small">(MAYDAY)</span></h3><p>One button is hot (only the 🙈 Blind monkey feels it). Row = the digit on the screen (Deaf), column = the hot button's colour → press the button of the answer colour. The hot button is only a clue. Four stages: the digit, the hot button and the button colours change every stage (the left lights fill up). Wrong = strike and the stages start over.</p>
    <table class="stbl"><tr><th>digit \\ hot</th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${[1,2,3,4,5,6,7,8,9].map(d=>`<tr><td><b>${d}</b></td>${LIGHTS4.map(L=>'<td>'+swatch(R[d][L])+'</td>').join('')}</tr>`).join('')}</table>`;}
},
rotation:{name:'Rotation',diff:'mayday',
  rules(r){const o={};for(let n=1;n<=9;n++){o[n]={};for(const L of LIGHTS4)o[n][L]=r.pick(ARROWS);}return o;},   // core.genRules() replaces this with the Direction table (same page in the real manual)
  gen(r){return {nums:[[r.int(1,9),r.int(1,9)],[r.int(1,9),r.int(1,9)]],lamps:[r.pick(LIGHTS4),r.pick(LIGHTS4)],dirs:[r.pick(ARROWS),r.pick(ARROWS)],stage:0};},   // 2 stages
  act(m,a,arg,S){const k=Math.min(1,m.stage);if(a==='turn'){const i=+arg;if(!(i>=0&&i<2))return null;m.dirs[i]=ARROWS[(ARROWS.indexOf(m.dirs[i])+1)%4];return 'ok';}
    if(a==='enter'){if(m.dirs.every((d,i)=>d===S.rules.rotation[m.nums[k][i]][m.lamps[k]])){m.stage++;return m.stage>=2?'solve':'ok';}m.stage=0;return 'strike';}return null;},
  answer(m,S){return [0,1].slice(m.stage).map(k=>m.nums[k].map(n=>S.rules.rotation[n][m.lamps[k]]).join(' + ')).join(', then ');},
  draw(P,m){const k=Math.min(1,m.stage);P.light(456,56,22,m.lamps[k],!m.solved);P.stages(24,440,2,m.stage,'v');
    for(let i=0;i<2;i++){const x=140+i*232;P.circle(x,200,92,{fill:'#bdbdbd'});P.dial(x,200,74,m.dirs[i]);P.braille(x,345,m.nums[k][i],0.95);P.hit('d'+i,'circle',[x,200,94],'turn',i);}
    P.rect(160,410,190,76,{fill:'#c62828',r:14});P.label(255,448,'ENTER');P.hit('enter','rect',[160,410,190,76],'enter',0);},
  manual(S){const R=S.rules.rotation;
    return `<h3>🔄 Rotation <span class="small">(MAYDAY)</span></h3><p>Two dials, each with an arrow and its own Braille number (only 🙈 Blind reads it); one lamp (🙉 Deaf sees it). For EACH dial: row = its number, column = lamp colour → the direction its arrow must point (same table as Direction). Tap a dial to turn it a quarter clockwise. Set both, then ENTER. Two stages (new numbers and lamp). Wrong ENTER = strike and back to stage 1.</p>
    <table class="stbl"><tr><th>#</th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${[1,2,3,4,5,6,7,8,9].map(n=>`<tr><td><b>${n}</b></td>${LIGHTS4.map(L=>'<td>'+ARROW_CH[R[n][L]]+'</td>').join('')}</tr>`).join('')}</table>`;}
},
lock:{name:'Lock',diff:'mayday',
  rules(r){const o={};for(const s of SYMBOLS){o[s]={};for(const L of LIGHTS4)o[s][L]=r.int(1,9);}return o;},   // real manual page: digits 1..9
  gen(r,R){let syms,lamps;do{syms=r.shuffle(SYMBOLS).slice(0,4);lamps=[0,1,2,3].map(()=>r.pick(LIGHTS4));}while(syms.every((s,i)=>R.lock[s][lamps[i]]===1));return {syms,lamps,vals:[1,1,1,1]};},   // every ring starts on 1
  act(m,a,arg,S){if(a==='inc'){const i=+arg;if(!(i>=0&&i<4))return null;m.vals[i]=m.vals[i]%9+1;return 'ok';}
    if(a==='enter')return m.vals.every((v,i)=>v===S.rules.lock[m.syms[i]][m.lamps[i]])?'solve':'strike';return null;},
  answer(m,S){return 'code '+m.syms.map((s,i)=>S.rules.lock[s][m.lamps[i]]).join('');},
  draw(P,m){for(let i=0;i<4;i++){const x=80+i*112;P.light(x,46,16,m.lamps[i],true);P.arrow(x,100,26,'up');P.hit('r'+i,'circle',[x,100,36],'inc',i);
      P.rect(x-44,140,88,200,{fill:'#9e9e9e',r:12});P.symbol(x,195,28,m.syms[i]);P.braille(x,280,m.vals[i],0.9);}
    P.rect(160,400,190,80,{fill:'#c62828',r:14});P.label(255,440,'ENTER');P.hit('enter','rect',[160,400,190,80],'enter',0);},
  manual(S){const R=S.rules.lock;
    return `<h3>🔐 Lock <span class="small">(MAYDAY)</span></h3><p>Four rings. Each ring has a symbol and a lamp above it (Deaf sees the lamp colours). Row = the ring's symbol, column = its lamp colour → the digit that ring must show. The digit currently on a ring is in Braille: only 🙈 Blind can read it. Every ring starts on 1; ▲ turns a ring +1 (9 → 1). Set all four, then ENTER. Wrong ENTER = strike.</p>
    <table class="stbl"><tr><th>symbol</th>${LIGHTS4.map(L=>'<th>'+swatch(L)+'</th>').join('')}</tr>${SYMBOLS.map(s=>`<tr><td>${symbolImg(s)} <span class="small">${SYMBOL_NAMES[s]}</span></td>${LIGHTS4.map(L=>'<td><b>'+R[s][L]+'</b></td>').join('')}</tr>`).join('')}</table>`;}
},
/* ================= CHAOS (never solved; failure = strike, then reset) ================= */
pressure:{name:'Pressure',diff:'chaos',chaos:true,
  rules(){return null;},gen(){return {p0:0,t0:0,rate:1/38};},start(m,now){m.t0=now;m.p0=0;},
  level(m,now){return Math.min(1,lin(m,now));},
  act(m,a,arg,S,now){if(a!=='press')return null;m.p0=Math.max(0,lin(m,now)-0.25);m.t0=now;return 'ok';},
  tick(m,S,now){if(lin(m,now)>=1){m.p0=0.3;m.t0=now;return 'strike';}return null;},
  answer(){return 'keep pressing';},
  draw(P,m,S,now){const p=MODS.pressure.level(m,now);P.gauge(256,250,170,p);P.circle(256,390,70,{fill:'#c62828'});P.hit('btn','circle',[256,390,72],'press',0);P.warn(60,60);},
  manual(){return `<h3>🎈 Pressure (chaos)</h3><p>The needle keeps rising toward red. The Blind monkey presses the big button to lower it. Full = strike. Never finishes: keep an eye on it until the bomb is defused.</p>`;}
},
drift:{name:'Slider',diff:'chaos',chaos:true,
  rules(){return null;},gen(){return {p0:0,t0:0,rate:1/30};},start(m,now){m.t0=now;m.p0=0;},
  level(m,now){return Math.min(1,lin(m,now));},
  act(m,a,arg,S,now){if(a!=='pull')return null;m.p0=0;m.t0=now;return 'ok';},
  tick(m,S,now){if(lin(m,now)>=1){m.p0=0;m.t0=now;return 'strike';}return null;},
  answer(){return 'keep pulling it back';},
  draw(P,m,S,now){const p=MODS.drift.level(m,now);P.track(256,70,256,450,p);P.warn(80,80);P.hit('handle','rect',[176,50,160,420],'pull',0);},
  manual(){return `<h3>⚠️ Slider (chaos)</h3><p>The handle slides toward the red end. The Blind monkey pulls it back up (tap the slot). Red end = strike. Never finishes.</p>`;}
},
alarm:{name:'Alarm',diff:'chaos',chaos:true,
  rules(){return null;},gen(){return {ring:[],until:0,next:0};},start(m,now){m.next=now+14000+Math.random()*10000;m.ring=[];},
  act(m,a,arg,S,now){if(a!=='press')return null;const i=+arg;if(!m.ring.includes(i))return null;m.ring=m.ring.filter(x=>x!==i);
    if(!m.ring.length)m.next=now+16000+Math.random()*16000;return 'ok';},
  tick(m,S,now){if(m.ring.length&&now>m.until){m.ring=[];m.next=now+16000+Math.random()*16000;return 'strike';}
    if(!m.ring.length&&now>=m.next){const k=1+Math.floor(Math.random()*3);const s=[0,1,2,3,4,5,6,7,8].sort(()=>Math.random()-.5);m.ring=s.slice(0,k);m.until=now+10000;return 'ok';}return null;},
  answer(){return 'press the ringing buttons';},
  draw(P,m,S,now){P.screen(120,40,272,90,m.ring.length&&P.role!=='blind'?'':'',null,true);
    for(let i=0;i<9;i++){const x=150+(i%3)*80,y=170+Math.floor(i/3)*95;P.rect(x,y,64,70,{fill:'#9aa0a6',r:10,hotBlind:m.ring.includes(i)});P.hit('a'+i,'rect',[x,y,64,70],'press',i);}
  },
  manual(){return `<h3>⏰ Alarm (chaos)</h3><p>Now and then the alarm goes off: some of the 9 buttons ring (only the Blind monkey sees which: they turn red). Press every ringing button within 10 seconds or it's a strike. Can go off again any time.</p>`;}
},
balance:{name:'Balance',diff:'chaos',chaos:true,
  rules(){return null;},gen(){return {x0:0,t0:0,v:0};},start(m,now){m.x0=0;m.t0=now;m.v=(Math.random()<.5?-1:1)/16;},
  pos(m,now){return Math.max(-1,Math.min(1,m.x0+m.v*Math.max(0,now-m.t0)/1000));},
  act(m,a,arg,S,now){if(a!=='left'&&a!=='right')return null;const x=MODS.balance.pos(m,now);m.x0=Math.max(-0.95,Math.min(0.95,x+(a==='left'?-0.3:0.3)));m.t0=now;
    m.v=(Math.random()<.5?-1:1)/(13+Math.random()*6);return 'ok';},
  tick(m,S,now){if(Math.abs(m.x0+m.v*(now-m.t0)/1000)>=1){m.x0=0;m.t0=now;m.v=-m.v;return 'strike';}return null;},
  answer(){return 'keep it centred';},
  draw(P,m,S,now){P.balance(256,200,200,MODS.balance.pos(m,now));
    P.arrow(140,390,46,'left');P.arrow(372,390,46,'right');P.hit('left','circle',[140,390,60],'left',0);P.hit('right','circle',[372,390,60],'right',0);},
  manual(){return `<h3>⚖️ Balance (chaos)</h3><p>Keep the needle in the middle with the ⬅️ / ➡️ buttons. It keeps drifting; touching an edge = strike. Never finishes.</p>`;}
}
};
const NORMAL_TYPES=Object.keys(MODS).filter(k=>!MODS[k].chaos);
const CHAOS_TYPES=Object.keys(MODS).filter(k=>MODS[k].chaos);

/* ---------- manual helpers that need a DOM/canvas (browser only) ---------- */
function mazeSVG(cells){
  const s=20,W=6*s+4,HH=5*s+4;let p='';
  for(let c=0;c<30;c++){const x=(c%6)*s+2,y=((c/6)|0)*s+2,v=cells[c];
    if(!(v&1))p+=`M${x} ${y}h${s}`;if(!(v&8))p+=`M${x} ${y}v${s}`;if(!(v&2))p+=`M${x+s} ${y}v${s}`;if(!(v&4))p+=`M${x} ${y+s}h${s}`;}
  let dd='';for(let c=0;c<30;c++)dd+=`<circle cx="${(c%6)*s+2+s/2}" cy="${((c/6)|0)*s+2+s/2}" r="2" fill="#888"/>`;
  return `<svg viewBox="0 0 ${W} ${HH}" width="${W*1.2}" height="${HH*1.2}"><rect width="${W}" height="${HH}" fill="#fffdf4"/>${dd}<path d="${p}" stroke="#222" stroke-width="2.6" stroke-linecap="round"/></svg>`;
}
const _symCache={};
function symbolImg(s){
  if(typeof document==='undefined')return s;
  if(!_symCache[s]){const c=document.createElement('canvas');c.width=c.height=64;const P=makePainter(c.getContext('2d'),'deaf');P.symbol(32,32,26,s);_symCache[s]=c.toDataURL();}
  return `<img class="symimg" src="${_symCache[s]}" alt="${SYMBOL_NAMES[s]}">`;
}

/* ---------- the painter: one drawing API, two looks (Blind = white outlines, Deaf = colour) ---------- */
function makePainter(ctx,role,regions){
  const B=role==='blind';const W='#e9e9e9';
  const P={ctx,role,regions:regions||[],
    hit(id,kind,g,a,arg){this.regions.push({id,kind,g,a,arg});},
    /* SPEC X2a colour-blind mode: every named colour also carries its initial (R B Y G W K P O). Never for Blind. */
    cb(x,y,c,sz){const L=CBL[c];if(B||!L||!globalThis.BN_CB)return;ctx.save();ctx.font='bold '+Math.round(sz||22)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.strokeText(L,x,y);ctx.fillStyle='#fff';ctx.fillText(L,x,y);ctx.restore();},
    path(fn,o){o=o||{};ctx.beginPath();fn();
      if(B){if(o.blindFill){ctx.fillStyle=o.blindFill;ctx.fill();}ctx.strokeStyle=W;ctx.lineWidth=o.lw||3;ctx.stroke();return;}
      if(o.fill){ctx.fillStyle=PAL[o.fill]||o.fill;ctx.fill();}
      ctx.strokeStyle=o.stroke||'rgba(0,0,0,.55)';ctx.lineWidth=o.lw||3;ctx.stroke();},
    rect(x,y,w,h,o){o=o||{};const r=o.r||0;
      const bf=o.blindOnly?(PAL[o.fill]||o.fill):(o.hotBlind?'#e53935':(o.lit?'rgba(255,255,255,.35)':null));
      if(o.blindOnly&&!B)return;
      this.path(()=>{if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);},{fill:o.lit&&!B?shade(o.fill):o.fill,blindFill:bf,lw:o.lw});if(w>=30&&h>=30)this.cb(x+15,y+17,o.fill,20);},
    circle(x,y,r,o){o=o||{};if(o.blindOnly&&!B)return;this.path(()=>ctx.arc(x,y,r,0,Math.PI*2),{fill:o.fill,blindFill:o.blindOnly?(PAL[o.fill]||o.fill):null});if(r>=12)this.cb(x,y,o.fill,Math.min(26,r*1.1));},
    text(t,x,y,size,color){if(B)return;ctx.fillStyle=color||'#111';ctx.font='bold '+size+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,x,y);},
    label(x,y,t){if(B){ctx.fillStyle=W;}else ctx.fillStyle='#fff';ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';if(!B)ctx.fillText(t,x,y);},
    light(x,y,r,color,on,stage,deafOnly){
      if(B){if(deafOnly)return;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(stage&&on){ctx.fillStyle='#fff';ctx.fill();}ctx.strokeStyle=W;ctx.lineWidth=3;ctx.stroke();return;}
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=on?(PAL[color]||color):'#2a2a2a';
      if(on){ctx.shadowColor=PAL[color]||color;ctx.shadowBlur=18;}ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.stroke();if(on&&!stage)this.cb(x,y,color,Math.max(14,Math.min(26,r*1.2)));},
    stages(x,y,n,k,dir){for(let i=0;i<n;i++){const yy=y+60-i*44;this.light(x+10,yy,12,'green',i<k,true);}},
    braille(x,y,d,sc,lab){sc=sc||1;const dots=lab?BRAILLE[+String(lab).slice(1)]||[]:(BRAILLE[d]||[]);const g=11*sc;
      for(let i=1;i<=6;i++){const cx=x+(i<=3?-g/2:g/2),cy=y-g+((i-1)%3)*g;ctx.beginPath();ctx.arc(cx,cy,3.6*sc,0,Math.PI*2);
        if(dots.includes(i)){ctx.fillStyle=B?W:'#555';ctx.fill();}}
      if(B){ctx.fillStyle='#ffe066';ctx.font='bold '+Math.round(24*sc)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(lab!==undefined&&lab!==null?String(lab):String(d),x,y+g+22*sc);}},
    cable(x1,y,x2,y2,color,cut){
      const seg=(a,b)=>{ctx.beginPath();ctx.moveTo(a,y);ctx.bezierCurveTo(a+(b-a)*.3,y-26,a+(b-a)*.7,y+26,b,y);
        if(B){ctx.strokeStyle=W;ctx.lineWidth=16;ctx.stroke();ctx.strokeStyle='#000';ctx.lineWidth=10;ctx.stroke();}
        else{ctx.strokeStyle='#111';ctx.lineWidth=20;ctx.stroke();ctx.strokeStyle=PAL[color];ctx.lineWidth=14;ctx.stroke();}};
      if(cut){seg(x1,x1+(x2-x1)*.42);seg(x1+(x2-x1)*.58,x2);}else seg(x1,x2);this.cb(x1+(x2-x1)*.14,y-4,color,20);},
    screen(x,y,w,h,txt,glow,blank){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,10);else ctx.rect(x,y,w,h);
      if(B){ctx.strokeStyle=W;ctx.lineWidth=3;ctx.stroke();return;}
      ctx.fillStyle=glow?'#123d17':(blank?'#1f7a2e':'#0d1a10');ctx.fill();ctx.strokeStyle=glow?'#4cff6a':'#000';ctx.lineWidth=glow?7:3;ctx.stroke();
      if(txt){ctx.fillStyle='#7dff8a';ctx.font='bold '+Math.min(64,h*0.62)+'px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(txt,x+w/2,y+h/2+2);}},
    arrow(x,y,s,d){const R={up:0,right:Math.PI/2,down:Math.PI,left:-Math.PI/2}[d];ctx.save();ctx.translate(x,y);ctx.rotate(R);
      this.path(()=>{ctx.moveTo(0,-s*0.75);ctx.lineTo(s*0.7,s*0.45);ctx.lineTo(-s*0.7,s*0.45);ctx.closePath();},{fill:'#e0e0e0'});ctx.restore();},
    dial(cx,cy,r,d){const a={up:-Math.PI/2,right:0,down:Math.PI/2,left:Math.PI}[d];ctx.save();ctx.translate(cx,cy);ctx.rotate(a);
      this.path(()=>{ctx.moveTo(r,0);ctx.lineTo(r*0.25,-r*0.42);ctx.lineTo(r*0.25,-r*0.16);ctx.lineTo(-r*0.8,-r*0.16);ctx.lineTo(-r*0.8,r*0.16);ctx.lineTo(r*0.25,r*0.16);ctx.lineTo(r*0.25,r*0.42);ctx.closePath();},{fill:'#333'});ctx.restore();},
    pointer(cx,cy,px,py){const a=Math.atan2(py-cy,px-cx);ctx.save();ctx.translate(cx,cy);ctx.rotate(a);
      this.path(()=>{ctx.moveTo(-14,-14);ctx.lineTo(64,0);ctx.lineTo(-14,14);ctx.closePath();},{fill:'#333'});ctx.restore();},
    petal(cx,cy,r,q,color,hot){const a0=[-0.75*Math.PI,-0.25*Math.PI,0.75*Math.PI,0.25*Math.PI][q];   // 0 top, 1 right, 2 left, 3 bottom
      this.path(()=>{ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,a0,a0+Math.PI/2);ctx.closePath();},{fill:color,blindFill:hot?'#e53935':null});},
    wedge(cx,cy,r,q,color,hot){const a0=[Math.PI,1.5*Math.PI,0.5*Math.PI,0][q];
      this.path(()=>{ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,a0,a0+Math.PI/2);ctx.closePath();},{fill:color,blindFill:hot?'#e53935':null});},
    sound(x,y,now,sym){ if(!B)return;const ph=(now%900)/900;ctx.strokeStyle='#ffe066';ctx.lineWidth=4;
      for(let k=0;k<3;k++){const rr=18+((ph+k/3)%1)*50;ctx.globalAlpha=1-((ph+k/3)%1);ctx.beginPath();ctx.arc(x,y,rr,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;
      ctx.fillStyle='#ffe066';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(sym==='-'?'▬':sym==='.'?'●':'♪',x,y);},
    symbol(x,y,s,name){
      const star=()=>{for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?s*0.42:s;ctx[i?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr);}ctx.closePath();};
      const solid=B?'#fff':'#111';ctx.lineWidth=5;ctx.strokeStyle=B?'#fff':'#111';ctx.fillStyle=solid;ctx.beginPath();
      switch(name){
        case 'star':star();ctx.fill();break;case 'starO':star();ctx.stroke();break;
        case 'hour':ctx.moveTo(x-s*.7,y-s);ctx.lineTo(x+s*.7,y-s);ctx.lineTo(x-s*.7,y+s);ctx.lineTo(x+s*.7,y+s);ctx.closePath();ctx.stroke();break;
        case 'hourR':ctx.moveTo(x-s*.7,y-s);ctx.lineTo(x+s*.7,y-s);ctx.quadraticCurveTo(x+s*.7,y,x,y);ctx.quadraticCurveTo(x-s*.7,y,x-s*.7,y-s);
          ctx.moveTo(x,y);ctx.quadraticCurveTo(x+s*.7,y,x+s*.7,y+s);ctx.lineTo(x-s*.7,y+s);ctx.quadraticCurveTo(x-s*.7,y,x,y);ctx.stroke();break;
        case 'slash':ctx.arc(x,y,s*.8,0,Math.PI*2);ctx.moveTo(x-s*.6,y+s*.6);ctx.lineTo(x+s*.6,y-s*.6);ctx.stroke();break;
        case 'ring':ctx.arc(x,y,s*.85,0,Math.PI*2);ctx.moveTo(x+s*.4,y);ctx.arc(x,y,s*.4,0,Math.PI*2);ctx.stroke();break;
        case 'tri':ctx.moveTo(x,y-s);ctx.lineTo(x+s*.9,y+s*.7);ctx.lineTo(x-s*.9,y+s*.7);ctx.closePath();ctx.fill();break;
        case 'triO':ctx.moveTo(x,y-s);ctx.lineTo(x+s*.9,y+s*.7);ctx.lineTo(x-s*.9,y+s*.7);ctx.closePath();ctx.stroke();break;
        case 'moon':ctx.arc(x,y,s*.85,Math.PI*0.35,Math.PI*1.65);ctx.arc(x+s*.35,y,s*.6,Math.PI*1.5,Math.PI*0.5,true);ctx.closePath();ctx.fill();break;
        case 'cross':ctx.rect(x-s*.22,y-s*.85,s*.44,s*1.7);ctx.rect(x-s*.85,y-s*.22,s*1.7,s*.44);ctx.fill();break;}
    },
    dots(x,y,k,n){for(let i=0;i<n;i++){ctx.beginPath();ctx.arc(x-(n-1)*14+i*28,y,8,0,Math.PI*2);ctx.fillStyle=i<k?(B?'#fff':'#ffd54f'):'#444';ctx.fill();}},
    gauge(cx,cy,r,p){
      if(!B){ctx.lineWidth=34;ctx.beginPath();ctx.arc(cx,cy,r,Math.PI,Math.PI*1.6);ctx.strokeStyle='#1e63d6';ctx.stroke();ctx.beginPath();ctx.arc(cx,cy,r,Math.PI*1.6,Math.PI*2);ctx.strokeStyle='#e53935';ctx.stroke();}
      else{ctx.lineWidth=3;ctx.strokeStyle=W;ctx.beginPath();ctx.arc(cx,cy,r+17,Math.PI,2*Math.PI);ctx.arc(cx,cy,r-17,2*Math.PI,Math.PI,true);ctx.closePath();ctx.stroke();}
      const a=Math.PI+p*Math.PI;ctx.lineWidth=8;ctx.strokeStyle=B?'#fff':'#111';ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*(r+10),cy+Math.sin(a)*(r+10));ctx.stroke();},
    track(x,y1,_,y2,p){const w=46;
      if(!B){const g=ctx.createLinearGradient(0,y1,0,y2);g.addColorStop(0,'#2e9e44');g.addColorStop(.7,'#fdd835');g.addColorStop(1,'#e53935');ctx.fillStyle=g;ctx.fillRect(x-w/2,y1,w,y2-y1);}
      ctx.strokeStyle=B?W:'#111';ctx.lineWidth=3;ctx.strokeRect(x-w/2,y1,w,y2-y1);
      const hy=y1+p*(y2-y1-40);this.path(()=>{if(ctx.roundRect)ctx.roundRect(x-48,hy,96,40,8);else ctx.rect(x-48,hy,96,40);},{fill:'#fdd835',blindFill:'#e53935'});},
    balance(cx,cy,w,x){
      if(!B){ctx.fillStyle='#e53935';ctx.fillRect(cx-w,cy-30,w*2,60);ctx.fillStyle='#fdd835';ctx.fillRect(cx-w*.7,cy-30,w*1.4,60);ctx.fillStyle='#2e9e44';ctx.fillRect(cx-w*.3,cy-30,w*.6,60);}
      ctx.strokeStyle=B?W:'#111';ctx.lineWidth=3;ctx.strokeRect(cx-w,cy-30,w*2,60);
      ctx.lineWidth=8;ctx.strokeStyle=B?'#fff':'#111';ctx.beginPath();ctx.moveTo(cx+x*w,cy-46);ctx.lineTo(cx+x*w,cy+46);ctx.stroke();},
    warn(x,y){this.path(()=>{ctx.moveTo(x,y-30);ctx.lineTo(x+32,y+26);ctx.lineTo(x-32,y+26);ctx.closePath();},{fill:'#fb8c00'});this.text('!',x,y+6,30,'#111');},
    ringFx(x,y,now){if(B)return;const on=Math.floor(now/250)%2;if(on){ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(x-136,y-45,272,90);}}
  };
  return P;
}
function shade(c){return c;}
/* draw a whole module face (512x512) and return its hit regions */
function drawModule(ctx,m,role,S,now,loc){
  const B=role==='blind';const regions=[];ctx.save();ctx.clearRect(0,0,512,512);
  ctx.fillStyle=B?'#000':'#39424e';ctx.fillRect(0,0,512,512);
  if(!B){ctx.fillStyle='#2c333c';ctx.fillRect(10,10,492,492);for(const [x,y] of [[22,22],[490,22],[22,490],[490,490]]){ctx.beginPath();ctx.arc(x,y,7,0,7);ctx.fillStyle='#8a96a3';ctx.fill();}}
  else{ctx.strokeStyle='#bdbdbd';ctx.lineWidth=4;ctx.strokeRect(8,8,496,496);}
  const P=makePainter(ctx,role,regions);
  const M=MODS[m.type];M.draw(P,m,S,now,loc||{});
  if(!M.chaos){P.light(488-14,26+12,12,'green',m.solved,true);}
  ctx.restore();return regions;
}
function hitTest(regions,x,y){
  for(let i=regions.length-1;i>=0;i--){const r=regions[i],g=r.g;
    if(r.kind==='rect'){if(x>=g[0]&&y>=g[1]&&x<=g[0]+g[2]&&y<=g[1]+g[3])return r;}
    else if(r.kind==='circle'){if((x-g[0])**2+(y-g[1])**2<=g[2]**2)return r;}
    else if(r.kind==='quadx'){const dx=x-g[0],dy=y-g[1];if(dx*dx+dy*dy>g[2]*g[2])continue;const q=Math.abs(dy)>=Math.abs(dx)?(dy<0?0:3):(dx>0?1:2);if(q===g[3])return r;}
    else if(r.kind==='quad'){const dx=x-g[0],dy=y-g[1];if(dx*dx+dy*dy>g[2]*g[2])continue;const q=(dy<0?0:2)+(dx<0?0:1);if(q===g[3])return r;}}
  return null;
}
function regionCenter(r){const g=r.g;if(r.kind==='rect')return [g[0]+g[2]/2,g[1]+g[3]/2];if(r.kind==='circle')return [g[0],g[1]];
  if(r.kind==='quadx'){const d=[[0,-1],[1,0],[-1,0],[0,1]][g[3]];return [g[0]+d[0]*g[2]*0.55,g[1]+d[1]*g[2]*0.55];}
  const q=g[3];return [g[0]+(q%2?1:-1)*g[2]*0.5,g[1]+(q<2?-1:1)*g[2]*0.5];}

if(typeof module!=='undefined')module.exports={MODS,NORMAL_TYPES,CHAOS_TYPES,PAL,LIGHTS4,SYMBOLS,NOTES,MAZE_DIRS,BRAILLE,morseAt,morseDur,switchWant,switchCond,hitTest,regionCenter,drawModule,makePainter,MORSE_UNIT};
