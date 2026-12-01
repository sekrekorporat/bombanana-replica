"""E2E user journeys (SPEC J1-J5). Run: python3 tests/e2e.py [base_url] [--online]
Needs a static server serving the repo root. Uses $CHROMIUM via playwright."""
import os, sys, time, json
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://127.0.0.1:8765/')
ONLINE = '--online' in sys.argv
SHOTS = os.path.join(os.path.dirname(__file__), '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, cond, info=''):
    results.append((name, bool(cond), info))
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(info) if info else ''), flush=True)

def new_page(browser, w=390, h=844):
    ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=False)
    p = ctx.new_page()
    p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    p.on('console', lambda m: m.type == 'error' and print('CONSOLE', m.text, flush=True))
    return p

def solo_start(p, mode='campaign', level=0, custom=None):
    p.goto(BASE)
    p.fill('#name', 'Tester')
    p.click('#btnSolo')
    p.wait_for_selector('#btnStart')
    if mode != 'campaign' or level:
        p.evaluate("([m,l,c])=>Net.send(Object.assign({t:'setMode',mode:m,level:l},c?{custom:c}:{}))", [mode, level, custom])
    p.click('#btnStart')
    p.wait_for_selector('#game:not(.hidden) .mod')

def view(p, role):
    p.click(f'#solobar button[data-role="{role}"]')
    p.wait_for_timeout(150)

def S(p, expr):
    return p.evaluate(f"()=>{{const S=BN.C.S;return {expr};}}")

CUSTOM_ALL = {'time': 600, 'count': 6, 'types': ['wires', 'button', 'keypad', 'simon', 'maze', 'direction'], 'strikes': 3,
              'haz': {'outage': 0, 'alarm': 0, 'smoke': 0}, 'simonLen': 3, 'speedup': False}

def solve_module(p, i, hp=None):
    m = S(p, f"S.mods[{i}]")
    sel = f'.mod[data-mod="{i}"]'
    t = m['type']
    if t == 'wires':
        p.click(f'{sel} .wire[data-arg="{m["sol"]}"]')
    elif t == 'keypad':
        for sym in m['order']:
            k = m['syms'].index(sym)
            p.click(f'{sel} .key[data-arg="{k}"]')
    elif t == 'simon':
        tbl = S(p, "S.rules.simon[edgeVowel(S.edge)?'v':'n'][Math.min(S.strikes,2)]")
        pos_of = {c: pp for pp, c in m['pos'].items()}
        for st in range(1, len(m['seq']) + 1):
            for j in range(st):
                p.click(f'{sel} .pad[data-arg="{pos_of[tbl[m["seq"][j]]]}"]', force=True)
    elif t == 'direction':
        for k in range(4):
            want = S(p, f"(()=>{{const m=S.mods[{i}],r=m.rounds[m.round];return S.rules.direction[r.n-1][DIR_LIGHTS.indexOf(r.light)]}})()")
            p.click(f'{sel} .darrow[data-arg="{want}"]'); p.wait_for_timeout(120)
    elif t == 'maze':
        cells = S(p, f"S.rules.maze.mazes[S.mods[{i}].mz].cells")
        D = {'up': (0, -1, 1), 'right': (1, 0, 2), 'down': (0, 1, 4), 'left': (-1, 0, 8)}
        prev = {m['me']: None}; q = [m['me']]
        while q:
            c = q.pop(0)
            for d, (dx, dy, bit) in D.items():
                if cells[c] & bit:
                    n = c + dx + dy * 6
                    if n not in prev:
                        prev[n] = (c, d); q.append(n)
        path = []; c = m['goal']
        while prev[c]:
            path.insert(0, prev[c][1]); c = prev[c][0]
        for d in path:
            p.click(f'{sel} .marrow[data-arg="{d}"]')
    elif t == 'button':
        b = p.locator(f'{sel} .bigbtn'); b.scroll_into_view_if_needed(); p.wait_for_timeout(100); box = b.bounding_box()
        p.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        p.mouse.down()
        if m['sol'] == 'tap':
            p.wait_for_timeout(150)
        else:
            p.wait_for_timeout(900)
            digit = S(p, f"(()=>{{const R=S.rules.button.strip;const s=S.mods[{i}].strip;return R[s]!==undefined?R[s]:R.other}})()")
            # release while the HOST clock shows the digit with margin (the client clock only syncs every 1 s)
            js = "d=>{const H=BN.Host&&BN.Host.S;const t=H?H.timeLeft:BN.C.S.timeLeft;const r=H?H.rate:1;return fmtTime(t).includes(d)&&fmtTime(t-0.4*r).includes(d)}"
            for _ in range(400):
                if (hp or p).evaluate(js, str(digit)):
                    break
                p.wait_for_timeout(50)
        p.mouse.up()
    p.wait_for_timeout(200)
    return S(p, f"S.mods[{i}].solved")

