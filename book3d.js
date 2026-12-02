/* BOMBANANA fan replica – Mute's 3D manual book (SPEC "Full 3D", v12 BK1–BK7). Plugs into view3d.js (window.Bomb3D) like hud3d.js.
   - BK1 Mute sits in the van full screen (#game.dg.mbook): an open ring binder is held at the bottom of the view (the others and the
     wrapped present above it). The right page is the real manual DOM laid exactly on the 3D page with CSS3DRenderer (three.js r170
     addon, MIT): crisp text, translated by i18n.js, scrollable. The left page is a canvas texture (cover sheet + clip-on kitchen timer).
   - BK2 Tap the book = lean in: the book is lifted in front of your eyes so the page fills the free part of the screen at 1:1 CSS pixels
     (text keeps its CSS size, >= 14 px). Tap outside the page, ↩ on the page or Esc = lean back.
   - BK3 Flip: the tabs on the page, ←/→ keys, or a horizontal swipe on the page while leaned in. Every flip swings a loose 3D page over
     the rings (and the pose counter pg, so the others see Mute's binder flip).
   - BK4 Kitchen timer: a clip-on timer on the left page + the same time in the page header (Mute never sees the bomb's LCD).
   - BK6 state() for the tests.
   Original art (boxes + canvas drawings). No assets from the real game. */
import * as THREE from './three_hi.js?v=v13b';
import { CSS3DRenderer, CSS3DObject } from './vendor/CSS3DRenderer.js';

const V = window.Bomb3D;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans CJK SC",sans-serif';
const HB = 1.0;            /* world height of a page */
const TILT = -0.38;        /* held at the seat: top edge tipped away from you */
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _dummy = new THREE.PerspectiveCamera();

