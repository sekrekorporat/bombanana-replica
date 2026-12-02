/* BOMBANANA fan replica – comic title screen (A1) and settings panel (A10), same art style as lobby.js. Original CSS/SVG.
   renderTitle(el, {create(), join(code), solo(), help(), name}) ; openSettings(parent, {onChange(settings)}) ; loadSettings()
   Settings are kept in localStorage 'bnr_settings': {master, voice, sfx (0..1), sens (0.2..2), quality:'3d'|'2d', hints:bool}. */
const CSS = `
.ct{position:relative;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;overflow:hidden;font-family:"Trebuchet MS",system-ui,sans-serif;
 background:radial-gradient(circle at 50% 42%,#fff3b0 0 9%,#ffd34d 9% 16%,transparent 16.5%),repeating-conic-gradient(from 0deg at 50% 42%,#7fb2ff 0 6deg,#5a8ef0 6deg 12deg)}
.ct-logo{font:900 clamp(44px,10vw,120px)/1 "Arial Black",Impact,system-ui;color:#e4382b;-webkit-text-stroke:3px #7a1010;text-shadow:0 6px 0 #f2a516,0 10px 0 #1b2a6b;transform:rotate(-4deg) skew(-6deg);letter-spacing:-2px}
.ct-sub{font:800 16px system-ui;color:#fff;text-shadow:0 2px 0 #1b2a6b}
.ct-mk{display:flex;gap:2vw}.ct-mk div{width:min(20vw,150px);animation:ctb 1.6s ease-in-out infinite}.ct-mk div:nth-child(2){animation-delay:.2s}.ct-mk div:nth-child(3){animation-delay:.4s}
@keyframes ctb{50%{transform:translateY(-10px) rotate(3deg)}}
.ct-row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.ct-b{border:4px solid #1b2a6b;border-radius:16px;font:900 22px/1 system-ui;color:#fff;padding:14px 26px;cursor:pointer;box-shadow:0 5px 0 #1b2a6b;transform:skew(-5deg)}
.ct-b:active{transform:translateY(4px) skew(-5deg);box-shadow:0 1px 0 #1b2a6b}
.ct-in{border:4px solid #1b2a6b;border-radius:14px;font:900 20px system-ui;padding:10px 14px;width:9em;text-transform:uppercase;text-align:center}
.ct-foot{position:absolute;bottom:8px;font:600 11px system-ui;color:#fff;opacity:.85}
.st-dim{position:fixed;inset:0;background:rgba(10,20,60,.55);z-index:80;display:grid;place-items:center}
.st{background:#fffbe8;border:5px solid #1b2a6b;border-radius:22px;padding:18px 22px;min-width:min(420px,90vw);font:700 15px system-ui;color:#1b2a6b;box-shadow:0 8px 0 #1b2a6b}
.st h2{margin:0 0 10px;font:900 26px "Arial Black",system-ui;color:#e4382b}
.st label{display:grid;grid-template-columns:9em 1fr 3em;align-items:center;gap:8px;margin:8px 0}.st input[type=range]{accent-color:#2b55c4}
.st .seg button{border:3px solid #1b2a6b;background:#fff;border-radius:10px;font:800 14px system-ui;padding:6px 12px;margin-right:6px;cursor:pointer}.st .seg button.on{background:#38c24f;color:#fff}
.st .x{float:right;border:3px solid #1b2a6b;border-radius:10px;background:#e23b3b;color:#fff;font:900 16px system-ui;cursor:pointer}
`;
const css = () => { if (!document.getElementById('ct-css')) { const s = document.createElement('style'); s.id = 'ct-css'; s.textContent = CSS; document.head.appendChild(s); } };
const mk = (acc) => `<svg viewBox="0 0 200 200"><g stroke="#fff" stroke-width="8" paint-order="stroke"><circle cx="36" cy="92" r="22" fill="#8b4f2a"/><circle cx="164" cy="92" r="22" fill="#8b4f2a"/><circle cx="100" cy="95" r="64" fill="#8b4f2a"/></g>
 <path d="M60 100 Q60 74 82 76 Q100 84 118 76 Q140 74 140 100 Q140 146 100 148 Q60 146 60 100Z" fill="#e8a877"/><ellipse cx="100" cy="112" rx="9" ry="6" fill="#8b4f2a"/>${acc}</svg>`;
