/* Forest Four — standalone UI using the existing shared park navigation and audio. */
const ConnectUI=(()=>{
'use strict';
const E=ConnectVariant;
const variants=[["classic","經典","Classic"],["pop","抽底","Pop Out"],["flip","翻轉","Gravity Flip"]];
let variant="classic";
const modeName=()=>{let v=variants.find(x=>x[0]===variant);return T(v[1],v[2])};
let roundStarter=1;let screen='setup',opponent='ai',level='normal',position=null,history=[],score=[0,0,0],thinking=false,animating=false,hint=-1,hinting=false,notice='',recorded=false,job=0,cpu=null,workTimer=null,deadlineTimer=null,dropTimer=null;
const name=p=>p===1?T('莓果熊','Berry Bear'):T('蜂蜜兔','Honey Bunny');
const disc=(p,extra='',style='')=>'<span class="c-disc c-p'+p+' '+extra+'" '+(style?'style="'+style+'"':'')+' aria-hidden="true"><i>'+ (p===1?'✦':'●') +'</i></span>';
function clearWork(){
 job++;thinking=false;hinting=false;
 if(cpu){cpu.terminate();cpu=null}
 if(workTimer!==null){clearTimeout(workTimer);workTimer=null}
 if(deadlineTimer!==null){clearTimeout(deadlineTimer);deadlineTimer=null}
}
function clearDrop(){if(dropTimer!==null){clearTimeout(dropTimer);dropTimer=null}animating=false}
function exit(){clearWork();clearDrop();position=null;screen='setup';notice='';hint=-1}
function open(){exit();score=[0,0,0];screen='setup';render();window.scrollTo(0,0)}
function setup(){clearWork();clearDrop();screen='setup';position=null;history=[];hint=-1;notice='';closeModal();render();window.scrollTo(0,0)}
function start(resetScore=true,starter=1){clearWork();clearDrop();if(resetScore)score=[0,0,0];roundStarter=starter;position=E.newGame(variant,starter);history=[];hint=-1;notice='';recorded=false;screen='play';closeModal();render();window.scrollTo(0,0);scheduleAI()}
function requestStart(resetScore=true,restart=false){FirstTurn.choose('connect',opponent,p=>start(resetScore,p),{force:restart?roundStarter:null,remember:!restart})}
function hasUnfinished(){return screen==='play'&&position&&!position.winner&&position.moves>0}
function home(){if(hasUnfinished())confirm('home');else goHome()}
function confirm(dest){const act='connect-'+dest+'-confirm';modal('<div class="bigicon">🍃</div><h2>'+T('確定要離開這局？','Leave this round?')+'</h2><p>'+T('目前的棋局尚未結束，離開或重玩會重新開始。','This round is unfinished. Leaving or restarting will reset it.')+'</p><div class="button-row"><button class="secondary" data-act="close">'+T('繼續玩','Keep playing')+'</button><button class="primary" data-act="'+act+'">'+T('確定','Confirm')+'</button></div>')}
function rules(){modal('<h2>'+T('四子棋玩法','Four in a Row')+'</h2><ul>'+[
 T('輪流點選棋盤上任何未滿的一欄。棋子會自動落到這欄最下方的空格。','Take turns tapping a column. Your counter falls into its lowest open space.'),
 T('橫向、直向或斜向，只要先把四顆自己的棋子連起來，就能獲勝。','Connect four of your own counters horizontally, vertically, or diagonally to win.'),
 variant==='pop'?T('抽底：每回合可放下棋子，或抽出底部自己的一顆棋子。上方棋子落下。如果雙方同時連成四顆，由該回合玩家獲勝。三次重複或 120 回合判和。','Pop Out: drop a counter or remove your own bottom counter. The column falls. If both players connect four simultaneously, the mover wins. Three repetitions or 120 moves draw.'):variant==='flip'?T('翻轉：每位玩家可使用兩次重力翻轉。棋子將往相反方向移動，並消耗一回合。若雙方同時連線，由該回合玩家獲勝。','Gravity Flip: each player has two flips. All counters settle to the opposite edge, using a turn. If both connect four, the mover wins.'):T('放下的棋子不能移動。全部 42 格填滿且沒有人連成四顆，則是平手。','Dropped counters stay in place. If all 42 spaces fill without a winning line, the game is a draw.'),
 T('單人挑戰有四種 AI 難度，雙人模式在同一台裝置輪流遊玩。','Play four AI difficulties or share one device with a friend.')
 ].map(x=>'<li>'+x+'</li>').join('')+'</ul>'+closeButton())}
function celebrate(){
 const el=$('effects');if(!el)return;
 el.innerHTML='';for(let j=0;j<36;j++){const x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*140-70)+'px;--dur:'+(2+Math.random()*1.35)+'s;--c:'+['#f2b94d','#e77d78','#85bdb4','#fce7a9','#a4cb83'][j%5]+';animation-delay:'+(Math.random()*.35)+'s';el.appendChild(x)}
 setTimeout(()=>el.innerHTML='',4200)
}
function record(){
 if(recorded||!position.winner)return;recorded=true;settings.played++;
 if(position.winner===3)settings.draws++;else{score[position.winner]++;if(opponent==='ai'&&position.winner===1)settings.aiWins++;if(opponent==='two')settings.localWins++}
 save()
}
function drop(col){
 if(!position||position.winner||animating||!E.legal(position,col))return;
 clearWork();history.push(position);position=E.drop(position,col);hint=-1;notice='';animating=true;
 if(position.winner)record();
 const st=position;render();
 const reduce=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 dropTimer=setTimeout(()=>{
  dropTimer=null;if(page!=='connect'||screen!=='play'||position!==st)return;
  animating=false;sfx('drop');
  if(position.winner){const loss=opponent==='ai'&&position.winner===2;sfx(position.winner===3?'draw':loss?'tap':'win');if(!loss)celebrate();render()}
  else{render();scheduleAI()}
 },reduce?0:340)
}
function requestMove(kind){
 clearWork();const st=position,id=++job,forAI=kind==='ai',begin=Date.now();
 if(forAI)thinking=true;else{hinting=true;hint=-1;notice=T('尋找好棋步…','Finding a move…')}
 render();let used=false;
 function done(col){
  if(used||job!==id||position!==st||page!=='connect'||screen!=='play')return;
  used=true;if(cpu){cpu.terminate();cpu=null}if(deadlineTimer!==null){clearTimeout(deadlineTimer);deadlineTimer=null}
  const move=E.legal(st,col)?col:E.moves(st)[0];
  function deliver(){
   workTimer=null;if(job!==id||position!==st||page!=='connect'||screen!=='play')return;if(menuOver||document.hidden){workTimer=setTimeout(deliver,150);return}
   thinking=false;hinting=false;
   if(move===undefined){render();return}
   if(forAI)drop(move);else{hint=move;notice=typeof move==='object'?move.kind==='flip'?T('試試翻轉重力！','Try flipping gravity!'):T('試試抽出發光欄底部棋子！','Try the glowing bottom counter!'):T('試試發光的欄位！','Try the glowing column!');render()}
  }
  workTimer=setTimeout(deliver,Math.max(0,(forAI?450:120)-(Date.now()-begin)))
 }
 function fallback(){if(used||job!==id)return;try{done(E.chooseAI(st,forAI?level:'hard',{ms:80,depth:4}))}catch(err){done(null)}}
 try{
  cpu=new Worker('connect-worker.js?v=1.8');
  cpu.onmessage=e=>{if(e.data.id===id)done(e.data.col)};
  cpu.onerror=fallback;
  cpu.postMessage({id,state:st,difficulty:forAI?level:'hard'});
  deadlineTimer=setTimeout(fallback,1700)
 }catch(err){workTimer=setTimeout(fallback,25)}
}
function scheduleAI(){if(position&&!position.winner&&opponent==='ai'&&position.turn===2&&!animating)requestMove('ai')}
function humanDrop(col){
 if(!position||animating||thinking||position.winner||opponent==='ai'&&position.turn===2)return;
 if(!E.legal(position,col)){sfx('invalid');notice=T('這個操作目前不能使用，試試別處！','That move is unavailable. Try another!');render();return}
 drop(col)
}
function undo(){
 if(!position||!history.length||position.winner||animating||opponent==='ai'&&history.length===1&&history[0].turn===2)return;
 clearWork();position=history.pop();
 if(opponent==='ai'&&position.turn===2&&history.length)position=history.pop();
 hint=-1;notice='';closeModal();render();scheduleAI()
}
function setupHTML(){
 return '<main class="ipad-setup connect-setup"><div class="setup-nav"><button class="soft-back" data-act="home">‹ <span>'+T('樂園','Park')+'</span></button><div class="connect-mode-chip"><span>✦</span> '+T('森林四子棋','Forest Four')+'</div><button class="soft-back" data-act="connect-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="connect-cover.webp" alt="" draggable="false"><div class="setup-art-caption"><h1>'+T('森林四子棋','Forest Four')+'</h1><p>'+T('7 欄 × 6 列 · 先連成四顆','7 columns × 6 rows · Connect four')+'</p></div></div><section class="setup-sheet"><h2>'+T('選擇玩法','Choose a mode')+'</h2><div class="connect-variant-options">'+variants.map(v=>'<button class="connect-variant '+(variant===v[0]?'selected':'')+'" data-act="connect-variant" data-val="'+v[0]+'"><span>'+({'classic':'●','pop':'↓','flip':'↕'}[v[0]])+'</span><b>'+T(v[1],v[2])+'</b></button>').join('')+'</div><h3 class="setup-label">'+T('和誰一起玩？','Who will you play?')+'</h3><div class="versus-tiles"><button class="versus-tile '+(opponent==='ai'?'selected':'')+'" data-act="connect-match" data-val="ai" aria-pressed="'+(opponent==='ai')+'"><span class="versus-pawns">'+token(1,3,'forest')+'</span><b>'+T('挑戰電腦','Play AI')+'</b><small>'+T('單人遊戲','Solo')+'</small></button><button class="versus-tile '+(opponent==='two'?'selected':'')+'" data-act="connect-match" data-val="two" aria-pressed="'+(opponent==='two')+'"><span class="versus-pawns duo">'+token(1,3,'forest')+token(2,3,'forest')+'</span><b>'+T('雙人對戰','Two players')+'</b><small>'+T('同機輪流','Share this device')+'</small></button></div>'+(opponent==='ai'?'<h3 class="setup-label">'+T('對手難度','Opponent')+'</h3>'+AIDifficulty.tiles('connect-level',level,{details:true})+'':'<div class="connect-sides-preview">'+disc(1)+'<span>'+T('輪流落子，先連成四顆。','Take turns and connect four.')+'</span>'+disc(2)+'</div>')+FirstTurn.markup('connect',opponent)+'<div class="setup-cta"><button class="primary big-primary" data-act="connect-start">'+T('開始遊戲','Play now')+' <span class="cta-arrow">›</span></button></div></section></div></main>'
}
function player(p){
 const active=position.turn===p&&!position.winner&&!animating;
 const label=p===1?T('玩家 1','Player 1'):opponent==='ai'?T('AI · ','AI · ')+T(lvls.find(l=>l[0]===level)[2],lvls.find(l=>l[0]===level)[3]):T('玩家 2','Player 2');
 return '<section class="connect-player c-player-'+p+(active?' active':'')+'"><div class="connect-avatar">'+disc(p)+'</div><div class="connect-player-label"><b>'+name(p)+'</b><small>'+label+'</small></div><div class="connect-score">'+score[p]+' <small>'+T('勝','wins')+'</small></div>'+(active?'<span class="connect-turn-label">'+T('本回合','Your turn')+'</span>':'')+'</section>'
}
function rack(){
 let out='';const busy=thinking||animating||!!position.winner;
 for(let c=0;c<E.COLS;c++){
  let available=E.legal(position,c),highlight=hint===c&&!busy;
  out+='<button class="connect-col '+(highlight?'hint-col ':'')+(!available?'full-col':'')+'" data-act="connect-drop" data-val="'+c+'" aria-label="'+T('第 '+(c+1)+' 欄','Column '+(c+1))+(available?'':T(' 已滿',' full'))+'" '+(busy||!available?'disabled':'')+'><span class="connect-arrow" aria-hidden="true"><i></i></span>';
  for(let r=0;r<E.ROWS;r++){
   let i=r*E.COLS+c,p=position.board[i],last=position.last?.index===i,win=!animating&&position.line.includes(i);
   out+='<span class="connect-hole '+(win?'winning ':'')+(last&&!animating?'last-hole':'')+'">'+(p?disc(p,last&&animating?'falling':'',last&&animating?'--fall:'+((position.gravity===-1?100:-100)*(position.gravity===-1?E.ROWS-r+.32:r+1.32))+'%':''):'')+'</span>'
  }
  out+='</button>'
 }
 return '<div class="connect-table '+(position.gravity===-1?'reverse-gravity ':'')+(animating&&position.last?.kind==='flip'?'flipping ':'')+(animating&&position.last?.kind==='pop'?'popping ':'')+'"><div class="connect-rack">'+out+'</div><div class="connect-foot" aria-hidden="true"></div>'+ (variant==='pop'?'<div class="connect-pop-row">'+Array.from({length:7},(_,c)=>'<button class="connect-pop '+(hint?.kind==='pop'&&hint.col===c?'hint-pop':'')+'" data-act="connect-pop" data-val="'+c+'" '+(busy||!E.legal(position,{kind:'pop',col:c})?'disabled':'')+' aria-label="'+T('抽底第 '+(c+1)+' 欄','Pop column '+(c+1))+'">↓</button>').join('')+'</div>':'')+'</div>'
}
function status(){
 if(animating)return position.last?.kind==='flip'?T('重力翻轉！','Gravity flip!'):position.last?.kind==='pop'?T('抽出棋子…','Counter popping out…'):T('棋子落下中…','Counter dropping…');
 if(position.winner===3)return T('平手！','It’s a draw!');
 if(position.winner)return name(position.winner)+T(' 連成四顆！',' connected four!');
 if(thinking)return name(2)+T(' 正在思考…',' is thinking…');
 return name(position.turn)+T(' 的回合 · 點選一欄','’s turn · Tap a column')
}
function playHTML(){
 const finished=position.winner&&!animating;
 const ctl=(a,s,label,disabled=false)=>'<button class="secondary" data-act="'+a+'" '+(disabled?'disabled':'')+'><span class="control-symbol">'+s+'</span>'+label+'</button>';
 return '<main class="connect-play"><div class="table-title"><button class="soft-back" data-act="connect-back">‹ <span>'+T('返回','Back')+'</span></button><div><h1>'+T('森林四子棋','Forest Four')+'</h1><p>7 × 6 · '+modeName()+' · '+(opponent==='ai'?T('單人挑戰','Play AI'):T('雙人對戰','Two players'))+'</p></div><button class="soft-back" data-act="connect-help">'+T('玩法？','Help')+'</button></div><div class="connect-stage">'+player(1)+'<div class="connect-middle"><div class="connect-status '+(position.turn===2?'honey':'berry')+(finished?' finished':'')+'" role="status">'+(finished?'✦ ': '')+status()+'</div>'+rack()+(variant==='flip'&&!finished?'<button class="connect-flip '+(hint?.kind==='flip'?'hint-pop':'')+'" data-act="connect-flip" '+(thinking||animating||!E.legal(position,{kind:'flip'})?'disabled':'')+'>↕ '+T('翻轉重力','Flip gravity')+' · '+position.flips[position.turn]+' '+T('次','left')+'</button>':variant==='pop'&&!finished?'<span class="connect-pop-guide">'+T('↓ 點擊下方箭頭，抽出自己的底部棋子','↓ Tap an arrow to pop your own bottom counter')+'</span>':'')+'<div class="connect-feedback" role="status">'+(notice||'&nbsp;')+'</div>'+(finished?'<div class="connect-result"><span>⭐ +1 '+T('收藏星星','collection star')+'</span><button class="primary big-primary" data-act="connect-next">'+T('再玩一局','Play again')+' <span>↻</span></button></div>':'<div class="connect-controls control-dock">'+ctl('connect-undo','↶',T('悔棋','Undo'),!history.length||animating||!!position.winner)+ctl('connect-hint','✧',T('提示','Hint'),thinking||animating||hinting||!!position.winner)+ctl('connect-restart','↻',T('重玩','Restart'))+'</div>')+'</div>'+player(2)+'</div></main>'
}
function markup(){return screen==='play'&&position?playHTML():setupHTML()}
function action(a,v){
 switch(a){
  case 'connect-open':open();break;
  case 'connect-variant':if(screen==='setup'&&variants.some(x=>x[0]===v)){variant=v;render()}break;
  case 'connect-match':if(screen==='setup'&&['ai','two'].includes(v)){opponent=v;render()}break;
  case 'connect-level':if(screen==='setup'&&lvls.some(l=>l[0]===v)){level=v;render()}break;
  case 'connect-start':if(screen==='setup')requestStart();break;
  case 'connect-drop':if(screen==='play')humanDrop(Number(v));break;
  case 'connect-pop':if(screen==='play')humanDrop({kind:'pop',col:Number(v)});break;
  case 'connect-flip':if(screen==='play')humanDrop({kind:'flip'});break;
  case 'connect-hint':if(screen==='play'&&position&&!position.winner&&!animating&&!thinking&&!hinting)requestMove('hint');break;
  case 'connect-undo':undo();break;
  case 'connect-back':if(hasUnfinished())confirm('back');else setup();break;
  case 'connect-back-confirm':setup();break;
  case 'connect-home-confirm':goHome();break;
  case 'connect-restart':if(hasUnfinished())confirm('restart');else requestStart(false,true);break;
  case 'connect-restart-confirm':requestStart(false,true);break;
  case 'connect-next':if(position?.winner&&!animating)requestStart(false);break;
  case 'connect-help':rules();break;
 }
}
return {markup,action,exit,home};
})();
