# BOMBANANA handoff — Full 3D, after job 4 (v14 feel + perf, 2 Dec 2026 15:08–17:05)

## Release state of v14
- LIVE: v14 (`?v=v14`, main fd24a46) since 16:09. First load ≈ 3.85 MB (v13 3.82 MB + BufferGeometryUtils 32 KB).
- Local (127.0.0.1:8797): new 200/203 (J51 x2 = old "rounded > 40" count, merged meshes are no longer RoundedBoxGeometry → check now counts
  merged parts too, --only-v13 then 9/9; J36 relay), solo 65/65, online 51/52 → 51/52 → 52/52 (J4 R5 hover relay twice; a solo pick
  at the same point works on v14 and v12, so it is the known 3-browser timing flake), touch ALL OK, avatars 40/40, --only-v14 15/15, core 32/32.
- LIVE suites (16:09–16:25): new 202/203 (only J36 relay; incl. J51 9/9 and J52–J55 15/15), solo 65/65, online 52/52 first run, touch ALL OK, avatars 40/40.
- Eye check: /work/bn_eye/v14L (layout `?hq=1 --land`, 42 shots), /work/bn_eye/v14F (full look + solve burst), sheet /work/bn_eye/v14_sheet.jpg
  (v13 vs v14 look + burst + walkie-talkie). Nothing new; every overlap found is a known v11–v13 one (listed in the result).
- Not done in v14 (→ next): bloom/tone mapping, ?skin=fur props/gloves on bones, a Settings switch for quality, chat as a prop,
  phone table "YELLO W" split in body cells (pre-existing), first-gesture/first-lean stalls on a real phone (needs a human), real-phone fps.

## v14 (job 4): FL/PF/QA/PR — see SPEC "v14"
- view3d.js: mergeStatic()/matKey() (PF1; vendor/BufferGeometryUtils.js, MIT), slotShown/press/strikeFx/solveFx/feelStep/pulsing (FL1–FL4),
  prFor/qualityInit/setQuality/qualityTick (QA, `Bomb3D.Q`), timer() keeps `tleft`. van.js: `userData.dyn` on lamp/curtains/TV screen/fridge
  door (never merged), walkie-talkie prop + TV prop (PR1). avatars3d.js: per-joint merge at the end of build(). board.js: press on tap,
  strikeFx → Bomb3D.strikeFx, solveFx. app.js: 'solve' fx → Board.solveFx; onProp walkie/tv. sfx.js: SFX.burst().
- Draw calls at the seat (?art=1, SwiftShader): Deaf 222 → 124 (desktop) / 212 → 129 (phone); Mute 190 → 124 / 173 → 126; Blind 250 → 157–204.
  Probe: /work/.tmp/v14probe.py ['?art=1'] deaf mute blind (prints calls + objects per owner).
- LESSONS: V.mat() makes a NEW material per call, so merging by material uuid saved almost nothing (van 115 → 95 objects); merging by a
  material key with colours as vertex colours did it (→ 56). Blind doubles calls (one LineSegments per mesh): collect all edges of a parent
  into one LineSegments. A face can't sink in z: its frame box is 0.007 behind it (it vanished) → scale + ring instead (no colour change: overlapping presses or an outage would leave it dark).
  The idle loop still renders every 100 ms, so "fps" must be measured from rAF gaps right after a render, not from the render count.
  Importing tests/e2e_new.py runs its main (no __main__ guard): probes exec only the helper head (see v14probe.py).
  fx durations advance per drawn frame (dt capped 0.1 s), so on a 1–4 fps software render a 0.26 s press takes seconds: tests wait for state.

# BOMBANANA handoff — Full 3D, after job 3 (v13 the look, 2 Dec 2026 13:35–15:30)

