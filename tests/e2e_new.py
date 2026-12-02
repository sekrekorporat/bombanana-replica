"""E2E for the v4 features (SPEC J20–J26): first-person seat, look-around, explosion physics, sound + music, saves,
controller, reconnect. Run: python3 tests/e2e_new.py [base_url] [--no-online]
Same setup as tests/e2e.py (Chromium + SwiftShader, static server on the repo root)."""
import os, sys, json, time
from playwright.sync_api import sync_playwright

BASE = next((a for a in sys.argv[1:] if a.startswith('http')), 'http://127.0.0.1:8777/')
ONLINE = '--no-online' not in sys.argv
HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(HERE, '..', 'shots'); os.makedirs(SHOTS, exist_ok=True)
GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
results = []

def check(name, cond, info=''):
    results.append((name, bool(cond), info))
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(info) if info != '' else ''), flush=True)

def new_page(browser, w=1100, h=820):
    p = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1).new_page()
    p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    p.on('console', lambda m: m.type == 'error' and 'favicon' not in m.text and print('CONSOLE', m.text, flush=True))
    return p

CUSTOM = {'time': 600, 'count': 6, 'types': ['cable', 'monkey', 'soundboard', 'morse', 'direction', 'piano'], 'strikes': 3, 'haz': {}, 'speedup': False}

def solo_start(p, mode='custom', level=0, custom=CUSTOM, q=''):
    p.goto(BASE + q); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("([m,l,c])=>Net.send(Object.assign({t:'setMode',mode:m,level:l},c?{custom:c}:{}))", [mode, level, custom])
    p.click('#btnStart'); p.wait_for_selector('#game:not(.hidden)')
    p.wait_for_function("()=>BN.C.S&&BN.Board.regions.length===BN.C.S.mods.length&&BN.Board.regions.every(r=>r&&r.length)", timeout=15000)

def settle(p, ms=1500):
    try: p.wait_for_function("()=>Bomb3D.settled()", timeout=ms + 4000)
    except Exception: pass
    p.wait_for_timeout(150)

def cam_dir(p):
    return p.evaluate("()=>Bomb3D.camera.getWorldDirection(Bomb3D.cam.clone()).toArray()")

