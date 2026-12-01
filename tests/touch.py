"""J10 phone journey (390x844, touch only): tap a module = zoom in (no action), drag = rotate (no action),
✋ Feel mode = touch without pressing, tap = act; gesture wheel by touch; 2D fallback by touch."""
import os, sys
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

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8777/'
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'shots')
ok_all = True
def check(n, c, i=''):
    global ok_all; ok_all &= bool(c); print(('PASS ' if c else 'FAIL ') + n + (' :: ' + str(i) if i else ''), flush=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'] + GL)
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    p = ctx.new_page(); p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    cdp = ctx.new_cdp_session(p)
    p.goto(BASE); p.tap('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("()=>Net.send({t:'setMode',mode:'campaign',level:0})")
    p.tap('#btnStart')
    p.wait_for_function("()=>BN.C.S&&BN.Board.mode==='3d'&&BN.Board.regions[0]&&BN.Board.regions[0].length")
    p.wait_for_timeout(600)
    p.screenshot(path=f'{SHOTS}/phone_blind_overview.png')
    sol = p.evaluate("()=>{const m=BN.C.S.mods[0];const c=BN.C.S.rules.cable[m.cables.length][m.light];return m.cables.indexOf(c)}")
    # 1) tap in overview only zooms in
    pt = p.evaluate("()=>{const c=regionCenter(BN.Board.regions[0][0]);const q=Bomb3D.project(0,c[0],c[1]);return {x:q[0],y:q[1],px:Bomb3D.slotPx(0)}}")
    check('phone overview: module is small on screen (needs zoom)', pt['px'] < 300, pt['px'])
    p.touchscreen.tap(pt['x'], pt['y']); p.wait_for_timeout(700)
    check('tap on a module zooms in (focus) and does not cut', p.evaluate("()=>Bomb3D.focus") == 0 and p.evaluate("()=>BN.C.S.mods[0].cut.every(x=>!x)"))
    p.screenshot(path=f'{SHOTS}/phone_blind_focus.png')
    # 2) drag rotates, no action
    yaw0 = p.evaluate("()=>Bomb3D.tyaw"); box = p.locator('.b3d canvas').bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    for k in range(1, 8):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + k * 15, 'y': y}]}); p.wait_for_timeout(30)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); p.wait_for_timeout(400)
    check('touch drag rotates the bomb without acting', abs(p.evaluate("()=>Bomb3D.tyaw") - yaw0) > 0.3 and p.evaluate("()=>BN.C.S.mods[0].cut.every(x=>!x)") and p.evaluate("()=>BN.C.S.strikes") == 0)
    # 3) feel mode: touching doesn't press
    p.tap('#btnPoint'); p.wait_for_timeout(100)
    q = p.evaluate(f"()=>BN.Board.where(0,'c{(sol+1)%2}')"); p.wait_for_timeout(100); p.touchscreen.tap(q['x'], q['y']); p.wait_for_timeout(300)
    check('✋ Feel mode: tap touches (hand sent) but does not cut', p.evaluate("()=>BN.C.S.mods[0].cut.every(x=>!x)") and p.evaluate("()=>!!BN.Board.feel"))
    p.tap('#btnPoint'); p.wait_for_timeout(100)
    # 4) tap the right cable
    q = p.evaluate(f"()=>BN.Board.where(0,'c{sol}')"); p.wait_for_timeout(100); p.touchscreen.tap(q['x'], q['y']); p.wait_for_timeout(500)
    check('tap on the right cable (zoomed in) wins on a phone', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    p.wait_for_timeout(400)
    check('the winning tap does not ghost-click the result screen (still level 1, result shown)', p.evaluate("()=>BN.C.S.level") == 0 and p.is_visible('#rLobby'))
    p.screenshot(path=f'{SHOTS}/phone_win.png')
    # 5) gestures by touch + R4a
    p.tap('#rLobby'); p.wait_for_selector('#btnStart'); p.tap('#btnStart')
    p.wait_for_function("()=>BN.C.S&&BN.C.S.phase==='play'"); p.tap('#solobar button[data-role="mute"]'); p.wait_for_timeout(200)
    gest(p, 'slap', 'deaf', tap=True); p.wait_for_timeout(300)
    check('gesture wheel works by touch', p.locator('#gest .gi').count() == 1)
    p.tap('#solobar button[data-role="blind"]'); p.wait_for_timeout(200)
    check('R4a phone view-as-Blind hides the gesture', not p.is_visible('#gest') and p.locator('#gest .gi').count() == 0)
    # 6) 2D fallback by touch
    p.tap('#btnView'); p.wait_for_function("()=>BN.Board.mode==='2d'&&BN.Board.regions[0]&&BN.Board.regions[0].length")
    sol = p.evaluate("()=>{const m=BN.C.S.mods[0];const c=BN.C.S.rules.cable[m.cables.length][m.light];return m.cables.indexOf(c)}")
    q = p.evaluate(f"()=>BN.Board.where(0,'c{sol}')"); p.touchscreen.tap(q['x'], q['y']); p.wait_for_timeout(400)
    check('2D fallback: tap on the right cable wins', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    p.evaluate("()=>BN.Board.setPref('3d')")
    br.close()
print('ALL OK' if ok_all else 'SOME FAILED'); sys.exit(0 if ok_all else 1)