## Release state of v13
- LIVE: v13b (`?v=v13b`, main d5a2545) since 14:57. v13 (3aeb03d) went live 14:28; v13b = light monkey segments on software renderers.
- Local: new 187/188 (only J36 relay from this datacenter), solo 65/65, online 47/52 (PeerJS "ID is taken") → 51/52 (R5) → 52/52 after the
  R5 wait; after v13b: online 52/52 first run, avatars 40/40, solo 65/65, touch ALL OK, --only-v12 51/51, --only-v13 9/9; core 32/32.
- Live v13: new 187/188 (J36), solo 65/65, online 51/52 (R5, before v13b), touch ALL OK, avatars 40/40. Live v13b: online 52/52 first run, avatars 40/40, --only-v13 9/9. First load 3.82 MB (71 files; music 2 MB, three 0.7 MB, textures 0.48 MB).
- Eye check: /work/bn_eye/v13L (layout, `?hq=1 --land`), /work/bn_eye/v13A (look, `?hq=1&art=1&shadows=1`), before = /work/bn_eye/v13before;
  sheet /work/bn_eye/v13_before_after.jpg.
- Not done in v13 (→ v14): draw calls ≤ 150 (merge static van meshes), skinned CC0 monkey on bones (stays opt-in ?skin=fur), tone
  mapping/bloom (would change module-face colours unless every canvas material sets toneMapped:false), adaptive quality on real GPUs.

## v13 (job 3): AR the look — see SPEC "v13 AR"
- three_hi.js: re-exports three r170 but bevels every BoxGeometry (vendor/RoundedBoxGeometry.js, MIT; r = 22 % of the thinnest side
  ≤ 0.07, 1 segment, 2 for boxes > 0.5) and raises segment counts of cylinders/cones/spheres/icosahedra/tori/capsules. view3d, van (via
  the THREE param), briefcase, avatars3d, book3d, hud3d import THREE from it (`./three_hi.js?v=…`; the vendor file stays unversioned).
- view3d.js: RoomEnvironment (vendor, MIT) → PMREM → scene.environment (0.42); hemi/sun dimmed when env is on; `V.mat(c,{tex,rep})` +
  `V.dress(material,name,rep)` attach CC0 texture sets from assets/tex (TEX table: felt, wood, leather, metal, fur, rubber, ribs);
  `V.blob(w,d,op)` = soft contact-shadow plane (case on the felt, every stool on the floor). Sun shadow: 2048², frustum ±7, radius 4.
- van.js: `o.env` → warm SpotLight pool from the hanging lamp, weaker point lamp + fill. Textured walls/roof/floor/table/dresser/seats.
- avatars3d.js: lathe pear body (A.bodyGeo), shoulder/elbow spheres, puffy glove + cuff torus, capsule fingers (same pivots), brows,
  nostrils, smile crease; fur normal map. book3d.js: leather cover, round spine, 3-sheet paper stacks, page contact shadow (shadowTex).
- hud3d.js: Mute at the seat: a bubble overlapping the book page is lifted above it, else moved beside it (v12 leftover).
- style.css: phone book table headers 12 px (YELLOW / "cables \ light" whole), portrait-phone Mute 🎥 chip beside the look pad.
- LESSON (perf): on SwiftShader the env-lit PBR look runs at ~0.3 fps (env map sampling per pixel is the cost: env=0 → 1.7 fps; v12 6.7
  fps). So software renderers keep the v12 shapes/light unless `?art=1` (three_hi.js detects the renderer itself). Tests run the soft
  tier; J51 runs `?art=1`. Look shots: `shot_eye.py <url> <dir> '?hq=1&art=1&shadows=1'` (slow: bubbles expire before the shot, so
  judge bubble overlaps from the `?hq=1` run). Triangles: first cut 120 k (capsules 8×20 = 1.6 k each!) → 69 k after trimming.
- LESSON (tests): the first v13 build gave the soft tier 48 k triangles (monkey lathe/joints/capsules kept their high segment counts)
  and the online J4 R5 hover relay then missed its 0.9 s window in 3 of 4 runs. avatars3d.js now uses `sg(hi,lo)` (low counts when
  THREE.LOWPOLY) → soft tier 14 k triangles, ~13 fps; J4 R5 also waits for the relay (≤ 6 s) instead of a fixed 0.9 s.