def solo(browser):
    p = new_page(browser)
    solo_start(p); p.click('#solobar button[data-role="deaf"]'); p.wait_for_timeout(400); settle(p)
    # ---------- J20 seat
    d = p.evaluate("""()=>{const V=Bomb3D,r=V.renderer.domElement.getBoundingClientRect();const on={};
      for(const k of ['blind','mute']){const m=V.monkeys[k];const q=m.position.clone();q.y+=0.2;q.project(V.camera);on[k]=[+q.x.toFixed(2),+q.y.toFixed(2),m.visible];}
      const tb=V.van.table.position.y;return {rx:V.bomb.rotation.x,by:V.bomb.position.y,cam:V.camera.position.toArray(),table:tb,on,w:r.width,h:r.height,px:V.slotPx(0)};}""")
    check('J20 CAM1 the case lies back on the table (tilt ~ -0.85 rad)', -1.0 < d['rx'] < -0.7, d['rx'])
    check('J20 CAM1 camera sits at the seat: above the table, in front of the case', d['cam'][1] > d['table'] + 2 and d['cam'][2] > 4.5 and abs(d['cam'][0]) < 0.2, d['cam'])
    check('J20 CAM1 both other monkeys are on screen from the seat', all(abs(v[0]) < 1 and abs(v[1]) < 1 and v[2] for v in d['on'].values()), d['on'])
    check('J20 CAM1 the whole case fits: modules are small until you lean in (Deaf sees them from the side, B14)', 30 < d['px'] < 300, d['px'])
    p.screenshot(path=f'{SHOTS}/v4_seat_deaf.png')
    # lean in: camera faces the module squarely
    p.evaluate("()=>Bomb3D.focusOn(4,false)"); settle(p)
    f = p.evaluate("()=>{const V=Bomb3D;const w=V.slotWorld(4,V.pitch,V.yaw);const d=V.camera.getWorldDirection(V.cam.clone());return {dot:-(d.x*w.n.x+d.y*w.n.y+d.z*w.n.z),px:V.slotPx(4),rx:V.bomb.rotation.x};}")
    check('J20 CAM1 lean-in looks straight at the module, the case stays tilted on the table', f['dot'] > 0.97 and f['px'] > 300 and f['rx'] < -0.7, f)
    p.evaluate("()=>Bomb3D.overview()"); settle(p)
    # ---------- J21 look around
    box = p.locator('.b3d canvas').bounding_box()
    vx, vy = box['x'] + 40, box['y'] + box['height'] * 0.35
    cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] * 0.62
    hit = p.evaluate(f"()=>[Bomb3D.onBomb({vx},{vy}),Bomb3D.onBomb({cx},{cy})]")
    check('J21 picking knows van from case', hit == [False, True], hit)
    before = p.evaluate("()=>JSON.stringify(BN.C.S.mods)+BN.C.S.strikes"); d0 = cam_dir(p); yaw0 = p.evaluate("()=>Bomb3D.tyaw")
    p.mouse.move(vx, vy); p.mouse.down(); p.mouse.move(vx + 90, vy + 10, steps=5); p.mouse.move(vx + 200, vy + 30, steps=5); p.mouse.up(); settle(p)
    d1 = cam_dir(p); st = p.evaluate("()=>({ly:Bomb3D.tlookYaw,lp:Bomb3D.tlookPitch,yaw:Bomb3D.tyaw,head:Avatars3D.local.y,focus:Bomb3D.focus})")
    check('J21 CAM2 dragging the van turns your head, not the bomb', abs(st['ly']) > 0.5 and abs(d1[0] - d0[0]) > 0.3 and st['yaw'] == yaw0 and st['focus'] == -1, (st, d0, d1))
    check('J21 CAM2 your monkey\'s head follows your look', abs(st['head']) > 0.3, st['head'])
    check('J21 looking around never touches the bomb', p.evaluate("()=>JSON.stringify(BN.C.S.mods)+BN.C.S.strikes") == before)
    p.screenshot(path=f'{SHOTS}/v4_look.png')
    p.mouse.dblclick(vx, vy); settle(p)
    check('J21 CAM2 double-click looks back at the bomb', abs(p.evaluate("()=>Bomb3D.tlookYaw")) < 0.01)
    p.mouse.move(cx, cy); p.mouse.down(); p.mouse.move(cx + 120, cy, steps=6); p.mouse.up(); p.wait_for_timeout(200)
    st = p.evaluate("()=>({ly:Bomb3D.tlookYaw,yaw:Bomb3D.tyaw})")
    check('J21 dragging the case turns the bomb, not your head', abs(st['yaw'] - yaw0) > 0.5 and abs(st['ly']) < 0.01, st)
    p.evaluate("()=>Bomb3D.home()"); settle(p)
    # ---------- C7a own hands in first person
    p.click('#btnEmote'); p.wait_for_selector('.bw-root.on'); p.click('.bw-st[data-id="yes"]')
    try: p.wait_for_function("()=>Avatars3D.rigs.deaf.visible", timeout=3000, polling=30)   # wait for the hand, not for a number of frames
    except Exception:
        # the software renderer can stall ~1.5 s when the wheel closes (also in v10) and miss the 2.2 s gesture: gesture once more
        p.evaluate("()=>{Net.send({t:'emote',e:'yes',target:null});}")
        try: p.wait_for_function("()=>Avatars3D.rigs.deaf.visible", timeout=6000, polling=30)
        except Exception: pass
    hnd = p.evaluate("()=>{const g=Avatars3D.rigs.deaf,rg=g.userData.rig;const w=rg.arms[-1].wr.getWorldPosition(Bomb3D.cam.clone());w.project(Bomb3D.camera);return {vis:g.visible,head:rg.head.visible,body:rg.body.visible,x:+w.x.toFixed(2),y:+w.y.toFixed(2),anim:Avatars3D.anim.deaf&&Avatars3D.anim.deaf.e};}")
    check('C7a first person: your own gloved hand comes into view while you gesture (no head/body)', hnd['vis'] and not hnd['head'] and not hnd['body'] and abs(hnd['x']) < 1 and -1.05 < hnd['y'] < 0.6 and hnd['anim'] == 'yes', hnd)
    p.screenshot(path=f'{SHOTS}/v4_own_hand.png')
    oth = p.evaluate("()=>['blind','mute'].map(k=>{const rg=Avatars3D.rigs[k].userData.rig;return Avatars3D.rigs[k].visible&&rg.head.visible&&rg.body.visible;})")
    check('C7a the other monkeys keep their heads and bodies (also after solo view switches)', all(oth), oth)
    p.wait_for_timeout(3600)
    check('C7a the hands drop out of view after the gesture', p.evaluate("()=>!Avatars3D.rigs.deaf.visible"))
    # ---------- J25 controller (mocked Gamepad API)
    p.evaluate("()=>{window._gp={connected:true,axes:[0,0,0.9,0],buttons:Array.from({length:17},()=>({pressed:false}))};navigator.getGamepads=()=>[window._gp];}")
    try: p.wait_for_function("()=>Bomb3D.tlookYaw<-0.25", timeout=8000)   # frame-rate independent (the machine may be busy)
    except Exception: pass
    ly = p.evaluate("()=>Bomb3D.tlookYaw")
    check('J25 PAD1 right stick turns the camera', ly < -0.25, ly)
    p.evaluate("()=>{_gp.axes=[0,0,0,0];_gp.buttons[1]={pressed:true};}")
    try: p.wait_for_function("()=>Math.abs(Bomb3D.tlookYaw)<0.01", timeout=8000)
    except Exception: pass
    p.evaluate("()=>{_gp.buttons[1]={pressed:false};}"); p.wait_for_timeout(350); settle(p)
    check('J25 PAD1 B re-centres the view', abs(p.evaluate("()=>Bomb3D.tlookYaw")) < 0.01)
    p.evaluate("()=>{const V=Bomb3D,r=V.renderer.domElement.getBoundingClientRect();const q=V.project(2,256,256);V.padXY=[(q[0]-r.left)/r.width,(q[1]-r.top)/r.height];_gp.buttons[0]={pressed:true};}")
    try: p.wait_for_function("()=>Bomb3D.focus===2", timeout=8000)
    except Exception: pass
    p.evaluate("()=>{_gp.buttons[0]={pressed:false};}"); p.wait_for_timeout(350)
    check('J25 PAD1 A at the cursor leans in on that module; cursor ✛ shown', p.evaluate("()=>Bomb3D.focus") == 2 and p.is_visible('.padcur'), p.evaluate("()=>Bomb3D.focus"))
    p.evaluate("()=>{_gp.buttons[1]={pressed:true};}")
    try: p.wait_for_function("()=>Bomb3D.focus===-1", timeout=8000)
    except Exception: pass
    p.evaluate("()=>{_gp.buttons[1]={pressed:false};navigator.getGamepads=()=>[];}"); p.wait_for_timeout(300)
    check('J25 PAD1 B goes back to the seat', p.evaluate("()=>Bomb3D.focus") == -1)
    # ---------- J23 sound
    p.wait_for_timeout(600)
    s0 = p.evaluate("()=>({on:SFX.music.on,steps:SFX.music.steps,state:SFX.ctx&&SFX.ctx.state,count:SFX.count,amb:!!SFX._amb,bus:ABus.debug()})")
    p.wait_for_timeout(1200)
    s1 = p.evaluate("()=>({steps:SFX.music.steps,count:SFX.count,bus:ABus.debug()})")
    check('J23 SND4 music scheduler runs during the bomb (audio context running)', s0['on'] and s0['state'] == 'running' and s1['steps'] > s0['steps'] + 3, (s0['steps'], s1['steps'], s0['state']))
    check('J23 SND1 every voice goes through the role bus, nothing bypasses; ambience on', s1['bus']['routed'] > s0['bus']['routed'] and s1['bus']['bypass'] == 0 and s0['amb'], s1['bus'])
    check('J23 SND1 Deaf view: bus muffled (lowpass <= 400 Hz) while music plays', s1['bus']['muffled'] and s1['bus']['lowpassHz'] <= 400, s1['bus'])
    p.evaluate("()=>{BN.Host.S.timeLeft=25;BN.Host.state();}"); p.wait_for_timeout(1400)
    check('J23 SND4 music speeds up under 30 s', p.evaluate("()=>SFX.music.tense") is True)
    p.evaluate("()=>{BN.Host.S.timeLeft=500;BN.Host.state();}")
    v = p.evaluate("()=>{applySettings({master:1,sfx:0.5,music:0,voice:0.4,sens:1.5,hints:false});return {vol:SFX.vol,km:SFX.k('music'),ks:SFX.k(),sens:Bomb3D.sens,hints:!document.getElementById('keyhints').classList.contains('hidden'),voice:Voice.vol};}")
    check('J23 SND5 settings apply live (music off, effects 50 %, voice 40 %, look speed, key hints)', v['km'] == 0 and abs(v['ks'] - 0.625) < 0.01 and v['sens'] == 1.5 and not v['hints'] and v['voice'] == 0.4, v)
    p.evaluate("()=>applySettings({master:1,sfx:0.8,music:0.5,voice:1,sens:1,hints:true})")
    p.click('#btnSound'); off = p.evaluate("()=>({k:SFX.k(),m:SFX.music.on})"); p.click('#btnSound'); on = p.evaluate("()=>({k:SFX.k(),m:SFX.music.on})")
    check('J23 SND5 🔊 mutes everything (music too) and brings it back', off == {'k': 0, 'm': False} and on['k'] > 0 and on['m'], (off, on))
    duck = p.evaluate("()=>{const d=SFX.duck;document.querySelector('#solobar button[data-role=blind]').click();const b=SFX.duck;document.querySelector('#solobar button[data-role=deaf]').click();return [d,b,SFX.duck,SFX.music.PENT[0]];}")
    check('SND4a music is ducked for Blind (module sounds stay clear); loop is in C', duck[0] == 1 and duck[1] == 0.45 and duck[2] == 1 and abs(duck[3] - 261.6) < 0.1, duck)
    p.wait_for_timeout(500)
    # ---------- V9a outage
    p.evaluate("()=>{BN.Host.S.hazards.push({type:'outage',until:Date.now()+2500});BN.Host.state();}"); p.wait_for_timeout(700)
    o = p.evaluate("()=>({dark:Bomb3D.dark,power:Bomb3D.van.power,face:Bomb3D.slots[0].mesh.material.color.r,cls:document.getElementById('game').className})")
    check('J23 V9a outage: van dark, module faces dimmed, page only vignettes', o['dark'] and o['power'] is False and o['face'] < 0.2 and 'outage' in o['cls'] and 'o3d' in o['cls'], o)
    p.screenshot(path=f'{SHOTS}/v4_outage.png')
    p.wait_for_timeout(2400)
    o = p.evaluate("()=>({dark:Bomb3D.dark,face:Bomb3D.slots[0].mesh.material.color.r})")
    check('J23 V9a power comes back', not o['dark'] and o['face'] == 1, o)
    # ---------- G7 Role Swap (solo: the view moves on to the next role)
    r0 = p.evaluate("()=>myRole()"); ok = p.evaluate("()=>BN.Host.swapRoles()"); p.wait_for_timeout(400)
    r1 = p.evaluate("()=>({role:myRole(),swapped:BN.C.S.swapped,toast:document.getElementById('toasts').innerText,host:Object.values(BN.Host.players)[0].role})")
    check('G7 Role Swap: every role changes at once (solo view moves on), announced', ok and r1['role'] != r0 and r1['swapped'] and 'ROLE SWAP' in r1['toast'] and r1['host'] == r1['role'], (r0, r1))
    # ---------- J22 boom physics
    p.evaluate("()=>BN.Host.end('boom')"); p.wait_for_timeout(350)
    b0 = p.evaluate("()=>({n:Bomb3D.debris.length,tmp:Bomb3D.debris.filter(d=>d.tmp).length,p:Bomb3D.van.loose[0].position.toArray(),music:SFX.music.on})")
    p.wait_for_timeout(1300); p.screenshot(path=f'{SHOTS}/v4_boom.png')
    b1 = p.evaluate("()=>({p:Bomb3D.van.loose[0].position.toArray()})")
    moved = sum(abs(a - b) for a, b in zip(b0['p'], b1['p']))
    check('J22 PHY1 KABOOM: props + shrapnel fly', b0['n'] >= 20 and b0['tmp'] >= 16 and moved > 0.3, (b0['n'], b0['tmp'], moved))
    check('J22 music stops on KABOOM', b0['music'] is False)
    rp = p.evaluate("()=>{const r=document.querySelector('#overlay .report');return r?{txt:r.innerText.replace(/\\s+/g,' '),grade:r.querySelector('.rp-grade').textContent}:null;}")
    check('A11a KABOOM shows the REPORT card (LEVEL / TIME / MISTAKE) with grade F', rp is not None and 'REPORT' in rp['txt'] and 'MISTAKE' in rp['txt'] and rp['grade'] == 'F', rp)
    try: p.wait_for_function("()=>Bomb3D.debris.every(d=>d.rest>0.6)", timeout=12000); rest = True
    except Exception: rest = False
    inside = p.evaluate("()=>Bomb3D.debris.every(d=>Math.abs(d.o.position.x)<=8.7&&d.o.position.y>=Bomb3D.van.floorY&&d.o.position.y<=5.3)")
    check('J22 PHY1 debris settles inside the van (bounces on table/floor/walls)', rest and inside, (rest, inside))
    home = p.evaluate("()=>Bomb3D.debris.find(d=>!d.tmp).p0.toArray()")
    p.evaluate("()=>Net.send({t:'start'})"); p.wait_for_function("()=>BN.C.S&&BN.C.S.phase==='play'"); p.wait_for_timeout(500)
    b2 = p.evaluate("()=>({n:Bomb3D.debris.length,mood:Bomb3D.mood,music:SFX.music.on})")
    check('J22 PHY1 next bomb: props restored, shrapnel gone, music back', b2['n'] == 0 and b2['mood'] is None and b2['music'], b2)
    # ---------- GFX1 shadows (forced on for this page)
    q = new_page(browser, 900, 700)
    q.goto(BASE + '?shadows=1'); q.fill('#name', 'Shade'); q.click('#btnSolo'); q.wait_for_selector('#btnStart'); q.click('#btnStart'); q.wait_for_selector('#game:not(.hidden)'); q.wait_for_timeout(1500)
    sh = q.evaluate("()=>({on:Bomb3D.shadows,map:Bomb3D.renderer.shadowMap.enabled,sun:Bomb3D.sun.castShadow,soft:Bomb3D.soft,cast:Bomb3D.monkeys.deaf.children[0].castShadow,recv:Bomb3D.van.table.children[0].receiveShadow})")
    check('GFX1 ?shadows=1: shadow maps on, monkeys cast, table receives', sh['on'] and sh['map'] and sh['sun'] and sh['cast'] and sh['recv'], sh)
    q.click('#solobar button[data-role="deaf"]'); q.wait_for_timeout(1200); q.screenshot(path=f'{SHOTS}/v4_shadows.png')
    q.click('#solobar button[data-role="mute"]'); q.wait_for_timeout(1200)
    g = q.evaluate("()=>({gift:Avatars3D.cloth.visible,parts:Avatars3D.cloth.children.length,bomb:Bomb3D.bomb.visible,manual:!!document.querySelector('#main .manual')})")
    check('V5 Mute: a wrapped present sits where the bomb is (never the bomb), manual shown', g['gift'] and g['parts'] >= 5 and not g['bomb'] and g['manual'], g)
    q.screenshot(path=f'{SHOTS}/v4_mute.png')
    d = p.evaluate("()=>({on:Bomb3D.shadows,soft:Bomb3D.soft})")
    check('GFX1 software renderer: shadows off by default (quality tier)', d['soft'] and not d['on'], d)
    q.context.close()
    # ---------- J24 saves
    p.evaluate("()=>{localStorage.removeItem('bnr_times');localStorage.removeItem('bnr_cleared');}")
    solo_start(p, 'campaign', 0, None); p.wait_for_timeout(1100)
    p.evaluate("()=>{BN.Host.S.mods.forEach(m=>m.solved=true);BN.Host.end('won');}"); p.wait_for_selector('#overlay:not(.hidden)')
    e = p.evaluate("()=>({end:BN.C.S.end,times:JSON.parse(localStorage.getItem('bnr_times')||'{}'),txt:document.getElementById('overlay').innerText,grade:document.querySelector('#overlay .rp-grade').textContent})")
    check('A11a a clean fast win is graded S on the REPORT', e['grade'] == 'S', e['grade'])
    check('J24 SAVE1 win stores the best time and shows it on the card', e['end'].get('used', 0) >= 1 and e['end'].get('record') and '0' in e['times'] and 'Defused in' in e['txt'] and 'new record' in e['txt'], (e['end'], e['times']))
    p.evaluate("()=>Net.send({t:'setMode',mode:'campaign',level:4})"); p.wait_for_timeout(200)
    p.goto(BASE); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    L = p.evaluate("()=>({level:BN.C.L.level,cleared:BN.C.L.cleared,times:BN.C.L.times})")
    check('J24 SAVE1 after a reload: last level, ⭐ and best time are still there', L['level'] == 4 and 0 in L['cleared'] and '0' in L['times'], L)
    p.context.close()

