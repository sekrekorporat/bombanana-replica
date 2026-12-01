# BOMBANANA fan replica – spec

Unofficial browser fan replica of a 3-player co-op bomb defusal game. Original code and art.
Static site (no build step), WebRTC P2P via PeerJS public broker, host-authoritative.

## Roles (R)
- R1 🙈 Blind: only role that can act on the bomb (cut, press, hold, move). Sees shapes/positions; all bomb colors are one grey, no text, no digits (serial/labels/timer/module names scribbled; numbers shown as dots).
- R2 🙊 Mute: sees only the manual (rules generated per bomb), timer and strikes. Can read chat. Cannot type (no chat input).
- R3 🙉 Deaf: sees bomb in full color/text, cannot act; tapping a bomb element sends a pointer highlight to everyone. Can type chat, but sees other roles' chat as "can't hear".
- R4 Everyone can send gestures (emote wheel: gestures, actions, numbers, color cards, banana throw/slap at a target). Only Mute and Deaf SEE gestures.
- R4a Blind sees NO gestures: no gesture strip, no gesture bubbles, no gesture content anywhere on its screen. Enforced twice: the host never forwards emote content to a Blind peer (online), and the client never renders gestures while its role is Blind (also in Solo test view-as-Blind).
- R4b A banana/slap aimed at the Blind is still FELT: the host sends Blind only `{k:'felt',e:'banana'|'slap'}` (no sender, no other content) → screen shake + "something hit you" toast.
- R5 Blind can toggle point mode to point instead of act.
- R7 Voice chat (WebRTC audio via PeerJS media calls), following the monkeys: 🙈 Blind talks + hears, 🙊 Mute hears only (mic is never captured or sent), 🙉 Deaf talks but hears nobody (receives no audio). Effective links: Blind→Mute, Deaf→Blind, Deaf→Mute.
- R7a The host computes the links from the roles at game start (`S.voice=[{from,to}]` by peer id, recomputed if a player joins/leaves mid-game). Speakers call only their listed listeners with a one-way mic stream; listeners answer receive-only and REJECT any call that is not in `S.voice` or arrives while their own role can't hear.
- R7b Mic starts OFF; the 🎙️ button (user gesture) asks for permission. Denied/unsupported mic → short notice, text chat keeps working. Mute's button toggles listening (🔈/🔇) instead. Remote audio playback is (re)started on taps for mobile autoplay rules. Avatars glow while that monkey is talking (only for streams you actually receive, plus your own mic).
- R7c Alarm hazard (G3) also silences incoming voice for its 7 s on every listener ("nobody can hear anything").
- R7d Voice only runs during a game (not lobby, not solo test). Routing follows roles as fixed at game start.
- R8 Deaf sees a ✋ on the module the Blind is touching (Blind pointerdown / mouse hover → host → Deaf + Blind only).
- R9 Number wheel 1–10 (the real game has no 0).
- R6 Host rejects actions/chat/points from roles that are not allowed (server-side check).

## Modules (M) – rules regenerated per bomb from a seed
- M1 Wires (3–6): first matching rule picks the wire; wrong cut = strike.
- M2 Button: tap vs hold by rules; held strip color → release digit in timer.
- M3 Symbol keypad: one manual column contains all 4 symbols; press in column order.
- M4 Simon: flashed color → press color, table by serial vowel × strikes; sequence grows per stage.
- M5 Invisible maze: 6 mazes in manual identified by 2 circle markers; wall bump = strike.
- M7 Direction (from the real game): 4 arrows, a Braille number (1–6) in the middle and a light (red/blue/green/yellow). Only Blind can read the Braille (touching it shows the number as dots for 2.5 s); Deaf sees the light but only a blank plate; manual = 6×4 table number × light → arrow. 4 rounds, wrong arrow = strike (same round).
- M8 Pressure (chaos module, from the real game): needle rises continuously (host clock, ~1/40 per s); each Blind press drops it 0.22; full gauge = strike and it drops to 0.35. Never solved; the win ignores chaos modules. Blind sees outline + needle, Deaf sees blue/red zones. On in campaign levels 7–10, endless wave ≥4, custom checkbox.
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

## 3D view (V) – scene3d.js, three.js r170 vendored in vendor/
- V1 A 3D stage (low-poly monkeys in a minivan workshop around the bomb on a table) above the bomb panels and on the menu. Pure view: all gameplay stays in the 2D panels. 🧊 toggles it (saved); no WebGL → hidden, game unchanged.
- V2 Senses apply in 3D: Blind's stage is white outlines on black (no colors), never shows gesture sprites or flying bananas (only its own monkey jolts when hit); timer on the 3D bomb is scribbled for Blind.
- V3 Mute/Deaf see gestures as sprites above the sender's head + arm wave; banana throws fly between monkeys; slaps jolt the target.
- V4 Talking monkeys move their mouth (same audibility as the voice glow, R7b); strike shakes/flashes the bomb, boom knocks everyone over, win makes them hop; Blind's arms reach for the bomb when it acts.
- V5 Camera sits behind your own monkey (yellow ring under it); menu orbits the trio. ≤30 fps, pixel ratio ≤1.5.

## User journeys validated by e2e (tests/e2e.py)
- J1 Solo: campaign L1 → cut correct wire as Blind → "BOMB DEFUSED".
- J2 Solo: custom 1 strike → wrong action → "KABOOM".
- J3 Solo: each role's restrictions (Blind has no colors/text, Mute has manual + no chat input, Deaf can't act).
- J4 Online: 3 pages, host creates, 2 join via PeerJS, pick roles, start, Deaf points → Blind sees highlight, Blind chat → Mute reads / Deaf can't, emote arrives, Blind solves → all see win.
- J6 Online: Mute sends a gesture → Deaf sees it; Blind's page has no gesture strip/content and its client never received the emote; a banana at Blind arrives only as a 'felt' hit.
- J7 Online voice (fake mic): Blind and Deaf have a live outgoing mic track with bytes flowing; Mute captured no mic and sends nothing; Mute receives 2 streams, Blind 1 (from Deaf), Deaf 0 and plays no remote audio; a forged call from Mute is rejected; mic-denied shows a notice and chat still works.
- J8 Solo: view-as-Blind shows no gestures (strip hidden, no content), switching back to Mute shows them again.
- J5 Solve every module type through the UI (wires, button tap/hold, keypad, simon, maze, direction).
- J10 3D: stage renders frames in menu and game; solo Mute gesture → sprite, view-as-Blind → outline mode + 0 sprites; online Mute gesture → Deaf has a sprite, Blind none; 🧊 toggles it off.
- J9 Solo: chaos pressure gauge rises, Blind press lowers it, full = strike, win still possible.
