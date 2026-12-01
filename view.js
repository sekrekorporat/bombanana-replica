'use strict';
/* Rendering: monkeys, the bomb (per role), the manual. Returns HTML strings. */
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function monkeySVG(role,size){
  size=size||56;
  const acc=role==='blind'?'<rect x="12" y="33" width="76" height="15" rx="7" fill="#2b2b38"/><path d="M84 40 l12 -6 l-3 10 z" fill="#2b2b38"/>'
    :role==='mute'?'<rect x="33" y="60" width="34" height="9" rx="2" fill="#eee" stroke="#bbb" transform="rotate(-12 50 64)"/><rect x="33" y="60" width="34" height="9" rx="2" fill="#eee" stroke="#bbb" transform="rotate(12 50 64)"/>'
    :role==='deaf'?'<path d="M16 34 Q50 -6 84 34" stroke="#d33" stroke-width="7" fill="none"/><circle cx="12" cy="47" r="13" fill="#e44"/><circle cx="88" cy="47" r="13" fill="#e44"/><circle cx="12" cy="47" r="6" fill="#ff8a80"/><circle cx="88" cy="47" r="6" fill="#ff8a80"/>':'';
  const eyes=role==='blind'?'':'<circle cx="40" cy="43" r="4.5" fill="#222"/><circle cx="60" cy="43" r="4.5" fill="#222"/><circle cx="41.5" cy="41.5" r="1.5" fill="#fff"/><circle cx="61.5" cy="41.5" r="1.5" fill="#fff"/>';
  const mouth=role==='mute'?'':'<path d="M42 66 Q50 73 58 66" stroke="#5a3a1a" stroke-width="3" fill="none" stroke-linecap="round"/>';
  return `<svg class="monkey" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
  <circle cx="13" cy="47" r="12" fill="#8b5a2b"/><circle cx="87" cy="47" r="12" fill="#8b5a2b"/>
  <circle cx="13" cy="47" r="6" fill="#f1c27d"/><circle cx="87" cy="47" r="6" fill="#f1c27d"/>
  <circle cx="50" cy="50" r="37" fill="#8b5a2b"/>
  <ellipse cx="40" cy="44" rx="13" ry="12" fill="#f1c27d"/><ellipse cx="60" cy="44" rx="13" ry="12" fill="#f1c27d"/>
  <ellipse cx="50" cy="62" rx="24" ry="17" fill="#f1c27d"/>
  ${eyes}<ellipse cx="46" cy="56" rx="2" ry="1.5" fill="#5a3a1a"/><ellipse cx="54" cy="56" rx="2" ry="1.5" fill="#5a3a1a"/>${mouth}${acc}</svg>`;
}

/* numbers as dot groups so the Blind monkey can "see" them (shapes, not text) */
function dots(n){return '<span class="dots">'+'●'.repeat(n)+'</span>';}
function numFor(role,n){return role==='blind'?dots(n):'<b>'+n+'</b>';}

function colorFor(role,c){return role==='blind'?'#8e8e8e':COLORS[c];}

function edgeHTML(S,role){
  const e=S.edge;const B=role==='blind';
  const bats=Array.from({length:e.batteries},()=>'<span class="bat"></span>').join('')||(B?'':'<span class="muted">no batteries</span>');
  const inds=e.inds.map(i=>`<span class="ind"><i class="led ${i.lit?'on':''}"></i>${B?'<span class="scribble">▒▒▒</span>':esc(i.n)}</span>`).join('');
  const serial=B?'<span class="scribble">▒▒▒▒▒▒</span>':'SERIAL <b>'+esc(e.serial)+'</b>';
  return `<div class="edge" data-mod="-1"><div data-el="edge" class="edgein"><span class="serial">${serial}</span><span class="bats">${bats}</span>${inds}</div></div>`;
}

function modHead(m,role,i){
  return `<div class="mhead"><span class="mnum">${numFor(role,i+1)}</span><span class="mname">${role==='blind'?'<span class="scribble">▒▒▒▒▒</span>':TYPE_NAMES[m.type]}</span><i class="led ${m.solved?'on':''}"></i></div>`;
}