def online(browser):
    h = new_page(browser, 900, 760); c = new_page(browser, 900, 760)
    h.goto(BASE); h.fill('#name', 'Host'); h.click('#btnCreate')
    try: h.wait_for_selector('#lobby .cl-code b', timeout=25000)
    except Exception:
        check('J26 host created a room (PeerJS broker)', False, h.inner_text('#menuMsg')); return
    code = h.inner_text('#lobby .cl-code b').strip()
    c.goto(BASE + '?room=' + code); c.fill('#name', 'Ape'); c.click('#btnJoin')
    try: h.wait_for_function("()=>BN.C.L&&BN.C.L.players.length===2", timeout=25000)
    except Exception:
        check('J26 client joined', False, c.inner_text('#menuMsg')); return
    h.evaluate("()=>BN.Host.start(1)"); c.wait_for_function("()=>BN.C.S&&BN.C.S.phase==='play'", timeout=10000)
    role0 = c.evaluate("()=>myRole()"); id0 = c.evaluate("()=>Net.myId")
    # 1) only the data link dies (same Peer)
    c.evaluate("()=>Net.conn.close()")
    try: c.wait_for_function("()=>Net.conn&&Net.conn.open&&!Net.recon&&!document.getElementById('recon')", timeout=20000); ok = True
    except Exception: ok = False
    h.wait_for_timeout(800)
    st = h.evaluate("()=>BN.Host.pub().players.map(p=>[p.name,p.role,p.gone])")
    check('J26 NET1 data link cut mid-bomb: client reconnects by itself, same role, bomb still running', ok and c.evaluate("()=>myRole()") == role0 and c.evaluate("()=>BN.C.S&&BN.C.S.phase") == 'play' and len(st) == 2 and not any(x[2] for x in st), (ok, st))
    # 2) the whole Peer dies (new peer id): host keeps the seat (NET2) until the client is back
    c.evaluate("()=>Net.peer.destroy()")
    try: h.wait_for_function("()=>BN.Host.pub().players.some(p=>p.gone)", timeout=8000); kept = True
    except Exception: kept = False
    try: c.wait_for_function("()=>Net.conn&&Net.conn.open&&!Net.recon&&Net.peer&&!Net.peer.destroyed", timeout=30000); ok = True
    except Exception: ok = False
    h.wait_for_function("()=>BN.Host.pub().players.every(p=>!p.gone)", timeout=8000) if ok else None
    st = h.evaluate("()=>BN.Host.pub().players.map(p=>[p.name,p.role,p.gone])"); id1 = c.evaluate("()=>Net.myId")
    c.wait_for_timeout(500)
    check('J26 NET2 peer lost: host keeps the seat, the client comes back under a new id with the same role and the live bomb',
          ok and id1 != id0 and c.evaluate("()=>myRole()") == role0 and c.evaluate("()=>BN.C.S&&BN.C.S.phase") == 'play' and len(st) == 2 and not any(x[2] for x in st) and c.evaluate("()=>BN.C.id===Net.myId"), (kept, ok, st, id0, id1))
    check('J26 NET2 the seat was marked as kept while the player was away', kept)
    # lobby extras are checked on a second host page below (code hide, per-player volume)
    # Role Swap online: both players trade roles, voice links are recomputed
    hr0 = h.evaluate("()=>myRole()"); cr0 = c.evaluate("()=>myRole()")
    h.evaluate("()=>BN.Host.swapRoles()")
    try: c.wait_for_function("(r)=>myRole()!==r", arg=cr0, timeout=6000)
    except Exception: pass
    hr1 = h.evaluate("()=>myRole()"); cr1 = c.evaluate("()=>myRole()")
    check('G7 Role Swap online: the two players trade roles, each screen re-renders for the new role', hr1 == cr0 and cr1 == hr0 and ('role-' + cr1) in c.get_attribute('#game', 'class'), (hr0, cr0, hr1, cr1))
    # 3) leaving on purpose frees the seat at once
    c.evaluate("()=>Net.leave()"); c.goto('about:blank')
    try: h.wait_for_function("()=>BN.Host.pub().players.length===1", timeout=8000); gone = True
    except Exception: gone = False
    check('J26 leaving on purpose frees the seat at once', gone, h.evaluate("()=>BN.Host.pub().players.map(p=>[p.name,p.gone])"))
    h.context.close(); c.context.close()
    # ---------- X4a / A9: hide the lobby code, per-player voice volume
    h2 = new_page(browser, 900, 760); c2 = new_page(browser, 900, 760)
    h2.goto(BASE); h2.fill('#name', 'Host2'); h2.click('#btnCreate')
    try: h2.wait_for_selector('#lobby .cl-code b', timeout=25000)
    except Exception:
        check('X4a second room created', False); return
    code2 = h2.inner_text('#lobby .cl-code b').strip()
    q0 = (h2.locator('.cl-card.cl-empty svg.cl-q').count(), h2.locator('.cl-card.me svg.cl-q').count(), h2.locator('.cl-card.me svg').count())
    check('J28 A15 roles nobody took show a "?" silhouette, mine shows my monkey', q0 == (2, 0, 1), q0)
    h2.click('[data-eye]'); hid = h2.inner_text('#lobby .cl-code b').strip(); h2.click('[data-eye]'); back = h2.inner_text('#lobby .cl-code b').strip()
    check('X4a 👁 hides the lobby code and shows it again', len(code2) == 4 and hid == '••••' and back == code2, (code2, hid, back))
    c2.goto(BASE + '?room=' + code2); c2.fill('#name', 'Ape2'); c2.click('#btnJoin')
    try: h2.wait_for_selector('#lobby .cl-vol', timeout=25000); got = True
    except Exception: got = False
    check('J28 A15 a second player leaves one "?" silhouette', got and h2.locator('.cl-card.cl-empty svg.cl-q').count() == 1, h2.locator('.cl-card.cl-empty svg.cl-q').count())
    v = h2.evaluate("()=>{const s=document.querySelector('#lobby .cl-vol');if(!s)return null;s.value=30;s.oninput();return {pvol:Voice.pvol,id:s.dataset.vol};}") if got else None
    check('A9 per-player voice volume slider in the lobby sets that player\'s gain', got and v and abs(list(v['pvol'].values())[0] - 0.3) < 0.01 and v['id'] in v['pvol'], v)
    h2.context.close(); c2.context.close()

def v7(browser):
    """SPEC v7: J27 seats on three sides, J29 colour-blind letters (solo)."""
    p = new_page(browser, 1100, 820); solo_start(p)
    lay = {}
    for r in ('blind', 'deaf', 'mute'):
        p.click(f'#solobar button[data-role="{r}"]'); p.wait_for_function("(r)=>Bomb3D.role===r", arg=r, timeout=8000); p.wait_for_timeout(300)
        lay[r] = p.evaluate("""()=>{const o={yaw:+Bomb3D.bombSeat.rotation.y.toFixed(3),st:Bomb3D.van.stools.slice(1).map(s=>[+s.position.x.toFixed(2),+s.position.z.toFixed(2)])};
          for(const r of ['blind','mute','deaf']){const g=Avatars3D.rigs[r];o[r]=[+g.position.x.toFixed(2),+g.position.z.toFixed(2),g.visible];}return o;}""")
    Bv, Dv, Mv = lay['blind'], lay['deaf'], lay['mute']
    check('J27 B14 Blind sits in front of the tray: Deaf front-right, Mute front-left', Bv['yaw'] == 0 and Bv['deaf'][0] > 2 and Bv['deaf'][1] > 0.5 and Bv['mute'][0] < -2 and Bv['mute'][1] > 0.5, Bv)
    check('J27 B14 Deaf sees the case from its side: case turned 60 deg, Blind front-left, Mute across the tray', abs(Dv['yaw'] + 1.047) < 0.01 and Dv['blind'][0] < -2 and Dv['blind'][1] > 0.5 and Dv['mute'][0] < -2 and Dv['mute'][1] < -1.5, Dv)
    check('J27 B14 Mute: Blind front-right, Deaf across (back-right)', Mv['blind'][0] > 2 and Mv['blind'][1] > 0.5 and Mv['deaf'][0] > 2 and Mv['deaf'][1] < -1.5, Mv)
    check('J27 B14 stools stand under the two other monkeys', all(sorted(v['st']) == sorted([v[r][:2] for r in ('blind', 'mute', 'deaf') if r != me]) for me, v in lay.items()), {k: v['st'] for k, v in lay.items()})
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'"); p.evaluate("()=>Bomb3D.focusOn(1,true)"); settle(p)
    q = p.evaluate("""()=>{const m=Bomb3D.slots[1].mesh,c=Bomb3D.renderer.domElement,w=c.clientWidth,h=c.clientHeight,g=m.geometry.parameters,P=(x,y)=>{const v=m.localToWorld(new m.position.constructor(x,y,0)).project(Bomb3D.camera);return [(v.x+1)/2*w,(1-v.y)/2*h];};
      const a=g.width/2,b=g.height/2;return {tl:P(-a,b),tr:P(a,b),bl:P(-a,-b),br:P(a,-b),w,h};}""")
    sq = abs(q['tl'][1] - q['tr'][1]) < 6 and abs(q['tl'][0] - q['bl'][0]) < 6 and q['tr'][0] - q['tl'][0] > q['h'] * 0.5 and q['bl'][1] - q['tl'][1] > q['h'] * 0.5
    check('J27 B14 leaning in from the side still shows the module upright, square and large', sq and q['tl'][0] > -2 and q['br'][0] < q['w'] + 2, q)
    p.evaluate("()=>Bomb3D.overview()"); settle(p)
    # J29 colour-blind letters (counted at the canvas API: module faces animate, so pixels can't be compared)
    p.evaluate("""()=>{window.__cbN=0;const o=CanvasRenderingContext2D.prototype.strokeText;CanvasRenderingContext2D.prototype.strokeText=function(t,...a){if(/^[RBYGWKPO]$/.test(String(t)))window.__cbN++;return o.call(this,t,...a);};}""")
    def letters(role, on):
        p.click(f'#solobar button[data-role="{role}"]'); p.wait_for_function("(r)=>Bomb3D.role===r", arg=role, timeout=8000)
        p.evaluate("(on)=>{globalThis.BN_CB=on;BN.Board.keys=[];window.__cbN=0;}", on)
        p.wait_for_function("()=>BN.Board.keys.length>=BN.C.S.mods.length&&BN.Board.keys.every(k=>k&&(!!globalThis.BN_CB)===k.endsWith('|cb'))", timeout=8000); p.wait_for_timeout(250)
        return p.evaluate("()=>window.__cbN")
    n = (letters('deaf', False), letters('deaf', True), letters('blind', True), letters('mute', True) if False else 0)
    p.evaluate("()=>{globalThis.BN_CB=false;BN.Board.keys=[];}")
    check('J29 X2a colour-blind letters are drawn on the coloured parts for Deaf, never for Blind, not when off', n[0] == 0 and n[1] >= 8 and n[2] == 0, n)
    ok = p.evaluate("()=>{Parts.openSettings(document.body,{});const c=document.querySelector('[data-cb]');const r=!!c;if(c){c.checked=true;c.onchange({target:c});}const s=Parts.loadSettings();document.querySelector('.st-dim').remove();s2=Object.assign({},s);s2.cb=false;localStorage.setItem('bnr_settings',JSON.stringify(s2));return r&&s.cb===true;}")
    check('J29 X2a the setting is in the Settings screen and is saved', ok)
    p.context.close()

def v8(browser):
    """SPEC v8: J30 bare-screen HUD on desktop + Mute's binder."""
    p = new_page(browser, 1280, 800)
    p.add_init_script("try{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='classic';localStorage.setItem('bnr_settings',JSON.stringify(s));}catch(e){}")   # v11: this journey checks the classic (v10) HUD, still a setting
    solo_start(p)
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'&&document.getElementById('game').classList.contains('o3d')", timeout=8000); settle(p)
    m = p.evaluate("""()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];};
      const pe=s=>getComputedStyle(document.querySelector(s)).pointerEvents;const c=Bomb3D.renderer.domElement.getBoundingClientRect();
      return {canvas:[Math.round(c.width),Math.round(c.height)],vw:innerWidth,vh:innerHeight,top:q('#top'),chat:q('#chatform'),ctl:q('#controls'),log:q('#chatlog'),gest:q('#gest'),pe:[pe('#chatlog'),pe('#gest')],hints:q('.b3ui .b3keys'),book:!!Avatars3D.rigs.mute.userData.book,docH:document.documentElement.scrollHeight};}""")
    cover = m['canvas'][0] * m['canvas'][1] / (m['vw'] * m['vh'])
    check('J30 B6a desktop 3D: the van covers at least 80% of the window', cover >= 0.8 and m['canvas'][0] >= m['vw'] - 2, (round(cover, 2), m['canvas']))
    check('J30 B6a players + timer float at the top centre, chat input and controls share the bottom bar', m['top'] and abs(m['top'][0] + m['top'][2] / 2 - m['vw'] / 2) < 4 and m['top'][1] < 20 and abs(m['chat'][1] - m['ctl'][1]) < 14 and m['chat'][1] > m['vh'] - 130 and m['docH'] <= m['vh'], m)
    check('J30 B6a floating chat log / gesture strip never take clicks', m['pe'] == ['none', 'none'], m['pe'])
    check('J30 B6a key hints sit in the slim bar under the van (UI1: not over modules or monkeys)', m['hints'] and m['hints'][0] < 260 and m['hints'][1] > m['vh'] * 0.6 and m['hints'][2] > 120, m['hints'])
    check('J30 B11a the Mute monkey has its binder on the table', m['book'])
    # a tap that lands under the floating chat log still reaches the 3D view
    p.click('#solobar button[data-role="blind"]'); p.wait_for_function("()=>Bomb3D.role==='blind'"); settle(p)
    lg = p.evaluate("()=>{const r=document.getElementById('chatlog').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,r.height];}")
    p.evaluate("()=>{window.__dn=0;Bomb3D.renderer.domElement.addEventListener('pointerdown',()=>window.__dn++,{once:true});}")
    if lg[2] > 5 and lg[3] > 5: p.mouse.click(lg[0], lg[1])
    check('J30 B6a a click under the floating chat log reaches the 3D view', lg[2] <= 5 or p.evaluate("()=>window.__dn") == 1, lg)
    p.click('#solobar button[data-role="mute"]'); p.wait_for_function("()=>Bomb3D.role==='mute'"); p.wait_for_timeout(500)
    mm = p.evaluate("()=>({o3d:document.getElementById('game').classList.contains('o3d'),disp:getComputedStyle(document.getElementById('game')).display,man:!!document.querySelector('#main .mute3d')})")
    check('J30 B6a Mute keeps the stacked layout with the manual', mm['o3d'] is False and mm['disp'] == 'flex' and mm['man'], mm)
    p.context.close()

