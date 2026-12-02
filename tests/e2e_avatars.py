"""E2E journeys for the 3D avatars / gestures / muffled-Deaf audio (SPEC J11-J14, J16).
Run: python3 tests/e2e_avatars.py [base_url]   (online pose + voice journeys J13/J15 live in tests/e2e.py --online)"""
import os, sys, json
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://127.0.0.1:8777/')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
results = []

import re

GEST_WHEEL = ('yes', 'no', 'you', 'wait', 'again', 'what', 'rude')
def gest(p, e, target=None, tap=False):
    """SPEC C7: gestures go through the radial wheel (numbers via its centre button, extras via '🍌 more')."""
    act = p.tap if tap else p.click
    act('#btnEmote'); p.wait_for_selector('.bw-root.on')
    if e in GEST_WHEEL: act(f'.bw-st[data-id="{e}"]')
    elif re.fullmatch(r'n\d+', e): act('.bw-mid'); act(f'.bw-st[data-id="{e}"]')
    else: act('.bw-more'); act(f'.we[data-e="{e}"]' + (f'[data-target="{target}"]' if target else ''))

def check(name, cond, info=''):
    results.append((name, bool(cond), str(info)[:400]))
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(info)[:400] if info else ''), flush=True)

def page(br, w=900, h=820, touch=False):
    ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=touch, is_mobile=touch)
    p = ctx.new_page()
    p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    p.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and print('CONSOLE', m.text, flush=True))
    return p

def ready(p):
    p.wait_for_selector('#game:not(.hidden)')
    p.wait_for_function("()=>BN.C.S&&(myRole()==='mute'||(BN.Board.regions.length===BN.C.S.mods.length&&BN.Board.regions.every(r=>r&&r.length)))", timeout=15000)

def solo(p, mods=('cable', 'direction')):
    p.goto(BASE); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("(t)=>Net.send({t:'setMode',mode:'custom',custom:{time:600,count:t.length,types:t,strikes:3,haz:{},speedup:false}})", list(mods))
    p.click('#btnStart'); ready(p)

def view(p, role):
    p.click(f'#solobar button[data-role="{role}"]'); p.wait_for_timeout(300)
    if role != 'mute':
        p.wait_for_function("()=>BN.Board.regions.length===BN.C.S.mods.length&&BN.Board.regions.every(r=>r&&r.length)")

def A(p):
    return p.evaluate("()=>Avatars3D.debug()")

def tone_level(p, f):
    # a steady tone through SFX (the game's own sound path), measured after the role chain
    return p.evaluate(f"""()=>new Promise(r=>{{SFX.init();const c=SFX.ctx;const o=c.createOscillator(),g=c.createGain();o.frequency.value={f};g.gain.value=0.3;
      o.connect(g);g.connect(c.destination);o.start();setTimeout(()=>{{let m=-200;for(let i=0;i<6;i++)m=Math.max(m,ABus.probe({f}));o.stop();r(m);}},450);}})""")

