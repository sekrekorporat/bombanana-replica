# BOMBANANA handoff — 2 Dec ~04:00 (job for William, after msg 33731)

## Live: v10 (main 5bdcec2, Pages ?v=v10, pushed 03:54)
- UI1 overlap fixes (SPEC "v10 UI1"): key legend in the 3D bar, no empty overlay boxes (chat/gestures fade 15 s), strikes "✖ n/max",
  solo chips name the role, 2D board fits (Board.fit2d), Blind's hand = dashed ring, NO PEELING poster on the windscreen,
  desktop Mute = van cam | manual side by side (wider FOV so both monkeys show, 🎥/👀 bottom-left), phone rows no wrap.
- MM1 public rooms + quick join, NET5 host migration + NET5a heartbeat watchdog (J35 passes now), NET3 Metered TURN default.
- Suites on 127.0.0.1:8791 (v10b): new 84/85, solo 65/65, online 51/51, touch ALL OK, avatars 40/40.
  Only fail: J36 relay candidate — Metered TURN from this datacenter gave relay candidates 1 of 3 probes (network; credentials load fine).
- Eye check: /work/bombanana_research/shot_eye.py + eye_sheet.sh; shots in /work/bn_eye/{base,r1,r2,r3,live}.

## Not done / next
1. G1 textured monkeys: opt-in only (?skin=fur). The fur hide works now (mesh tag), but role props (red ring/headphones,
   blindfold) float above the smaller textured head and the white gloves sit at the rig wrists, not on the model's hands.
   Fix idea: each frame in Skin.sync move rig.head (props) to the model's b_Head world position and the gloves to b_*_Hand.
   Then flip skin auto back on for real GPUs (skin3d.js want()).
2. Transient things that still cover a bit: the floating chat log (top-left, fades 15 s) can cover a neighbour module in zoom;
   the gesture bubble pops over a player chip for ~2 s (by design, like the real game).
3. v11 (if asked): MAYDAY tables + 2-player fan variant (label "our reconstruction"/"fan variant").