const MOD_HTML={
  wires(m,role){
    return '<div class="wires">'+m.w.map((w,i)=>`<div class="wire ${w.cut?'cut':''}" data-el="w${i}" data-a="cut" data-arg="${i}"><i class="term"></i><span class="wbar" style="--wc:${colorFor(role,w.c)}"><span></span><span></span></span><i class="term"></i></div>`).join('')+'</div>';
  },
  button(m,role){
    const B=role==='blind';const strip=m.held?(B?'#d9d9d9':COLORS[m.strip]||'#fff'):'#333';
    return `<div class="btnmod"><div class="bigbtn ${m.held?'held':''}" data-el="btn" data-a="hold" style="--bc:${colorFor(role,m.color)};--tc:${m.color==='white'||m.color==='yellow'?'#222':'#fff'}">${B?'':'<span>'+m.label+'</span>'}</div>
      <div class="strip ${m.held?'lit':''}" data-el="strip" style="--sc:${strip}"></div></div>`;
  },
  keypad(m,role){
    return '<div class="keypad">'+m.syms.map((s,i)=>`<div class="key ${m.done[i]?'done':''}" data-el="k${i}" data-a="press" data-arg="${i}"><i class="led ${m.done[i]?'on':''}"></i><span class="sym">${s}</span></div>`).join('')+'</div>';
  },
  simon(m,role){
    const pads=SIMON_POS.map(p=>`<div class="pad pad-${p}" data-el="s${p}" data-a="press" data-arg="${p}" data-color="${m.pos[p]}" style="--pc:${colorFor(role,m.pos[p])}"></div>`).join('');
    const stage=Array.from({length:m.seq.length},(_,i)=>`<i class="led ${i<m.stage-1?'on':''}"></i>`).join('');
    return `<div class="simon">${pads}<div class="simon-mid"></div></div><div class="stages">${stage}</div>`;
  },
  maze(m,role,S){
    const mk=S.rules.maze.mazes[m.mz].m;let cells='';
    for(let c=0;c<36;c++){
      let inner='<i class="mdot"></i>';
      if(c===m.me)inner='<i class="mme"></i>';else if(c===m.goal)inner='<i class="mgoal"></i>';else if(mk.includes(c))inner='<i class="mmark"></i>';
      cells+=`<div class="mcell" data-el="c${c}">${inner}</div>`;
    }
    const arrow=(d,ch)=>`<button class="marrow ma-${d}" data-el="${d}" data-a="move" data-arg="${d}">${ch}</button>`;
    return `<div class="mazewrap ${role==='blind'?'gray':''}">${arrow('up','▲')}${arrow('left','◀')}<div class="mgrid">${cells}</div>${arrow('right','▶')}${arrow('down','▼')}</div>`;
  }
};

