/* BOMBANANA fan replica – briefcase bomb shell (checklist B3, B4, A13).
   Wraps the existing module face (front face of view3d.js's bomb group, W×H at z=+D/2) in an open briefcase:
   tray rim + latches + handle, and a hinged lid carrying a green LCD timer (dark mm:ss digits, XXX strikes that
   turn red) and a dynamite bundle with coloured cables. Original art (primitives + canvas). No assets from the real game.
   Usage in view3d.js build():
     import {buildBriefcase} from './briefcase.js';
     this.case = buildBriefcase(THREE, {mat:(c,o)=>this.mat(c,o), outline:(m,t)=>this.outline(m,t), W:BW, H:BH, D:BD});
     bomb.add(this.case.group);                // hide the old body/rails/handles/timer box if wanted
     bomb.rotation.x = -0.95;                  // lie the case on the table (front face up), camera looks down at it
     each frame: this.case.lcd.draw(S.timeLeft, S.strikes, S.maxStrikes, {blind: role==='blind'}); this.case.update(dt)
     game start: this.case.setOpen(0) then this.case.open() → lid swings up in ~0.8 s.  */
export function buildBriefcase(THREE, o) {
  const mat = o.mat || ((c, x) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7, metalness: .1, flatShading: true }, x || {})));
  const outline = o.outline || (() => {});
  const W = o.W ?? 4.12, H = o.H ?? 2.66, D = o.D ?? 1.3;
  const g = new THREE.Group(); g.name = 'briefcase';
  const add = (geo, m, x, y, z, parent) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); (parent || g).add(ms); outline(ms, 30); return ms; };
  const shellM = mat(0x2e3033, { roughness: .55, metalness: .35, tex: 'metal', rep: 1 }), innerM = mat(0x17181a, { tex: 'felt', rep: 3, roughness: 1, metalness: 0 }), metalM = mat(0xb4bac0, { metalness: .85, roughness: .28 });   /* v13 AR2: scuffed painted metal shell, felt lining, chrome fittings (env reflections) */
  const R = 0.28, F = D / 2;               // rim thickness, front-face z
  // tray: back plate + 4 rim walls that stand 0.3 proud of the module face
  if (o.back !== false) add(new THREE.BoxGeometry(W + 2 * R, H + 2 * R, 0.12), shellM, 0, 0, F - D - 0.02);   // back:false when modules are also mounted on the back face
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(W + 2 * R, R, D + 0.35), shellM, 0, s * (H / 2 + R / 2), F - D / 2 + 0.15);
    add(new THREE.BoxGeometry(R, H + 2 * R, D + 0.35), shellM, s * (W / 2 + R / 2), 0, F - D / 2 + 0.15);
  }
  if (o.back !== false) add(new THREE.BoxGeometry(W, H, 0.02), innerM, 0, 0, F - 0.06);               // dark inner lining behind the modules
  // latches + carry handle on the front (bottom) edge
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.42, 0.14, 0.3), metalM, s * W * 0.32, -H / 2 - R - 0.06, F + 0.02);
  const handle = add(new THREE.TorusGeometry(0.42, 0.08, 6, 12, Math.PI), mat(0x2a1d16, { tex: 'leather', rep: 1, roughness: .5 }), 0, -H / 2 - R - 0.05, F - 0.25); handle.rotation.set(Math.PI / 2, 0, Math.PI);
  // feet
  if (o.back !== false) for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 6), mat(0x111111), sx * (W / 2 + .05), sy * (H / 2 + .05), F - D - 0.1).rotation.x = Math.PI / 2;

  // ---- lid on a hinge along the top edge
  const hinge = new THREE.Group(); hinge.position.set(0, H / 2 + R, F + 0.2); g.add(hinge);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8), metalM, s * W * 0.3, 0, 0, hinge).rotation.z = Math.PI / 2;
  const lid = new THREE.Group(); hinge.add(lid);
  const LH = H + 2 * R, LT = 0.55;
  add(new THREE.BoxGeometry(W + 2 * R, LH, 0.12), shellM, 0, LH / 2, -LT);                 // outer skin
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(R, LH, LT), shellM, s * (W / 2 + R / 2), LH / 2, -LT / 2); }
  add(new THREE.BoxGeometry(W + 2 * R, R, LT), shellM, 0, LH - R / 2, -LT / 2);
  add(new THREE.BoxGeometry(W, LH - R, 0.04), innerM, 0, (LH - R) / 2, -LT + 0.08);         // inner lining
  // dynamite bundle (6 red sticks, two rows) behind the screen
  const dynM = mat(0xd8282a);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
    const d = add(new THREE.CylinderGeometry(0.2, 0.2, W * 0.86, 10), dynM, 0, LH * 0.28 + i * 0.36, -LT + 0.3 + r * 0.05, lid); d.rotation.z = Math.PI / 2;
  }
  // coloured cable loops on the left side
  [0xf7d038, 0x2bb24c, 0x3a6ee8, 0xe23b3b].forEach((c, i) => {
    const t = add(new THREE.TorusGeometry(0.42, 0.075, 6, 14, Math.PI * 1.25), mat(c, { roughness: .4 }), -W * 0.36, LH * 0.3 + i * 0.36, -LT + 0.55, lid);
    t.rotation.set(0, Math.PI / 2, Math.PI * 0.6);
  });
  // LCD bezel + screen
  add(new THREE.BoxGeometry(W * 0.56, LH * 0.62, 0.3), mat(0x4a4d52, { roughness: .5 }), W * 0.1, LH * 0.5, -LT + 0.55);
  const lc = document.createElement('canvas'); lc.width = 512; lc.height = 384;
  const tex = new THREE.CanvasTexture(lc); tex.colorSpace = THREE.SRGBColorSpace;
  const scrM = new THREE.MeshBasicMaterial({ map: tex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.48, LH * 0.52), scrM); screen.position.set(W * 0.1, LH * 0.5, -LT + 0.71); lid.add(screen);
  let last = '';
  const lcd = {
    canvas: lc, tex, mesh: screen,
    draw(timeLeft, strikes, maxStrikes, opt) {
      opt = opt || {};
      const s = Math.max(0, Math.ceil(timeLeft || 0)); const txt = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      const lab = String(opt.label || '').slice(0, 22); const key = txt + '|' + strikes + '|' + maxStrikes + '|' + !!opt.blind + '|' + !!opt.dark + '|' + lab;
      if (key === last) return; last = key;
      const c = lc.getContext('2d'), w = lc.width, h = lc.height;
      if (opt.blind) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9e9e9'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); tex.needsUpdate = true; return; }
      c.fillStyle = opt.dark ? '#3c8f3a' : '#79e86a'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,.07)'; for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 3);          // scanlines
      const gr = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * .7); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '900 150px "Arial Rounded MT Bold", "DejaVu Sans", sans-serif';
      c.fillStyle = '#1d1f3a'; c.fillText(txt, w / 2, h * 0.4);
      const n = Math.max(1, maxStrikes || 3), cw = Math.min(lab ? 54 : 70, 300 / n), xy = lab ? 0.75 : 0.8;   /* v11 DG2: the level name sits under the X row */
      c.font = '900 ' + Math.round(cw * 1.3) + 'px "DejaVu Sans", sans-serif';
      for (let i = 0; i < n; i++) { c.fillStyle = i < strikes ? '#e0201c' : 'rgba(29,31,58,.18)'; c.fillText('X', w / 2 + (i - (n - 1) / 2) * cw, h * xy); }
      if (lab) { c.font = '800 30px "DejaVu Sans", sans-serif'; c.fillStyle = 'rgba(29,31,58,.78)'; c.fillText(lab.toUpperCase(), w / 2, h * 0.925, w - 40); }
      tex.needsUpdate = true;
    },
  };
  lcd.draw(300, 0, 3);
  // open/close animation: rotation.x OPEN = open (relative to the face plane; pass openAngle to suit your tilt), PI = closed over the modules
  const OPEN = o.openAngle ?? 0.95, CLOSED = Math.PI;   // 0.95 suits a case tilted back by ~1.05 rad (lid ≈ upright)
  let k = 1, target = 1;
  const apply = () => { hinge.rotation.x = CLOSED + (OPEN - CLOSED) * (1 - Math.pow(1 - k, 3)); };
  apply();
  return {
    group: g, lid: hinge, lcd, handle,
    setOpen(v) { k = target = v; apply(); },
    open() { target = 1; }, close() { target = 0; },
    get opening() { return k !== target; },
    update(dt) { const tn = performance.now() / 1000; if (dt == null) { dt = Math.min(0.1, tn - (this._t || tn)); } this._t = tn; if (k !== target) { k += Math.sign(target - k) * Math.min(Math.abs(target - k), dt / 0.8); apply(); } },
  };
}