- Draw calls at the seat were already 204 in v12 (216 now), above the SPEC ≤150 target: merging static van meshes by material moved to v14.

# (older) BOMBANANA handoff — Full 3D, after job 2 (v12, 2 Dec 2026 11:31–13:50; cut off 11:53 by account usage, resumed 11:54)

## v12 (job 2): BK Mute's 3D book — see SPEC "v12 BK"
- New file book3d.js (`Bomb3D.book` / `window.Book3D`): red ring binder held at the bottom of Mute's full-screen view; right page = the real
  manual DOM (manualHTML) placed with vendor/CSS3DRenderer.js (three r170, MIT, import fixed to ./three.module.min.js) in a `.bk3layer`
  over the canvas; left page = canvas texture (MeshBasic so it matches the DOM page's brightness) with a clip-on kitchen timer.
  Hooks V.frame (update + renderCss after each WebGL render), V.tap (first tap on the book = lean, tap elsewhere while leaned = lean back),
  V.resize, Avatars3D.busy/turnPage. `state()` for tests. setLean(v), flip(d), show(on).
- The book pose is computed in CAMERA space (`lp`/`lq`, then composed with V.camera.matrixWorld each frame). LESSON: Mute's real camera is
  the seat head (≈0.85 world units in front of V.tcam), so a pose built from tcam/tlook put the book off the bottom of a phone screen.
- app.js: muteBook() (world HUD + 3D possible + pref not 2D) → `#game.dg.mbook`, manual rendered into Book3D.body (manualBox()); Classic HUD,
  `?hud=classic` and 🟦 2D give the v10 page back; hudSync re-renders when that choice flips. Mute gets bubbles (hudChat uses hudDg()).
  Bomb3D.onProp: radio = 🔊 toggle, EXIT sign = ✖ leave (confirm). van.js: radio.userData.radio, new EXIT sign on the front wall.
- LESSON (strike bug): renderGame resets #game.className; Book3D.show() measured the box before `dg` was back (378×250 instead of
  390×844) and kept that size; also board.js onFocus(-1) (called by overview() in every resize) removed `lean`. Fixes: add `dg`/`lean`
  before show(), update() re-checks V.size() every frame, onFocus keeps `lean` while the book is leaned. J46 now checks a strike.
- Wide manual tables overflowed the 310 px phone page and could not be scrolled (sideways swipe = flip): tables are fixed-layout 100 %
  width with wrapping cells; J45 checks scrollWidth on every page.
- hud3d.js stack(): bubbles that overlap — at the seat older ones move below the newest; leaned in (module or book) the older one fades
  out in 0.4 s instead (no room below the top strip without covering the page/module).
- SwiftShader: the first lean-in stalls rAF for ~1–2.5 s once (warm-up; the Blind view also stalls ~2 s at game start), then ~55 fps.
  Tests wait for conditions; real-phone fps still needs a human.
- Tests: e2e_new.py v12() = J43–J50 on 1280×800, 390×844 (touch), 844×390 (touch) + zh; `--only-v12`. e2e.py J3 leans in before tapping a
  tab; e2e_avatars J16 accepts the full-screen book view. shot_eye.py now adds `<tag>_mutelean.png` / `_muteflip.png` (backup shot_eye.v11.bak).

## Release state of v12
- LIVE: v12b (`?v=v12b`, e85e016) since 13:30: phone tables in the book use fixed layout + 14 px + a 15 % first column (GREEN/WHITE stay whole, YELLOW and the first header still split on 390 px). Live after v12b: --only-v12 51/51, touch ALL OK. v12 (df4a836) went live 13:08.
- Local (127.0.0.1:8796, final code): new 178/179 (only J36 = Metered relay from this datacenter), solo 65/65, online 52/52, touch ALL OK,
  avatars 40/40, core 32/32. Fixed on the way: J32/J8/J4-DG4 expectations (Mute now has bubbles, no flat strip, book flip = fade + 3D page);
  J12 now waits for the whole 👍 pose (fingers too); J4 R5 waits for Blind's camera to settle before picking the hover point (the Mute
  host's first book frame is slow on SwiftShader; it failed 3/3 before, main passed). LESSON: I edited served files while a chain ran
  once (12:27) and had to throw that run away — keep edits for a second worktree.