const BRAILLE=['','⠁','⠃','⠉','⠙','⠑','⠋'];
const ARROW_CH={up:'▲',right:'▶',down:'▼',left:'◀'};
MOD_HTML.direction=function(m,role){
  const r=m.rounds[Math.min(m.round,m.rounds.length-1)];const B=role==='blind';
  const prog=m.rounds.map((_,i)=>`<i class="led ${i<m.round?'on':''}"></i>`).join('');
  const rev=typeof C!=='undefined'&&C.reveal&&C.reveal[m.id]>Date.now();
  const mid=m.solved?'✔':B?(rev?dots(r.n):`<span class="braille">${BRAILLE[r.n]}</span>`):'<span class="plate"></span>';
  const arrow=d=>`<button class="darrow da-${d}" data-el="d${d}" data-a="press" data-arg="${d}">${ARROW_CH[d]}</button>`;
  return `<div class="dirmod"><i class="dlight" data-el="light" style="--lc:${m.solved?'#333':colorFor(role,r.light)}"></i>
    ${arrow('up')}${arrow('left')}<div class="dmid" data-el="mid" ${B&&!m.solved?'data-read="1"':''}>${mid}</div>${arrow('right')}${arrow('down')}</div><div class="stages">${prog}</div>`;
};
MOD_HTML.pressure=function(m,role){
  const B=role==='blind';
  const arc=B?'<path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="#eee" stroke-width="10"/>'
    :'<path d="M10 60 A50 50 0 0 1 85.4 16.7" fill="none" stroke="#1e63d6" stroke-width="10"/><path d="M85.4 16.7 A50 50 0 0 1 110 60" fill="none" stroke="#e53935" stroke-width="10"/>';
  return `<div class="presmod"><svg viewBox="0 0 120 66" class="gauge" data-el="gauge">${arc}<line class="needle" x1="60" y1="60" x2="60" y2="16" stroke="${B?'#fff':'#111'}" stroke-width="4" stroke-linecap="round" data-mod="${m.id}"/><circle cx="60" cy="60" r="6" fill="${B?'#fff':'#111'}"/></svg>
    <div class="presbtn" data-el="pbtn" data-a="press"></div></div>`;
};
function modHTML(m,role,i,S){
  return `<div class="mod mod-${m.type} ${m.solved?'solved':''}" data-mod="${i}">${modHead(m,role,i)}<div class="mbody">${MOD_HTML[m.type](m,role,S)}</div><div class="smoke">💨💨</div></div>`;
}
function bombHTML(S,role){
  let h=edgeHTML(S,role)+'<div class="mods">';
  S.mods.forEach((m,i)=>{h+=modHTML(m,role,i,S);});
  return h+'</div>';
}

/* ---------------- manual ---------------- */
function cw(c){return `<span class="cw" style="--c:${COLORS[c]||'#999'}">${c}</span>`;}
function condText(c){
  switch(c.k){case 'none':return `there are no ${cw(c.X)} wires`;case 'many':return `there is more than one ${cw(c.X)} wire`;
    case 'one':return `there is exactly one ${cw(c.X)} wire`;case 'last':return `the last wire is ${cw(c.X)}`;
    case 'oddhas':return `the last digit of the serial number is odd and there is at least one ${cw(c.X)} wire`;
    case 'bat':return `there are more than ${c.b} batteries on the bomb`;}
  return '?';
}
function actText(a){switch(a.k){case 'idx':return `cut the <b>${ORD[a.i]}</b> wire`;case 'last':return 'cut the <b>last</b> wire';
  case 'firstOf':return `cut the <b>first</b> ${cw(a.X)} wire`;case 'lastOf':return `cut the <b>last</b> ${cw(a.X)} wire`;}return '?';}
function bCondText(c){switch(c.k){case 'colLab':return `the button is ${cw(c.C)} and says “${c.L}”`;
  case 'batLab':return `there are more than ${c.b} batteries and the button says “${c.L}”`;case 'col':return `the button is ${cw(c.C)}`;
  case 'lit':return `there is a lit indicator labelled <b>${c.n}</b>`;case 'lab':return `the button says “${c.L}”`;
  case 'bat':return `there are more than ${c.b} batteries on the bomb`;}return '?';}
function bActText(a){return a==='tap'?'<b>tap</b> it (press and release right away)':'<b>hold</b> it (see “Releasing a held button”)';}

function mazeSVG(mz,small){
  const s=small?18:26,N=6,W=N*s+4;let p='';
  for(let c=0;c<36;c++){const x=(c%6)*s+2,y=((c/6)|0)*s+2,v=mz.cells[c];
    if(!(v&1))p+=`M${x} ${y}h${s}`;if(!(v&8))p+=`M${x} ${y}v${s}`;if(!(v&2))p+=`M${x+s} ${y}v${s}`;if(!(v&4))p+=`M${x} ${y+s}h${s}`;}
  const mk=mz.m.map(c=>`<circle cx="${(c%6)*s+2+s/2}" cy="${((c/6)|0)*s+2+s/2}" r="${s*0.32}" fill="none" stroke="#2e9e44" stroke-width="2.5"/>`).join('');
  let dd='';for(let c=0;c<36;c++)dd+=`<circle cx="${(c%6)*s+2+s/2}" cy="${((c/6)|0)*s+2+s/2}" r="1.6" fill="#999"/>`;
  return `<svg viewBox="0 0 ${W} ${W}" width="${W}" height="${W}"><rect x="0" y="0" width="${W}" height="${W}" fill="#fffdf4"/>${dd}${mk}<path d="${p}" stroke="#222" stroke-width="2.5" stroke-linecap="round"/></svg>`;
}

