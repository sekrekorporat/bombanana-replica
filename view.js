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

/* ---------------- manual (Mute only, SPEC V5): one page per module type on this bomb ---------------- */
function manualIntro(S){
  const n=S.mods.filter(m=>!m.chaos).length,ch=S.mods.filter(m=>m.chaos).length;
  return `<h3>📖 Bomb Defusal Manual</h3><p>This bomb has <b>${n}</b> module${n>1?'s':''} to defuse${ch?` and <b>${ch}</b> chaos module${ch>1?'s':''} to keep under control`:''}. Too many strikes = 💥.</p>
   <p><b>You can't talk and you never see the bomb.</b> Listen to the 🙈 Blind monkey (Braille numbers, sounds) and the 🙉 Deaf monkey (colours, lights, screens). Answer with the gesture wheel: 👍 yes, 👎 no, 🫵 "name the colours one by one", 🤫 wait, 🔄 next, numbers 1–10 (10 = 0), arrows.</p>
   <p>The 🙉 Deaf monkey can't hear: it only sees your gestures. Colours can't be gestured: let Deaf ask "red?", "blue?" and answer 👍/👎.</p>
   <p>Pages: ${[...new Set(S.mods.map(m=>m.type))].map(t=>'<b>'+TYPE_NAMES[t]+'</b>').join(', ')}.</p>`;
}
function manualPages(S){return ['intro'].concat(ALL_TYPES.filter(t=>S.mods.some(m=>m.type===t)));}
function manualHTML(S,page){
  const pages=manualPages(S);if(!pages.includes(page))page='intro';
  const tabs=pages.map(p=>`<button class="mtab ${p===page?'on':''}" data-page="${p}">${p==='intro'?'📖 Intro':MODS[p].name}</button>`).join('');
  return `<div class="manual"><div class="mtabs">${tabs}</div><div class="mpage">${page!=='intro'&&window.Parts&&Parts.SKETCHES[page]?'<div class="msk"><b class="mskt">'+MODS[page].name+' module</b>'+Parts.SKETCHES[page]+'</div>':''}${page==='intro'?manualIntro(S):MODS[page].manual(S)}</div></div>`;
}

/* ---------------- emotes ---------------- */
const EMOTES=[ // the real game's gesture wheel + number wheel (no colour cards: Mute can't show colours)
  {g:'Gestures',items:[['yes','👍'],['no','👎'],['you','🫵'],['wait','🤫'],['again','🔄'],['what','🤔'],['rude','🖕'],['wave','👋']]},
  {g:'Point',items:[['up','⬆️'],['down','⬇️'],['left','⬅️'],['right','➡️']]},
  {g:'Numbers (10 = 0)',items:[1,2,3,4,5,6,7,8,9,10].map(n=>['n'+n,String(n)])},
];
function emoteText(e){if(/^n\d+$/.test(e))return e.slice(1);for(const g of EMOTES)for(const it of g.items)if(it[0]===e)return it[1];if(e==='banana')return '🍌';if(e==='slap')return '🖐️';return '❔';}
function emoteFace(e,role){
  if(/^n\d+$/.test(e))return role==='blind'?dots(+e.slice(1)):`<b class="num">${e.slice(1)}</b>`;
  if(e.startsWith('c_')){const c=e.slice(2);return `<i class="card" style="--c:${colorFor(role,c)}"></i>`;}
  for(const g of EMOTES)for(const it of g.items)if(it[0]===e)return it[1];
  if(e==='banana')return '🍌';if(e==='slap')return '🖐️💥';
  return '❔';
}
