/* BOMBANANA fan replica – van interior (checklist B1, B2 table/stools, E6 outage lighting).
   Original low-poly art made from Three.js primitives + canvas textures. No assets from the real game.
   Usage (inside view3d.js build()):
     import {buildVan} from './van.js';
     this.van = buildVan(THREE, {mat:(c,o)=>this.mat(c,o), outline:(m,t)=>this.outline(m,t), tableY:-BH/2-0.32});
     this.scene.add(this.van.group);   // then drop the old round table / grass floor / cone trees
     this.van.setPower(false|true);    // outage: van lamps off, only screens glow (also dim the scene's own lights)
     this.van.update(t);               // per frame: lamp sway, TV noise, streamer wobble
   Units match view3d.js: bomb centred at the origin, BH≈2.66, camera ≈ (0,1,9). */
export function buildVan(THREE, o) {
  const mat = o.mat || ((c, x) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .75, metalness: .1, flatShading: true }, x || {})));
  const outline = o.outline || (() => {});
  const tableY = o.tableY ?? -1.65;
  const g = new THREE.Group(); g.name = 'van';
  const glow = [];      // emissive things that stay lit in an outage (screens)
  const lamps = [];     // lights that go off in an outage
  const anim = [];
  const add = (geo, m, x, y, z, parent) => { const ms = new THREE.Mesh(geo, m); ms.position.set(x, y, z); (parent || g).add(ms); outline(ms, 30); return ms; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

  // ---- shell: navy blue van, 18 wide, floor -4.2, roof 5.6, from z=-9 (front/cab) to z=12 (back doors)
  const X = 9, FLOOR = -4.2, ROOF = 5.6, ZF = -9, ZB = 12;
  const wallM = mat(0x22408f, { tex: 'ribs', rep: 3 }), panelM = mat(0x1b3478, { tex: 'ribs', rep: 1 }), roofM = mat(0x3a3f5c, { tex: 'ribs', rep: 4 }), floorM = mat(0x2a2d3a, { tex: 'rubber', rep: 6, roughness: .9 });   /* v13 AR2: CC0 texture sets (CREDITS.md) */
  const floor = add(new THREE.BoxGeometry(2 * X, 0.2, ZB - ZF), floorM, 0, FLOOR - 0.1, (ZF + ZB) / 2);
  const roof = add(new THREE.BoxGeometry(2 * X, 0.2, ZB - ZF), roofM, 0, ROOF + 0.1, (ZF + ZB) / 2);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.2, ROOF - FLOOR, ZB - ZF), wallM, s * X, (ROOF + FLOOR) / 2, (ZF + ZB) / 2);
    // ribbed lower panels
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.12, 1.6, 2.6), panelM, s * (X - 0.15), FLOOR + 1.1, ZF + 2 + i * 3.2);
    // side windows (light cyan, glow a bit so they read in an outage)
    for (const z of [-4.5, 0.5, 5.5]) {
      const w = add(new THREE.BoxGeometry(0.08, 1.7, 3.0), new THREE.MeshStandardMaterial({ color: 0xbff3f5, emissive: 0x6fb9c4, emissiveIntensity: .5, roughness: .2 }), s * (X - 0.12), 2.6, z);
      glow.push(w);
      add(new THREE.BoxGeometry(0.14, 0.14, 3.2), mat(0x16295e), s * (X - 0.14), 3.5, z);
      add(new THREE.BoxGeometry(0.14, 0.14, 3.2), mat(0x16295e), s * (X - 0.14), 1.7, z);
    }
  }
  const back = add(new THREE.BoxGeometry(2 * X, ROOF - FLOOR, 0.2), wallM, 0, (ROOF + FLOOR) / 2, ZB);
  // front: cab opening with windscreen, red curtains on a rail, steering wheel, mustard seat
  const front = new THREE.Group(); front.position.z = ZF; g.add(front);
  add(new THREE.BoxGeometry(2 * X, 1.4, 0.2), wallM, 0, ROOF - 0.7, 0, front);
  add(new THREE.BoxGeometry(2 * X, 3.4, 0.2), wallM, 0, FLOOR + 1.7, 0, front);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(5.0, 1.6, 0.2), wallM, s * 6.5, 2.4, 0, front);
  const ws = add(new THREE.BoxGeometry(8, 1.6, 0.05), new THREE.MeshStandardMaterial({ color: 0xd8f6f7, emissive: 0x8fd0d6, emissiveIntensity: .6 }), 0, 2.4, -1.4, front); glow.push(ws);
  add(new THREE.BoxGeometry(6.5, 1.3, 1.2), mat(0xf2a516, { tex: 'leather', rep: 2, roughness: .6 }), -1.2, FLOOR + 3.9, -0.9, front);             // seat back
  const wheel = add(new THREE.TorusGeometry(0.55, 0.08, 6, 16), mat(0x333333), 2.2, 1.6, -1.0, front); wheel.rotation.x = -0.5;
  const rail = add(new THREE.CylinderGeometry(0.05, 0.05, 2 * X - 1, 6), mat(0x9fd8d0), 0, ROOF - 1.6, 0.35, front); rail.rotation.z = Math.PI / 2;
  const curtM = mat(0xc62222, { tex: 'felt', rep: 2, roughness: .95 });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const c = add(new THREE.CylinderGeometry(0.32, 0.32, 4.2, 6), curtM, s * (3.3 + i * 0.55), ROOF - 3.75, 0.45, front); c.userData.dyn = true; anim.push(t => { c.rotation.z = Math.sin(t * 0.9 + i) * 0.015; });
  }

  // ---- hanging lamp (orange shade) above the table: the main warm light
  const lampG = new THREE.Group(); lampG.position.set(0, ROOF, 0.5); g.add(lampG); lampG.userData.dyn = true;
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 4), mat(0xd23b2a), 0, -0.4, 0, lampG);   // short cord: the shade must not hang in front of the LCD from the seat
  const shade = add(new THREE.CylinderGeometry(0.35, 1.2, 0.7, 12, 1, true), mat(0xff7a1a, { side: THREE.DoubleSide }), 0, -1.0, 0, lampG);
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe08a, emissiveIntensity: 1.4 });
  const bulb = add(new THREE.SphereGeometry(0.25, 10, 8), bulbM, 0, -1.3, 0, lampG);
  const lampLight = new THREE.PointLight(0xffd59a, o.env ? 14 : 30, 22, 1.6); lampLight.position.set(0, -1.5, 0); lampG.add(lampLight); lamps.push(lampLight);
  if (o.env) {   /* v13 AR3: the hanging lamp throws a soft warm pool of light on the felt (spot with a wide penumbra; no shadow map of its own) */
    const spot = new THREE.SpotLight(0xffd9a8, 70, 18, 0.62, 0.95, 1.3); spot.position.set(0, -1.3, 0); lampG.add(spot);
    spot.target.position.set(0, tableY - ROOF, -0.2); lampG.add(spot.target); lamps.push(spot);
  }
  anim.push(t => { lampG.rotation.z = Math.sin(t * 0.7) * 0.03; lampG.rotation.x = Math.sin(t * 0.53) * 0.02; });

  // ---- table: brown wooden rim with green felt (the bomb sits on it)
  const tbl = new THREE.Group(); tbl.position.y = tableY; g.add(tbl);
  const rim = add(new THREE.BoxGeometry(9.5, 0.45, 7.0), mat(0x8a4b22, { tex: 'wood', rep: 2, roughness: .5 }), 0, -0.05, 0.3, tbl);
  const felt = add(new THREE.BoxGeometry(8.6, 0.06, 6.1), mat(0x2a7d35, { tex: 'felt', rep: 7, roughness: .95, metalness: 0 }), 0, 0.2, 0.3, tbl);
  add(new THREE.CylinderGeometry(0.4, 0.6, -FLOOR + tableY - 0.3, 6), mat(0x5b3418, { tex: 'wood', rep: 1 }), 0, (FLOOR - tableY) / 2, 0.3, tbl);
  // stools round the table (seats 0 = camera side, 1/2 = the other monkeys) – blue-grey like the real van
  const stoolM = mat(0x9fb7d9, { metalness: .7, roughness: .3 });   /* v13: chrome-ish stool post, reflects the room env */
  const stools = [];   // SPEC B14: view3d moves stools 1/2 to where the other two roles sit for this viewer
  for (const [x, z] of (o.seats ? [[0, 5.2]].concat(o.seats.map(q => [q[0], q[2]])) : [[0, 5.2], [-4.6, -1.5], [4.6, -1.5]])) {
    const sg = new THREE.Group(); sg.position.set(x, 0, z); g.add(sg); stools.push(sg);
    add(new THREE.CylinderGeometry(0.9, 0.9, 0.25, 10), mat(0xe28c3a, { tex: 'leather', rep: 1, roughness: .55 }), 0, tableY - 1.0, 0, sg);
    add(new THREE.CylinderGeometry(0.12, 0.12, -FLOOR + tableY - 1.1, 6), stoolM, 0, (FLOOR + tableY - 1.0) / 2, 0, sg);
    add(new THREE.CylinderGeometry(0.7, 0.8, 0.12, 10), stoolM, 0, FLOOR + 0.06, 0, sg);
  }
  // banana box on the table (D3: eat a banana) + a loose banana + bottle
  const box = add(new THREE.BoxGeometry(1.2, 0.35, 0.8), mat(0x7a4a1e, { tex: 'wood', rep: 1 }), 3.4, tableY + 0.4, 2.6); box.userData.bananaBox = true;
  const banY = mat(0xf7d038);
  const loose = [];   // things that fly when the bomb goes off (view3d's light physics)
  const banana = (x, y, z, r) => { const b = add(new THREE.TorusGeometry(0.32, 0.09, 6, 10, Math.PI * 0.75), banY, x, y, z); b.rotation.set(Math.PI / 2, 0, r); loose.push(b); return b; };
  for (let i = 0; i < 3; i++) banana(3.1 + i * 0.3, tableY + 0.62, 2.6, 0.4 * i);
  banana(-3.2, tableY + 0.3, 3.0, 1.2);
  const bottle = add(new THREE.CylinderGeometry(0.16, 0.2, 0.8, 8), mat(0x1f7a3a, { roughness: .3 }), -3.8, tableY + 0.62, 2.2);
  add(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 6), mat(0x1f7a3a), 0, 0.53, 0, bottle); loose.push(bottle, box);

  // ---- props (all original simple shapes)
  // fridge with stickers, right-front
  const fridgeTex = canvasTex(256, 384, (c, w, h) => {
    c.fillStyle = '#bfe9ef'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8cc9d2'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    const st = [['#ff7a1a', 'tri'], ['#f7d038', 'circ'], ['#e23b3b', 'heart'], ['#3a6ee8', 'star'], ['#2f8a3a', 'circ'], ['#8b5a2b', 'monkey']];
    st.forEach(([col, k], i) => { const x = 60 + (i % 2) * 120, y = 70 + Math.floor(i / 2) * 110; c.fillStyle = col; c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath();
      if (k === 'tri') { c.moveTo(x, y - 35); c.lineTo(x + 35, y + 30); c.lineTo(x - 35, y + 30); c.closePath(); }
      else if (k === 'star') { for (let j = 0; j < 10; j++) { const r = j % 2 ? 16 : 38, a = -Math.PI / 2 + j * Math.PI / 5; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); }
      else if (k === 'heart') { c.moveTo(x, y + 30); c.bezierCurveTo(x - 50, y - 5, x - 20, y - 45, x, y - 15); c.bezierCurveTo(x + 20, y - 45, x + 50, y - 5, x, y + 30); }
      else if (k === 'monkey') { c.arc(x, y, 30, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(x - 30, y - 10, 12, 0, 7); c.arc(x + 30, y - 10, 12, 0, 7); c.fill(); c.beginPath(); c.fillStyle = '#f1c27d'; c.ellipse(x, y + 8, 20, 14, 0, 0, 7); }
      else c.arc(x, y, 32, 0, 7);
      c.fill(); c.stroke(); });
  });
  const fridge = new THREE.Group(); fridge.position.set(6.6, FLOOR, 2.5); fridge.rotation.y = -Math.PI / 2.4; g.add(fridge);
  add(new THREE.BoxGeometry(2.0, 2.9, 1.7), mat(0xa9dde5), 0, 1.45, 0, fridge);
  const door = add(new THREE.BoxGeometry(1.9, 2.8, 0.1), new THREE.MeshStandardMaterial({ map: fridgeTex, roughness: .6 }), 0, 1.45, 0.9, fridge);
  door.userData.fridgeDoor = true;
  // arcade cabinet (made-up name), left-front corner
  const arcTex = canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#e4382b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd34d'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('BANANA KONG', w / 2, 64); });
  const arcade = new THREE.Group(); arcade.position.set(-7.3, FLOOR, -5.5); arcade.rotation.y = Math.PI / 4; g.add(arcade);
  add(new THREE.BoxGeometry(1.8, 4.6, 1.5), mat(0x2b55c4), 0, 2.3, 0, arcade);
  add(new THREE.BoxGeometry(1.7, 0.6, 0.1), new THREE.MeshBasicMaterial({ map: arcTex }), 0, 4.2, 0.78, arcade);
  const arcScr = add(new THREE.BoxGeometry(1.4, 1.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x4fb0ff, emissive: 0x2a74c9, emissiveIntensity: .9 }), 0, 3.1, 0.76, arcade); glow.push(arcScr);
  add(new THREE.BoxGeometry(1.7, 0.2, 0.7), mat(0xf2a516), 0, 2.3, 0.95, arcade);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 5), mat(0x222222), -0.3, 2.55, 1.0, arcade);
  add(new THREE.SphereGeometry(0.11, 6, 5), mat(0xe23b3b), -0.3, 2.75, 1.0, arcade);
  // TV with colour bars on boxes, left-back
  const tvTex = canvasTex(128, 96, (c) => { ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 18.3, 0, 18.3, 70); }); c.fillStyle = '#222'; c.fillRect(0, 70, 128, 26); });
  const tv = new THREE.Group(); tv.position.set(-6.6, FLOOR, 5.5); g.add(tv);
  add(new THREE.BoxGeometry(2.2, 1.6, 1.6), mat(0xd9852c), 0, 0.8, 0, tv); add(new THREE.BoxGeometry(2.0, 1.2, 1.4), mat(0xc27120), 0, 2.2, 0, tv);
  add(new THREE.BoxGeometry(1.7, 1.4, 1.2), mat(0x8a5ad9), 0, 3.5, 0, tv);
  const tvScr = add(new THREE.PlaneGeometry(1.3, 1.0), new THREE.MeshStandardMaterial({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: .8 }), 0.0, 3.5, 0.61, tv); tv.rotation.y = Math.PI / 3; glow.push(tvScr);
  tvScr.userData.dyn = true; anim.push(t => { tvScr.position.x = (Math.random() - .5) * 0.004; });
  // basketball hoop on a purple hexagon board, right wall
  const hoop = new THREE.Group(); hoop.position.set(X - 0.2, 2.8, -3.2); hoop.rotation.y = -Math.PI / 2; g.add(hoop);
  add(new THREE.CylinderGeometry(1.8, 1.8, 0.12, 6), mat(0x6a3fb8), 0, 0, 0.06, hoop).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(1.4, 1.0, 0.06), mat(0xf3e3b8), 0, 0.15, 0.16, hoop);
  const ring = add(new THREE.TorusGeometry(0.55, 0.06, 6, 16), mat(0xe2432a), 0, -0.55, 0.7, hoop); ring.rotation.x = Math.PI / 2;
  const ball = add(new THREE.SphereGeometry(0.42, 12, 10), mat(0xf08a24), -5.4, FLOOR + 0.42, 7.5); ball.userData.ball = true;
  // radio on a dresser, left wall
  const dresser = new THREE.Group(); dresser.position.set(-X + 1.2, FLOOR, -1.2); g.add(dresser);
  add(new THREE.BoxGeometry(2.0, 2.6, 3.6), mat(0x8a4b22, { tex: 'wood', rep: 1 }), 0, 1.3, 0, dresser);
  for (const z of [-1, 0, 1]) add(new THREE.SphereGeometry(0.15, 6, 5), mat(0x333344), 1.02, 1.6, z * 1.1, dresser);
  const radio = add(new THREE.BoxGeometry(1.1, 0.7, 1.6), mat(0x9ad7e6), 0, 2.95, -0.6, dresser); radio.userData.radio = true;   /* v12 BK5: tap the radio = sound on/off */
  add(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 12), mat(0x222222), 0.56, 2.95, -0.95, dresser).rotation.z = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), mat(0xbbbbbb), 0, 3.6, -0.1, dresser).rotation.x = 0.4;
  /* v14 PR1: a walkie-talkie stands next to the radio: tap it = voice mic on/off (same as 🎙). Our own shapes. */
  const walkie = new THREE.Group(); walkie.position.set(0.1, 2.6, 1.05); walkie.rotation.y = 0.5; dresser.add(walkie); walkie.userData.walkie = true;
  add(new THREE.BoxGeometry(0.42, 0.78, 0.24), mat(0x2b2f36, { roughness: .55 }), 0, 0.39, 0, walkie);
  add(new THREE.BoxGeometry(0.3, 0.22, 0.03), mat(0x9fd8a0, { emissive: 0x2f6b30, emissiveIntensity: .5 }), 0.0, 0.58, 0.125, walkie);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.28, 0.035, 0.02), mat(0x111111), 0, 0.2 + i * 0.08, 0.125, walkie);
  add(new THREE.CylinderGeometry(0.03, 0.035, 0.55, 12), mat(0x111111), 0.13, 1.05, 0, walkie);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), mat(0xe0322e), -0.12, 0.81, 0, walkie);
  // hazard triangle sign + a 'no smoking'-style poster with an original pictogram (banana + bomb), back-left wall
  const signTex = canvasTex(256, 224, (c) => { c.fillStyle = '#f7cf1f'; c.beginPath(); c.moveTo(128, 6); c.lineTo(250, 218); c.lineTo(6, 218); c.closePath(); c.fill(); c.lineWidth = 10; c.strokeStyle = '#222'; c.stroke();
    c.fillStyle = '#222'; c.beginPath(); c.arc(128, 150, 14, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; c.beginPath(); c.moveTo(128, 150); c.arc(128, 150, 52, a - .5, a + .5); c.closePath(); c.fill(); } });
  /* v12 BK5: a green EXIT sign on the front wall; tapping it = leave the game (asks first) */
  const exitTex = canvasTex(256, 128, (c) => { c.fillStyle = '#1f9d4a'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#eaffef'; c.lineWidth = 8; c.strokeRect(6, 6, 244, 116);
    c.fillStyle = '#fff'; c.font = '900 54px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', 150, 66);
    c.fillRect(30, 34, 34, 62); c.fillStyle = '#1f9d4a'; c.beginPath(); c.arc(56, 66, 4, 0, 7); c.fill(); });
  const exitSign = add(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: exitTex }), 6.4, 2.35, ZF + 0.08); exitSign.userData.exit = true;   /* front wall, top right: in view from every seat */
  const sign = add(new THREE.PlaneGeometry(2.2, 1.9), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }), -X + 0.12, 3.9, 4.2); sign.rotation.y = Math.PI / 2;
  const posTex = canvasTex(384, 128, (c, w, h) => { c.fillStyle = '#ffd34d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1b3478'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#e4382b'; c.font = 'bold 52px sans-serif'; c.fillText('NO PEELING', 30, 82); });
  const poster = add(new THREE.PlaneGeometry(3.4, 1.15), new THREE.MeshBasicMaterial({ map: posTex }), -0.9, 2.75, ZF - 1.3); poster.rotation.z = -0.05; poster.scale.setScalar(0.8);
  // dynamite crate, right-back
  const crate = new THREE.Group(); crate.position.set(6.5, FLOOR, 8.5); g.add(crate);
  add(new THREE.BoxGeometry(2.4, 1.2, 1.8), mat(0xd9852c), 0, 0.6, 0, crate);
  for (let i = 0; i < 6; i++) { const d = add(new THREE.CylinderGeometry(0.18, 0.18, 1.6, 8), mat(0xd8282a), -0.9 + i * 0.36, 1.35, 0, crate); d.rotation.x = Math.PI / 2; }
  // streamers along the roof
  const strCols = [0xe23b3b, 0x2bb24c, 0xf7d038, 0x3a6ee8];
  strCols.forEach((col, i) => {
    const pts = []; for (let k = 0; k <= 12; k++) { const z = ZF + 1 + k * (ZB - ZF - 2) / 12; pts.push(new THREE.Vector3(-6 + i * 4 + Math.sin(k * 1.3 + i) * 1.2, ROOF - 0.35 - Math.abs(Math.sin(k * 0.8 + i)) * 0.6, z)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.12, 5), mat(col)); g.add(tube); outline(tube, 50);
  });

  // ambient fill so the van isn't black outside the lamp cone
  const fill = new THREE.HemisphereLight(0xcfe0ff, 0x30263a, o.env ? 0.18 : 0.55); g.add(fill); lamps.push(fill);   /* v13: the room env light does most of the fill */
  // ---- interactive props (D3/D4): raycast a tap, then call van.interact(hitObject)
  const ballHome = ball.position.clone(), hoopPos = new THREE.Vector3(X - 0.9, 2.25, -3.2);
  let toss = null, fridgeOpen = 0, lastT = 0;
  const doorPivot = new THREE.Group(); doorPivot.position.set(0.95, 0, 0.9); fridge.add(doorPivot); doorPivot.userData.dyn = true; fridge.remove(door); door.position.set(-0.95, 1.45, 0); doorPivot.add(door);
  anim.push(t => {
    lastT = t;
    if (toss) { const k = Math.min(1, (t - toss.t0) / toss.d); const p = toss.a.clone().lerp(toss.b, k); p.y += Math.sin(k * Math.PI) * toss.h; ball.position.copy(p); ball.rotation.x += 0.2;
      if (k >= 1) { if (toss.next) { toss = Object.assign(toss.next, { t0: t }); } else toss = null; } }
    doorPivot.rotation.y += ((fridgeOpen ? -1.6 : 0) - doorPivot.rotation.y) * 0.15;
  });
  const now = () => lastT;   // same clock as update(t)
  const lampI = lamps.map(l => l.intensity);
  let power = true;
  return {
    group: g, glow, lamps, stools, floorY: FLOOR, roofY: ROOF, table: tbl, fridgeDoor: door, ball, bananaBox: box,
    setPower(on) {
      power = !!on; lamps.forEach((l, i) => l.intensity = on ? lampI[i] : 0);
      bulbM.emissiveIntensity = on ? 1.4 : 0.0; bulbM.color.set(on ? 0xfff3c4 : 0x444444);
      glow.forEach(m => { if (m.material.emissive) m.material.emissiveIntensity = on ? (m === arcScr ? .9 : .6) : 1.0; });
    },
    get power() { return power; },
    /* returns what was hit: 'ball' (tossed at the hoop, scores 50%), 'fridge' (door toggles), 'banana' (caller plays the eat animation) or null */
    interact(obj) {
      for (let o = obj; o; o = o.parent) {
        if (o === ball) { if (toss) return 'ball'; const score = Math.random() < .5, t0 = now();
          const top = score ? hoopPos.clone() : hoopPos.clone().add(new THREE.Vector3(-0.2, 0.5, 0.9));
          toss = { a: ball.position.clone(), b: top, h: 3.5, d: 1.1, t0, next: { a: top, b: ballHome.clone(), h: score ? 0.3 : 1.5, d: 0.9 } }; return score ? 'ball:score' : 'ball:miss'; }
        if (o === door) { fridgeOpen = !fridgeOpen; return 'fridge'; }
        if (o.userData && o.userData.bananaBox) return 'banana';
        if (o.userData && o.userData.radio) return 'radio';
        if (o.userData && o.userData.exit) return 'exit';
        if (o.userData && o.userData.walkie) return 'walkie';
        if (o === tv) return 'tv';   /* v14 PR1: the TV = the flat 2D view (same as 🟦) */
      }
      return null;
    },
    props: [ball, door, box, radio, exitSign, walkie, tv], radio, exitSign, walkie, tv, loose,
    update(t) { for (const f of anim) f(t); },
  };
}