def v9(browser):
    """SPEC v9: J31 recorded CC0 clips, J32 Mute's binder (held + page flip counter), J33 languages."""
    p = new_page(browser, 1280, 800); solo_start(p)
    try: p.wait_for_function("()=>SFX.ctx&&Object.keys(SFX.buf).length>=SFX.CLIPS.length+1&&!!SFX.buf.m_norm&&!!SFX.buf.m_tense", timeout=45000)   # big music files decode slowly on a busy machine
    except Exception: pass
    st = p.evaluate("()=>({n:Object.keys(SFX.buf).length,want:SFX.CLIPS.length+2,music:!!SFX.buf.m_norm&&!!SFX.buf.m_tense,ok:SFX.ready('strike')})")
    check('J31 SND7 the recorded CC0 clips are decoded (effects + both music loops)', st['n'] >= st['want'] - 1 and st['music'] and st['ok'], st)
    c = p.evaluate("()=>{const a=SFX.count;SFX.strike();SFX.solve();SFX.click();return SFX.count-a;}")
    check('J31 SND7 effects play the clips (strike = 2 layers, solve, click)', c >= 4, c)
    fb = p.evaluate("()=>{const b=SFX.buf.solve;delete SFX.buf.solve;const a=SFX.count;SFX.solve();const d=SFX.count-a;SFX.buf.solve=b;return d;}")
    check('J31 SND7 synth fallback when a clip is missing', fb >= 1, fb)
    cr = p.evaluate("()=>fetch('CREDITS.md').then(r=>r.text()).then(t=>SFX.CLIPS.every(n=>t.includes('assets/sfx/'+n+'.mp3'))&&t.includes('CC0'))")
    check('J31 SND7 every clip has a CREDITS.md line (source + CC0)', cr)
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'"); settle(p)
    p.wait_for_function("()=>Avatars3D.rigs.mute.userData.book.position.y>-0.4", timeout=8000)
    held = p.evaluate("()=>+Avatars3D.rigs.mute.userData.book.position.y.toFixed(2)")
    check('J32 B11b the Mute monkey holds its binder up while a bomb is live', held > -0.4, held)
    Avatars = p.evaluate("()=>{Avatars3D.remotePose({from:'mute',y:0,p:0,l:0,r:null,pg:3});return true;}")
    p.wait_for_function("()=>Avatars3D.rigs.mute.userData.bookFlip.pg===3", timeout=5000)
    vis = p.evaluate("()=>Avatars3D.rigs.mute.userData.bookFlip.hinge.visible")
    check('J32 B11b a new page counter from Mute starts the page flip on the others\' screens', vis is True or p.evaluate("()=>Avatars3D.rigs.mute.userData.bookFlip.t0>0"), vis)
    pk = p.evaluate("()=>[posePacket('mute',{y:0,p:0,pg:5}).pg,posePacket('deaf',{y:0,p:0,pg:5}).pg,posePacket('mute',{pg:999}).pg]")
    check('J32 B11b pose packet carries pg for Mute only, clamped 0-63', pk[0] == 5 and pk[1] is None and pk[2] == 63, pk)
    p.click('#solobar button[data-role="mute"]'); p.wait_for_function("()=>Bomb3D.role==='mute'"); p.wait_for_timeout(400)
    t0 = p.evaluate("()=>Avatars3D.pageTurns||0")
    p.evaluate("()=>document.querySelectorAll('#main .mtab')[1].click()"); p.wait_for_timeout(100)
    fl = p.evaluate("()=>({turns:Avatars3D.pageTurns||0,flip:!!document.querySelector('#main .mpage.flip'),anim:getComputedStyle(document.querySelector('#main .mpage')).animationName})")
    fl['book'] = p.evaluate("()=>!!(window.Book3D&&Book3D.on)")   # v12: in the 3D book the loose 3D page swings (BK3) and the DOM page only fades
    check('J32 B11b turning a page in the manual counts a page turn and plays the flip (flat page: 3D CSS flip; v12 book: loose 3D page + fade)', fl['turns'] == t0 + 1 and fl['flip'] and fl['anim'] == ('mfade' if fl['book'] else 'mflip') and (not fl['book'] or p.evaluate("()=>Book3D.flips>0")), fl)
    p.context.close()
    p = new_page(browser, 390, 844); solo_start(p); p.click('#solobar button[data-role="mute"]'); p.wait_for_timeout(500)
    p.evaluate("()=>document.querySelectorAll('#main .mtab')[1].click()"); p.wait_for_timeout(100)
    an = p.evaluate("()=>getComputedStyle(document.querySelector('#main .mpage')).animationName")
    check('J32 B11b phones get the flat page with a fade instead of the 3D flip', an == 'mfade', an)
    p.context.close()
    p = new_page(browser, 1280, 800); p.goto(BASE); p.wait_for_timeout(300)
    p.click('#btnSettings'); p.click('[data-lang="id"]'); p.wait_for_timeout(300)
    t = p.evaluate("()=>[document.querySelector('#btnCreate').textContent.trim(),JSON.parse(localStorage.getItem('bnr_settings')).lang,document.querySelector('#menu .logo').textContent]")
    check('J33 I18N1 Settings -> Bahasa Indonesia translates the title screen and is saved', 'Buat room' in t[0] and t[1] == 'id' and t[2].startswith('BOMB'), t)
    p.click('[data-lang="en"]'); p.wait_for_timeout(300)
    check('J33 I18N2 switching back to English restores the original text', 'Create room' in p.evaluate("()=>document.querySelector('#btnCreate').textContent"))
    p.goto(BASE + '?lang=zh'); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart'); p.click('#btnStart'); p.wait_for_selector('#game:not(.hidden)')
    p.click('#solobar button[data-role="mute"]'); p.wait_for_timeout(600)
    z = p.evaluate("()=>{const m=document.querySelector('#main .manual');const t=m?m.innerText:'';const cjk=(t.match(/[\u4e00-\u9fff]/g)||[]).length;const lat=(t.match(/[A-Za-z]{3,}/g)||[]);return {cjk,lat:lat.length,sample:lat.slice(0,8)};}")
    check('J33 I18N3 the manual is in Chinese (mostly CJK text)', z['cjk'] > 40 and z['lat'] < z['cjk'] / 4, z)
    p.context.close()

def ui1(browser):
    """SPEC v10 UI1 (William msg 33731): no overlapping / clipped HUD parts."""
    p = new_page(browser, 1280, 800)
    p.add_init_script("try{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='classic';localStorage.setItem('bnr_settings',JSON.stringify(s));}catch(e){}")   # v11: this journey checks the classic (v10) HUD, still a setting
    solo_start(p, custom={'time': 600, 'count': 8, 'types': ['cable', 'calculator', 'direction', 'colorslider', 'symbol', 'piano', 'monkey', 'morse'], 'strikes': 9, 'haz': {}, 'speedup': False})
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'&&document.getElementById('game').classList.contains('o3d')", timeout=8000); settle(p)
    names = p.evaluate("()=>[...document.querySelectorAll('#avatars .avn')].map(e=>e.textContent)")
    check('J37 UI1 solo player chips name the role, only one says you', len(names) == 3 and sum('you' in n for n in names) == 1 and all(('Blind' in n or 'Mute' in n or 'Deaf' in n) for n in names), names)
    st = p.evaluate("()=>{const h=document.getElementById('hud'),s=document.getElementById('strikes');const a=h.getBoundingClientRect(),b=s.getBoundingClientRect();return {txt:s.textContent,inside:b.left>=a.left-1&&b.right<=a.right+1&&b.bottom<=a.bottom+1}}")
    check('J37 UI1 9 allowed strikes show as a short counter inside the timer card', st['inside'] and '0/9' in st['txt'], st)
    ov = p.evaluate("()=>({g:getComputedStyle(document.getElementById('gest')).display,l:getComputedStyle(document.getElementById('chatlog')).display})")
    check('J37 UI1 no empty placeholder boxes over the 3D scene', ov['g'] == 'none' and ov['l'] == 'none', ov)
    p.evaluate("()=>Net.send({t:'chat',text:'red blue red'})"); p.wait_for_timeout(400)
    vis = p.evaluate("()=>getComputedStyle(document.getElementById('chatlog')).display!=='none'&&getComputedStyle(document.getElementById('chatlog')).opacity>0.5")
    check('J37 UI1 a new chat line shows the floating chat log', vis)
    p.click('#btnView'); p.wait_for_function("()=>BN.Board.mode==='2d'", timeout=8000); p.wait_for_timeout(600)
    fit = p.evaluate("()=>{const m=document.getElementById('main').getBoundingClientRect();const cs=[...document.querySelectorAll('#main canvas.mod2d')].map(c=>c.getBoundingClientRect());return {n:cs.length,ok:cs.every(r=>r.bottom<=m.bottom+1&&r.right<=m.right+1),min:Math.min(...cs.map(r=>r.width))}}")
    check('J37 UI1 2D board: every module fits on screen (no clipped bottom row)', fit['n'] == 8 and fit['ok'] and fit['min'] >= 150, fit)
    p.context.close()

