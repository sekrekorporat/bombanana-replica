# Credits and licences (BOMBANANA fan replica)

Code, 3D scenes, textures and the module faces are original work for this fan replica. No assets from the real game are used.

## Recorded sounds (v9, SPEC SND7)
All clips are **CC0 1.0** (public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/). Converted to mono MP3,
some trimmed. Module signals (Morse, piano, soundboard, alarms) stay synthesised in sfx.js.

| file | source clip | pack / page |
|---|---|---|
| assets/sfx/tick.mp3 | tick_002.ogg | Kenney "Interface Sounds" 1.0 – https://kenney.nl/assets/interface-sounds |
| assets/sfx/tock.mp3 | tick_004.ogg | Kenney "Interface Sounds" |
| assets/sfx/beep.mp3 | glass_002.ogg | Kenney "Interface Sounds" |
| assets/sfx/click.mp3 | click_002.ogg | Kenney "Interface Sounds" |
| assets/sfx/cut.mp3 | switch_007.ogg | Kenney "Interface Sounds" |
| assets/sfx/open.mp3 | open_002.ogg | Kenney "Interface Sounds" |
| assets/sfx/outage.mp3 | glitch_003.ogg | Kenney "Interface Sounds" |
| assets/sfx/pop.mp3 | pluck_001.ogg | Kenney "Interface Sounds" |
| assets/sfx/solve.mp3 | confirmation_002.ogg | Kenney "Interface Sounds" |
| assets/sfx/strike.mp3 | error_006.ogg | Kenney "Interface Sounds" |
| assets/sfx/banana.mp3 | drop_002.ogg | Kenney "Interface Sounds" |
| assets/sfx/banana2.mp3 | impactSoft_medium_000.ogg | Kenney "Impact Sounds" 1.0 – https://kenney.nl/assets/impact-sounds |
| assets/sfx/latch.mp3 | impactMetal_light_000.ogg | Kenney "Impact Sounds" |
| assets/sfx/slap.mp3 | impactPunch_heavy_000.ogg | Kenney "Impact Sounds" |
| assets/sfx/strike2.mp3 | impactMetal_heavy_000.ogg | Kenney "Impact Sounds" |
| assets/sfx/amb.mp3 | spaceEngineLow_000.ogg | Kenney "Sci-fi Sounds" 1.0 – https://kenney.nl/assets/sci-fi-sounds |
| assets/sfx/boom.mp3 | explosionCrunch_000.ogg | Kenney "Sci-fi Sounds" |
| assets/sfx/boom2.mp3 | lowFrequency_explosion_000.ogg | Kenney "Sci-fi Sounds" |
| assets/sfx/outage2.mp3 | doorClose_000.ogg | Kenney "Sci-fi Sounds" |
| assets/sfx/powerup.mp3 | forceField_000.ogg | Kenney "Sci-fi Sounds" |
| assets/sfx/win.mp3 | Steel jingles/jingles_STEEL00.ogg | Kenney "Music Jingles" – https://kenney.nl/assets/music-jingles |
| assets/sfx/lose.mp3 | Steel jingles/jingles_STEEL09.ogg | Kenney "Music Jingles" |
| assets/music/jungle.mp3 | joyful_jungle_bpm140.mp3 | "Joyful Jungle" by MintoDog, CC0 – https://opengameart.org/content/joyful-jungle |
| assets/music/jungle_climax.mp3 | joyful_jungle_climax_bpm155.mp3 | same page (climax loop) |

Kenney packs: "Created/distributed by Kenney (www.kenney.nl) ... License: (Creative Commons Zero, CC0)" (License.txt in each pack).
Thanks to Kenney and MintoDog; credit is not required by CC0 but given anyway.

## In-world HUD (v11)
- hud3d.js: bay clocks, name plates and speech bubbles are drawn with the 2D canvas at run time (original code and drawings, system fonts and emoji). No new asset files, nothing from the real game.

## Libraries
- three.js r170 (MIT) – vendor/
- PeerJS (MIT) – peerjs.min.js

## Translations
Bahasa Indonesia and Simplified Chinese UI/manual texts (i18n.js) are our own fan translations.

## 3D model (v10)
- assets/monkey/monkey.fbx + textures (resized): "Monkey 3D model. Rigged. FBX." by tomk, CC0 —
  https://opengameart.org/content/monkey-3d-model-rigged-fbx (file Monkey_animated.zip, checked 2 Dec 2026: licence CC0).
- vendor/FBXLoader.js, fflate.module.js, NURBSCurve.js, NURBSUtils.js: three.js r170 examples (MIT), fflate (MIT).
- vendor/CSS3DRenderer.js: three.js r170 examples/jsm/renderers (MIT), import path changed to ./three.module.min.js (v12: Mute's 3D book page).

## Services (v10)
- TURN relay: Metered (metered.ca) free tier, project "bombanana-replica"; iceServers are fetched in the browser as Metered documents.
- Signalling + public room slots: PeerJS public cloud server (0.peerjs.com).