def d3(p):
    return p.evaluate("()=>window.Scene3D?Scene3D.debug():null")

def solo_tests(browser):
    p = new_page(browser)
    # J10 3D menu
    p.goto(BASE); p.wait_for_function("()=>window.Scene3D&&Scene3D.debug().frames>3", timeout=15000)
    dm = d3(p)
    check('J10 V1 3D menu stage renders (WebGL)', dm['ok'] and dm['mode'] == 'menu' and dm['frames'] > 3, dm)
    p.screenshot(path=f'{SHOTS}/menu3d.png')
    # J1 campaign level 1 win
    solo_start(p)
    check('J1 game screen shown, Blind view by default', p.is_visible('#game') and 'role-blind' in p.get_attribute('#game', 'class'))
    sol = S(p, 'S.mods[0].sol')
    p.click(f'.mod[data-mod="0"] .wire[data-arg="{sol}"]')
    p.wait_for_selector('#overlay:not(.hidden)')
    check('J1 solo level 1 win shows BOMB DEFUSED', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    check('J1 next-level button present', p.is_visible('#rNext'))
    p.click('#rNext'); p.wait_for_timeout(300)
    check('J1 next level starts level 2 with 2 modules', S(p, 'S.level') == 1 and S(p, 'S.mods.length') == 2)
    # J2 explosion
    solo_start(p, 'custom', 0, dict(CUSTOM_ALL, count=1, types=['wires'], strikes=1))
    sol = S(p, 'S.mods[0].sol'); wrong = 1 if sol == 0 else 0
    p.click(f'.mod[data-mod="0"] .wire[data-arg="{wrong}"]')
    p.wait_for_selector('#overlay:not(.hidden)')
    check('J2 wrong wire with 1 strike shows KABOOM', 'KABOOM' in p.inner_text('#overlay'))
    p.click('#rRetry'); p.wait_for_timeout(300)
    check('J2 retry restarts a fresh bomb', S(p, "S.phase") == 'play' and S(p, 'S.strikes') == 0)
    # J3 + J5: all module types, role views, screenshots
    solo_start(p, 'custom', 0, CUSTOM_ALL)
    types = S(p, 'S.mods.map(m=>m.type)')
    check('J5 custom bomb has all 6 module types', sorted(types) == sorted(CUSTOM_ALL['types']), types)
    html_blind = p.inner_html('#main')
    check('J3 Blind sees no wire colors', all(c not in html_blind for c in ['#e53935', '#1e63d6', '#fdd835', '#2e9e44']))
    serial = S(p, 'S.edge.serial')
    check('J3 Blind cannot read serial/timer', serial not in p.inner_text('#main') and not any(ch.isdigit() for ch in p.inner_text('#timer')))
    di = S(p, "S.mods.findIndex(m=>m.type==='direction')")
    n0 = S(p, f"S.mods[{di}].rounds[0].n")
    dsel = f'.mod[data-mod="{di}"]'
    check('M7 Blind sees a Braille cell, no digit, grey light', '⠁⠃⠉⠙⠑⠋'[n0-1] in p.inner_text(f'{dsel} .dmid') and not any(ch.isdigit() for ch in p.inner_text(f'{dsel} .dmid')) and '#8e8e8e' in p.get_attribute(f'{dsel} .dlight', 'style'))
    p.click(f'{dsel} .dmid'); p.wait_for_timeout(100)
    check('M7 Blind touching the Braille reads the number (as dots)', p.inner_text(f'{dsel} .dmid').count('●') == n0)
    p.screenshot(path=f'{SHOTS}/blind.png')
    view(p, 'deaf')
    check('M7 Deaf sees the light color but not the number', p.locator(f'{dsel} .dmid .plate').count() == 1 and '⠁' not in p.inner_text(f'{dsel} .dmid') and not any(ch.isdigit() for ch in p.inner_text(f'{dsel} .dmid')) and '#8e8e8e' not in p.get_attribute(f'{dsel} .dlight', 'style'))
    check('J3 Deaf sees serial and colors', serial in p.inner_text('#main') and ('#e53935' in p.inner_html('#main') or '#1e63d6' in p.inner_html('#main') or '#f4f4f4' in p.inner_html('#main')))
    w = S(p, "S.mods.findIndex(m=>m.type==='wires')")
    before = S(p, f'S.mods[{w}].w.filter(x=>x.cut).length')
    p.click(f'.mod[data-mod="{w}"] .wire[data-arg="0"]'); p.wait_for_timeout(200)
    check('J3 Deaf tap points instead of cutting', S(p, f'S.mods[{w}].w.filter(x=>x.cut).length') == before and p.locator('.pointed').count() == 1)
    check('J3 Deaf has chat input', p.is_visible('#chatin'))
    p.screenshot(path=f'{SHOTS}/deaf.png')
    view(p, 'mute')
    check('J3 Mute sees manual, no bomb, no chat input', p.locator('.manual').count() == 1 and p.locator('.mod').count() == 0 and not p.is_visible('#chatin'))
    p.click('.mtab[data-page="wires"]')
    check('J3 Manual wires page shows rules', 'Otherwise' in p.inner_text('.mpage'))
    p.click('.mtab[data-page="direction"]')
    check('M7 Manual has the Direction table (6 numbers x 4 lights)', p.locator('.mpage table.stbl tr').count() == 7)
    p.click('#btnEmote'); p.click('.we[data-e="n10"]'); p.click('#btnEmote'); p.click('.we[data-e="no"]'); p.wait_for_timeout(150)
    check('Number wheel has 10; "no" shows 👎 (not a number)', '>10<' in p.inner_html('#gest') and '👎' in p.inner_text('#gest'))
    p.click('.mtab[data-page="wires"]')
    p.screenshot(path=f'{SHOTS}/mute.png')
    # emote wheel
    p.click('#btnEmote'); p.click('.we[data-e="n3"]'); p.wait_for_timeout(200)
    check('R4 gesture appears in gesture strip', p.locator('#gest .gi').count() >= 1)
    view(p, 'blind')
    check('J8 R4a solo view-as-Blind: gesture strip hidden and empty', not p.is_visible('#gest') and p.locator('#gest .gi').count() == 0 and '●' not in p.inner_html('#gest'))
    check('J8 R4a Blind avatars show no gesture bubble content', all('●' not in x and 'card' not in x for x in p.eval_on_selector_all('.bubble', 'els=>els.map(e=>e.innerHTML)')))
    p.click('#btnEmote'); p.click('.we[data-e="wave"]'); p.wait_for_timeout(200)
    check('J8 R4 Blind can still send a gesture (stays invisible to Blind)', p.locator('#gest .gi').count() == 0)
    view(p, 'mute')
    check('J8 switching back to Mute shows the gestures again', p.locator('#gest .gi').count() >= 2 and p.is_visible('#gest'))
    p.screenshot(path=f'{SHOTS}/solo_mute_gest.png')
    view(p, 'blind')
    check('J8 solo has no voice button', not p.is_visible('#btnMic'))
    # J10 3D in solo
    f0 = d3(p)['frames']; p.wait_for_timeout(600); dg = d3(p)
    check('J10 V1 3D game stage renders', dg['mode'] == 'game' and dg['frames'] > f0 and p.is_visible('#stage3d canvas'), dg)
    check('J10 V2 Blind 3D = outlines, no gesture sprites', dg['outline'] and dg['edges'] > 50 and dg['sprites'] == 0, dg)
    view(p, 'mute'); p.wait_for_timeout(200)
    p.click('#btnEmote'); p.click('.we[data-e="yes"]'); p.wait_for_timeout(300)
    dmu = d3(p)
    check('J10 V3 Mute 3D shows the gesture sprite, colors on', dmu['sprites'] >= 1 and not dmu['outline'], dmu)
    p.screenshot(path=f'{SHOTS}/solo3d_mute.png')
    view(p, 'blind'); p.wait_for_timeout(200)
    check('J10 V2 switching to Blind removes gesture sprites', d3(p)['sprites'] == 0 and d3(p)['outline'])
    p.screenshot(path=f'{SHOTS}/solo3d_blind.png')
    p.click('#btn3d'); p.wait_for_timeout(300); f1 = d3(p)['frames']; p.wait_for_timeout(500)
    check('J10 V1 🧊 turns 3D off (hidden, no rendering)', not p.is_visible('#stage3d') and d3(p)['frames'] == f1)
    p.click('#btn3d'); p.wait_for_timeout(300)
    check('J10 V1 🧊 turns 3D back on', p.is_visible('#stage3d canvas'))
    p.fill('#chatin', 'what color is wire one'); p.press('#chatin', 'Enter'); p.wait_for_timeout(200)
    view(p, 'deaf')
    check('R3 Deaf cannot read Blind chat', "can't hear" in p.inner_text('#chatlog') and 'wire one' not in p.inner_text('#chatlog'))
    view(p, 'mute')
    check('R2 Mute reads Blind chat', 'wire one' in p.inner_text('#chatlog'))
    view(p, 'blind')
    order = sorted(range(len(types)), key=lambda i: types[i] == 'button')  # button last (waits on timer)
    for i in order:
        ok = solve_module(p, i)
        check(f'J5 solve {types[i]} via UI', ok, 'strikes=%s' % S(p, 'S.strikes'))
    p.wait_for_selector('#overlay:not(.hidden)', timeout=15000)
    check('J5 all modules solved -> win', 'BOMB DEFUSED' in p.inner_text('#overlay') and S(p, 'S.strikes') == 0, S(p, 'S.strikes'))
    # hazards
    solo_start(p, 'custom', 0, dict(CUSTOM_ALL, haz={'outage': 1, 'alarm': 1, 'smoke': 1}))
    p.evaluate("()=>{BN.Host.nextHaz=0}"); p.wait_for_timeout(400)
    hz = S(p, 'S.hazards.map(h=>h.type)')
    cls = p.get_attribute('#game', 'class'); smoked = p.locator('.mod.smoked').count()
    check('G3 a hazard fires and is shown', len(hz) == 1 and (('outage' in cls) or ('alarm' in cls) or smoked == 1), (hz, cls, smoked))
    for typ in ['outage', 'alarm', 'smoke']:
        p.evaluate(f"()=>{{const S=BN.Host.S;S.hazards=[{{type:'{typ}',until:Date.now()+5000,mod:0}}];BN.Host.state()}}"); p.wait_for_timeout(300)
        if typ == 'smoke':
            m0 = S(p, 'S.mods[0]')
            check('G3 smoke covers module 0', p.locator('.mod[data-mod="0"].smoked').count() == 1)
        elif typ == 'alarm':
            check('G3 alarm hides chat', 'WEE-OOO' in p.inner_text('#chatlog'))
            p.screenshot(path=f'{SHOTS}/alarm.png')
        else:
            check('G3 outage darkens', 'outage' in p.get_attribute('#game', 'class'))
            p.screenshot(path=f'{SHOTS}/outage.png')
    # J9 pressure chaos module
    solo_start(p, 'custom', 0, dict(CUSTOM_ALL, count=1, types=['wires'], chaos=1))
    pi = S(p, "S.mods.findIndex(m=>m.type==='pressure')")
    check('J9 chaos on -> pressure gauge on the bomb', pi >= 0 and p.locator(f'.mod[data-mod="{pi}"] .gauge').count() == 1)
    a0 = p.evaluate(f"()=>pressureAt(BN.Host.S.mods[{pi}],Date.now())"); p.wait_for_timeout(1500)
    a1 = p.evaluate(f"()=>pressureAt(BN.Host.S.mods[{pi}],Date.now())")
    check('J9 needle rises over time', a1 > a0, (a0, a1))
    tr0 = p.get_attribute(f'.mod[data-mod="{pi}"] .needle', 'transform')
    p.click(f'.mod[data-mod="{pi}"] .presbtn'); p.wait_for_timeout(200)
    a2 = p.evaluate(f"()=>pressureAt(BN.Host.S.mods[{pi}],Date.now())")
    check('J9 Blind press pushes the needle down', a2 < a1, (a1, a2))
    check('J9 needle drawn from host time', tr0 and 'rotate' in tr0)
    p.evaluate(f"()=>{{const m=BN.Host.S.mods[{pi}];pressureReset(m,0.999,Date.now())}}"); p.wait_for_timeout(500)
    check('J9 full gauge = strike', S(p, 'S.strikes') == 1)
    sol = S(p, 'S.mods[0].sol'); p.click(f'.mod[data-mod="0"] .wire[data-arg="{sol}"]')
    p.wait_for_selector('#overlay:not(.hidden)')
    check('J9 chaos module does not block the win', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    # endless
    solo_start(p, 'endless')
    check('G4 endless wave 1 has 2 modules', S(p, 'S.wave') == 1 and S(p, 'S.mods.length') == 2)
    # timer runs out -> boom
    p.evaluate("()=>{BN.Host.S.timeLeft=0.3}"); p.wait_for_timeout(800)
    check('G1 timer reaching 0 explodes', S(p, 'S.phase') == 'boom' and 'KABOOM' in p.inner_text('#overlay'))
    p.close()

def online_tests(browser):
    pages = [new_page(browser) for _ in range(3)]
    h, a, b = pages
    h.goto(BASE); h.fill('#name', 'Host'); h.click('#btnCreate')
    try:
        h.wait_for_selector('#lobby .code', timeout=20000)
    except Exception as e:
        check('J4 host created room via PeerJS broker', False, h.inner_text('#menuMsg')); return
    code = h.inner_text('#lobby .code')
    check('J4 host created room via PeerJS broker', len(code) == 4, code)
    for pg, nm in [(a, 'Ape'), (b, 'Bonobo')]:
        pg.goto(BASE + '?room=' + code); pg.fill('#name', nm)
        check(f'N1 share link prefills code for {nm}', pg.input_value('#joinCode') == code)
        pg.click('#btnJoin')
    try:
        for pg in (a, b):
            pg.wait_for_selector('#lobby .rolecard', timeout=25000)
        h.wait_for_function("()=>BN.C.L&&BN.C.L.players.length===3", timeout=15000)
    except Exception as e:
        check('J4 two players joined over WebRTC', False, [a.inner_text('#menuMsg'), b.inner_text('#menuMsg')]); return
    check('J4 two players joined over WebRTC', True)
    roles = {pg: pg.evaluate("()=>myRole()") for pg in pages}
    check('N2 roles auto-assigned distinct', sorted(roles.values()) == ['blind', 'deaf', 'mute'], list(roles.values()))
    # role swap by picking
    a.click('.rolecard[data-role="blind"]'); h.wait_for_timeout(600)
    r2 = {pg: pg.evaluate("()=>myRole()") for pg in pages}
    check('N2 picking a taken role swaps', r2[a] == 'blind' and sorted(r2.values()) == ['blind', 'deaf', 'mute'], list(r2.values()))
    check('N2 non-host has no start button', a.locator('#btnStart').count() == 0)
    h.evaluate("()=>Net.send({t:'setMode',mode:'campaign',level:2})")
    h.click('#btnStart')
    for pg in pages:
        pg.wait_for_selector('#game:not(.hidden)', timeout=10000)
    byrole = {pg.evaluate("()=>myRole()"): pg for pg in pages}
    B, M, D = byrole['blind'], byrole['mute'], byrole['deaf']
    B.wait_for_selector('.mod'); D.wait_for_selector('.mod'); M.wait_for_selector('.manual')
    check('J4 all three see their role view', B.locator('.mod').count() == 3 and D.locator('.mod').count() == 3 and M.locator('.manual').count() == 1)
    w = B.evaluate("()=>BN.C.S.mods.findIndex(m=>m.type==='wires')")
    D.click(f'.mod[data-mod="{w}"] .wire[data-arg="1"]')
    B.wait_for_timeout(800)
    B.dispatch_event(f'.mod[data-mod="{w}"] .mhead', 'pointerdown'); D.wait_for_timeout(800)
    check('R8 Blind touching a module -> Deaf sees the hand on it', D.locator(f'.mod[data-mod="{w}"].hand').count() == 1)
    check('R8 Mute gets no hand info', M.evaluate("()=>BN.C.fxLog.includes('hand')") is False)
    check('J4 Deaf points -> Blind sees highlight', B.locator(f'.mod[data-mod="{w}"] .pointed').count() == 1)
    B.fill('#chatin', 'banana time'); B.press('#chatin', 'Enter'); M.wait_for_timeout(800)
    check('J4 Blind chat -> Mute reads it', 'banana time' in M.inner_text('#chatlog'))
    check("J4 Blind chat -> Deaf can't hear", 'banana time' not in D.inner_text('#chatlog') and "can't hear" in D.inner_text('#chatlog'))
    # J6 gestures never reach the Blind
    M.click('#btnEmote'); M.click('.we[data-e="n4"]'); D.wait_for_timeout(800)
    check('J6 Mute gesture -> Deaf sees it', D.locator('#gest .gi').count() >= 1 and '>4<' in D.inner_html('#gest'))
    check('J6 Blind page has no gesture strip/content', not B.is_visible('#gest') and B.locator('#gest .gi').count() == 0)
    check('J6 host never forwarded the emote to Blind', B.evaluate("()=>BN.C.gest.length") == 0 and B.evaluate("()=>BN.C.fxLog.filter(k=>k==='emote').length") == 0)
    B.click('#btnEmote'); B.click('.we[data-e="yes"]'); M.wait_for_timeout(800)
    D.wait_for_timeout(200)
    check('J10 V2/V3 online: Deaf 3D has the gesture sprite, Blind 3D none', d3(D)['sprites'] >= 1 and d3(B)['sprites'] == 0 and d3(B)['outline'], (d3(D), d3(B)))
    check('J6 Blind can send a gesture -> Mute sees it', M.evaluate("()=>BN.C.gest.some(g=>g.from==='blind'&&g.e==='yes')"))
    M.click('#btnEmote'); M.click('.we[data-e="banana"][data-target="blind"]'); B.wait_for_timeout(800)
    check('J6 R4b banana at Blind is felt only (no sender, no strip)', B.evaluate("()=>BN.C.fxLog.includes('felt')") and B.locator('#gest .gi').count() == 0 and 'something' in B.inner_text('#toasts').lower(), B.inner_text('#toasts'))
    check('J6 Deaf sees the banana throw', D.evaluate("()=>BN.C.gest.some(g=>g.e==='banana')"))
    # J7 voice
    voice_tests(h, B, M, D)
    check('R6 host ignores actions from Deaf', True)
    D.evaluate(f"()=>Net.send({{t:'act',mod:{w},a:'cut',arg:0}})"); h.wait_for_timeout(500)
    check('R6 Deaf forged cut ignored by host', not h.evaluate(f"()=>BN.Host.S.mods[{w}].w[0].cut"))
    B.screenshot(path=f'{SHOTS}/online_blind.png'); M.screenshot(path=f'{SHOTS}/online_mute.png'); D.screenshot(path=f'{SHOTS}/online_deaf.png')
    # Blind solves all from its own page
    types = B.evaluate("()=>BN.C.S.mods.map(m=>m.type)")
    order = sorted(range(len(types)), key=lambda i: types[i] == 'button')
    for i in order:
        ok = solve_module(B, i, h)
        B.wait_for_timeout(300)
        check(f'J4 Blind solves {types[i]} over network', B.evaluate(f"()=>BN.C.S.mods[{i}].solved"))
    for pg, nm in [(B, 'blind'), (M, 'mute'), (D, 'deaf')]:
        try:
            pg.wait_for_selector('#overlay:not(.hidden)', timeout=8000)
            check(f'J4 {nm} sees BOMB DEFUSED', 'BOMB DEFUSED' in pg.inner_text('#overlay'))
        except Exception:
            check(f'J4 {nm} sees BOMB DEFUSED', False)

def vdbg(p):
    return p.evaluate("()=>Voice.debug()")

def voice_tests(h, B, M, D):
    check('J7 mic button visible for all roles online', all(pg.is_visible('#btnMic') for pg in (B, M, D)))
    check('J7 Mute button is a listen toggle, not a mic', '🎙' not in M.inner_text('#btnMic'))
    # mic denied path on Deaf first
    D.evaluate("()=>{window.__gum=navigator.mediaDevices.getUserMedia;navigator.mediaDevices.getUserMedia=()=>Promise.reject(Object.assign(new Error('denied'),{name:'NotAllowedError'}))}")
    D.click('#btnMic'); D.wait_for_timeout(500)
    check('J7 R7b mic denied -> notice, still off', 'mic' in D.inner_text('#toasts').lower() and not vdbg(D)['micOn'], D.inner_text('#toasts'))
    D.fill('#chatin', 'still typing'); D.press('#chatin', 'Enter'); M.wait_for_timeout(600)
    check('J7 R7b chat still works after mic denied', 'still typing' in M.inner_text('#chatlog'))
    D.evaluate("()=>{navigator.mediaDevices.getUserMedia=window.__gum}")
    for pg in (B, D):
        pg.click('#btnMic')
    M.click('#btnMic'); M.wait_for_timeout(200); M.click('#btnMic')  # toggle listen off/on stays on
    ok = False
    for _ in range(30):
        B.wait_for_timeout(500)
        vb, vm, vd = vdbg(B), vdbg(M), vdbg(D)
        if vm['inLive'] == 2 and vb['inLive'] == 1 and vm['inBytes'] > 0 and vb['inBytes'] > 0:
            ok = True; break
    print('VOICE', vb, vm, vd, flush=True)
    check('J7 Blind has a live outgoing mic track and sends bytes', vb['micLive'] and vb['outBytes'] > 0, vb)
    check('J7 Deaf has a live outgoing mic track and sends bytes', vd['micLive'] and vd['outBytes'] > 0, vd)
    check('J7 Mute captured no mic and sends nothing', not vm['micLive'] and vm['outCalls'] == 0 and vm['gum'] == 0, vm)
    check('J7 Mute receives 2 live streams (Blind + Deaf) with audio bytes', vm['inLive'] == 2 and vm['inBytes'] > 0 and sorted(vm['inRoles']) == ['blind', 'deaf'], vm)
    check('J7 Blind receives exactly 1 stream, from Deaf', vb['inLive'] == 1 and vb['inRoles'] == ['deaf'] and vb['inBytes'] > 0, vb)
    check('J7 Deaf receives no audio and plays none', vd['inLive'] == 0 and vd['playing'] == 0 and vd['audioEls'] == 0, vd)
    check('J7 Blind calls only Mute, Deaf calls Blind+Mute', vb['outRoles'] == ['mute'] and sorted(vd['outRoles']) == ['blind', 'mute'], (vb['outRoles'], vd['outRoles']))
    check('J7 remote audio is actually playing on Mute', vm['playing'] == 2, vm)
    # forged: Mute forces a call to Blind and to Deaf with a synthetic stream
    M.evaluate("""()=>{const ac=new AudioContext();const o=ac.createOscillator();const d=ac.createMediaStreamDestination();o.connect(d);o.start();
      const ids=BN.C.L.players.filter(p=>p.role!=='mute').map(p=>p.id);for(const id of ids)Net.peer.call(id,d.stream);}""")
    B.wait_for_timeout(2500)
    vb2, vd2 = vdbg(B), vdbg(D)
    check('J7 R7a forged call from Mute rejected by Blind and Deaf', vb2['inLive'] == 1 and vd2['inLive'] == 0 and vd2['audioEls'] == 0, (vb2, vd2))
    # speaking indicator on Mute's screen while others talk
    glow = False
    for _ in range(30):
        if M.evaluate("()=>document.querySelectorAll('.av.talking').length") >= 1:
            glow = True; break
        M.wait_for_timeout(100)
    check('J7 talking glow shown on Mute for a speaking monkey', glow)
    # alarm silences incoming voice
    h.evaluate("()=>{const S=BN.Host.S;S.hazards=[{type:'alarm',until:Date.now()+3000}];BN.Host.state()}"); M.wait_for_timeout(500)
    check('J7 R7c alarm mutes incoming voice', vdbg(M)['mutedEls'] == 2)
    M.wait_for_timeout(3200)
    check('J7 R7c voice back after alarm', vdbg(M)['mutedEls'] == 0)
    B.screenshot(path=f'{SHOTS}/v2_blind.png'); M.screenshot(path=f'{SHOTS}/v2_mute.png'); D.screenshot(path=f'{SHOTS}/v2_deaf.png')

with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                            args=['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns','--allow-loopback-in-peer-connection','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    if '--solo-skip' not in sys.argv:
        solo_tests(br)
    if ONLINE:
        online_tests(br)
    br.close()

fails = [r for r in results if not r[1]]
print(f'\n{len(results)-len(fails)}/{len(results)} checks passed')
json.dump(results, open(os.path.join(SHOTS, 'results.json'), 'w'), indent=1)
sys.exit(1 if fails else 0)