- Live suites (13:08–13:19): new 178/179 (J36), solo 65/65, online 52/52 first run, touch ALL OK, avatars 40/40.
- Eye check: /work/bn_eye/v12a (local, before the fixes) and /work/bn_eye/v12live; sheet script eye_sheet_v12.sh.
- Known v12 limits: the binder is boxy and flat (v13 look); at the seat a bubble can cover part of the page header for a few seconds on
  wide screens; on phones the seat-view page is small (tap to read); the others still see only the small binder prop in Mute's hands.

## Next jobs
1. v13 ART (see SPEC row): not low-poly, CC0 PBR, soft light/shadows, no ray tracing; judge with `?hq=1&shadows=1` shots yourself.
2. v14 FEEL + PERF (incl. remaining dock buttons as props, first-gesture stall, first lean-in stall on weak devices).

## Earlier: job 1 (v11, 09:25–11:15)

Read first: SPEC.md section "Full 3D (FD)" (plan v11–v14 with acceptance checks) and /work/bombanana_research/RESEARCH_3D.md
(sources; no need to redo the research). Skill: bombanana-game.

## Who decided what (2 Dec, 🤖 Sekre topic)
- sean 33818 asked for full 3D; William 33820 "ok full 3d… take your time"; Parvez 33821 "i approve".
- sean 33824: replace every flat element, look at hosting limits. sean 33825: models must not be a low-poly copy.
- Parvez 33847 asked for ray tracing, then 33860 "sure no ray tracing but can you make the graphics good" → ray tracing is OUT.
- sean 33855: summarise the plan, consult the managers, give status updates → plan posted as msg 33856 (edit THAT message for status,
  no new posts). William 33859 "ok plan".
- William 33864: without ray tracing the bot can judge the look itself from software renders (`?hq=1&shadows=1`). Only frame rate
  on real phones needs a human.

