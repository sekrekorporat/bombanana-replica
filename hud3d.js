/* BOMBANANA fan replica – in-world HUD (SPEC "Full 3D", v11 DG2–DG4, DG6). Plugs into view3d.js (window.Bomb3D) like avatars3d.js.
   - DG2 bay clocks: a small green LCD strip above every module (mm:ss + strikes), readable while leaned in. Not drawn for Blind.
   - DG3 name plates: the emoji tag sprite over each monkey becomes a plate (role emoji + player name, green border while talking).
   - DG4 speech bubbles: chat lines pop up over the speaker's monkey; constant size on screen, pinned to the screen edge when the
     speaker is out of view or you are leaned in; scribble for Deaf / alarm; your own line shows briefly at the bottom.
   - DG6 state() for the tests.
   Original art (canvas drawings). No assets from the real game. */
import * as THREE from './three_hi.js?v=v13b';

const V = window.Bomb3D;
const ROLES3 = ['blind', 'mute', 'deaf'];
const EMO = { blind: '🙈', mute: '🙊', deaf: '🙉' };
const SLOT = 1.2;                                   /* same as view3d.js */
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans CJK SC",sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = new THREE.Vector3();

function rrect(x, X, Y, W, Hh, R) {
  x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + Hh, R); x.arcTo(X + W, Y + Hh, X, Y + Hh, R);
  x.arcTo(X, Y + Hh, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath();
}
/* word wrap with a hard cut for long words (CJK has no spaces) */
function wrap(x, text, maxW, maxLines) {
  const out = []; let line = '';
  const push = () => { out.push(line); line = ''; };
  for (const word of String(text).split(/(\s+)/)) {
    if (!word) continue;
    if (x.measureText(line + word).width <= maxW) { line += word; continue; }
    if (line.trim()) push();
    let w = word.replace(/^\s+/, '');
    while (x.measureText(w).width > maxW) {
      let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > maxW) n--;
      line = w.slice(0, n); push(); w = w.slice(n);
    }
    line = w;
  }
  if (line.trim()) push();
  if (out.length > maxLines) { out.length = maxLines; let l = out[maxLines - 1]; while (l.length > 1 && x.measureText(l + '…').width > maxW) l = l.slice(0, -1); out[maxLines - 1] = l + '…'; }
  return out.map(s => s.trim());
}

