'use strict';
/* SPEC G1 (v10): textured, skinned monkeys. The CC0 "Monkey 3D model. Rigged." by tomk (OpenGameArt, see CREDITS.md) is loaded with
   three's FBXLoader and laid over each procedural rig. The procedural rig stays the source of truth (gestures, poses over the net, tests
   read it); every frame its joints are copied onto the model's bones by direction (shoulder->elbow, elbow->wrist) and the head by
   rotation. Role props (blindfold, headphones, tape) and the white gloves stay from the procedural rig. Off on software renderers and
   when ?skin=classic; ?skin=fur forces it on. */
import * as THREE from './vendor/three.module.min.js';

const BASE = 'assets/monkey/';
const MAP = { matd: 'body_u1_v1.png', tail2: 'body_u2_v1.png', ee: 'eyes_u2_v1.png', monkey_head: 'head_u1_v1.png' };
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

export const Skin = {
  mode: 'classic', ready: false, buf: null, tex: {}, list: [],
  want(soft) {
    let q = ''; try { q = new URLSearchParams(location.search).get('skin') || ''; } catch (e) {}
    let s = ''; try { s = (JSON.parse(localStorage.getItem('bnr_settings') || '{}').skin) || ''; } catch (e) {}
    const pick = q || s || 'auto';
    if (pick === 'fur') return true; if (pick === 'classic') return false;
    return false;   /* auto = classic for now (v10 eye check 2 Dec 03:24: role props float above the textured heads and the gloves don't sit on its hands); ?skin=fur opts in */
  },
  async load() {
    if (this.buf) return true;
    const [{ FBXLoader }, r] = await Promise.all([import('./vendor/FBXLoader.js'), fetch(BASE + 'monkey.fbx')]);
    if (!r.ok) throw new Error('fbx ' + r.status);
    this.buf = await r.arrayBuffer(); this.Loader = FBXLoader;
    const tl = new THREE.TextureLoader();
    await Promise.all(Object.entries(MAP).map(([k, f]) => new Promise(res => tl.load(BASE + f, t => { t.colorSpace = THREE.SRGBColorSpace; this.tex[k] = t; res(); }, undefined, () => res()))));
    return true;
  },
  /* one textured model per rig; hides the rig's fur meshes, keeps gloves + role props */
  attach(g, role) {
    const mgr = new THREE.LoadingManager(); mgr.setURLModifier(u => /\.(png|jpg|tga)$/i.test(u) ? 'data:,' : u);
    const L = new this.Loader(mgr); let m;
    try { m = L.parse(this.buf, BASE); } catch (e) { console.warn('skin parse', e); return null; }
    m.traverse(n => {
      if (!n.isMesh) return; n.frustumCulled = false; n.castShadow = true;
      const mats = (Array.isArray(n.material) ? n.material : [n.material]).map(old => {
        const t = this.tex[old.name]; const mm = new THREE.MeshStandardMaterial({ map: t || null, color: t ? 0xffffff : 0x8a4a1f, roughness: 0.9, metalness: 0 });
        mm.name = old.name; if (old.name === 'ee') mm.roughness = 0.25; return mm;
      });
      n.material = Array.isArray(n.material) ? mats : mats[0];
    });
    const bones = {}; m.traverse(n => { if (n.isBone) bones[n.name] = n; });
    const box = new THREE.Box3().setFromObject(m); const size = box.getSize(new THREE.Vector3());
    const sc = 2.55 / size.y; m.scale.setScalar(sc);
    const holder = new THREE.Group(); holder.add(m); holder.name = 'skin';
    /* the model stands; our monkeys sit on a stool with the shoulder line at about y=-0.42 in rig space */
    holder.position.set(0, -0.42 - (bones.b_Right_UpperArm ? 0 : 0), 0);
    g.add(holder); g.updateMatrixWorld(true);
    if (bones.b_Right_UpperArm) { const p = bones.b_Right_UpperArm.getWorldPosition(new THREE.Vector3()); g.worldToLocal(p); holder.position.y += -0.42 - p.y; }
    const rig = g.userData.rig;
    /* hide the procedural fur (not gloves, not role props) */
    const furCols = new Set([0x8a4a1f, 0x6b3513, 0xf0b77a, 0xf6cf9a, 0x15110f, 0xffffff]);
    const hidden = [];
    const near = h => { for (const c of furCols) { let ok = true; for (const sh of [16, 8, 0]) if (Math.abs(((h >> sh) & 255) - ((c >> sh) & 255)) > 6) ok = false; if (ok) return true; } return false; };   /* colour management rounds the hex a little */
    const isFur = o => o.userData.fur || (o.material && o.material.userData && o.material.userData.fur) || (o.material && o.material.color && near(o.material.color.getHex()));
    const hideFur = root => root.traverse(o => { if (o.isMesh && isFur(o) && !o.userData.keep) { o.visible = false; hidden.push(o); } });
    hideFur(rig.body); for (const c of rig.head.children) if (c.isMesh) hideFur(c);
    for (const s of [-1, 1]) { const a = rig.arms[s]; hideFur(a.up); for (const c of a.el.children) if (c.isMesh) hideFur(c); }
    const headRest = bones.b_Head ? bones.b_Head.quaternion.clone() : null;
    const rec = { g, role, m, holder, bones, headRest, hidden, on: true };
    g.userData.skin = rec; this.list.push(rec); return rec;
  },
  aimBone(b, child, from, to) {
    if (!b || !child) return;
    b.updateWorldMatrix(true, true);
    const bw = b.getWorldPosition(_v1), cw = child.getWorldPosition(_v2);
    const cur = _v3.subVectors(cw, bw).normalize();
    const want = to.clone().sub(from).normalize();
    if (cur.lengthSq() < 1e-6 || want.lengthSq() < 1e-6) return;
    _q1.setFromUnitVectors(cur, want);
    b.getWorldQuaternion(_q2); _q2.premultiply(_q1);
    b.parent.getWorldQuaternion(_q3); _q3.invert(); b.quaternion.copy(_q3.multiply(_q2));
  },
  /* copy the procedural rig's pose onto the model's bones */
  sync(rec) {
    const { g, bones } = rec; const rig = g.userData.rig; if (!rig || !g.visible) return;
    g.updateMatrixWorld(true);
    if (bones.b_Head && rec.headRest) {
      const hq = rig.head.quaternion; /* rig head yaw/pitch relative to its body */
      bones.b_Head.quaternion.copy(rec.headRest);
      /* express the rig head rotation in the head bone's parent frame */
      const pw = bones.b_Head.parent.getWorldQuaternion(new THREE.Quaternion()), gw = g.getWorldQuaternion(new THREE.Quaternion());
      const d = gw.clone().multiply(hq).multiply(gw.clone().invert());          /* world-space delta */
      const local = pw.clone().invert().multiply(d).multiply(pw);
      bones.b_Head.quaternion.premultiply(local);
    }
    for (const s of [-1, 1]) {
      const a = rig.arms[s], side = s < 0 ? 'Right' : 'Left';
      const sh = a.sh.getWorldPosition(new THREE.Vector3()), el = a.el.getWorldPosition(new THREE.Vector3()), wr = a.wr.getWorldPosition(new THREE.Vector3());
      this.aimBone(bones['b_' + side + '_UpperArm'], bones['b_' + side + '_ForeArm'], sh, el);
      this.aimBone(bones['b_' + side + '_ForeArm'], bones['b_' + side + '_Hand'], el, wr);
    }
    const t = performance.now() / 1000;   /* a lazy tail */
    for (let i = 1; i <= 7; i++) { const b = bones['b_Tail0' + i]; if (b) { if (!b.userData.q0) b.userData.q0 = b.quaternion.clone(); b.quaternion.copy(b.userData.q0); b.rotateZ(Math.sin(t * 1.3 + i * 0.6) * 0.06); } }
  },
  update() { for (const r of this.list) if (r.on) this.sync(r); },
};
globalThis.Skin3D = Skin;