## v11 (this job): DG in-world HUD — see SPEC "v11 DG"
- New file hud3d.js (`Bomb3D.hud`): bay clocks above every module, name plates (reuses each monkey's tag sprite), speech bubbles
  (screen-constant size, pinned to the edge when the speaker is out of view / you lean in, scribble for Deaf + alarm, own line at the
  bottom), `state()` for tests. Hooks itself into Bomb3D.init/timer/frame; app.js calls `hud.setInfo()` in hudSync() and `hud.say()` in hudChat().
- app.js: hudWorld()/hudDg()/hudSync()/chatOpen()/dockIcons(); class `dg` on #game = bare scene (Blind + Deaf, every screen size);
  `chatopen` = chat line shown; T/Enter/💬 open it, Esc/send close it. BN.chatOpen(v) for tests.
- style.css (end of file): `#game.dg …` dock, chat line, solobar pill, b3ui float; portrait-phone column.
- view3d.js resize(): aspect < 0.75 widens the lens (max 76°) instead of backing the camera out of the van.
- briefcase.js: LCD shows the level name under the X row (`Bomb3D.lcdLabel`).
- screens.js: Settings → "Classic HUD"; `?hud=classic|world`.
- tests: e2e_new.py v11() = J38–J42 (desktop + 390×844), `--only-v11` runs just these; v8()/ui1() now force the classic HUD;
  e2e.py opens the chat line with BN.chatOpen(true) before typing and checks the bubbles online (J4 DG4).
- /work/bombanana_research/shot_eye.py: settle() + bubbles() before shots, chat-open shot, `--land` adds 844×390.

## Release state of v11
- LIVE: main d4e30a7 = v11b (`?v=v11b`), pushed 2 Dec 10:55. v11 (4f41fdc) went live 10:35; v11b followed 20 min later because a
  post-release check (`document.elementFromPoint` at the corners of the leaned-in module, /work/.tmp/dbg11c.py) showed the icon dock
  covering the bottom-right corner of the module on phone-sized screens. Fix: `#game.dg.lean` hides leave/2D/sound and the legend
  there. J42 now checks the corners on desktop and phone. LESSON: screenshots did not show this (the dock looked "beside" the module);
  run the corner check for every new floating control.
- Live suites for v11 (10:36–10:51): new 125/126 (J36), solo 65/65, touch OK, avatars 40/40, online 47/52 → 51/52 → 52/52 over three
  runs (PeerJS "ID is taken" reconnects in run 1, a 0.9 s hover-relay timing miss in run 2; local runs were 52/52 twice).
- Suites on 127.0.0.1:8795 (final code, 10:18–10:29): new 125/126 (only J36 = Metered relay candidate from this datacenter, the
  known network flake), solo 65/65, online 52/52, touch ALL OK, avatars 40/40, core 32/32.
- Eye check: /work/bn_eye/v11e (desktop 1280×800, phone 390×844, landscape 844×390 with `--land`). Found and fixed on the way:
  camera outside the van on tall phones, bubbles over modules on phone-sized views, own-line bubble on the case, bubbles covering
  the monkeys in Mute's van cam, ghost bubbles after a solo view switch, solo pill on the zoomed module (short landscape), oval Gesture button.
- Mute gets NO bubbles in v11 (hudChat returns for Mute); it keeps the chat log. Re-enable when Mute is full-screen (v12).
- First gesture after the wheel closes stalls ~1.5 s on SwiftShader (v10 too; not shader compile: renderer.compile() pre-warm did
  not help). Look at it in v14 on a real device; e2e_new C7a retries the gesture once.
- For v12: three r170 CSS3DRenderer.js is already downloaded to /work/bombanana_research/proto/v12/ (MIT; change its
  `from 'three'` import to './three.module.min.js' when vendoring).

## Next jobs (order approved by William)
1. v12 BK — Mute in the van. Design (RESEARCH_3D §1): vendor three.js r170 `examples/jsm/renderers/CSS3DRenderer.js` (MIT; fix its
   import path to ./three.module.min.js like vendor/FBXLoader.js), lay the existing manual DOM page (manualHTML) on a 3D binder that
   lies on the felt in front of the Mute seat; CSS3D layer above the canvas with pointer events only on the page; WebGL binder shows
   a plain page when not leaned in; tap = focus pose (reuse focusOn pattern: target along the page normal), tabs/arrows/swipe flip
   (Avatars3D.turnPage() already animates the loose page + pose `pg`); own gesture → page fades to 35 %. Kitchen-timer prop next to
   the book carries Mute's time (bay-clock texture can be reused: hud3d clockTex). Then `dg` for Mute too and remove the stacked page.
   Start moving dock buttons onto props: van.js already has `props` + `interact()` (radio, banana box): radio = sound toggle.
2. v13 ART — not low-poly, good graphics, NO ray tracing (see SPEC row). Judge with `?hq=1&shadows=1` shots yourself.
3. v14 FEEL + PERF.
Leftovers from v10 HANDOFF: skinned monkey props/gloves on bones (now part of v13); MAYDAY tables + 2-player variant only if asked.

## Known v11 limits (not bugs)
- Pre-existing, untouched (v10 had them too): on a LANDSCAPE phone Mute's stacked page leaves the van cam ~70 px high and the
  classic 2D board is squeezed; both go away when Mute is full-screen (v12) — check `--land` shots then.
- Mute still has the v10 page layout (gets plates + bubbles in the van cam).
- Bubbles and the own-line bubble can cover part of a neighbouring module for 2–9 s (never the leaned-in module on wide screens).
- Solo "view as" pill sits at the top on phones (bubbles keep 58 px clear of it).
