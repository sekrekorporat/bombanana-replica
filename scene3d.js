/* 3D stage (SPEC V1–V5): three low-poly monkeys in a minivan workshop around the bomb, three.js (vendored).
   Purely a view: gameplay stays in the 2D panels. The senses rules apply here too:
   Blind sees only white outlines and never gesture sprites; Deaf/Mute see colors and gestures. */
import * as THREE from './vendor/three.module.min.js';

const FUR=0x8b5a2b,SKIN=0xf1c27d;
const S3={ok:false,on:true,renderer:null,scene:null,cam:null,canvas:null,mounted:null,role:null,outline:false,
  monkeys:{},bomb:null,timerTex:null,timerCtx:null,lastTimer:'',fx:[],frames:0,last:0,talking:new Set(),seat:{},shake:0,flash:0};

function mat(c,o){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.85,metalness:.05,flatShading:true},o||{}));}
function mesh(g,m,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x||0,y||0,z||0);o.castShadow=false;return o;}

function makeMonkey(role){
  const g=new THREE.Group();g.name='monkey-'+role;
  const fur=mat(FUR),skin=mat(SKIN);
  const body=mesh(new THREE.SphereGeometry(.55,10,8),fur,0,.55,0);body.scale.set(1,1.15,.85);g.add(body);
  const belly=mesh(new THREE.SphereGeometry(.4,10,8),skin,0,.5,.2);belly.scale.set(1,1.1,.6);g.add(belly);
  const head=new THREE.Group();head.position.set(0,1.35,0);g.add(head);
  head.add(mesh(new THREE.SphereGeometry(.48,12,10),fur));
  for(const s of [-1,1]){head.add(mesh(new THREE.SphereGeometry(.17,8,6),fur,s*.5,.02,0));const inner=mesh(new THREE.SphereGeometry(.1,8,6),skin,s*.53,.02,.06);head.add(inner);}
  const face=mesh(new THREE.SphereGeometry(.36,12,10),skin,0,-.05,.25);face.scale.set(1.05,.95,.6);head.add(face);
  const muzzle=mesh(new THREE.SphereGeometry(.22,10,8),skin,0,-.17,.42);muzzle.scale.set(1.2,.8,.7);head.add(muzzle);
  for(const s of [-1,1])head.add(mesh(new THREE.SphereGeometry(.025,6,4),mat(0x5a3a1a),s*.05,-.1,.57));
  const mouth=mesh(new THREE.BoxGeometry(.16,.04,.04),mat(0x3b1f0e),0,-.27,.52);head.add(mouth);
  if(role!=='blind')for(const s of [-1,1]){head.add(mesh(new THREE.SphereGeometry(.06,8,6),mat(0x111111),s*.13,.06,.5));head.add(mesh(new THREE.SphereGeometry(.02,6,4),mat(0xffffff),s*.13+.02,.08,.55));}
  if(role==='blind'){const band=mesh(new THREE.CylinderGeometry(.5,.5,.16,16,1,true),mat(0x2b2b38,{side:THREE.DoubleSide}),0,.06,0);head.add(band);
    const knot=mesh(new THREE.BoxGeometry(.12,.1,.2),mat(0x2b2b38),0,.06,-.5);head.add(knot);}
  if(role==='mute')for(const r of [-.35,.35]){const t=mesh(new THREE.BoxGeometry(.34,.07,.03),mat(0xeeeeee),0,-.25,.56);t.rotation.z=r;head.add(t);}
  if(role==='deaf'){const red=mat(0xdd3333);
    const bandG=new THREE.TorusGeometry(.52,.045,6,16,Math.PI);const band=mesh(bandG,red,0,0,0);head.add(band);
    for(const s of [-1,1]){const cup=mesh(new THREE.CylinderGeometry(.2,.2,.14,12),red,s*.53,0,0);cup.rotation.z=Math.PI/2;head.add(cup);}}
  // arms with shoulder pivots
  const arms=[];
  for(const s of [-1,1]){const piv=new THREE.Group();piv.position.set(s*.5,.85,0);
    const arm=mesh(new THREE.CylinderGeometry(.09,.08,.65,6),fur,0,-.32,0);piv.add(arm);
    const hand=mesh(new THREE.SphereGeometry(.11,8,6),skin,0,-.66,0);piv.add(hand);
    piv.rotation.z=s*.35;g.add(piv);arms.push(piv);}
  // tail
  const tail=mesh(new THREE.TorusGeometry(.3,.05,6,12,Math.PI*1.3),fur,0,.35,-.5);tail.rotation.y=Math.PI/2;g.add(tail);
  if(role==='mute'){ // the manual
    const book=new THREE.Group();book.position.set(0,.7,.55);book.rotation.x=-.9;
    for(const s of [-1,1]){const p=mesh(new THREE.BoxGeometry(.3,.02,.38),mat(0xfff6d5),s*.15,0,0);p.rotation.z=s*-.15;book.add(p);}
    book.add(mesh(new THREE.BoxGeometry(.62,.015,.4),mat(0xc0392b),0,-.02,0));g.add(book);}
  const ring=mesh(new THREE.RingGeometry(.65,.8,24),new THREE.MeshBasicMaterial({color:0xffd54f,side:THREE.DoubleSide}),0,.01,0);ring.rotation.x=-Math.PI/2;ring.visible=false;g.add(ring);
  return {g,head,mouth,arms,ring,role,base:new THREE.Vector3(),hop:0,jolt:0,wave:0,reach:0,knock:0};
}

