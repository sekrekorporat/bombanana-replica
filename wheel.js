/* BOMBANANA fan replica – radial gesture wheel + separate number wheel (checklist C3, C4, B6 hint).
   Like the real game: a ring of round paper "stickers" around the screen centre; aim with the mouse/finger and
   release (or click/tap) to pick. Tab / the centre button switches to the number wheel 1–10 (no 0).
   Sticker art is original (SVG monkey face + emoji hand), nothing from the real game.
   Usage:
     import {Wheel} from './wheel.js';
     const w = new Wheel(document.body, {onPick:(id)=>Net.send({t:'emote',e:id}), ids:{numbers:n=>'n'+n}});
     keyboard: hold E to open, aim, release to send (w.bindKey('e')); or w.open() from a button.
   Ids sent: yes, no, you, wait, again, what, rude (gestures) and n1..n10 (numbers) – the same ids app.js already uses. */
const GESTURES = [
  ['yes', '👍', 'Yes'], ['wait', '🤫', 'Wait'], ['rude', '🖕', 'Rude'], ['what', '❓', 'Confused'],
  ['no', '👎', 'No'], ['again', '🔄', 'Again / next'], ['you', '🫵', 'Name colours'],
];
const CSS = `
.bw-root{position:fixed;inset:0;z-index:60;display:none;touch-action:none;user-select:none;-webkit-user-select:none}
.bw-root.on{display:block}
.bw-dim{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,.15),rgba(0,0,0,.45))}
.bw-ring{position:absolute;left:50%;top:50%;width:0;height:0}
.bw-st{position:absolute;width:var(--s);height:var(--s);margin:calc(var(--s)/-2) 0 0 calc(var(--s)/-2);border-radius:50%;
 background:#fbfaf5;box-shadow:0 3px 0 rgba(0,0,0,.25),0 0 0 4px #fff inset;transition:transform .08s;display:grid;place-items:center;cursor:pointer}
.bw-st svg{width:86%;height:86%}
.bw-st b{position:absolute;bottom:4%;left:0;right:0;text-align:center;font:700 calc(var(--s)*.11)/1 system-ui,sans-serif;color:#7a2a1a}
.bw-st.hot{transform:scale(1.18);box-shadow:0 0 0 5px #ffd34d,0 6px 0 rgba(0,0,0,.3)}
.bw-num{font:900 calc(var(--s)*.42)/1 system-ui,sans-serif;color:#7a2a1a;-webkit-text-stroke:2px #fff}
.bw-mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:calc(var(--s)*.9);height:calc(var(--s)*.9);border-radius:50%;
 background:#2b55c4;color:#fff;border:4px solid #fff;font:800 13px/1.1 system-ui,sans-serif;display:grid;place-items:center;text-align:center;cursor:pointer}
.bw-mid{background:#f4f1e8 !important;border:0 !important;display:flex !important;overflow:hidden;box-shadow:0 4px 0 #0006;transform:translate(-50%,-50%) rotate(-7deg) !important;padding:0}
.bw-half{flex:1;height:100%;display:grid;place-items:center;font-size:calc(var(--s)*.3);filter:grayscale(.7);opacity:.5}
.bw-half.on{filter:none;opacity:1;background:#fff}
.bw-half.l{grid-template-columns:1fr 1fr;align-content:center;gap:2px;padding:0 5% 0 12%;border-right:3px dashed #b9b4a6}
.bw-half.l i{font:900 calc(var(--s)*.13)/1.5 system-ui,sans-serif;color:#fff;border-radius:4px;font-style:normal;text-align:center}
.bw-half.l i:nth-child(1){background:#e23b3b}.bw-half.l i:nth-child(2){background:#f2a516}.bw-half.l i:nth-child(3){background:#2bb24c}.bw-half.l i:nth-child(4){background:#3a6ee8}
.bw-more{position:absolute;right:4%;bottom:5%;border:3px solid #fff;border-radius:14px;background:#f2a516;color:#1b2a6b;font:900 16px system-ui;padding:10px 14px;cursor:pointer}
.bw-hint{position:absolute;left:50%;bottom:6%;transform:translateX(-50%);color:#fff;font:600 14px system-ui,sans-serif;text-shadow:0 1px 3px #000;white-space:nowrap}
`;
function face(emoji) {   // original sticker: brown monkey head, tan face, big emoji hand in front
  return `<svg viewBox="0 0 100 100"><g stroke="#c0392b" stroke-width="2.5">
  <circle cx="20" cy="40" r="11" fill="#8b4f2a"/><circle cx="80" cy="40" r="11" fill="#8b4f2a"/>
  <circle cx="20" cy="40" r="6" fill="#e8a877" stroke="none"/><circle cx="80" cy="40" r="6" fill="#e8a877" stroke="none"/>
  <circle cx="50" cy="45" r="30" fill="#8b4f2a"/><ellipse cx="50" cy="52" rx="21" ry="18" fill="#e8a877" stroke="none"/></g>
  <circle cx="42" cy="44" r="3" fill="#222"/><circle cx="58" cy="44" r="3" fill="#222"/><path d="M44 58 Q50 62 56 58" stroke="#5a2a10" stroke-width="2.5" fill="none"/>
  <text x="50" y="86" font-size="40" text-anchor="middle" dominant-baseline="middle">${emoji}</text></svg>`;
}
export class Wheel {
  constructor(parent, opt) {
    this.opt = opt || {}; this.mode = 'gesture'; this.hot = -1; this.items = [];
    if (!document.getElementById('bw-css')) { const st = document.createElement('style'); st.id = 'bw-css'; st.textContent = CSS; document.head.appendChild(st); }
    const r = this.root = document.createElement('div'); r.className = 'bw-root';
    r.innerHTML = `<div class="bw-dim"></div><div class="bw-ring"></div><div class="bw-mid" data-mid>123</div><div class="bw-hint"></div><button class="bw-more" data-more>🍌 more</button>`;
    parent.appendChild(r);
    r.querySelector('[data-more]').addEventListener('click', e => { e.stopPropagation(); this.close(); setTimeout(() => this.opt.onMore && this.opt.onMore(), 0); });   // on click, so the tap can't land on the panel underneath
    this.ring = r.querySelector('.bw-ring'); this.mid = r.querySelector('.bw-mid'); this.hint = r.querySelector('.bw-hint');
    r.addEventListener('pointermove', e => this.aim(e.clientX, e.clientY));
    r.addEventListener('pointerdown', e => { if (e.target.closest('[data-more]')) return; if (e.target.closest('[data-mid]')) { this.toggle(); e.preventDefault(); return; } this.aim(e.clientX, e.clientY); this.down = true; });
    r.addEventListener('pointerup', e => { if (e.target.closest('[data-mid],[data-more]')) return; if (this.down) { this.down = false; this.pick(); } });
    window.addEventListener('keydown', e => { if (!this.isOpen) return; if (e.key === 'Tab') { e.preventDefault(); this.toggle(); } if (e.key === 'Escape') this.close();
      const n = '1234567890'.indexOf(e.key); if (n >= 0 && this.mode === 'number') { this.hot = n; this.pick(); } });
    window.addEventListener('resize', () => this.isOpen && this.layout());
  }
  get isOpen() { return this.root.classList.contains('on'); }
  open(mode) { this.mode = mode || this.mode; this.root.classList.add('on'); this.hot = -1; this.layout(); }
  close() { this.root.classList.remove('on'); this.hot = -1; }
  toggle() { this.mode = this.mode === 'gesture' ? 'number' : 'gesture'; this.layout(); }
  layout() {
    const vw = innerWidth, vh = innerHeight, R = Math.min(vw, vh) * (this.mode === 'number' ? .36 : .33);
    const n = this.mode === 'number' ? 10 : GESTURES.length, s = Math.max(58, Math.min(150, R * (this.mode === 'number' ? .5 : .62)));
    this.root.style.setProperty('--s', s + 'px'); this.R = R;
    this.items = [];
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, x = Math.cos(a) * R, y = Math.sin(a) * R;
      const it = this.mode === 'number' ? { id: 'n' + (i + 1), html: `<span class="bw-num">${i + 1}</span>`, label: String(i + 1) } : { id: GESTURES[i][0], html: face(GESTURES[i][1]) + `<b>${GESTURES[i][2]}</b>`, label: GESTURES[i][2] };
      it.a = a; this.items.push(it);
      h += `<div class="bw-st" data-i="${i}" data-id="${it.id}" style="left:${x}px;top:${y}px">${it.html}</div>`;
    }
    this.ring.innerHTML = h;
    this.mid.innerHTML = `<span class="bw-half l${this.mode === 'number' ? ' on' : ''}"><i>1</i><i>2</i><i>3</i><i>4</i></span><span class="bw-half r${this.mode === 'gesture' ? ' on' : ''}">🖐</span>`;   // two-halves paper disc like the real emote wheel: numbers | gestures (tap = switch)
    this.hint.textContent = (this.mode === 'number' ? 'Number wheel 1–10 (10 = 0)' : 'Gesture wheel') + ' · aim + release / tap · Tab switches · Esc closes';
    this.paint();
  }
  aim(x, y) {
    const dx = x - innerWidth / 2, dy = y - innerHeight / 2, d = Math.hypot(dx, dy);
    if (d < this.R * .35) { this.hot = -1; return this.paint(); }
    const a = Math.atan2(dy, dx), n = this.items.length;
    let best = -1, bd = 9; this.items.forEach((it, i) => { let da = Math.abs(((a - it.a) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); if (da < bd) { bd = da; best = i; } });
    this.hot = best; this.paint();
  }
  paint() { this.ring.querySelectorAll('.bw-st').forEach((el, i) => el.classList.toggle('hot', i === this.hot)); }
  pick() { const it = this.items[this.hot]; this.close(); if (it && this.opt.onPick) this.opt.onPick(it.id, it.label); }
  bindKey(k) {
    window.addEventListener('keydown', e => { if (e.key.toLowerCase() === k && !e.repeat && !this.isOpen && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { this._kb = true; this.open(); } });
    window.addEventListener('keyup', e => { if (e.key.toLowerCase() === k && this._kb) { this._kb = false; if (this.hot >= 0) this.pick(); } });
    window.addEventListener('mousemove', e => { if (this.isOpen) this.aim(e.clientX, e.clientY); });
  }
}
