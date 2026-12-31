/* Original square-grid placement puzzle; deterministic batches, line clears and challenges. */
(function(root){
'use strict';
const shapes=[
 [[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],
 [[0,0],[1,0],[0,1]],[[0,0],[0,1],[1,1]],[[0,0],[1,0],[1,1]],[[0,1],[1,0],[1,1]],
 [[0,0],[0,1],[1,0],[1,1]],[[0,0],[0,1],[0,2],[1,0]],[[0,0],[1,0],[2,0],[2,1]],
 [[0,0],[0,1],[0,2],[1,1]],[[0,1],[1,0],[1,1],[2,1]],[[0,0],[0,1],[1,1],[1,2]],
 [[0,0],[1,0],[1,1],[2,1]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]],
 [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]],[[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]],
 [[0,0],[0,1],[0,2],[0,3],[0,4]],[[0,0],[1,0],[2,0],[3,0],[4,0]],
 [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]]
],sizes=[6,8,10],modes=['classic','mission','ice','race'];
function step(seed){let s=seed>>>0||1;s^=s<<13;s^=s>>>17;s^=s<<5;return s>>>0}
const levels=['easy','normal','hard','master'];
const levelOf=s=>levels.includes(s.difficulty)?s.difficulty:'normal';
const canRotate=s=>s.n===6||['easy','normal'].includes(levelOf(s));
function clearedBoard(s,p,r,c){
 let pos=cells(s,p,r,c);if(!pos)return null;
 const board=s.board.slice(),n=s.n;pos.forEach(i=>board[i]=p.color);
 let clear=new Set(),lines=0;
 for(let a=0;a<n;a++){
  let row=true,col=true;
  for(let j=0;j<n;j++){if(!board[a*n+j])row=false;if(!board[j*n+a])col=false}
  if(row){lines++;for(let j=0;j<n;j++)clear.add(a*n+j)}
  if(col){lines++;for(let j=0;j<n;j++)clear.add(j*n+a)}
 }
 clear.forEach(i=>board[i]=0);
 return {board,clear,lines,pos}
}
function orientations(s,p){
 let out=[],seen=new Set(),q=p;
 for(let k=0;k<(canRotate(s)?4:1);k++){let key=q.shape.map(v=>v.join(',')).sort().join(';');if(!seen.has(key)){out.push({piece:q,rotation:k});seen.add(key)}q=rotatePiece(q)}
 return out
}
function placements(s,p){
 const out=[];
 for(const o of orientations(s,p))for(let r=0;r<s.n;r++)for(let c=0;c<s.n;c++){
  let next=clearedBoard(s,o.piece,r,c);if(next)out.push({...o,r,c,next})
 }
 return out
}
function placementValue(s,x){
 // Encourage line completion and compact placements, without changing the game board.
 let b=x.next.board,n=s.n,adj=0,maxRun=0;
 for(let i of x.next.pos){let r=Math.floor(i/n),c=i%n;for(const [dr,dc] of [[0,1],[0,-1],[1,0],[-1,0]]){let rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=n||cc>=n||s.board[rr*n+cc])adj++}}
 for(let a=0;a<n;a++){let row=0,col=0;for(let j=0;j<n;j++){row+=!!b[a*n+j];col+=!!b[j*n+a]}maxRun=Math.max(maxRun,row,col)}
 return x.next.clear.size*12+adj*1.4+maxRun*.5
}
function batch(s,slots=[0,1,2],rescue=false){
 let x=s.seed,level=levelOf(s),limit=s.n===6?15:s.n===8?21:shapes.length;
 const random=()=>{x=step(x);return x/4294967296};
 const make=i=>({shape:shapes[i].map(v=>v.slice()),color:1+Math.floor(random()*6)});
 let items=slots.length===3?[null,null,null]:s.pieces.slice(),sim={...s,board:s.board.slice()};
 let adaptive=s.mode!=='race'&&(rescue||level==='easy'||level==='normal');
 for(let j=0;j<slots.length;j++){
  let slot=slots[j],ids=Array.from({length:limit},(_,i)=>i);
  let max=level==='easy'?4:level==='normal'?6:9;
  if(level!=='master'){ids=ids.filter(i=>shapes[i].length<=max);if(j===0&&level!=='hard')ids=ids.filter(i=>shapes[i].length<=(level==='easy'?2:3))}
  let choice;
  if(adaptive){
   // Construct a legal three-piece sequence on a private simulated board; use small fallback pieces on crowded boards.
   const pool=[...ids];
   while(pool.length){
    let idx=Math.floor(random()*pool.length),id=pool.splice(idx,1)[0],piece=make(id),options=placements(sim,piece);
    if(!options.length)continue;
    options.sort((a,b)=>placementValue(sim,b)-placementValue(sim,a));
    const best=options[Math.floor(random()*Math.min(options.length,4))];
    choice=piece;sim={...sim,board:best.next.board};break
   }
   if(!choice){let piece=make(0),fit=placements(sim,piece)[0];choice=piece;if(fit)sim={...sim,board:fit.next.board}}
  }else{
   if(level==='master'&&s.n===6&&j===0)ids=ids.filter(i=>i<9);
   choice=make(ids[Math.floor(random()*ids.length)])
  }
  items[slot]=choice
 }
 return {pieces:items,seed:x}
}
function rotatePiece(piece){if(!piece)return null;let pts=piece.shape.map(([r,c])=>[c,-r]),mr=Math.min(...pts.map(x=>x[0])),mc=Math.min(...pts.map(x=>x[1]));return {...piece,shape:pts.map(([r,c])=>[r-mr,c-mc])}}
function cells(s,p,r,c){if(!p||!Number.isInteger(r)||!Number.isInteger(c))return null;let positions=[];for(const [dr,dc] of p.shape){let rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=s.n||cc>=s.n||s.board[rr*s.n+cc])return null;positions.push(rr*s.n+cc)}return positions}
function canFit(s,p){if(!p)return false;let q=p;for(let k=0;k<(canRotate(s)?4:1);k++){for(let r=0;r<s.n;r++)for(let c=0;c<s.n;c++)if(cells(s,q,r,c))return true;q=rotatePiece(q)}return false}
function state(n,mode,seed=(Date.now()^Math.floor(Math.random()*2147483647))>>>0,difficulty='normal'){
 if(!sizes.includes(n)||!modes.includes(mode))throw Error('Invalid blocks configuration');
 let s={n,mode,difficulty:levels.includes(difficulty)?difficulty:'normal',swaps:mode==='race'?0:2,initialSeed:seed||1,seed:seed||1,board:Array(n*n).fill(0),ice:[],pieces:[],score:0,combo:0,lines:0,moves:0,status:'playing',target:n===6?200:n===8?350:500,lastCleared:[],lastGain:0};
 if(mode==='ice'){let x=seed||1;while(s.ice.length<n){x=step(x);let i=x%(n*n);if(!s.ice.includes(i))s.ice.push(i)}}
 return {...s,...batch(s)}
}
function legal(s,p,r,c){return s.status==='playing'&&Number.isInteger(p)&&p>=0&&p<3&&!!cells(s,s.pieces[p],r,c)}
function place(s,p,r,c){
 if(!legal(s,p,r,c))return null;
 const {board:b,clear,lines,pos:positions}=clearedBoard(s,s.pieces[p],r,c);
 let pieces=s.pieces.slice();pieces[p]=null;
 let combo=lines?s.combo+1:0,gain=positions.length+clear.size*10+Math.max(0,lines-1)*30+Math.max(0,combo-1)*15;
 if(clear.size&&b.every(x=>!x))gain+=80;
 let out={...s,board:b,pieces,ice:s.ice.filter(i=>!clear.has(i)),combo,score:s.score+gain,lines:s.lines+lines,moves:s.moves+1,lastCleared:[...clear],lastGain:gain};
 if(out.mode==='mission'&&out.score>=out.target||out.mode==='ice'&&!out.ice.length)out.status='won';
 else{if(out.pieces.every(x=>!x))out={...out,...batch(out)};if(!out.pieces.some(x=>canFit(out,x)))out.status=out.mode==='race'?'over':'stuck'}
 return out
}
function rotate(s,i){if(s.status!=='playing'||!canRotate(s)||!s.pieces[i])return null;let p=s.pieces.slice();p[i]=rotatePiece(p[i]);return {...s,pieces:p,lastCleared:[]}}
function replace(s){
 if(s.mode==='race'||!['playing','stuck'].includes(s.status)||!(s.swaps>0))return null;
 const slots=s.pieces.flatMap((p,i)=>p?[i]:[]);if(!slots.length)return null;
 const out={...s,...batch(s,slots,true),swaps:s.swaps-1,status:'playing',lastCleared:[],lastGain:0};
 if(!out.pieces.some(p=>canFit(out,p)))out.status='stuck';
 return out
}
function hint(s){
 if(s.mode==='race'||s.status!=='playing')return null;
 let best=null,value=-Infinity;
 s.pieces.forEach((piece,i)=>{if(!piece)return;for(const x of placements(s,piece)){
  const v=placementValue(s,x);
  if(v>value){value=v;best={index:i,row:x.r,col:x.c,rotation:x.rotation,cells:x.next.pos}}
 }});
 return best
}
root.BlockRules={shapes,sizes,modes,levels,levelOf,state,cells,legal,place,rotate,rotatePiece,canFit,canRotate,replace,hint};
})(typeof self!=='undefined'?self:globalThis);