function makeBomb(){
  const g=new THREE.Group();g.name='bomb';
  const body=mesh(new THREE.BoxGeometry(1.5,.55,1),mat(0x3d434a,{metalness:.4,roughness:.5}),0,.28,0);g.add(body);
  for(let i=0;i<4;i++){const d=mesh(new THREE.CylinderGeometry(.09,.09,1.1,10),mat(0xc62828),-.45+i*.3,.66,-.15);d.rotation.z=Math.PI/2;d.rotation.y=Math.PI/2;g.add(d);}
  const cv=document.createElement('canvas');cv.width=256;cv.height=96;const ctx=cv.getContext('2d');const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const scr=mesh(new THREE.PlaneGeometry(.8,.3),new THREE.MeshBasicMaterial({map:tex}),0,.32,.505);g.add(scr);
  const wc=[0xe53935,0x1e63d6,0xfdd835,0x2e9e44];
  wc.forEach((c,i)=>{const w=mesh(new THREE.TorusGeometry(.12,.025,5,10,Math.PI),mat(c),-.55+i*.14,.58,.42);w.rotation.x=-.4;g.add(w);});
  const ant=mesh(new THREE.CylinderGeometry(.015,.015,.5,4),mat(0x888888),.6,.75,-.3);g.add(ant);
  const tip=mesh(new THREE.SphereGeometry(.05,6,4),new THREE.MeshBasicMaterial({color:0xff2222}),.6,1,-.3);tip.name='tip';g.add(tip);
  S3.timerCtx=ctx;S3.timerTex=tex;S3.bombTip=tip;
  return g;
}

function makeVan(){
  const g=new THREE.Group();
  const floor=mesh(new THREE.PlaneGeometry(9,7),mat(0x8d6e63),0,0,0);floor.rotation.x=-Math.PI/2;g.add(floor);
  const wall=mat(0x5f8f8b,{side:THREE.DoubleSide});
  const back=mesh(new THREE.PlaneGeometry(9,4),wall,0,2,-2.6);g.add(back);
  for(const s of [-1,1]){const w=mesh(new THREE.PlaneGeometry(7,4),wall,s*4.5,2,.9);w.rotation.y=-s*Math.PI/2;g.add(w);}
  const win=mesh(new THREE.PlaneGeometry(2.4,1),new THREE.MeshBasicMaterial({color:0x9fd8ff}),0,2.6,-2.58);g.add(win);
  const frame=mesh(new THREE.PlaneGeometry(2.6,1.2),mat(0x37474f),0,2.6,-2.59);g.add(frame);
  for(let i=0;i<3;i++){const sh=mesh(new THREE.BoxGeometry(1.6,.08,.4),mat(0x6d4c41),-3.2+i*.05,1.2+i*.7,-2.35);g.add(sh);
    for(let k=0;k<3;k++)g.add(mesh(new THREE.BoxGeometry(.18,.22+.05*k,.18),mat([0xffc107,0x90a4ae,0xef5350][k]),-3.7+k*.4+i*.05,1.37+i*.7,-2.35));}
  const bananas=mesh(new THREE.TorusGeometry(.18,.06,6,10,Math.PI*.8),mat(0xffe135),3.3,1.35,-2.3);g.add(bananas);
  const table=new THREE.Group();table.add(mesh(new THREE.BoxGeometry(2.6,.12,1.7),mat(0xa1887f),0,.9,0));
  for(const x of [-1.15,1.15])for(const z of [-.7,.7])table.add(mesh(new THREE.BoxGeometry(.1,.9,.1),mat(0x6d4c41),x,.45,z));
  g.add(table);
  return g;
}

