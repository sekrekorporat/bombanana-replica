# BOMBANANA handoff — Full 3D, after job 1 (2 Dec 2026, 09:25–11:15)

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
