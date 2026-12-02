/* BOMBANANA fan replica – v13 ART "not low-poly" layer (SPEC FD v13 AR1).
   Re-exports three.js r170 unchanged, except that the primitive shapes every scene file builds from are made smooth:
   boxes get bevelled edges (RoundedBoxGeometry, three.js addon, MIT), round shapes get enough segments for smooth shading.
   van.js, briefcase.js, avatars3d.js, book3d.js and view3d.js import THREE from here, so one place decides the look.
   ?lowpoly=1 turns it off (old shapes) for comparison shots. One three.js instance: the vendor file is imported unversioned. */
import * as T from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
export * from './vendor/three.module.min.js';

const Q = typeof location !== 'undefined' ? location.search : '';
/* software renderers (SwiftShader/llvmpipe: CPU, no GPU) draw the v13 look at ~0.3 fps, so they keep the v12 shapes unless ?art=1 asks for
   the full look (screenshots). Real GPUs always get the full look. Same detection as view3d.js (SPEC GFX1). */
let SOFT = false;
try { const gl = document.createElement('canvas').getContext('webgl'); const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
  SOFT = !!d && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL))); const lx = gl && gl.getExtension('WEBGL_lose_context'); if (lx) lx.loseContext(); } catch (e) {}
const LOW = /[?&]lowpoly=1/.test(Q) || (SOFT && !/[?&]art=1/.test(Q));
const mx = (v, d, m) => LOW ? v : Math.max(v == null ? d : v, m);

/* bevel radius: 22 % of the thinnest side, at most 0.07 world units (≈ 2.5 cm at the case's scale); paper-thin boxes stay plain */
export class BoxGeometry extends RoundedBoxGeometry {
  constructor(w = 1, h = 1, d = 1) {
    const r = LOW ? 0 : Math.min(0.07, Math.min(w, h, d) * 0.22);
    if (r < 0.006) { super(1, 1, 1, 0, 0); this.scale(w, h, d); return; }   /* segments 0 = RoundedBoxGeometry's plain unit box, scaled */
    super(w, h, d, Math.min(w, h, d) > 0.5 ? 2 : 1, r);   /* 1 segment = one smooth-shaded bevel (108 triangles), 2 for big boxes */
  }
}

export class CylinderGeometry extends T.CylinderGeometry {
  constructor(rt, rb, h, rs, hs, open, ts, tl) { super(rt, rb, h, mx(rs, 32, 32), hs, open, ts, tl); }
}
export class ConeGeometry extends T.ConeGeometry {
  constructor(r, h, rs, hs, open, ts, tl) { super(r, h, mx(rs, 32, 24), hs, open, ts, tl); }
}
export class SphereGeometry extends T.SphereGeometry {
  constructor(r, ws, hs, ps, pl, ts, tl) { super(r, mx(ws, 32, 24), mx(hs, 16, 16), ps, pl, ts, tl); }
}
export class IcosahedronGeometry extends T.IcosahedronGeometry {
  constructor(r, detail) { super(r, mx(detail, 0, 4)); }
}
export class TorusGeometry extends T.TorusGeometry {
  constructor(r, tube, rs, ts, arc) { super(r, tube, mx(rs, 12, 12), mx(ts, 48, 32), arc); }
}
export class CapsuleGeometry extends T.CapsuleGeometry {
  constructor(r, l, cs, rs) { super(r, l, mx(cs, 4, 4), mx(rs, 8, 12)); }
}
export const LOWPOLY = LOW;   /* view3d.js: no env light / CC0 maps either when this is on */
export const SOFT3D = SOFT;
