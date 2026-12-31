/* Original Taiwanese-style dark chess (Banqi); deterministic rules, hidden-information-safe AI. */
(function(root){
'use strict';
const KINDS=['king','advisor','elephant','chariot','horse','cannon','pawn'];
const RANK={king:7,advisor:6,elephant:5,chariot:4,horse:3,cannon:2,pawn:1};
const VALUE={king:10,advisor:6.4,elephant:5.2,chariot:4.2,horse:3.5,cannon:5,pawn:2.4};
const MODES={classic:{rows:4,cols:8,counts:[1,2,2,2,2,2,5]},mini:{rows:4,cols:6,counts:[1,1,1,2,2,2,3]}};
const CHARS={king:['帥','將'],advisor:['仕','士'],elephant:['相','象'],chariot:['俥','車'],horse:['傌','馬'],cannon:['炮','砲'],pawn:['兵','卒']};
const NAMES={king:['國王','King'],advisor:['軍師','Advisor'],elephant:['大象','Elephant'],chariot:['戰車','Chariot'],horse:['戰馬','Horse'],cannon:['魔法炮','Cannon'],pawn:['小兵','Soldier']};
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]],other=p=>3-p;
function shuffle(a,rng){for(let i=a.length-1;i>0;i--){let j=Math.min(i,Math.floor(rng()*(i+1)));[a[i],a[j]]=[a[j],a[i]]}return a}
function newGame(mode='classic',rng=Math.random){
 const m=MODES[mode];if(!m)throw Error('Invalid dark chess mode');
 let bag=[];for(let side of [1,2])KINDS.forEach((kind,i)=>{for(let j=0;j<m.counts[i];j++)bag.push({side,kind,open:false})});
 return {mode,rows:m.rows,cols:m.cols,board:shuffle(bag,rng),turn:1,teams:[0,0,0],captured:[],moves:0,quiet:0,repetitions:{},winner:0,reason:'',last:null}
}
function index(s,r,c){return r>=0&&r<s.rows&&c>=0&&c<s.cols?r*s.cols+c:-1}
function canCapture(a,b){
 if(!a?.open||!b?.open||a.side===b.side||a.kind==='cannon')return false;
 if(a.kind==='pawn'&&b.kind==='king')return true;
 if(a.kind==='king'&&b.kind==='pawn')return false;
 return RANK[a.kind]>=RANK[b.kind]
}
function destinations(s,from,p=s.turn){
 let a=s.board[from];if(!a?.open||!s.teams[p]||a.side!==s.teams[p]||s.winner)return [];
 let out=[],r=Math.floor(from/s.cols),c=from%s.cols;
 for(let [dr,dc] of DIRS){
  let adjacent=index(s,r+dr,c+dc);
  if(adjacent<0)continue;
  let b=s.board[adjacent];
  if(!b)out.push({type:'move',from,to:adjacent});
  else if(canCapture(a,b))out.push({type:'capture',from,to:adjacent});
  if(a.kind==='cannon'){
   let screen=false;
   for(let k=1;;k++){
    let to=index(s,r+dr*k,c+dc*k);if(to<0)break;
    let target=s.board[to];if(!target)continue;
    if(!screen){screen=true;continue}
    if(target.open&&target.side!==a.side)out.push({type:'capture',from,to});
    break
   }
  }
 }
 return out
}
function actions(s,p=s.turn){
 if(!s||s.winner)return [];
 let out=[];
 s.board.forEach((piece,i)=>{if(piece&&!piece.open)out.push({type:'flip',to:i});else if(piece?.open&&piece.side===s.teams[p])out.push(...destinations(s,i,p))});
 return out
}
function legal(s,a){
 if(!s||s.winner||!a||!Number.isInteger(a.to)||a.to<0||a.to>=s.board.length)return false;
 if(a.type==='flip')return !!s.board[a.to]&&!s.board[a.to].open;
 if(!Number.isInteger(a.from)||a.from<0||a.from>=s.board.length)return false;
 return destinations(s,a.from).some(m=>m.type===a.type&&m.to===a.to)
}
function key(s){return s.turn+'|'+s.teams.slice(1).join('')+'|'+s.board.map(p=>!p?'-':!p.open?'?':p.side+KINDS.indexOf(p.kind)).join(',')}
function transition(s,a,reveal){
 let board=s.board.slice(),teams=s.teams.slice(),captured=s.captured.slice(),actor=s.turn,last={type:a.type,to:a.to,actor};
 if(a.type==='flip'){
  const p={...reveal,open:true};board[a.to]=p;
  if(!teams[actor]){teams[actor]=p.side;teams[other(actor)]=other(p.side)}
 }else{
  let p=board[a.from];last.from=a.from;
  if(a.type==='capture'){let victim=board[a.to];captured.push({...victim,open:true});last.captured={side:victim.side,kind:victim.kind,open:true}}
  board[a.to]=p;board[a.from]=null
 }
 return {...s,board,teams,captured,turn:other(actor),moves:s.moves+1,quiet:a.type==='move'?s.quiet+1:0,last}
}
function endCheck(s,actor){
 const alive=side=>s.board.some(p=>p&&p.side===side);
 if(!alive(s.teams[s.turn])||!actions(s).length)return {...s,winner:actor,reason:'no-moves'};
 if(!alive(s.teams[actor]))return {...s,winner:s.turn,reason:'no-pieces'};
 let repetitions=s.quiet?{...s.repetitions}:{},k=key(s);
 repetitions[k]=(repetitions[k]||0)+1;
 if(repetitions[k]>=3)return {...s,repetitions,winner:3,reason:'repeat'};
 if(s.quiet>=60)return {...s,repetitions,winner:3,reason:'quiet'};
 return {...s,repetitions}
}
function apply(s,a){if(!legal(s,a))return null;return endCheck(transition(s,a,a.type==='flip'?s.board[a.to]:null),s.turn)}
/* Never expose a face-down identity to either AI or its worker. */
function publicView(s){return {...s,board:s.board.map(p=>!p?null:p.open?{side:p.side,kind:p.kind,open:true}:{open:false}),teams:s.teams.slice(),captured:s.captured.map(p=>({side:p.side,kind:p.kind,open:true}))}}
function unseen(s){
 const m=MODES[s.mode],counts={};
 for(let side of [1,2])KINDS.forEach((kind,i)=>counts[side+':'+kind]=m.counts[i]);
 for(let p of [...s.board.filter(p=>p?.open),...s.captured])counts[p.side+':'+p.kind]--;
 return Object.entries(counts).filter(([,n])=>n>0).map(([k,n])=>{let [side,kind]=k.split(':');return {side:Number(side),kind,n,open:true}})
}
function bestCapture(s,p){
 let best=0;
 for(let m of actions({...s,turn:p},p))if(m.type==='capture')best=Math.max(best,VALUE[s.board[m.to].kind]);
 return best
}
function riskAt(s,p,i){
 return actions({...s,turn:p},p).some(m=>m.type==='capture'&&m.to===i)?VALUE[s.board[i]?.kind]||0:0
}
function posScore(s,a,me,cfg){
 const after=transition(s,a,null),victim=a.type==='capture'?s.board[a.to]:null;
 if(!actions(after).length)return 1000;
 const their=bestCapture(after,after.turn),mine=bestCapture(after,me);
 const r=Math.floor(a.to/s.cols),c=a.to%s.cols,center=1-(Math.abs(r-(s.rows-1)/2)+Math.abs(c-(s.cols-1)/2))/(s.rows+s.cols);
 let score=(victim?VALUE[victim.kind]*1.3+2:0)+mine*.3-their*cfg.risk-riskAt(after,after.turn,a.to)*cfg.risk*.28+center*.22;
 if(a.type==='move')score-=.42+s.quiet*.025;
 if(cfg.deep&&their){
  let replies=actions(after).filter(x=>x.type==='capture').sort((x,y)=>VALUE[after.board[y.to].kind]-VALUE[after.board[x.to].kind]).slice(0,3);
  if(replies.length){let loss=Math.max(...replies.map(reply=>VALUE[after.board[reply.to].kind]-bestCapture(transition(after,reply,null),me)*.65));score-=Math.max(0,loss)*.23}
 }
 // Avoid quiet repetitions when other useful moves exist.
 let k=key(after),seen=s.repetitions?.[k]||0;if(a.type==='move')score-=seen*1.7;
 return score
}
function flipScore(s,a,me,bag,cfg){
 // Expected value across the PUBLIC remaining inventory. No access to actual hidden tiles.
 let total=0,sum=0;
 for(const p of bag){
  let next=transition(s,a,p),mySide=next.teams[me];
  let myThreat=bestCapture(next,me),enemyThreat=bestCapture(next,next.turn);
  let v=.9+myThreat*.23-enemyThreat*cfg.risk*.36;
  if(p.side===mySide)v-=riskAt(next,next.turn,a.to)*cfg.risk*.29;
  else v+=myThreat*.12;
  sum+=v*p.n;total+=p.n
 }
 return total?sum/total:0
}
function chooseAI(input,level='normal',rng=Math.random){
 const s=publicView(input),me=s.turn,all=actions(s);if(!all.length)return null;
 if(!s.teams[me])return all[Math.min(all.length-1,Math.floor(rng()*all.length))];
 const cfg={easy:{risk:.35,top:7,weight:1.25},normal:{risk:.7,top:4,weight:1.8},hard:{risk:1.02,top:2,weight:2.8},master:{risk:1.18,top:1,weight:1,deep:true}}[level]||{risk:.7,top:4,weight:1.8};
 const bag=unseen(s),ranked=all.map(a=>({a,v:a.type==='flip'?flipScore(s,a,me,bag,cfg):posScore(s,a,me,cfg)})).sort((a,b)=>b.v-a.v);
 if(ranked[0].v>=999)return ranked[0].a;
 let plausible=ranked.filter(x=>x.v>=ranked[0].v-(level==='easy'?5:level==='normal'?3:level==='hard'?1.5:0)).slice(0,cfg.top);
 return plausible[Math.min(plausible.length-1,Math.floor(rng()**cfg.weight*plausible.length))].a
}
/* Validate a complete saved game, including inventory conservation and no concealed captures. */
function valid(s){
 if(!s||!MODES[s.mode]||s.rows!==MODES[s.mode].rows||s.cols!==MODES[s.mode].cols||!Array.isArray(s.board)||s.board.length!==s.rows*s.cols||!Array.isArray(s.captured)||!Array.isArray(s.teams)||s.teams.length!==3||![1,2].includes(s.turn)||![0,1,2,3].includes(s.winner)||!Number.isInteger(s.moves)||s.moves<0||!Number.isInteger(s.quiet)||s.quiet<0||s.quiet>60||!s.repetitions||typeof s.repetitions!=='object')return false;
 const pieces=[...s.board.filter(Boolean),...s.captured];
 if(pieces.length!==s.board.length||pieces.some(p=>!p||!KINDS.includes(p.kind)||![1,2].includes(p.side)||typeof p.open!=='boolean')||s.captured.some(p=>!p.open))return false;
 for(let side of [1,2])for(let i=0;i<KINDS.length;i++)if(pieces.filter(p=>p.side===side&&p.kind===KINDS[i]).length!==MODES[s.mode].counts[i])return false;
 if(s.moves===0)return s.teams[1]===0&&s.teams[2]===0&&s.board.every(p=>p&&!p.open)&&!s.winner;
 return [1,2].includes(s.teams[1])&&s.teams[2]===other(s.teams[1])
}
root.DarkRules={KINDS,RANK,VALUE,MODES,CHARS,NAMES,newGame,actions,destinations,legal,apply,publicView,chooseAI,unseen,valid,canCapture};
})(typeof self!=='undefined'?self:globalThis);
