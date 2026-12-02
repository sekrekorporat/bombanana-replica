# BOMBANANA fan replica – spec (v2: real-game modules + 3D)

Unofficial browser fan replica of BOMBANANA! (Lefto Studio, Steam app 4656000), a 3-player co-op bomb defusal game.
Original code and art, no assets from the real game. Static site (no build step), WebRTC P2P via PeerJS, host-authoritative.
Mechanics researched from the fan wiki bombanana.cc (guide, roles, 19 module pages, v1.1.0 "MAYDAY") on 1 Dec 2026.

## Roles (R) – as in the real game
- R1 🙈 Blind: the ONLY one who touches the bomb. Sees every module as white outlines on black: no colours, no screens, no timer digits.
  Reads Braille (numbers only Blind can read: shown to Blind as dots + the digit). Hears module sounds (Soundboard, Symbol, Morse beeps;
  shown to Blind only as ♪ cues + WebAudio). Sees things only touch reveals: the red dot (Maze), the heated part (Monkey-Says, red), the ringing
  buttons (Alarm). Talks (chat + voice). Sees NO gestures (R4a).
- R2 🙊 Mute: sees ONLY the manual (pages regenerated per bomb), timer and strikes; never the bomb. Hears (reads chat, hears voice). Can't talk:
  gesture wheel + number wheel only.
