# BOMBANANA – fan replica 🍌💣

Unofficial browser fan replica of a chaotic 3-player co-op bomb-defusal game, inspired by
[BOMBANANA](https://store.steampowered.com/app/4656000/BOMBANANA/) by Lefto Studio.
All code and art here are original (SVG/CSS monkeys, synthesized sounds). Not affiliated.

**Play:** https://sekrekorporat.github.io/bombanana-replica/

- 🙈 **Blind** – only one who can touch the bomb; no colors, no text. Can type.
- 🙊 **Mute** – only one with the manual (rules change every bomb); reads chat, gestures only.
- 🙉 **Deaf** – sees everything, can point; can type but can't read the chat.

Host creates a room → share the 4-letter code/link → 2 friends join → pick roles → START.
Peer-to-peer over WebRTC (PeerJS public broker), host is authoritative. Solo test mode lets one
person switch between the three views.

Modules: wires, button (tap/hold + strip), symbol keypad, Simon says, invisible maze.
Modes: 10-level campaign, endless waves, custom. Hazards: power outage, alarm, smoke.

Dev: static files, no build. `node tests/core.test.js` (unit), `python3 tests/e2e.py http://127.0.0.1:8765/ --online` (Playwright journeys). Spec: SPEC.md.
