/* BOMBANANA fan replica - 3D view (SPEC V1-V3). Three.js r170 vendored as an ES module, no build step.
   The bomb's module faces are 512x512 canvases drawn by modules.js (same drawing + hit regions as the 2D fallback);
   taps are raycast to a face, its uv becomes canvas coords, and app.js resolves the hit region. */
import * as THREE from './three_hi.js?v=v14';
import {buildVan} from './van.js?v=v14';
import {buildBriefcase} from './briefcase.js?v=v14';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

const SLOT=1.2,GAP=0.13,COLS=3,ROWS=2;
const BW=COLS*SLOT+(COLS+1)*GAP,BH=ROWS*SLOT+(ROWS+1)*GAP,BD=1.3;
const SEATS=[[-3.75,-0.55,-0.6],[3.75,-0.55,-0.6]];
/* SPEC B14: every role sits at its own side of the table. Angles round the case, 0 = in front of the tray (Blind), measured toward +x:
   Deaf at one side (+60 deg), Mute at the other (-60 deg), so Deaf and Mute face each other across the tray and nobody is hidden behind
   the lid or Mute's present. Each viewer's camera stays on the same stool; the case and the other two
   monkeys are turned round the table by the viewer's own angle, so everybody sees one consistent table. */
const SEAT_ANG={blind:0,deaf:60*Math.PI/180,mute:-60*Math.PI/180},SEAT_R=[3.7,3.55];
const seatXZ=(viewer,other)=>{const f=(SEAT_ANG[other]||0)-(SEAT_ANG[viewer]||0);return [Math.sin(f)*SEAT_R[0],Math.cos(f)*SEAT_R[1]+0.1];};
const TILT=-0.85,BOMB_Y=-0.12;   // SPEC CAM1: the case leans back on the felt, you look at it from your stool
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));const _d=new THREE.Vector3(),_Y=new THREE.Vector3(0,1,0);
const lerp=(a,b,k)=>a+(b-a)*k;
const sg2=n=>THREE.LOWPOLY?Math.max(8,n>>1):n;

