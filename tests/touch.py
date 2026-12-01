"""Phone journey: touch-only Blind holds the button (real touch events via CDP) and taps wires."""
import os, sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'
ok_all = True
def check(n, c, i=''):
    global ok_all; ok_all &= bool(c); print(('PASS ' if c else 'FAIL ') + n + (' :: ' + str(i) if i else ''), flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    p = ctx.new_page(); p.on('pageerror', lambda e: print('PAGEERROR', e))
    cdp = ctx.new_cdp_session(p)
    p.goto(BASE); p.tap('#btnSolo'); p.wait_for_selector('#btnStart')
    cust = {'time': 600, 'count': 1, 'types': ['button'], 'strikes': 3, 'haz': {}, 'simonLen': 3, 'speedup': False}
    p.evaluate("c=>Net.send({t:'setMode',mode:'custom',custom:c})", cust)
    p.tap('#btnStart'); p.wait_for_selector('.bigbtn')
    for _ in range(40):
        if p.evaluate("()=>BN.C.S.mods[0].sol") == 'hold': break
        p.evaluate("()=>Net.send({t:'start'})"); p.wait_for_timeout(50)
    check('found a hold-button bomb', p.evaluate("()=>BN.C.S.mods[0].sol") == 'hold')
    box = p.locator('.bigbtn').bounding_box(); x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    p.wait_for_timeout(1000)
    check('touch hold registers on host (button held, strip lit)', p.evaluate("()=>BN.C.S.mods[0].held") and p.locator('.strip.lit').count() == 1)
    d = p.evaluate("()=>{const S=BN.C.S,R=S.rules.button.strip,s=S.mods[0].strip;return R[s]!==undefined?R[s]:R.other}")
    for _ in range(150):
        if str(d) in p.evaluate("()=>fmtTime(BN.C.S.timeLeft)"): break
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + 1, 'y': y}]})
        p.wait_for_timeout(100)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    p.wait_for_timeout(400)
    check('touch release on the right digit solves the button', p.evaluate("()=>BN.C.S.mods[0].solved"), p.evaluate("()=>BN.C.S.strikes"))
    # wires by tap
    cust.update(types=['wires'])
    p.evaluate("()=>Net.send({t:'toLobby'})"); p.wait_for_selector('#btnStart')
    p.evaluate("c=>Net.send({t:'setMode',mode:'custom',custom:c})", cust); p.tap('#btnStart'); p.wait_for_selector('.wire')
    sol = p.evaluate("()=>BN.C.S.mods[0].sol"); p.tap(f'.wire[data-arg="{sol}"]'); p.wait_for_timeout(400)
    check('tap on correct wire wins on a phone', 'BOMB DEFUSED' in p.inner_text('#overlay'))
    p.tap('#rLobby'); p.wait_for_selector('#btnStart')
    p.tap('#btnStart'); p.wait_for_selector('.wire'); p.tap('#solobar button[data-role="mute"]'); p.wait_for_timeout(150); p.tap('#btnEmote'); p.tap('.we[data-e="slap"][data-target="deaf"]'); p.wait_for_timeout(300)
    check('gesture wheel works by touch', p.locator('#gest .gi').count() == 1)
    p.tap('#solobar button[data-role="blind"]'); p.wait_for_timeout(150)
    check('R4a phone view-as-Blind hides the gesture', not p.is_visible('#gest') and p.locator('#gest .gi').count() == 0)
    br.close()
print('ALL OK' if ok_all else 'SOME FAILED'); sys.exit(0 if ok_all else 1)
