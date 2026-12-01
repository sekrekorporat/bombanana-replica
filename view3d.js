/* BOMBANANA fan replica - 3D view (SPEC V1-V3). Three.js r170 vendored as an ES module, no build step.
   The bomb's module faces are 512x512 canvases drawn by modules.js (same drawing + hit regions as the 2D fallback);
   taps are raycast to a face, its uv becomes canvas coords, and app.js resolves the hit region. */
import * as THREE from './vendor/three.module.min.js';
import {buildVan} from './van.js';
import {buildBriefcase} from './briefcase.js';

const SLOT=1.2,GAP=0.13,COLS=3,ROWS=2;
const BW=COLS*SLOT+(COLS+1)*GAP,BH=ROWS*SLOT+(ROWS+1)*GAP,BD=1.3;
const SEATS=[[-3.3,-0.55,-1.5],[3.3,-0.55,-1.5]];
const lerp=(a,b,k)=>a+(b-a)*k;

const V={ok:false,el:null,renderer:null,scene:null,camera:null,bomb:null,slots:[],role:null,
  yaw:0,pitch:0.5,tyaw:0,tpitch:0.5,zoom:1,tzoom:1,focus:-1,cam:new THREE.Vector3(0,1,9),tcam:new THREE.Vector3(0,1,9),look:new THREE.Vector3(),tlook:new THREE.Vector3(),
  monkeys:{},seatOf:{},fx:[],outl:[],blindMats:[],onTap:null,onHover:null,onFocus:null,eggClicks:0,egg:null,t0:performance.now(),
  init(el){
    try{
      const cv=document.createElement('canvas');const gl=cv.getContext('webgl2')||cv.getContext('webgl');if(!gl)return false;
      const r=new THREE.WebGLRenderer({antialias:window.devicePixelRatio<2,alpha:false,powerPreference:'low-power'});
      r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));r.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer=r;this.el=el;r.domElement.className='c3d';r.domElement.style.touchAction='none';
      const sc=new THREE.Scene();this.scene=sc;
      this.camera=new THREE.PerspectiveCamera(42,1,0.1,100);
      const hemi=new THREE.HemisphereLight(0xfff4d6,0x2a3d22,1.1);sc.add(hemi);
      const sun=new THREE.DirectionalLight(0xffffff,1.3);sun.position.set(3,6,5);sc.add(sun);this.lights=[[hemi,1.1],[sun,1.3]];
      this.lineMat=new THREE.LineBasicMaterial({color:0xe9e9e9});this.blackMat=new THREE.MeshBasicMaterial({color:0x000000});
      this.build();this.bindInput();this.ok=true;return true;
    }catch(e){console.warn('3D init failed',e);this.ok=false;return false;}
  },
  /* ---------- scene ---------- */
  outline(mesh,thr){const e=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,thr||25),this.lineMat);e.visible=false;mesh.add(e);this.outl.push({mesh,e,mat:mesh.material});},
  mat(c,o){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:.15,flatShading:true},o||{}));},
  build(){
    const sc=this.scene;
    // SPEC V7: van interior (research parts) instead of the round table in the jungle
    this.van=buildVan(THREE,{mat:(c,o)=>this.mat(c,o),outline:(m,t)=>this.outline(m,t),tableY:-BH/2-0.62,seats:SEATS});sc.add(this.van.group);
    this.floor=new THREE.Object3D();
    const bomb=new THREE.Group();this.bomb=bomb;sc.add(bomb);
    const body=new THREE.Mesh(new THREE.BoxGeometry(BW,BH,BD),this.mat(0x2e3033,{metalness:.2}));bomb.add(body);this.outline(body);
    if(0)for(const s of [-1,1])for(const t of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(0.16,BH+0.12,0.16),this.mat(0x2c333b));rail.position.set(s*(BW/2),0,t*(BD/2));bomb.add(rail);this.outline(rail);}
    if(0)for(const s of [-1,1]){const h=new THREE.Mesh(new THREE.TorusGeometry(0.32,0.07,5,10,Math.PI),this.mat(0x2c333b));h.position.set(s*(BW/2+0.02),0.2,0);h.rotation.y=Math.PI/2;h.rotation.z=s>0?-Math.PI/2:Math.PI/2;bomb.add(h);this.outline(h);}
    // banana bundle strapped on top (the "dynamite")
    this.bananas=new THREE.Group();
    for(let i=0;i<3;i++){const b=this.bananaMesh();b.position.set(-0.6+i*0.6,BH/2+0.16,-0.25);b.rotation.set(Math.PI/2,0,Math.PI/2);this.bananas.add(b);}
    const strap=new THREE.Mesh(new THREE.BoxGeometry(2.1,0.08,0.5),this.mat(0x1b1b1b));strap.position.set(0,BH/2+0.2,-0.25);this.bananas.add(strap);this.outline(strap);
    sc.add(this.bananas);this.bananas.position.set(2.7,-BH/2-0.62+0.33-(BH/2+0.16),-0.7);this.bananas.rotation.y=-1.2;   // banana box on the felt (research parts)
    this.case=buildBriefcase(THREE,{mat:(c,o)=>this.mat(c,o),outline:(m,t)=>this.outline(m,t),W:BW,H:BH,D:BD,back:false,openAngle:0.35});bomb.add(this.case.group);
    // timer box on top
    const tc=document.createElement('canvas');tc.width=256;tc.height=96;this.timerCanvas=tc;this.timerTex=new THREE.CanvasTexture(tc);this.timerTex.colorSpace=THREE.SRGBColorSpace;
    const tbox=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.55,0.5),this.mat(0x1b1b1b));tbox.position.set(0,BH/2+0.3,0.3);/*timer box replaced by the case LCD*/
    const tface=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.5),new THREE.MeshBasicMaterial({map:this.timerTex}));tface.position.set(0,BH/2+0.3,0.552);
    // bottom plate (fan easter egg lives here)
    this.under=new THREE.Group();this.under.position.set(0,-BH/2-0.006,0);this.under.rotation.x=Math.PI/2;bomb.add(this.under);
    // monkeys
    for(const role of ['blind','mute','deaf'])this.monkeys[role]=this.monkey(role);
  },
  bananaMesh(){
    const g=new THREE.Group();const y=this.mat(0xf7d038);const br=this.mat(0x5a3a1a);
    const body=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.11,6,10,Math.PI*0.75),y);g.add(body);this.outline(body,35);
    const tip=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.05,0.14,5),br);tip.position.set(0.42,0,0);tip.rotation.z=0.2;g.add(tip);
    g.userData.banana=true;return g;
  },
  monkey(role){
    const g=new THREE.Group();const fur=this.mat(0x8b5a2b),skin=this.mat(0xf1c27d);
    const add=(geo,m,x,y,z,sx,sy,sz)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);if(sx)o.scale.set(sx,sy,sz);g.add(o);this.outline(o,30);return o;};
    add(new THREE.CylinderGeometry(0.45,0.7,1.3,7),fur,0,-0.9,0);
    add(new THREE.IcosahedronGeometry(0.62,1),fur,0,0.25,0);
    add(new THREE.IcosahedronGeometry(0.42,1),skin,0,0.12,0.4,1,0.8,0.6);
    for(const s of [-1,1]){add(new THREE.IcosahedronGeometry(0.2,0),fur,s*0.66,0.32,0);add(new THREE.IcosahedronGeometry(0.11,0),skin,s*0.7,0.32,0.06);
      if(role!=='blind')add(new THREE.IcosahedronGeometry(0.075,0),this.mat(0x111111),s*0.2,0.38,0.52);}
    if(role==='blind')add(new THREE.BoxGeometry(1.36,0.2,0.2),this.mat(0x2b2b38),0,0.38,0.42);
    if(role==='mute'){const a=add(new THREE.BoxGeometry(0.5,0.1,0.05),this.mat(0xeeeeee),0,0.02,0.66);a.rotation.z=0.35;const b=add(new THREE.BoxGeometry(0.5,0.1,0.05),this.mat(0xeeeeee),0,0.02,0.66);b.rotation.z=-0.35;}
    if(role==='deaf'){for(const s of [-1,1])add(new THREE.SphereGeometry(0.24,8,6),this.mat(0xd33a3a),s*0.68,0.32,0.02);
      const band=add(new THREE.TorusGeometry(0.7,0.05,5,12,Math.PI),this.mat(0xd33a3a),0,0.32,0.02);band.rotation.z=0;}
    const tag=this.sprite(({blind:'🙈',mute:'🙊',deaf:'🙉'})[role],0.5);tag.position.set(0,1.25,0);g.add(tag);g.userData.tag=tag;
    g.visible=false;this.scene.add(g);return g;
  },
  sprite(text,size,bg){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
    if(bg){x.fillStyle=bg;x.beginPath();x.arc(64,64,60,0,7);x.fill();}
    x.font='84px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(text,64,70);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.scale.set(size,size,size);s.renderOrder=5;return s;},
  /* ---------- bomb slots ---------- */
  slotPos(i){const face=i<6?0:1,k=i%6,col=k%COLS,row=Math.floor(k/COLS);
    const x=-BW/2+GAP+SLOT/2+col*(SLOT+GAP),y=BH/2-GAP-SLOT/2-row*(SLOT+GAP);
    return face===0?{x,y,z:BD/2+0.012,ry:0,face}:{x:-x,y,z:-BD/2-0.012,ry:Math.PI,face};},
  setBomb(n){
    if(this.slots.length===n)return;
    for(const s of this.slots){this.bomb.remove(s.mesh);this.bomb.remove(s.frame);s.tex.dispose();}
    this.slots=[];if(this.case){this.case.setOpen(0);this.case.open();}   // SPEC A13: the case opens when a new bomb arrives
    for(let i=0;i<12;i++){const p=this.slotPos(i);
      if(i>=n){const blank=new THREE.Mesh(new THREE.BoxGeometry(SLOT,SLOT,0.04),this.mat(0x37414b));blank.position.set(p.x,p.y,p.z-(p.face?-0.01:0.01));blank.rotation.y=p.ry;this.bomb.add(blank);this.outline(blank);this.slots.push({blank:true,mesh:blank,frame:blank,tex:{dispose(){}}});continue;}
      const c=document.createElement('canvas');c.width=c.height=512;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(SLOT,SLOT),new THREE.MeshBasicMaterial({map:tex}));mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.ry;mesh.userData.slot=i;
      const frame=new THREE.Mesh(new THREE.BoxGeometry(SLOT+0.08,SLOT+0.08,0.05),this.mat(0x22282e));frame.position.set(p.x,p.y,p.z+(p.face?0.032:-0.032));frame.rotation.y=p.ry;
      this.bomb.add(frame);this.bomb.add(mesh);this.outline(frame);
      this.slots.push({mesh,frame,canvas:c,ctx:c.getContext('2d'),tex,key:null});}
  },
  /* SPEC V9: power outage darkens the van, screens keep glowing */
  setPower(on){on=!!on;if(this.dark===!on)return;this.dark=!on;if(this.van)this.van.setPower(on);for(const [l,i] of this.lights||[])l.intensity=on?i:i*0.06;this.tkey=null;this.lastR=0;},
  canvasOf(i){const s=this.slots[i];return s&&!s.blank?s:null;},
  touched(i){const s=this.slots[i];if(s&&s.tex)s.tex.needsUpdate=true;},
  setRole(role){
    if(this.role===role)return;this.role=role;const B=role==='blind';
    this.scene.background=new THREE.Color(B?0x000000:0x101820);this.scene.fog=null;
    for(const o of this.outl){o.e.visible=B;o.mesh.material=B?this.blackMat:o.mat;}
    this.floor.visible=!B;
    let k=0;for(const r of ['blind','mute','deaf']){const m=this.monkeys[r];m.visible=r!==role;m.userData.tag.visible=!B;if(r!==role){const s=SEATS[k++];m.position.set(s[0],s[1],s[2]);m.lookAt(0,s[1],0.5);this.seatOf[r]=m;}}
    if(this.egg)this.egg.paint(B);
  },
  /* ---------- camera ---------- */
  size(){const w=this.el.clientWidth||300,h=this.el.clientHeight||300;return [w,h];},
  fitDist(w,h,margin){const v=this.camera.fov*Math.PI/360;const asp=this.camera.aspect;return Math.max(h/2/Math.tan(v),w/2/(Math.tan(v)*asp))+margin;},
  overview(){this.focus=-1;this.tlook.set(0,-0.1,0);const d=this.fitDist(BW+1.0,BH+1.6,BD/2)*this.tzoom;this.tcam.set(0,0.9+d*0.12,d);if(this.onFocus)this.onFocus(-1);},
  focusOn(i,instant){const p=this.slotPos(i);this.focus=i;this.tyaw=p.face?Math.PI:0;this.tpitch=0;
    const wx=p.face?-p.x:p.x;this.tlook.set(wx,p.y,BD/2);const d=this.fitDist(SLOT+0.25,SLOT+0.25,0);this.tcam.set(wx,p.y,BD/2+d);
    if(instant){this.yaw=this.tyaw;this.pitch=this.tpitch;this.cam.copy(this.tcam);this.look.copy(this.tlook);this.apply();}if(this.onFocus)this.onFocus(i);},
  flip(){const f=Math.round(this.tyaw/Math.PI);this.tyaw=(f+1)*Math.PI;this.tpitch=0.5;this.overview();},
  apply(){this.bomb.rotation.set(this.pitch,this.yaw,0);this.camera.position.copy(this.cam);this.camera.lookAt(this.look);this.camera.updateMatrixWorld();this.bomb.updateMatrixWorld(true);},
  resize(){const [w,h]=this.size();this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();if(this.focus>=0)this.focusOn(this.focus,false);else this.overview();},
  /* ---------- picking ---------- */
  ray:new THREE.Raycaster(),
  pick(cx,cy,withProps){const r=this.renderer.domElement.getBoundingClientRect();const v=new THREE.Vector2((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height)*2+1);
    this.ray.setFromCamera(v,this.camera);
    const targets=this.slots.filter(s=>!s.blank).map(s=>s.mesh).concat([this.bananas],this.egg&&this.egg.obj.visible?[this.egg.obj]:[],withProps&&this.van?this.van.props:[]);
    const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};
    const hits=this.ray.intersectObjects(targets,true).filter(x=>vis(x.object));if(!hits.length)return null;const h=hits[0];
    if(h.object.userData.slot!==undefined){const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);if(n.dot(this.ray.ray.direction)>0)return null;
      return {slot:h.object.userData.slot,x:h.uv.x*512,y:(1-h.uv.y)*512};}
    if(withProps&&this.van){let q=h.object;while(q&&!this.van.props.includes(q))q=q.parent;if(q)return {prop:true,obj:q};}   // SPEC V11 props (cosmetic)
    let o=h.object;while(o&&!o.userData.banana&&o!==this.bananas&&!(this.egg&&o===this.egg.obj))o=o.parent;
    if(this.egg&&o===this.egg.obj)return {egg:true};return {bananas:true};},
  project(slot,x,y){const s=this.slots[slot];if(!s||s.blank)return null;const p=new THREE.Vector3((x/512-0.5)*SLOT,(0.5-y/512)*SLOT,0);s.mesh.localToWorld(p);
    p.project(this.camera);const r=this.renderer.domElement.getBoundingClientRect();return [r.left+(p.x+1)/2*r.width,r.top+(1-p.y)/2*r.height,p.z];},
  slotPx(i){const a=this.project(i,0,256),b=this.project(i,512,256);if(!a||!b)return 0;return Math.hypot(a[0]-b[0],a[1]-b[1]);},
  facing(i){const s=this.slots[i];if(!s||s.blank)return false;const n=new THREE.Vector3(0,0,1).transformDirection(s.mesh.matrixWorld);const to=this.camera.position.clone().sub(s.mesh.getWorldPosition(new THREE.Vector3()));return n.dot(to)>0;},
  /* ---------- input: drag rotates, wheel/pinch zooms, tap picks ---------- */
  bindInput(){
    const el=this.renderer.domElement;const P=new Map();let drag=false,sx=0,sy=0,pinch0=0,z0=1;
    el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);
      if(P.size===1){drag=false;sx=e.clientX;sy=e.clientY;}if(P.size===2){const [a,b]=[...P.values()];pinch0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=this.tzoom;drag=true;}});
    el.addEventListener('pointermove',e=>{
      if(!P.has(e.pointerId)){if(e.pointerType==='mouse'&&this.onHover)this.onHover(this.pick(e.clientX,e.clientY),e);return;}
      const prev=P.get(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);
      if(P.size===2){const [a,b]=[...P.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch0>0){this.tzoom=Math.max(0.45,Math.min(1.8,z0*pinch0/d));if(this.focus<0)this.overview();}return;}
      if(!drag&&Math.hypot(e.clientX-sx,e.clientY-sy)>9){drag=true;if(this.focus>=0){this.focus=-1;this.overview();}}
      if(drag){this.tyaw+=(e.clientX-prev[0])*0.009;this.tpitch=Math.max(-1.35,Math.min(1.35,this.tpitch+(e.clientY-prev[1])*0.007));}
    });
    const up=e=>{if(!P.has(e.pointerId))return;P.delete(e.pointerId);if(P.size)return;
      if(!drag&&e.type==='pointerup'){const h=this.pick(e.clientX,e.clientY,true);this.tap(h,e);}drag=false;};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    el.addEventListener('wheel',e=>{e.preventDefault();this.tzoom=Math.max(0.45,Math.min(1.8,this.tzoom*(1+e.deltaY*0.0012)));if(this.focus<0)this.overview();},{passive:false});
    el.addEventListener('contextmenu',e=>e.preventDefault());
    el.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false}); // no ghost click on whatever appears under the finger (e.g. the result screen)
  },
  tap(h,e){
    if(h&&h.prop){this.van.interact(h.obj);this.propUntil=performance.now()+2300;this.lastR=0;return;}
    if(h&&h.bananas){this.eggClicks++;this.wiggle();if(this.eggClicks>=3){this.eggClicks=0;this.showEgg();}return;}
    if(h&&h.egg){this.hideEgg();return;}
    if(!h){if(this.focus>=0)this.overview();return;}
    if(this.focus!==h.slot&&this.slotPx(h.slot)<300){this.focusOn(h.slot);return;}
    if(this.onTap)this.onTap(h,e);
  },
  wiggle(){this.fx.push({t:0,dur:0.5,step:(k)=>{this.bananas.rotation.z=Math.sin(k*Math.PI*6)*0.12*(1-k);}});},
  /* ---------- fx ---------- */
  bubble(role,text){const m=this.seatOf[role];if(!m||!m.visible)return;const s=this.sprite(text,0.01,'rgba(255,255,255,.92)');s.position.set(m.position.x,m.position.y+2.1,m.position.z);this.scene.add(s);
    this.fx.push({t:0,dur:2.6,step:k=>{const z=k<0.15?k/0.15:1;s.scale.setScalar(1.1*z);s.material.opacity=k>0.8?(1-k)/0.2:1;},end:()=>this.scene.remove(s)});},
  throwBanana(from,to){const a=from==='me'?this.camera.position.clone().add(new THREE.Vector3(0,-1,-1)):(this.seatOf[from]?this.seatOf[from].position.clone().add(new THREE.Vector3(0,0.6,0)):null);
    const b=to==='me'?this.camera.position.clone().add(new THREE.Vector3(0,-0.2,-0.6)):(this.seatOf[to]?this.seatOf[to].position.clone().add(new THREE.Vector3(0,0.3,0)):null);
    if(!a||!b)return;const ban=this.bananaMesh();ban.scale.setScalar(0.9);this.scene.add(ban);
    this.fx.push({t:0,dur:0.75,step:k=>{ban.position.lerpVectors(a,b,k);ban.position.y+=Math.sin(k*Math.PI)*2.2;ban.rotation.set(k*14,k*9,0);},end:()=>this.scene.remove(ban)});},
  /* ---------- fan easter egg (not documented on purpose) ---------- */
  eggTex(url,label,gray){const c=document.createElement('canvas');c.width=256;c.height=320;const x=c.getContext('2d');const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    const img=new Image();img.onload=()=>{x.fillStyle='#fff';x.fillRect(0,0,256,320);x.filter=gray?'grayscale(1) contrast(1.3)':'none';x.drawImage(img,10,10,236,250);x.filter='none';
      x.fillStyle='#222';x.font='bold 22px sans-serif';x.textAlign='center';x.fillText(label,128,292);t.needsUpdate=true;};img.src=url;return t;},
  addEggs(){
    if(this.eggsAdded)return;this.eggsAdded=true;
    const st=new THREE.Mesh(new THREE.PlaneGeometry(0.75,0.94),new THREE.MeshBasicMaterial({map:this.eggTex('assets/egg_j.jpg','JUUN · 上海',false)}));
    st.rotation.set(0,0,0.12);st.position.set(0.9,0,0);this.under.add(st);this.stickerMesh=st;
    const frame=new THREE.Group();const ph=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.375),new THREE.MeshBasicMaterial({map:this.eggTex('assets/egg_i.jpg','IAN · SEMARANG',false)}));
    const back=new THREE.Mesh(new THREE.BoxGeometry(1.22,1.5,0.06),this.mat(0x6b3f1f));back.position.z=-0.04;frame.add(back);frame.add(ph);
    frame.position.set(-2.8,-BH/2+0.7,0.75);frame.rotation.set(-0.12,0.6,0);frame.visible=false;this.scene.add(frame);
    this.egg={obj:frame,paint:(B)=>{st.material.map=this.eggTex('assets/egg_j.jpg','JUUN · 上海',B);ph.material.map=this.eggTex('assets/egg_i.jpg','IAN · SEMARANG',B);}};
  },
  showEgg(){if(!this.egg)return;const f=this.egg.obj;f.visible=true;f.scale.setScalar(0.01);this.fx.push({t:0,dur:0.6,step:k=>f.scale.setScalar(Math.max(0.01,Math.sin(k*Math.PI/2)*(1+0.2*Math.sin(k*Math.PI))))});
    if(window.SFX)[523,659,784,1046,1318].forEach((fq,i)=>SFX.tone(fq,0.16,'triangle',0.1,0,i*0.09));clearTimeout(this.eggT);this.eggT=setTimeout(()=>this.hideEgg(),9000);},
  hideEgg(){if(this.egg)this.egg.obj.visible=false;},
  /* ---------- per frame ---------- */
  timer(txt,strikes,max,blind){if(this.case){const p=String(txt).split(':');this.case.lcd.draw((+p[0]||0)*60+(+p[1]||0),strikes,max,{blind,dark:this.dark});}const c=this.timerCanvas,x=c.getContext('2d');const key=txt+'|'+strikes+'|'+max+'|'+blind;if(this.tkey===key)return;this.tkey=key;this.lastR=0;
    x.fillStyle='#000';x.fillRect(0,0,256,96);if(blind){x.strokeStyle='#e9e9e9';x.lineWidth=4;x.strokeRect(6,6,244,84);}
    else{x.fillStyle='#ff3b30';x.font='bold 64px monospace';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,96,52);}
    for(let i=0;i<max;i++){x.beginPath();x.arc(206+((i%2)*26),28+Math.floor(i/2)*30,10,0,7);x.fillStyle=i<strikes?(blind?'#fff':'#ff3b30'):'#333';x.fill();}
    this.timerTex.needsUpdate=true;},
  pose(kind){this.mood=kind||null;this.moodT=performance.now();for(const r in this.monkeys){const m=this.monkeys[r];m.rotation.z=0;m.userData.y0=m.userData.y0===undefined?m.position.y:m.userData.y0;m.position.y=m.userData.y0;}},
  frame(dirty){
    if(!this.ok)return;const now=performance.now();if(!dirty&&this.settled()&&!this.fx.length&&!(this.case&&this.case.opening)&&!(now<(this.propUntil||0))&&!(this.mood&&now-this.moodT<3000)&&now-(this.lastR||0)<100)return;if(now-(this.lastR||0)<30)return;this.lastR=now;
    const dt=Math.min(0.1,(now-(this.last||now))/1000);this.last=now;
    const k=1-Math.pow(0.0025,dt);
    this.yaw=lerp(this.yaw,this.tyaw,k);this.pitch=lerp(this.pitch,this.tpitch,k);this.cam.lerp(this.tcam,k);this.look.lerp(this.tlook,k);
    this.fx=this.fx.filter(f=>{f.t+=dt;const kk=Math.min(1,f.t/f.dur);f.step(kk);if(kk>=1){if(f.end)f.end();return false;}return true;});
    const tt=(now-this.t0)/1000;const tk=(window.Voice&&Voice.active&&Voice.active())?Voice.talking():null;const mt=(now-(this.moodT||0))/1000;
    for(const r in this.monkeys){const m=this.monkeys[r];if(!m.visible)continue;m.children[1].rotation.z=Math.sin(tt*1.3+r.length)*0.06;
      m.children[2].scale.y=tk&&tk.has(r)?0.8+0.3*Math.abs(Math.sin(tt*16)):0.8;
      const y0=m.userData.y0===undefined?m.position.y:m.userData.y0;m.userData.y0=y0;
      if(this.mood==='won')m.position.y=y0+Math.abs(Math.sin(mt*7+r.length))*0.5;
      else if(this.mood==='boom'){m.rotation.z=Math.min(1.35,mt*4)*(m.position.x<0?1:-1);}}
    if(this.van)this.van.update(tt);if(this.case)this.case.update(dt);
    this.apply();this.renderer.render(this.scene,this.camera);
  },
  settled(){return Math.abs(this.yaw-this.tyaw)<0.002&&Math.abs(this.pitch-this.tpitch)<0.002&&this.cam.distanceTo(this.tcam)<0.003&&this.look.distanceTo(this.tlook)<0.003;}
};
window.Bomb3D=V;
