/* BOMBANANA fan replica – player-controlled 3D monkey avatars (SPEC G3D/P/CAM). Plugs into view3d.js (window.Bomb3D):
   - replaces the static monkeys with rigs: head pivot, two arms (shoulder, elbow, wrist, 5 fingers), body lean;
   - gestures are played as body animation by the SENDER's monkey (gestures.js), never shown to Blind (R4a);
   - each player drives their own monkey: head follows pointer / 👀 pad, Blind's hand reaches the part it feels,
     Deaf points at the bomb and leans in when zoomed; poses go to the host at ≤10 Hz (posePacket/poseFor in core.js);
   - camera: 🎥 seat view (first person) or orbit (third person, your own monkey visible); Mute gets a "van cam" over the manual. */
import * as THREE from './three_hi.js?v=v14';

const V=window.Bomb3D;
const ROLES3=['blind','mute','deaf'];
const LO=!!THREE.LOWPOLY,sg=(hi,lo)=>LO?lo:hi;   /* v13: software renderers (v12 look) get light segment counts so 3 test browsers on one CPU stay fast */
const UPPER=0.52,FORE=0.48,FINGER=0.15;
const FRONT=[0,-0.55,4.6];
const SIDE=[[-3.75,-0.75,-0.6],[3.75,-0.75,-0.6]]; // beside the bomb, turned half toward the viewer so gestures read
const lerp=(a,b,k)=>a+(b-a)*k;
const A={rigs:{},anim:{},remote:{},local:{y:0,p:0,l:0,r:null},look:{y:0,p:0},camMode:'seat',sent:'',sentT:0,lastR:{},
  _hover:null,_hoverT:0,_t:performance.now(),log:[],

  /* ---------- rig ---------- */
  /* v13 AR5: smooth pear-shaped body (lathe, 48 segments), 1.3 tall like the old cylinder (r 0.45 top, 0.7 bottom) but with round shoulders and a soft base */
  bodyGeo(){if(this._bg)return this._bg;const P=[];const H=1.3;for(let i=0;i<=24;i++){const t=i/24,y=-H/2+t*H;
      let r=0.7-(0.25)*t;r*=1+0.07*Math.sin(t*Math.PI);if(t<0.12)r*=Math.sqrt(Math.max(0.0001,1-((0.12-t)/0.12)**2))*0.25+0.75;if(t>0.86)r*=Math.sqrt(Math.max(0,1-((t-0.86)/0.14)**2))*0.55+0.45;P.push(new THREE.Vector2(Math.max(0.001,r),y));}
    P.unshift(new THREE.Vector2(0.001,-H/2));P.push(new THREE.Vector2(0.001,H/2));return this._bg=new THREE.LatheGeometry(P,sg(48,14));},
  build(role){
    /* SPEC B7: rounder cartoon monkeys (smooth shading) with white gloves; Blind = red blindfold, Mute = red X tape, Deaf = red headphones. Original shapes. */
    const g=new THREE.Group();const sm=(c,o)=>V.mat(c,Object.assign({flatShading:false,roughness:.85,metalness:0},o||{}));
    const fur=sm(0x8a4a1f,{tex:'fur'}),furD=sm(0x6b3513,{tex:'fur',rep:4}),skin=sm(0xf0b77a,{roughness:.6}),belly=sm(0xf6cf9a,{tex:'fur',rep:4,roughness:.9}),dark=sm(0x15110f,{roughness:.15}),red=sm(0xe0322e,{roughness:.45,tex:'leather',rep:1}),glove=sm(0xfafafa,{roughness:.8,tex:'felt',rep:1}),white=sm(0xffffff,{roughness:.2});for(const m of [fur,furD,skin,belly,dark,white])m.userData.fur=true; /* v10 G1: skin3d hides the procedural fur by this tag */
    const add=(parent,geo,m,x,y,z,s,thr)=>{const o=new THREE.Mesh(geo,m);if(m&&m.userData&&m.userData.fur)o.userData.fur=true;o.position.set(x,y,z);if(s)o.scale.set(s[0],s[1],s[2]);parent.add(o);V.outline(o,thr||30);return o;};
    const body=add(g,A.bodyGeo(),fur,0,-0.9,0,null,20);   /* v13 AR5: smooth pear body (lathe), was a 12-sided cylinder */         // children[0]
    add(body,new THREE.IcosahedronGeometry(0.5,2),belly,0,-0.05,0.3,[0.8,1.05,0.55],14);
    const head=new THREE.Group();head.position.set(0,0.25,0);g.add(head);                // children[1] (view3d wobbles rotation.z)
    const mouthDummy=new THREE.Object3D();g.add(mouthDummy);                             // children[2] (view3d scales it when talking)
    add(head,new THREE.IcosahedronGeometry(0.62,2),fur,0,0,0,null,14);
    add(head,new THREE.IcosahedronGeometry(0.47,2),skin,0,0.08,0.26,[1.02,0.8,0.62],14);                 // face mask
    const muzzle=add(head,new THREE.IcosahedronGeometry(0.42,2),skin,0,-0.15,0.4,[1,0.8,0.6],14);
    add(head,new THREE.IcosahedronGeometry(0.06,1),furD,0,-0.03,0.66,[1.3,0.7,0.6]);                      // nose
    for(let i=-1;i<=1;i++){const t=add(head,new THREE.ConeGeometry(0.11,0.3,6),furD,i*0.1,0.66-Math.abs(i)*0.04,0.04);t.rotation.z=-i*0.45;t.rotation.x=0.25;}   // hair tuft
    for(const s of [-1,1]){add(head,new THREE.IcosahedronGeometry(0.24,1),fur,s*0.66,0.07,0,[0.7,1,1]);add(head,new THREE.IcosahedronGeometry(0.14,1),skin,s*0.71,0.07,0.07,[0.6,1,0.8]);
      if(role!=='blind'){add(head,new THREE.IcosahedronGeometry(0.105,2),dark,s*0.2,0.14,0.5,[1,1.25,0.8],14);add(head,new THREE.IcosahedronGeometry(0.03,1),white,s*0.2+0.03,0.2,0.585);}}
    /* v13 AR5 detail: brows (not under Blind's band), nostrils, a smile crease */
    if(role!=='blind')for(const s of [-1,1]){const br=add(head,new THREE.CapsuleGeometry(0.025,0.12,sg(4,1),sg(12,5)),furD,s*0.2,0.3,0.5,null,60);br.rotation.z=Math.PI/2+s*0.25;br.rotation.y=s*0.35;}
    for(const s of [-1,1])add(head,new THREE.SphereGeometry(0.022,sg(12,5),sg(8,4)),dark,s*0.05,-0.07,0.73,[1,0.7,0.6],60);
    if(role!=='mute'){const sm2=add(head,new THREE.TorusGeometry(0.15,0.014,sg(8,3),sg(32,8),Math.PI*0.7),furD,0,-0.16,0.645,null,60);sm2.rotation.z=Math.PI+Math.PI*0.15;sm2.rotation.x=-0.35;}
    if(role==='blind'){const band=add(head,new THREE.TorusGeometry(0.585,0.13,6,18),red,0,0.15,0.03,[1,1.06,1]);band.rotation.x=Math.PI/2;
      for(const s of [-1,1]){const k=add(head,new THREE.BoxGeometry(0.14,0.34,0.05),red,s*0.1,-0.02,-0.66);k.rotation.z=s*0.35;}}
    if(role==='mute'){const a=add(head,new THREE.BoxGeometry(0.5,0.11,0.05),red,0,-0.17,0.665);a.rotation.z=0.5;const b=add(head,new THREE.BoxGeometry(0.5,0.11,0.05),red,0,-0.17,0.667);b.rotation.z=-0.5;}
    if(role==='deaf'){for(const s of [-1,1]){add(head,new THREE.SphereGeometry(0.27,10,8),red,s*0.69,0.07,0.02,[0.7,1,1]);add(head,new THREE.CylinderGeometry(0.2,0.2,0.08,10),dark,s*0.78,0.07,0.02).rotation.z=Math.PI/2;}
      add(head,new THREE.TorusGeometry(0.72,0.055,5,14,Math.PI),dark,0,0.07,0.02);}
    const arms={};
    for(const side of [-1,1]){ // -1 = right arm (-x), +1 = left arm
      const sh=new THREE.Group();sh.position.set(side*0.52,-0.42,0.05);g.add(sh);
      const up=add(sh,new THREE.CylinderGeometry(0.11,0.13,UPPER,6),fur,0,-UPPER/2,0);add(sh,new THREE.SphereGeometry(0.14,sg(24,8),sg(16,6)),fur,0,0,0,null,60);   /* v13: round shoulder + elbow joints, no gaps when the arm bends */
      const el=new THREE.Group();el.position.y=-UPPER;sh.add(el);
      add(el,new THREE.CylinderGeometry(0.09,0.11,FORE,6),fur,0,-FORE/2,0);add(el,new THREE.SphereGeometry(0.112,sg(24,8),sg(16,6)),fur,0,0,0,null,60);
      const wr=new THREE.Group();wr.position.y=-FORE;wr.scale.setScalar(1.45);el.add(wr);
      add(wr,new THREE.SphereGeometry(0.15,sg(32,10),sg(20,8)),glove,0,-0.1,0,[0.9,0.76,0.48],60);add(wr,new THREE.TorusGeometry(0.1,0.035,sg(12,5),sg(32,10)),glove,0,0.02,0,null,60).rotation.x=Math.PI/2;   /* v13: puffy cartoon glove + rolled cuff */
      const fingers=[];
      for(let i=0;i<5;i++){
        const p=new THREE.Group();
        if(i===0){p.position.set(-side*0.15,-0.05,0.03);}else p.position.set(-0.1+(i-1)*0.066,-0.21,0);
        {const L=i===0?0.13:(i===2?FINGER*1.15:FINGER),R=i===0?0.036:0.03;add(p,new THREE.CapsuleGeometry(R,Math.max(0.01,L-2*R),sg(4,1),sg(12,5)),glove,0,-L/2,0,null,60);}   /* v13: round capsule fingers (same length/pivot as the old boxes) */
        wr.add(p);fingers.push(p);}
      const held=V.bananaMesh();held.scale.setScalar(0.55);held.position.set(0,-0.28,0.1);held.visible=false;wr.add(held);
      arms[side]={sh,el,wr,fingers,held,up,cur:{sx:-0.35,sz:0.18,el:0.9,wy:0,wz:0,f:[0.55,0.6,0.6,0.6,0.6]},stretch:1};
    }
    if(role==='mute'){ /* SPEC B11a: Mute's open ring-binder manual lies on the felt in front of its monkey (others see who has the book) */
      const bk=new THREE.Group();bk.position.set(0,-0.93,1.0);bk.rotation.x=-0.12;g.add(bk);g.userData.book=bk;
      add(bk,new THREE.BoxGeometry(1.24,0.05,0.8),red,0,0,0,null,20);
      for(const s of [-1,1]){const pg=add(bk,new THREE.BoxGeometry(0.56,0.05,0.72),white,s*0.3,0.045,0,null,20);pg.rotation.z=-s*0.07;
        for(let i=0;i<4;i++)add(pg,new THREE.BoxGeometry(0.4,0.004,0.035),dark,0,0.028,-0.24+i*0.14);}
      const cols=[0xf7d038,0x2e9e44,0x1e63d6];for(let i=0;i<3;i++){const rg=add(bk,new THREE.TorusGeometry(0.075,0.018,5,10),sm(cols[i],{roughness:.4}),0,0.06,-0.24+i*0.24);rg.rotation.y=Math.PI/2;}
      /* SPEC B11b (v9): a loose page hinged on the rings flips over when Mute turns a page (pose field pg); the binder is picked up while a bomb is live */
      const hinge=new THREE.Group();hinge.position.set(0,0.075,0);bk.add(hinge);const fp=add(hinge,new THREE.BoxGeometry(0.56,0.012,0.72),white,0.3,0,0,null,20);
      for(let i=0;i<4;i++)add(fp,new THREE.BoxGeometry(0.4,0.004,0.035),dark,0,0.008,-0.24+i*0.14);hinge.visible=false;
      g.userData.bookFlip={hinge,t0:-1,pg:0};g.userData.bookRest={y:-0.93,z:1.0,rx:-0.12};}
    const tag=V.sprite(({blind:'🙈',mute:'🙊',deaf:'🙉'})[role],0.5);tag.position.set(0,1.25,0);g.add(tag);g.userData.tag=tag;
    const lab=V.sprite(' ',0.01,'rgba(255,255,255,.92)');lab.position.set(0,2.0,0);lab.visible=false;g.add(lab);
    muzzle.userData.dyn=true;V.mergeStatic(g,new Set(),true);   /* v14 PF1: fewer draw calls (static parts per joint merged; muzzle moves when talking) */
    g.userData.rig={role,head,muzzle,arms,body,lab,labTxt:''};g.visible=false;V.scene.add(g);return g;
  },
  install(){
    if(this.installed||!V.ok)return;this.installed=true;
    for(const r of ROLES3){const old=V.monkeys[r];if(old)V.scene.remove(old);V.monkeys[r]=this.build(r);this.rigs[r]=V.monkeys[r];}
    /* SPEC G1 (v10) */ import('./skin3d.js?v=v14').then(({Skin})=>{if(!Skin.want(V.soft))return;return Skin.load().then(()=>{for(const r of ROLES3)Skin.attach(this.rigs[r],r);Skin.mode='fur';});}).catch(e=>console.warn('skin off',e));
    // cloth over the bomb for Mute's van cam (Mute never sees the bomb)
    // Mute never sees the bomb: like in the real game there is a wrapped present in its place (orange box, red ribbon + bow). Original shapes.
    const cloth=new THREE.Mesh(new THREE.BoxGeometry(3.8,2.0,2.5),V.mat(0xf28c1e,{roughness:.9,tex:'felt',rep:2}));cloth.position.y=-0.75;cloth.visible=false;V.scene.add(cloth);V.outline(cloth,30);this.cloth=cloth;
    {const rm=V.mat(0xd9281e,{roughness:.35,metalness:.1,tex:'leather',rep:1});const rb=(w,h,d,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),rm);o.position.set(x,y,z);cloth.add(o);V.outline(o,30);return o;};
      rb(0.5,2.04,2.54,0,0,0);rb(3.84,2.04,0.5,0,0,0);
      for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.14,6,12),rm);l.position.set(s*0.5,1.3,0);l.rotation.set(0,0,s*0.5);l.scale.set(1.25,0.75,1);cloth.add(l);V.outline(l,30);}
      const k=new THREE.Mesh(new THREE.IcosahedronGeometry(0.22,1),rm);k.position.set(0,1.12,0);cloth.add(k);}
    const ap=V.apply.bind(V);V.apply=()=>{ap();this.camAdjust();};
    const fr=V.frame.bind(V);V.frame=(d)=>{this.tickLocal();this.update();return fr(d||this.busy());};
    const fo=V.focusOn.bind(V);V.focusOn=(i,inst)=>{const ui=V.el&&V.el.querySelector&&V.el.querySelector('.avui');if(ui)ui.classList.add('hidden');return fo(i,inst);};
    const sr=V.setRole.bind(V);V.setRole=(role)=>{sr(role);this.placeSelf();if(role!=='mute')setTimeout(()=>this.ui(V.el),0);};
    this.bindInput();
  },
  placeSelf(){
    const role=V.role;if(!role)return;const me=this.rigs[role];if(!me)return;
    const mute=role==='mute';V.bomb.visible=!mute;this.cloth.visible=mute;
    me.position.set(FRONT[0],FRONT[1],FRONT[2]);me.lookAt(0,FRONT[1],0);me.userData.y0=FRONT[1];
    let k=0;for(const r of ROLES3){if(r===role)continue;const g=this.rigs[r],xz=V.seatXZ(role,r),y=SIDE[0][1];k++;g.position.set(xz[0],y,xz[1]);g.userData.y0=y;g.lookAt(0,y,1.2);V.seatOf[r]=g;   // SPEC B14: own side of the table per role
      const st=V.van&&V.van.stools&&V.van.stools[k];if(st)st.position.set(xz[0],0,xz[1]);}
    me.visible=this.camMode==='orbit';   // first person by default for everyone (Mute too, like the real game); 🎥 shows your own monkey
    for(const r of ROLES3)this.rigs[r].userData.tag.visible=role!=='blind';
  },

  /* ---------- gestures (R4a: never for Blind) ---------- */
  gesture(from,e,target,viewer){
    if(!V.ok||viewer==='blind'||V.role==='blind')return false;
    this.anim[from]={e,t0:performance.now(),target:target||null};this.log.push({from,e,t:Date.now()});if(this.log.length>50)this.log.shift();
    if(e==='banana'&&target){setTimeout(()=>{if(V.role!=='blind')V.throwBanana(from===V.role?'me':from,target===V.role?'me':target);},480);}
    return true;
  },
  busy(){const now=performance.now();for(const r in this.anim)if(now-this.anim[r].t0<Gest.DUR*1000+400)return true;
    for(const r in this.remote)if(now-this.remote[r].t<1500)return true;return now-(this._lookT||0)<800||now-(V.lookT||0)<800;},

  /* ---------- per-frame pose solve ---------- */
  update(){
    if(!this.installed)return;const now=performance.now();const dt=Math.min(0.1,(now-this._t)/1000);this._t=now;const k=1-Math.pow(0.002,dt);
    const blindView=V.role==='blind';
    // SPEC C7a: first person, you see your own gloved hands while you gesture (like the real game); head/body stay hidden
    const meG=this.rigs[V.role],fp=this.camMode!=='orbit';
    for(const r of ROLES3){const g=this.rigs[r];if(!g)continue;const own=fp&&r===V.role;g.userData.rig.head.visible=!own;g.userData.rig.body.visible=!own;}
    /* SPEC G1 (v10): textured CC0 model over the rig; your own first-person arms stay the classic rig */
    for(const r of ROLES3){const g=this.rigs[r];const sk=g&&g.userData.skin;if(!sk)continue;const own=fp&&r===V.role;sk.holder.visible=!own;for(const o of sk.hidden)o.visible=own;}
    if(window.Skin3D)Skin3D.update();   // solo view switches change who 'me' is
    if(meG){
      if(fp){const an=this.anim[V.role];const act=!blindView&&!!an&&(now-an.t0)/1000<Gest.DUR;meG.visible=act;meG.userData.tag.visible=false;
        if(act){const c=V.camera;const f=c.getWorldDirection(new THREE.Vector3());const up=new THREE.Vector3(0,1,0).applyQuaternion(c.quaternion);
          meG.position.copy(c.position).addScaledVector(f,2.3).addScaledVector(up,-0.72);meG.lookAt(meG.position.x+f.x,meG.position.y,meG.position.z+f.z);}}}
    const ui=V.el&&V.el.querySelector&&V.el.querySelector('.avui');if(ui)ui.classList.toggle('hidden',V.focus>=0&&V.role!=='mute'); /* zoomed in: nothing over the module */const talk=(window.Voice&&Voice.active&&Voice.active())?Voice.talking():null;
    for(const r of ROLES3){
      const g=this.rigs[r];if(!g||!g.visible)continue;const rig=g.userData.rig;
      let R={...Gest.REST},L={...Gest.REST},head={yaw:0,pitch:0,roll:0},lean=0,label=null,hold=null;
      const isMe=r===V.role;
      const src=isMe?{y:this.local.y,p:this.local.p,l:this.local.l,r:this.local.r,pg:this.local.pg||0}:this.remote[r]; // live pose
      if(!blindView&&src){head.yaw=src.y||0;head.pitch=src.p||0;lean=src.l?0.28:0;
        if(src.r){const aim=this.reachAngles(g,rig.arms[-1],src.r);if(aim){Object.assign(R,aim,{el:0.08,f:r==='blind'?[0.2,0.1,0.15,0.2,0.25]:[1,0,1,1,1]});}}}
      const a=this.anim[r];
      if(!blindView&&a){const gp=Gest.gesturePose(a.e,(now-a.t0)/1000);
        if(!gp)delete this.anim[r];
        else{R=Object.assign({},R,gp.R);L=Object.assign({},L,gp.L);head={yaw:head.yaw+gp.head.yaw,pitch:head.pitch+gp.head.pitch,roll:gp.head.roll||0};lean=Math.max(lean,gp.lean||0);label=gp.label;hold=gp.R.hold;
          if(gp.R.aim==='target'){const tp=this.targetPoint(a.target,r);if(tp){const aim=this.aimAt(g,rig.arms[-1],tp);if(aim)Object.assign(R,aim);}}
          if(gp.R.thumbDown)R.wy=Math.PI;}}
      if(r==='mute'&&g.userData.book)this.bookPose(g,src,k,now,!a,R,L);
      this.pose(rig,-1,R,k,hold);this.pose(rig,1,L,k,null);
      rig.head.rotation.y=lerp(rig.head.rotation.y,head.yaw,k);rig.head.rotation.x=lerp(rig.head.rotation.x,-head.pitch,k);
      rig.body.rotation.x=lerp(rig.body.rotation.x,lean,k);rig.head.position.z=lerp(rig.head.position.z,lean*0.8,k);
      rig.muzzle.scale.y=talk&&talk.has(r)?0.8+0.3*Math.abs(Math.sin(now/1000*16)):0.8;
      this.label(rig,blindView||(fp&&r===V.role)?null:label);
    }
  },
  /* SPEC B11b: Mute holds its binder up in both hands while a bomb is live (lies on the felt otherwise) and flips a page on every pg change */
  bookPose(g,src,k,now,free,R,L){const bk=g.userData.book,fl=g.userData.bookFlip,rest=g.userData.bookRest;
    const live=!!(window.BN&&BN.C&&BN.C.S&&BN.C.S.phase==='play');const up=live&&free;
    bk.position.y=lerp(bk.position.y,up?-0.05:rest.y,k);bk.position.z=lerp(bk.position.z,up?0.95:rest.z,k);bk.rotation.x=lerp(bk.rotation.x,up?-1.05:rest.rx,k);
    if(up){const hold={sx:-1.05,sz:0.35,el:0.55,wy:0,wz:0,f:[0.9,0.8,0.8,0.8,0.8]};Object.assign(R,hold);Object.assign(L,hold);}
    const pg=src&&typeof src.pg==='number'?src.pg:0;if(pg!==fl.pg){fl.pg=pg;fl.t0=now;}
    const t=fl.t0<0?1:(now-fl.t0)/550;fl.hinge.visible=t<1;if(t<1)fl.hinge.rotation.z=Math.PI*(t<0.5?2*t*t:1-2*(1-t)*(1-t));this.flips=(this.flips||0)+(t<1?0:0);},
  /* local page turn (Mute's tab click): counted into the pose packet so the others see the page flip */
  turnPage(){this.local.pg=((this.local.pg||0)+1)%64;this.pageTurns=(this.pageTurns||0)+1;},
  pose(rig,side,P,k,hold){
    const a=rig.arms[side],c=a.cur;
    c.sx=lerp(c.sx,P.sx,k);c.sz=lerp(c.sz,P.sz,k);c.el=lerp(c.el,P.el,k);c.wy=lerp(c.wy,P.wy||0,k);c.wz=lerp(c.wz||0,P.wz||0,k);
    a.sh.rotation.set(c.sx,0,c.sz*side);a.el.rotation.x=-c.el;a.wr.rotation.set(0,c.wy,c.wz);
    for(let i=0;i<5;i++){c.f[i]=lerp(c.f[i],P.f[i],k);if(i===0)a.fingers[0].rotation.set(0,0,side*(0.65-1.3*c.f[0]));else a.fingers[i].rotation.set(-1.6*c.f[i],0,0);}
    const st=P.stretch||1;a.stretch=lerp(a.stretch,st,k);a.sh.scale.set(1,a.stretch,1);
    a.held.visible=hold==='banana';
  },
  label(rig,txt){const t=txt||'';if(t===rig.labTxt)return;rig.labTxt=t;const old=rig.lab;
    if(!t){old.visible=false;return;}
    const s=V.sprite(t,0.7,'rgba(255,255,255,.95)');s.position.copy(old.position);old.parent.add(s);old.parent.remove(old);rig.lab=s;},
  // shoulder angles (+ cartoon stretch) for a world point, in the rig's frame
  aimAt(g,arm,world){const sh=arm.sh.getWorldPosition(new THREE.Vector3());const d=world.clone().sub(sh);const len=d.length();
    const q=g.getWorldQuaternion(new THREE.Quaternion()).invert();d.applyQuaternion(q).normalize();const a=Gest.aimArm([d.x,d.y,d.z]);
    a.sz=-a.sz;// right arm: the rig applies sz*side with side=-1
    return Object.assign(a,{stretch:Math.max(1,Math.min(4,len/(UPPER+FORE+0.3)))});},
  reachAngles(g,arm,r){const p=new THREE.Vector3(r[0],r[1],r[2]);V.bomb.localToWorld(p);return this.aimAt(g,arm,p);},
  targetPoint(target,from){if(!target)return V.camera.position.clone();const t=target===V.role?null:this.rigs[target];
    return t&&t.visible?t.position.clone().add(new THREE.Vector3(0,0.3,0)):V.camera.position.clone();},

  /* ---------- the local player drives their own monkey ---------- */
  bindInput(){
    const el=V.renderer.domElement;
    el.addEventListener('pointermove',e=>this.pointer(e));
    el.addEventListener('pointerdown',e=>this.pointer(e,true));
  },
  pointer(e,down){
    const rect=V.renderer.domElement.getBoundingClientRect();if(!rect.width)return;
    const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
    this.local.y=Math.max(-1.2,Math.min(1.2,-(x-0.5)*(V.lookYaw?0.3:1.3)+this.look.y+(V.lookYaw||0)));this.local.p=Math.max(-0.7,Math.min(0.7,-(y-0.5)*(V.lookPitch?0.2:0.9)+this.look.p+(V.lookPitch||0)));   // head follows where you look (CAM2)
    if(V.role==='deaf'&&(e.pointerType==='mouse'||down)){ // Deaf points where it looks
      const v=new THREE.Vector2(x*2-1,-(y*2-1));V.ray.setFromCamera(v,V.camera);const h=V.ray.intersectObject(V.bomb,true)[0];
      this.local.r=h?this.toBomb(h.point):null;this._hoverT=performance.now();}
  },
  toBomb(world){const p=V.bomb.worldToLocal(world.clone());return [p.x,p.y,p.z];},
  // Blind's hand: the element it is feeling (Board.feel) as a bomb-local point
  blindReach(){
    const B=window.BN&&BN.Board;if(!B||!B.feel||Date.now()-B.feel.t>1500)return null;const s=V.slots[B.feel.mod];const regs=B.regions&&B.regions[B.feel.mod];
    if(!s||s.blank||!regs)return null;const r=regs.find(x=>x.id===B.feel.el);if(!r||!window.regionCenter)return null;const [cx,cy]=regionCenter(r);
    const p=new THREE.Vector3((cx/512-0.5)*1.2,(0.5-cy/512)*1.2,0.05);s.mesh.localToWorld(p);return this.toBomb(p);},
  tickLocal(){
    const role=V.role;if(!role||!window.BN||!BN.C.S||BN.C.S.phase!=='play')return;
    if(role==='blind')this.local.r=this.blindReach();
    if(role==='deaf'){if(performance.now()-this._hoverT>2500)this.local.r=null;this.local.l=V.focus>=0?1:0;}
    if(role==='mute')this.local.r=null;
    const pkt={y:+this.local.y.toFixed(2),p:+this.local.p.toFixed(2),l:this.local.l,r:this.local.r?this.local.r.map(v=>+v.toFixed(2)):null,pg:this.local.pg||0};
    const key=JSON.stringify(pkt);const now=Date.now();
    if(typeof Net!=='undefined'&&Net.mode&&Net.mode!=='solo'&&key!==this.sent&&now-this.sentT>=100){this.sent=key;this.sentT=now;Net.send(Object.assign({t:'pose'},pkt));}
  },
  remotePose(m){if(!m||!m.from||m.from===V.role)return;this.remote[m.from]={y:m.y,p:m.p,l:m.l,r:m.r,pg:m.pg|0,t:performance.now()};this.rx=(this.rx||0)+1;},

  /* ---------- camera: seat (first person) / orbit (third person) + 👀 look pad ---------- */
  setCam(mode){this.camMode=mode;this.placeSelf();if(V.ok){V.apply();V.frame(true);}const b=document.getElementById('b3cam');if(b)b.textContent=mode==='orbit'?(V.role==='mute'?'🎥 van cam':'🎥 orbit'):'🎥 seat';},
  camAdjust(){
    const c=V.camera;const seat=!(this.camMode==='orbit'&&(V.focus<0||V.role==='mute'));const ly=this.look.y+(seat?0:(V.lookYaw||0)*0.5),lp=this.look.p+(seat?0:(V.lookPitch||0)*0.5);
    if(V.role==='mute'&&this.camMode==='orbit'){ // van cam: in front of Mute, looking back at Mute and the present
      const a=ly*1.3,R=8.2;c.position.set(Math.sin(a)*R,3.3+lp*3,-Math.cos(a)*R+0.8);c.lookAt(0,-0.5,2.6);c.updateMatrixWorld();return;}
    if(this.camMode==='orbit'&&V.focus<0){const a=ly*2.2+0.55,R=11.5*(V.tzoom||1); // a tapped module still zooms in, so play works in orbit too
      c.position.set(Math.sin(a)*R,3.6+lp*4,Math.cos(a)*R);c.lookAt(0,-0.2,0);c.updateMatrixWorld();return;}
    /* seat view: view3d.apply() turns the camera (pad + drag-look) */
  },
  ui(root){
    if(!root||root.querySelector('.avui'))return;
    const box=document.createElement('div');box.className='avui';root.appendChild(box);
    {const cam=document.createElement('button');cam.id='b3cam';cam.title='Seat view / orbit view (see your own monkey)';cam.textContent=this.camMode==='orbit'?(V.role==='mute'?'🎥 van cam':'🎥 orbit'):'🎥 seat';
      cam.onclick=e=>{e.stopPropagation();this.setCam(this.camMode==='orbit'?'seat':'orbit');};box.appendChild(cam);}
    const pad=document.createElement('div');pad.className='lookpad';pad.title='Look around (drag)';pad.innerHTML='<i></i><span>👀</span>';box.appendChild(pad);
    const knob=pad.querySelector('i');let on=null;
    const mv=e=>{const r=pad.getBoundingClientRect();const dx=Math.max(-1,Math.min(1,(e.clientX-(r.left+r.width/2))/(r.width/2))),dy=Math.max(-1,Math.min(1,(e.clientY-(r.top+r.height/2))/(r.height/2)));
      knob.style.transform=`translate(${dx*20}px,${dy*20}px)`;this.look.y=-dx*0.9;this.look.p=-dy*0.5;this.local.y=this.look.y;this.local.p=this.look.p;this._lookT=performance.now();V.apply();V.frame(true);};
    pad.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();try{pad.setPointerCapture(e.pointerId);}catch(x){}on=e.pointerId;mv(e);});
    pad.addEventListener('pointermove',e=>{if(on===e.pointerId){e.stopPropagation();mv(e);}});
    const end=e=>{if(on!==e.pointerId)return;on=null;knob.style.transform='';this.look.y=0;this.look.p=0;this._lookT=performance.now();V.apply();V.frame(true);};
    pad.addEventListener('pointerup',end);pad.addEventListener('pointercancel',end);
  },
  // Mute: small van cam above the manual (Mute sees the monkeys and their gestures, never the bomb)
  mountMute(main){
    if(!V.ok&&!(window.BN&&BN.Board.can3d()))return false;this.install();
    let box=document.getElementById('mute3d');
    if(!box){box=document.createElement('div');box.id='mute3d';box.className='mute3d';box.innerHTML='<span class="vchint">🐒 your seat · 🎥 = see yourself</span>';main.prepend(box);}
    if(V.renderer.domElement.parentNode!==box)box.prepend(V.renderer.domElement);
    V.el=box;V.setRole('mute');this.placeSelf();this.ui(box);V.resize();V.apply();return true;
  },
  muteFrame(){if(!V.ok||V.role!=='mute'||!document.getElementById('mute3d'))return;const now=performance.now(); // idle van cam ~2.5 fps, full rate only while something moves
    if(this.busy()||now-(this._mt||0)>400){this._mt=now;V.frame(true);}},
  // tests
  debug(){const out={};for(const r of ROLES3){const g=this.rigs[r];if(!g)continue;const rig=g.userData.rig;const a=rig.arms[-1].cur,l=rig.arms[1].cur;
      const hand=new THREE.Vector3();rig.arms[-1].wr.getWorldPosition(hand);
      out[r]={visible:g.visible,anim:this.anim[r]?this.anim[r].e:null,R:{sx:+a.sx.toFixed(2),sz:+a.sz.toFixed(2),el:+a.el.toFixed(2),f:a.f.map(x=>+x.toFixed(2))},
        L:{sx:+l.sx.toFixed(2),f:l.f.map(x=>+x.toFixed(2))},head:[+rig.head.rotation.y.toFixed(2),+rig.head.rotation.x.toFixed(2)],
        hand:[+hand.x.toFixed(2),+hand.y.toFixed(2),+hand.z.toFixed(2)],label:rig.labTxt,stretch:+rig.arms[-1].stretch.toFixed(2)};}
    return {installed:this.installed,role:V.role,camMode:this.camMode,rigs:out,remote:Object.keys(this.remote),rx:this.rx||0,local:this.local,sent:this.sent,
      bombVisible:V.bomb.visible,cloth:this.cloth?this.cloth.visible:null,log:this.log.slice(-10)};}
};
// install as soon as the 3D view exists
const init=V.init.bind(V);V.init=(el)=>{const ok=init(el);if(ok)A.install();return ok;};
if(V.ok)A.install();
window.Avatars3D=A;