function bananaMesh(){const b=mesh(new THREE.TorusGeometry(.18,.06,6,10,Math.PI*.8),mat(0xffe135));return b;}

function textSprite(text,color){
  const cv=document.createElement('canvas');cv.width=128;cv.height=128;const c=cv.getContext('2d');
  c.fillStyle='#fff';c.beginPath();c.arc(64,64,58,0,7);c.fill();c.strokeStyle='#333';c.lineWidth=5;c.stroke();
  if(color){c.fillStyle=color;c.fillRect(30,30,68,68);c.strokeRect(30,30,68,68);}
  else{c.fillStyle='#222';c.font='bold 64px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,64,70);}
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));sp.scale.set(.7,.7,.7);sp.name='gesture';sp.renderOrder=10;return sp;
}

/* outline look for the Blind (white edges on black) */
const BLACK=new THREE.MeshBasicMaterial({color:0x000000});
const EDGE=new THREE.LineBasicMaterial({color:0xffffff});
function setOutline(on){
  if(S3.outline===on)return;S3.outline=on;
  S3.scene.traverse(o=>{
    if(o.isMesh){
      if(!o.userData.mat)o.userData.mat=o.material;
      if(on&&!o.userData.edges&&o.name!=='tip'){const e=new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry,25),EDGE);e.userData.isEdge=true;o.add(e);o.userData.edges=e;}
      o.material=on?BLACK:o.userData.mat;if(o.userData.edges)o.userData.edges.visible=on;
    }
  });
  S3.scene.background=new THREE.Color(on?0x000000:0x1d3b1f);
}

function build(){
  const sc=new THREE.Scene();S3.scene=sc;sc.background=new THREE.Color(0x1d3b1f);
  sc.add(new THREE.HemisphereLight(0xfff4e0,0x3a2a1a,1.6));
  const d=new THREE.DirectionalLight(0xffffff,1.4);d.position.set(2,5,4);sc.add(d);
  sc.add(makeVan());
  S3.bomb=makeBomb();S3.bomb.position.set(0,.96,0);sc.add(S3.bomb);
  S3.seat={blind:{p:[0,0,1.45],ry:Math.PI},mute:{p:[-1.85,0,.1],ry:Math.PI/2+.25},deaf:{p:[1.85,0,.1],ry:-Math.PI/2-.25}};
  for(const r of ['blind','mute','deaf']){const m=makeMonkey(r);const s=S3.seat[r];m.g.position.set(...s.p);m.base.set(...s.p);m.g.rotation.y=s.ry;sc.add(m.g);S3.monkeys[r]=m;}
  // blind faces the bomb from the front: rotate to look at the table
  S3.monkeys.blind.g.rotation.y=Math.PI;
  S3.cam=new THREE.PerspectiveCamera(42,2,.1,50);
}

function camFor(role,t){
  const c=S3.cam;const sway=Math.sin(t/4000)*.25;
  if(!role||S3.mode==='menu'){c.position.set(Math.sin(t/6000)*4.2,3.1,Math.cos(t/6000)*4.2+.4);c.lookAt(0,1.1,0);return;}
  const seat={blind:[0,2.7,3.9],mute:[-3.6,2.6,2.2],deaf:[3.6,2.6,2.2]}[role]||[0,3,4];
  c.position.set(seat[0]+sway,seat[1],seat[2]);c.lookAt(0,1.05,0);
}