def v11(browser):
    """SPEC v11 DG (Full 3D, release 1): in-world HUD. J38 DG1 bare scene, J39 DG2 clocks on the case, J40 DG3 name plates,
    J41 DG4 speech bubbles, J42 DG5 dock + chat line + classic setting. Desktop and a 390x844 phone."""
    HS = "()=>Bomb3D.hud.state()"
    box = """s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return getComputedStyle(e).display==='none'||r.width<1?null:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)];}"""
    def role(p, r):
        p.click(f'#solobar button[data-role="{r}"]'); p.wait_for_function("r=>Bomb3D.role===r&&(r==='mute'||BN.Board.role===r)", arg=r, timeout=10000); settle(p)
    for (w, h, tag) in ((1280, 800, 'desktop'), (390, 844, 'phone')):
        p = new_page(browser, w, h); solo_start(p)
        role(p, 'deaf'); p.wait_for_function("()=>document.getElementById('game').classList.contains('dg')", timeout=8000); settle(p)
        m = p.evaluate("""()=>{const vis=s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0;};
          const c=Bomb3D.renderer.domElement.getBoundingClientRect();const T=Bomb3D.renderer.domElement.ownerDocument.defaultView;
          const pts=[];for(let i=0;i<BN.C.S.mods.length;i++){const q=Bomb3D.project(i,256,256);pts.push(q?[Math.round(q[0]),Math.round(q[1])]:null);}
          const l=Bomb3D.case.lcd.mesh.getWorldPosition(Bomb3D.camera.position.clone()).project(Bomb3D.camera);
          return {canvas:[c.left,c.top,c.width,c.height].map(Math.round),vw:innerWidth,vh:innerHeight,flat:['#top','#gest','#chatlog','#chatform','.b3hint'].filter(vis),docH:document.documentElement.scrollHeight,pts,lcd:[+l.x.toFixed(2),+l.y.toFixed(2)],fov:Math.round(Bomb3D.camera.fov)};}""")
        check(f'J38 DG1 {tag}: the 3D scene fills the whole window', m['canvas'] == [0, 0, m['vw'], m['vh']] and m['docH'] <= m['vh'], m)
        check(f'J38 DG1 {tag}: no flat panel is shown (top card, gesture strip, chat log, chat line)', m['flat'] == [], m['flat'])
        check(f'J38 DG1 {tag}: from the seat every module and the lid LCD are on screen', all(q and 0 < q[0] < m['vw'] and 0 < q[1] < m['vh'] for q in m['pts']) and abs(m['lcd'][0]) < 0.95 and abs(m['lcd'][1]) < 0.95, m)
        # DG2 clocks
        c = p.evaluate("()=>{const h=Bomb3D.hud.state();const t=document.getElementById('timer').textContent.split(':');return {h,timer:(+t[0])*60+(+t[1]),mods:BN.C.S.mods.length,lvl:BN.C.S.levelName};}")
        ck = c['h']['clock'].split(' ')[0].split(':'); secs = int(ck[0]) * 60 + int(ck[1]) if len(ck) == 2 and ck[1].isdigit() else -99
        check(f'J39 DG2 {tag}: a bay clock above every module shows the running time and the strikes', c['h']['bays'] == c['mods'] == c['h']['bayTotal'] and abs(secs - c['timer']) <= 2 and c['h']['clock'].endswith('✖0/3'), c['h'])
        check(f'J39 DG2 {tag}: the lid LCD carries the level name', c['h']['level'] == c['lvl'] and len(c['lvl']) > 2, (c['h']['level'], c['lvl']))
        p.evaluate("()=>{BN.Host.S.strikes=2;BN.Host.state();}")
        try: p.wait_for_function("()=>Bomb3D.hud.clockTxt.endsWith('✖2/3')", timeout=6000); ok = True
        except Exception: ok = False
        check(f'J39 DG2 {tag}: a strike shows on the bay clocks', ok, p.evaluate("()=>Bomb3D.hud.clockTxt"))
        # DG3 plates
        pl = p.evaluate(HS)['plates']
        check(f'J40 DG3 {tag}: the other two monkeys carry name plates, your own is not shown', 'Blind' in pl['blind']['text'] and pl['blind']['visible'] and 'Mute' in pl['mute']['text'] and pl['mute']['visible'] and not pl['deaf']['visible'] and pl['blind']['w'] > 1, pl)
        # DG4 bubbles (solo: the real chat path gives an own bubble; other speakers are covered online in e2e.py J4)
        p.evaluate("()=>{onFx({k:'chat',from:'blind',name:'Bob',text:'cut the red one'});Bomb3D.hud.say('mute','hello there',{kind:'text'});}"); p.wait_for_timeout(400)   # real chat path for Blind's line (Deaf can't hear it)
        st = p.evaluate(HS)
        bb = {b['role']: b for b in st['bubbles']}
        check(f'J41 DG4 {tag}: bubbles are fully on screen (over the speaker on desktop, top edge on a phone); Deaf gets a scribble for Blind\'s line', len(st['bubbles']) == 2 and all(b['inside'] for b in st['bubbles']) and bb['mute']['text'] == 'hello there' and bb['blind']['kind'] == 'muffled' and bb['blind']['text'] == '' and (tag == 'desktop' or all(b['pinned'] and b['box'][1] < 70 for b in st['bubbles'])), st['bubbles'])
        p.evaluate("()=>Bomb3D.focusOn(1,true)"); p.wait_for_timeout(300); p.evaluate("()=>Bomb3D.frame(true)"); p.wait_for_timeout(200)
        st = p.evaluate(HS)
        check(f'J41 DG4 {tag}: leaned in, the bubbles are pinned to the top edge and stay on screen', len(st['bubbles']) == 2 and all(b['inside'] and b['pinned'] and b['box'][1] < (70 if tag == 'phone' else 30) for b in st['bubbles']), st['bubbles'])
        cov = p.evaluate("""()=>{const out=[];for(const [x,y] of [[24,24],[488,24],[24,488],[488,488],[256,488],[488,256]]){const a=Bomb3D.project(1,x,y);const e=document.elementFromPoint(a[0],a[1]);if(!e||!e.classList.contains('c3d'))out.push([x,y,e?(e.id||e.className):null]);}return out;}""")
        check(f'J42 DG5 {tag}: leaned in, no button or bar sits on the module (every corner of its face reaches the 3D view)', cov == [], cov)
        try: p.wait_for_function("()=>Bomb3D.hud.state().bubbles.length===0", timeout=9000); ok = True
        except Exception: ok = False
        check(f'J41 DG4 {tag}: bubbles go away by themselves', ok, p.evaluate(HS)['bubbles'])
        p.evaluate("()=>Bomb3D.overview()"); settle(p)
        # DG5 dock + chat line
        d = p.evaluate("""()=>{const B=%s;const ids=['#btnMenu','#btnView','#btnSound','#btnChat','#btnEmote'];const o={};for(const i of ids)o[i]=B(i);o.pad=B('.avui .lookpad');o.ui=B('.b3ui');o.solo=B('#solobar');return o;}""" % box)
        btn = [d[k] for k in ('#btnMenu', '#btnView', '#btnSound', '#btnChat', '#btnEmote')]
        def hit(a, b): return a and b and a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
        clash = [(i, j) for i in range(5) for j in range(i + 1, 5) if hit(btn[i], btn[j])] + [k for k in ('pad', 'ui', 'solo') for b in btn if hit(d[k], b)] + [k for k in ('ui', 'solo') if hit(d['pad'], d[k])] + (['ui/solo'] if hit(d['ui'], d['solo']) else [])
        inside = all(b and b[2] >= 40 and b[3] >= 40 and b[0] >= 0 and b[1] >= 0 and b[0] + b[2] <= w and b[1] + b[3] <= h for b in btn)
        check(f'J42 DG5 {tag}: dock = 5 round buttons (≥40 px) on screen, nothing overlaps them, the look pad or flip', inside and not clash, (d, clash))
        if tag == 'phone': check('J42 DG5 phone: the dock is a column on the right edge, the look pad is on the left', all(b[0] > w - 80 for b in btn) and d['pad'][0] < 60, d)
        else: check('J42 DG5 desktop: the dock is a row along the bottom right', all(b[1] > h - 90 and b[0] > w / 2 for b in btn), d)
        p.keyboard.press('t')
        try: p.wait_for_function("()=>document.activeElement&&document.activeElement.id==='chatin'&&document.getElementById('game').classList.contains('chatopen')", timeout=4000); ok = True
        except Exception: ok = False
        check(f'J42 DG5 {tag}: T opens the chat line with the cursor in it', ok)
        p.keyboard.type('red blue red'); p.keyboard.press('Enter'); p.wait_for_timeout(500)
        st = p.evaluate("()=>({h:Bomb3D.hud.state(),open:document.getElementById('game').classList.contains('chatopen'),last:BN.C.chat[BN.C.chat.length-1]})")
        own = [b for b in st['h']['bubbles'] if b['kind'] == 'own']
        check(f'J42/J41 {tag}: Enter sends the line, closes the chat line, and your own bubble shows at the bottom', (not st['open']) and st['last'] and st['last'].get('text') == 'red blue red' and len(own) == 1 and own[0]['text'] == 'red blue red' and own[0]['inside'] and own[0]['box'][1] > h * 0.5, (st['open'], st['last'], own))
        p.click('#btnChat'); p.wait_for_timeout(250); a = p.is_visible('#chatin'); p.keyboard.press('Escape'); p.wait_for_timeout(250); b2 = p.is_visible('#chatin')
        check(f'J42 DG5 {tag}: 💬 opens the chat line, Esc closes it', a and not b2, (a, b2))
        # Blind: no digits, no plates; a module press still works through the bare scene
        role(p, 'blind'); p.evaluate("()=>{onFx({k:'chat',from:'deaf',name:'Dee',text:'red blue red'});}"); p.wait_for_timeout(300); st = p.evaluate(HS)
        check(f'J41 DG4 {tag}: Blind gets the words (hearing stand-in), fully on screen', len(st['bubbles']) == 1 and st['bubbles'][0]['kind'] == 'text' and st['bubbles'][0]['text'] == 'red blue red' and st['bubbles'][0]['inside'], st['bubbles'])
        check(f'J39/J40 {tag}: Blind gets no bay clocks, no LCD label and no name plates', st['bays'] == 0 and st['clock'] == '' and st['level'] == '' and not any(v['visible'] for v in st['plates'].values()), st)
        p.evaluate("()=>{BN.Host.S.strikes=0;BN.Host.state();}"); p.wait_for_function("()=>BN.C.S.strikes===0", timeout=5000)   # a wrong press must not be strike 3 (boom overlay)
        before = p.evaluate("()=>JSON.stringify(BN.C.S.mods[0])+BN.C.S.strikes")
        pt = p.evaluate("()=>{const r=BN.Board.regions[0].find(x=>x.id&&!/^led/.test(x.id));const q=BN.Board.where(0,r.id);return q;}"); settle(p)
        pt = p.evaluate("()=>{const r=BN.Board.regions[0].find(x=>x.id&&!/^led/.test(x.id));return BN.Board.where(0,r.id);}")
        p.mouse.click(pt['x'], pt['y'])
        try: p.wait_for_function("b=>JSON.stringify(BN.C.S.mods[0])+BN.C.S.strikes!==b", arg=before, timeout=5000); ok = True
        except Exception: ok = False
        check(f'J42 DG5 {tag}: a module press still works in the bare scene (Blind)', ok, pt)
        # classic HUD setting
        p.evaluate("()=>{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='classic';localStorage.setItem('bnr_settings',JSON.stringify(s));applySettings(s);}"); p.wait_for_timeout(500)
        role(p, 'deaf')
        cl = p.evaluate("()=>({dg:document.getElementById('game').classList.contains('dg'),top:!!(%s)('#top'),on:Bomb3D.hud.on,bays:Bomb3D.hud.state().bays,chat:!!(%s)('#chatform')})" % (box, box))
        check(f'J42 DG1 {tag}: Settings → Classic HUD brings the flat panels back and removes the world HUD', cl == {'dg': False, 'top': True, 'on': False, 'bays': 0, 'chat': True}, cl)
        p.evaluate("()=>{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='world';localStorage.setItem('bnr_settings',JSON.stringify(s));applySettings(s);}")
        try: p.wait_for_function("()=>document.getElementById('game').classList.contains('dg')&&Bomb3D.hud.on", timeout=4000); ok = True
        except Exception: ok = False
        check(f'J42 DG1 {tag}: switching back restores the in-world HUD', ok)
        if tag == 'desktop':
            role(p, 'mute'); p.wait_for_timeout(1200)   # the view switch itself wipes the old viewer's bubbles
            p.evaluate("()=>{onFx({k:'chat',from:'blind',name:'Bob',text:'to the mute'});}"); p.wait_for_timeout(300)
            mm = p.evaluate("()=>({dg:document.getElementById('game').classList.contains('dg'),man:!!document.querySelector('#main .manual'),log:document.getElementById('chatlog').textContent,h:Bomb3D.hud.state()})")
            check('J38/J40 v12 Mute is in the bare scene too (3D book): name plates over the others and a bubble for the line it hears', mm['dg'] and mm['man'] and mm['h']['on'] and mm['h']['plates']['blind']['visible'] and mm['h']['plates']['deaf']['visible'] and len(mm['h']['bubbles']) == 1 and mm['h']['bubbles'][0]['text'] == 'to the mute' and mm['h']['bubbles'][0]['inside'], mm)
        p.context.close()

