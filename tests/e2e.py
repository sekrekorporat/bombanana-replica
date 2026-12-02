"""E2E user journeys (SPEC J1-J10) for the 3D + real-module version.
Run: python3 tests/e2e.py [base_url] [--online] [--solo-skip]
Needs a static server serving the repo root. Uses $CHROMIUM via playwright with SwiftShader WebGL.
Clicks are REAL mouse clicks at the screen position of a module element (3D: projected through the camera, then raycast
back by the game; 2D: canvas position). The team's answers come from tests/solver.js, which only reads the manual tables."""
import os, sys, time, json
from playwright.sync_api import sync_playwright

import re

GEST_WHEEL = ('yes', 'no', 'you', 'wait', 'again', 'what', 'rude')
def gest(p, e, target=None, tap=False):
    """SPEC C7: gestures go through the radial wheel (numbers via its centre button, extras via '🍌 more')."""
    act = p.tap if tap else p.click
    act('#btnEmote'); p.wait_for_selector('.bw-root.on')
    if e in GEST_WHEEL: act(f'.bw-st[data-id="{e}"]')
    elif re.fullmatch(r'n\d+', e): act('.bw-mid'); act(f'.bw-st[data-id="{e}"]')
    else: act('.bw-more'); act(f'.we[data-e="{e}"]' + (f'[data-target="{target}"]' if target else ''))

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://127.0.0.1:8777/')
ONLINE = '--online' in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
results = []
NORMAL = ['cable', 'calculator', 'direction', 'colorslider', 'soundboard', 'symbol', 'piano', 'monkey', 'morse', 'maze', 'switch']
MAYDAY = ['buttons', 'hotbuttons', 'rotation', 'lock']
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']

def check(name, cond, info=''):
    results.append((name, bool(cond), info))
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(info) if info else ''), flush=True)

def new_page(browser, w=900, h=820):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
    p = ctx.new_page()
    p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    p.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and print('CONSOLE', m.text, flush=True))
    return p

def S(p, expr):
    return p.evaluate(f"()=>{{const S=BN.C.S;return {expr};}}")

def ready(p):
    p.wait_for_selector('#game:not(.hidden)')
    p.wait_for_function("()=>BN.C.S&&(myRole()==='mute'||(BN.Board.regions.length===BN.C.S.mods.length&&BN.Board.regions.every(r=>r&&r.length)))", timeout=15000)

def solo_start(p, mode='campaign', level=0, custom=None):
    if not p.url.startswith(BASE) or p.locator('#btnSolo').count() == 0 or not p.is_visible('#btnSolo'):
        p.goto(BASE)
    p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("([m,l,c])=>Net.send(Object.assign({t:'setMode',mode:m,level:l},c?{custom:c}:{}))", [mode, level, custom])
    p.click('#btnStart'); ready(p)
    if p.locator('script[data-solver]').count() == 0:
        p.add_script_tag(path=os.path.join(HERE, 'solver.js')); p.evaluate("document.scripts[document.scripts.length-1].dataset.solver=1")

def restart(p, mode, level=0, custom=None):
    p.evaluate("()=>Net.send({t:'toLobby'})"); p.wait_for_selector('#btnStart')
    p.evaluate("([m,l,c])=>Net.send(Object.assign({t:'setMode',mode:m,level:l},c?{custom:c}:{}))", [mode, level, custom])
    p.click('#btnStart'); ready(p)

def view(p, role):
    p.click(f'#solobar button[data-role="{role}"]'); p.wait_for_timeout(250)
    if role != 'mute':
        p.wait_for_function("()=>BN.Board.regions.length===BN.C.S.mods.length&&BN.Board.regions.every(r=>r&&r.length)")
        # faces must be repainted for the new role before anything reads them (a slow frame can take longer than 250 ms)
        p.wait_for_function("(r)=>BN.Board.role===r&&BN.Board.keys.length>=BN.C.S.mods.length&&BN.Board.keys.every(k=>k&&k.includes('|'+r+'|'))", arg=role, timeout=8000)

def click_el(p, mod, el):
    pt = p.evaluate(f"()=>BN.Board.where({mod},'{el}')")
    if not pt:
        return False
    p.wait_for_timeout(30)
    p.mouse.click(pt['x'], pt['y'])
    p.wait_for_timeout(60)
    return True

def region_for(p, mod, a, arg):
    return p.evaluate(f"()=>{{const r=BN.Board.regions[{mod}].find(r=>r.a==={json.dumps(a)}&&String(r.arg)===String({json.dumps(arg)}));return r?r.id:null}}")