const ACC = {
  blind: `<path d="M38 80 Q100 64 162 80 L160 102 Q100 88 40 102Z" fill="#e23b3b" stroke="#7a1010" stroke-width="3"/><path d="M80 126 Q100 146 120 126Z" fill="#7a1010"/>`,
  deaf: `<path d="M30 96 Q30 24 100 24 Q170 24 170 96" fill="none" stroke="#c8c8d8" stroke-width="10"/><ellipse cx="30" cy="100" rx="20" ry="28" fill="#e23b3b" stroke="#7a1010" stroke-width="4"/><ellipse cx="170" cy="100" rx="20" ry="28" fill="#e23b3b" stroke="#7a1010" stroke-width="4"/><circle cx="86" cy="90" r="6" fill="#1b2a6b"/><circle cx="114" cy="90" r="6" fill="#1b2a6b"/><path d="M82 128 Q100 142 118 128" stroke="#5a2a10" stroke-width="5" fill="none"/>`,
  mute: `<circle cx="86" cy="90" r="6" fill="#1b2a6b"/><circle cx="114" cy="90" r="6" fill="#1b2a6b"/><path d="M72 120 L128 142M72 142 L128 120" stroke="#e23b3b" stroke-width="14" stroke-linecap="round"/>`,
};
export function renderTitle(el, h) {
  css(); h = h || {};
  el.innerHTML = `<div class="ct"><div class="ct-logo">BOMBANANA!</div><div class="ct-sub">fan replica · 3 monkeys · 1 bomb</div>
   <div class="ct-mk"><div>${mk(ACC.mute)}</div><div>${mk(ACC.deaf)}</div><div>${mk(ACC.blind)}</div></div>
   <input class="ct-in" id="ctName" maxlength="14" placeholder="NAME" value="${(h.name || '').replace(/"/g, '')}">
   <div class="ct-row"><button class="ct-b" style="background:#e4382b" data-a="create">PLAY</button><input class="ct-in" id="ctCode" maxlength="6" placeholder="CODE"><button class="ct-b" style="background:#38c24f" data-a="join">JOIN</button></div>
   <div class="ct-row"><button class="ct-b" style="background:#3a6ee8;font-size:16px" data-a="solo">SOLO TEST</button><button class="ct-b" style="background:#f2a516;font-size:16px" data-a="help">HOW TO PLAY</button><button class="ct-b" style="background:#9a5ae0;font-size:16px" data-a="settings">⚙</button></div>
   <div class="ct-foot">Unofficial fan replica, original code &amp; art. Not affiliated with the original developer.</div></div>`;
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a; if (a === 'join') h.join && h.join(el.querySelector('#ctCode').value.trim().toUpperCase()); else h[a] && h[a](el.querySelector('#ctName').value.trim()); });
}
export function loadSettings() {
  const d = { master: 1, voice: 1, sfx: 0.8, music: 0.5, sens: 1, quality: '3d', hints: true, shadows: true };
  try { return Object.assign(d, JSON.parse(localStorage.getItem('bnr_settings') || '{}')); } catch (e) { return d; }
}
export function openSettings(parent, opt) {
  css(); opt = opt || {}; const s = loadSettings();
  const w = document.createElement('div'); w.className = 'st-dim';
  const row = (k, label, min, max, step) => `<label>${label}<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}"><span data-v="${k}">${Math.round(s[k] * 100)}%</span></label>`;
  w.innerHTML = `<div class="st"><button class="x" data-x>✖</button><h2>SETTINGS</h2>${row('master', '🔊 Master', 0, 1, .05)}${row('voice', '🎙 Voice chat', 0, 1, .05)}${row('sfx', '💥 Effects', 0, 1, .05)}${row('music', '🎵 Music', 0, 1, .05)}${row('sens', '🖱 Look speed', .2, 2, .05)}
   <div>Graphics: <span class="seg"><button data-q="3d" class="${s.quality === '3d' ? 'on' : ''}">3D</button><button data-q="2d" class="${s.quality === '2d' ? 'on' : ''}">2D (light)</button></span></div>
   <div>🌐 Language: <span class="seg" data-noi18n><button data-lang="en" class="${(s.lang || 'en') === 'en' ? 'on' : ''}">English</button><button data-lang="id" class="${s.lang === 'id' ? 'on' : ''}">Indonesia</button><button data-lang="zh" class="${s.lang === 'zh' ? 'on' : ''}">中文</button></span></div>
   <label style="grid-template-columns:auto 1fr">Key hints<input type="checkbox" data-hints ${s.hints ? 'checked' : ''}></label>
   <label style="grid-template-columns:auto 1fr">Colour-blind letters (R G B Y on colours)<input type="checkbox" data-cb ${s.cb ? 'checked' : ''}></label>
   <label style="grid-template-columns:auto 1fr">Classic HUD (flat panels instead of the in-world HUD)<input type="checkbox" data-hud ${s.hud === 'classic' ? 'checked' : ''}></label>
   <label style="grid-template-columns:auto 1fr">Shadows (reload to apply)<input type="checkbox" data-shadows ${s.shadows !== false ? 'checked' : ''}></label></div>`;
  parent.appendChild(w);
  const save = () => { localStorage.setItem('bnr_settings', JSON.stringify(s)); opt.onChange && opt.onChange(Object.assign({}, s)); };
  w.querySelectorAll('[data-k]').forEach(i => i.oninput = () => { s[i.dataset.k] = +i.value; w.querySelector(`[data-v="${i.dataset.k}"]`).textContent = Math.round(+i.value * 100) + '%'; save(); });
  w.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { s.quality = b.dataset.q; w.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('on', x === b)); save(); });
  w.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { s.lang = b.dataset.lang; w.querySelectorAll('[data-lang]').forEach(x => x.classList.toggle('on', x === b)); save(); if (globalThis.I18N) I18N.set(s.lang); });   /* SPEC I18N1 */
  w.querySelector('[data-hints]').onchange = e => { s.hints = e.target.checked; save(); };
  w.querySelector('[data-shadows]').onchange = e => { s.shadows = e.target.checked; save(); };
  w.querySelector('[data-hud]').onchange = e => { s.hud = e.target.checked ? 'classic' : 'world'; save(); };   /* SPEC v11 DG1 */
  w.querySelector('[data-cb]').onchange = e => { s.cb = e.target.checked; save(); };
  const close = () => { w.remove(); opt.onClose && opt.onClose(); };
  w.querySelector('[data-x]').onclick = close; w.onclick = e => { if (e.target === w) close(); };
  return { close };
}