const V={ok:false,el:null,renderer:null,scene:null,camera:null,bomb:null,slots:[],role:null,
  yaw:0,pitch:TILT,tyaw:0,tpitch:TILT,lookYaw:0,lookPitch:0,tlookYaw:0,tlookPitch:0,sens:1,debris:[],zoom:1,tzoom:1,focus:-1,cam:new THREE.Vector3(0,1,9),tcam:new THREE.Vector3(0,1,9),look:new THREE.Vector3(),tlook:new THREE.Vector3(),
  monkeys:{},seatOf:{},fx:[],outl:[],blindMats:[],onTap:null,onHover:null,onFocus:null,eggClicks:0,egg:null,t0:performance.now(),
  init(el){
    try{
      const cv=document.createElement('canvas');const gl=cv.getContext('webgl2')||cv.getContext('webgl');if(!gl)return false;
      const r=new THREE.WebGLRenderer({antialias:window.devicePixelRatio<2,alpha:false,powerPreference:'low-power'});
      r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));r.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer=r;this.el=el;r.domElement.className='c3d';r.domElement.style.touchAction='none';
      const sc=new THREE.Scene();this.scene=sc;
      this.camera=new THREE.PerspectiveCamera(46,1,0.1,100);
      /* SPEC v13 AR3: soft room light. RoomEnvironment (three.js addon, MIT) prefiltered once with PMREM = image-based light + reflections, no HDR download, no ray tracing.
         The hemisphere/sun keep their roles but are dimmer so the env light does not wash the cartoon colours out. ?env=0 / ?lowpoly=1 = the v12 light. */
      this.env=!THREE.LOWPOLY&&!/[?&]env=0/.test(location.search);
      const HI=this.env?0.62:1.1,SI=this.env?1.45:1.3;
      const hemi=new THREE.HemisphereLight(0xfff4d6,0x2a3d22,HI);sc.add(hemi);
      const sun=new THREE.DirectionalLight(0xfff2dc,SI);sun.position.set(3,6,5);sc.add(sun);this.lights=[[hemi,HI],[sun,SI]];this.sun=sun;
      if(this.env){try{const pm=new THREE.PMREMGenerator(r);const rt=pm.fromScene(new RoomEnvironment(),0.04);sc.environment=rt.texture;this.envTex=rt.texture;sc.environmentIntensity=0.42;pm.dispose();this.lights.push([{set intensity(v){sc.environmentIntensity=v;},get intensity(){return sc.environmentIntensity;}},0.42]);}catch(e){console.warn('env',e);this.env=false;}}
      // SPEC GFX1: quality tiers. Real shadows only on a real GPU (software renderers and ?shadows=0 skip them)
      let rn='';try{const dbg=gl.getExtension('WEBGL_debug_renderer_info');rn=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)):'';}catch(e){}
      this.soft=/swiftshader|llvmpipe|software|basic render/i.test(rn);let st={};try{st=JSON.parse(localStorage.getItem('bnr_settings')||'{}');}catch(e){}
      const qs=new URLSearchParams(location.search).get('shadows');this.shadows=qs!==null?qs==='1':(!this.soft&&st.shadows!==false);this.sens=+st.sens||1;
      if(this.shadows){r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);const c=sun.shadow.camera;c.left=-7;c.right=7;c.top=7;c.bottom=-7;c.near=0.5;c.far=28;sun.shadow.bias=-0.0005;sun.shadow.normalBias=0.04;sun.shadow.radius=4;sun.position.set(-5,7.5,-2.5);}   /* light from the lamp's side so shadows fall on the felt in front of you */
      this.lineMat=new THREE.LineBasicMaterial({color:0xe9e9e9});this.blackMat=new THREE.MeshBasicMaterial({color:0x000000});
      this.build();this.bindInput();this.qualityInit();this.ok=true;return true;
    }catch(e){console.warn('3D init failed',e);this.ok=false;return false;}
  },
  /* ---------- scene ---------- */
  outline(mesh,thr){const e=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,thr||25),this.lineMat);e.visible=false;mesh.add(e);this.outl.push({mesh,e,mat:mesh.material});},
  /* v13 AR2: smooth shading everywhere; o.tex = a CC0 texture set from assets/tex (see CREDITS.md), o.rep = repeat. ?lowpoly=1 = the v12 flat look. */
  mat(c,o){o=Object.assign({},o||{});const tx=o.tex,rep=o.rep;delete o.tex;delete o.rep;const low=THREE.LOWPOLY;
    const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75,metalness:.15,flatShading:low},o));if(tx&&!low)this.dress(m,tx,rep);return m;},
  TEX:{felt:{map:'caban_var',normalMap:'caban_nor',roughnessMap:'caban_rough',rep:3,ns:2,keep:1},wood:{map:'wood_table_001_diff',normalMap:'wood_table_001_nor',roughnessMap:'wood_table_001_rough',rep:1.5,tint:0xffe2c8},
    leather:{normalMap:'leather_red_02_nor',roughnessMap:'leather_red_02_rough',rep:2,ns:0.9},metal:{roughnessMap:'metal_plate_02_rough',rep:1,rough:0.9},
    fur:{normalMap:'curly_teddy_natural_nor',rep:2.5,ns:0.55},rubber:{map:'rubber_tiles_diff',normalMap:'rubber_tiles_nor',rep:5,tint:0xb8c0d8},
    ribs:{normalMap:'painted_metal_shutter_nor',rep:2,ns:0.6}},
  _tx:{},
  texOf(file,rep,srgb){const k=file+'|'+rep;if(this._tx[k])return this._tx[k];const t=new THREE.TextureLoader().load('assets/tex/'+file+'.jpg?v=v14');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;this._tx[k]=t;return t;},
  dress(m,name,rep){const d=this.TEX[name];if(!d||THREE.LOWPOLY)return m;const r=rep||d.rep;
    if(d.map){m.map=this.texOf(d.map,r,!d.keep);if(d.tint)m.color.setHex(d.tint);}   /* keep: a grey variation map (linear) that only shades our own colour */
    if(d.normalMap){m.normalMap=this.texOf(d.normalMap,r);const n=d.ns||1;m.normalScale.set(n,n);}
    if(d.roughnessMap){m.roughnessMap=this.texOf(d.roughnessMap,r);if(d.rough)m.roughness=d.rough;}
    m.userData.tex=name;return m;},
  build(){
    const sc=this.scene;
    // SPEC V7: van interior (research parts) instead of the round table in the jungle
    this.van=buildVan(THREE,{mat:(c,o)=>this.mat(c,o),outline:(m,t)=>this.outline(m,t),tableY:-BH/2-0.62,seats:SEATS,env:this.env});sc.add(this.van.group);
    {const vn=this.van;this.mergeStatic(vn.group,new Set([...(vn.stools||[]),...(vn.props||[]),...(vn.loose||[]),...(vn.glow||[]),vn.table].filter(Boolean)));for(const sg of vn.stools||[])this.mergeStatic(sg,new Set());}
    this.floor=new THREE.Object3D();
    const bomb=new THREE.Group();this.bomb=bomb;const bseat=new THREE.Group();this.bombSeat=bseat;sc.add(bseat);bseat.add(bomb);bomb.position.y=BOMB_Y;   // bombSeat turns the case round the table (B14)
    const body=new THREE.Mesh(new THREE.BoxGeometry(BW,BH,BD),this.mat(0x2e3033,{metalness:.2}));bomb.add(body);this.outline(body);
    if(0)for(const s of [-1,1])for(const t of [-1,1]){const rail=new THREE.Mesh(new THREE.BoxGeometry(0.16,BH+0.12,0.16),this.mat(0x2c333b));rail.position.set(s*(BW/2),0,t*(BD/2));bomb.add(rail);this.outline(rail);}
    if(0)for(const s of [-1,1]){const h=new THREE.Mesh(new THREE.TorusGeometry(0.32,0.07,5,10,Math.PI),this.mat(0x2c333b));h.position.set(s*(BW/2+0.02),0.2,0);h.rotation.y=Math.PI/2;h.rotation.z=s>0?-Math.PI/2:Math.PI/2;bomb.add(h);this.outline(h);}
    // banana bundle strapped on top (the "dynamite")
    this.bananas=new THREE.Group();
    for(let i=0;i<3;i++){const b=this.bananaMesh();b.position.set(-0.6+i*0.6,BH/2+0.16,-0.25);b.rotation.set(Math.PI/2,0,Math.PI/2);this.bananas.add(b);}
    const strap=new THREE.Mesh(new THREE.BoxGeometry(2.1,0.08,0.5),this.mat(0x1b1b1b));strap.position.set(0,BH/2+0.2,-0.25);this.bananas.add(strap);this.outline(strap);
    sc.add(this.bananas);this.bananas.position.set(2.7,-BH/2-0.62+0.33-(BH/2+0.16),-0.7);this.bananas.rotation.y=-1.2;   // banana box on the felt (research parts)
    this.case=buildBriefcase(THREE,{mat:(c,o)=>this.mat(c,o),outline:(m,t)=>this.outline(m,t),W:BW,H:BH,D:BD,back:false,openAngle:0.32});bomb.add(this.case.group);this.mergeStatic(this.case.group,new Set([this.case.lcd.mesh]),true);   /* v14 PF1 */
    // timer box on top
    const tc=document.createElement('canvas');tc.width=256;tc.height=96;this.timerCanvas=tc;this.timerTex=new THREE.CanvasTexture(tc);this.timerTex.colorSpace=THREE.SRGBColorSpace;
    const tbox=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.55,0.5),this.mat(0x1b1b1b));tbox.position.set(0,BH/2+0.3,0.3);/*timer box replaced by the case LCD*/
    const tface=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.5),new THREE.MeshBasicMaterial({map:this.timerTex}));tface.position.set(0,BH/2+0.3,0.552);
    // bottom plate (fan easter egg lives here)
    this.under=new THREE.Group();this.under.position.set(0,-BH/2-0.006,0);this.under.rotation.x=Math.PI/2;bomb.add(this.under);
    /* v13 AR4: contact shadows (soft blobs, all tiers incl. software): under the case on the felt and under every stool on the floor */
    if(true){const fy=-BH/2-0.62+0.236;const cs=this.blob(BW+2.2,BD+3.4,0.7);cs.position.set(0,fy,-0.55);bseat.add(cs);this.caseShadow=cs;
      for(const sg of (this.van.stools||[])){const b=this.blob(2.4,2.4,0.6);b.position.set(0,-4.19,0);sg.add(b);}}
    // monkeys
    for(const role of ['blind','mute','deaf'])this.monkeys[role]=this.monkey(role);
    this.shadowize();
  },
  /* SPEC GFX1: who casts / receives shadows. The van shell only receives (the sun is a fake light outside the roof). */
  shadowize(){if(!this.shadows)return;const set=(root,cast)=>{if(root)root.traverse(o=>{if(o.isMesh){o.castShadow=cast;o.receiveShadow=true;}});};
    set(this.van&&this.van.group,false);set(this.bomb,true);set(this.bananas,true);for(const r in this.monkeys)set(this.monkeys[r],true);for(const o of (this.van&&this.van.loose)||[])set(o,true);},
  /* SPEC v14 PF1: fewer draw calls. Static meshes under root (not props, loose things, animated parts marked userData.dyn, glowing screens,
     contact shadows) are merged per material into one mesh with three.js BufferGeometryUtils (MIT); their Blind outlines are merged the same
     way, so Blind's white edges stay. Only meshes whose children are just outlines are merged. ?merge=0 = off (comparison). Returns the count removed. */
  mergeStatic(root,skip,local){if(/[?&]merge=0/.test(location.search)||!root)return 0;root.updateMatrixWorld(true);const groups=new Map();   /* local: merge siblings under the same parent (rigs: each joint keeps moving) */
    const bad=o=>skip.has(o)||(o.userData&&(o.userData.dyn||o.userData.blob||o.userData.keep));
    const walk=o=>{for(const c of o.children){if(bad(c)||!c.visible)continue;if(c.isMesh&&!c.isSkinnedMesh&&c.geometry&&c.material&&!Array.isArray(c.material)&&c.children.every(k=>k.isLineSegments)){const g=c.geometry;const key=(local?c.parent.uuid+'|':'')+this.matKey(c.material)+'|'+(g.index?1:0)+'|'+Object.keys(g.attributes).sort().join(',')+'|'+(c.matrixWorld.determinant()<0?1:0);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(c);}if(c.children.length)walk(c);}};
    walk(root);let removed=0;const EP=new Map();   /* Blind outlines: one LineSegments per parent for all merged meshes there */
    for(const list of groups.values()){if(list.length<2){const m=list[0],ol=this.outl.find(x=>x.mesh===m);if(ol&&ol.e.isLineSegments){const P=local?m.parent:root;const M=new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(P.matrixWorld).invert(),m.matrixWorld);   /* a lone static mesh keeps its mesh but its outline joins the shared one */
        if(!EP.has(P))EP.set(P,{geos:[],meshes:[],lone:[]});const ep=EP.get(P);ep.geos.push(ol.e.geometry.clone().applyMatrix4(M));ep.lone.push(ol);m.remove(ol.e);}continue;}const geos=[],edges=[],gone=new Set(list);const P=local?list[0].parent:root;const inv=new THREE.Matrix4().copy(P.matrixWorld).invert();
      for(const m of list){const M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld);const g=m.geometry.clone().applyMatrix4(M);const n=g.attributes.position.count,col=new Float32Array(n*3),cc=m.material.color||{r:1,g:1,b:1};for(let i=0;i<n;i++){col[i*3]=cc.r;col[i*3+1]=cc.g;col[i*3+2]=cc.b;}g.setAttribute('color',new THREE.BufferAttribute(col,3));geos.push(g);const ol=this.outl.find(x=>x.mesh===m);if(ol)edges.push(ol.e.geometry.clone().applyMatrix4(M));}
      let mg=null;try{mg=mergeGeometries(geos,false);}catch(e){mg=null;}if(!mg)continue;
      const mat=list[0].material.clone();if(mat.color)mat.color.setRGB(1,1,1);mat.vertexColors=true;mat.userData=Object.assign({},list[0].material.userData,{merged:true});const mm=new THREE.Mesh(mg,mat);mm.userData.merged=list.length;if(list.every(m=>m.userData.fur))mm.userData.fur=true;P.add(mm);for(const m of list)m.parent.remove(m);removed+=list.length-1;
      this.outl=this.outl.filter(x=>!gone.has(x.mesh));
      if(!EP.has(P))EP.set(P,{geos:[],meshes:[],lone:[]});const ep=EP.get(P);for(const eg of edges)ep.geos.push(eg);ep.meshes.push(mm);}
    for(const [P,ep] of EP){let eg=null;if(ep.geos.length){try{eg=mergeGeometries(ep.geos,false);}catch(e){}}const e=eg?new THREE.LineSegments(eg,this.lineMat):new THREE.Object3D();e.visible=false;e.userData.mergedEdges=true;e.raycast=()=>{};P.add(e);
      for(const mm of ep.meshes)this.outl.push({mesh:mm,e,mat:mm.material});for(const ol of ep.lone)ol.e=e;}
    this.merged=(this.merged||0)+removed;return removed;},
  /* PF1: materials that differ only in colour share one merged mesh (the colour moves into vertex colours) */
  matKey(m){const id=t=>t?t.uuid:'-';return [m.type,m.side,m.transparent?1:0,m.opacity,m.flatShading?1:0,m.roughness,m.metalness,m.emissive?m.emissive.getHexString():'-',m.emissiveIntensity,id(m.map),id(m.normalMap),id(m.roughnessMap),id(m.emissiveMap),m.vertexColors?1:0,m.depthWrite?1:0,m.toneMapped?1:0].join(',');},
  blob(w,d,op){if(!this._blobTex){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');const gr=x.createRadialGradient(64,64,0,64,64,64);
      gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(0.45,'rgba(0,0,0,.75)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);this._blobTex=new THREE.CanvasTexture(c);}
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:this._blobTex,transparent:true,opacity:op,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    m.rotation.x=-Math.PI/2;m.renderOrder=1;m.userData.blob=true;m.raycast=()=>{};return m;},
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
    for(const s of this.slots){this.bomb.remove(s.mesh);this.bomb.remove(s.frame);s.tex.dispose();}if(this.frameGroup){this.bomb.remove(this.frameGroup);const fg=this.frameGroup;this.outl=this.outl.filter(o=>{let q=o.mesh;while(q&&q!==fg)q=q.parent;return !q;});this.frameGroup=null;}
    const fg=new THREE.Group();fg.name='frames';this.bomb.add(fg);this.frameGroup=fg;   /* v14 PF1: frames + blank plates in one group, merged into one mesh below */
    this.slots=[];if(this.case){this.case.setOpen(0);this.case.open();}   // SPEC A13: the case opens when a new bomb arrives
    for(let i=0;i<12;i++){const p=this.slotPos(i);
      if(i>=n){const blank=new THREE.Mesh(new THREE.BoxGeometry(SLOT,SLOT,0.04),this.mat(0x37414b));blank.position.set(p.x,p.y,p.z-(p.face?-0.01:0.01));blank.rotation.y=p.ry;fg.add(blank);this.outline(blank);this.slots.push({blank:true,mesh:blank,frame:blank,tex:{dispose(){}}});continue;}
      const c=document.createElement('canvas');c.width=c.height=512;const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(SLOT,SLOT),new THREE.MeshBasicMaterial({map:tex}));mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.ry;mesh.userData.slot=i;
      const frame=new THREE.Mesh(new THREE.BoxGeometry(SLOT+0.08,SLOT+0.08,0.05),this.mat(0x22282e));frame.position.set(p.x,p.y,p.z+(p.face?0.032:-0.032));frame.rotation.y=p.ry;
      fg.add(frame);this.bomb.add(mesh);this.outline(frame);
      this.slots.push({mesh,frame,canvas:c,ctx:c.getContext('2d'),tex,key:null});}
    this.mergeStatic(fg,new Set(),false);if(this.role==='blind')for(const o of this.outl){let q=o.mesh;while(q&&q!==fg)q=q.parent;if(q){o.e.visible=true;o.mesh.material=this.blackMat;}}
    this.shadowize();
  },
  /* SPEC V9: power outage darkens the van, screens keep glowing */
  setPower(on){on=!!on;if(this.dark===!on)return;this.dark=!on;if(this.van)this.van.setPower(on);for(const [l,i] of this.lights||[])l.intensity=on?i:i*0.06;for(const s of this.slots)if(!s.blank&&s.mesh.material.color)s.mesh.material.color.setScalar(on||this.role==="blind"?1:0.07);/* module faces go dim, only LCD/TV/lamps glow */this.tkey=null;this.lastR=0;},
  canvasOf(i){const s=this.slots[i];return s&&!s.blank?s:null;},
  touched(i){const s=this.slots[i];if(s&&s.tex)s.tex.needsUpdate=true;},
  setRole(role){
    if(this.role===role)return;this.role=role;const B=role==='blind';
    this.scene.background=new THREE.Color(B?0x000000:0x101820);this.scene.fog=null;
    for(const o of this.outl){o.e.visible=B;o.mesh.material=B?this.blackMat:o.mat;}
    this.floor.visible=!B;
    this.seatYaw=-(SEAT_ANG[role]||0);this.bombSeat.rotation.y=this.seatYaw;this.bombSeat.updateMatrixWorld(true);
    let k=0;for(const r of ['blind','mute','deaf']){const m=this.monkeys[r];m.visible=r!==role;m.userData.tag.visible=!B;if(r!==role){const [x,z]=seatXZ(role,r);m.position.set(x,SEATS[0][1],z);m.lookAt(0,SEATS[0][1],1.2);this.seatOf[r]=m;
      const st=this.van&&this.van.stools&&this.van.stools[++k];if(st)st.position.set(x,0,z);}}
    if(this.egg)this.egg.paint(B);
    if(this.focus<0&&this.camera)this.overview();   /* the seat distance depends on the side you sit at (B14) */
  },
  /* ---------- camera ---------- */
  size(){const w=this.el.clientWidth||300,h=this.el.clientHeight||300;return [w,h];},
  fitDist(w,h,margin){const v=this.camera.fov*Math.PI/360;const asp=this.camera.aspect;return Math.max(h/2/Math.tan(v),w/2/(Math.tan(v)*asp))+margin;},
  /* SPEC CAM1: first-person seat. The camera sits on your stool and looks at the open case on the table (lid + LCD in view). */
  overview(){this.focus=-1;if(Math.abs(this.tpitch-TILT)>1.45)this.tpitch=TILT;const ly=BOMB_Y+0.95;this.tlook.set(0,ly,-0.4);
    const d=Math.max(5.6,this.fitDist(BW+2.2,BH+3.7,0))*this.tzoom*(this.seatYaw?1.16:1);/* from the side the lid reaches further up/right (B14) */this.tcam.set(0,ly+d*0.36,-0.4+d*0.933);if(this.onFocus)this.onFocus(-1);},
  seatXZ(viewer,other){return seatXZ(viewer,other);},
  home(){this.yaw=this.tyaw=0;this.pitch=this.tpitch=TILT;this.lookYaw=this.tlookYaw=0;this.lookPitch=this.tlookPitch=0;this.overview();this.cam.copy(this.tcam);this.look.copy(this.tlook);},
  recenter(){this.tlookYaw=0;this.tlookPitch=0;this.lastR=0;},
  slotWorld(i,pitch,yaw){const p=this.slotPos(i);const e=new THREE.Euler(pitch,yaw,0);const c=new THREE.Vector3(p.x,p.y,p.z).applyEuler(e);c.y+=BOMB_Y;const n=new THREE.Vector3(0,0,p.face?-1:1).applyEuler(e);if(this.seatYaw){c.applyAxisAngle(_Y,this.seatYaw);n.applyAxisAngle(_Y,this.seatYaw);}return {c,n};},
  focusOn(i,instant){const p=this.slotPos(i);this.focus=i;this.tyaw=p.face?Math.PI:0;this.tpitch=TILT;this.tlookYaw=0;this.tlookPitch=0;   // lean in over the module (the case stays on the table)
    const w=this.slotWorld(i,this.tpitch,this.tyaw);this.tlook.copy(w.c);const d=this.fitDist(SLOT+0.25,SLOT+0.25,0);this.tcam.copy(w.c).addScaledVector(w.n,d);
    if(instant){this.yaw=this.tyaw;this.pitch=this.tpitch;this.lookYaw=0;this.lookPitch=0;this.cam.copy(this.tcam);this.look.copy(this.tlook);this.apply();}if(this.onFocus)this.onFocus(i);},
  flip(){const f=Math.round(this.tyaw/Math.PI);this.tyaw=(f+1)*Math.PI;this.tpitch=TILT;this.recenter();this.overview();},
  apply(){this.bomb.rotation.set(this.pitch,this.yaw,0);this.camera.position.copy(this.cam);
    const pad=(window.Avatars3D&&Avatars3D.look)||{y:0,p:0};const ly=this.lookYaw+pad.y*1.15,lp=this.lookPitch+pad.p*1.0;   // SPEC CAM2: look around the van from the seat
    if(ly||lp){const d=_d.copy(this.look).sub(this.cam);const r=d.length()||1;const h=Math.atan2(d.x,-d.z)-ly,p=clamp(Math.asin(d.y/r)+lp,-1.35,1.35);
      this.camera.lookAt(this.cam.x+Math.sin(h)*Math.cos(p)*r,this.cam.y+Math.sin(p)*r,this.cam.z-Math.cos(h)*Math.cos(p)*r);}
    else this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld();this.bomb.updateMatrixWorld(true);},
  onBomb(cx,cy){if(!this.bomb.visible)return false;const r=this.renderer.domElement.getBoundingClientRect();this.ray.setFromCamera(new THREE.Vector2((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height)*2+1),this.camera);
    const vis=o=>{while(o){if(!o.visible)return false;o=o.parent;}return true;};return this.ray.intersectObject(this.bomb,true).some(x=>vis(x.object));},
  resize(){const [w,h]=this.size();
    {const qt=this.Q?this.prFor(this.Q.tier):this.prFor(0);if(this.soft&&!/[?&]hq=1/.test(location.search)&&!(this.Q&&this.Q.forced))this.renderer.setPixelRatio(Math.min(qt,1,Math.sqrt(480000/Math.max(1,w*h))));else this.renderer.setPixelRatio(qt);}   // GFX1a: software renderers draw at most ~0.48 MP (the full-window view would crawl)
    this.renderer.setSize(w,h,false);this.camera.aspect=w/h;{const a=w/Math.max(1,h);this.camera.fov=(this.role==='mute'&&a<1.8&&!this.bookMode)?Math.min(80,2*Math.atan(Math.tan(23*Math.PI/180)*1.8/a)*180/Math.PI):(a<0.75?Math.min(76,2*Math.atan(Math.tan(23*Math.PI/180)*0.75/a)*180/Math.PI):46);}   /* v11 DG1: a tall full-screen phone view widens the lens instead of backing the camera out through the van wall */   /* UI1h: Mute's narrower side-by-side van cam keeps the wide view, so both monkeys stay on screen */
    this.camera.updateProjectionMatrix();if(this.focus>=0)this.focusOn(this.focus,false);else this.overview();},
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
    const el=this.renderer.domElement;const P=new Map();let drag=false,sx=0,sy=0,pinch0=0,z0=1,mode='bomb';
    el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);
      if(P.size===1){drag=false;sx=e.clientX;sy=e.clientY;mode=(this.focus>=0||this.onBomb(sx,sy))?'bomb':'look';}if(P.size===2){const [a,b]=[...P.values()];pinch0=Math.hypot(a[0]-b[0],a[1]-b[1]);z0=this.tzoom;drag=true;}});
    el.addEventListener('pointermove',e=>{
      if(!P.has(e.pointerId)){if(e.pointerType==='mouse'&&this.onHover)this.onHover(this.pick(e.clientX,e.clientY),e);return;}
      const prev=P.get(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);
      if(P.size===2){const [a,b]=[...P.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch0>0){this.tzoom=Math.max(0.45,Math.min(1.8,z0*pinch0/d));if(this.focus<0)this.overview();}return;}
      if(!drag&&Math.hypot(e.clientX-sx,e.clientY-sy)>9){drag=true;if(this.focus>=0){this.focus=-1;this.overview();}}
      if(drag&&mode==='look'){this.tlookYaw=clamp(this.tlookYaw+(e.clientX-prev[0])*0.006*this.sens,-2.7,2.7);this.tlookPitch=clamp(this.tlookPitch+(e.clientY-prev[1])*0.005*this.sens,-0.75,1.0);this.lookT=performance.now();}   // drag the van = look around
      else if(drag){this.tyaw+=(e.clientX-prev[0])*0.009;this.tpitch=Math.max(-1.35,Math.min(1.35,this.tpitch+(e.clientY-prev[1])*0.007));}
    });
    const up=e=>{if(!P.has(e.pointerId))return;P.delete(e.pointerId);if(P.size)return;
      if(!drag&&e.type==='pointerup'){const h=this.pick(e.clientX,e.clientY,true);this.tap(h,e);}drag=false;};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    el.addEventListener('wheel',e=>{e.preventDefault();this.tzoom=Math.max(0.45,Math.min(1.8,this.tzoom*(1+e.deltaY*0.0012)));if(this.focus<0)this.overview();},{passive:false});
    el.addEventListener('contextmenu',e=>e.preventDefault());el.addEventListener('dblclick',()=>this.recenter());
    el.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false}); // no ghost click on whatever appears under the finger (e.g. the result screen)
  },
  tap(h,e){
    if(h&&h.prop){const what=this.van.interact(h.obj);if(what==='banana')this.eatBanana(h.obj);if((what==='radio'||what==='exit'||what==='walkie'||what==='tv')&&this.onProp)this.onProp(what);   /* v12 BK5: props replace dock buttons */this.propUntil=performance.now()+2300;this.lastR=0;return;}
    if(h&&h.bananas){this.eggClicks++;this.wiggle();if(this.eggClicks>=3){this.eggClicks=0;this.showEgg();}return;}
    if(h&&h.egg){this.hideEgg();return;}
    if(!h){if(this.focus>=0)this.overview();return;}
    if(this.focus!==h.slot&&this.slotPx(h.slot)<300){this.focusOn(h.slot);return;}
    if(this.onTap)this.onTap(h,e);
  },
  /* SPEC D3: tap the banana box -> you grab one and eat it (cosmetic) */
  eatBanana(box){const b=this.bananaMesh();b.scale.setScalar(0.6);const a=box.getWorldPosition(new THREE.Vector3());a.y+=0.4;this.scene.add(b);this.eaten=(this.eaten||0)+1;
    this.fx.push({t:0,dur:0.9,step:k=>{const to=this.camera.position.clone().add(this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1.2));to.y-=0.35;b.position.lerpVectors(a,to,Math.min(1,k*1.4));b.position.y+=Math.sin(Math.min(1,k*1.4)*Math.PI)*0.8;b.rotation.set(k*5,k*3,0);if(k>0.75)b.scale.setScalar(0.6*(1-(k-0.75)*4));},end:()=>this.scene.remove(b)});
    if(window.SFX){SFX.pop();SFX.noise(0.08,0.18,900,0.55);SFX.noise(0.08,0.18,900,0.75);}},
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
  /* ---------- SPEC v14 FL: game feel ---------- */
  slotShown(i){const s=this.slots[i];if(!s||s.blank)return null;let o=s.mesh;while(o){if(!o.visible)return null;o=o.parent;}return s;},
  dotTex(){if(!this._dot){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.55,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);this._dot=new THREE.CanvasTexture(c);}return this._dot;},
  /* FL1 a pressed part sinks: the face dips (scale) and a dimple ring closes in at the finger, ~0.25 s */
  press(i,x,y){const s=this.slotShown(i);if(!s)return false;const m=s.mesh,B=this.role==='blind';this.feelN=(this.feelN||0)+1;this.lastFeel=this.lastPress={k:'press',slot:i,t:performance.now()};
    const ring=new THREE.Mesh(new THREE.RingGeometry(0.05,0.075,sg2(24)),new THREE.MeshBasicMaterial({color:B?0xffffff:0x111111,transparent:true,opacity:0.55,depthWrite:false,toneMapped:false}));ring.position.set((x/512-0.5)*SLOT,(0.5-y/512)*SLOT,0.004);ring.raycast=()=>{};m.add(ring);
    this.fx.push({t:0,dur:0.26,step:k=>{const d=k<0.3?k/0.3:Math.max(0,Math.cos((k-0.3)/0.7*Math.PI*1.4)*(1-(k-0.3)/0.7));m.scale.setScalar(1-0.04*d);ring.scale.setScalar(1.6-k);ring.material.opacity=0.55*(1-k);},end:()=>{m.scale.setScalar(1);m.remove(ring);ring.geometry.dispose();ring.material.dispose();}});
    this.lastR=0;return true;},
  /* FL2 strike: the camera gets a short kick, the case jolts (Board.strikeFx) and the lid LCD flashes red three times */
  strikeFx(i){const now=performance.now();this.lastFeel={k:'strike',slot:i,t:now};this.feelN=(this.feelN||0)+1;
    if(!(this.role==='mute'))this.kickT=now;this.flashT=now;this.fx.push({t:0,dur:0.7,step:()=>{}});this.lastR=0;},
  /* FL3 solve: the face pops, a green ring bursts out of it and banana-yellow sparks fly off (one Points draw call) + a synth burst */
  solveFx(i){const s=this.slotShown(i);if(window.SFX&&SFX.burst)SFX.burst();if(!s)return false;const B=this.role==='blind';this.lastFeel={k:'solve',slot:i,t:performance.now()};this.feelN=(this.feelN||0)+1;
    const m=s.mesh;m.updateMatrixWorld(true);const c=m.getWorldPosition(new THREE.Vector3()),n=new THREE.Vector3(0,0,1).transformDirection(m.matrixWorld);
    const N=26,pos=new Float32Array(N*3),vel=[];const t1=new THREE.Vector3().crossVectors(n,_Y).normalize();if(t1.lengthSq()<0.1)t1.set(1,0,0);const t2=new THREE.Vector3().crossVectors(n,t1);
    for(let k=0;k<N;k++){const a=Math.random()*Math.PI*2,r=0.6+Math.random()*1.6;vel.push(new THREE.Vector3().addScaledVector(n,1.2+Math.random()*1.6).addScaledVector(t1,Math.cos(a)*r).addScaledVector(t2,Math.sin(a)*r));pos.set([c.x,c.y,c.z],k*3);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const pm=new THREE.PointsMaterial({size:0.13,map:this.dotTex(),color:B?0xffffff:0xffd84a,transparent:true,depthWrite:false,toneMapped:false});const pts=new THREE.Points(geo,pm);pts.raycast=()=>{};this.scene.add(pts);
    const ring=new THREE.Mesh(new THREE.RingGeometry(0.42,0.5,sg2(40)),new THREE.MeshBasicMaterial({color:B?0xffffff:0x4cff6a,transparent:true,opacity:0.85,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));ring.position.z=0.01;ring.raycast=()=>{};m.add(ring);
    this.fx.push({t:0,dur:0.95,step:k=>{const dt=0.016;for(let j=0;j<N;j++){const v=vel[j];v.y-=6*dt;pos[j*3]+=v.x*dt;pos[j*3+1]+=v.y*dt;pos[j*3+2]+=v.z*dt;}geo.attributes.position.needsUpdate=true;pm.opacity=1-k*k;
        ring.scale.setScalar(0.6+k*1.3);ring.material.opacity=0.85*(1-k);m.scale.setScalar(1+0.07*Math.sin(Math.min(1,k*2.5)*Math.PI));},
      end:()=>{this.scene.remove(pts);geo.dispose();pm.dispose();m.remove(ring);ring.geometry.dispose();ring.material.dispose();m.scale.setScalar(1);}});
    this.lastR=0;return true;},
  /* per frame: camera kick, LCD strike flash + last-30-s pulse (FL4) */
  feelStep(now){const cam=this.camera;
    if(this.kickT&&now-this.kickT<420){const k=(now-this.kickT)/420,a=0.09*(1-k)*(1-k);cam.position.x+=Math.sin(k*47)*a;cam.position.y+=Math.cos(k*39)*a*0.8;cam.rotateZ(Math.sin(k*31)*a*0.35);cam.updateMatrixWorld();}
    const lm=this.case&&this.case.lcd&&this.case.lcd.mesh&&this.case.lcd.mesh.material;if(!lm)return;const B=this.role==='blind';let r=1,g=1,b=1;
    if(!B&&this.flashT&&now-this.flashT<700){const k=(now-this.flashT)/700,on=Math.sin(k*Math.PI*6)>0;if(on){g=0.35;b=0.35;r=1.25;}}
    else if(!B&&this.tleft>0&&this.tleft<=30&&!this.dark){const p=0.5+0.5*Math.cos(now/1000*Math.PI*2*(this.tleft<=10?2:1));g=b=1-0.45*p;r=1;}
    lm.color.setRGB(r,g,b);this.lcdTint=[r,g,b];},
  pulsing(){return this.role!=='blind'&&this.tleft>0&&this.tleft<=30&&!this.dark;},
  /* ---------- SPEC v14 QA: automatic quality ----------
     tier 0 = full (pixel ratio <= 2, shadows, room env light), 1 = pixel ratio <= 1.25, 2 = + no shadows (pixel ratio <= 1), 3 = + no env light (v12 light), pixel ratio <= 0.75.
     auto: after 3 s, if the frames that were drawn run under 26 fps (median over >= 2 s) the view steps ONE tier down, at most every 4 s, never back up
     by itself (no flicker). ?quality=high|mid|low|auto or bnr_settings.quality picks it; software renderers keep their own GFX1a tier unless ?quality is given. */
  prFor(t){const d=window.devicePixelRatio||1;return [Math.min(d,2),Math.min(d,1.25),Math.min(d,1),Math.min(d,0.75)][t||0];},
  qualityInit(){const qs=new URLSearchParams(location.search).get('quality');let st={};try{st=JSON.parse(localStorage.getItem('bnr_settings')||'{}');}catch(e){}
    const want=String(qs||st.quality||'auto');this.Q={want,tier:0,auto:want==='auto'&&!(this.soft&&!qs),forced:!!qs,fps:0,gaps:[],t0:performance.now(),since:performance.now(),steps:[],rendered:false};
    const T={high:0,mid:2,low:3};if(T[want]!==undefined)this.setQuality(T[want],'set '+want);},
  setQuality(t,why){const Q=this.Q,r=this.renderer;t=clamp(t|0,0,3);Q.tier=t;let re=false;
    const sh=!!this.shadows&&t<2;if(r.shadowMap.enabled!==sh){r.shadowMap.enabled=sh;if(this.sun)this.sun.castShadow=sh;re=true;}
    const env=t<3?(this.envTex||null):null;if(this.scene.environment!==env){this.scene.environment=env;re=true;
      const L=this.lights||[];if(L[0]&&L[1]&&this.envTex){L[0][1]=env?0.62:1.1;L[1][1]=env?1.45:1.3;for(const [l,i] of [L[0],L[1]])l.intensity=this.dark?i*0.06:i;}}
    if(re)this.scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true);});
    Q.steps.push({tier:t,why,fps:Q.fps});this.applyPR();this.lastR=0;},
  applyPR(){const [w,h]=this.size();const qt=this.prFor(this.Q?this.Q.tier:0);if(this.soft&&!/[?&]hq=1/.test(location.search)&&!(this.Q&&this.Q.forced))this.renderer.setPixelRatio(Math.min(qt,1,Math.sqrt(480000/Math.max(1,w*h))));else this.renderer.setPixelRatio(qt);this.renderer.setSize(w,h,false);},   /* no camera reset (resize() would re-centre the view) */
  qualityTick(now){const Q=this.Q;if(!Q)return;if(Q.rendered&&Q.prev){const g=now-Q.prev;if(g<1000)Q.gaps.push(g);}Q.prev=now;Q.rendered=false;
    if(now-Q.t0<2000)return;const G=Q.gaps.sort((a,b)=>a-b);Q.t0=now;Q.gaps=[];if(G.length<8)return;Q.fps=Math.round(1000/G[G.length>>1]);
    if(Q.auto&&Q.tier<3&&now-Q.since>3000&&Q.fps<26&&now-(Q.lastStep||0)>4000){Q.lastStep=now;this.setQuality(Q.tier+1,'auto: '+Q.fps+' fps');}},
  qualityStep(){if(this.Q)this.Q.rendered=true;},
  /* ---------- per frame ---------- */
  timer(txt,strikes,max,blind){{const q=String(txt).split(':');this.tleft=(+q[0]||0)*60+(+q[1]||0);}if(this.case){const p=String(txt).split(':');this.case.lcd.draw((+p[0]||0)*60+(+p[1]||0),strikes,max,{blind,dark:this.dark,label:this.lcdLabel||''});}const c=this.timerCanvas,x=c.getContext('2d');const key=txt+'|'+strikes+'|'+max+'|'+blind;if(this.tkey===key)return;this.tkey=key;this.lastR=0;
    x.fillStyle='#000';x.fillRect(0,0,256,96);if(blind){x.strokeStyle='#e9e9e9';x.lineWidth=4;x.strokeRect(6,6,244,84);}
    else{x.fillStyle='#ff3b30';x.font='bold 64px monospace';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,96,52);}
    for(let i=0;i<max;i++){x.beginPath();x.arc(206+((i%2)*26),28+Math.floor(i/2)*30,10,0,7);x.fillStyle=i<strikes?(blind?'#fff':'#ff3b30'):'#333';x.fill();}
    this.timerTex.needsUpdate=true;},
  /* SPEC PHY1: light physics. On KABOOM the loose props, bananas and dynamite fly, bounce on the table/floor and settle; smoke rises from the case. */
  explode(){if(this.debris.length)return;const fl=(this.van?this.van.floorY:-5)+0.25,tt=this.van&&this.van.table?this.van.table.position.y+0.4:-1.6;const D=this.debris;
    const kick=(o,pow,tmp)=>{if(!o||!o.parent)return;D.push({o,tmp,p0:o.position.clone(),q0:o.quaternion.clone(),s0:o.scale.clone(),v:new THREE.Vector3((Math.random()-.5)*pow*1.6,pow*(0.7+Math.random()*0.8),(Math.random()-.25)*pow*1.4),
      w:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(10),fl,tt,rest:0});};
    kick(this.bananas,6);for(const o of (this.van&&this.van.loose)||[])kick(o,5+Math.random()*4);
    const B=this.role==='blind';
    for(let i=0;i<16;i++){let o;if(i%3){o=this.bananaMesh();o.scale.setScalar(0.7);}else{o=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.14,1.3,7),this.mat(0xd8282a));this.outline(o,30);}
      o.position.set((Math.random()-.5)*3,BOMB_Y+0.6+Math.random(),(Math.random()-.5)*1.2);this.scene.add(o);kick(o,7+Math.random()*5,true);}
    for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(0.5+Math.random()*0.5,1),new THREE.MeshBasicMaterial({color:B?0x000000:(i%2?0x3a3a3a:0x1c1c1c),transparent:true,opacity:0.9,wireframe:B}));
      m.position.set((Math.random()-.5)*2.6,BOMB_Y+0.4,(Math.random()-.5)*1);this.scene.add(m);const vy=1.2+Math.random()*1.6,dx=(Math.random()-.5)*0.8;
      this.fx.push({t:0,dur:3.2+Math.random()*1.5,step:k=>{m.position.y+=vy*0.016;m.position.x+=dx*0.016;m.scale.setScalar(1+k*2.2);m.material.opacity=0.9*(1-k);},end:()=>{this.scene.remove(m);m.geometry.dispose();m.material.dispose();}});}
    if(this.outl&&B)for(const o of this.outl){o.e.visible=true;if(o.mesh.material!==this.blackMat&&!o.mesh.material.wireframe)o.mesh.material=this.blackMat;}
    this.debrisUntil=performance.now()+6000;this.shadowize();},
  stepDebris(dt){let moving=false;for(const b of this.debris){if(b.rest>0.6)continue;moving=true;const o=b.o;b.v.y-=19*dt;o.position.addScaledVector(b.v,dt);o.rotation.x+=b.w.x*dt;o.rotation.y+=b.w.y*dt;o.rotation.z+=b.w.z*dt;
      const onTable=Math.abs(o.position.x)<4.6&&Math.abs(o.position.z-0.3)<3.3&&o.position.y>b.tt-0.6;const g=onTable?b.tt:b.fl;
      if(o.position.y<g&&b.v.y<0){o.position.y=g;b.v.y*=-0.42;b.v.x*=0.72;b.v.z*=0.72;b.w.multiplyScalar(0.55);if(Math.abs(b.v.y)<1.2){b.v.y=0;b.rest+=dt*4;}}
      if(Math.abs(o.position.x)>8.6){o.position.x=Math.sign(o.position.x)*8.6;b.v.x*=-0.5;}if(o.position.z>9||o.position.z<-8){o.position.z=clamp(o.position.z,-8,9);b.v.z*=-0.5;}
      if(o.position.y>5.2){o.position.y=5.2;b.v.y=-Math.abs(b.v.y)*0.4;}}
    return moving;},
  clearDebris(){for(const b of this.debris){if(b.tmp){this.scene.remove(b.o);}else{b.o.position.copy(b.p0);b.o.quaternion.copy(b.q0);b.o.scale.copy(b.s0);}}this.debris=[];this.debrisUntil=0;},
  pose(kind){if(kind==='boom')this.explode();else if(!kind)this.clearDebris();this.mood=kind||null;this.moodT=performance.now();for(const r in this.monkeys){const m=this.monkeys[r];m.rotation.z=0;m.userData.y0=m.userData.y0===undefined?m.position.y:m.userData.y0;m.position.y=m.userData.y0;}},
  frame(dirty){
    if(!this.ok)return;const now=performance.now();this.qualityTick(now);if(!dirty&&this.settled()&&!this.fx.length&&!(this.case&&this.case.opening)&&!(now<(this.propUntil||0))&&!(now<(this.debrisUntil||0))&&!(this.mood&&now-this.moodT<3000)&&!(this.pulsing()&&now-(this.lastR||0)>66)&&now-(this.lastR||0)<100)return;if(now-(this.lastR||0)<30)return;this.lastR=now;
    const dt=Math.min(0.1,(now-(this.last||now))/1000);this.last=now;
    const k=1-Math.pow(0.0025,dt);
    this.yaw=lerp(this.yaw,this.tyaw,k);this.pitch=lerp(this.pitch,this.tpitch,k);this.lookYaw=lerp(this.lookYaw,this.tlookYaw,k);this.lookPitch=lerp(this.lookPitch,this.tlookPitch,k);if(this.debris.length)this.stepDebris(dt);this.gamepad(dt);this.cam.lerp(this.tcam,k);this.look.lerp(this.tlook,k);
    this.fx=this.fx.filter(f=>{f.t+=dt;const kk=Math.min(1,f.t/f.dur);f.step(kk);if(kk>=1){if(f.end)f.end();return false;}return true;});
    const tt=(now-this.t0)/1000;const tk=(window.Voice&&Voice.active&&Voice.active())?Voice.talking():null;const mt=(now-(this.moodT||0))/1000;
    for(const r in this.monkeys){const m=this.monkeys[r];if(!m.visible)continue;m.children[1].rotation.z=Math.sin(tt*1.3+r.length)*0.06;
      m.children[2].scale.y=tk&&tk.has(r)?0.8+0.3*Math.abs(Math.sin(tt*16)):0.8;
      const y0=m.userData.y0===undefined?m.position.y:m.userData.y0;m.userData.y0=y0;
      if(this.mood==='won')m.position.y=y0+Math.abs(Math.sin(mt*7+r.length))*0.5;
      else if(this.mood==='boom'){m.rotation.z=Math.min(1.35,mt*4)*(m.position.x<0?1:-1);}}
    if(this.van)this.van.update(tt);if(this.case)this.case.update(dt);
    this.apply();this.feelStep(now);this.qualityStep(now,dirty);this.renderer.render(this.scene,this.camera);
  },
  /* SPEC PAD1: controller. Right stick = look, left stick = cursor, A = interact, B = back, X = flip, Y = gesture wheel. */
  gamepad(dt){const gps=navigator.getGamepads?navigator.getGamepads():[];let g=null;for(const x of gps)if(x&&x.connected){g=x;break;}if(!g){if(this.padCur){this.padCur.style.display='none';}return;}
    const ax=i=>{const v=g.axes[i]||0;return Math.abs(v)<0.18?0:v;},bt=i=>!!(g.buttons[i]&&g.buttons[i].pressed);const rct=this.renderer.domElement.getBoundingClientRect();if(!rct.width)return;
    if(!this.padCur){const c=document.createElement('div');c.className='padcur';c.textContent='✛';document.body.appendChild(c);this.padCur=c;this.padXY=[0.5,0.5];this.padPrev={};}
    const rx=ax(2),ry=ax(3);if(rx||ry){this.tlookYaw=clamp(this.tlookYaw-rx*1.6*dt*this.sens,-2.7,2.7);this.tlookPitch=clamp(this.tlookPitch-ry*1.2*dt*this.sens,-0.75,1.0);}
    const lx=ax(0)+(bt(15)?1:0)-(bt(14)?1:0),ly=ax(1)+(bt(13)?1:0)-(bt(12)?1:0);this.padXY[0]=clamp(this.padXY[0]+lx*0.7*dt,0.02,0.98);this.padXY[1]=clamp(this.padXY[1]+ly*0.9*dt,0.02,0.98);
    const cx=rct.left+this.padXY[0]*rct.width,cy=rct.top+this.padXY[1]*rct.height;const c=this.padCur;c.style.display='block';c.style.left=cx+'px';c.style.top=cy+'px';
    if(lx||ly){this.lastR=0;if(this.onHover)this.onHover(this.pick(cx,cy),{clientX:cx,clientY:cy,pointerType:'mouse'});}
    const edge=i=>{const d=bt(i),was=this.padPrev[i];this.padPrev[i]=d;return d&&!was;};
    if(edge(0))this.tap(this.pick(cx,cy,true),{clientX:cx,clientY:cy,pointerType:'gamepad'});
    if(edge(1)){if(this.focus>=0)this.overview();else this.recenter();}
    if(edge(2))this.flip();
    if(edge(3)){const b=document.getElementById('btnEmote');if(b)b.click();}
    if(rx||ry||lx||ly)this.lastR=0;},
  settled(){return Math.abs(this.lookYaw-this.tlookYaw)<0.002&&Math.abs(this.lookPitch-this.tlookPitch)<0.002&&Math.abs(this.yaw-this.tyaw)<0.002&&Math.abs(this.pitch-this.tpitch)<0.002&&this.cam.distanceTo(this.tcam)<0.003&&this.look.distanceTo(this.tlook)<0.003;}
};
window.Bomb3D=V;