def solve_module(p, i, src=None):
    """Blind (page p) solves module i by clicking; the plan comes from the solver (manual tables only)."""
    src = src or p
    plan = src.evaluate(f"()=>Solver.solve(BN.C.S.mods[{i}],BN.C.S)")
    for a, arg in plan:
        rid = region_for(p, i, a, arg)
        before = S(p, f'JSON.stringify(S.mods[{i}])+S.strikes+S.phase')
        if rid is None or not click_el(p, i, rid):
            return False, f'no region {a} {arg}'
        try:  # online the host's answer arrives over WebRTC, so wait for it
            p.wait_for_function("([i,b])=>{const S=BN.C.S;return JSON.stringify(S.mods[i])+S.strikes+S.phase!==b}", arg=[i, before], timeout=3000)
        except Exception:
            return False, f'click on {rid} ({a} {arg}) changed nothing: lost click'
    p.wait_for_timeout(150)
    return S(p, f'S.mods[{i}].solved') or S(p, "S.phase==='won'"), S(p, 'S.strikes')

def face_colour_stats(p, mod):
    """count saturated pixels on a module face the player currently sees (3D texture or 2D canvas)"""
    return p.evaluate(f"""()=>{{const c=BN.Board.is3d()?Bomb3D.canvasOf({mod}).canvas:BN.Board.cvs[{mod}];const d=c.getContext('2d').getImageData(0,0,512,512).data;
      let sat=0,yellow=0,red=0;for(let i=0;i<d.length;i+=16){{const r=d[i],g=d[i+1],b=d[i+2];const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
        if(mx-mn>60){{let h=mx===r?((g-b)/(mx-mn))*60:mx===g?(2+(b-r)/(mx-mn))*60:(4+(r-g)/(mx-mn))*60;if(h<0)h+=360;
          if(h<=25||h>=335)red++;else if(h>=38&&h<=65)yellow++;else sat++;}}}}return {{sat,yellow,red}};}}""")