const B = {
  installed: false, on: false, lean: false, pa: 0.75, flips: 0, dir: 1, flipT0: -1, k: 1, swipes: 0,
  install() {
    if (this.installed || !V || !V.ok) return; this.installed = true;
    const g = new THREE.Group(); g.visible = false; g.name = 'book3d'; V.scene.add(g); this.group = g;
    this.css = new CSS3DRenderer(); const ce = this.css.domElement; ce.className = 'bk3layer';
    const pg = document.createElement('div'); pg.id = 'bookpage'; pg.className = 'bkpage';
    pg.innerHTML = '<div class="bkhead"><span class="bkclip" id="bkclock" data-noi18n>0:00</span><span class="bkhint">📖 tap to read</span><button class="bkback" id="bkback" title="Lean back (Esc)">↩</button></div><div class="bkbody" id="bookbody"></div>';
    this.page = pg; this.body = pg.querySelector('#bookbody'); this.cssObj = new CSS3DObject(pg); this.cssScene = new THREE.Scene(); this.cssScene.add(this.cssObj);
    /* left page: cover sheet + timer drawn on a canvas */
    const lc = document.createElement('canvas'); lc.width = 384; lc.height = 512; this.leftCanvas = lc;
    this.leftTex = new THREE.CanvasTexture(lc); this.leftTex.colorSpace = THREE.SRGBColorSpace; this.leftTex.anisotropy = 4;
    const tc = document.createElement('canvas'); tc.width = 256; tc.height = 96; this.timerCanvas = tc;
    this.timerTex = new THREE.CanvasTexture(tc); this.timerTex.colorSpace = THREE.SRGBColorSpace; this.timerTex.anisotropy = 4;
    this.drawLeft(); this.drawTimer('0:00', 0, 3);
    this.build(this.pa);
    /* input: the page */
    let down = null;
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'touchstart', 'touchmove', 'touchend', 'dblclick', 'contextmenu']) pg.addEventListener(ev, e => e.stopPropagation(), { passive: true });   /* the page is a child of the van view box: its taps/scrolls must not reach the van camera (look/zoom) */
    pg.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    pg.addEventListener('pointerup', e => {
      if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = performance.now() - down.t; down = null;
      if (this.lean && Math.abs(dx) > 70 && Math.abs(dy) < 60 && dt < 900) { this.swipes++; this.flip(dx < 0 ? 1 : -1); this._noClick = performance.now(); }
    });
    pg.addEventListener('click', e => {
      if (e.target.closest('#bkback')) { e.stopPropagation(); e.preventDefault(); this.setLean(false); return; }
      if (!e.isTrusted) return;   /* scripted clicks (tests, flip()) go straight to the tab */
      if (!this.lean || performance.now() - (this._noClick || 0) < 400) { e.stopPropagation(); e.preventDefault(); if (!this.lean) this.setLean(true); }   /* the first tap only lifts the book (it does not press a tab) */
    }, true);
    window.addEventListener('keydown', e => {
      if (!this.on || V.role !== 'mute' || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return;
      const wb = document.getElementById('wheelbox'); if (wb && !wb.classList.contains('hidden')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); this.flip(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); this.flip(-1); }
      else if (e.key === 'Escape' && this.lean) { this.setLean(false); }
    });
    window.addEventListener('resize', () => { if (this.on && V.el) { V.resize(); this.layout(); } });
    /* hooks into view3d / avatars3d */
    const fr = V.frame.bind(V); V.frame = (d) => { this.update(); const r0 = V.lastR; const out = fr(d || this.busy()); if (this.on && V.lastR !== r0) this.renderCss(); return out; };
    const tp = V.tap.bind(V); V.tap = (h, e) => {
      if (this.on && V.role === 'mute') { if (this.lean) { this.setLean(false); return; } if (e && e.clientX != null && this.hit(e.clientX, e.clientY)) { this.setLean(true); return; } }
      return tp(h, e);
    };
    const rs = V.resize.bind(V); V.resize = () => { const out = rs(); if (this.on) this.layout(); return out; };
    const A = window.Avatars3D;
    if (A) { if (A.busy) { const bz = A.busy.bind(A); A.busy = () => bz() || this.busy(); }
      if (A.turnPage) { const tpg = A.turnPage.bind(A); A.turnPage = () => { tpg(); this.flips++; this.flipT0 = performance.now(); this.flipDir = this.dir; this.dir = 1; V.lastR = 0; }; } }
  },
  /* the 3D binder: cover, two pages, rings, loose page, kitchen timer (local units: page height 1, page width pa) */
  build(pa) {
    const g = this.group; for (const c of [...g.children]) { g.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const m = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: .05 }, o || {}));
    const add = (geo, mat, x, y, z, par) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); (par || g).add(o); return o; };
    const gap = 0.03, W = 2 * pa + gap;
    const red = m(0xc8281e, { roughness: .55 }), paper = m(0xfbf8ee, { roughness: .95 });
    if (V.dress) V.dress(red, 'leather', 2);   /* v13 AR6: leather-grain cover (CC0 normal/roughness, CREDITS.md) */
    add(new THREE.BoxGeometry(W + 0.1, 1.08, 0.05), red, 0, 0, -0.035);                                     /* hard cover (bevelled by three_hi.js) */
    { const sp = add(new THREE.CylinderGeometry(0.035, 0.035, 1.08, 24), m(0x8f1a13, { roughness: .45 }), 0, 0, -0.03); if (V.dress) V.dress(sp.material, 'leather', 1); }   /* round spine */
    /* v13 AR6: paper stacks under both pages (a few sheets deep, slightly smaller each) and a soft contact shadow of the pages on the cover */
    const sheet = m(0xeee7d4, { roughness: .95 });
    for (const sx of [-1, 1]) for (let i = 1; i <= 3; i++) add(new THREE.BoxGeometry(pa - i * 0.004, 1 - i * 0.004, 0.003), sheet, sx * (pa / 2 + gap / 2) + sx * i * 0.0015, -i * 0.0025, 0.002 - i * 0.0032);
    { const sh = add(new THREE.PlaneGeometry(W + 0.035, 1.035), new THREE.MeshBasicMaterial({ map: this.shadowTex(), transparent: true, depthWrite: false, color: 0x000000, opacity: .5, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0.003, -0.006, -0.0097); sh.renderOrder = 1; }   /* sized to the pages only (cover edge stays clean); polygonOffset so it never z-fights the cover */
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(W + 0.02, 0.012, 0.012), paper, 0, -0.5 - 0.006, -0.008 + i * 0.004);   /* page block edge */
    this.left = add(new THREE.PlaneGeometry(pa, 1), new THREE.MeshBasicMaterial({ map: this.leftTex, toneMapped: false }), -pa / 2 - gap / 2, 0, 0.002);
    this.right = add(new THREE.PlaneGeometry(pa, 1), paper, pa / 2 + gap / 2, 0, 0.002);
    const cols = [0xf7d038, 0x2e9e44, 0x1e63d6];
    for (let i = 0; i < 3; i++) { const r = add(new THREE.TorusGeometry(0.05, 0.011, 8, 20, Math.PI), m(cols[i], { roughness: .3, metalness: .5 }), 0, -0.3 + i * 0.3, 0.004); r.rotation.y = Math.PI / 2; r.rotation.x = 0; r.rotation.z = Math.PI / 2; }
    /* loose page hinged on the spine (BK3) */
    const hinge = new THREE.Group(); hinge.position.set(0, 0, 0.01); g.add(hinge); this.hinge = hinge; hinge.visible = false;
    const lp = add(new THREE.PlaneGeometry(pa, 1), m(0xffffff, { roughness: .95, side: THREE.DoubleSide }), pa / 2 + gap / 2, 0, 0, hinge);
    for (let i = 0; i < 7; i++) add(new THREE.PlaneGeometry(pa * 0.7, 0.025), m(0x9a9488, { side: THREE.DoubleSide }), 0, 0.3 - i * 0.1, 0.002, lp);
    /* clip-on kitchen timer (BK4) on the left page */
    const tm = new THREE.Group(); tm.position.set(-pa / 2 - gap / 2, 0.36, 0.03); g.add(tm); this.timerProp = tm;
    add(new THREE.BoxGeometry(0.4, 0.17, 0.05), m(0x2a2f3a, { roughness: .4, metalness: .3 }), 0, 0, 0, tm);
    add(new THREE.PlaneGeometry(0.36, 0.135), new THREE.MeshBasicMaterial({ map: this.timerTex, toneMapped: false }), 0, 0, 0.026, tm);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), m(0xe2432a), 0.13, 0.1, 0, tm);
    this.pa = pa; this.W = W;
  },
  /* soft rectangle shadow (canvas, made once): dark core, blurred edges */
  shadowTex() {
    if (this._sh) return this._sh; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    x.shadowColor = '#fff'; x.shadowBlur = 14; x.fillStyle = '#fff'; x.fillRect(20, 16, 216, 96);   /* shadowBlur works in every browser (ctx.filter does not in older Safari) */
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
    /* the shape lives in alpha: copy luminance into alpha */
    const d = x.getImageData(0, 0, 256, 128); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; } x.putImageData(d, 0, 0);
    t.needsUpdate = true; return this._sh = t;
  },
  drawLeft() {
    const c = this.leftCanvas, x = c.getContext('2d'); const w = c.width, h = c.height;
    x.fillStyle = '#fbf8ee'; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 18; i++) x.fillRect(30, 200 + i * 16, w - 60, 2);
    x.fillStyle = '#c8281e'; x.font = '900 46px ' + FONT; x.textAlign = 'center'; x.fillText('BOMB🍌NANA', w / 2, 175);
    x.fillStyle = '#2a2418'; x.font = '700 30px ' + FONT; x.fillText('📖  ?  ✂  🔢  🎹', w / 2, 260);
    /* a little original doodle: banana with a fuse */
    x.save(); x.translate(w / 2, 380); x.rotate(-0.4); x.fillStyle = '#f7d038'; x.strokeStyle = '#3a2a10'; x.lineWidth = 5;
    x.beginPath(); x.ellipse(0, 0, 80, 30, 0, 0, Math.PI * 2); x.fill(); x.stroke(); x.beginPath(); x.moveTo(78, -6); x.quadraticCurveTo(110, -40, 96, -70); x.stroke();
    x.fillStyle = '#ff7a1a'; x.beginPath(); x.arc(96, -74, 9, 0, 7); x.fill(); x.restore();
    for (const y of [130, 256, 384]) { x.fillStyle = '#d9d3bd'; x.beginPath(); x.arc(w - 18, y, 9, 0, 7); x.fill(); }
    this.leftTex.needsUpdate = true;
  },
  drawTimer(txt, s, max) {
    const key = txt + s + '/' + max; if (key === this._tkey) return; this._tkey = key;
    const c = this.timerCanvas, x = c.getContext('2d');
    x.fillStyle = '#07140b'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#1f4a25'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 92);
    x.textBaseline = 'middle'; x.font = '700 56px "DejaVu Sans Mono","Courier New",monospace'; x.textAlign = 'left'; x.fillStyle = '#8dff7a'; x.fillText(txt, 14, 50);
    x.textAlign = 'right'; x.font = '700 30px "DejaVu Sans",' + FONT; x.fillStyle = s ? '#ff5a4d' : '#3f7a3c'; x.fillText('✖' + s + '/' + max, 246, 50);
    this.timerTex.needsUpdate = true;
    const el = document.getElementById('bkclock'); if (el) el.textContent = '⏱ ' + txt + '  ✖' + s + '/' + max;
  },
  /* app.js: Mute's view in book mode on/off */
  show(on) {
    if (!(V && V.ok)) return false; this.install(); if (!this.installed) return false; on = !!on;
    const box = V.el;
    if (on) { if (box && this.css.domElement.parentNode !== box) box.appendChild(this.css.domElement);
      if (window.ResizeObserver && box && this._roEl !== box) { if (this.ro) this.ro.disconnect(); this._roEl = box; this.ro = new ResizeObserver(() => { if (this.on && V.el === box) { V.resize(); this.layout(); } }); this.ro.observe(box); } }
    else if (this.css && this.css.domElement.parentNode) this.css.domElement.parentNode.removeChild(this.css.domElement);
    if (on !== this.on) { this.on = on; V.bookMode = on; if (!on) { this.lean = false; V.bookLean = false; } this.group.visible = on; this.snap = true; this.layout(); V.resize(); }
    this.group.visible = on && V.role === 'mute';
    if (on) { this.layout(); this.update(); this.renderCss(); }
    return on;
  },
  /* free screen rect for the leaned-in page: room for the bubbles (top on portrait phones, side gutters on wide screens) and the dock */
  freeRect(vw, vh) {
    const land = vw > vh, narrow = vw < 700 && !land;
    const sb = document.getElementById('solobar'); const solo = sb && !sb.classList.contains('hidden');
    let L = 10, R = 10, T = 10, Bm = 10;
    if (narrow) { T = solo ? 150 : 104; R = 70; }
    else if (land) { const gut = (vw - vh) / 2; if (gut >= 150) { L = R = gut + 4; } T = vh < 540 ? 8 : 12; Bm = vh < 540 ? 8 : 76; }
    return { x: L, y: T, w: Math.max(120, vw - L - R), h: Math.max(160, vh - T - Bm) };
  },
  layout() {
    if (!this.installed || !V.el) return; const [vw, vh] = V.size(); this.vw = vw; this.vh = vh;
    const f = this.freeRect(vw, vh);
    const pa = +clamp(f.w / f.h, 0.5, vh < 540 ? 1.15 : 0.85).toFixed(2); if (Math.abs(pa - this.pa) > 0.005) this.build(pa); const Hpx = Math.floor(Math.min(f.h, f.w / pa)), Wpx = Math.floor(Hpx * pa);
    this.Hpx = Hpx; this.Wpx = Wpx; this.free = f;
    this.page.style.width = Wpx + 'px'; this.page.style.height = Hpx + 'px';
    this.page.style.setProperty('--bkfs', (Wpx < 330 ? 15 : 16) + 'px'); this.page.classList.toggle('narrow', Wpx < 330);
    this.cssObj.scale.setScalar(HB / Hpx);
    if (this.css) this.css.setSize(vw, vh);
    V.lastR = 0;
  },
  /* target pose of the book in CAMERA space (the book is held: it follows the real camera, which for Mute is the seat head, not V.tcam):
     at the seat (held low, tipped) or leaned in (right page fills the free rect, facing you) */
  target() {
    const cam = V.camera, [vw, vh] = [this.vw || 1, this.vh || 1]; const t2 = Math.tan(cam.fov * Math.PI / 360); const asp = vw / vh;
    const pa = this.pa, gap = 0.03;
    let D, nx, ny, ox = 0; const q = new THREE.Quaternion();
    if (this.lean) {
      const f = this.free; D = HB * vh / (2 * t2 * this.Hpx);
      nx = ((f.x + f.w / 2) / vw) * 2 - 1; ny = 1 - ((f.y + f.h / 2) / vh) * 2; ox = -(pa / 2 + gap / 2);   /* right page centre on the rect centre */
    } else {
      const narrow = vw < 700 && vw < vh; const sb = document.getElementById('solobar'); const solo = sb && !sb.classList.contains('hidden');
      const wfree = narrow ? vw - 84 : vw * 0.9;   /* portrait phone: keep clear of the dock column on the right */
      const Hs = Math.min(vh * (narrow ? 0.3 : vh < 540 ? 0.5 : 0.36), wfree / (2 * pa + gap + 0.1)); D = HB * vh / (2 * t2 * Hs);
      const bottom = narrow ? 96 : solo ? 60 : vh < 540 ? 14 : 40;   /* the solo "view as" pill sits bottom-centre on wide screens */
      nx = narrow ? -36 / vw : 0; ny = -1 + 2 * (bottom + Hs * 0.62) / vh;
      q.setFromEuler(_e.set(TILT, 0, 0));
    }
    const pos = new THREE.Vector3(nx * D * t2 * asp, ny * D * t2, -D).add(new THREE.Vector3(ox, 0, 0).applyQuaternion(q));
    return { pos, q };
  },
  busy() {
    if (!this.on || !this.group || V.role !== 'mute') return false;
    if (this.flipT0 >= 0 && performance.now() - this.flipT0 < 650) return true;
    if (!this.lp) return true;
    const t = this.target(); return this.lp.distanceTo(t.pos) > 0.002 || this.lq.angleTo(t.q) > 0.002;   /* still moving to the seat / lean pose */
  },
  update() {
    if (!this.on || !this.installed) return; const g = this.group; g.visible = V.role === 'mute';
    if (!g.visible) return;
    { const [w, h] = V.size(); if (w !== this.vw || h !== this.vh) V.resize(); }   /* a re-render (e.g. a strike) can resize the box for a moment; the ResizeObserver may miss the way back */
    const t = this.target(); const now = performance.now(); const dt = Math.min(0.1, (now - (this._t || now)) / 1000); this._t = now;
    if (!this.lp) { this.lp = t.pos.clone(); this.lq = t.q.clone(); }
    const k = this.snap ? 1 : 1 - Math.pow(0.0008, dt); this.snap = false;
    this.lp.lerp(t.pos, k); this.lq.slerp(t.q, k);
    const cam = V.camera; cam.updateMatrixWorld();
    g.position.copy(this.lp).applyMatrix4(cam.matrixWorld); g.quaternion.copy(cam.quaternion).multiply(this.lq); g.scale.setScalar(HB);
    const moved = !this._cm || !this._cm.equals(cam.matrixWorld); if (moved) { this._cm = (this._cm || new THREE.Matrix4()).copy(cam.matrixWorld); }
    this.k = this.lp.distanceTo(t.pos) < 0.002 && this.lq.angleTo(t.q) < 0.002 ? 1 : 0;
    if (this.k < 1) V.lastR = 0;
    /* loose page swing */
    const ft = this.flipT0 < 0 ? 1 : (now - this.flipT0) / 550; this.hinge.visible = ft < 1;
    if (ft < 1) { const e = ft < 0.5 ? 2 * ft * ft : 1 - 2 * (1 - ft) * (1 - ft); this.hinge.rotation.y = -Math.PI * ((this.flipDir || 1) > 0 ? e : 1 - e); V.lastR = 0; }
    /* kitchen timer */
    const C = window.BN && BN.C, S = C && C.S;
    if (S) { let tl = 0; try { tl = typeof timeLeft === 'function' ? timeLeft() : 0; } catch (e) { } const txt = typeof fmtTime === 'function' ? fmtTime(tl) : String(Math.ceil(tl)); this.drawTimer(txt, S.strikes || 0, S.maxStrikes || 3); }
  },
  renderCss() {
    if (!this.on || !this.css || V.role !== 'mute') return;
    this.group.updateMatrixWorld(true); this.right.matrixWorld.decompose(_p, _q, _s);
    this.cssObj.position.copy(_p); this.cssObj.quaternion.copy(_q);
    this.css.render(this.cssScene, V.camera);
  },
  hit(cx, cy) {
    const r = V.renderer.domElement.getBoundingClientRect(); const v = new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    V.ray.setFromCamera(v, V.camera); return V.ray.intersectObject(this.group, true).length > 0;
  },
  setLean(v) {
    v = !!v && this.on; if (v === this.lean) return; this.lean = v; V.bookLean = v;
    if (v && V.recenter) V.recenter();
    const gm = document.getElementById('game'); if (gm) gm.classList.toggle('lean', v);
    this.page.classList.toggle('leaned', v); V.lastR = 0; this.k = 0;
    try { if (window.SFX && SFX.page) SFX.page(); } catch (e) { }
    if (window.Avatars3D && Avatars3D.muteFrame) Avatars3D.muteFrame();
  },
  /* BK3: next / previous tab (the tab's own click handler flips the DOM page, the 3D loose page and the pose counter) */
  flip(d) {
    const C = window.BN && BN.C; const tabs = [...this.page.querySelectorAll('.mtab')]; if (!tabs.length) return false;
    let i = tabs.findIndex(t => C && t.dataset.page === C.page); if (i < 0) i = 0;
    const j = clamp(i + d, 0, tabs.length - 1); if (j === i) return false;
    this.dir = d; const wasLean = this.lean; this.lean = true; tabs[j].click(); this.lean = wasLean; return true;
  },
  /* BK6 tests */
  state() {
    const r = this.page ? this.page.getBoundingClientRect() : null;
    const fs = []; if (this.page) for (const s of ['.mpage p', '.mpage li', '.mpage td', '.mtab', '.mpage h3']) { const e = this.page.querySelector(s); if (e) fs.push([s, +(parseFloat(getComputedStyle(e).fontSize) * (r && this.Hpx ? r.height / this.Hpx : 1)).toFixed(1)]); }
    return { installed: this.installed, on: this.on, lean: this.lean, visible: !!(this.group && this.group.visible), pa: this.pa, Wpx: this.Wpx, Hpx: this.Hpx, free: this.free,
      box: r ? [r.left, r.top, r.width, r.height].map(Math.round) : null, k: this.k, flips: this.flips, swipes: this.swipes, hinge: !!(this.hinge && this.hinge.visible),
      timer: (document.getElementById('bkclock') || {}).textContent || '', page: window.BN && BN.C ? BN.C.page : null, fonts: fs };
  },
};
V.book = B; window.Book3D = B;
{ const i0 = V.init.bind(V); V.init = (el) => { const r = i0(el); if (r) B.install(); return r; }; }
if (V.ok) B.install();