const MANUAL={
  intro(S){
    const n=S.mods.length;
    return `<h3>📖 Bomb Disposal Manual</h3><p>This bomb has <b>${n}</b> module${n>1?'s':''}. Defuse all of them before the timer runs out. Too many mistakes = 💥.</p>
     <p><b>You can't talk.</b> Use the gesture wheel: numbers, colors, ✂️ cut, 👇 tap, ✊ hold, arrows… Only the 🙉 Deaf monkey sees your gestures – the 🙈 Blind monkey is blind. You can hear both of them (voice + chat): 🙈 tells you what they feel with their hands, 🙉 sees the colors and the serial number but can't hear any questions.</p>
     <p><b>Edgework:</b> the bomb case shows a <b>serial number</b>, <b>batteries</b> and sometimes <b>indicators</b> (3-letter labels with a light). Some rules need them, ask the Deaf monkey.</p>
     <p>Modules on this bomb: ${[...new Set(S.mods.map(m=>m.type))].map(t=>'<b>'+TYPE_NAMES[t]+'</b>').join(', ')}.</p>`;
  },
  wires(S){
    const R=S.rules.wires;const ns=[...new Set(S.mods.filter(m=>m.type==='wires').map(m=>m.w.length))];
    let h=`<h3>✂️ Wires</h3><p>Wires are counted from the top. Cut exactly one wire: the first rule that matches wins. Wrong wire = strike.</p>`;
    for(const n of [3,4,5,6]){
      h+=`<div class="rule ${ns.includes(n)?'':'dim'}"><h4>${n} wires</h4><ol>`+R[n].cl.map(c=>`<li>If ${condText(c.cond)}, ${actText(c.act)}.</li>`).join('')+`<li>Otherwise, ${actText(R[n].other)}.</li></ol></div>`;
    }
    return h;
  },
  button(S){
    const R=S.rules.button;
    return `<h3>🔴 The Button</h3><p>Follow the first rule that matches:</p><ol>`+R.cl.map(c=>`<li>If ${bCondText(c.cond)}, ${bActText(c.act)}.</li>`).join('')+`<li>Otherwise, ${bActText(R.other)}.</li></ol>
     <h4>Releasing a held button</h4><p>While the button is held, a colored strip lights up next to it. Release when the countdown timer shows this digit <b>in any position</b>:</p>
     <ul class="strip-tbl">${['blue','white','yellow','red'].map(c=>`<li>${cw(c)} strip → <b>${R.strip[c]}</b></li>`).join('')}<li>any other color → <b>${R.strip.other}</b></li></ul>`;
  },
  keypad(S){
    return `<h3>🔣 Symbol Keypad</h3><p>Exactly one column below contains all 4 symbols on the keypad. Press the 4 keys in the order they appear in that column, top to bottom. Wrong key = strike.</p>
     <div class="kcols">${S.rules.keypad.cols.map((c,i)=>`<div class="kcol"><div class="kh">${String.fromCharCode(65+i)}</div>${c.map(s=>'<div>'+s+'</div>').join('')}</div>`).join('')}</div>`;
  },
  simon(S){
    const tbl=(t,name)=>`<table class="stbl"><tr><th>${name}</th>${SIMON_COLORS.map(c=>'<th>'+cw(c)+' flashes</th>').join('')}</tr>`+
      [0,1,2].map(k=>`<tr><td>${k===2?'2+':k} strike${k===1?'':'s'}</td>${SIMON_COLORS.map(c=>'<td>press '+cw(t[k][c])+'</td>').join('')}</tr>`).join('')+'</table>';
    return `<h3>🟡 Simon Says</h3><p>The pads flash a sequence that grows every stage. Each time, press the <b>whole sequence so far</b>, translating every flashed color with the table. Wrong pad = strike and the stage restarts. Note: the table changes after a strike!</p>
     <p><b>Serial number has a vowel (A, E, I, O, U):</b></p>${tbl(S.rules.simon.v,'vowel')}<p><b>No vowel:</b></p>${tbl(S.rules.simon.n,'no vowel')}`;
  },
  direction(S){
    const R=S.rules.direction;
    return `<h3>🧭 Direction</h3><p>Four arrows around a middle panel, a light in the top-right corner. The middle panel has a <b>Braille number</b>: only the 🙈 Blind monkey can read it (by touching it). The 🙉 Deaf monkey sees the light color.</p>
     <p>Find the row for the number and the column for the light, press that arrow. Do it <b>4 rounds</b> in a row (number and light change every round). Wrong arrow = strike, same round again.</p>
     <table class="stbl"><tr><th>#</th>${DIR_LIGHTS.map(c=>'<th>'+cw(c)+' light</th>').join('')}</tr>${R.map((row,i)=>`<tr><td><b>${i+1}</b></td>${row.map(d=>'<td class="arr">'+ARROW_CH[d]+'</td>').join('')}</tr>`).join('')}</table>`;
  },
  pressure(S){
    return `<h3>⏲️ Pressure (chaos)</h3><p>A chaos module never gets solved: it just has to be kept alive until every other module is done.</p>
     <p>The needle keeps rising from <span class="cw" style="--c:#1e63d6">blue</span> into <span class="cw" style="--c:#e53935">red</span>. Each press of the big round button pushes it back down a bit. If the needle hits the end = <b>strike</b> (then it drops back a little and keeps rising).</p>
     <p>The 🙈 Blind monkey can see the needle as an outline but not the colors. Someone should keep an eye on it and call for a pause.</p>`;
  },
  maze(S){
    return `<h3>🌀 Invisible Maze</h3><p>The maze module shows two green circles. Find the maze below with circles in the same places. Guide the <b>square</b> (you) to the <b>triangle</b> with the arrows. Walls are invisible on the bomb: walking into one = strike.</p>
     <div class="mazes">${S.rules.maze.mazes.map((mz,i)=>`<div class="mzbox"><div class="kh">Maze ${i+1}</div>${mazeSVG(mz,true)}</div>`).join('')}</div>`;
  }
};
function manualPages(S){return ['intro'].concat(ALL_TYPES.concat(['pressure']).filter(t=>S.mods.some(m=>m.type===t)));}
function manualHTML(S,page){
  const pages=manualPages(S);if(!pages.includes(page))page='intro';
  const tabs=pages.map(p=>`<button class="mtab ${p===page?'on':''}" data-page="${p}">${p==='intro'?'📖 Intro':TYPE_NAMES[p]}</button>`).join('');
  return `<div class="manual"><div class="mtabs">${tabs}</div><div class="mpage">${MANUAL[page](S)}</div></div>`;
}

/* ---------------- emotes ---------------- */
const EMOTES=[
  {g:'Gestures',items:[['wave','👋'],['yes','👍'],['no','👎'],['what','❓'],['panic','😱'],['please','🙏'],['shh','🤫'],['party','🎉'],['look','👀'],['done','✅']]},
  {g:'Actions',items:[['cut','✂️'],['tap','👇'],['hold','✊'],['letgo','🖐️'],['up','⬆️'],['down','⬇️'],['left','⬅️'],['right','➡️'],['wait','⏳'],['this','👉']]},
  {g:'Numbers',items:[1,2,3,4,5,6,7,8,9,10].map(n=>['n'+n,String(n)])},
  {g:'Color cards',items:WIRE_COLORS.map(c=>['c_'+c,c])},
];
function emoteFace(e,role){
  if(isNumEmote(e))return role==='blind'?dots(+e.slice(1)):`<b class="num">${e.slice(1)}</b>`;
  if(e.startsWith('c_')){const c=e.slice(2);return `<i class="card" style="--c:${colorFor(role,c)}"></i>`;}
  for(const g of EMOTES)for(const it of g.items)if(it[0]===e)return it[1];
  if(e==='banana')return '🍌';if(e==='slap')return '🖐️💥';
  return '❔';
}