def solo_tests(browser):
    p = new_page(browser)
    p.goto(BASE)
    check('V1 Three.js 3D view loads (WebGL)', p.evaluate("()=>new Promise(r=>setTimeout(()=>r(!!window.Bomb3D),300))"))
    # J1
    solo_start(p, 'campaign', 0)
    check('J1 3D board mounted, Blind view', S(p, 'BN.Board.mode') == '3d' and 'role-blind' in p.get_attribute('#game', 'class'))
    check('J1 level 1 is a single Cable module', S(p, 'S.mods.map(m=>m.type).join()') == 'cable')
    p.screenshot(path=f'{SHOTS}/j1_blind_overview.png')
    # first tap on a small module in overview only zooms in (no action)
    pt = p.evaluate("()=>{Bomb3D.overview();Bomb3D.yaw=Bomb3D.tyaw;Bomb3D.pitch=Bomb3D.tpitch;Bomb3D.cam.copy(Bomb3D.tcam);Bomb3D.look.copy(Bomb3D.tlook);Bomb3D.apply();const r=BN.Board.regions[0][0];const c=regionCenter(r);const q=Bomb3D.project(0,c[0],c[1]);return {x:q[0],y:q[1],px:Bomb3D.slotPx(0)}}")
    if pt['px'] < 300:
        p.mouse.click(pt['x'], pt['y']); p.wait_for_timeout(500)
        check('V1 tap on a small module zooms in without acting', p.evaluate("()=>Bomb3D.focus") == 0 and S(p, 'S.mods[0].cut.every(x=>!x)'))
    ok, st = solve_module(p, 0)
    p.wait_for_selector('#overlay:not(.hidden)', timeout=5000)
    check('J1 Blind cuts the right cable by clicking it in 3D -> BOMB DEFUSED', 'BOMB DEFUSED' in p.inner_text('#overlay'), st)
    p.wait_for_timeout(400); p.click('#rNext'); ready(p)
    check('J1 next level = level 2 with 2 modules', S(p, 'S.level') == 1 and S(p, 'S.mods.length') == 2)
    # J2 explosion
    restart(p, 'custom', 0, {'time': 300, 'count': 1, 'types': ['cable'], 'strikes': 1, 'haz': {}, 'speedup': False})
    wrong = p.evaluate("()=>{const m=BN.C.S.mods[0];const c=BN.C.S.rules.cable[m.cables.length][m.light];return m.cables.findIndex(x=>x!==c)}")
    click_el(p, 0, f'c{wrong}')
    p.wait_for_selector('#overlay:not(.hidden)', timeout=5000)
    check('J2 wrong cable with 1 strike -> KABOOM', 'KABOOM' in p.inner_text('#overlay'))
    check('J2 result shows the answer for the Cable', 'cut the' in p.inner_text('#overlay').lower() or p.locator('#overlay details').count() == 1)
    p.wait_for_timeout(400); p.click('#rRetry'); ready(p)
    check('J2 retry restarts a fresh bomb', S(p, "S.phase") == 'play' and S(p, 'S.strikes') == 0)
    # J3 role views
    st_b = face_colour_stats(p, 0)
    check('J3/V2 Blind sees no colours on the Cable face (white outlines only)', st_b['sat'] == 0 and st_b['red'] == 0, st_b)
    check('J3 Blind cannot read the timer', not any(ch.isdigit() for ch in p.inner_text('#timer')))
    check('J3 Blind 3D world is black + outlines', p.evaluate("()=>Bomb3D.scene.background.getHex()") == 0)
    view(p, 'deaf')
    st_d = face_colour_stats(p, 0)
    check('J3 Deaf sees the cable colours', st_d['sat'] + st_d['red'] + st_d['yellow'] > 50, st_d)
    before = S(p, 'JSON.stringify(S.mods[0])')
    click_el(p, 0, 'c0')
    check("J3 Deaf can't touch the bomb (tap does nothing)", S(p, 'JSON.stringify(S.mods[0])') == before and 'Only the Blind' in p.inner_text('#toasts'))
    p.evaluate("()=>BN.chatOpen&&BN.chatOpen(true)"); p.wait_for_timeout(150)   # v11 DG5: the chat line opens on demand
    check('J3 Deaf has chat input', p.is_visible('#chatin')); p.evaluate("()=>BN.chatOpen&&BN.chatOpen(false)")
    p.screenshot(path=f'{SHOTS}/j3_deaf.png')
    view(p, 'mute')
    check('J3/V5 Mute sees the manual + van cam, never the bomb, no chat input', p.locator('.manual').count() == 1 and p.locator('#main canvas').count() == p.locator('#mute3d canvas').count() == 1
          and p.evaluate("()=>!Bomb3D.bomb.visible&&Avatars3D.cloth.visible") and not p.is_visible('#chatin'))
    if p.evaluate("()=>!!(window.Book3D&&Book3D.on)"):   # v12 BK2: in the 3D book the first tap only lifts the book; lean in first
        p.evaluate("()=>Book3D.setLean(true)"); p.wait_for_function("()=>!Book3D.busy()", timeout=8000)
    p.click('.mtab[data-page="cable"]')
    check('J3 Manual Cable page shows the lookup table', 'cables' in p.inner_text('.mpage') and p.locator('.mpage table').count() == 1)
    # gestures (R4/J8)
    gest(p, 'n3'); p.wait_for_timeout(200)
    check('R4 gesture appears in gesture strip', p.locator('#gest .gi').count() >= 1)
    check('R4 real wheel: numbers 1-10, no colour cards', p.evaluate("()=>EMOTES.flatMap(g=>g.items.map(i=>i[0]))").count('n10') == 1 and not any(k.startswith('c_') for k in p.evaluate("()=>EMOTES.flatMap(g=>g.items.map(i=>i[0]))")))
    view(p, 'blind')
    check('J8 R4a solo view-as-Blind: gesture strip hidden and empty', not p.is_visible('#gest') and p.locator('#gest .gi').count() == 0)
    gest(p, 'wave'); p.wait_for_timeout(200)
    check('J8 R4 Blind can still send a gesture (stays invisible to Blind)', p.locator('#gest .gi').count() == 0)
    view(p, 'mute')
    bk = p.evaluate("()=>!!(window.Book3D&&Book3D.on)")   # v12: Mute's full-screen book scene has no flat gesture strip (gestures are the monkeys' arms, like Blind/Deaf in v11); the strip keeps the record
    check('J8 switching back to Mute shows the gestures again (v12 book: strip records them, the scene shows the arms)', p.locator('#gest .gi').count() >= 2 and (p.is_visible('#gest') or bk), bk)
    view(p, 'blind')
    check('J8 solo has no voice button', not p.is_visible('#btnMic'))
    p.evaluate("()=>BN.chatOpen&&BN.chatOpen(true)"); p.fill('#chatin', 'what colour is cable one'); p.press('#chatin', 'Enter'); p.wait_for_timeout(200)
    view(p, 'deaf')
    check('R3 Deaf cannot read Blind chat', 'muffled' in p.inner_text('#chatlog') and 'cable one' not in p.inner_text('#chatlog'))
    view(p, 'mute')
    check('R2 Mute reads Blind chat', 'cable one' in p.inner_text('#chatlog'))
    view(p, 'blind')
    # J5 every normal module type solved through 3D clicks, 2 bombs
    for k, types in enumerate([NORMAL[:6], NORMAL[6:] + ['cable'], MAYDAY]):
        restart(p, 'custom', 0, {'time': 1800, 'count': len(types), 'types': types, 'strikes': 9, 'haz': {}, 'speedup': False})
        if k == 0:
            p.wait_for_timeout(300); p.evaluate("()=>{Bomb3D.overview();}"); p.wait_for_timeout(700); p.screenshot(path=f'{SHOTS}/j5_blind_3d.png')
            view(p, 'deaf'); p.evaluate("()=>{Bomb3D.overview();}"); p.wait_for_timeout(700); p.screenshot(path=f'{SHOTS}/j5_deaf_3d.png'); view(p, 'blind')
        mods = S(p, 'S.mods.map(m=>m.type)')
        check(f'J5 bomb {k+1} has the requested module types', sorted(mods) == sorted(types), mods)
        for i, t in enumerate(mods):
            ok, st = solve_module(p, i)
            check(f'J5 solve {t} via 3D clicks (no strikes)', ok and st == 0, st)
            if t in ('morse', 'piano', 'monkey', 'symbol', 'soundboard') and k == 1:
                pass
        p.wait_for_selector('#overlay:not(.hidden)', timeout=8000)
        check(f'J5 bomb {k+1}: all modules solved -> BOMB DEFUSED with 0 strikes', 'BOMB DEFUSED' in p.inner_text('#overlay') and S(p, 'S.strikes') == 0, S(p, 'S.strikes'))
    # focused module screenshots for the report
    restart(p, 'custom', 0, {'time': 1800, 'count': 6, 'types': ['monkey', 'soundboard', 'switch', 'maze', 'piano', 'morse'], 'strikes': 9, 'haz': {}, 'speedup': False})
    for role in ('blind', 'deaf'):
        view(p, role)
        for i in range(3):
            p.evaluate(f"()=>Bomb3D.focusOn({i},true)"); p.wait_for_timeout(250); p.screenshot(path=f'{SHOTS}/focus_{role}_{i}.png')
    # Blind-only information
    view(p, 'blind')
    mz = S(p, "S.mods.findIndex(m=>m.type==='monkey')")
    stb = face_colour_stats(p, mz)
    check('R1 Blind sees the hot Monkey-Says part in red and nothing else coloured', stb['red'] > 20 and stb['sat'] == 0, stb)
    view(p, 'deaf')
    std = face_colour_stats(p, mz)
    check('R3 Deaf sees the four Monkey-Says colours', std['sat'] > 50, std)
    view(p, 'blind')
    # R5 feel: Blind's hand shows up for Deaf (solo: same client)
    p.evaluate("()=>{BN.Board.feelAt(0,BN.Board.regions[0][0].id,true)}"); p.wait_for_timeout(150)
    view(p, 'deaf')
    check('R5 Blind feels a part -> Deaf sees the hand marker', p.evaluate("()=>BN.C.points.some(x=>x.from==='blind'&&x.mod===0)"))
    view(p, 'blind')
    # J9 2D fallback: toggle mid-game, solve by clicking flat canvases, toggle back
    p.click('#btnView'); p.wait_for_timeout(400); ready(p)
    check('J9 toggle to 2D keeps the same bomb', S(p, 'BN.Board.mode') == '2d' and p.locator('#main canvas.mod2d').count() == 6)
    ok, st = solve_module(p, 0)
    check('J9 module solved by clicking the flat 2D canvas', ok and st == 0, st)
    p.screenshot(path=f'{SHOTS}/j9_blind_2d.png')
    view(p, 'deaf'); p.screenshot(path=f'{SHOTS}/j9_deaf_2d.png', full_page=True); view(p, 'blind')
    p.click('#btnView'); p.wait_for_timeout(400); ready(p)
    check('J9 back to 3D, solved state kept', S(p, 'BN.Board.mode') == '3d' and S(p, 'S.mods[0].solved'))
    # chaos modules + hazards
    restart(p, 'custom', 0, {'time': 1800, 'count': 1, 'types': ['cable', 'pressure', 'drift', 'balance', 'alarm'], 'strikes': 9, 'haz': {}, 'speedup': False})
    mods = S(p, 'S.mods.map(m=>m.type)')
    check('M12-15 all 4 chaos modules on the bomb', sorted(mods) == ['alarm', 'balance', 'cable', 'drift', 'pressure'], mods)
    p.wait_for_timeout(2500)
    ip = mods.index('pressure'); idr = mods.index('drift'); ib = mods.index('balance'); ia = mods.index('alarm')
    lv0 = p.evaluate(f"()=>MODS.pressure.level(BN.C.S.mods[{ip}],hostNow())")
    click_el(p, ip, 'btn')
    lv1 = p.evaluate(f"()=>MODS.pressure.level(BN.C.S.mods[{ip}],hostNow())")
    check('M12 pressing Pressure lowers the needle', lv1 < lv0, (lv0, lv1))
    click_el(p, idr, 'handle')
    check('M13 pulling the Slider resets it', p.evaluate(f"()=>MODS.drift.level(BN.C.S.mods[{idr}],hostNow())") < 0.05)
    x0 = p.evaluate(f"()=>MODS.balance.pos(BN.C.S.mods[{ib}],hostNow())")
    click_el(p, ib, 'left' if x0 > 0 else 'right')
    x1 = p.evaluate(f"()=>MODS.balance.pos(BN.C.S.mods[{ib}],hostNow())")
    check('M15 Balance nudge moves the needle toward the centre', abs(x1) < abs(x0) + 0.31 and x1 != x0, (x0, x1))
    p.evaluate(f"()=>{{BN.Host.S.mods[{ia}].next=0;}}"); p.wait_for_timeout(400)
    ring = S(p, f'S.mods[{ia}].ring')
    check('M14 Alarm rings 1-3 buttons', 1 <= len(ring) <= 3, ring)
    stb = face_colour_stats(p, ia)
    check('M14 Blind sees the ringing buttons red', stb['red'] > 20, stb)
    for i in ring:
        click_el(p, ia, f'a{i}')
    check('M14 pressing every ringing button silences the Alarm, no strike', S(p, f'S.mods[{ia}].ring.length') == 0 and S(p, 'S.strikes') == 0)
    p.evaluate("()=>{Bomb3D.overview()}"); p.wait_for_timeout(600); p.screenshot(path=f'{SHOTS}/chaos_blind.png')
    view(p, 'deaf'); p.wait_for_timeout(600); p.screenshot(path=f'{SHOTS}/chaos_deaf.png'); view(p, 'blind')
    p.evaluate(f"()=>{{const m=BN.Host.S.mods[{ip}];m.p0=0.999;m.t0=Date.now();}}"); p.wait_for_timeout(500)
    check('M12 Pressure full -> strike', S(p, 'S.strikes') == 1)
    ok, st = solve_module(p, mods.index('cable'))
    p.wait_for_selector('#overlay:not(.hidden)', timeout=5000)
    check('G2 bomb with chaos modules is won when the normal module is solved', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    # hazards
    restart(p, 'custom', 0, {'time': 600, 'count': 2, 'types': ['cable', 'direction'], 'strikes': 9, 'haz': {'outage': 1, 'alarm': 1, 'smoke': 1}, 'speedup': False})
    p.evaluate("()=>{const S=BN.Host.S;S.hazards=[{type:'outage',until:Date.now()+3000},{type:'smoke',mod:0,until:Date.now()+3000}];BN.Host.state()}"); p.wait_for_timeout(400)
    check('G3 outage darkens the screen', 'outage' in p.get_attribute('#game', 'class'))
    before = S(p, 'JSON.stringify(S.mods[0])')
    p.evaluate("()=>Net.send({t:'act',mod:0,a:'cut',arg:0})"); p.evaluate("()=>Net.send({t:'act',mod:0,a:'arrow',arg:'up'})"); p.wait_for_timeout(200)
    check('G3 smoke: host ignores actions on the covered module', S(p, 'JSON.stringify(S.mods[0])') == before)
    p.screenshot(path=f'{SHOTS}/hazard.png')
    # campaign list
    restart(p, 'campaign', 29)
    check('G4 campaign level 30 "Banana King" loads with 8 modules', S(p, 'S.levelName') == 'Banana King' and S(p, 'S.mods.length') == 8)
    p.context.close()

def online_tests(browser):
    pages = [new_page(browser, 700, 760) for _ in range(3)]
    h, a, b = pages
    h.goto(BASE); h.fill('#name', 'Host'); h.click('#btnCreate')
    try:
        h.wait_for_selector('#lobby .cl-code b', timeout=20000)
    except Exception:
        check('J4 host created room via PeerJS broker', False, h.inner_text('#menuMsg')); return
    code = h.inner_text('#lobby .cl-code b').strip()
    check('J4 host created room via PeerJS broker', len(code) == 4, code)
    for pg, nm in [(a, 'Ape'), (b, 'Bonobo')]:
        pg.goto(BASE + '?room=' + code); pg.fill('#name', nm)
        check(f'N1 share link prefills code for {nm}', pg.input_value('#joinCode') == code)
        pg.click('#btnJoin')
    try:
        for pg in (a, b):
            pg.wait_for_selector('#lobby .rolecard', timeout=25000)
        h.wait_for_function("()=>BN.C.L&&BN.C.L.players.length===3", timeout=15000)
    except Exception:
        check('J4 two players joined over WebRTC', False, [a.inner_text('#menuMsg'), b.inner_text('#menuMsg')]); return
    check('J4 two players joined over WebRTC', True)
    roles = {pg: pg.evaluate("()=>myRole()") for pg in pages}
    check('N2 roles auto-assigned distinct', sorted(roles.values()) == ['blind', 'deaf', 'mute'], list(roles.values()))
    a.click('.rolecard[data-role="blind"]'); h.wait_for_timeout(600)
    r2 = {pg: pg.evaluate("()=>myRole()") for pg in pages}
    check('N2 picking a taken role swaps', r2[a] == 'blind' and sorted(r2.values()) == ['blind', 'deaf', 'mute'], list(r2.values()))
    check('N2 non-host has no start button', a.locator('#btnStart').count() == 0)
    h.evaluate("()=>Net.send({t:'setMode',mode:'campaign',level:4})"); h.wait_for_timeout(600)
    check('L2 START hidden until ready', h.locator('#btnStart').count() == 0 and h.locator('#btnReady').count() == 1)
    for pg in pages:
        pg.click('#btnReady'); pg.wait_for_timeout(400)
    h.wait_for_selector('#btnStart:not([disabled])', timeout=8000)
    check('L1 comic lobby: 3 cards, all READY, code shown', h.locator('.cl-card').count() == 3 and h.locator('.cl-rdy.on').count() == 3 and h.inner_text('.cl-code b').strip() == h.evaluate("()=>BN.C.L.code"))
    h.click('#btnStart')
    for pg in pages:
        ready(pg)
    byrole = {pg.evaluate("()=>myRole()"): pg for pg in pages}
    B, M, D = byrole['blind'], byrole['mute'], byrole['deaf']
    for pg in (B, D, h):
        if pg.locator('script[data-solver]').count() == 0:
            pg.add_script_tag(path=os.path.join(HERE, 'solver.js')); pg.evaluate("document.scripts[document.scripts.length-1].dataset.solver=1")
    check('J4 all three see their role view (3D bomb x2, manual)', B.evaluate("()=>BN.Board.mode") == '3d' and D.evaluate("()=>BN.Board.mode") == '3d' and M.locator('.manual').count() == 1 and M.evaluate("()=>!Bomb3D.bomb.visible"))
    # R5 Blind's hand -> Deaf sees it
    try: B.wait_for_function("()=>Bomb3D.settled()", timeout=8000)   # v12: the camera must be still before we pick the hover point (3 browsers share one CPU; the Mute host's first book frame is slow on SwiftShader)
    except Exception: pass
    pt = B.evaluate("()=>{const r=BN.Board.regions[0][0];return BN.Board.where(0,r.id)}")
    B.mouse.move(pt['x'], pt['y']); B.mouse.move(pt['x'] + 2, pt['y'] + 1)
    try: D.wait_for_function("()=>BN.C.points.some(x=>x.from==='blind'&&x.mod===0)", timeout=6000)   # v13: wait for the relay instead of a fixed 0.9 s (3 browsers on one CPU)
    except Exception: pass
    check('J4 R5 Blind hovers a module part -> Deaf sees the hand', D.evaluate("()=>BN.C.points.some(x=>x.from==='blind'&&x.mod===0)"))
    D.evaluate("()=>Net.send({t:'point',mod:1,el:'x'})"); B.wait_for_timeout(500)
    check('R6 Deaf cannot point for Blind any more (host drops it)', not B.evaluate("()=>BN.C.points.some(x=>x.mod===1)"))
    B.evaluate("()=>BN.chatOpen&&BN.chatOpen(true)"); B.fill('#chatin', 'banana time'); B.press('#chatin', 'Enter'); M.wait_for_timeout(800)
    hb = [P_.evaluate("()=>(window.Bomb3D&&Bomb3D.hud?Bomb3D.hud.state().bubbles:[]).map(b=>[b.role,b.kind,b.text])") for P_ in (B, M, D)]
    mbk = M.evaluate("()=>!!(window.Book3D&&Book3D.on)")   # v12: Mute in its full-screen book scene gets bubbles too; classic Mute keeps the chat log
    check('J4 DG4 the chat line is a speech bubble: own for Blind, a scribble over Blind for Deaf, words over Blind for Mute (v12 book; classic Mute: no bubble)', ['blind', 'own', 'banana time'] in hb[0] and hb[1] == ([['blind', 'text', 'banana time']] if mbk else []) and ['blind', 'muffled', ''] in hb[2], (hb, mbk))
    check('J4 Blind chat -> Mute reads it', 'banana time' in M.inner_text('#chatlog'))
    check("J4 Blind chat -> Deaf can't read it", 'banana time' not in D.inner_text('#chatlog') and 'muffled' in D.inner_text('#chatlog'))
    gest(M, 'n4'); D.wait_for_timeout(800)
    check('J6 Mute gesture -> Deaf sees it', D.locator('#gest .gi').count() >= 1 and '>4<' in D.inner_html('#gest'))
    check('J6 Blind page has no gesture strip/content', not B.is_visible('#gest') and B.locator('#gest .gi').count() == 0)
    check('J6 host never forwarded the emote to Blind', B.evaluate("()=>BN.C.gest.length") == 0 and B.evaluate("()=>BN.C.fxLog.filter(k=>k==='emote').length") == 0)
    gest(B, 'yes'); M.wait_for_timeout(800)
    check('J6 Blind can send a gesture -> Mute sees it', M.evaluate("()=>BN.C.gest.some(g=>g.from==='blind'&&g.e==='yes')"))
    gest(M, 'banana', 'blind'); B.wait_for_timeout(800)
    check('J6 R4b banana at Blind is felt only (no sender, no strip)', B.evaluate("()=>BN.C.fxLog.includes('felt')") and B.locator('#gest .gi').count() == 0 and 'something' in B.inner_text('#toasts').lower(), B.inner_text('#toasts'))
    check('J6/V3 Deaf sees the banana throw (3D banana flying)', D.evaluate("()=>BN.C.gest.some(g=>g.e==='banana')"))
    pose_tests(h, B, M, D)
    voice_tests(h, B, M, D)
    D.evaluate("()=>Net.send({t:'act',mod:0,a:'cut',arg:0})"); D.evaluate("()=>Net.send({t:'act',mod:0,a:'arrow',arg:'up'})"); h.wait_for_timeout(500)
    check('R6 Deaf forged action ignored by host', h.evaluate("()=>BN.Host.S.strikes") == 0 and not h.evaluate("()=>BN.Host.S.mods[0].solved"))
    B.screenshot(path=f'{SHOTS}/online_blind.png'); M.screenshot(path=f'{SHOTS}/online_mute.png'); D.screenshot(path=f'{SHOTS}/online_deaf.png')
    types = B.evaluate("()=>BN.C.S.mods.map(m=>m.type)")
    for i, t in enumerate(types):
        ok, st = solve_module(B, i)
        B.wait_for_timeout(300)
        check(f'J4 Blind solves {t} over the network by 3D clicks', h.evaluate(f"()=>BN.Host.S.mods[{i}].solved||BN.Host.S.phase==='won'"), st)
    for pg, nm in [(B, 'blind'), (M, 'mute'), (D, 'deaf')]:
        try:
            pg.wait_for_selector('#overlay:not(.hidden)', timeout=8000)
            check(f'J4 {nm} sees BOMB DEFUSED', 'BOMB DEFUSED' in pg.inner_text('#overlay'))
        except Exception:
            check(f'J4 {nm} sees BOMB DEFUSED', False)

def adbg(p):
    return p.evaluate("()=>Avatars3D.debug()")

def pose_tests(h, B, M, D):
    # J15 P1-P4: avatar poses sync over PeerJS, host-relayed, never to Blind
    try: B.wait_for_function("()=>Bomb3D.settled()", timeout=8000)   # v12: the camera must be still before we pick the hover point (3 browsers share one CPU; the Mute host's first book frame is slow on SwiftShader)
    except Exception: pass
    pt = B.evaluate("()=>{const r=BN.Board.regions[0][0];return BN.Board.where(0,r.id)}")
    for k in range(6):
        B.mouse.move(pt['x'] + k, pt['y'] + (k % 2)); B.wait_for_timeout(120)
    D.wait_for_timeout(700)
    dd = adbg(D)
    check('J15 P1 Blind feels a part -> Deaf gets Blind\'s pose with a reach point', 'blind' in dd['remote'] and dd['rx'] > 0, dd['remote'])
    rb = D.evaluate("()=>{const r=Avatars3D.remote.blind;return r&&r.r}")
    check('J15 R5 Blind\'s 3D arm reaches into the bomb on Deaf\'s screen (stretched toward the module)', rb is not None and dd['rigs']['blind']['stretch'] > 1.2, (rb, dd['rigs']['blind']))
    M.mouse.move(350, 120); M.mouse.move(120, 140)
    try: D.wait_for_function("()=>{const r=Avatars3D.remote.mute;return r&&Math.abs(r.y||0)>0.1&&Math.abs(Avatars3D.rigs.mute.userData.rig.head.rotation.y)>0.1}", timeout=6000)   # pose packets are rate-limited and cross the network
    except Exception: pass
    M.wait_for_timeout(150)
    dm = adbg(D)
    check('J15 P1 Mute turns its head (pointer) -> Deaf sees the head turn', 'mute' in dm['remote'] and abs(dm['rigs']['mute']['head'][0]) > 0.1, dm['rigs']['mute'])
    gest(M, 'yes'); D.wait_for_timeout(900)
    dd = adbg(D)
    check('J12 G3D Mute 👍 -> Deaf sees Mute\'s 3D monkey do a thumbs up (thumb straight, fist)', dd['rigs']['mute']['anim'] == 'yes' and dd['rigs']['mute']['R']['f'][0] < 0.3 and min(dd['rigs']['mute']['R']['f'][1:]) > 0.7, dd['rigs']['mute'])
    D.screenshot(path=f'{SHOTS}/online_deaf_sees_thumbsup.png')
    M.evaluate("()=>Avatars3D.setCam('orbit')"); M.wait_for_timeout(300)   # Mute's default is the first-person seat; the van cam shows its own monkey
    gest(M, 'n7'); M.wait_for_timeout(900)
    mm = adbg(M)
    check('J12 G3D Mute sees its own monkey count 7 on two hands in the van cam', mm['rigs']['mute']['anim'] == 'n7' and mm['rigs']['mute']['visible'], mm['rigs']['mute'])
    M.screenshot(path=f'{SHOTS}/online_mute_n7.png')
    bb = adbg(B)
    check('J15 P3/R4a Blind got no pose packets and its monkeys never gesture', bb['rx'] == 0 and all(v['anim'] is None for v in bb['rigs'].values()) and bb['remote'] == [], bb)
    pose_msgs = h.evaluate("()=>BN.Host.poseRelayed||0")
    sent = B.evaluate("()=>Avatars3D.sent")
    check('J15 P4 pose messages are small (< 90 bytes) and sent', 0 < len(sent) < 90, sent)

def vdbg(p):
    return p.evaluate("()=>Voice.debug()")

def voice_tests(h, B, M, D):
    check('J7 mic button visible for all roles online', all(pg.is_visible('#btnMic') for pg in (B, M, D)))
    check('J7 Mute button is a listen toggle, not a mic', '🎙' not in M.inner_text('#btnMic'))
    D.evaluate("()=>{window.__gum=navigator.mediaDevices.getUserMedia;navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('denied'),{name:'NotAllowedError'}))}")
    D.click('#btnMic'); D.wait_for_timeout(500)
    check('J7 R7b mic denied -> notice, still off', 'mic' in D.inner_text('#toasts').lower() and not vdbg(D)['micOn'], D.inner_text('#toasts'))
    D.evaluate("()=>BN.chatOpen&&BN.chatOpen(true)"); D.fill('#chatin', 'still typing'); D.press('#chatin', 'Enter'); M.wait_for_timeout(600)
    check('J7 R7b chat still works after mic denied', 'still typing' in M.inner_text('#chatlog'))
    D.evaluate("()=>{navigator.mediaDevices.getUserMedia=window.__gum}")
    for pg in (B, D):
        pg.click('#btnMic')
    M.click('#btnMic'); M.wait_for_timeout(200); M.click('#btnMic')
    for _ in range(30):
        B.wait_for_timeout(500)
        vb, vm, vd = vdbg(B), vdbg(M), vdbg(D)
        if vm['inLive'] == 2 and vb['inLive'] == 1 and vd['inLive'] == 1 and vm['inBytes'] > 0 and vb['inBytes'] > 0 and vd['inBytes'] > 0:
            break
    check('J7 Blind has a live outgoing mic track and sends bytes', vb['micLive'] and vb['outBytes'] > 0, vb)
    check('J7 Deaf has a live outgoing mic track and sends bytes', vd['micLive'] and vd['outBytes'] > 0, vd)
    check('J7 Mute captured no mic and sends nothing', not vm['micLive'] and vm['outCalls'] == 0 and vm['gum'] == 0, vm)
    check('J7 Mute receives 2 live streams (Blind + Deaf) with audio bytes', vm['inLive'] == 2 and vm['inBytes'] > 0 and sorted(vm['inRoles']) == ['blind', 'deaf'], vm)
    check('J7 Blind receives exactly 1 stream, from Deaf', vb['inLive'] == 1 and vb['inRoles'] == ['deaf'] and vb['inBytes'] > 0, vb)
    check('J13 A3 Deaf receives Blind\'s voice (1 stream, bytes)', vd['inLive'] == 1 and vd['inRoles'] == ['blind'] and vd['inBytes'] > 0, vd)
    check('J13 A3 Deaf: every voice stream goes through the bus, <audio> elements muted', vd['viaBus'] == 1 and vd['elsMuted'] == vd['audioEls'] == 1, vd)
    check('J13 A2 Deaf bus is muffled (lowpass <= 400 Hz), Blind/Mute clear, no bypass', vd['bus']['muffled'] and vd['bus']['lowpassHz'] <= 400 and not vb['bus']['muffled'] and not vm['bus']['muffled']
          and vd['bus']['bypass'] == vb['bus']['bypass'] == vm['bus']['bypass'] == 0, (vd['bus'], vb['bus'], vm['bus']))
    check('J7 Mute and Blind voice also goes through the bus (clear chain)', vm['viaBus'] == 2 and vb['viaBus'] == 1, (vm, vb))
    check('J7 Blind calls Mute+Deaf, Deaf calls Blind+Mute', sorted(vb['outRoles']) == ['deaf', 'mute'] and sorted(vd['outRoles']) == ['blind', 'mute'], (vb['outRoles'], vd['outRoles']))
    M.evaluate("""()=>{const ac=new AudioContext();const o=ac.createOscillator();const d=ac.createMediaStreamDestination();o.connect(d);o.start();
      const ids=BN.C.L.players.filter(p=>p.role!=='mute').map(p=>p.id);for(const id of ids)Net.peer.call(id,d.stream);}""")
    B.wait_for_timeout(2500)
    vb2, vd2 = vdbg(B), vdbg(D)
    check('J7 R7a forged call from Mute rejected by Blind and Deaf', vb2['inLive'] == 1 and vd2['inLive'] == 1 and vd2['audioEls'] == 1, (vb2, vd2))
    h.evaluate("()=>{const S=BN.Host.S;S.hazards=[{type:'alarm',until:Date.now()+3000}];BN.Host.state()}"); M.wait_for_timeout(500)
    check('J7 R7c alarm mutes incoming voice', vdbg(M)['mutedEls'] == 2)
    M.wait_for_timeout(3200)
    check('J7 R7c voice back after alarm', vdbg(M)['mutedEls'] == 0)

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                            args=['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns',
                                  '--allow-loopback-in-peer-connection', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] + GL)
    if '--solo-skip' not in sys.argv:
        solo_tests(br)
    if ONLINE:
        online_tests(br)
    br.close()

fails = [r for r in results if not r[1]]
print(f'\n{len(results)-len(fails)}/{len(results)} checks passed')
json.dump(results, open(os.path.join(SHOTS, 'results.json'), 'w'), indent=1)
sys.exit(1 if fails else 0)