function drawTimer(txt,strikes,red){
  if(txt===S3.lastTimer)return;S3.lastTimer=txt;const c=S3.timerCtx;
  c.fillStyle=red?'#3a0000':'#111';c.fillRect(0,0,256,96);c.fillStyle='#ff3b30';c.font='bold 64px monospace';c.textAlign='center';c.textBaseline='middle';
  c.fillText(txt,128,52);S3.timerTex.needsUpdate=true;
}

function tick(t){
  requestAnimationFrame(tick);
  if(!S3.on||!S3.mounted||!S3.mounted.offsetParent)return;
  if(t-S3.last<33)return;const dt=Math.min(.1,(t-S3.last)/1000);S3.last=t;
  const W=S3.mounted.clientWidth,H=S3.mounted.clientHeight;if(!W||!H)return;
  const cv=S3.renderer.domElement;if(cv.width!==Math.floor(W*S3.dpr)||cv.height!==Math.floor(H*S3.dpr)){S3.renderer.setSize(W,H,false);S3.cam.aspect=W/H;S3.cam.updateProjectionMatrix();}
  const role=S3.mode==='menu'?null:(window.myRole?window.myRole():null);
  if(role!==S3.role){S3.role=role;for(const r in S3.monkeys)S3.monkeys[r].ring.visible=r===role;if(role==='blind')clearGestures();}
  setOutline(role==='blind');
  camFor(role,t);
  // timer on the bomb
  const G=window.BN&&window.BN.C;const St=G&&G.S;
  if(S3.mode!=='menu'&&St){const tl=window.timeLeft?window.timeLeft():0;const m=Math.floor(Math.ceil(tl)/60),s=Math.ceil(tl)%60;
    drawTimer(role==='blind'?'▒:▒▒':m+':'+(s<10?'0':'')+s,St.strikes,S3.flash>0);}
  else drawTimer('🍌:00',0,false);
  S3.bombTip.visible=Math.floor(t/500)%2===0;
  // bomb shake
  if(S3.shake>0){S3.shake-=dt;S3.bomb.position.x=(Math.random()-.5)*.08;S3.bomb.position.z=(Math.random()-.5)*.08;}else S3.bomb.position.set(0,.96,0);
  if(S3.flash>0)S3.flash-=dt;
  // monkeys
  const talk=S3.talking;
  for(const r in S3.monkeys){const m=S3.monkeys[r];
    const bob=Math.sin(t/600+r.length)*.03;m.hop=Math.max(0,m.hop-dt);
    const hopY=m.hop>0?Math.abs(Math.sin(m.hop*9))*.5:0;
    m.g.position.y=m.base.y+bob+hopY;
    m.jolt=Math.max(0,m.jolt-dt);m.head.rotation.z=m.jolt>0?Math.sin(m.jolt*40)*.35:Math.sin(t/900+r.length)*.05;
    m.knock=Math.max(0,m.knock-dt*.4);m.g.rotation.x=-m.knock*1.2;
    const tk=talk.has(r)&&r!=='mute';m.mouth.scale.y=tk?1+Math.abs(Math.sin(t/70))*4:1;
    m.wave=Math.max(0,m.wave-dt);m.reach=Math.max(0,m.reach-dt);
    const R=m.arms[1],L=m.arms[0];
    if(m.wave>0){R.rotation.z=-2.6+Math.sin(m.wave*14)*.35;R.rotation.x=0;}
    else if(m.reach>0){R.rotation.x=-1.3;L.rotation.x=-1.3;R.rotation.z=.1;L.rotation.z=-.1;}
    else{R.rotation.z=.35;R.rotation.x=Math.sin(t/700)*.08;L.rotation.z=-.35;L.rotation.x=-Math.sin(t/700)*.08;}
  }
  // transient effects
  S3.fx=S3.fx.filter(f=>{f.t+=dt;const k=f.t/f.d;if(k>=1){S3.scene.remove(f.o);return false;}f.step(k,f.o);return true;});
  S3.renderer.render(S3.scene,S3.cam);S3.frames++;
}

function headPos(r){const m=S3.monkeys[r];return new THREE.Vector3(m.base.x,m.base.y+2.1,m.base.z);}
function clearGestures(){S3.fx=S3.fx.filter(f=>{if(f.kind==='gesture'){S3.scene.remove(f.o);return false;}return true;});}
function canSee(){const r=window.myRole?window.myRole():null;return S3.mode!=='menu'&&r!=='blind';}

