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

## v13 look: textures and three.js addons
All textures are from **Poly Haven** (https://polyhaven.com), licensed **CC0 1.0** ("Our assets are all licensed as CC0",
https://polyhaven.com/license). Downloaded 2 Dec 2026 as 1K JPG, resized to 512×512 and recompressed (JPEG q78) into assets/tex/.
Only normal/roughness maps are used for most of them, so the colours stay ours.

| file(s) in assets/tex | Poly Haven asset | authors | used for |
|---|---|---|---|
| caban_nor, caban_rough, caban_var | Caban – https://polyhaven.com/a/caban | colormass, Rico Cilliers | felt: table, curtains, gloves, case lining, present (caban_var = the diffuse map turned grey, normalised to 70–100 % so it only shades our green) |
| leather_red_02_nor, leather_red_02_rough | Leather Red 02 – https://polyhaven.com/a/leather_red_02 | Rob Tuytel | binder cover + spine, seat back, cushions, case handle, ribbon, role bands |
| metal_plate_02_rough | Metal Plate 02 – https://polyhaven.com/a/metal_plate_02 | Rob Tuytel | scuffs on the case shell |
| curly_teddy_natural_nor | Curly Teddy Natural – https://polyhaven.com/a/curly_teddy_natural | colormass, Rico Cilliers | monkey fur |
| wood_table_001_diff, _nor, _rough | Wood Table 001 – https://polyhaven.com/a/wood_table_001 | Dimitrios Savva, Rico Cilliers | table rim + leg, dresser, banana box |
| rubber_tiles_diff, _nor | Rubber Tiles – https://polyhaven.com/a/rubber_tiles | Amal Kumar | van floor |
| painted_metal_shutter_nor | Painted Metal Shutter – https://polyhaven.com/a/painted_metal_shutter | Dario Barresi, Rico Cilliers, Charlotte Baglioni | ribbed van walls and roof |

three.js addons (MIT, same licence as three.js r170, copied unchanged except the import path): vendor/RoundedBoxGeometry.js (bevelled
boxes) and vendor/RoomEnvironment.js (room light for the PMREM environment map). The monkeys, binder and van shapes are our own.

- vendor/BufferGeometryUtils.js: three.js r170 examples/jsm/utils (MIT), import path changed to ./three.module.min.js (v14: static meshes merged to cut draw calls).
- v14 props (walkie-talkie) and feel effects (dimple ring, spark dots, solve ring, synth burst): our own shapes, canvas and WebAudio, no assets.