const H = {
  on: true, names: {}, level: '', bub: [], bays: [], _slots: null, clockKey: '', clockTxt: '', seq: 0,

  install() {
    if (this.installed || !V) return; this.installed = true;
    const tm = V.timer.bind(V); V.timer = (txt, s, m, b) => { tm(txt, s, m, b); this.clock(txt, s, m, b); };
    const fr = V.frame.bind(V); V.frame = (d) => { this.update(); return fr(d || this.active()); };
    const A = window.Avatars3D; if (A && A.busy) { const bz = A.busy.bind(A); A.busy = () => bz() || this.active(); }   /* Mute's van cam renders at full rate while a bubble is up */
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; this.clockCanvas = c;
    this.clockTex = new THREE.CanvasTexture(c); this.clockTex.colorSpace = THREE.SRGBColorSpace; this.clockTex.anisotropy = 4;
    this.clockMat = new THREE.MeshBasicMaterial({ map: this.clockTex, toneMapped: false });
    this.clockGeo = new THREE.PlaneGeometry(0.42, 0.079);
  },

  /* app.js: who is who + the level name (LCD) + world HUD on/off */
  setInfo(o) {
    o = o || {}; if (V.ok) this.install();
    if (o.names) this.names = o.names;
    if (typeof o.level === 'string') { this.level = o.level; V.lcdLabel = o.level; }
    if (typeof o.on === 'boolean' && o.on !== this.on) { this.on = o.on; if (!o.on) this.clear(); V.lcdLabel = o.on ? this.level : ''; }
    if (!this.on) V.lcdLabel = '';
    V.lastR = 0;
  },

  /* ---------- DG3 name plates (reuse each monkey's tag sprite, so every existing visibility rule keeps working) ---------- */
  plates() {
    const talk = (window.Voice && Voice.active && Voice.active()) ? Voice.talking() : null;
    for (const r of ROLES3) {
      const g = V.monkeys[r]; const tag = g && g.userData.tag; if (!tag) continue;
      const u = tag.userData; if (!u.map0) { u.map0 = tag.material.map; u.y0 = tag.position.y; }
      const name = String(this.names[r] || '').slice(0, 14); const tk = !!(talk && talk.has(r));
      const key = this.on ? '1|' + name + '|' + tk : '0';
      if (u.pk === key) continue; u.pk = key;
      if (!this.on) { tag.material.map = u.map0; tag.scale.set(0.5, 0.5, 0.5); tag.position.y = u.y0; u.text = ''; continue; }
      if (!u.pc) { u.pc = document.createElement('canvas'); u.pc.width = 512; u.pc.height = 128; u.pt = new THREE.CanvasTexture(u.pc); u.pt.colorSpace = THREE.SRGBColorSpace; u.pt.anisotropy = 4; }
      const x = u.pc.getContext('2d'); x.clearRect(0, 0, 512, 128);
      const text = EMO[r] + (name ? ' ' + name : ''); u.text = text;
      x.font = '700 58px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle';
      const pw = Math.min(500, x.measureText(text).width + 60), x0 = (512 - pw) / 2;
      rrect(x, x0, 12, pw, 104, 34); x.fillStyle = 'rgba(11,16,48,.86)'; x.fill();
      x.lineWidth = tk ? 9 : 4; x.strokeStyle = tk ? '#7CFC00' : 'rgba(255,255,255,.6)'; x.stroke();
      x.fillStyle = '#fff'; x.fillText(text, 256, 68, 440);
      u.pt.needsUpdate = true; tag.material.map = u.pt; tag.scale.set(1.36, 0.34, 1); tag.position.y = u.y0 + 0.07;
      V.lastR = 0;
    }
  },

  /* ---------- DG2 bay clocks ---------- */
  syncBays() {
    if (V.slots !== this._slots) {
      for (const m of this.bays) if (m.parent) m.parent.remove(m);
      this.bays = []; this._slots = V.slots;
      V.slots.forEach((s, i) => {
        if (!s || s.blank) return; const p = V.slotPos(i);
        const m = new THREE.Mesh(this.clockGeo, this.clockMat); m.position.set(p.x, p.y + SLOT / 2 + 0.066, p.z + (p.face ? -0.006 : 0.006)); m.rotation.y = p.ry;
        m.userData.bay = i; m.renderOrder = 1; V.bomb.add(m); this.bays.push(m);
      });
    }
    const show = this.on && V.role !== 'blind' && V.role !== 'mute';   /* Mute never sees the case */
    for (const m of this.bays) m.visible = show;
  },
  clock(txt, strikes, max, blind) {
    const key = txt + '|' + strikes + '|' + max + '|' + !!blind; if (key === this.clockKey) return; this.clockKey = key;
    this.clockTxt = blind ? '' : txt + ' ✖' + strikes + '/' + max;
    const c = this.clockCanvas; if (!c) return; const x = c.getContext('2d');
    x.fillStyle = '#07140b'; x.fillRect(0, 0, 256, 48); x.strokeStyle = '#1f4a25'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, 253, 45);
    if (!blind) {
      x.textBaseline = 'middle'; x.font = '700 36px "DejaVu Sans Mono","Courier New",monospace';
      x.textAlign = 'left'; x.fillStyle = '#8dff7a'; x.fillText(txt, 10, 26);
      x.textAlign = 'right'; x.font = '700 27px "DejaVu Sans",' + FONT; x.fillStyle = strikes ? '#ff5a4d' : '#3f7a3c'; x.fillText('✖' + strikes + '/' + max, 247, 26);
    }
    this.clockTex.needsUpdate = true;
  },

  /* ---------- DG4 speech bubbles ---------- */
  say(role, text, o) {
    if (!this.on || !V.ok) return null; o = o || {};
    if (V.role !== this._role) { this._role = V.role; this.clear(); }
    const kind = o.kind || 'text', dark = !!o.blind;
    for (const b of this.bub) if (b.role === role && b.kind !== 'own' === (kind !== 'own')) b.t0 = Math.min(b.t0, performance.now() - b.dur * 1000 + 250);   /* the older bubble of the same speaker fades now */
    const c = document.createElement('canvas'); const W = 512; c.width = W; let x = c.getContext('2d');
    const fs = 38, lh = 48, pad = 24, tail = 26;
    x.font = '600 ' + fs + 'px ' + FONT;
    let lines = [], head = '';
    if (kind === 'muffled') lines = ['', ''];
    else { lines = wrap(x, (kind !== 'own' && !dark && EMO[role] ? EMO[role] + ' ' : '') + text, W - 2 * pad - 16, 4);   /* the speaker's emoji leads the line: a bubble pinned at the screen edge still says who talks */ if (dark && o.name) head = String(o.name).slice(0, 14); }
    const bw = kind === 'muffled' ? 300 : clamp(Math.max(...lines.map(l => x.measureText(l).width), head ? x.measureText(head + ':').width : 0) + 2 * pad + 8, 150, W - 8);
    const bh = lines.length * lh + 2 * pad - 8 + (head ? lh - 6 : 0);
    c.height = bh + tail + 8; x = c.getContext('2d');
    const own = kind === 'own';
    /* a speaker at the side of the screen gets a bubble that grows outward (over the van wall, not over the case): tail off-centre */
    let side = 0; if (!own) { const g = V.seatOf[role] || V.monkeys[role]; if (g && g.visible) { const cam = V.camera; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); _v.copy(g.position).applyMatrix4(cam.matrixWorldInverse); if (_v.z < -0.2) { _v.applyMatrix4(cam.projectionMatrix); side = _v.x > 0.15 ? 1 : _v.x < -0.15 ? -1 : 0; } } }
    const toff = -side * (bw / 2 - 58), x0 = (W - bw) / 2, tx = W / 2 + toff;
    const fill = dark ? '#000' : own ? '#fff6c9' : '#fff', line = dark ? '#f2f2f2' : '#1b1d33', ink = dark ? '#fff' : '#1b1d33';
    x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = line; x.fillStyle = fill;
    rrect(x, x0 + 3, 4, bw - 6, bh, 30); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(tx - 20, bh + 2); x.lineTo(tx, bh + tail + 2); x.lineTo(tx + 20, bh + 2); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(tx - 20, bh + 4); x.lineTo(tx, bh + tail + 2); x.lineTo(tx + 20, bh + 4); x.stroke();
    x.fillRect(tx - 17, bh - 3, 34, 7);
    x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = ink;
    let y = 4 + pad - 4 + lh / 2;
    if (head) { x.font = '800 ' + (fs - 6) + 'px ' + FONT; x.fillText(head + ':', W / 2, y); y += lh - 6; }
    if (kind === 'muffled') {
      x.font = fs + 'px serif'; x.fillText(dark ? '🗯️' : (EMO[role] || '🗯️'), x0 + 54, 4 + bh / 2);
      x.strokeStyle = ink; x.lineWidth = 5; x.lineCap = 'round';
      for (let k = 0; k < 2; k++) { const yy = 4 + bh / 2 - 14 + k * 28; x.beginPath(); for (let i = 0; i <= 24; i++) { const xx = x0 + 96 + i * 7 * (k ? 0.72 : 1), dy = Math.sin(i * 1.15 + k * 2) * 7; if (i) x.lineTo(xx, yy + dy); else x.moveTo(xx, yy + dy); } x.stroke(); }
    } else { x.font = '600 ' + fs + 'px ' + FONT; for (const l of lines) { x.fillText(l, W / 2, y); y += lh; } }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false }));
    sp.center.set(tx / W, 0); sp.renderOrder = 8; V.scene.add(sp);
    const len = String(text || '').length;
    const b = { id: ++this.seq, role, kind, text: kind === 'muffled' ? '' : String(text), sp, tex, t0: performance.now(), dur: own ? 2.2 : clamp(3.5 + len * 0.055, 3.5, 9), cw: W, ch: c.height, bw, toff, ndc: [0, 0], box: [0, 0, 0, 0], pinned: false };
    this.bub.push(b); this.place(b, b.t0); V.lastR = 0; return b;
  },
  place(b, now) {
    const cam = V.camera; const [vw, vh] = V.size();
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const t = (now - b.t0) / 1000, own = b.kind === 'own', lean = (V.focus >= 0 && V.role !== 'mute') || !!(V.bookLean && V.role === 'mute');   /* v12: Mute leaned in over its book */
    /* on-screen size: the canvas is 512 wide, the bubble inside it b.bw wide */
    const land = vw > vh; let Wpx = clamp(vw * 0.4, 215, 330) * (own ? 0.68 : 1) * (lean ? 0.88 : 1);
    if (lean && land) { const gut = (vw - vh) / 2 - 14; if (gut >= 150) Wpx = Math.min(Wpx, gut * b.cw / b.bw); }   /* leaned in on a wide screen: bubbles live in the side gutters, never on the module you work on */
    const Hpx = Wpx * b.ch / b.cw, bwPx = Wpx * b.bw / b.cw, tailPx = Wpx * b.toff / b.cw;
    const sb = document.getElementById('solobar'), gm = document.getElementById('game');
    const dgp = gm && gm.classList.contains('dg') && vw < 900 && vw < vh;   /* portrait phone: the chat line (when open) or the solo pill sits at the top */
    const topPx = dgp && gm.classList.contains('chatopen') ? 66 : dgp && sb && !sb.classList.contains('hidden') ? 58 : 10;   /* solo "view as" pill sits at the top on phones */
    const k = 2 * Math.tan(cam.fov * Math.PI / 360);
    let nx = 0, ny = 0, pinned = false;
    const hw = bwPx / vw, hh = 2 * Hpx / vh, narrow = vw < 700 && vw < vh, compact = vw < 700 || vh < 500;   /* narrow = portrait phone (dock column on the right); compact = any phone-sized view */
    const minX = -1 + hw + 2 * (tailPx + 10) / vw, maxX = 1 - hw + 2 * (tailPx - (narrow ? 62 : 10)) / vw, maxY = 1 - hh - 2 * topPx / vh;
    if (own) { if (land) { nx = minX; ny = -1 + 2 * 70 / vh; } else { nx = 0; ny = -1 + 2 * 118 / vh; } }   /* your own line: bottom-left above the legend on wide screens (never on the case), bottom centre on portrait phones */
    else {
      const g = V.seatOf[b.role] || V.monkeys[b.role];
      if (g && g.visible) {
        const lab = g.userData.rig && g.userData.rig.labTxt ? 0.85 : 0;
        _v.set(g.position.x, g.position.y + 1.72 + lab, g.position.z).applyMatrix4(cam.matrixWorldInverse);
        if (_v.z > -0.2) { nx = _v.x >= 0 ? 2 : -2; ny = 0.2; } else { _v.applyMatrix4(cam.projectionMatrix); nx = _v.x; ny = _v.y; }
      } else { nx = 0; ny = 2; }
      /* leaned in, or on a phone-sized view (the case fills the screen there): pin to the top edge, on the speaker's side */
      const top = lean || compact;
      const cx = top && land ? (nx >= 0 ? Math.max(maxX, minX) : Math.min(minX, maxX)) : clamp(nx, Math.min(minX, maxX), Math.max(maxX, minX)), cy = top ? maxY : clamp(ny, -0.3, maxY);
      pinned = cx !== nx || cy !== ny; nx = cx; ny = cy;
      /* v13 (v12 leftover): Mute at the seat - a bubble must not sit on the book page header. Lift it above the page, else move it beside
         the page, else leave it (leaned in has its own rule above) */
      const BK = window.Book3D;
      if (!lean && V.role === 'mute' && BK && BK.on && BK.page) {
        const r = BK.page.getBoundingClientRect(), L = (nx + 1) / 2 * vw - bwPx / 2 - tailPx, T = (1 - (ny + hh)) / 2 * vh;
        if (r.width > 0 && L < r.right && L + bwPx > r.left && T < r.bottom && T + Hpx > r.top) {
          const toNy = top2 => 1 - hh - 2 * top2 / vh, toNx = l2 => 2 * (l2 + bwPx / 2 + tailPx) / vw - 1;
          if (r.top - 6 - Hpx >= topPx) ny = toNy(r.top - 6 - Hpx);
          else if (r.right + 6 + bwPx <= vw - (narrow ? 62 : 8)) nx = toNx(r.right + 6);
          else if (r.left - 6 - bwPx >= 8) nx = toNx(r.left - 6 - bwPx);
          pinned = true;
        }
      }
    }
    const pop = t < 0.2 ? (() => { const q = t / 0.2 - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; })() : 1;   /* ease-out-back */
    b.sp.scale.set(Wpx / vh * k * pop, Hpx / vh * k * pop, 1);
    b.sp.material.opacity = t > b.dur - 0.4 ? Math.max(0, (b.dur - t) / 0.4) : 1;
    b.sp.position.set(nx, ny, 0.2).unproject(cam);
    b.ndc = [nx, ny]; b.pinned = pinned;
    b.box = [Math.round((nx + 1) / 2 * vw - bwPx / 2 - tailPx), Math.round((1 - (ny + hh)) / 2 * vh), Math.round(bwPx), Math.round(Hpx)];
  },
  /* v12: two bubbles pinned to the same spot (top edge on phones, leaned in) must not cover each other: the newest stays where it is,
     an older one moves beside it (right, then left), below it only on roomy views (not phone-sized, not leaned in), else fades out in 0.4 s */
  stack() {
    if (this.bub.length < 2) return; const [vw, vh] = V.size(); const cam = V.camera; const placed = []; const now = performance.now();
    const lean = V.focus >= 0 || !!(V.bookLean && V.role === 'mute'), compact = vw < 700 || vh < 500, narrow = vw < 700 && vw < vh;
    const hit = (a, c) => a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3];
    const xMax = vw - (narrow ? 72 : 10);
    const move = (b, dx, dy) => { b.box[0] += dx; b.box[1] += dy; b.ndc[0] += 2 * dx / vw; b.ndc[1] -= 2 * dy / vh; b.sp.position.set(b.ndc[0], b.ndc[1], 0.2).unproject(cam); b.pinned = true; };
    for (const b of [...this.bub].sort((x, y) => y.t0 - x.t0)) {
      for (let n = 0; n < 4; n++) {
        const o = placed.find(c => hit(b.box, c)); if (!o) break;
        const cand = [[o[0] + o[2] + 6 - b.box[0], 0], [o[0] - 6 - b.box[2] - b.box[0], 0]];
        if (!lean && !compact) cand.push([0, o[1] + o[3] + 4 - b.box[1]]);
        const ok = cand.find(([dx, dy]) => { const r = [b.box[0] + dx, b.box[1] + dy, b.box[2], b.box[3]]; return r[0] >= 10 && r[0] + r[2] <= xMax && r[1] + r[3] <= vh - 8 && !placed.some(c => hit(r, c)); });
        if (!ok) { b.dur = Math.min(b.dur, (now - b.t0) / 1000 + 0.4); break; }
        move(b, ok[0], ok[1]);
      }
      placed.push(b.box);
    }
  },
  drop(b) { V.scene.remove(b.sp); b.tex.dispose(); b.sp.material.dispose(); },
  clear() { for (const b of this.bub) this.drop(b); this.bub = []; },
  active() { return this.bub.length > 0; },

  update() {
    if (!V.ok) return; this.install();
    if (V.role !== this._role) { this._role = V.role; this.clear(); }   /* solo view switch: the old viewer's bubbles are not yours */
    this.plates(); this.syncBays();
    if (!this.bub.length) return;
    const now = performance.now();
    this.bub = this.bub.filter(b => { if ((now - b.t0) / 1000 >= b.dur) { this.drop(b); return false; } this.place(b, now); return true; });
    this.stack();
    V.lastR = 0;
  },

  /* DG6 tests */
  state() {
    const plates = {}; for (const r of ROLES3) { const g = V.monkeys[r]; const tag = g && g.userData.tag; plates[r] = tag ? { text: tag.userData.text || '', visible: !!(tag.visible && g.visible), w: +tag.scale.x.toFixed(2) } : null; }
    const [vw, vh] = V.ok ? V.size() : [0, 0];
    return { on: this.on, role: V.role, level: V.lcdLabel || '', clock: this.clockTxt, bays: this.bays.filter(m => m.visible).length, bayTotal: this.bays.length, plates,
      bubbles: this.bub.map(b => ({ id: b.id, role: b.role, kind: b.kind, text: b.text, box: b.box, pinned: b.pinned, inside: b.box[0] >= 0 && b.box[1] >= 0 && b.box[0] + b.box[2] <= vw && b.box[1] + b.box[3] <= vh, left: +(b.dur - (performance.now() - b.t0) / 1000).toFixed(1) })), view: [vw, vh] };
  },
};
V.hud = H; window.Hud3D = H;
{ const i0 = V.init.bind(V); V.init = (el) => { const r = i0(el); if (r) H.install(); return r; }; }
if (V.ok) H.install();
