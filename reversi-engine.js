/* Forest Reversi — isolated, pure rules, four board sizes and four variants.
   Board: 0 empty, 1 dark/sun, 2 light/moon, -1 obstacle. Stars are separate. */
(function(root){
'use strict';
const SIZES=[4,6,8,10],MODES=['classic','rocks','stars','reverse'],LEVELS=['easy','normal','hard','master'];
const BONUS=3,other=p=>3-p;
const DIRS=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],RAYS={};
for(const n of SIZES) RAYS[n]=Array.from({length:n*n},(_,i)=>DIRS.map(([dr,dc])=>{
 let r=(i/n|0)+dr,c=i%n+dc,a=[];while(r>=0&&r<n&&c>=0&&c<n){a.push(r*n+c);r+=dr;c+=dc}return a
}));
function flips(b,n,at,p){
 if(b[at]!==0||!RAYS[n]?.[at])return [];
 const out=[],opp=other(p);
 for(const ray of RAYS[n][at]){
  let count=0;for(const k of ray){if(b[k]===opp){count++;continue}if(b[k]===p&&count)for(let j=0;j<count;j++)out.push(ray[j]);break}
 }
 return out;
}
function moves(b,n,p){
 let a=[];for(let i=0;i<b.length;i++)if(b[i]===0){let f=flips(b,n,i,p);if(f.length)a.push({at:i,flips:f})}return a;
}
function shuffle(a,rng){for(let i=a.length-1;i>0;i--){let j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[a[i],a[j]]=[a[j],a[i]]}return a}
function newGame(n=6,mode='classic',rng=Math.random){
 if(!SIZES.includes(n)||!MODES.includes(mode))throw Error('Unknown Reversi configuration');
 let b=Array(n*n).fill(0),m=n/2-1;
 b[m*n+m]=b[(m+1)*n+m+1]=2;b[m*n+m+1]=b[(m+1)*n+m]=1;
 let stars=[],reserved=new Set([...moves(b,n,1),...moves(b,n,2)].map(x=>x.at)),pairs=[];
 for(let i=0;i<b.length/2;i++){let j=b.length-1-i;if(b[i]===0&&b[j]===0&&!reserved.has(i)&&!reserved.has(j))pairs.push([i,j])}
 shuffle(pairs,rng);
 if(mode==='rocks'){
  let count=Math.max(1,n/2-1);
  for(const [i,j] of pairs.slice(0,count)){b[i]=b[j]=-1}
 }else if(mode==='stars'){
  let nonCorner=Array.from({length:b.length/2},(_,i)=>[i,b.length-1-i]).filter(([i,j])=>b[i]===0&&b[j]===0&&i!==0&&i!==n-1);
  stars=shuffle(nonCorner,rng).slice(0,n/2).flat().sort((a,b)=>a-b)
 }
 return {n,mode,board:b,stars,turn:1,moves:0,last:null,passed:0,winner:0};
}
function counts(s){
 let pieces=[0,0,0],stars=[0,0,0];for(let p of s.board)if(p>0)pieces[p]++;
 for(let i of s.stars){let p=s.board[i];if(p>0)stars[p]++}
 return {pieces,stars,score:[0,pieces[1]+BONUS*stars[1],pieces[2]+BONUS*stars[2]]};
}
function result(s){const {score,pieces}=counts(s),a=s.mode==='reverse'?pieces:score;if(a[1]===a[2])return 3;return s.mode==='reverse'?(a[1]<a[2]?1:2):(a[1]>a[2]?1:2)}
function advance(s,m,known=false){
 const p=s.turn,b=s.board.slice(),f=m.flips;b[m.at]=p;for(let i of f)b[i]=p;
 let next={...s,board:b,turn:other(p),moves:s.moves+1,last:{at:m.at,flips:f.slice(),player:p},passed:0,winner:0};
 if(moves(b,s.n,next.turn).length)return next;
 if(moves(b,s.n,p).length){next.passed=next.turn;next.turn=p;return next}
 next.winner=result(next);return next;
}
function apply(s,at){
 if(!s||s.winner||!Number.isInteger(at)||at<0||at>=s.board.length)return null;
 let f=flips(s.board,s.n,at,s.turn);return f.length?advance(s,{at,flips:f}):null;
}
function valid(s){
 if(!s||!SIZES.includes(s.n)||!MODES.includes(s.mode)||!Array.isArray(s.board)||s.board.length!==s.n*s.n||!s.board.every(x=>[-1,0,1,2].includes(x))||!Array.isArray(s.stars)||![1,2].includes(s.turn)||![0,1,2,3].includes(s.winner)||![0,1,2].includes(s.passed)||!Number.isInteger(s.moves)||s.moves<0)return false;
 let b=s.board,n=s.n,occupied=b.filter(x=>x>0).length,rocks=b.filter(x=>x===-1).length;
 if(occupied!==4+s.moves||rocks!==(s.mode==='rocks'?2*Math.max(1,n/2-1):0))return false;
 if(s.mode==='rocks'&&b.some((x,i)=>x===-1&&b[b.length-1-i]!==-1))return false;
 if(s.stars.length!==(s.mode==='stars'?n:0)||new Set(s.stars).size!==s.stars.length||!s.stars.every(i=>Number.isInteger(i)&&i>=0&&i<b.length&&s.stars.includes(b.length-1-i)))return false;
 if(s.moves===0){if(s.last!==null||s.passed||s.winner||s.turn!==1)return false;const m=n/2-1;if(b[m*n+m]!==2||b[(m+1)*n+m+1]!==2||b[m*n+m+1]!==1||b[(m+1)*n+m]!==1)return false}
 else{let l=s.last;if(!l||!Number.isInteger(l.at)||![1,2].includes(l.player)||b[l.at]!==l.player||!Array.isArray(l.flips)||!l.flips.length||new Set(l.flips).size!==l.flips.length||!l.flips.every(i=>Number.isInteger(i)&&i!==l.at&&b[i]===l.player))return false;
 if(s.passed?(s.passed!==other(l.player)||s.turn!==l.player):s.turn!==other(l.player))return false;
 }
 let playable=moves(b,n,s.turn).length;
 if(s.winner)return !s.passed&&!playable&&!moves(b,n,other(s.turn)).length&&result(s)===s.winner;
 return playable>0&&(!s.passed||moves(b,n,s.passed).length===0);
}
function positional(s,i){
 const n=s.n,r=i/n|0,c=i%n,edgeR=r===0||r===n-1,edgeC=c===0||c===n-1;
 if(edgeR&&edgeC)return 19;
 if((r<=1||r>=n-2)&&(c<=1||c>=n-2)){
  const corner=(r<=1?0:n-1)*n+(c<=1?0:n-1);
  if(s.board[corner]===0)return (edgeR||edgeC)?-5:-9;
 }
 return edgeR||edgeC?3:0;
}
function evaluate(s,p){
 if(s.winner)return s.winner===3?0:s.winner===p?10000:-10000;
 const q=other(p),reverse=s.mode==='reverse',sign=reverse?-1:1,bl=s.board,n=s.n;
 let piece=0,pos=0,front=0,empty=0;
 for(let i=0;i<bl.length;i++){
  const v=bl[i];if(v===0){empty++;continue}if(v<0)continue;
  let z=v===p?1:-1;piece+=z;pos+=z*positional(s,i);
  if(RAYS[n][i].some(ray=>ray[0]!==undefined&&bl[ray[0]]===0))front+=z;
 }
 let mf=moves(bl,n,p).length-moves(bl,n,q).length;
 let star=0;for(let i of s.stars)star+=bl[i]===p?1:bl[i]===q?-1:0;
 const weight=empty<=Math.max(4,n-1)?4:empty<=n*n*.3?1.5:.25;
 return sign*(piece*weight+pos*.9)+mf*(reverse?1.7:4)-front*(reverse?-0.5:1.6)+star*(empty<=n?BONUS*4:5);
}
function orderScore(s,m){
 let sign=s.mode==='reverse'?-1:1;
 return sign*(positional(s,m.at)*2+m.flips.length*.15)+(s.stars.includes(m.at)?8:0);
}
function chooseAI(s,level='normal',rng=Math.random,opts={}){
 if(s.winner)return null;
 let legal=moves(s.board,s.n,s.turn);if(!legal.length)return null;if(legal.length===1)return legal[0].at;
 const p=s.turn,n=s.n,random=()=>legal[Math.min(legal.length-1,Math.max(0,Math.floor(rng()*legal.length)))].at;
 if(!LEVELS.includes(level))level='normal';
 if(level==='easy'&&rng()<.54)return random();
 let ranked=legal.map(m=>({m,v:evaluate(advance(s,m),p),j:rng()})).sort((a,b)=>b.v-a.v||a.j-b.j);
 if(level==='easy')return ranked[Math.min(ranked.length-1,Math.floor(rng()*Math.min(4,ranked.length)))].m.at;
 const pick=(a,spread)=>a[Math.min(a.length-1,Math.floor(rng()*Math.min(spread,a.length)))].m.at;
 if(level==='normal'){
  if(rng()<.17)return random();
  return rng()<.37?pick(ranked,3):ranked[0].m.at;
 }
 let empty=s.board.filter(x=>x===0).length;
 const maxDepth=level==='hard'?(n<=6?3:2):Math.min(empty,empty<=10?Math.max(4,empty):n<=6?5:n<=8?4:3);
 const cap=opts.nodes??(level==='hard'?4200:18000),end=Date.now()+(opts.ms??(level==='hard'?400:850));
 let nodes=0,cut=false;
 function search(t,depth,alpha,beta){
  if(++nodes>cap||((nodes&63)===0&&Date.now()>end)){cut=true;return 0}
  if(depth<=0||t.winner)return evaluate(t,p);
  let maximize=t.turn===p,list=moves(t.board,n,t.turn).sort((a,b)=>orderScore(t,b)-orderScore(t,a));
  let v=maximize?-Infinity:Infinity;
  for(let m of list){
   let x=search(advance(t,m),depth-1,alpha,beta);if(cut)return 0;
   if(maximize){v=Math.max(v,x);alpha=Math.max(alpha,v)}else{v=Math.min(v,x);beta=Math.min(beta,v)}
   if(alpha>=beta)break;
  }
  return Number.isFinite(v)?v:evaluate(t,p);
 }
 for(let d=2;d<=maxDepth;d++){
  let updated=[];for(let r of ranked){const v=search(advance(s,r.m),d-1,-Infinity,Infinity);if(cut)break;updated.push({...r,v})}
  if(cut)break;ranked=updated.sort((a,b)=>b.v-a.v||a.j-b.j);
 }
 if(level==='hard'&&rng()<.13){
  const reasonable=ranked.filter(a=>a.v>=ranked[0].v-11&&a.v>-9000);
  return pick(reasonable.length?reasonable:ranked,2)
 }
 return ranked[0].m.at;
}
root.ReversiRules={SIZES,MODES,LEVELS,BONUS,newGame,moves,flips,apply,counts,result,valid,chooseAI};
})(typeof self!=='undefined'?self:globalThis);
