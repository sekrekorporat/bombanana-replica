// Independent "team" solver for tests: uses ONLY the manual tables (S.rules) + what Blind/Deaf can see on the module,
// written separately from modules.js so the unit + e2e tests check the game against the spec, not against itself.
(function(root){
const DIRS={up:[0,-1,1],right:[1,0,2],down:[0,1,4],left:[-1,0,8]};
function mazePath(cells,from,to){
  const prev={[from]:null},q=[from];
  while(q.length){const c=q.shift();if(c===to)break;for(const d in DIRS){const [dx,dy,bit]=DIRS[d];if(cells[c]&bit){const n=c+dx+dy*6;if(!(n in prev)){prev[n]=[c,d];q.push(n);}}}}
  if(!(to in prev))return null;const path=[];let c=to;while(prev[c]){path.unshift(prev[c][1]);c=prev[c][0];}return path;
}
function switchOk(c,nums,lights,i){
  const n=nums[i],under=col=>nums[lights.indexOf(col)];
  return c.k==='odd'?n%2===1:c.k==='even'?n%2===0:c.k==='in'?c.l.includes(n):c.k==='gt5'?n>5:c.k==='lt5'?n<5:c.k==='gtL'?n>under(c.c):c.k==='ltL'?n<under(c.c):false;
}
// returns the list of [action, arg] that solves module m from its current state
function solve(m,S){
  const R=S.rules,A=[];
  switch(m.type){
    case 'cable':{const c=R.cable[m.cables.length][m.light];A.push(['cut',m.cables.indexOf(c)]);break;}
    case 'calculator':{const sum=m.a+m.b;if(m.stage===1)for(const ch of String(sum))A.push(['key',m.keys.indexOf(+ch)]);
      A.push(['key',m.keys.indexOf(R.calculator[sum%2?'odd':'even'][m.light])]);break;}
    case 'direction':for(let k=m.round;k<4;k++)A.push(['arrow',R.direction[m.nums[k]][m.lights[k]]]);break;
    case 'colorslider':m.cols.forEach((c,i)=>{if(m.pos[i]==='mid')A.push([R.colorslider[c],i]);});break;
    case 'soundboard':for(let st=m.stage;st<2;st++){const s=m.snd[st];const pat=R.soundboard[m.nums[s]][m.cols[s]];pat.forEach((x,i)=>{if(x&&!(st===m.stage&&m.pressed[i]))A.push(['press',i]);});}break;
    case 'symbol':for(let k=m.stage;k<4;k++)A.push(['press',m.btns.indexOf(R.symbol[m.syms[m.snd[k]]][k])]);break;
    case 'piano':for(let k=m.stage;k<4;k++){const notes=R.piano[m.nums[k]][m.lights[k]];notes.slice(k===m.stage?m.input:0).forEach(n=>A.push(['key',m.orders[k].indexOf(n)]));}break;
    case 'monkey':{const ans=[0,1,2,3].map(k=>R.monkey[k+1][m.cols[m.hot[k]]]);
      for(let st=m.stage;st<4;st++)for(let i=(st===m.stage?m.input:0);i<=st;i++)A.push(['press',m.cols.indexOf(ans[i])]);break;}
    case 'morse':for(let i=0;i<4;i++)for(let k=0;k<(m.target[i]-m.cur[i]+10)%10;k++)A.push(['inc',i]);A.push(['enter',0]);break;
    case 'maze':for(const d of mazePath(R.maze.mazes[m.mz],m.me,m.goal))A.push(['move',d]);break;
    case 'switch':{const T=R.switch.tables.find(t=>t.seq.join()===m.lights.join());
      for(let i=0;i<4;i++){const col=T.cols[i];let want=col.other;for(const row of col.rows)if(switchOk(row.c,m.nums,m.lights,i)){want=row.d;break;}if(m.st[i]!==want)A.push(['flip',i]);}
      A.push(['enter',0]);break;}
    case 'buttons':for(let i=0;i<4;i++)for(let k=0;k<(R.buttons[m.lamps[i]]-m.vals[i]+10)%10;k++)A.push(['press',i]);break;
    case 'hotbuttons':for(let k=m.stage;k<4;k++)A.push(['press',m.cols[k].indexOf(R.hotbuttons[m.digits[k]][m.cols[k][m.hots[k]]])]);break;
    case 'rotation':{const AR=['up','right','down','left'];const dirs=m.dirs.slice();for(let st=m.stage;st<2;st++){for(let i=0;i<2;i++){const want=R.rotation[m.nums[st][i]][m.lamps[st]];for(let k=0;k<(AR.indexOf(want)-AR.indexOf(dirs[i])+4)%4;k++)A.push(['turn',i]);dirs[i]=want;}A.push(['enter',0]);}break;}
    case 'lock':for(let i=0;i<4;i++)for(let k=0;k<(R.lock[m.syms[i]][m.lamps[i]]-m.vals[i]+9)%9;k++)A.push(['inc',i]);A.push(['enter',0]);break;
  }
  return A;
}
const api={solve,mazePath};
if(typeof module!=='undefined')module.exports=api;else root.Solver=api;
})(this);
