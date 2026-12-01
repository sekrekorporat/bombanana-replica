# BOMBANANA handoff — job paused 2 Dec 03:03 for William's deploy (msg 33731)

## Live
- v9 is LIVE on main (merge 53d2867 + 8ed6692, Pages shows ?v=v9 at 03:03): recorded CC0 sound (CREDITS.md), Mute's 3D binder +
  page flip, Indonesian + Chinese. Suites on 127.0.0.1:8790 (loaded machine, re-runs): solo 65/65, online 51/51, touch 9/9,
  avatars 40/40, new 73/74 (C7a own-hand timing flake; passed in the first run; wait raised 2 s -> 6 s in 8ed6692).
- NOT done yet for v9: re-run suites against the LIVE URL.

## v10 WIP (branch v10, worktree /work/bombanana_v10, served on 127.0.0.1:8791; NOT pushed to main)
Done in code (untested by suites):
- NET3 Metered TURN by default (net.js loadRelay; free account sekrekorporat@gmail.com, project bombanana-replica, free trial
  500 MB, no card; password in ~/.secrets_bn/metered_pw, API key ~/.secrets_bn/metered_apikey — the key is meant for front-end
  use per Metered docs and is in net.js TURN_API). curl of the endpoint returned 5 iceServers with CORS *.
- MM1 public rooms: menu 🌐 Public rooms / ⚡ Quick join / "List my room" checkbox (index.html, app.js, style.css, i18n.js),
  Net.list/browse/pubId (?pubns= test namespace).
- NET5 host migration: Host.migBeat/promote (app.js), Net.takeover/wire, onSucceed/onPromoted.
- G1 CC0 skinned monkey: skin3d.js + vendor/FBXLoader.js(+fflate, NURBS*), assets/monkey/* (tomk, OpenGameArt, CC0), wired in
  avatars3d.js install()/update(). ?skin=fur forces, ?skin=classic off, auto = on for real GPUs only.
  BUG: procedural fur isn't hidden (hidden.length 0) -> the model sits INSIDE the old rig; colour-match in attach() fails.
  Fix: tag fur materials in avatars3d build() (sm(...) -> mat.userData.fur=true for fur/furD/skin/belly/dark/white) and hide by
  that flag. Then view_image a close crop of each monkey (shots via /work/bombanana_research/shot_seat.py <url> <out> '?hq=1&skin=fur').
- SPEC.md v10 section + tests J34–J36 in tests/e2e_new.py (`--only-v10` runs only them); CREDITS.md updated; ?v=v10 bumped.

## Next run, in order
1. Fix the UI overlaps in VISUAL_BUGS_0300.md FIRST (they are live in v8/v9 too), open EVERY screenshot with view_image (also crops).
2. Fix the skin hide bug, run all suites on v10 (bn_chain.sh ... new solo online touch avatars), screenshots, merge v10 -> main, push,
   re-run against the live URL.
3. v11 (if time): MAYDAY tables + 2-player fan variant. Fresh check 2 Dec 02:57: Steam news (appid 4656000, 24 items) has no real
   MAYDAY tables and no 2-player rules -> label both "our reconstruction"/"fan variant".
4. Update skill bombanana-game with lessons: test waits must be condition-based (J31 music decode, C7a), colour hex compare fails
   after colour management (tag materials instead), and LOOK at every shot for overlaps (William 33731).