def v12(browser):
    """SPEC v12 BK (Full 3D, release 2): Mute's 3D book. J43 BK1 full-screen van + book, never the bomb; J44 BK2 lean in/out by tap/touch,
    text >= 14 px, nothing on the page; J45 BK3 flip by key / tab / swipe changes the DOM page + the 3D loose page + pose counter;
    J46 BK4 kitchen timer; J47 BK5 radio + EXIT props; J48 zh page; J49 bubbles beside the leaned-in page; J50 classic setting.
    Desktop 1280x800, phone 390x844 and 844x390 (touch)."""
    BS = "()=>Book3D.state()"
    def calm(p):
        try: p.wait_for_function("()=>!Book3D.busy()", timeout=9000)
        except Exception: pass
        p.wait_for_timeout(250)
    def inside(b, W, H, m=0): return b and b[0] >= -m and b[1] >= -m and b[0] + b[2] <= W + m and b[1] + b[3] <= H + m
    for (w, h, tag) in ((1280, 800, 'desktop'), (390, 844, 'phone'), (844, 390, 'land')):
        touch = tag != 'desktop'
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=touch)
        p = ctx.new_page(); p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        dialogs = []; p.on('dialog', lambda d: (dialogs.append(d.message), d.dismiss()))
        solo_start(p)
        p.click('#solobar button[data-role="mute"]'); p.wait_for_function("()=>Bomb3D.role==='mute'&&window.Book3D&&Book3D.on", timeout=10000); calm(p)
        m = p.evaluate("""()=>{const vis=s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&r.width>0&&r.height>0;};
          const c=Bomb3D.renderer.domElement.getBoundingClientRect();const g=document.getElementById('game');
          return {canvas:[c.left,c.top,c.width,c.height].map(Math.round),cls:[g.classList.contains('dg'),g.classList.contains('mbook')],flat:['#top','#gest','#chatlog','#chatform','.b3hint','.b3ui'].filter(vis),
            bomb:Bomb3D.bomb.visible,cloth:Avatars3D.cloth.visible,man:!!document.querySelector('#bookpage #bookbody .manual'),docH:document.documentElement.scrollHeight}}""")
        st = p.evaluate(BS)
        check(f'J43 BK1 {tag}: Mute gets the full-screen van (bare scene, no flat panel) with the manual on the 3D book', m['canvas'] == [0, 0, w, h] and m['cls'] == [True, True] and m['flat'] == [] and m['man'] and st['visible'] and m['docH'] <= h, (m, st))
        check(f'J43 BK1 {tag}: Mute never sees the bomb (present instead)', (not m['bomb']) and m['cloth'], m)
        check(f'J43 BK1 {tag}: at the seat the whole page is on screen', inside(st['box'], w, h), st['box'])
        # J44 lean in by a real tap on the page
        b = st['box']; cx, cy = b[0] + b[2] / 2, b[1] + b[3] / 2
        pg0 = p.evaluate("()=>BN.C.page")
        if touch: p.touchscreen.tap(cx, cy)
        else: p.mouse.click(cx, cy)
        try: p.wait_for_function("()=>Book3D.lean", timeout=4000); ok = True
        except Exception: ok = False
        calm(p); st = p.evaluate(BS)
        check(f'J44 BK2 {tag}: a {"touch" if touch else "click"} on the book leans in (the first tap does not flip a page)', ok and st['lean'] and p.evaluate("()=>BN.C.page") == pg0, st)
        f = st['free']
        check(f'J44 BK2 {tag}: leaned in, the page fills the free part of the screen at 1:1', inside(st['box'], w, h) and abs(st['box'][3] - st['Hpx']) <= 3 and abs(st['box'][2] - st['Wpx']) <= 3 and st['box'][1] >= f['y'] - 2 and st['box'][0] >= f['x'] - 2, (st['box'], f, st['Wpx'], st['Hpx']))
        fs = dict(st['fonts'])
        check(f'J44 BK2 {tag}: leaned in, the page text is at least 14 px tall', fs and min(fs.values()) >= 14, fs)
        cov = p.evaluate("""()=>{const r=Book3D.page.getBoundingClientRect();const out=[];for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1],[.5,1],[1,.5]]){const x=r.left+6+(r.width-12)*fx,y=r.top+6+(r.height-12)*fy;const e=document.elementFromPoint(x,y);if(!e||!e.closest('#bookpage'))out.push([fx,fy,e?(e.id||e.className||e.tagName):null]);}return out;}""")
        check(f'J44 BK2 {tag}: no button, pad or bar sits on the leaned-in page (every corner reaches the page)', cov == [], cov)
        # J45 flip
        h3 = p.evaluate("()=>(document.querySelector('#bookbody .mpage h3')||{}).textContent||''")
        f0 = p.evaluate("()=>[Book3D.flips,Avatars3D.local.pg||0,BN.C.page]")
        if tag == 'desktop': p.keyboard.press('ArrowRight')
        else:
            r = st['box']; y0 = r[1] + r[3] * 0.55
            p.mouse.move(r[0] + r[2] * 0.85, y0); p.mouse.down(); p.mouse.move(r[0] + r[2] * 0.5, y0 + 4, steps=4); p.mouse.move(r[0] + r[2] * 0.15, y0 + 6, steps=4); p.mouse.up()
        try: p.wait_for_function("()=>Book3D.state().hinge", timeout=1500)   # the loose page swings for 550 ms; at ~4 fps one frame can take 250 ms
        except Exception: pass
        f1 = p.evaluate("()=>[Book3D.flips,Avatars3D.local.pg||0,BN.C.page,Book3D.state().hinge,(document.querySelector('#bookbody .mpage h3')||{}).textContent||'']")
        check(f'J45 BK3 {tag}: {"→ key" if tag == "desktop" else "a swipe"} flips to the next page: new DOM page, 3D loose page swings, pose counter +1', f1[0] == f0[0] + 1 and f1[1] == f0[1] + 1 and f1[2] != f0[2] and f1[3] and f1[4] != h3, (f0, f1, h3))
        calm(p)
        tab = p.evaluate("()=>{const t=[...document.querySelectorAll('#bookbody .mtab')].find(x=>x.dataset.page==='intro');const r=t.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];}")
        if touch: p.touchscreen.tap(tab[0], tab[1])
        else: p.mouse.click(tab[0], tab[1])
        p.wait_for_timeout(300)
        check(f'J45 BK3 {tag}: leaned in, tapping a tab opens that page', p.evaluate("()=>BN.C.page") == 'intro' and p.evaluate("()=>Book3D.lean"))
        allp = p.evaluate("""async()=>{const tabs=[...document.querySelectorAll('#bookbody .mtab')].map(t=>t.dataset.page);const seen=[];
          for(let i=0;i<tabs.length+2;i++){const b=document.querySelector('#bookbody .mpage');const bb=document.getElementById('bookbody');seen.push([BN.C.page,b?b.innerText.trim().length:0,bb.scrollWidth-bb.clientWidth]);if(!Book3D.flip(1))break;await new Promise(r=>setTimeout(r,60));}
          const types=[...new Set(BN.C.S.mods.map(m=>m.type))];return {tabs,seen,types};}""")
        pages = [x[0] for x in allp['seen']]
        check(f'J45 BK3 {tag}: flipping → reaches every manual page in order, each with text and nothing wider than the page (a sideways swipe flips, so no horizontal scroll), incl. a page for every module on this bomb', pages == allp['tabs'] and all(n > 40 and ov <= 1 for _, n, ov in allp['seen']) and all(t in pages for t in allp['types']), allp)
        p.evaluate("()=>{const t=[...document.querySelectorAll('#bookbody .mtab')].find(x=>x.dataset.page==='intro');t.click();}"); calm(p)
        if tag == 'desktop':
            p.keyboard.press('ArrowLeft'); p.wait_for_timeout(150)
            check('J45 BK3 desktop: ← on the first page stays (no wrap), → / ← flip both ways', p.evaluate("()=>BN.C.page") == 'intro')
        # J46 kitchen timer
        bx0 = p.evaluate(BS)['box']
        p.evaluate("()=>{BN.Host.S.strikes=1;BN.Host.state();}"); p.wait_for_function("()=>BN.C.S.strikes===1", timeout=5000); p.wait_for_timeout(700)
        sb = p.evaluate("()=>({box:Book3D.state().box,lean:Book3D.lean,cls:document.getElementById('game').classList.contains('lean')})")
        check(f'J46 BK4 {tag}: a strike (re-render) leaves the leaned-in page where it was, still leaned in', sb['lean'] and sb['cls'] and all(abs(a - b) <= 3 for a, b in zip(sb['box'], bx0)), (bx0, sb))
        t = p.evaluate("()=>{const tl=Math.ceil(timeLeft());return {clip:Book3D.state().timer,tl};}")
        mm_ = t['clip'].replace('⏱', '').strip().split()[0].split(':')
        secs = int(mm_[0]) * 60 + int(mm_[1]) if len(mm_) == 2 and mm_[1].isdigit() else -99
        check(f'J46 BK4 {tag}: the clip-on kitchen timer shows Mute\'s time and strikes', abs(secs - t['tl']) <= 2 and t['clip'].endswith('✖1/3'), t)
        p.evaluate("()=>{BN.Host.S.strikes=0;BN.Host.state();}")
        # J49 bubbles beside the page
        p.evaluate("()=>{onFx({k:'chat',from:'blind',name:'Bob',text:'cut the red one please'});}"); p.wait_for_timeout(500); p.evaluate("()=>Bomb3D.frame(true)"); p.wait_for_timeout(200)
        hs = p.evaluate("()=>({b:Bomb3D.hud.state().bubbles,p:Book3D.state().box})")
        def hit(a, b): return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]
        check(f'J49 BK1/DG4 {tag}: Mute gets a bubble, on screen and never under the leaned-in page', len(hs['b']) == 1 and hs['b'][0]['inside'] and not hit(hs['b'][0]['box'], hs['p']), hs)
        # lean back: tap outside the page (desktop: also Esc and ↩)
        if tag == 'desktop':
            p.keyboard.press('Escape'); p.wait_for_timeout(200); a1 = p.evaluate("()=>Book3D.lean")
            p.evaluate("()=>Book3D.setLean(true)"); calm(p); p.click('#bkback'); p.wait_for_timeout(200); a2 = p.evaluate("()=>Book3D.lean")
            p.evaluate("()=>Book3D.setLean(true)"); calm(p)
            check('J44 BK2 desktop: Esc and the ↩ on the page lean back', a1 is False and a2 is False, (a1, a2))
        bx = p.evaluate(BS)['box']
        ox, oy = (max(8, bx[0] / 2), h * 0.5) if bx[0] > 60 else (w * 0.5, max(8, bx[1] / 2))
        if touch: p.touchscreen.tap(ox, oy)
        else: p.mouse.click(ox, oy)
        try: p.wait_for_function("()=>!Book3D.lean", timeout=4000); ok = True
        except Exception: ok = False
        check(f'J44 BK2 {tag}: a {"touch" if touch else "click"} beside the page leans back to the seat', ok, (ox, oy, bx))
        calm(p)
        if tag == 'desktop':
            # J47 props: radio = sound, EXIT sign = leave (asks first)
            s0 = p.evaluate("()=>SFX.on")
            p.evaluate("()=>Bomb3D.tap({prop:true,obj:Bomb3D.van.radio},{})"); p.wait_for_timeout(200); s1 = p.evaluate("()=>SFX.on")
            p.evaluate("()=>Bomb3D.tap({prop:true,obj:Bomb3D.van.radio},{})"); p.wait_for_timeout(200); s2 = p.evaluate("()=>SFX.on")
            check('J47 BK5 tapping the radio switches the sound off and on (same as 🔊)', s1 != s0 and s2 == s0, (s0, s1, s2))
            ex = p.evaluate("""()=>{const v=Bomb3D.van.exitSign.getWorldPosition(Bomb3D.cam.clone()).project(Bomb3D.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight,v.z];}""")
            on = 0 < ex[0] < w and 0 < ex[1] < h and ex[2] < 1
            if on: p.mouse.click(ex[0], ex[1]); p.wait_for_timeout(400)
            check('J47 BK5 the EXIT sign is in view from the seat and a click on it asks "Leave the game?" (dismissed here)', on and any('Leave' in d for d in dialogs) and not p.evaluate("()=>document.getElementById('game').classList.contains('hidden')"), (ex, dialogs))
            # J50 classic HUD
            p.evaluate("()=>{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='classic';localStorage.setItem('bnr_settings',JSON.stringify(s));applySettings(s);}"); p.wait_for_timeout(600)
            cl = p.evaluate("()=>({mbook:document.getElementById('game').classList.contains('mbook'),flat:!!document.querySelector('#main > .manual'),layer:!!document.querySelector('.bk3layer'),on:Book3D.on,m3:!!document.getElementById('mute3d')})")
            check('J50 BK6 Settings → Classic HUD gives Mute the v10 page (van cam + flat manual) again', cl == {'mbook': False, 'flat': True, 'layer': False, 'on': False, 'm3': True}, cl)
            p.evaluate("()=>{const s=JSON.parse(localStorage.getItem('bnr_settings')||'{}');s.hud='world';localStorage.setItem('bnr_settings',JSON.stringify(s));applySettings(s);}"); p.wait_for_timeout(600)
            cl = p.evaluate("()=>({mbook:document.getElementById('game').classList.contains('mbook'),flat:!!document.querySelector('#main > .manual'),book:!!document.querySelector('#bookbody .manual'),on:Book3D.on})")
            check('J50 BK6 switching back restores the 3D book', cl == {'mbook': True, 'flat': False, 'book': True, 'on': True}, cl)
            p.click('#btnView'); p.wait_for_timeout(500)
            cl = p.evaluate("()=>({mbook:document.getElementById('game').classList.contains('mbook'),flat:!!document.querySelector('#main > .manual'),pref:BN.Board.pref()})")
            p.evaluate("()=>BN.Board.setPref('3d')"); p.evaluate("()=>renderGame()")
            check('J50 BK6 Mute\'s 🟦 2D button gives the flat page (no 3D)', cl['mbook'] is False and cl['flat'] and cl['pref'] == '2d', cl)
            # other roles: the book is gone
            p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'", timeout=8000); p.wait_for_timeout(500)
            d = p.evaluate("()=>({on:Book3D.on,vis:Book3D.group.visible,layer:!!document.querySelector('.bk3layer'),mbook:document.getElementById('game').classList.contains('mbook')})")
            check('J43 BK1 the book belongs to Mute: Deaf\'s view has no book layer', d == {'on': False, 'vis': False, 'layer': False, 'mbook': False}, d)
        ctx.close()
    # J48 zh page in the book, leaned in on a phone
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True); p = ctx.new_page()
    p.goto(BASE + '?lang=zh'); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart'); p.click('#btnStart'); p.wait_for_selector('#game:not(.hidden)')
    p.click('#solobar button[data-role="mute"]'); p.wait_for_function("()=>Bomb3D.role==='mute'&&Book3D.on", timeout=10000)
    p.evaluate("()=>Book3D.setLean(true)"); calm(p)
    z = p.evaluate("()=>{const m=document.querySelector('#bookbody .manual');const t=m?m.innerText:'';const cjk=(t.match(/[一-鿿]/g)||[]).length;return {cjk,st:Book3D.state()};}")
    fs = dict(z['st']['fonts'])
    check('J48 BK7 zh: the page in the 3D book is Chinese and readable when leaned in on 390x844 (≥14 px)', z['cjk'] > 40 and fs and min(fs.values()) >= 14, (z['cjk'], fs))
    ctx.close()