- R3 🙉 Deaf: sees the bomb in full colour (lights, screens, colours, which part Blind's hand is on), sees gestures. Can't read Braille (sees the dots,
  never the number), can't hear (no module sounds, chat of others hidden, no voice). Can't touch the bomb. Talks (chat + voice).
- R4 Gestures (real wheels): gesture wheel 👍 yes, 👎 no, 🫵 "name the colours one by one", 🤫 wait, 🔄 next/again, 🤔 confused, 🖕 rude,
  directions ⬆️⬇️⬅️➡️; number wheel 1–10 (no 0; team convention 10 = 0). Plus fan extras: 🍌 banana throw and 🖐️ slap at a monkey.
  No colour cards (in the real game Mute can't show colours: Deaf asks colour by colour, Mute answers 👍/👎).
- R4a Blind sees NO gestures (host never forwards them; client never renders them as Blind, also in Solo view-as-Blind).
- R4b A banana/slap aimed at Blind is only FELT: host sends `{k:'felt',e}` (no sender) → shake + toast.
- R5 Blind's hand: Blind "feels" an element (mouse hover, or tap in ✋ Feel mode on phones) → Deaf sees Blind's hand on that part (🖐 marker),
  Blind hears that element's sound if it is the sounding one. Feeling never changes the bomb. Deaf can no longer point for Blind (not in the real game).
- R6 Host rejects bomb actions from anyone but Blind, chat from Mute, feel from anyone but Blind.
- R7 Voice chat: Blind talks + hears, Mute hears only, Deaf talks and hears everything ONLY muffled (A2/A3) → links Blind→Mute, Blind→Deaf, Deaf→Blind, Deaf→Mute.
  R7a host computes `S.voice` links at game start; listeners reject calls not in it. R7b mic off until 🎙️ tapped; denied mic → notice. R7c alarm
  hazard silences voice. R7d voice only during online games.

## Modules (M) – the real game's modules; manual tables are random per bomb (seeded)
Normal modules (finish when their rule is completed), positions always counted left→right / top→bottom:
- M1 Cable (easy): 3–4 cables + light. Manual: cable count (row) × light colour (col) → cable colour to cut (present exactly once). Wrong cut = strike.
- M2 Calculator (easy): screen "a + b" (Deaf only), keys 0–9 with Braille digits in shuffled positions (Blind only). Stage 1: type the result
  (checked when as many digits as the result). Then a light turns on: manual even/odd × light colour → digit; stage 2: press it.
- M3 Direction (easy): Braille number 1–6 in the middle (Blind only), light (Deaf). Manual number × colour → arrow. 4 rounds, progress lights.
- M4 Color Slider (easy): 4 coloured sliders with arrows at both ends. Manual: each colour → up or down. Correct → side light green (Deaf);
  wrong → strike, slider back to the middle.
- M5 Soundboard (medium): 3×3 coloured buttons with Braille digits 1–9; one button sounds (Blind hears it when touching it). Manual: Braille number (row)
  × colour of the sounding button (col) → 3×3 pattern of X; press every X position (any order). Non-X press = strike. 2 stages (new sounding button).
- M6 Symbol (medium): pointer over 4 symbols (look-alikes: filled/hollow star, sharp/round hourglass, slashed circle, ring-in-circle…), 3 coloured buttons,
  4 stage blocks. Blind turns the pointer until the symbol sounds; Deaf describes it; manual symbol (row) × stage (col) → button colour. Wrong = strike and
  the module resets to stage 1.
- M7 Piano (medium): 7 keys labelled note+number (Braille, Blind only; key order reshuffled every stage), round light (Deaf). Manual number × light colour
  (yellow, green, red, blue) → 4 notes; play them in order. Wrong note = strike, stage input restarts. 4 stages.
- M8 Monkey-Says (hard): round button in 4 coloured parts; one part is hot (Blind sees it red). Manual hot colour (col) × stage (row) → answer colour.
  Stage k = press the answers of stages 1..k in order. Wrong = strike, current stage input restarts (completed stages kept). 4 stages.
- M9 Morse (hard): 4 digit boxes with ▲ above (each press +1, 9→0) and Enter. Each box's Morse code plays in turn (Blind hears; Deaf sees that box lit
  green). Manual: digit → dot/dash pattern (random per bomb). Enter with all 4 right = solved, else strike.
- M10 Maze (hard): 6×6 pegs, red dot (Blind only), green light (Deaf only), Braille maze number (Blind only), 4-way button. Manual: 6 numbered mazes
  with walls. Walking into a wall = strike. Dot on the green light = solved.
- M11 Switch (hard): 4 switches with Braille numbers 0–9 (Blind), 4 lights in a colour order (Deaf), Enter. Manual: one table per colour sequence;
  per switch column, first matching condition (odd/even, digit list, >5/<5, > or < the number under a coloured light) gives up/down. Enter = check.
Chaos modules (never "solved"; need attention until the bomb is defused; a failure = strike, then they reset):
- M12 Pressure: needle rises; Blind presses the big button to lower it. Full = strike.
- M13 Slider: handle drifts to the red end; Blind pulls it back. Red end = strike.
- M14 Alarm: now and then 1–3 of 9 buttons ring (red, Blind only); Blind presses all within 10 s or strike. Deaf sees only the green screen.
- M15 Balance: needle drifts; Blind nudges it left/right. Edge = strike.
- M16 Every generated module (incl. MAYDAY) is solvable by following only the manual + what the roles can see (unit-tested over many seeds by a solver that uses
  `plan()` built from the manual tables); chaos modules are deterministic in time (`p0 + rate·(t−t0)`), so clients animate without extra traffic.
MAYDAY v1.1.0 modules (the wiki publishes only each module's goal; layout + tables reconstructed from it, labelled MAYDAY in the manual):
- M17 Buttons: 3 screens (Deaf reads) with a lamp each; each button press +1 (9→0); manual lamp colour → target; done when all 3 match.
- M18 Hot Buttons: screen digit (Deaf) + 4 coloured buttons, one hot (Blind feels it red); manual digit × hot colour → answer colour; wrong = strike.
- M19 Rotation: 2 dials with arrows (tap = quarter turn) and their own Braille numbers (Blind), one lamp (Deaf); manual number × lamp → direction per dial; ENTER.
- M20 Lock: 4 rings, each with a symbol, a lamp (Deaf) and its current digit in Braille (Blind); ▲ = +1; manual symbol × lamp → digit; ENTER.

## Game (G)
- G1 Timer counts down; optional speed-up per strike (+25%). 0:00 → boom. G2 strikes ≥ limit → boom; all normal modules solved → won.
- G3 Hazards: 🌑 power outage (screens dark 9 s; real game), fan extras 🚨 siren (chat + voice off 7 s) and 💨 smoke (one module covered 11 s).
- G4 Modes: Campaign 30 levels like the real game (modules introduced easy → medium → hard → chaos; progress in localStorage), Endless waves,
  Custom (timer, module count, module types incl. chaos, strikes, hazards, speed-up).

## Views (V)
- V1 3D (default when WebGL works): Three.js (vendored ES module, no build) low-poly bomb on a table, modules mounted on the front and back faces,
  timer + strike lights on top. Drag rotates, wheel/pinch zooms, ⟲ flips to the back. Taps hit modules by raycasting (uv → module hit regions).
- V2 Blind's 3D is a "white outline" world: black background, grey/white edges only, no colour anywhere, module faces drawn as outlines.
- V3 The other two monkeys sit at the table as low-poly avatars (blindfold / taped mouth / ear muffs); gestures pop above them (not for Blind);
  bananas fly in 3D.
- V4 2D fallback (toggle 🧊/🟦, auto when WebGL is missing): the same module faces drawn flat on canvases with the same hit regions, so 2D and 3D share
  one drawing + input path. Light for weak phones.
- V5 Mute's screen is the manual (DOM pages per module present on the bomb), as in the real game.
- V6 Hidden fan easter eggs exist (Hearts2Hearts photos). Not documented here on purpose.

## Multiplayer (N)
- N1 Host creates a 4-letter room; `?room=CODE` link. N2 max 3 players, distinct roles to start. N3 Solo test: switch views mid-game.

## User journeys validated by e2e (tests/e2e.py; real mouse clicks at projected positions)
- J1 Solo: campaign L1 (Cable) → Blind cuts the right cable by clicking it in 3D → "BOMB DEFUSED"; next level loads L2.
- J2 Solo: custom 1 strike → wrong input → "KABOOM".
- J3 Solo: role views: Blind 3D has no colour pixels on module faces and no timer digits; Deaf sees colours; Mute sees manual only, no chat input.
- J5 Solo: all 15 normal module types (11 + 4 MAYDAY, three bombs) solved through clicks in 3D with 0 strikes; chaos modules serviced (pressure/slider/balance/alarm).
- J9 2D fallback: the same bomb solvable by clicking flat canvases; toggling 3D↔2D keeps the game state.
- J4 Online: 3 browsers via PeerJS: create/join, roles, start, Blind feels → Deaf sees hand marker, Blind chat → Mute reads / Deaf can't, gesture → Deaf
  sees, Blind solves → all see the win.
- J6/J7/J8 from v1 (gestures hidden from Blind, voice routing, solo view-as-Blind) keep passing.
- J10 Phone (touch, 390×844): tap-to-act in 3D, drag rotates without acting, feel mode tap doesn't act.

## Sound (A) – sean, 1 Dec 2026: "the deaf can only hear muffled unintelligible sounds, this includes the ticking"
- A1 One master bus (audiobus.js): one shared AudioContext; `new AudioContext()` returns it and every `connect(destination)` is redirected
  into `ABus.input`, so no sound can bypass the role filter (counted: `ABus.debug().bypass` must stay 0).
- A2 Deaf chain: 2× lowpass 340 Hz (24 dB/oct) → ×0.45 gain + short room reverb + faint low rumble. You can tell that someone talks, a tick,
  an alarm or a boom happens, but not make out words. Blind and Mute get a clear pass-through. Applies to EVERY sound: timer ticks, strikes,
  boom, win, alarms, outage, module sounds, banana/slap, chat pops, voice.
- A3 Voice: remote streams go stream → MediaStreamSource → gain (alarm/listen) → ABus → speakers; the `<audio>` element only keeps the
  WebRTC stream flowing (Chrome quirk) and is always muted. Deaf now receives Blind's voice, muffled on its side. Chat text from others stays
  hidden for Deaf (🗯️ "muffled, no words").
- A4 Mute still never captures a mic; the alarm hazard still silences incoming voice (gain 0).

## 3D gestures (G3D) – "the gestures should be in 3D too"
- G3D1 Every gesture is acted out by the SENDER's 3D monkey (gestures.js keyframes on a rig with head, 2 arms, elbows, wrists, 5 fingers):
  👍 fist + thumb up (nod), 👎 thumb down (head shake), 🫵 points at the viewer/target, 🤫 index finger on the lips, 🔄 circling finger,
  🤔 scratches head, 🖕, 👋 wave, ⬆️⬇️⬅️➡️ arm points that way, 🍌 wind-up throw (banana in hand, then flies), 🖐️ slap swing.
- G3D2 Numbers 1–10 are finger counts on raised hands (6–10 = two hands) + a small number card above the head.
- G3D3 Visible to Mute (van cam) and Deaf (3D bomb view). R4a: NEVER rendered for Blind – host sends Blind no gestures and no poses,
  and the Blind client refuses to animate (also in Solo view-as-Blind).
- G3D4 The gesture strip / bubbles stay as a 2D fallback.

## Player-controlled avatars (P) and camera (CAM)
- P1 Each player drives their own monkey: head follows the pointer (desktop) or the 👀 look pad (phones); Blind's arm reaches to the module
  part it feels (cartoon-stretched arm), Deaf points at what it hovers/taps and leans in when zoomed, Mute's hands play the gestures.
- P2 Pose packets `{t:'pose',y,p,l,r}` (head yaw/pitch, lean, bomb-local reach point) go to the host ≤10 Hz, only when changed; the host
  clamps/rounds them (`posePacket`) and relays to the other players (`poseFor`: never to Blind, never echoed). Each packet < 90 bytes.
- P3 Remote poses are applied in bomb-local coordinates, so the reaching arm hits the right module on every screen (each player rotates
  their own bomb).
- CAM1 🎥 seat = first-person view from your seat (default); 🎥 orbit = third-person view of the whole van incl. your own monkey.
  A tapped module still zooms in, so the bomb is playable in both. The 👀 pad turns the head/camera (seat) or orbits (orbit).
- CAM2 Mute gets a "van cam" above the manual: the three monkeys and their gestures, the bomb hidden under a cloth (Mute never sees it).
- Fan easter eggs (V6) unchanged: Juun/Ian only as hidden photos, no 3D models of real people.

## Journeys (new)
- J11 Solo audio: shared context; Deaf chain on; every SFX routed, 0 bypass; a 1.7 kHz tone ≥30 dB quieter for Deaf than Blind, 200 Hz
  still audible; Mute clear (tests/e2e_avatars.py).
- J12 Solo gestures: Deaf sees Mute's 👍 (thumb straight, fist), 🤫, 8 fingers, every wheel gesture animates the sender, banana in hand;
  Blind never sees any (e2e_avatars.py) – online: Mute 👍 → Deaf's copy of Mute does it, Mute sees itself count 7 (e2e.py J12/J15).
- J13 Mute van cam (bomb hidden, own monkey gestures), survives manual page switches. Online: Deaf receives Blind's voice only through
  the bus, `<audio>` muted, muffled; Blind/Mute clear, 0 bypass (e2e.py).
- J14 Controls: 👀 drag turns the camera/head, 🎥 orbit shows your own monkey, Blind can still cut a cable in orbit.
- J15 Online poses: Blind's reach shows as a stretched arm on Deaf's screen, Mute's head turn reaches Deaf, Blind gets 0 pose packets.
- J16 Phone 390×844: look pad on screen, touch-drag looks without acting, 🎥 tap, Mute van cam ≤36% of the height.
## Research pass (R) – 1 Dec 2026, from the Steam trailer, 11 Steam screenshots, 69 let's-play frames and bombanana.cc
Checklist + scoring: /work/bombanana_research/CHECKLIST.md (checklist.py). Original code and art only.
- V7 The bomb table stands in a navy van (curtains + cab, hanging lamp, fridge with stickers, made-up arcade cabinet, TV with colour bars,
  radio dresser, hazard sign, hoop on a purple hexagon board, dynamite crate, roof streamers), green-felt table, stools (van.js).
  Blind sees the whole van as outlines.
- V8 The bomb is an open briefcase (rim, latches, handle) leaning back on the felt; the hinged lid carries a green LCD (dark mm:ss,
  XXX strikes, used ones red) and a dynamite bundle with coloured cables (briefcase.js). The case is closed when a bomb arrives and the
  lid swings open in 0.8 s. Blind's LCD is black with an outline (no digits).
- V9 Power outage darkens the van lights (screens and windows keep glowing) on top of the existing outage overlay.
- V12 Explosion: full-screen cartoon KABOOM (puff cloud, flying bananas and dynamite, 2.6 s) before the result card (boom.js).
- V13 Key hints bottom-left (INTERACT / ZOOM / EMOTE E), hidden on touch screens.
- C7 Gesture button / E key opens a radial sticker wheel (yes, wait, rude, confused, no, again, name-colours; aim + release or tap);
  its centre button switches to the number wheel 1–10; "🍌 more" opens the old panel (arrows, wave, banana, slap). Same emote ids.
- C8 Mute's manual looks like a ring binder: coloured ring tabs, white page with a line sketch of the module + its name above the table
  (sketches.js, one per module type).
- L1 Online lobby is a comic lobby (lobby.js): code at the top, INVITE, back/manual/settings rail, 🎲 random roles (host), three monkey
  role cards with player names, ⇦⇨ to swap your role, level dial (campaign number, neighbours, strikes, time, ◀ ▶ for the host),
  MODS = the old campaign/endless/custom panel.
- L2 Ready check: everyone presses READY; the host's START appears only when ready and works only with 3 players, 3 distinct roles,
  all ready (host-checked). Changing roles, random roles or the mode clears everyone's READY.
- L3 Comic title screen (CSS) + ⚙️ Settings (master/voice/effects volume, look speed, 3D/2D, key hints; localStorage).
- J11 e2e: online lobby shows 3 cards, START hidden until ready, all READY → START → game; gestures sent through the radial wheel.

## Seat, sound, physics, saves, reconnect (v4, 1–2 Dec 2026; William msg 32809: "implement the missing things, really replicate the real game")
Research added: bombanana-wiki.de module pages for the MAYDAY modules (drafts from players' manual screenshots, not verified in-game).
- CAM1 First-person seat (replaces the old bomb-fills-the-screen overview): the case lies back on the felt (TILT −0.85 rad) with its lid
  standing up (LCD + dynamite in view); the camera sits on your stool above the table edge and sees the table, both other monkeys and the van.
  Tapping a module leans in over it (camera moves along the face normal; the case stays on the table). `Bomb3D.home()` = rest pose.
- CAM2 Look around: dragging the VAN (anything that is not the case) turns your head (yaw ±2.7, pitch −0.75…1.0 rad, scaled by the
  look-speed setting); dragging the CASE turns the bomb as before; double-click/tap or ⟲ flip looks back at the bomb; zooming re-centres.
  The 👀 pad still works (added on top). Your monkey's head follows your look (pose packets, P1–P3). Mute/orbit cams take the drag as a pan.
- PAD1 Controller (Gamepad API): right stick = look, left stick/D-pad = cursor ✛, A = interact at the cursor, B = back/re-centre, X = flip, Y = gestures.
- PHY1 Light physics: on KABOOM the loose props (bottle, banana box, table bananas, banana bundle) plus spawned bananas and dynamite sticks fly,
  bounce on table/floor/walls and settle; smoke puffs rise from the case; everything is restored when the next bomb starts.
- GFX1 Quality tiers: real shadow maps (PCF soft, 1024²; bomb, monkeys and loose props cast, the van receives) on a real GPU; software
  renderers, `?shadows=0` or the Shadows setting skip them. `?shadows=1` forces them.
- V9a Power outage in 3D: scene lights ×0.06, lamps off, module faces dimmed to 7 %, only LCD/TV/arcade glow; the page only adds a vignette.
- SND1 All sound is synthesised (no files, nothing from the real game) and ends in the role bus (A1), so Deaf hears all of it only muffled.
  SND2 layered effects: clockwork tick-tock (+beep under 30 s, double beep under 10 s), buzzer strike, chime solve, layered explosion with debris
  crackle, fanfare, siren sweep, power-down / power-up, case latches. SND3 ambience: the van idling. SND4 music: generative 8-bar loop
  (bass, marimba, bongos, shaker) scheduled ahead of the audio clock, faster under 30 s, stops on win/boom/lobby. SND5 Settings: master,
  effects, music and voice volume apply live (`bnr_settings`); 🔊 mutes everything.
- SAVE1 Campaign progress on this device: cleared levels (⭐), last level, and best defuse time per level (`bnr_times`), shown on the win card
  ("Defused in m:ss · best m:ss · 🏆 new record").
- NET1 Client auto-reconnect: when the link to the host drops the client retries up to 8 times (banner), reusing its Peer when it is alive.
  NET2 The host keeps a dropped player's seat and role for 45 s during a bomb (matched by a per-tab id `rid` in `hello`), so the rejoined
  player gets the running state back; after 45 s (or in the lobby) the seat is freed. Leaving on purpose frees it at once.
  NET3 TURN: see v10 (Metered free tier by default, opt-out with ?turn=off).
  Host tab dies: see NET5 (v10 host migration).
- Not done: 2-player mode, extra languages, real MAYDAY tables (still reconstructions), recorded audio, rigged/skinned monkey models.

## Journeys (v4, tests/e2e_new.py)
- J20 seat: case tilted on the table, camera above/behind the table edge, both other monkeys on screen; module clicks still solve (e2e J5).
- J21 look: drag on the van turns the camera and not the bomb; drag on the case turns the bomb and not the camera; double-click re-centres.
- J22 boom: debris exists, moves, settles; restart restores props and removes shrapnel.
- J23 sound: music scheduler runs during play, stops at the end; every voice is routed through the bus (bypass 0); volumes apply.
- J24 saves: winning a campaign level stores the best time and shows it; the last level is remembered after a reload.
- J25 controller: a (mocked) gamepad turns the camera with the right stick and zooms a module with A.
- J26 reconnect (2 browsers): the client's link is cut mid-bomb → host keeps the seat, client rejoins by itself with the same role and state.

## Research pass 2 (1 Dec 2026, 23:40): the real manual pages
Source: Steam community guide 3798518769 ("all manuals in the game with tips", v1.0.1–v1.2.0 screenshots of every manual page incl. the
four MAYDAY modules) + the official Steam news feed (ISteamNews app 4656000). Copies in /work/bombanana_research/src2 (not in the repo).
YouTube let's plays stay blocked for the bot (the saved cookies fail the "not a bot" check); the owner can refresh YT_COOKIES_GZ_B64.
Rule changes so our modules follow those pages (tables stay random per bomb, like the real game's per-session tables):
- M3 Direction: table rows 1–9; a wrong arrow = strike AND the finished rounds start over.
- M-Rotation (MAYDAY): two dials with a Braille digit 1–9 each + one lamp + ENTER; it reads the SAME table as Direction; 2 stages; wrong ENTER =
  strike and back to stage 1.
- M-Lock (MAYDAY): 4 rings (Braille 1–9, all start on 1, 9 wraps to 1), a symbol under and a lamp over each ring; table symbol × lamp → digit 1–9; ENTER.
- M-Hot Buttons (MAYDAY): screen digit 1–9, 4 coloured buttons, one heated (Blind feels it); table digit × heated colour → colour to press;
  4 stages, button colours reshuffle every stage; a mistake = strike and the stages start over.
- M-Buttons (MAYDAY): 4 buttons, each with a lamp and a display counting its presses; table lamp colour → 0–9 presses (0 = don't touch);
  solved automatically when all four displays are right.
- M7 Piano: octave rows 1–7. M8 Monkey-Says: the four petals never move: top yellow, right green, left red, bottom blue; a mistake keeps the stage.
- M10 Maze: hitting a wall = strike and the dot goes back to its start.
- Voice routing matches the guide's diagram: Deaf is heard by everyone and hears nobody (ours: only muffled, sean's rule); Mute hears everyone;
  Blind is heard only by Mute and hears only Deaf... our R7 already had exactly these links.
- V5a Mute never sees the bomb: in its place stands a wrapped present (orange box, red ribbon and bow), as in the real game's Mute view.
- G7 Role Swap (official modifier since 24 Nov 2026): Custom → "🔀 Role Swap": once, at a random moment (20–65 % of the timer), every player's
  role changes at the same time (roles rotate among the players; solo: the view moves to the next role); voice links are recomputed,
  everyone gets a "ROLE SWAP" toast + jingle. `Host.swapRoles()`.
- Known differences kept: Switch conditions are our own variants of the real 3-table page, one van (the real game
  also has a plane and a Halloween van, costumes, matchmaking, colour-blind mode, 15 languages).

## Research pass 3 (1 Dec 2026, 23:50): gameplay footage (YouTube with the owner's cookies; "All levels (1-30)" shows all three screens)
Notes in /work/bombanana_research/RESEARCH2.md. Changes taken from it:
- CAM2a Mute is first-person by default too: from its seat it sees the van, both other monkeys and the present that stands where the bomb is;
  its own monkey is hidden (🎥 = the old "van cam" that shows your own monkey and gestures). On a desktop the seat view is taller (44vh).
- A11a End screen = orange dotted card with a paper REPORT: LEVEL, TIME (elapsed), MISTAKE and a stamped grade. Grade rule (ours): F = exploded,
  S = no mistake with at least half the time left, A = no mistake, B = one, C = more. Button "Return to lobby".
- B9a Blind's mouse cursor on the 3D view is a white glove (the real Blind cursor is a solid white glove hand).
- Seen but NOT replicated: each player sits at a different side of the table (Deaf sees the case from the side, Mute from behind);
  the emote wheel starts as a two-halves disc (numbers / gestures); Mute sees its own gloved hand in first person; the book is a 3D object;
  later levels use a brown sticker suitcase in a second environment; the lobby hides roles behind "?" silhouettes.
- C7a First person: while YOU gesture, your own white-gloved hands come into view at the bottom of the screen (head/body hidden), for Mute and
  Deaf; they drop out of view when the gesture ends. Blind never sees gestures (R4a), so also not its own.
- M10a Maze grid is 6 columns × 5 rows (was 6×6).
- Polish (v6): A9 per-player voice volume slider in the lobby (`Voice.pvol[id]`, multiplied with the global voice volume). X4a 👁 next to the
  lobby code hides/shows it. C7b the wheel's centre is a two-halves paper disc (numbers | gestures; tap = switch). L1a lobby sunburst is
  purple like the real lobby. SND4a music follows C major pentatonic (a sample of real gameplay audio sits on C: partials at 131/262/392/523 Hz;
  melody and timbres are ours) and is ducked to 45 % for Blind so module sounds stay clear. V7a the lamp hangs on a short cord so it never
  covers the LCD from the seat.

## v7 (2 Dec 2026): seats on three sides, lobby silhouettes, colour-blind letters
- B14 Every role has its own side of the table, like the real game (guide: "Deaf sits opposite Mute", Blind in front of the tray): angles
  round the case are Blind 0°, Deaf +60°, Mute −60°. The viewer's camera always stays on its own stool; the case (`Bomb3D.bombSeat`,
  rotation −angle of the viewer) and the other two monkeys + their stools (`Bomb3D.seatXZ(viewer, other)`) are placed round the table from
  the viewer's angle, so all three screens show one consistent table. Blind: Deaf front-right, Mute front-left. Deaf: sees the case from
  its side, Blind front-left at the tray, Mute across the tray (back-left). Mute: present instead of the case, Blind front-right, Deaf
  across (back-right). Angles are chosen so nobody is hidden behind the lid or the present (gestures must stay readable). Leaning in (tap a
  module) still shows the module upright and square from any side; reach points stay in case coordinates, so Blind's arm lands on the same
  part on every screen. Known difference: our case leans back instead of lying flat, so Deaf sits at 60° rather than a full 90° (at 90° the module faces would be edge-on).
- A15 A role nobody has taken shows a dark "?" silhouette in the lobby (the real lobby hides unpicked roles the same way); the tag keeps the
  role name and "tap to take".
- X2a Settings → "Colour-blind letters": every named colour on a module face (cables, lamps, pads, sliders) also carries its initial
  (R B Y G W K P O). Never drawn for Blind. Manual colour chips already carry the colour name.
- Phone lobby: top row = rail + INVITE, code on the second row, dial raised; nothing overlaps at 390×844.
- Journeys: J27 (B14 seat layout per role + lean-in upright from the side), J28 (A15), J29 (X2a) in tests/e2e_new.py.

## v8 (2 Dec 2026): bare-screen HUD on desktop, Mute's binder
- B6a On a desktop (≥900×540) in 3D, Blind and Deaf get a bare screen like the real game: the van fills the whole window; the players +
  timer float at the top centre, the gesture strip and the chat log float top-left and never take clicks (`pointer-events:none`), the key
  hints sit bottom-left, and chat input + Gesture / 2D / sound / leave share one slim bar at the bottom. Phones, the 2D view and Mute
  (who needs room for the manual) keep the stacked layout.
- B11a Mute's open ring-binder (red cover, two white pages, three coloured rings) lies on the felt in front of the Mute monkey, so the
  others see who has the book. Reading is still done in the DOM book (known difference).
- Journey J30 (tests/e2e_new.py): at 1280×800 the 3D view covers ≥ 80 % of the window for Deaf, floating chat/gesture panels take no
  pointer events, a module tap still works under the floating chat log, Mute keeps the stacked layout, the binder is part of Mute's rig.
- GFX1a Software renderers (SwiftShader, llvmpipe) draw the 3D view at no more than ~0.48 megapixels (lower pixel ratio); `?hq=1` turns that off.

## v9 (2 Dec 2026): recorded CC0 sound, the binder in 3D, Indonesian + Chinese (William msg 33531 "yes implement everything")
- SND7 Effects and music are recorded clips now, all CC0 (Kenney Interface/Impact/Sci-fi Sounds + Music Jingles; "Joyful Jungle" by
  MintoDog on OpenGameArt, normal loop + climax loop under 30 s). Source file + URL per clip in CREDITS.md; nothing from the real game.
  sfx.js keeps the synth versions as the fallback until a clip is decoded (offline, decode failure). Module signals (Morse, piano,
  soundboard, alarms) stay synthesised because the puzzles need their pitch. Clips also end in ctx.destination (A1 role bus, Deaf muffled).
- B11b Mute's binder is a real prop: while a bomb is live the Mute monkey holds it up in both hands (lies on the felt otherwise), and every
  time Mute turns a page a loose page swings over the rings for everyone who can see Mute (pose packet field `pg`, a 0–63 counter, Mute only,
  never to Blind). Mute's own reading page is the ring-binder page in the DOM (punched holes + rings on the left, the new page swings in
  over the rings in 3D with a paper swish); phones (≤600 px) and reduced-motion get a flat page with a quick fade. Known difference: the
  text is not drawn into the 3D book (readability on phones), so Mute reads the binder page below the van view.
- I18N1 Settings → 🌐 Language: English (default), Bahasa Indonesia, 中文 (Simplified). Saved in bnr_settings.lang, `?lang=id|zh` overrides.
  I18N2 i18n.js translates the rendered DOM (MutationObserver: text nodes, placeholder/title/aria-label) from one dictionary
  (exact strings first, then patterns for numbered/listed strings); the English original is kept per node, so switching is instant and
  the game code stays English. I18N3 the manual pages are translated too (module names, rules, tables). I18N4 not translated: text drawn
  on the bomb's canvases (ENTER, digits, notes) and the logo. Translations are ours.
- Journeys J31 (SND7 clips decoded + routed, synth fallback), J32 (B11b pg counter over the net + binder held), J33 (I18N language switch,
  manual in zh) in tests/e2e_new.py.

## v10 (2 Dec 2026): relay, public rooms, host migration (William msg 33531, part B)
- NET3 (replaces the v4 text) TURN relay by default: before hosting/joining/browsing the page fetches short-lived iceServers from Metered's
  free tier (project "bombanana-replica", signed up 2 Dec 02:40 with the bot's own e-mail, no card; Metered documents this REST call for
  front-end use). 3 s timeout, cached 6 h per tab; when it fails the game stays STUN-only as before. `?turn=off` = STUN only (remembered),
  `?turn=on` = back to default, `?turn=turn:host:3478&turnuser=U&turnpass=P` = own server. Free tier quota is small (trial 500 MB); a
  data-channel game uses kilobytes, only voice (which is peer-to-peer audio) costs real relay traffic.
- MM1 Public rooms without a server of our own: ticking "List my room in Public rooms" before 🏠 Create also claims one of 12 well-known
  PeerJS ids (`bnnfr-pub-0…11`, first free one). 🌐 Public rooms connects to all 12 at once for 4.5 s; each listed room answers with its
  card (code, host name, players n/3, level, open = lobby and not full) and hangs up. ⚡ Quick join joins the first open room or says
  there is none. Max 12 listed rooms at once; a listing disappears with the host tab. Translated (I18N).
- NET5 Host migration: every 2 s the host sends each client a snapshot (lobby, bomb state, players, successor order = clients by join
  order). When the host's link dies, the first successor claims the room's PeerJS id itself (retries 6× 1.5 s while the old id is freed),
  rebuilds the host from the snapshot (bomb keeps running from the snapshot time) and shows "👑 you are the new host"; the other clients'
  NET1 reconnect loop finds the room again under the same code with their old ids, so they keep their roles. Players who don't come back
  within 20 s count as dropped (NET2). The old host is out of the room (its seat is kept 45 s like any dropped player). Public listing
  is not carried over.
- J34 (e2e_new.py) MM1: browser A hosts a listed room, browser B's 🌐 list shows A's code and ⚡ Quick join puts B in A's lobby.
- J35 (e2e_new.py) NET5: host + 2 clients start a bomb; the host tab closes; client 1 becomes host (same code, phase play, roles kept)
  and client 2 is reconnected to it with its old role.
- J36 NET3: the Metered endpoint answers with turn: URLs and a relay-only RTCPeerConnection gathers a relay candidate (skipped offline).

### v10 UI1 – no overlapping HUD (William, 2 Dec 03:01, msg 33731)
- UI1a The INTERACT / ZOOM / EMOTE legend sits in the slim bar under the 3D view (next to ⟲ flip), never over modules or monkeys; hidden on touch / narrow screens and by Settings → hints.
- UI1b Desktop 3D HUD: no empty placeholder boxes ("Gestures show up here", "Chat is empty") over the scene; the floating chat log and gesture strip appear with a new line and fade out 15 s later. Deaf's "others sound muffled" note moves into the chat input placeholder (desktop).
- UI1c With 5+ allowed strikes the HUD shows "✖ n/max" instead of a row of crosses, so it never runs out of the timer card.
- UI1d Solo test: the player chips name the role (🙈 Blind, 🙊 Mute, 🙉 Deaf · you); only the viewed role says "you".
- UI1e 2D board scales so every module fits on screen (cells ≥150 px), otherwise it scrolls (phones).
- UI1f Deaf sees Blind's hand as a dashed ring + small glove at its edge, so the part's label stays readable.
- UI1g The NO PEELING poster hangs on the windscreen, clear of the floating HUD and the curtains, from every seat.
- UI1h Desktop Mute: van cam and manual side by side.
- NET5a The host beats every 2 s; a client that hears nothing for 12 s treats the host as gone (a closed tab can leave the WebRTC channel "open" for 30 s+), so host migration starts.
- G1 textured monkeys stay opt-in (?skin=fur): role props float above the textured heads and the gloves don't sit on its hands yet.
- Every release: tests/… plus /work/bombanana_research/shot_eye.py (desktop + 390x844, every view, crops) and LOOK at each shot.

## Full 3D (FD) – plan approved 2 Dec 2026 (sean msgs 33818/33824/33825, William msg 33820 "ok full 3d", Parvez msg 33821)
Goal: you sit in the van and everything in play is an object in the world; no flat page around the canvas. Research + sources:
/work/bombanana_research/RESEARCH_3D.md. Rules that hold for every release: original or CC0 art only (licence noted in CREDITS.md), the
Blind/Deaf/Mute sense rules stay, the 2D view stays as the fallback (auto on software renderers / no WebGL, Settings → view, 🟦 button),
never ship a state worse than the last release, a thing that is not good enough stays behind a flag.
Hosting (sean 33824): GitHub Pages is static (site ≤ 1 GB, ~100 GB/month soft), signalling = free PeerJS cloud, relay = free Metered
tier, no server of our own. None of it blocks full 3D; it sets an asset budget: first load ≤ 8 MB, repo assets ≤ 40 MB, art stays
procedural + a few compressed CC0 textures/models. Anything that needs a new account (Cloudflare Pages, own PeerServer) needs William's OK.
Look (sean 33825 "not a low poly copy"): smooth normals, rounded/bevelled shapes, PBR CC0 textures, environment light, soft shadows (v13).

| release | what ships | acceptance checks |
|---|---|---|
| v11 | DG in-world HUD (below) | J38–J42; eye check: no flat panel left for Blind/Deaf on desktop + phone |
| v12 | BK Mute in the van: the manual is a 3D binder on the table, pages = real DOM laid on the book with CSS3D (crisp, translated), tap = lean in, tabs/arrows/swipe = flip, kitchen timer prop shows Mute's time, phone Mute = same scene; dock buttons start moving onto props (radio = sound, door sign = leave) | page text ≥ 14 px tall when leaned in on 390×844; page flip changes the DOM page and the 3D loose page; Mute never sees the bomb; i18n zh page readable; tests for lean in/out by touch |
| v13 | ART not low-poly (sean 33825; Parvez 33860: no ray tracing, but good graphics): RoundedBox/lathe shapes with bevels and small details, CC0 PBR texture sets (felt, wood, metal, leather, fabric, fur), RoomEnvironment light + reflections, one tuned soft shadow + contact shadows, emissive screens, optional bloom/vignette on real GPUs, skinned CC0 monkey fixed (props on head bone, gloves on hand bones, glove fingers for numbers) and on by default on real GPUs, FBX → GLB, lighter phone tier | draw calls ≤ 150 at the seat (renderer.info test); first load ≤ 8 MB; eye check side by side with v10; the bot judges the look itself from full-quality software-rendered shots (`?hq=1&shadows=1`; William msg 33864: without ray tracing the software renderer draws the same picture, only slower); only the frame rate on a real phone needs a human; `?skin=classic` and the software tier still work |
| v14 (live, see v14 below) | FEEL + PERF: merge static van meshes (draw calls ≤ 150, moved from v13), pressed caps sink, strike = LCD flash + camera kick, solve = LED pop + puff, last 30 s LCD pulse, adaptive quality (pixel ratio → shadows → env), remaining dock buttons as props, final eye pass | 30 fps on a mid phone (manual check by a human), no test slower than today, all suites + eye list "none found" |

### v11 DG – in-world HUD (this release)
- DG1 In 3D, Blind and Deaf get the bare scene on EVERY screen size (class `dg` on #game): the canvas fills the window on desktop and
  phone; the top card (chips, timer, level name), the gesture strip and the chat log are not shown. Settings → "Classic HUD"
  (`bnr_settings.hud='classic'`, `?hud=classic|world`) brings the v10 layout back. Mute kept the v10 layout until v12 (now: BK below; Classic HUD keeps it);
  it gets the DG3 name plates in its van cam, but no bubbles (they would cover the monkeys in the small view). The 2D view always uses the classic layout.
- DG2 Time and strikes live on the case: the lid LCD (also shows the level name under the X row; Blind's LCD stays blank), plus a small
  green "bay clock" strip above every module (mm:ss and ✖n/max), so you can still read the time when you lean in. Not drawn for Blind.
- DG3 Name plates: each monkey carries a plate above its head (role emoji + player name; green border while that player talks on voice).
  Solo: the role names. Hidden for Blind (as the emoji tags were).
- DG4 Speech bubbles: a chat line pops up as a bubble over the speaker's monkey for 3.5–9 s (longer text = longer). Deaf sees a scribble
  bubble instead of words (R3), the alarm hazard scribbles everyone's. Bubbles keep one size on screen, start with the speaker's emoji and are pinned to
  the screen edge when the speaker is out of view; leaned in on a wide screen they sit in the side gutters, on phone-sized views
  (where the case fills the screen) along the top edge, so they never sit on the module you work on. Your own line shows for 2 s
  bottom-left (wide screens) or bottom-centre (portrait phones).
  Blind: white-on-black bubble with the speaker's name (the stand-in for hearing). System lines become toasts.
- DG5 Controls: a small dock of round icon buttons (🖐 gesture, ✋ feel, 💬 chat, 🟦 2D, 🎙, 🔊, ✖) bottom-right in a row; on a portrait
  phone a column on the right edge. 💬 / T / Enter opens the chat line, Esc or sending closes it. ⟲ flip / 🔍 all float bottom-left with
  the key legend; the look pad sits above them on the left on phones. Solo "view as" is a small pill at the top.
  Leaned in on a phone-sized screen (≤699 px wide or ≤540 px high) the dock keeps only gesture / feel / chat / mic and the legend
  goes, so no control sits on the module you work on; lean back for 2D / sound / leave.
- DG6 Tests read `Bomb3D.hud.state()` (plates, bubbles with their on-screen box, clock text, bay count).
- Journeys (tests/e2e_new.py v11(), desktop + 390×844): J38 DG1 full-window canvas + nothing flat, case + LCD in view; J39 DG2 LCD/bay clock text follows the
  timer and strikes, absent for Blind; J40 DG3 plates carry names, hidden for Blind; J41 DG4 chat → bubble over the speaker, scribble for
  Deaf (online: e2e.py J4), pinned inside the screen when leaned in, gone after its time; J42 DG5 dock buttons clickable, chat opens with 💬 and T, a module
  tap still works; classic HUD setting restores the v10 layout.
### v12 BK – Mute's 3D book (this release)
- BK1 In 3D with the world HUD, Mute gets the same bare full-screen van as Blind/Deaf (#game `dg mbook`): no flat manual page, no ~70 px
  van strip (also on landscape phones). An open red ring binder is held at the bottom of the view; the others and the wrapped present are
  above it. Mute never sees the bomb. The book is held: it follows Mute's real camera (seat head), not the overview target.
  The right page is the real manual DOM (manualHTML) laid on the 3D page with three.js r170 CSS3DRenderer (vendor/CSS3DRenderer.js, MIT):
  crisp, translated by i18n, scrollable. The left page is a canvas texture (cover sheet). Name plates + speech bubbles like Blind/Deaf.
- BK2 Tap/touch the book = lean in: the book comes up so the right page fills the free part of the screen at 1:1 CSS pixels (text ≥ 14 px
  on 1280×800, 390×844, 844×390). The first tap only lifts the book (never flips). Tap beside the page, ↩ on the page or Esc = lean back.
  Leaned in: bubbles sit in the side gutters (wide) or the top strip (portrait), the gesture pad hides, no control covers the page.
- BK3 Flip: the tabs on the page, ←/→ (PageUp/PageDown) or a horizontal swipe on the page while leaned in; no wrap at the ends. Every flip
  swings a loose 3D page over the rings and bumps the pose counter `pg` (the others see the binder flip). Every manual page is reachable.
- BK4 Kitchen timer: a clip-on timer on the left page and the page header show Mute's time and strikes (✖n/max).
- BK5 Props: tapping the van radio = sound on/off (same as 🔊); the green EXIT sign on the front wall = leave (asks first).
- BK6 Settings → Classic HUD, `?hud=classic` or Mute's 🟦 2D button give the v10 page (van cam + flat manual) back. A re-render (strike,
  state update) never moves the leaned-in page.
- BK7 zh: the page in the book is Chinese and readable when leaned in on 390×844.
- Journeys (tests/e2e_new.py v12(), `--only-v12`; 1280×800, 390×844 touch, 844×390 touch): J43 BK1, J44 BK2 (corner check: every corner
  of the leaned-in page reaches the page), J45 BK3 (key/swipe/tab, all pages), J46 BK4 (+ strike keeps the page), J47 BK5, J48 BK7,
  J49 bubbles never under the page, J50 BK6.

### v13 AR – the look (this release; William "continue" 2 Dec 13:34, msg 34144)
- AR1 Not low-poly: every scene file builds its shapes through three_hi.js, which re-exports three.js r170 but bevels every box
  (RoundedBoxGeometry addon, MIT; radius 22 % of the thinnest side, ≤ 0.07) and gives round shapes enough segments for smooth shading
  (cylinders/cones ≥ 24–32 sides, spheres ≥ 24×16, icosahedra detail ≥ 4, tori ≥ 12×32, capsules 4×12). Materials use smooth shading. `?lowpoly=1`
  gives the v12 shapes + flat shading + v12 light (comparison shots, a way back if a device chokes).
- AR2 CC0 texture sets (Poly Haven, CC0; files + sources in CREDITS.md), 512² JPEG, ≤ 0.5 MB together: felt (table, curtains, gloves,
  lining, present), wood (table rim/leg, dresser, banana box), leather (binder cover, seat back, cushions, case handle, ribbon, role
  bands), scuffed metal roughness (case shell), fur normal (monkeys), rubber tiles (floor), ribbed panel normal (van walls/roof).
  Colours stay ours (maps are normal/roughness; wood and floor also colour). Chrome fittings reflect the room.
- AR3 Soft room light: RoomEnvironment (three.js addon, MIT) prefiltered once with PMREM = image-based light + reflections, no HDR
  download, no ray tracing; hemisphere/sun dimmed so colours don't wash out; the outage (E6) dims the env light too. `?env=0` = no env.
- AR4 Shadows: one sun shadow with a tighter frustum (±7) and 2048² map on real GPUs (soft PCF), plus contact shadows for every tier
  (soft blobs under the case on the felt and under the stools on the floor; the binder's pages cast a soft shadow on the cover).
- AR5 Monkeys rebuilt in more detail (our own model; no CC0 high-detail monkey exists): smooth pear-shaped lathe body, round shoulder +
  elbow joints, puffy gloves with a rolled cuff and capsule fingers (same pivots, so number gestures still read), brows, nostrils and a
  smile crease, fur normal map. Role marks (blindfold, X tape, headphones) as before. The skinned FBX model stays opt-in (?skin=fur).
- AR6 Mute's binder: bevelled leather-grain cover, round spine, paper stacks under both pages, page contact shadow on the cover.
- AR7 Budgets: first load ≤ 8 MB; draw calls at the seat no more than v12 (v12: 204; v13: 212–222, J51 allows ≤ 230). The FD ≤ 150
  target needs the static van meshes merged by material: moved to v14 (perf); the software tier (2D fallback, ≤0.48 MP), the
  classic HUD and `?skin=classic` keep working. Frame rate on SwiftShader is reported; real-phone fps needs a human.
  Software renderers (SwiftShader/llvmpipe) keep the v12 shapes/light (the env-lit look runs at ~0.3 fps there) unless `?art=1`;
  look shots use `?hq=1&art=1&shadows=1`, layout/overlap shots `?hq=1`.
- Journeys: J51 (e2e_new.py `--only-v13`, with `?art=1`): seat view on 1280×800 and 390×844 renders with env light on, beveled boxes present,
  textures loaded (no 404), draw calls ≤ 150, `?lowpoly=1` still renders; plus every earlier suite.

### v14 FL/PF/QA/PR – feel + perf (this release; sean "continue" 2 Dec 15:08, msg 34174)
- PF1 Fewer draw calls: `Bomb3D.mergeStatic(root, skip, local)` merges static meshes per material KEY (type, textures, roughness, metalness,
  emissive, side…; colour moves into vertex colours) with three.js BufferGeometryUtils (MIT). Van: everything except props, loose things,
  glowing screens, the table and parts marked `userData.dyn` (lamp, curtains, TV noise, fridge door). Stools, case parts and the 12 frames /
  blank plates (`frameGroup`, rebuilt in setBomb) are merged too; monkeys merge siblings per joint (`local`), the talking muzzle stays alone.
  Blind outlines: all merged edges of one parent become ONE LineSegments (lone static meshes hand their edges over too). `?merge=0` = off.
  Budget: seat view ≤ 150 draw calls for Deaf and Mute (v13: 212–222 → v14: 124–129); Blind (outlines on) ≤ 230 (v13: 250–267 → 157–204).
- FL1 Press: a Blind tap that sends an action makes the face dip (scale 0.965 + 18 % darker) with a dimple ring closing in at the finger, 0.26 s.
  (A real z-sink is impossible: the face sits 0.007 in front of its frame box.)
- FL2 Strike: camera kick (≤ 0.09 units, 0.42 s; not for Mute so the held book stays put), the case jolt (v10) and the lid LCD flashes red 3× in 0.7 s.
- FL3 Solve: the face pops (+7 %), a green ring bursts out and 26 banana-yellow sparks fly off (ONE Points draw call), cleaned up after 0.95 s;
  `SFX.burst()` = synth noise + rising tones (same SFX.tone/noise path → ctx.destination). White for Blind. Mute never sees it (bomb hidden).
- FL4 Last 30 s: the lid LCD pulses (1 Hz, 2 Hz under 10 s), never for Blind or in an outage; the view renders at ~15 fps meanwhile.
- QA Automatic quality: tiers 0 full (pixel ratio ≤ 2, shadows, env light), 1 pixel ratio ≤ 1.25, 2 + no shadows (≤ 1), 3 + no env light (v12
  light) and pixel ratio ≤ 0.75. Auto: after 3 s, if drawn frames run under 26 fps (median of the rAF gaps that follow a render, ≥ 2 s window)
  it steps ONE tier down, at most every 4 s, never back up. `?quality=high|mid|low|auto` or bnr_settings.quality; software renderers keep
  their GFX1a tier unless ?quality is given. `Bomb3D.Q` = {tier, auto, fps, steps} for tests. The 2D view stays the fallback.
- PR1 Props: the walkie-talkie on the dresser (next to the radio) = 🎙 mic on/off; the TV = 🟦 2D view. Dock buttons stay as well.
- Journeys (tests/e2e_new.py v14(), `--only-v14`): J52 PF1 (Deaf + Mute ≤ 150, desktop + phone, `?art=1`), J55 (Blind ≤ 230, merged meshes
  carry outlines), J53 FL1–FL4 + PR1, J54 QA (?quality=low/high, auto steps down on SwiftShader). J51's draw-call check is now ≤ 150.
- Not in v14: bloom/tone mapping (module-face canvases would need toneMapped:false everywhere first), ?skin=fur props on bones,
  a Settings switch for quality (URL/localStorage only), real-phone fps (needs a human).

- Known differences after v11: Mute's manual is still a DOM book (v12); dock buttons are icons, not props yet (v12/v14); models are
  still the v10 shapes (v13).
