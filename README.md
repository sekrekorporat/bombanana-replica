# BOMBANANA – fan replica 🍌💣 (3D)

Unofficial browser fan replica of [BOMBANANA!](https://store.steampowered.com/app/4656000/BOMBANANA/) by Lefto Studio,
a 3-player co-op bomb-defusal game. All code and art here are original (Three.js low-poly scene, canvas-drawn modules,
synthesized sounds). Not affiliated. Mechanics researched from the fan wiki [bombanana.cc](https://bombanana.cc/en/guide/modules/).

**Play:** https://sekrekorporat.github.io/bombanana-replica/

- 🙈 **Blind** – the only one who touches the bomb. Sees white outlines only, reads Braille, hears the modules. Talks + hears. No gestures.
- 🙊 **Mute** – the only one with the manual, never sees the bomb. Hears voice + chat, answers with the gesture/number wheel.
- 🙉 **Deaf** – sees the bomb in colour and where Blind's hand is. Can't read Braille. Hears everything (voice, ticking, alarms) only muffled, no words. Talks.

You sit on your stool in the van (first person): the open case lies on the felt with its LCD lid up, the other two monkeys sit left and right.
Drag the van to look around, drag the case to turn it, ⟲ to flip, tap a module to lean in, tap again to press (raycast onto the module face).
Controller: right stick looks, left stick moves a cursor, A presses, B goes back, X flips, Y opens the gesture wheel.
🟦 2D switches to a light flat view (same faces, same hit areas) for weak phones; no WebGL → 2D automatically.

Modules (the real game's): Cable, Calculator, Direction, Color Slider, Soundboard, Symbol, Piano, Monkey-Says, Morse, Maze, Switch,
the MAYDAY (v1.1.0) modules Buttons, Hot Buttons, Rotation and Lock (layout and rule shape taken from screenshots of the real manual pages; the values are random per bomb, as in the real game),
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

**v4 (1–2 Dec):** first-person seat + look-around, redesigned monkeys (white gloves, red blindfold / tape / headphones), explosion physics,
shadows on real GPUs, darker power outage, new synthesised sound set + van ambience + a generative music loop (all through the role bus, so
Deaf still hears everything only muffled), settings that apply live, saved campaign progress and best times, auto-reconnect with a kept seat,
controller support, the official **Role Swap** modifier (Custom), and module rules corrected against the real manual pages
(Steam guide 3798518769 + Steam news). Sound: 100 % WebAudio synthesis written for this project, so there are no third-party audio credits.
Tests: `python3 tests/e2e_new.py <url>` (seat, look, physics, sound, saves, controller, reconnect, role swap).
Online: STUN only by default; bring your own TURN with `?turn=turn:host:3478&turnuser=U&turnpass=P` (stored locally). No host migration.

**v5/v6 (2 Dec):** a second and third research pass (screenshots of every real manual page from Steam guide 3798518769, the official Steam
news feed, and gameplay footage showing all three players' screens) drove these: Mute is first person too (a wrapped present stands where
the bomb is; 🎥 = van cam), your own gloved hands show while you gesture, REPORT end card with a grade, white-glove cursor for Blind,
6×5 maze, two-halves wheel centre, purple lobby, per-player voice volume, 👁 to hide the lobby code, music in C (ducked for Blind).

**v7 (2 Dec):** every role sits at its own side of the table like the real game (Blind in front of the tray, Deaf at one side, Mute at the other;
the case and the other monkeys are turned round the table for each viewer), unpicked roles are "?" silhouettes in the lobby,
Settings has colour-blind letters (R G B Y… on every colour), redone title screen and phone lobby, navy page colours.

**v8 (2 Dec):** on a desktop the van fills the whole window for Blind and Deaf (players + timer, chat log and gestures float over it, key
hints bottom-left, one slim bar at the bottom); Mute's open binder lies on the table in front of its monkey; software renderers draw at a
lower resolution (`?hq=1` turns that off).
Not replicated: a 3D manual book you pick up, recorded audio (all sound is synthesised), skinned models, more environments and costumes,
15 languages, matchmaking, host migration, the real Switch tables (ours are variants).

**v9 (2 Dec):** recorded CC0 sound effects + music (Kenney, MintoDog; see CREDITS.md), Mute holds the 3D binder and pages flip over its rings, and the whole UI + manual in Bahasa Indonesia and 简体中文 (⚙️ Settings → Language).
