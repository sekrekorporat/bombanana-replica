# BOMBANANA – fan replica 🍌💣 (3D)

Unofficial browser fan replica of [BOMBANANA!](https://store.steampowered.com/app/4656000/BOMBANANA/) by Lefto Studio,
a 3-player co-op bomb-defusal game. All code and art here are original (Three.js low-poly scene, canvas-drawn modules,
synthesized sounds). Not affiliated. Mechanics researched from the fan wiki [bombanana.cc](https://bombanana.cc/en/guide/modules/).

**Play:** https://sekrekorporat.github.io/bombanana-replica/

- 🙈 **Blind** – the only one who touches the bomb. Sees white outlines only, reads Braille, hears the modules. Talks + hears. No gestures.
- 🙊 **Mute** – the only one with the manual, never sees the bomb. Hears voice + chat, answers with the gesture/number wheel.
- 🙉 **Deaf** – sees the bomb in colour and where Blind's hand is. Can't read Braille. Hears everything (voice, ticking, alarms) only muffled, no words. Talks.

The bomb is 3D: drag to rotate, ⟲ to flip, tap a module to zoom in, tap again to press (raycast onto the module face).
🟦 2D switches to a light flat view (same faces, same hit areas) for weak phones; no WebGL → 2D automatically.

Modules (the real game's): Cable, Calculator, Direction, Color Slider, Soundboard, Symbol, Piano, Monkey-Says, Morse, Maze, Switch,
the MAYDAY (v1.1.0) modules Buttons, Hot Buttons, Rotation and Lock (reconstructed from the wiki's goals: their tables aren't public),
and the chaos modules Pressure, Slider, Alarm and Balance. Manual tables are random per bomb. Modes: 30-level campaign, endless waves, custom. Power outages (+ fan extras siren/smoke).

In-game voice (🎙️, WebRTC) follows the roles: Blind → Mute + Deaf (muffled), Deaf → Blind + Mute. All sound runs through one audio bus; Deaf's goes through a 340 Hz lowpass.

Everyone is a rigged 3D monkey: gestures are acted out by your monkey (thumbs, pointing, finger counts 1–10, banana throw, slap), never shown to Blind. Your head follows your pointer (👀 pad on phones), Blind's arm reaches to the part it feels, Deaf points. 🎥 switches seat view / orbit view; Mute gets a small van cam over the manual. No TURN server, so voice/join can fail on strict mobile NAT.
Host creates a room → share the 4-letter code/link → 2 friends join → pick roles → START. Solo test lets one person switch views.

Dev: static files, no build (Three.js r170 vendored in `vendor/`). `node tests/core.test.js` (unit, incl. a manual-only solver
for every module), `python3 tests/e2e.py http://127.0.0.1:8777/ --online` and `python3 tests/touch.py http://127.0.0.1:8777/`
(Playwright + SwiftShader WebGL, real clicks on the 3D bomb). Spec: SPEC.md.

**Research pass (1 Dec):** the look and flow were matched against the real game's trailer, Steam screenshots and let's-play frames:
van interior, open-briefcase bomb with a green LCD + XXX strikes, comic lobby with READY and a level dial, radial gesture/number
wheel (E), ring-binder manual with module sketches, cartoon KABOOM, key hints, settings. All drawn from scratch (no game assets).