def v13(browser):
    """SPEC v13 AR (Full 3D, release 3): J51 the look. Seat view renders with the room env light, bevelled boxes, CC0 textures loaded
    (no 404), draw calls <= 150 at the seat, contact shadows present; ?lowpoly=1 still renders the v12 look. Desktop + phone."""
    for (w, h, tag) in ((1280, 800, 'desktop'), (390, 844, 'phone')):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=tag == 'phone')
        p = ctx.new_page(); bad = []
        p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        p.on('response', lambda r: r.status >= 400 and 'favicon' not in r.url and bad.append(r.status))
        solo_start(p, q='?art=1')   # the full v13 look (software renderers keep the v12 shapes without ?art=1)
        p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'", timeout=10000); settle(p)
        p.wait_for_function("()=>Object.values(Bomb3D._tx).every(t=>t.image&&t.image.width>0)", timeout=15000)
        st = p.evaluate("""()=>{const V=Bomb3D;V.renderer.info.autoReset=true;V.frame(true);const calls=V.renderer.info.render.calls,tris=V.renderer.info.render.triangles;
          let rounded=0,flat=0,mparts=0,tex=new Set();V.scene.traverse(o=>{if(o.isMesh){if(o.userData.merged)mparts+=o.userData.merged;if(o.geometry.type==='RoundedBoxGeometry'||o.geometry.constructor.name==='BoxGeometry'&&o.geometry.attributes.position.count>24)rounded++;
            const m=o.material;if(m&&m.flatShading)flat++;if(m&&m.userData&&m.userData.tex)tex.add(m.userData.tex);}});
          return {calls,tris,env:!!V.scene.environment,rounded,mparts,flat,tex:[...tex].sort(),blob:!!V.caseShadow,ntex:Object.keys(V._tx).length}}""")
        check(f'J51 AR3 {tag}: room env light (PMREM) on, no flat-shaded material', st['env'] and st['flat'] == 0, st)
        check(f'J51 AR1/AR2 {tag}: bevelled boxes (alone or inside v14 merged meshes) + CC0 texture sets loaded (no 404)', st['rounded'] > 20 and st['rounded'] + st['mparts'] > 40 and len(st['tex']) >= 6 and not bad, {'rounded': st['rounded'], 'merged_parts': st['mparts'], 'tex': st['tex'], 'http_errors': bad})
        check(f'J51 AR7 {tag}: draw calls at the seat <= 150 (v14 PF1 merge)', st['calls'] <= 150, {'calls': st['calls'], 'tris': st['tris']})
        check(f'J51 AR4 {tag}: contact shadow under the case', st['blob'])
        fps = p.evaluate("""()=>new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(Math.round(n*10000/(performance.now()-t0))/10);};requestAnimationFrame(f);})""")
        print(f'INFO J51 {tag}: SwiftShader fps at the seat ~{fps}, draw calls {st["calls"]}, triangles {st["tris"]}', flush=True)
        ctx.close()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1); p = ctx.new_page()
    p.goto(BASE + '?lowpoly=1'); p.fill('#name', 'Tester'); p.click('#btnSolo'); p.wait_for_selector('#btnStart')
    p.evaluate("([m,l,c])=>Net.send(Object.assign({t:'setMode',mode:m,level:l},c?{custom:c}:{}))", ['custom', 0, CUSTOM])
    p.click('#btnStart'); p.wait_for_selector('#game:not(.hidden)')
    ok = p.evaluate("()=>new Promise(r=>setTimeout(()=>r(Bomb3D.ok&&!Bomb3D.scene.environment&&Bomb3D.renderer.info.render.calls>0),1500))")
    print('INFO lowpoly', flush=True)
    check('J51 AR1 ?lowpoly=1 still renders (v12 look: no env, plain shapes)', ok)
    ctx.close()

