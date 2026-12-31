/* Original color sorting logic. All tubes are bottom-to-top arrays. */
(function(root){
"use strict";
const levels=[
 {id:'tiny',colors:3,cap:3,zh:'幼幼入門',en:'Little learner'},
 {id:'easy',colors:4,cap:4,zh:'簡單',en:'Easy'},
 {id:'normal',colors:6,cap:4,zh:'普通',en:'Normal'},
 {id:'hard',colors:8,cap:4,zh:'困難',en:'Hard'},
 {id:'expert',colors:10,cap:4,zh:'專家',en:'Expert'},
 {id:'master',colors:12,cap:5,zh:'大師',en:'Master'}
];
const copy=b=>b.map(t=>t.slice());
const key=b=>b.map(t=>t.join(',')).join('|');
const complete=(t,cap)=>t.length===cap&&t.every(c=>c===t[0]);
const won=(b,cap)=>b.every(t=>!t.length||complete(t,cap));
function topCount(t){if(!t.length)return 0;let k=1;while(k<t.length&&t[t.length-1-k]===t[t.length-1])k++;return k}
function move(b,cap,i,j,locked=-1){
 if(i===j||i===locked||j===locked||!b[i]?.length||!b[j]||b[j].length>=cap)return null;
 const c=b[i][b[i].length-1],to=b[j];
 if(to.length&&to[to.length-1]!==c)return null;
 const n=Math.min(topCount(b[i]),cap-to.length),out=copy(b);
 out[i].splice(-n);out[j].push(...Array(n).fill(c));return {board:out,n,color:c};
}
function mixed(b){return b.filter(t=>new Set(t).size>1).length}
function complexity(b){return b.reduce((s,t)=>s+t.reduce((k,c,i)=>k+(i>0&&c!==t[i-1]?1:0),0),0)}
function rng(seed){let x=seed>>>0||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function reverseOptions(b,cap,seen){
 const result=[];
 for(let i=0;i<b.length;i++){
  const src=b[i];if(!src.length)continue;
  const run=topCount(src),c=src[src.length-1];
  for(let j=0;j<b.length;j++){
   if(i===j||b[j].length>=cap)continue;
   for(let n=1;n<=Math.min(run,cap-b[j].length);n++){
    // The inverse is required to be the actual maximal legal forward pour.
    const a=src.slice(0,-n);
    if(a.length&&a[a.length-1]!==c)continue;
    const next=copy(b);next[i]=a;next[j].push(...Array(n).fill(c));
    const inv=move(next,cap,j,i);
    if(!inv||inv.n!==n||key(inv.board)!==key(b))continue;
    const k=key(next);if(seen.has(k))continue;
    result.push({b:next,move:[j,i],k});
   }
  }
 }
 return result;
}
function generate(level,seed=(Date.now()^Math.floor(Math.random()*2147483647))>>>0){
 const {colors,cap}=level,rand=rng(seed);
 let best=null;
 for(let attempt=0;attempt<4;attempt++){
  let b=Array.from({length:colors+2},(_,i)=>i<colors?Array(cap).fill(i):[]);
  // Randomize the position of the colors before building a witness.
  shuffle(b,rand);
  let path=[],seen=new Set([key(b)]),bestScore=-1,local=null;
  const steps=Math.min(72,colors*5+12);
  for(let t=0;t<steps;t++){
   const opts=reverseOptions(b,cap,seen);if(!opts.length)break;
   const before=complexity(b);
   for(const o of opts){
    const empty=o.b.filter(x=>!x.length).length;
    const full=o.b.filter(x=>x.length===cap).length;
    o.weight=(complexity(o.b)-before)*9+mixed(o.b)*1.2+full*.6+empty*.5+rand()*9;
   }
   opts.sort((a,z)=>z.weight-a.weight);
   const o=opts[Math.floor(rand()*Math.min(4,opts.length))];
   path.unshift(o.move);b=o.b;seen.add(o.k);
   const score=complexity(b)*4+mixed(b)*3+b.filter(t=>t.length===cap).length*2+b.filter(t=>!t.length).length*3;
   if(!won(b,cap)&&b.some(t=>!t.length)&&mixed(b)>=Math.min(colors,2)&&score>bestScore){
    bestScore=score;local={board:copy(b),solution:path.map(m=>m.slice()),score,seed};
   }
  }
  if(local&&(!best||local.score>best.score))best=local;
  if(best&&mixed(best.board)>=Math.max(2,colors-1)&&best.board.filter(t=>!t.length).length>=1)break;
 }
 // Finite reverse construction can always produce a valid fallback with an empty space.
 if(!best){
  let b=Array.from({length:colors+2},(_,i)=>i<colors?Array(cap).fill(i):[]);
  const k=cap-1;
  b[0].splice(-k);b[colors].push(...Array(k).fill(0));
  b[1].pop();b[colors].push(1);
  best={board:b,solution:[[colors,1],[colors,0]],seed,score:0};
 }
 return best;
}
function pathMap(b,cap,solution){
 let out=new Map(),cur=copy(b);
 for(const [i,j] of solution){
  const next=move(cur,cap,i,j);if(!next)break;
  out.set(key(cur),[i,j]);cur=next.board;
 }
 return out;
}
// Search for a complete route; time budget avoids blocking slower devices (run in worker).
function solve(b,cap,{limit=90000,ms=900,locked=-1}={}){
 const start=Date.now(),seen=new Set();let nodes=0,aborted=false;
 const canonical=b=>b.map((t,i)=>(i===locked?'L:':'')+t.join(',')).sort().join('|');
 function dfs(cur,path,last){
  if(won(cur,cap))return path;
  if(path.length>=200||++nodes>limit||Date.now()-start>ms){aborted=true;return null}
  const k=canonical(cur);if(seen.has(k))return null;seen.add(k);
  const choices=[];
  for(let i=0;i<cur.length;i++){
   const src=cur[i];if(!src.length||i===locked||complete(src,cap))continue;
   const identical=new Set();
   for(let j=0;j<cur.length;j++){
    if(i===j||j===locked||(last&&last[0]===j&&last[1]===i))continue;
    const dest=cur[j],dk=dest.join(',');if(identical.has(dk))continue;identical.add(dk);
    if(!dest.length&&topCount(src)===src.length)continue;
    const m=move(cur,cap,i,j,locked);if(!m)continue;
    choices.push({m:[i,j],b:m.board,rank:(complete(m.board[j],cap)?20:0)+(dest.length?10:0)+(m.board[i].length===0?4:0)-complexity(m.board)});
   }
  }
  choices.sort((a,b)=>b.rank-a.rank);
  for(const o of choices){const r=dfs(o.b,path.concat([o.m]),o.m);if(r)return r;if(aborted)return null}
  return null;
 }
 return {path:dfs(b,[],null),nodes,aborted};
}
const api={levels,copy,key,complete,won,move,mixed,complexity,generate,pathMap,solve,topCount};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SortEngine=api;
})(typeof self!=='undefined'?self:globalThis);
