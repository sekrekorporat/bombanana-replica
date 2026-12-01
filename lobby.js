/* BOMBANANA fan replica – comic lobby (checklist A3 role carousel, A5 ready, A6 level dial, A8 left rail, A9 volume, A4 dice).
   Layout follows the real lobby (orange comic sunburst, three monkey cards, code at the top, INVITE top-right,
   back/manual/settings rail top-left, dice right, MODS bottom-left, START bottom-right, level dial at the bottom),
   drawn with original SVG/CSS. Stateless: call renderComicLobby(el, model, handlers) whenever the lobby changes.
   model = {code, me, isHost, players:[{id,name,role:'blind'|'mute'|'deaf'|null,ready,talking}], level, levels:[{name,time,strikes}], cleared:[i]}
   handlers = {role(r), ready(bool), random(), level(i), start(), invite(), back(), manual(), settings(), mods(), volume(id,v)} */
const ROLES = [['blind', 'BLIND'], ['mute', 'MUTE'], ['deaf', 'DEAF']];
const CSS = `
.cl{position:relative;min-height:100vh;overflow:hidden;font-family:"Trebuchet MS",system-ui,sans-serif;color:#1b2a6b;
 background:radial-gradient(circle at 50% 55%,#b58cff 0 18%,transparent 18.5%),repeating-conic-gradient(from 0deg at 50% 55%,#7a4be0 0 7.5deg,#6238c9 7.5deg 15deg);}   /* purple comic sunburst like the real lobby (was orange) */
.cl:before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(170,40,0,.18) 18%,transparent 20%);background-size:34px 34px;pointer-events:none}
.cl-code{position:absolute;top:10px;left:50%;transform:translateX(-50%);font:800 15px/1 monospace;color:#2f8a3a;background:#1b2a6b;padding:6px 14px;border-radius:0 0 10px 10px;letter-spacing:2px}
.cl-code b{color:#fff}
.cl-eye{background:none;border:0;cursor:pointer;font-size:14px;padding:0 0 0 6px}
.cl-code{z-index:6}
.cl-rail{position:absolute;left:10px;top:10px;display:grid;gap:8px}
.cl-btn{border:4px solid #1b2a6b;background:#3a6ee8;color:#fff;border-radius:14px;font:900 20px/1 system-ui;min-width:52px;height:52px;cursor:pointer;box-shadow:0 4px 0 #1b2a6b;transform:skew(-4deg)}
.cl-btn:active{transform:translateY(3px) skew(-4deg);box-shadow:0 1px 0 #1b2a6b}
.cl-invite{position:absolute;right:14px;top:12px;background:#38c24f;font-size:22px;padding:0 22px;border-radius:16px 16px 16px 4px}
.cl-dice{position:absolute;right:14px;top:90px;background:#fff;color:#1b2a6b}
.cl-cards{position:relative;display:flex;justify-content:center;align-items:flex-end;gap:2vw;padding:86px 10px 0;z-index:1}
.cl-card{position:relative;width:min(28vw,260px);text-align:center;transition:transform .15s}
.cl-card.me{transform:translateY(-14px) scale(1.06)}
.cl-card svg{width:100%;filter:drop-shadow(0 6px 0 rgba(27,42,107,.35))}
.cl-tag{display:inline-block;background:#fffbe8;border:4px solid #1b2a6b;border-radius:40px;padding:4px 16px 6px;margin-bottom:6px;min-width:70%}
.cl-tag .r{font:900 clamp(16px,2.6vw,26px)/1 "Arial Black",system-ui;color:#f2a516;-webkit-text-stroke:1.5px #1b2a6b;letter-spacing:1px}
.cl-tag .n{font:800 clamp(11px,1.6vw,15px)/1.3 system-ui;color:#2b55c4}
.cl-tag .mic{font-size:.9em}.cl-tag .mic.talk{filter:drop-shadow(0 0 4px #38c24f)}
.cl-sw{position:absolute;top:8px;font:900 26px/1 system-ui;color:#ffd34d;-webkit-text-stroke:2px #1b2a6b;cursor:pointer;background:none;border:0}
.cl-sw.l{left:-6px}.cl-sw.r{right:-6px}
.cl-rdy{display:inline-block;margin-top:4px;font:900 13px/1 system-ui;padding:5px 10px;border-radius:8px;border:3px solid #1b2a6b;background:#e23b3b;color:#fff}
.cl-rdy.on{background:#38c24f}
.cl-vol{width:80%;accent-color:#2b55c4}
.cl-empty{opacity:.9}.cl-empty .cl-tag .n{color:#8a7fb0}
.cl-dial{position:absolute;left:50%;bottom:-150px;transform:translateX(-50%);width:min(560px,92vw);height:300px;border-radius:50%;background:#ffd34d;border:6px solid #1b2a6b;box-shadow:inset 0 0 0 10px #f2a516;z-index:2;text-align:center}
.cl-dial .lv{margin-top:16px;font:900 54px/1 "Arial Black",system-ui;color:#e4382b;-webkit-text-stroke:2px #1b2a6b}
.cl-dial .nb{position:absolute;top:30px;font:900 26px/1 system-ui;color:#f2a516}.cl-dial .nb.l{left:28%}.cl-dial .nb.r{right:28%}
.cl-dial .info{font:800 14px/1.4 system-ui;color:#1b2a6b}
.cl-dial .ar{position:absolute;top:24px;font:900 30px/1 system-ui;background:#3a6ee8;color:#fff;border:4px solid #1b2a6b;border-radius:12px;width:48px;height:44px;cursor:pointer}
.cl-dial .ar.l{left:12%}.cl-dial .ar.r{right:12%}
.cl-mods{position:absolute;left:0;bottom:16px;background:#ff7418;font-size:22px;padding:0 26px;border-radius:0 16px 16px 0;z-index:3}
.cl-start{position:absolute;right:0;bottom:16px;background:#e4382b;font-size:26px;padding:0 30px;height:64px;border-radius:16px 0 0 16px;z-index:3}
.cl-start[disabled]{background:#9a8f86;cursor:not-allowed}
.cl-why{position:absolute;right:12px;bottom:86px;font:800 12px system-ui;color:#fff;text-shadow:0 1px 2px #1b2a6b;z-index:3}
/* phones (v6): one top row (rail left, INVITE right), code + dice on the second row, cards below, dial raised so MODS / START never cover it */
@media (max-width:600px){
 .cl{background:radial-gradient(circle at 50% 40%,#b58cff 0 26%,transparent 26.5%),repeating-conic-gradient(from 0deg at 50% 40%,#7a4be0 0 7.5deg,#6238c9 7.5deg 15deg)}
 .cl-rail{display:flex;gap:6px;left:8px;top:8px;z-index:6}
 .cl-btn{min-width:42px;height:42px;font-size:17px;border-width:3px;border-radius:12px}
 .cl-invite{right:8px;top:8px;font-size:16px;padding:0 14px}
 .cl-code{top:60px;border-radius:10px;font-size:13px;white-space:nowrap}
 .cl-dice{right:8px;top:58px}
 .cl-cards{padding:max(128px,19vh) 4px 0;gap:1vw}
 .cl-card{width:31vw}
 .cl-tag{padding:3px 6px 5px;min-width:0;border-width:3px;max-width:100%;box-sizing:border-box}
 .cl-tag .n{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .cl-sw{font-size:20px;top:4px}.cl-sw.l{left:-4px}.cl-sw.r{right:-4px}
 .cl-rdy{font-size:11px;padding:4px 7px}
 .cl-dial{bottom:-86px;width:96vw}
 .cl-dial .ar.l{left:7%}.cl-dial .ar.r{right:7%}
 .cl-mods{font-size:17px;padding:0 16px;height:48px;bottom:12px}
 .cl-start{font-size:19px;padding:0 18px;height:52px;bottom:12px}
 .cl-why{bottom:70px}
}
`;
function monkey(role, empty) {   // original flat comic monkey
  if (empty) return `<svg viewBox="0 0 200 220" class="cl-q"><g stroke="#fff" stroke-width="8" paint-order="stroke" fill="#2a1a66">
  <ellipse cx="100" cy="190" rx="70" ry="40"/><circle cx="36" cy="92" r="22"/><circle cx="164" cy="92" r="22"/><circle cx="100" cy="90" r="62"/></g>
  <text x="100" y="128" text-anchor="middle" font-family="Arial Black,Impact,system-ui" font-weight="900" font-size="104" fill="#ffd34d" stroke="#1b2a6b" stroke-width="5" paint-order="stroke">?</text></svg>`;   // SPEC A15: nobody picked this role yet
  const acc = role === 'blind' ? `<path d="M38 74 Q100 58 162 74 L160 96 Q100 82 40 96Z" fill="#e23b3b" stroke="#7a1010" stroke-width="3"/><path d="M160 80 l18 -6 l-4 16z" fill="#e23b3b"/>`
    : role === 'mute' ? `<g stroke="#7a1010" stroke-width="3"><path d="M72 118 L128 140" stroke="#e23b3b" stroke-width="14" stroke-linecap="round"/><path d="M72 140 L128 118" stroke="#e23b3b" stroke-width="14" stroke-linecap="round"/></g><rect x="136" y="150" width="34" height="48" rx="6" fill="#2b55c4" stroke="#1b2a6b" stroke-width="4"/>`
    : `<path d="M30 92 Q30 20 100 20 Q170 20 170 92" fill="none" stroke="#c8c8d8" stroke-width="10"/><ellipse cx="30" cy="96" rx="20" ry="28" fill="#e23b3b" stroke="#7a1010" stroke-width="4"/><ellipse cx="170" cy="96" rx="20" ry="28" fill="#e23b3b" stroke="#7a1010" stroke-width="4"/>`;
  const eyes = role === 'blind' ? '' : `<path d="M78 84 q8 -8 16 0" stroke="#1b2a6b" stroke-width="5" fill="none"/><path d="M106 84 q8 -8 16 0" stroke="#1b2a6b" stroke-width="5" fill="none"/>`;
  const mouth = role === 'mute' ? '' : `<path d="M84 124 Q100 136 116 124" stroke="#5a2a10" stroke-width="4" fill="none"/>`;
  return `<svg viewBox="0 0 200 220"><g stroke="#fff" stroke-width="8" paint-order="stroke">
  <ellipse cx="100" cy="190" rx="70" ry="40" fill="#8b4f2a"/>
  <circle cx="36" cy="92" r="22" fill="#8b4f2a"/><circle cx="164" cy="92" r="22" fill="#8b4f2a"/>
  <circle cx="100" cy="90" r="62" fill="#8b4f2a"/></g>
  <circle cx="36" cy="92" r="12" fill="#e8a877"/><circle cx="164" cy="92" r="12" fill="#e8a877"/>
  <path d="M60 96 Q60 70 82 72 Q100 80 118 72 Q140 70 140 96 Q140 140 100 142 Q60 140 60 96Z" fill="#e8a877"/>
  <path d="M90 30 q10 -18 22 -4" fill="#8b4f2a" stroke="#5a2a10" stroke-width="3"/>
  ${eyes}<ellipse cx="100" cy="108" rx="9" ry="6" fill="#8b4f2a"/>${mouth}${acc}
  <ellipse cx="70" cy="196" rx="20" ry="14" fill="#fff" stroke="#ccc" stroke-width="2"/><ellipse cx="130" cy="196" rx="20" ry="14" fill="#fff" stroke="#ccc" stroke-width="2"/></svg>`;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
export function lobbyStartable(m) {   // START only when 3 players, 3 distinct roles, everyone ready (host decides)
  const ps = m.players || []; const roles = new Set(ps.map(p => p.role).filter(Boolean));
  if (ps.length < 3) return [false, 'Waiting for 3 monkeys (' + ps.length + '/3) – share INVITE'];
  if (roles.size < 3) return [false, 'Each monkey needs a different role'];
  const nr = ps.filter(p => !p.ready).map(p => p.name); if (nr.length) return [false, 'Not ready: ' + nr.join(', ')];
  if (!m.isHost) return [false, 'Host starts the bomb'];
  return [true, ''];
}
export function renderComicLobby(el, m, h) {
  if (!document.getElementById('cl-css')) { const st = document.createElement('style'); st.id = 'cl-css'; st.textContent = CSS; document.head.appendChild(st); }
  h = h || {}; const me = (m.players || []).find(p => p.id === m.me) || {};
  const lv = m.levels || [], i = m.level || 0, L = lv[i] || { name: 'Custom', time: 300, strikes: 3 };
  const [ok, why] = lobbyStartable(m);
  let cards = '';
  for (const [r, R] of ROLES) {
    const p = (m.players || []).find(x => x.role === r);
    const mine = me.role === r;
    cards += `<div class="cl-card rolecard ${mine ? 'me' : ''} ${p ? '' : 'cl-empty'}" data-role="${r}">
      ${mine ? '<button class="cl-sw l" data-sw="-1" title="previous role">⇦</button><button class="cl-sw r" data-sw="1" title="next role">⇨</button>' : ''}
      <div class="cl-tag"><div class="r">${R}</div><div class="n">${p ? esc(p.name) + ` <span class="mic ${p.talking ? 'talk' : ''}">🎙</span>` : 'tap to take'}</div></div>
      ${monkey(r, !p)}
      ${p ? `<div class="cl-rdy ${p.ready ? 'on' : ''}">${p.ready ? 'READY' : 'UNREADY'}</div>` : ''}
      ${p && p.id !== m.me && h.volume ? `<div><input class="cl-vol" type="range" min="0" max="100" value="${p.vol ?? 100}" data-vol="${esc(p.id)}" title="${esc(p.name)} volume"></div>` : ''}
    </div>`;
  }
  el.innerHTML = `<div class="cl">
    <div class="cl-code">LOBBY CODE <b data-code="${esc(m.code || '----')}">${window.__hideCode ? '••••' : esc(m.code || '----')}</b> <button class="cl-eye" data-eye title="Hide / show the code (for streamers)">${window.__hideCode ? '🙈' : '👁'}</button></div>
    <div class="cl-rail"><button class="cl-btn" data-a="back" title="Back">⬅</button><button class="cl-btn" data-a="manual" title="Manual">📖</button><button class="cl-btn" data-a="settings" title="Settings">⚙</button></div>
    <button class="cl-btn cl-invite" data-a="invite">INVITE</button>
    ${m.isHost ? '<button class="cl-btn cl-dice" data-a="random" title="Random roles">🎲</button>' : ''}
    <div class="cl-cards">${cards}</div>
    <div class="cl-dial">
      ${m.isHost ? `<button class="ar l" data-lv="-1">◀</button><button class="ar r" data-lv="1">▶</button>` : ''}
      ${i > 0 ? `<div class="nb l">${i}</div>` : ''}<div class="lv">${i + 1}</div>${i < lv.length - 1 ? `<div class="nb r">${i + 2}</div>` : ''}
      <div class="info">${esc(L.name)}${(m.cleared || []).includes(i) ? ' ⭐' : ''}<br>💣 ${'✖'.repeat(L.strikes)} &nbsp; ⏱ ${fmt(L.time)}</div>
    </div>
    <button class="cl-btn cl-mods" data-a="mods">MODS</button>
    ${!me.ready ? '<button id="btnReady" class="cl-btn cl-start" data-a="ready">READY</button>' : m.isHost ? `<button id="btnStart" class="cl-btn cl-start" data-a="start" ${ok ? '' : 'disabled'}>START</button>` : '<button class="cl-btn cl-start" disabled>WAITING…</button>'}
    ${me.ready ? `<div class="cl-why">${esc(why)}${me.ready ? ' · <u data-a="unready" style="cursor:pointer">unready</u>' : ''}</div>` : ''}
  </div>`;
  { const eye = el.querySelector('[data-eye]'); if (eye) eye.onclick = e => { e.stopPropagation(); window.__hideCode = !window.__hideCode; const b = el.querySelector('.cl-code b'); b.textContent = window.__hideCode ? '••••' : b.dataset.code; eye.textContent = window.__hideCode ? '🙈' : '👁'; }; }
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a;
    if (a === 'ready') h.ready && h.ready(true); else if (a === 'unready') h.ready && h.ready(false); else h[a] && h[a](); });
  el.querySelectorAll('[data-role]').forEach(c => c.onclick = e => { if (e.target.closest('[data-sw],input')) return; h.role && h.role(c.dataset.role); });
  el.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { const k = ROLES.findIndex(r => r[0] === me.role); h.role && h.role(ROLES[(k + +b.dataset.sw + 3) % 3][0]); });
  el.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { const n = Math.max(0, Math.min(lv.length - 1, i + +b.dataset.lv)); h.level && h.level(n); });
  el.querySelectorAll('[data-vol]').forEach(s => s.oninput = () => h.volume && h.volume(s.dataset.vol, +s.value / 100));
}
