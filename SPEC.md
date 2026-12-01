# BOMBANANA fan replica – spec

Unofficial browser fan replica of a 3-player co-op bomb defusal game. Original code and art.
Static site (no build step), WebRTC P2P via PeerJS public broker, host-authoritative.

## Roles (R)
- R1 🙈 Blind: only role that can act on the bomb (cut, press, hold, move). Sees shapes/positions; all bomb colors are one grey, no text, no digits (serial/labels/timer/module names scribbled; numbers shown as dots).
- R2 🙊 Mute: sees only the manual (rules generated per bomb), timer and strikes. Can read chat. Cannot type (no chat input).
- R3 🙉 Deaf: sees bomb in full color/text, cannot act; tapping a bomb element sends a pointer highlight to everyone. Can type chat, but sees other roles' chat as "can't hear".
- R4 Everyone can send gestures (emote wheel: gestures, actions, numbers, color cards, banana throw/slap at a target). Blind sees color cards grey and numbers as dots.
- R5 Blind can toggle point mode to point instead of act.
- R6 Host rejects actions/chat/points from roles that are not allowed (server-side check).

## Modules (M) – rules regenerated per bomb from a seed
- M1 Wires (3–6): first matching rule picks the wire; wrong cut = strike.
- M2 Button: tap vs hold by rules; held strip color → release digit in timer.
- M3 Symbol keypad: one manual column contains all 4 symbols; press in column order.
- M4 Simon: flashed color → press color, table by serial vowel × strikes; sequence grows per stage.
- M5 Invisible maze: 6 mazes in manual identified by 2 circle markers; wall bump = strike.
- M6 Every generated module has exactly one valid solution reachable by following the manual (unit tested over many seeds).

## Game (G)
- G1 Timer counts down; strikes speed it up (+25%/strike, optional in custom). 0:00 → boom.
- G2 Strikes ≥ limit → boom. All modules solved → won.
- G3 Hazards: outage (dark screens 9 s), alarm (chat hidden/disabled 7 s), smoke (one module covered and unclickable 11 s).
- G4 Modes: Campaign 10 levels (progress in localStorage), Endless waves (auto next wave, best score), Custom (timer, module count, types, strikes, simon length, hazards, speed-up).

## Multiplayer (N)
- N1 Host creates a 4-letter room; share link `?room=CODE` prefills join.
- N2 Max 3 players; role pick (swap) or random; start only with 3 distinct roles.
- N3 Solo test: one device, switch between the 3 views mid-game.

## User journeys validated by e2e (tests/e2e.py)
- J1 Solo: campaign L1 → cut correct wire as Blind → "BOMB DEFUSED".
- J2 Solo: custom 1 strike → wrong action → "KABOOM".
- J3 Solo: each role's restrictions (Blind has no colors/text, Mute has manual + no chat input, Deaf can't act).
- J4 Online: 3 pages, host creates, 2 join via PeerJS, pick roles, start, Deaf points → Blind sees highlight, Blind chat → Mute reads / Deaf can't, emote arrives, Blind solves → all see win.
- J5 Solve every module type through the UI (wires, button tap/hold, keypad, simon, maze).
