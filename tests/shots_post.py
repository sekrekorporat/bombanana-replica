"""Screenshots of the three role views (3D) for the release post. python3 tests/shots_post.py <base_url> <out_dir>"""
import os, sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8777/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/tmp/postshots'
os.makedirs(OUT, exist_ok=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--disable-dev-shm-usage'] + GL)
    p = b.new_context(viewport={'width': 960, 'height': 800}, device_scale_factor=1.5).new_page()
    errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(BASE); p.fill('#name', 'Monyet'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("()=>Net.send({t:'setMode',mode:'custom',custom:{time:600,count:5,types:['cable','monkey','soundboard','morse','direction','pressure'],strikes:3,haz:{},speedup:false}})")
    p.click('#btnStart'); p.wait_for_timeout(1500)
    p.evaluate("()=>{const t=document.getElementById('toasts');if(t)t.innerHTML='';}")
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_timeout(300)
    p.evaluate("()=>{Bomb3D.tyaw=-0.35;Bomb3D.tpitch=0.22;Bomb3D.overview();}"); p.wait_for_timeout(1800)
    p.evaluate("()=>{const t=document.getElementById('toasts');if(t)t.innerHTML='';}")
    p.screenshot(path=f'{OUT}/1_deaf.png')
    p.click('#solobar button[data-role="blind"]'); p.wait_for_timeout(300)
    i = p.evaluate("()=>BN.C.S.mods.findIndex(m=>m.type==='soundboard')")
    p.evaluate(f"()=>Bomb3D.focusOn({i},false)"); p.wait_for_timeout(1500)
    p.screenshot(path=f'{OUT}/2_blind.png')
    p.click('#solobar button[data-role="mute"]'); p.wait_for_timeout(300)
    p.click('.mtab[data-page="monkey"]'); p.wait_for_timeout(300)
    p.screenshot(path=f'{OUT}/3_mute.png')
    print('errors', errs)
    b.close()
