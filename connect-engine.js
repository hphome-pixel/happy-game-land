/* Original four-in-a-row gravity rules and bounded offline AI. */
(function(root){
'use strict';
const ROWS=6,COLS=7,SIZE=ROWS*COLS,ORDER=[3,2,4,1,5,0,6],DIRS=[[0,1],[1,0],[1,1],[1,-1]];
const inside=(r,c)=>r>=0&&r<ROWS&&c>=0&&c<COLS;
const copy=s=>({...s,board:s.board.slice(),line:s.line.slice()});
function newGame(){return {board:Array(SIZE).fill(0),turn:1,winner:0,line:[],last:null,moves:0}}
function landing(board,col){if(!Number.isInteger(col)||col<0||col>=COLS||board[col])return -1;for(let r=ROWS-1;r>=0;r--)if(!board[r*COLS+col])return r*COLS+col;return -1}
function lineAt(board,i,p){if(i<0||board[i]!==p)return [];let r=Math.floor(i/COLS),c=i%COLS;
 for(const [dr,dc] of DIRS){let startR=r,startC=c;while(inside(startR-dr,startC-dc)&&board[(startR-dr)*COLS+startC-dc]===p){startR-=dr;startC-=dc}
  let run=[];for(let rr=startR,cc=startC;inside(rr,cc)&&board[rr*COLS+cc]===p;rr+=dr,cc+=dc)run.push(rr*COLS+cc);
  if(run.length>=4){let n=run.indexOf(i);return run.slice(Math.max(0,Math.min(n,run.length-4)),Math.max(0,Math.min(n,run.length-4))+4)}
 }return []}
function legal(s,col){return !!s&&!s.winner&&landing(s.board,col)>=0}
function moves(s){return s.winner?[]:ORDER.filter(c=>landing(s.board,c)>=0)}
function drop(s,col){if(!legal(s,col))return null;let n=copy(s),p=s.turn,i=landing(n.board,col);n.board[i]=p;n.last={col,index:i,p};n.moves++;n.line=lineAt(n.board,i,p);n.winner=n.line.length? p:n.moves===SIZE?3:0;n.turn=3-p;return n}
const WINDOWS=[];for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)for(const [dr,dc] of DIRS){if(inside(r+3*dr,c+3*dc))WINDOWS.push([0,1,2,3].map(j=>(r+j*dr)*COLS+c+j*dc))}
function evaluate(board,p){
 let score=0,q=3-p,weights=[0,2,16,94,100000];
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){let x=board[r*COLS+c];if(x)score+=(x===p?1:-1)*(3-Math.abs(c-3))*2}
 for(const w of WINDOWS){let mine=0,theirs=0,playable=0;for(const i of w){let x=board[i];if(x===p)mine++;else if(x===q)theirs++;else if(i>=SIZE-COLS||board[i+COLS])playable++}
  if(mine&&!theirs)score+=weights[mine]+(mine===3&&playable?175:mine===2?playable*3:0);
  if(theirs&&!mine)score-=weights[theirs]+(theirs===3&&playable?175:theirs===2?playable*3:0)
 }return score
}
function winningColumns(board,p){let out=[];for(const c of ORDER){let i=landing(board,c);if(i<0)continue;board[i]=p;if(lineAt(board,i,p).length)out.push(c);board[i]=0}return out}
function chooseAI(s,difficulty='normal',options={}){
 let cols=moves(s);if(!cols.length)return null;
 const b=s.board.slice(),p=s.turn,q=3-p,immediate=winningColumns(b,p);
 if(immediate.length)return immediate[0];
 const random=typeof options.random==='function'?options.random:Math.random;
 const threat=winningColumns(b,q);
 if(difficulty==='easy'||difficulty==='normal'){
  const bear=difficulty==='normal';
  const ranked=cols.map(c=>{let i=landing(b,c);b[i]=p;let score=evaluate(b,p),safe=!winningColumns(b,q).length;b[i]=0;return {c,score,safe}}).sort((a,b)=>b.score-a.score);
  const safe=ranked.filter(x=>x.safe),risky=ranked.filter(x=>!x.safe);
  const pool=(safe.length&&(!risky.length||random()<(bear?.84:.73))?safe:risky.length?risky:ranked).slice(0,bear?3:4);
  return pool[Math.min(pool.length-1,Math.floor(random()**(bear?1.9:1.45)*pool.length))].c;
 }
 let safe=cols.filter(c=>{const i=landing(b,c);b[i]=p;let lose=winningColumns(b,q).length; b[i]=0;return !lose});
 if(safe.length)cols=safe;
 if(threat.length===1&&cols.includes(threat[0]))return threat[0];
 if(cols.length===1)return cols[0];
 const cfg={easy:[2,50],normal:[4,150],hard:[6,300],master:[8,650]}[difficulty]||[4,150];
 const maxDepth=Math.max(1,Math.min(cfg[0],Number(options.depth)||cfg[0])),ms=Math.max(10,Math.min(cfg[1],Number(options.ms)||cfg[1]));
 const now=typeof performance!=='undefined'&&performance.now?()=>performance.now():()=>Date.now();
 const deadline=now()+ms;let nodes=0,best=cols[0],aborted=false;
 function negamax(turn,depth,alpha,beta,used,ply){
  if((++nodes&63)===0&&now()>deadline){aborted=true;return 0}
  if(used===SIZE)return 0;
  if(depth===0)return evaluate(b,turn);
  let top=-Infinity;
  for(const c of ORDER){let i=landing(b,c);if(i<0)continue;b[i]=turn;
   let v=lineAt(b,i,turn).length?1000000-ply:-negamax(3-turn,depth-1,-beta,-alpha,used+1,ply+1);b[i]=0;
   if(aborted)return 0;if(v>top)top=v;if(v>alpha)alpha=v;if(alpha>=beta)break
  }return top===-Infinity?0:top
 }
 for(let d=1;d<=maxDepth&&!aborted;d++){
  let chosen=best,score=-Infinity,alpha=-Infinity;
  const order=[best,...cols.filter(c=>c!==best)];
  for(const c of order){let i=landing(b,c);b[i]=p;let value=-negamax(q,d-1,-Infinity,-alpha,s.moves+1,2);b[i]=0;
   if(aborted)break;if(value>score){score=value;chosen=c}if(value>alpha)alpha=value
  }
  if(!aborted)best=chosen;if(score>=999950||now()>deadline)break
 }
 return best
}
root.ConnectRules={ROWS,COLS,SIZE,newGame,landing,lineAt,legal,moves,drop,chooseAI};
})(typeof self!=='undefined'?self:globalThis);