def v14(browser):
    """SPEC v14 (Full 3D, release 4): J52 PF1 draw calls <= 150 at the seat (Deaf + Mute, desktop + phone, full look ?art=1); J53 FL1-FL4 game feel
    (press, strike kick + LCD flash, solve burst cleaned up, last-30-s LCD pulse); J54 QA quality tiers (?quality=low/high, auto steps down on a slow
    renderer); J55 merged van keeps Blind's outlines."""
    for (w, h, tag) in ((1280, 800, 'desktop'), (390, 844, 'phone')):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=tag == 'phone')
        p = ctx.new_page(); p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
        solo_start(p, q='?art=1')
        calls = {}
        for r in ('deaf', 'mute', 'blind'):
            p.click(f'#solobar button[data-role="{r}"]'); p.wait_for_function(f"()=>Bomb3D.role==='{r}'", timeout=10000); settle(p)
            calls[r] = p.evaluate("()=>{const V=Bomb3D;V.renderer.info.autoReset=true;V.frame(true);return V.renderer.info.render.calls}")
        check(f'J52 PF1 {tag}: draw calls at the seat <= 150 (Deaf, Mute; v13 was 212-222)', calls['deaf'] <= 150 and calls['mute'] <= 150, calls)
        check(f'J55 PF1 {tag}: Blind (outlines on) stays under v13 (<= 230)', calls['blind'] <= 230, calls)
        if tag == 'desktop':
            st = p.evaluate("()=>{const V=Bomb3D;let lines=0,merged=0;V.van.group.traverseVisible(o=>{if(o.isLineSegments)lines++;if(o.userData.merged)merged++;});return {lines,merged,removed:V.merged}}")
            check('J55 PF1: merged van meshes carry Blind outlines (white edges visible)', st['lines'] > 5 and st['merged'] >= 3 and st['removed'] > 100, st)
        ctx.close()
    # J53 game feel (soft tier, Blind presses)
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1); p = ctx.new_page()
    p.on('pageerror', lambda e: print('PAGEERROR', e, flush=True))
    solo_start(p)
    p.click('#solobar button[data-role="blind"]'); p.wait_for_function("()=>Bomb3D.role==='blind'", timeout=10000); settle(p)
    r = p.evaluate("""()=>{const V=Bomb3D;V.focusOn(0,true);BN.C.S.strikes=0;const rs=BN.Board.regions[0].filter(x=>x.a);const c=regionCenter(rs[0]);const n0=V.feelN||0;BN.Board.tap(0,c[0],c[1]);
        return {n0,feel:V.lastPress&&V.lastPress.k,slot:V.lastPress&&V.lastPress.slot}}""")
    check('J53 FL1: a Blind tap on a part runs the press (the face sinks + dimple ring)', r['feel'] == 'press' and r['slot'] == 0, r)
    p.wait_for_function("()=>Bomb3D.slots[0].mesh.scale.x===1&&Bomb3D.slots[0].mesh.children.filter(c=>c.geometry&&c.geometry.type==='RingGeometry').length===0", timeout=15000)
    check('J53 FL1: the face springs back and the ring is removed', True)
    p.click('#solobar button[data-role="deaf"]'); p.wait_for_function("()=>Bomb3D.role==='deaf'", timeout=10000); settle(p)
    r = p.evaluate("""()=>new Promise(res=>{const V=Bomb3D;V.overview();BN.Board.strikeFx(0);const tints=[],rolls=[];const t0=performance.now();const f=()=>{V.frame(true);tints.push(V.lcdTint?V.lcdTint[1]:1);rolls.push(Math.abs(V.camera.rotation.z));if(performance.now()-t0<900)requestAnimationFrame(f);else res({feel:V.lastFeel.k,minG:Math.min(...tints),maxRoll:Math.max(...rolls),last:tints[tints.length-1]});};f();})""")
    check('J53 FL2: a strike flashes the lid LCD red and kicks the camera, then the LCD is normal again', r['feel'] == 'strike' and r['minG'] < 0.5 and r['last'] == 1, r)
    r = p.evaluate("""()=>{const V=Bomb3D;let n=0;BN.Board.solveFx(1);V.scene.traverse(o=>{if(o.isPoints)n++;});return {feel:V.lastFeel.k,points:n,routed:window.SFX?1:0}}""")
    check('J53 FL3: a solve bursts sparks (Points) + a ring out of the module', r['feel'] == 'solve' and r['points'] >= 1, r)
    p.wait_for_function("()=>{let n=0;Bomb3D.scene.traverse(o=>{if(o.isPoints)n++;});return n===0}", timeout=20000)
    check('J53 FL3: the burst cleans itself up', True)
    r = p.evaluate("""()=>new Promise(res=>{const V=Bomb3D;const g=[];const t0=performance.now();const f=()=>{V.timer('00:20',0,3,false);V.frame(true);g.push(V.lcdTint?V.lcdTint[1]:1);if(performance.now()-t0<1300)requestAnimationFrame(f);else res({pulsing:V.pulsing(),min:Math.min(...g),max:Math.max(...g)});};f();})""")
    check('J53 FL4: under 30 s the LCD pulses', r['pulsing'] and r['max'] - r['min'] > 0.15, r)
    r = p.evaluate("""()=>{const V=Bomb3D;const a=V.van.interact(V.van.walkie.children[0]),b=V.van.interact(V.van.tv.children[0]);const was=BN.Board.is3d();V.tap({prop:true,obj:V.van.tv});return {a,b,was,now:BN.Board.is3d()}}""")
    check('J53 PR1: walkie-talkie = mic prop, TV = 2D view prop (tap the TV switches to the 2D board)', r['a'] == 'walkie' and r['b'] == 'tv' and r['was'] and not r['now'], r)
    ctx.close()
    # J54 quality tiers
    for q, want in (('?quality=low&art=1', 3), ('?quality=high&art=1', 0)):
        ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1); p = ctx.new_page()
        solo_start(p, q=q)
        st = p.evaluate("()=>({tier:Bomb3D.Q.tier,pr:Bomb3D.renderer.getPixelRatio(),env:!!Bomb3D.scene.environment,sh:Bomb3D.renderer.shadowMap.enabled,auto:Bomb3D.Q.auto})")
        ok = st['tier'] == want and (st['pr'] <= 0.75 and not st['env'] and not st['sh'] if want == 3 else st['env'])
        check(f'J54 QA {q}: tier {want} (low = pixel ratio <= 0.75, no shadows, no env light; high = env light on)', ok, st)
        ctx.close()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1); p = ctx.new_page()
    solo_start(p, q='?quality=auto&art=1')
    try:
        p.wait_for_function("()=>{Bomb3D.tlookYaw=Math.sin(performance.now()/400)*0.4;Bomb3D.lastR=0;return Bomb3D.Q.tier>=1}", timeout=40000, polling=500)
    except Exception: pass
    st = p.evaluate("()=>({tier:Bomb3D.Q.tier,fps:Bomb3D.Q.fps,steps:Bomb3D.Q.steps,pr:Bomb3D.renderer.getPixelRatio()})")
    check('J54 QA auto: on a slow renderer the view steps down by itself', st['tier'] >= 1 and 'auto' in str(st['steps']), st)
    ctx.close()

def v10(browser):
    """J34-J36: public rooms, host migration, Metered relay (SPEC v10)."""
    ns = 't' + str(int(time.time()))[-7:]
    a = new_page(browser, 900, 760); bq = new_page(browser, 900, 760)
    a.goto(BASE + '?pubns=' + ns)
    r = a.evaluate("async()=>{const r=await Net.loadRelay();const t=PEER_OPTS.config.iceServers.filter(x=>/^turns?:/.test(String(x.urls)));if(!t.length)return {r,n:0,cand:[]};"
                   "const pc=new RTCPeerConnection({iceServers:t,iceTransportPolicy:'relay'});pc.createDataChannel('x');const cand=[];let hit;const got=new Promise(z=>hit=z);pc.onicecandidate=e=>{if(e.candidate){const ty=e.candidate.type||e.candidate.candidate.split(' ')[7];cand.push(ty);if(ty==='relay')hit();}};"
                   "await pc.setLocalDescription(await pc.createOffer());await Promise.race([got,new Promise(z=>setTimeout(z,20000))]);pc.close();return {r,n:t.length,cand};}")
    check('J36 NET3 Metered relay credentials load (turn: URLs in iceServers)', r['r'] == 'metered' and r['n'] >= 1, r)
    check('J36 NET3 a relay-only connection gathers a TURN relay candidate', 'relay' in r['cand'], r)
    a.fill('#name', 'Lister'); a.check('#pubList'); a.click('#btnCreate')
    try: a.wait_for_selector('#lobby .cl-code b', timeout=25000); code = a.inner_text('#lobby .cl-code b').strip()
    except Exception:
        check('J34 listed host created a room', False, a.inner_text('#menuMsg')); return
    a.wait_for_function("()=>Net.pubPeer&&Net.pubPeer.open", timeout=20000)
    bq.goto(BASE + '?pubns=' + ns); bq.fill('#name', 'Seeker'); bq.click('#btnBrowse')
    try: bq.wait_for_function("(c)=>[...document.querySelectorAll('#pubRooms .pr b')].some(b=>b.textContent===c)", arg=code, timeout=20000); ok = True
    except Exception: ok = False
    check('J34 MM1 🌐 Public rooms lists the listed room (code, host, 1/3)', ok, bq.inner_text('#pubRooms'))
    bq.click('#btnQuick')
    try: a.wait_for_function("()=>BN.C.L&&BN.C.L.players.length===2", timeout=30000); ok = True
    except Exception: ok = False
    check('J34 MM1 ⚡ Quick join puts the second player into that lobby', ok, bq.inner_text('#menuMsg'))
    a.context.close(); bq.context.close()
    # NET5 host migration
    h = new_page(browser, 800, 640); c1 = new_page(browser, 800, 640); c2 = new_page(browser, 800, 640)
    h.goto(BASE); h.fill('#name', 'Boss'); h.click('#btnCreate')
    try: h.wait_for_selector('#lobby .cl-code b', timeout=25000)
    except Exception:
        check('J35 host created a room', False, h.inner_text('#menuMsg')); return
    code = h.inner_text('#lobby .cl-code b').strip()
    for c, n in ((c1, 'Heir'), (c2, 'Third')):
        c.goto(BASE + '?room=' + code); c.fill('#name', n); c.click('#btnJoin')
        h.wait_for_function("(n)=>BN.C.L&&BN.C.L.players.length===n", arg=2 if n == 'Heir' else 3, timeout=30000)
    h.evaluate("()=>BN.Host.start(1)")
    for c in (c1, c2): c.wait_for_function("()=>BN.C.S&&BN.C.S.phase==='play'", timeout=20000)
    c1.wait_for_function("()=>BN.C.mig&&BN.C.mig.order&&BN.C.mig.order.length===2", timeout=10000)
    r1, r2 = c1.evaluate("()=>myRole()"), c2.evaluate("()=>myRole()"); id2 = c2.evaluate("()=>Net.myId")
    h.context.close()
    try: c1.wait_for_function("()=>Net.mode==='host'&&BN.C.S&&BN.C.S.phase==='play'", timeout=40000); ok = True
    except Exception: ok = False
    check('J35 NET5 host tab closed: the first client takes over the room (same code, bomb still running, same role)',
          ok and c1.evaluate("()=>myRole()") == r1 and c1.evaluate("()=>Net.code") == code, c1.evaluate("()=>({mode:Net.mode,code:Net.code,role:myRole(),ph:BN.C.S&&BN.C.S.phase})"))
    try: c2.wait_for_function("()=>Net.conn&&Net.conn.open&&!Net.recon", timeout=45000); c1.wait_for_function("(id)=>BN.Host.players[id]&&!BN.Host.players[id].gone", arg=id2, timeout=15000); ok = True
    except Exception: ok = False
    check('J35 NET5 the other client reconnects to the new host and keeps its role', ok and c2.evaluate("()=>myRole()") == r2,
          c2.evaluate("()=>({recon:Net.recon,open:!!(Net.conn&&Net.conn.open),role:myRole()})"))
    c1.context.close(); c2.context.close()

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/usr/bin/chromium'),
                           args=['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'] + GL)
    ONLY11 = '--only-v11' in sys.argv
    if '--only-v14' in sys.argv: v14(b); b.close(); fails = [r for r in results if not r[1]]; print(f'\n{len(results) - len(fails)}/{len(results)} checks passed'); sys.exit(1 if fails else 0)
    if '--only-v13' in sys.argv: v13(b); b.close(); fails = [r for r in results if not r[1]]; print(f'\n{len(results) - len(fails)}/{len(results)} checks passed'); sys.exit(1 if fails else 0)
    if '--only-v12' in sys.argv: v12(b); b.close(); fails = [r for r in results if not r[1]]; print(f'\n{len(results) - len(fails)}/{len(results)} checks passed'); sys.exit(1 if fails else 0)
    if ONLY11: v11(b); b.close(); fails = [r for r in results if not r[1]]; print(f'\n{len(results) - len(fails)}/{len(results)} checks passed'); sys.exit(1 if fails else 0)
    if '--only-v10' not in sys.argv: solo(b)
    if '--only-v10' not in sys.argv: v7(b)
    if '--only-v10' not in sys.argv: v8(b)
    if '--only-v10' not in sys.argv: v9(b)
    if '--only-v10' not in sys.argv or '--ui1' in sys.argv: ui1(b)
    if '--only-v10' not in sys.argv or '--v11' in sys.argv: v11(b)
    if '--only-v10' not in sys.argv or '--v12' in sys.argv: v12(b)
    if '--only-v10' not in sys.argv or '--v13' in sys.argv: v13(b)
    if '--only-v10' not in sys.argv or '--v14' in sys.argv: v14(b)
    if ONLINE and '--only-v10' not in sys.argv: online(b)
    if ONLINE and '--no-v10' not in sys.argv: v10(b)
    b.close()
fails = [r for r in results if not r[1]]
json.dump(results, open(os.path.join(SHOTS, 'results_new.json'), 'w'))
print(f'\n{len(results) - len(fails)}/{len(results)} checks passed')
sys.exit(1 if fails else 0)
