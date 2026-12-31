/* Independent variants; the original classic engine remains unchanged. */
(function(root){
'use strict';
const C=ConnectRules,{ROWS,COLS,SIZE}=C,ORDER=[3,2,4,1,5,0,6],MODES=['classic','pop','flip'];
const modeOf=s=>s.variant||'classic';
function newGame(variant='classic',starter=1){let s={...C.newGame(),turn:starter===2?2:1,variant:MODES.includes(variant)?variant:'classic',gravity:1,flips:[0,2,2],seen:{}};s.seen[key(s)]=1;return s}
const key=s=>s.board.join('')+'|'+s.turn+'|'+s.gravity+'|'+s.flips?.join(',');
function landing(s,c){if(!Number.isInteger(c)||c<0||c>=COLS)return -1;if(s.gravity!==-1)return C.landing(s.board,c);if(s.board[(ROWS-1)*COLS+c])return -1;for(let r=0;r<ROWS;r++)if(!s.board[r*COLS+c])return r*COLS+c;return -1}
function action(a){return Number.isInteger(a)?{kind:'drop',col:a}:a}
function legal(s,a){if(!s||s.winner)return false;a=action(a);if(!a)return false;
 if(a.kind==='drop')return landing(s,a.col)>=0;
 if(a.kind==='pop')return modeOf(s)==='pop'&&Number.isInteger(a.col)&&a.col>=0&&a.col<COLS&&s.board[(ROWS-1)*COLS+a.col]===s.turn;
 return a.kind==='flip'&&modeOf(s)==='flip'&&s.flips[s.turn]>0
}
function moves(s){if(s.winner)return [];let a=ORDER.filter(c=>legal(s,c));if(modeOf(s)==='pop')for(let c of ORDER)if(legal(s,{kind:'pop',col:c}))a.push({kind:'pop',col:c});if(legal(s,{kind:'flip'}))a.push({kind:'flip'});return a}
function lines(board){let found=[[],[],[]];for(let i=0;i<board.length;i++){let p=board[i];if(p&&!found[p].length){let line=C.lineAt(board,i,p);if(line.length)found[p]=line}if(found[1].length&&found[2].length)break}return found}
function drop(s,a,simulate=false){if(!legal(s,a))return null;a=action(a);const p=s.turn,q=3-p,variant=modeOf(s);
 if(variant==='classic'){let n=C.drop(s,a.col);return {...n,variant,gravity:1,flips:s.flips,seen:s.seen}}
 let n={...s,board:s.board.slice(),flips:s.flips.slice(),seen:simulate?s.seen:{...s.seen},line:[],winner:0,moves:s.moves+1,turn:q,last:{kind:a.kind,col:a.col,p}};
 if(a.kind==='drop'){let i=landing(s,a.col);n.board[i]=p;n.last.index=i}
 else if(a.kind==='pop'){for(let r=ROWS-1;r>0;r--)n.board[r*COLS+a.col]=n.board[(r-1)*COLS+a.col];n.board[a.col]=0}
 else{n.gravity=-s.gravity;n.flips[p]--;for(let c=0;c<COLS;c++){let pieces=[];for(let r=0;r<ROWS;r++){let x=s.board[r*COLS+c];if(x)pieces.push(x)}for(let r=0;r<ROWS;r++)n.board[r*COLS+c]=0;let offset=n.gravity===1?ROWS-pieces.length:0;pieces.forEach((x,r)=>n.board[(offset+r)*COLS+c]=x)}}
 const win=lines(n.board);if(win[p].length){n.winner=p;n.line=win[p]}else if(win[q].length){n.winner=q;n.line=win[q]}else if(!moves(n).length)n.winner=3;
 if(!simulate&&!n.winner){let k=key(n);n.seen[k]=(n.seen[k]||0)+1;if(n.seen[k]>=3||n.moves>=120)n.winner=3}
 return n
}
const WINDOWS=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){let rr=r+3*dr,cc=c+3*dc;if(rr>=0&&rr<ROWS&&cc>=0&&cc<COLS)WINDOWS.push([0,1,2,3].map(i=>(r+i*dr)*COLS+c+i*dc))}
function evaluation(s,p){let q=3-p,b=s.board,score=0,ws=[0,3,16,90,100000];let land=new Set(ORDER.map(c=>landing(s,c)));for(const w of WINDOWS){let m=0,o=0,play=0;for(const i of w){if(b[i]===p)m++;else if(b[i]===q)o++;else if(land.has(i))play++}if(m&&!o)score+=ws[m]+(m===3&&play?160:0);if(o&&!m)score-=ws[o]+(o===3&&play?160:0)}for(let i=0;i<SIZE;i++)if(b[i])score+=(b[i]===p?1:-1)*(3-Math.abs(i%COLS-3));if(modeOf(s)==='flip')score+=12*(s.flips[p]-s.flips[q]);return score}
function chooseAI(s,difficulty='normal',opt={}){
 if(modeOf(s)==='classic')return C.chooseAI(s,difficulty,opt);
 let actions=moves(s);if(!actions.length)return null;
 const p=s.turn,q=3-p,now=typeof performance!=='undefined'&&performance.now?()=>performance.now():()=>Date.now(),cfg={easy:[2,60],normal:[3,150],hard:[4,330],master:[5,600]}[difficulty]||[3,150],maxDepth=Math.min(cfg[0],opt.depth||cfg[0]),deadline=now()+Math.min(cfg[1],opt.ms||cfg[1]),rand=opt.random||Math.random;
 let options=actions.map(a=>({a,s:drop(s,a,true)}));let immediate=options.find(o=>o.s.winner===p);if(immediate)return immediate.a;
 if(difficulty==='easy'||difficulty==='normal'){
  const bear=difficulty==='normal';
  let ranked=options.filter(x=>x.s.winner!==q);if(!ranked.length)ranked=options;
  ranked=ranked.map(x=>({...x,score:x.s.winner===3?0:x.s.winner===q?-1000000:evaluation(x.s,p),safe:x.s.winner!==q&&(x.s.winner||!moves(x.s).some(a=>drop(x.s,a,true).winner===q))})).sort((a,b)=>b.score-a.score);
  const safe=ranked.filter(x=>x.safe),risky=ranked.filter(x=>!x.safe);
  const pool=(safe.length&&(!risky.length||rand()<(bear?.84:.73))?safe:risky.length?risky:ranked).slice(0,bear?3:4);
  return pool[Math.min(pool.length-1,Math.floor(rand()**(bear?1.9:1.45)*pool.length))].a;
 }
 let safe=options.filter(o=>o.s.winner!==q&&(o.s.winner||!moves(o.s).some(a=>drop(o.s,a,true).winner===q)));if(safe.length)options=safe;
 let best=options[0],aborted=false,nodes=0;
 function search(st,d,alpha,beta,ply){if((++nodes&31)===0&&now()>deadline){aborted=true;return 0}if(st.winner)return st.winner===3?0:st.winner===st.turn?1000000-ply:-1000000+ply;if(!d)return evaluation(st,st.turn);let v=-Infinity;for(const a of moves(st)){let n=drop(st,a,true),x=-search(n,d-1,-beta,-alpha,ply+1);if(aborted)return 0;v=Math.max(v,x);alpha=Math.max(alpha,x);if(alpha>=beta)break}return v===-Infinity?0:v}
 for(let d=1;d<=maxDepth&&!aborted;d++){let value=-Infinity,chosen=best;for(const o of [best,...options.filter(o=>o!==best)]){let x=-search(o.s,d-1,-Infinity,-value,1);if(aborted)break;if(x>value){value=x;chosen=o}}if(!aborted)best=chosen;if(now()>deadline||value>999900)break}return best.a
}
root.ConnectVariant={ROWS,COLS,SIZE,MODES,newGame,legal,landing,moves,drop,chooseAI};
})(typeof self!=='undefined'?self:globalThis);