const API={
  get ok(){return S3.ok;},
  init(){
    try{
      const cv=document.createElement('canvas');cv.id='c3d';S3.canvas=cv;
      const rd=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'low-power'});
      S3.dpr=Math.min(window.devicePixelRatio||1,1.5);rd.setPixelRatio(S3.dpr);rd.outputColorSpace=THREE.SRGBColorSpace;S3.renderer=rd;
      build();S3.ok=true;
    }catch(e){console.warn('3D off:',e&&e.message);S3.ok=false;document.body.classList.add('no3d');return false;}
    try{S3.on=localStorage.getItem('bnr_3d')!=='0';}catch(e){}
    requestAnimationFrame(tick);return true;
  },
  mount(el,mode){if(!S3.ok||!el)return;S3.mode=mode;if(S3.canvas.parentNode!==el)el.appendChild(S3.canvas);S3.mounted=el;el.classList.toggle('off',!S3.on);},
  toggle(){S3.on=!S3.on;try{localStorage.setItem('bnr_3d',S3.on?'1':'0');}catch(e){}if(S3.mounted)S3.mounted.classList.toggle('off',!S3.on);return S3.on;},
  setTalking(set){S3.talking=set||new Set();},
  // gestures are only drawn for roles that can see them (R4a); app.js already filters, this is the second lock
  gesture(from,text,color){if(!S3.ok||!canSee())return;const m=S3.monkeys[from];if(!m)return;m.wave=1.6;
    const sp=textSprite(text,color);const p=headPos(from);sp.position.copy(p);S3.scene.add(sp);
    S3.fx.push({kind:'gesture',o:sp,t:0,d:2.6,step:(k,o)=>{o.position.y=p.y+k*.5;o.material.opacity=k<.8?1:1-(k-.8)*5;}});},
  banana(from,to){if(!S3.ok)return;const tm=S3.monkeys[to];if(!canSee()){if(tm)tm.jolt=.6;return;}
    const fm=S3.monkeys[from];if(fm)fm.wave=.6;const a=headPos(from),b=headPos(to);const o=bananaMesh();S3.scene.add(o);
    S3.fx.push({kind:'banana',o,t:0,d:.8,step:(k,o)=>{o.position.lerpVectors(a,b,k);o.position.y+=Math.sin(k*Math.PI)*1.2;o.rotation.z=k*12;if(k>.95&&tm)tm.jolt=.6;}});},
  slap(from,to){if(!S3.ok)return;const tm=S3.monkeys[to];if(tm)tm.jolt=.7;if(!canSee())return;const fm=S3.monkeys[from];if(fm)fm.wave=.5;},
  reach(){const m=S3.monkeys.blind;if(m)m.reach=1.2;},
  strike(){S3.shake=.6;S3.flash=.6;},
  boom(){if(!S3.ok)return;S3.shake=1;for(const r in S3.monkeys)S3.monkeys[r].knock=1;
    const o=mesh(new THREE.SphereGeometry(.5,12,10),new THREE.MeshBasicMaterial({color:0xff9800,transparent:true}),0,1.3,0);S3.scene.add(o);
    S3.fx.push({kind:'boom',o,t:0,d:1.4,step:(k,o)=>{o.scale.setScalar(1+k*7);o.material.opacity=1-k;}});},
  won(){for(const r in S3.monkeys)S3.monkeys[r].hop=2;},
  reset(){clearGestures();S3.shake=0;S3.flash=0;for(const r in S3.monkeys){const m=S3.monkeys[r];m.knock=0;m.hop=0;m.wave=0;m.jolt=0;m.reach=0;}},
  debug(){let sprites=0,edges=0;S3.scene&&S3.scene.traverse(o=>{if(o.name==='gesture')sprites++;if(o.userData&&o.userData.isEdge&&o.visible)edges++;});
    return {ok:S3.ok,on:S3.on,frames:S3.frames,outline:S3.outline,sprites,edges,mode:S3.mode||null,mounted:S3.mounted?S3.mounted.id:null,
      canvas:S3.canvas?[S3.canvas.width,S3.canvas.height]:null};}
};
window.Scene3D=API;
API.init();
window.dispatchEvent(new Event('scene3d-ready'));
