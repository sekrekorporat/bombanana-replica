'use strict';
/* SPEC G3D1–G3D4: gestures as body animation of the sender's 3D monkey (pure maths, no Three.js; unit-tested in node).
   An arm pose = shoulder euler (sx forward/back, sz sideways, Euler XYZ on a -Y arm), elbow bend el (0 = straight),
   wrist twist wy, fingers f=[thumb,index,middle,ring,pinky] curl 0 (straight) .. 1 (fist), optional hold ('banana').
   Side s: +1 = monkey's left arm (+x), -1 = right arm (-x). Gestures are done with the right arm (two hands for 6–10). */
(function(root){
const FIST=[1,1,1,1,1],OPEN=[0,0,0,0,0];
const REST={sx:-0.35,sz:0.18,el:0.9,wy:0,f:[0.55,0.6,0.6,0.6,0.6]};
const fingersFor=n=>{ // n = 0..5 extended, counted thumb-last like most people: index, middle, ring, pinky, thumb
  const order=[1,2,3,4,0];const f=FIST.slice();for(let i=0;i<Math.min(5,n);i++)f[order[i]]=0;return f;};
const arm=(o)=>Object.assign({},REST,o);
const DUR=2.2;
/* returns {R,L,head:{yaw,pitch,roll},lean,label} for gesture e at time t (s) since start; null when finished */
function gesturePose(e,t){
  if(t>DUR||t<0)return null;
  const w=Math.sin(t*9),ramp=Math.min(1,t/0.25);
  const up={sx:-2.75,sz:0.25,el:0.25};
  let R=arm(),L=arm(),head={yaw:0,pitch:0,roll:0},lean=0;
  const num=/^n(\d+)$/.exec(e||'');
  if(num){const n=+num[1];
    const show={sx:-1.25,sz:0.55,el:1.75,wy:0};
    R=arm(Object.assign({},show,{f:fingersFor(Math.min(5,n))}));
    if(n>5)L=arm(Object.assign({},show,{f:fingersFor(n-5)}));
    return {R,L,head,lean,ramp,label:String(n),count:n};}
  switch(e){
    case 'yes':R=arm({sx:-1.35,sz:0.3,el:1.45,f:[0,1,1,1,1]});head.pitch=0.25*w;break;           // 👍 thumb up, nod
    case 'no':R=arm({sx:-0.55,sz:0.35,el:0.05,wy:0,f:[0,1,1,1,1],thumbDown:true});head.yaw=0.35*w;break; // 👎 thumb down, shake
    case 'you':R=arm({sx:-1.55,sz:0.05,el:0.05,f:[1,0,1,1,1],aim:'target'});break;               // 🫵 point at someone
    case 'wait':R=arm({sx:-0.2,sz:-0.45,el:2.45,f:[1,0,1,1,1]});head.pitch=-0.1;break;            // 🤫 finger on lips
    case 'again':R=arm({sx:-1.5+0.35*Math.sin(t*8),sz:0.3+0.35*Math.cos(t*8),el:0.35,f:[1,0,1,1,1]});break; // 🔄 circling
    case 'what':R=arm({sx:-2.3,sz:0.9,el:2.2,f:[1,0.3+0.5*Math.abs(w),0.3+0.5*Math.abs(w),1,1]});head.roll=0.3;head.pitch=0.1;break; // 🤔 scratch head
    case 'rude':R=arm({sx:-1.4,sz:0.3,el:1.45,f:[1,1,0,1,1]});break;                               // 🖕
    case 'wave':R=arm({sx:-2.5,sz:0.6,el:0.9,f:OPEN,wz:0.5*w});break;                              // 👋
    case 'up':R=arm(Object.assign({},up,{f:[1,0,1,1,1]}));head.pitch=0.35;break;                   // ⬆️
    case 'down':R=arm({sx:-0.25,sz:0.15,el:0,f:[1,0,1,1,1]});head.pitch=-0.35;break;                // ⬇️
    case 'left':L=arm({sx:-0.2,sz:1.5,el:0,f:[1,0,1,1,1]});head.yaw=0.6;break;                    // ⬅️ own left arm out
    case 'right':R=arm({sx:-0.2,sz:1.5,el:0,f:[1,0,1,1,1]});head.yaw=-0.6;break;                  // ➡️ own right arm out
    case 'banana':{const k=Math.min(1,t/0.55);R=arm({sx:0.9-3.3*Math.pow(k,3),sz:0.25,el:1.2*(1-k),f:FIST,hold:t<0.5?'banana':null});lean=0.25*k;break;} // 🍌 wind-up + throw
    case 'slap':{const k=Math.min(1,t/0.4);R=arm({sx:-1.4,sz:1.6-2.4*Math.pow(k,2),el:0.15,f:OPEN});lean=0.2;break;} // 🖐️ swing
    default:return null;
  }
  return {R,L,head,lean,ramp,label:null};
}
// how many fingers a hand pose shows straight (curl < 0.3)
const extended=f=>f.filter(c=>c<0.3).length;
// shoulder angles that point a -Y arm along direction d=[x,y,z] (unit) in the monkey's frame
function aimArm(d){const l=Math.hypot(d[0],d[1],d[2])||1;const x=d[0]/l,y=d[1]/l,z=d[2]/l;
  const sz=Math.asin(Math.max(-1,Math.min(1,x)));const sx=Math.atan2(-z,-y);return {sx,sz};}
function armDir(sx,sz){const sp=Math.sin(sz),cp=Math.cos(sz);return [sp,-cp*Math.cos(sx),-cp*Math.sin(sx)];}
const API={gesturePose,extended,fingersFor,aimArm,armDir,REST,DUR};
if(typeof module!=='undefined')module.exports=API;else root.Gest=API;
})(typeof window!=='undefined'?window:globalThis);
