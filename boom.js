/* BOMBANANA fan replica – cartoon explosion overlay (checklist A12).
   Full-screen canvas: a burst of round smoke puffs with orange/yellow fire edges, flying bananas and dynamite sticks,
   then the cloud fills the screen and fades. Original drawing code, nothing from the real game.
   Usage: import {boom} from './boom.js'; boom(document.body, {onDone(){…}});  (~2.6 s)  */
export function boom(parent, opt) {
  opt = opt || {};
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:70;pointer-events:none';
  const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; parent.appendChild(cv);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const W = innerWidth, H = innerHeight, cx = W / 2, cy = H * .55, rnd = (a, b) => a + Math.random() * (b - a);
  const puffs = Array.from({ length: 46 }, () => { const a = rnd(0, 7), sp = rnd(.25, 1); return { a, sp, r: rnd(.07, .16) * Math.max(W, H), d: rnd(0, .25) }; });
  const bits = Array.from({ length: 16 }, (_, i) => ({ k: i % 3 ? 'banana' : 'dyn', a: rnd(-Math.PI, 0), v: rnd(.6, 1.2), rot: rnd(0, 7), vr: rnd(-8, 8) }));
  const t0 = performance.now(), T = opt.duration || 2600;
  function banana(x, y, s, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.lineCap = 'round'; c.strokeStyle = '#7a4a10'; c.lineWidth = s * .42; c.beginPath(); c.arc(0, 0, s, .3, 2.6); c.stroke();
    c.strokeStyle = '#f7d038'; c.lineWidth = s * .3; c.beginPath(); c.arc(0, 0, s, .35, 2.55); c.stroke(); c.restore(); }
  function dyn(x, y, s, rot) { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = '#d8282a'; c.strokeStyle = '#5a1010'; c.lineWidth = 3; c.beginPath(); c.roundRect(-s, -s * .3, 2 * s, s * .6, s * .3); c.fill(); c.stroke();
    c.strokeStyle = '#333'; c.beginPath(); c.moveTo(s, 0); c.quadraticCurveTo(s * 1.4, -s * .4, s * 1.6, -s * .1); c.stroke(); c.restore(); }
  function frame(now) {
    const p = opt.at != null ? opt.at : Math.min(1, (now - t0) / T); c.clearRect(0, 0, W, H);
    const grow = Math.min(1, p / .35), fade = p > .75 ? 1 - (p - .75) / .25 : 1;
    c.globalAlpha = fade;
    if (p < .12) { c.fillStyle = `rgba(255,250,220,${1 - p / .12})`; c.fillRect(0, 0, W, H); }   // flash
    for (const q of puffs) {
      const k = Math.max(0, Math.min(1, (grow - q.d) / (1 - q.d))); if (!k) continue;
      const dist = q.sp * k * Math.max(W, H) * .55, x = cx + Math.cos(q.a) * dist, y = cy + Math.sin(q.a) * dist * .8, r = q.r * (0.4 + k * .9);
      c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(x, y, r * 1.08, 0, 7); c.fill();
      c.fillStyle = '#ff6a1a'; c.beginPath(); c.arc(x - r * .1, y + r * .12, r, 0, 7); c.fill();
      c.fillStyle = '#9fb3e6'; c.beginPath(); c.arc(x, y - r * .05, r * .9, 0, 7); c.fill();
      c.fillStyle = '#c9d6f5'; c.beginPath(); c.arc(x - r * .25, y - r * .3, r * .45, 0, 7); c.fill();
    }
    for (const b of bits) {
      const tt = p * 2.2, x = cx + Math.cos(b.a) * b.v * W * .5 * tt, y = cy + Math.sin(b.a) * b.v * H * .7 * tt + H * .9 * tt * tt * .5, s = Math.min(W, H) * .045;
      (b.k === 'banana' ? banana : dyn)(x, y, s, b.rot + b.vr * p);
    }
    if (p > .15 && p < .8) { c.save(); c.translate(cx, H * .28); c.rotate(-.08); const s = Math.min(W * .14, 120) * (1 + Math.sin(p * 20) * .03);
      c.font = `900 ${s}px system-ui,sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s * .18; c.strokeStyle = '#1b3478'; c.strokeText('KABOOM!', 0, 0); c.fillStyle = '#ffd34d'; c.fillText('KABOOM!', 0, 0); c.restore(); }
    c.globalAlpha = 1;
    if (opt.at != null) return; if (p < 1) requestAnimationFrame(frame); else { cv.remove(); opt.onDone && opt.onDone(); }
  }
  requestAnimationFrame(frame);
  return cv;
}
