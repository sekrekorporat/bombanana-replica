# BOMBANANA – fan replica 🍌💣

Unofficial browser fan replica of a chaotic 3-player co-op bomb-defusal game, inspired by
[BOMBANANA](https://store.steampowered.com/app/4656000/BOMBANANA/) by Lefto Studio.
All code and art here are original (SVG/CSS monkeys, synthesized sounds). Not affiliated.

**Play:** https://sekrekorporat.github.io/bombanana-replica/

- 🙈 **Blind** – only one who can touch the bomb; no colors, no text, can't see gestures. Talks + hears.
- 🙊 **Mute** – only one with the manual (rules change every bomb); hears voice + chat, answers with gestures only.
- 🙉 **Deaf** – sees the bomb and the gestures, can point; talks (voice + chat) but hears nobody.

In-game voice (🎙️, WebRTC) follows the roles: Blind → Mute, Deaf → Blind + Mute. No TURN server, so voice/join can fail on strict mobile/carrier NAT.

Host creates a room → share the 4-letter code/link → 2 friends join → pick roles → START.
Peer-to-peer over WebRTC (PeerJS public broker), host is authoritative. Solo test mode lets one
person switch between the three views.

Modules: wires, button (tap/hold + strip), symbol keypad, Simon says, invisible maze, Direction (Braille only the Blind can read), Pressure gauge (chaos).
3D stage (three.js, vendored): the three monkeys in a van around the bomb; Blind sees it as white outlines. 🧊 toggles it.
Modes: 10-level campaign, endless waves, custom. Hazards: power outage, alarm, smoke.

Dev: static files, no build. `node tests/core.test.js` (unit), `python3 tests/e2e.py http://127.0.0.1:8765/ --online` (Playwright journeys). Spec: SPEC.md.