def run(br):
    p = page(br)
    solo(p)
    # ---------- J11 audio bus ----------
    d = p.evaluate("()=>ABus.debug()")
    check('J11 A1 one shared AudioContext for SFX and voice', d['ok'] and p.evaluate("()=>{SFX.init();return SFX.ctx===ABus.ctx&&new AudioContext()===ABus.ctx}"), d)
    check('J11 A2 Blind hears clearly (no muffle)', not d['muffled'] and d['role'] == 'blind', d)
    p.evaluate("()=>{SFX.tick(false);SFX.strike();SFX.boom();SFX.alarm(1);SFX.banana();}")
    blind_hi, blind_lo = tone_level(p, 1700), tone_level(p, 200)
    view(p, 'deaf')
    d = p.evaluate("()=>ABus.debug()")
    check('J11 A2 Deaf: muffle chain on (lowpass <= 400 Hz, quieter)', d['muffled'] and d['lowpassHz'] <= 400 and d['gain'] < 0.6, d)
    r0 = d['routed']
    p.evaluate("()=>{SFX.tick(false);SFX.tick(true);SFX.strike();SFX.solve();SFX.boom();SFX.alarm(1);SFX.slap();SFX.pop();SFX.click();SFX.outage();}")
    d = p.evaluate("()=>ABus.debug()")
    check('J11 A1 every game sound (tick, strike, boom, alarm, sfx) goes into the bus, nothing bypasses', d['routed'] > r0 and d['bypass'] == 0, d)
    deaf_hi, deaf_lo = tone_level(p, 1700), tone_level(p, 200)
    check('J11 A2 Deaf: a 1.7 kHz tick-like tone is >= 30 dB quieter than for Blind (unintelligible)', blind_hi - deaf_hi >= 30, (blind_hi, deaf_hi))
    check('J11 A2 Deaf: low rumble (200 Hz) still audible (you can tell something happens)', deaf_lo > -70 and blind_lo - deaf_lo < 15, (blind_lo, deaf_lo))
    view(p, 'mute')
    check('J11 A2 Mute hears clearly again', not p.evaluate("()=>ABus.debug().muffled"))
    # ---------- J12 gestures in 3D ----------
    view(p, 'deaf')
    a = A(p)
    check('J14 rigs installed: 3 articulated monkeys (arms, head)', a['installed'] and set(a['rigs']) == {'blind', 'mute', 'deaf'}, a['installed'])
    p.evaluate("()=>Avatars3D.gesture('mute','yes',null,'deaf')")
    try: p.wait_for_function("()=>{const c=Avatars3D.rigs.mute.userData.rig.arms[-1].cur;return c.sx<-1.0&&c.f&&c.f[0]<0.3&&Math.min(...c.f.slice(1))>0.7;}", timeout=6000)   # wait for the whole pose (arm AND fingers), not for a number of frames: after a view switch SwiftShader can stall frames ~1-2 s
    except Exception: pass
    p.wait_for_timeout(250)
    a = A(p)['rigs']['mute']
    check('J12 Deaf sees Mute\'s monkey do 👍 (fist + straight thumb, arm raised)', a['anim'] == 'yes' and a['R']['f'][0] < 0.3 and min(a['R']['f'][1:]) > 0.7 and a['R']['sx'] < -1.0, a)
    p.evaluate("()=>{Bomb3D.overview();}"); p.wait_for_timeout(400)
    p.screenshot(path=f'{SHOTS}/a_deaf_sees_thumbsup.png')
    p.evaluate("()=>Avatars3D.gesture('mute','wait',null,'deaf')"); p.wait_for_timeout(900)
    a = A(p)['rigs']['mute']
    check('J12 🤫 = index finger up, hand at the face (elbow bent)', a['anim'] == 'wait' and a['R']['f'][1] < 0.3 and a['R']['el'] > 2.0, a)
    p.evaluate("()=>Avatars3D.gesture('mute','n8',null,'deaf')"); p.wait_for_timeout(900)
    a = A(p)['rigs']['mute']
    ext = sum(1 for x in a['R']['f'] if x < 0.3) + sum(1 for x in a['L']['f'] if x < 0.3)
    check('J12 number 8 = 8 fingers on two raised hands (+ 8 label)', a['anim'] == 'n8' and ext == 8 and a['label'] == '8', a)
    p.screenshot(path=f'{SHOTS}/a_deaf_sees_n8.png')
    for e in ['no', 'you', 'again', 'what', 'rude', 'wave', 'up', 'down', 'left', 'right', 'slap']:
        p.evaluate(f"()=>Avatars3D.gesture('blind','{e}','mute','deaf')"); p.wait_for_timeout(250)
        check(f'J12 gesture {e} animates the sender\'s monkey', A(p)['rigs']['blind']['anim'] == e)
    p.evaluate("()=>Avatars3D.gesture('mute','banana','blind','deaf')"); p.wait_for_timeout(200)
    check('J12 🍌 throw: banana in the hand during the wind-up', p.evaluate("()=>Avatars3D.rigs.mute.userData.rig.arms[-1].held.visible"))
    p.wait_for_timeout(2400)
    # R4a for Blind
    view(p, 'blind')
    ok = p.evaluate("()=>Avatars3D.gesture('mute','yes',null,'blind')"); p.wait_for_timeout(600)
    b = A(p)
    check('J12 R4a Blind: gestures are never rendered on its monkeys', ok is False and all(v['anim'] is None for v in b['rigs'].values()) and all(not v['label'] for v in b['rigs'].values()), b['rigs'])
    gest(p, 'n3'); p.wait_for_timeout(500)
    check('J12 R4a Blind\'s own gesture via the wheel is not shown to Blind', all(v['anim'] is None for v in A(p)['rigs'].values()))
    # ---------- J13 Mute van cam ----------
    view(p, 'mute')
    p.wait_for_timeout(700)
    m = A(p)
    on = p.evaluate("()=>['blind','deaf'].map(k=>{const g=Bomb3D.monkeys[k];const q=g.position.clone();q.y+=0.2;q.project(Bomb3D.camera);return g.visible&&Math.abs(q.x)<1&&Math.abs(q.y)<1;})")
    check('J13 Mute default = first-person seat (like the real game): own monkey hidden, a present instead of the bomb, both others on screen',
          m['camMode'] == 'seat' and not m['rigs']['mute']['visible'] and m['cloth'] and not m['bombVisible'] and all(on) and p.locator('.manual').count() == 1, (m['camMode'], on))
    p.screenshot(path=f'{SHOTS}/a_mute_seat.png')
    p.click('#b3cam'); p.wait_for_timeout(600)
    m = A(p)
    check('J13 Mute: van cam above the manual, bomb hidden under a cloth, own monkey visible', p.locator('#mute3d canvas').count() == 1 and p.locator('.manual').count() == 1
          and not m['bombVisible'] and m['cloth'] and m['rigs']['mute']['visible'], m)
    gest(p, 'yes'); p.wait_for_timeout(900)
    m = A(p)['rigs']['mute']
    check('J13 Mute presses 👍 on the wheel -> its own 3D monkey does it in the van cam', m['anim'] == 'yes' and m['R']['f'][0] < 0.3, m)
    p.screenshot(path=f'{SHOTS}/a_mute_thumbsup.png')
    p.click('.mtab[data-page="direction"]'); p.wait_for_timeout(400)
    check('J13 switching manual pages keeps the van cam', p.locator('#mute3d canvas').count() == 1)
    p.evaluate("()=>Avatars3D.setCam('seat')")
    # ---------- J14 player controls ----------
    view(p, 'deaf')
    box = p.locator('.avui .lookpad').bounding_box()
    check('J14 look pad + 🎥 button in the 3D view', box is not None and p.locator('#b3cam').count() == 1)
    cam0 = p.evaluate("()=>Bomb3D.camera.getWorldDirection(new Bomb3D.camera.position.constructor()).toArray()")
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    p.mouse.move(cx, cy); p.mouse.down(); p.mouse.move(cx + 30, cy - 10, steps=4); p.wait_for_timeout(300)
    cam1 = p.evaluate("()=>Bomb3D.camera.getWorldDirection(new Bomb3D.camera.position.constructor()).toArray()")
    loc = p.evaluate("()=>Avatars3D.local")
    p.mouse.up(); p.wait_for_timeout(300)
    check('J14 dragging 👀 turns the camera/head (first person)', abs(cam1[0] - cam0[0]) > 0.05 and abs(loc['y']) > 0.3, (cam0, cam1, loc))
    p.click('#b3cam'); p.wait_for_timeout(600)
    a = A(p)
    check('J14 🎥 orbit: third person, your own monkey is visible in the van', a['camMode'] == 'orbit' and a['rigs']['deaf']['visible'], a['camMode'])
    p.evaluate("()=>Avatars3D.gesture('deaf','wave',null,'deaf')"); p.wait_for_timeout(700)
    p.screenshot(path=f'{SHOTS}/a_deaf_orbit_wave.png')
    st = p.evaluate("()=>JSON.stringify(BN.C.S.mods)")
    # bomb still playable in orbit as Blind
    view(p, 'blind')
    pt = p.evaluate("()=>{const m=BN.C.S.mods.findIndex(x=>x.type==='cable');const c=BN.C.S.rules.cable[BN.C.S.mods[m].cables.length][BN.C.S.mods[m].light];const i=BN.C.S.mods[m].cables.indexOf(c);return Object.assign(BN.Board.where(m,'c'+i)||{},{m})}")
    p.mouse.click(pt['x'], pt['y']); p.wait_for_timeout(500)
    check('J14 Blind can still cut a cable by clicking the 3D bomb in orbit view', p.evaluate(f"()=>BN.C.S.mods[{pt['m']}].solved"), pt)
    p.screenshot(path=f'{SHOTS}/a_blind_orbit.png')
    check('J14 look pad/🎥 hidden while zoomed into a module (nothing covers the module)', not p.is_visible('.avui'))
    p.click('#b3back'); p.wait_for_timeout(400)
    p.click('#b3cam'); p.wait_for_timeout(300)
    check('J14 back to the whole bomb -> controls back; 🎥 returns to seat view', A(p)['camMode'] == 'seat')
    p.context.close()
    # ---------- J16 phone ----------
    q = page(br, 390, 844, touch=True)
    solo(q, ('cable',))
    view(q, 'deaf')
    box = q.locator('.avui .lookpad').bounding_box()
    check('J16 phone: look pad visible inside the screen', box is not None and box['x'] + box['width'] <= 390 and box['y'] + box['height'] <= 844, box)
    before = q.evaluate("()=>JSON.stringify(BN.C.S.mods)")
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    q.evaluate(f"""()=>{{const el=document.querySelector('.avui .lookpad');const ev=(t,x,y)=>el.dispatchEvent(new PointerEvent(t,{{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true}}));
      ev('pointerdown',{cx},{cy});ev('pointermove',{cx-25},{cy+10});}}""")
    q.wait_for_timeout(300)
    moved = q.evaluate("()=>Avatars3D.look.y")
    q.evaluate(f"()=>{{const el=document.querySelector('.avui .lookpad');el.dispatchEvent(new PointerEvent('pointerup',{{pointerId:7,pointerType:'touch',clientX:{cx},clientY:{cy},bubbles:true}}));}}")
    check('J16 phone: touch-drag on 👀 looks around without touching the bomb', abs(moved) > 0.3 and q.evaluate("()=>JSON.stringify(BN.C.S.mods)") == before, moved)
    q.tap('#b3cam'); q.wait_for_timeout(400)
    check('J16 phone: 🎥 tap switches to orbit', A(q)['camMode'] == 'orbit')
    view(q, 'mute')
    q.wait_for_timeout(400)
    vb = q.locator('#mute3d').bounding_box()
    bk = q.evaluate("()=>document.getElementById('game').classList.contains('mbook')")
    check('J16 phone: Mute van cam fits on screen (classic: leaves room for the manual; v12 book: the van fills the screen with the book in it)', vb is not None and vb['width'] <= 390 and (vb['height'] <= 844 * 0.36 if not bk else vb['height'] <= 844), (vb, bk))
    gest(q, 'n4', tap=True); q.wait_for_timeout(900)
    check('J16 phone: Mute 4 fingers in the van cam', A(q)['rigs']['mute']['anim'] == 'n4')
    q.screenshot(path=f'{SHOTS}/a_phone_mute.png')

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                            args=['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] + GL)
    try:
        run(br)
    finally:
        br.close()
fails = [r for r in results if not r[1]]
print(f'\n{len(results)-len(fails)}/{len(results)} checks passed')
json.dump(results, open(os.path.join(SHOTS, 'results_avatars.json'), 'w'), indent=1)
sys.exit(1 if fails else 0)
