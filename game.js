// Original abstract-game rules and offline opponents.
(function(root){
const copy=s=>JSON.parse(JSON.stringify(s));
const MODES={g9:{type:'gomoku',n:9,k:5},g13:{type:'gomoku',n:13,k:5},g15:{type:'gomoku',n:15,k:5},c3:{type:'classic',n:3,k:3},c4:{type:'classic',n:4,k:3},c5:{type:'classic',n:5,k:4},s3:{type:'stack',n:3,k:3,sizes:3,supply:2},s4:{type:'stack',n:4,k:4,sizes:4,supply:3},s5:{type:'stack',n:5,k:4,sizes:4,supply:4},u9:{type:'ultimate',n:9,k:3}};
const other=p=>3-p;
const range=n=>Array.from({length:n},(_,i)=>i);
function newGame(mode){let c=MODES[mode];return {mode,...c,board:c.type==='stack'?Array.from({length:c.n*c.n},()=>[]):Array(c.n*c.n).fill(0),turn:1,stock:c.type==='stack'?[null,Array(c.sizes+1).fill(c.supply),Array(c.sizes+1).fill(c.supply)]:null,major:c.type==='ultimate'?Array(9).fill(0):null,target:null,last:null,winner:0,line:[],moves:0,reason:'',seen:{}}}
function top(s,i){let a=s.board[i];return a[a.length-1]||null}
function owner(s,i){return s.type==='stack'?(top(s,i)?.p||0):s.board[i]}
const dirs=[[1,0],[0,1],[1,1],[1,-1]];
const cache={};
function windows(n,k){let key=n+':'+k;if(cache[key])return cache[key];let a=[];for(let r=0;r<n;r++)for(let c=0;c<n;c++)for(let [dr,dc] of dirs){let rr=r+dr*(k-1),cc=c+dc*(k-1);if(rr>=0&&rr<n&&cc>=0&&cc<n)a.push(range(k).map(j=>(r+dr*j)*n+c+dc*j))}return cache[key]=a}
function wins(b,n,k,p){return windows(n,k).find(w=>w.every(i=>b[i]===p))||null}
function subIndex(m,i){return (Math.floor(m/3)*3+Math.floor(i/3))*9+(m%3)*3+i%3}
function majorOf(i){return Math.floor(Math.floor(i/9)/3)*3+Math.floor((i%9)/3)}
function localOf(i){return (Math.floor(i/9)%3)*3+(i%3)%3}
function mini(s,m){return range(9).map(i=>s.board[subIndex(m,i)])}
function hash(s){return s.turn+'|'+s.board.map(x=>x.map(t=>t.p+''+t.z).join('.')).join(',')+'|'+s.stock[1].join(',')+'|'+s.stock[2].join(',')}
function legal(s,m,p=s.turn){
 if(s.winner||!m||!Number.isInteger(m.to)||m.to<0||m.to>=s.board.length)return false;
 if(s.type==='gomoku'||s.type==='classic')return s.board[m.to]===0;
 if(s.type==='ultimate')return s.board[m.to]===0&&s.major[majorOf(m.to)]===0&&(s.target===null||majorOf(m.to)===s.target);
 let z=m.z;
 if(m.from!==undefined&&m.from!==null){if(m.from===m.to||!Number.isInteger(m.from)||m.from<0||m.from>=s.board.length)return false;let t=top(s,m.from);if(!t||t.p!==p)return false;z=t.z}
 else if(!Number.isInteger(z)||z<1||z>s.sizes||s.stock[p][z]<=0)return false;
 return !top(s,m.to)||top(s,m.to).z<z;
}
function moves(s,p=s.turn,near=true){if(s.winner)return [];let a=[];
 if(s.type==='classic')return s.board.flatMap((v,i)=>v===0?[{to:i}]:[]);
 if(s.type==='gomoku'){
  if(!near)return s.board.flatMap((v,i)=>v===0?[{to:i}]:[]);
  let occupied=s.board.flatMap((v,i)=>v?[i]:[]);if(!occupied.length)return [{to:Math.floor(s.n*s.n/2)}];
  let ix=new Set();for(const i of occupied){let r=Math.floor(i/s.n),c=i%s.n;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){let rr=r+dr,cc=c+dc,ii=rr*s.n+cc;if(rr>=0&&cc>=0&&rr<s.n&&cc<s.n&&!s.board[ii])ix.add(ii)}}return [...ix].map(to=>({to}));
 }
 if(s.type==='ultimate'){for(let i=0;i<s.board.length;i++)if(legal(s,{to:i},p))a.push({to:i});return a;}
 for(let z=1;z<=s.sizes;z++)if(s.stock[p][z]>0)for(let to=0;to<s.board.length;to++)if(legal(s,{to,z},p))a.push({to,z});
 for(let from=0;from<s.board.length;from++)if(top(s,from)?.p===p)for(let to=0;to<s.board.length;to++)if(legal(s,{to,from},p))a.push({to,from});
 return a;
}
function result(s,p,line,reason=''){s.winner=p;s.line=line||[];s.reason=reason;}
function apply(old,m,simulate=false){
 if(!legal(old,m))return null;
 // Simulation avoids history cloning; actual moves retain repetition history.
 let s={...old,board:old.type==='stack'?old.board.map(a=>a.slice()):old.board.slice(),stock:old.stock?old.stock.map(a=>a&&a.slice()):null,major:old.major?.slice()||null,seen:simulate?{}:{...old.seen},line:[],winner:0,reason:'',moves:old.moves+1,last:{...m}};
 let p=old.turn,q=other(p);
 if(s.type==='stack'){
  let t;if(m.from!==undefined&&m.from!==null)t=s.board[m.from].pop();else{t={p,z:m.z};s.stock[p][m.z]--}
  s.board[m.to].push(t);
  let b=s.board.map((_,i)=>owner(s,i));let loss=wins(b,s.n,s.k,q),win=wins(b,s.n,s.k,p);
  // A revealed enemy line takes precedence; every legal move is a single atomic action.
  if(loss)result(s,q,loss,'revealed');else if(win)result(s,p,win);
 }else if(s.type==='gomoku'||s.type==='classic'){
  s.board[m.to]=p;let line=wins(s.board,s.n,s.k,p);if(line)result(s,p,line);else if(s.board.every(Boolean))result(s,3,[]);
 }else{
  s.board[m.to]=p;let m0=majorOf(m.to),b=mini(s,m0),w=wins(b,3,3,p);
  if(w)s.major[m0]=p;else if(b.every(Boolean))s.major[m0]=3;
  let line=wins(s.major,3,3,p);if(line)result(s,p,line);
  else if(s.major.every(Boolean))result(s,3,[]);
  s.target=s.major[localOf(m.to)]===0?localOf(m.to):null;
 }
 s.turn=q;
 if(s.type==='stack'&&!s.winner&&!simulate){let key=hash(s);s.seen[key]=(s.seen[key]||0)+1;if(s.seen[key]>=3||s.moves>=140)result(s,3,[],'repeat');else if(!moves(s,q).length)result(s,p,[],'noMoves')}
 return s;
}
function scoreLines(b,n,k,p){let score=0;let weights=k===5?[0,2,15,130,6500,1000000]:k===4?[0,3,25,1600,1000000]:[0,4,140,1000000];let q=other(p);for(let w of windows(n,k)){let mine=0,theirs=0,blocked=false;for(let i of w){let x=b[i];if(x===p)mine++;else if(x===q)theirs++;else if(x===3)blocked=true}if(blocked)continue;if(mine&&!theirs)score+=weights[mine];if(theirs&&!mine)score-=weights[theirs]*1.08}return score}
function evaluation(s,p){
 if(s.winner)return s.winner===3?0:s.winner===p?10000000:-10000000;
 let q=other(p),score=0;
 if(s.type==='ultimate'){
  score=scoreLines(s.major,3,3,p)*95;
  for(let m=0;m<9;m++){if(s.major[m]===p)score+=600;else if(s.major[m]===q)score-=600;else if(!s.major[m]){let b=mini(s,m);score+=scoreLines(b,3,3,p)+(b[4]===p?8:b[4]===q?-8:0)}}return score;
 }
 let b=s.type==='stack'?s.board.map((_,i)=>owner(s,i)):s.board;
 score=scoreLines(b,s.n,s.k,p);
 let cen=(s.n-1)/2;
 for(let i=0;i<b.length;i++)if(b[i]){let prox=s.n-Math.abs(Math.floor(i/s.n)-cen)-Math.abs(i%s.n-cen);score+=(b[i]===p?1:-1)*prox*.45;if(s.type==='stack'){let t=top(s,i);score+=(t.p===p?1:-1)*(t.z*2.3+(s.board[i].length>1?1:0))}}
 if(s.type==='stack')for(let z=1;z<=s.sizes;z++)score+=(s.stock[p][z]-s.stock[q][z])*z*.75;
 return score;
}
// Exact, memoized full-game search for classic 3×3 expert play.
function exactClassic(s){
 let p=s.turn,memo=new Map();
 function minimax(b,turn){
  let key=b.join('')+'|'+turn;if(memo.has(key))return memo.get(key);
  let left=b.filter(v=>v===0).length;
  if(wins(b,3,3,p))return 10+left;
  if(wins(b,3,3,other(p)))return -10-left;
  if(!left)return 0;
  let best=turn===p?-Infinity:Infinity;
  for(let i=0;i<9;i++)if(!b[i]){b[i]=turn;let v=minimax(b,other(turn));b[i]=0;best=turn===p?Math.max(best,v):Math.min(best,v)}
  memo.set(key,best);return best;
 }
 let best=-Infinity,choice=null,b=s.board.slice();
 for(let i of [4,0,2,6,8,1,3,5,7])if(!b[i]){b[i]=p;let v=minimax(b,other(p));b[i]=0;if(v>best){best=v;choice={to:i}}}
 return choice;
}
function rank(s,p,list){return list.map(m=>{let t=apply(s,m,true);return {m,t,v:evaluation(t,p)}}).sort((a,b)=>b.v-a.v)}
function chooseAI(s,difficulty='normal',rng=Math.random){
 let p=s.turn,all=moves(s,p);if(!all.length)return null;if(all.length===1)return all[0];
 if(s.type==='classic'&&s.n===3&&difficulty==='master')return exactClassic(s);
 let ranked=rank(s,p,all),immediate=ranked.filter(x=>x.t.winner===p);
 if(difficulty==='easy'||difficulty==='normal'){
  const bear=difficulty==='normal',q=other(p);
  if(immediate.length&&(immediate.length===ranked.length||rng()<(bear?.96:.88)))return immediate[0].m;
  let candidates=ranked.filter(x=>x.t.winner!==p&&x.t.winner!==q);
  if(!candidates.length)candidates=ranked;
  let pool=candidates.slice(0,bear?12:10);
  if(s.type==='gomoku'||s.type==='classic'){
   const enemy={...s,turn:q};
   for(const m of moves(enemy))if(apply(enemy,m,true)?.winner===q){
    const x=candidates.find(x=>x.m.to===m.to);if(x&&!pool.includes(x))pool.push(x)
   }
  }
  const safe=pool.filter(x=>x.t.winner||!moves(x.t).some(m=>apply(x.t,m,true)?.winner===q));
  const risky=pool.filter(x=>!safe.includes(x));
  const choices=(safe.length&&(!risky.length||rng()<(bear?.84:.72))?safe:risky.length?risky:pool).slice(0,bear?3:5);
  return choices[Math.min(choices.length-1,Math.floor(rng()**(bear?1.9:1.45)*choices.length))].m;
 }
 if(immediate.length)return immediate[0].m;
 // Fox and Owl retain tactical look-ahead; only Bunny and Bear use the gentler policy.
 let cand=ranked.slice(0,difficulty==='hard'?10:12),scored=[];
 if(s.type==='gomoku'||s.type==='classic'){let threatState={...s,turn:other(p)};let threats=moves(threatState).filter(m=>apply(threatState,m,true)?.winner===other(p));for(let m of threats){let candidate=ranked.find(x=>x.m.to===m.to);if(candidate&&!cand.includes(candidate))cand.push(candidate)}}
 for(let x of cand){if(x.t.winner){scored.push({...x,final:x.v});continue}let reply=rank(x.t,other(p),moves(x.t));let worst=reply.length?-reply[0].v:x.v;let val=worst*.86+x.v*.14;
  if(difficulty==='master'&&reply.length&&worst>-9000000&&s.type!=='gomoku'){
   let checks=reply.slice(0,3).map(y=>{if(y.t.winner)return -y.v;let r=rank(y.t,p,moves(y.t));return r.length?r[0].v:-y.v});val=Math.min(...checks)*.68+worst*.25+x.v*.07
  }
  scored.push({...x,final:val})
 }
 scored.sort((a,b)=>b.final-a.final);return scored[0].m;
}
root.Rules={MODES,newGame,legal,moves,apply,chooseAI,owner,top,wins,subIndex,majorOf,localOf,mini,copy,evaluation};
})(typeof window==='undefined'?globalThis:window);
