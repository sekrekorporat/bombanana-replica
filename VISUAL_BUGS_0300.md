# Visual bugs in the 03:00 progress shot (msg 33730), flagged by William (owner) 2 Dec 03:01

William: "do you actually analyze the visual yourself bcs i saw lots of overlapping ui text and unorganized things, can you really inspect everything"
=> Every release: open EVERY screenshot with view_image and check overlaps/clipping by eye. Tests passing is not enough (skill bombanana-game already says so).

Seen by eye in the 4-panel shot (TL = 3D Deaf seat, TR = Blind wireframe, BL = zoomed wheel module, BR = 2D board):
1. INTERACT / ZOOM / EMOTE legend is drawn on top of content: over the first module (keypad arrows) in BR, over the monkey in TL, over the module edge in BL. Move it into the bottom bar or give it its own non-overlapping slot / hide after first use.
2. "Gestures show up here" + "You can type. The others only sound muffled…" boxes float over the scene: over the "NO PEEKING" sign in TL, over the top-left of the zoomed module in BL. Dock them (e.g. above the input bar) instead of over the 3D view.
3. Strike row "×××××××××" (9 X) runs out of the timer card: in BR it overlaps "Custom bomb"; in TL/BL it's a long row next to the timer. Cap width / wrap / show "0/9".
4. Player chips: names truncated to "(y…"; in BR every player chip says "(you)"/"you" — others should show their name/role, only one is "you".
5. BR 2D board: bottom module row clipped (braille/triangle module and colour keypad cut off) — board doesn't fit the viewport; needs scroll or scale-to-fit.
6. BR: an emote/hand blob is drawn over the ENTER button of the keypad module.
7. BR: green status LED of module 1 collides with the legend text.
8. TL: the strike/timer HUD overlaps the "NO PEEKING" sign; badges overlap the sign text.
9. BL zoom: neighbouring modules half-visible at left/right edges (fine if intended, but the black panel at left edge looks like a glitch).

Priority: deploy bac15c7 first (William: "prioritize deployment whenever this can pause, then after deploy continue").
