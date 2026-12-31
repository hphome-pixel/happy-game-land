/* Forest Reversi UI — iPad first, automatic pass, safe saved games, bounded AI worker. */
const ReversiUI=(()=>{
'use strict';
const E=ReversiRules,KEY='hgl-reversi-v1';
const levels=AIDifficulty.levels;
const modes=[['classic','經典對戰','Classic','棋子多者獲勝','Most discs wins','◐'],['rocks','障礙挑戰','Obstacle','岩石會阻斷翻棋','Rocks block lines','◆'],['stars','星星爭奪戰','Star hunt','每個星星格加 3 分','+3 per star tile','★'],['reverse','反轉勝負','Reverse','棋子少者獲勝','Fewest discs wins','↺']];
const sizes=[[4,'幼幼入門','Tiny'],[6,'迷你對戰','Mini'],[8,'經典棋盤','Classic'],[10,'巨型戰場','Giant']];
let starter=1;let screen='setup',n=6,mode='classic',theme='classic',opponent='ai',level='normal',assist=true,preview=true,position=null,resume=null,loaded=false,notice='',highlight=null,thinking=false,hinting=false,animating=false,job=0,cpu=null,workTimer=null,deadlineTimer=null,animationTimer=null,undoSnapshot=null,pendingUndo=null,confirmIntent=null,confirmSerial=0,recorded=false;
const person=p=>starter===1?p:3-p, humanSide=()=>starter===1?1:2, aiSide=()=>3-humanSide();
const name=p=>opponent==='ai'?(person(p)===1?T('你','You'):'AI · '+T(levels.find(l=>l[0]===level)[2],levels.find(l=>l[0]===level)[3])):T('玩家 '+person(p),'Player '+person(p));
const side=p=>theme==='classic'?(p===1?T('黑棋','Black'):T('白棋','White')):(p===1?T('太陽','Sun'):T('月亮','Moon'));
const modeName=()=>T(modes.find(x=>x[0]===mode)[1],modes.find(x=>x[0]===mode)[2]);
const cfg=()=>({n,mode,theme,opponent,level,assist,preview,starter});
function validSave(v){return !!(v&&E.valid(v.position)&&!v.position.winner&&v.config&&v.config.n===v.position.n&&v.config.mode===v.position.mode&&['classic','celestial'].includes(v.config.theme)&&['ai','two'].includes(v.config.opponent)&&E.LEVELS.includes(v.config.level))}
function applyConfig(c){if(!c)return;starter=c.starter===2?2:1;if(E.SIZES.includes(c.n))n=c.n;if(E.MODES.includes(c.mode))mode=c.mode;if(['classic','celestial'].includes(c.theme))theme=c.theme;if(['ai','two'].includes(c.opponent))opponent=c.opponent;if(E.LEVELS.includes(c.level))level=c.level;assist=c.assist!==false;preview=c.preview!==false}
function persist(){if(screen==='play'&&position)resume=position.winner?null:{position,config:cfg(),undoSnapshot,pendingUndo};try{localStorage.setItem(KEY,JSON.stringify({config:cfg(),resume}))}catch{}}
function load(){if(loaded)return;loaded=true;try{let v=JSON.parse(localStorage.getItem(KEY)||'null');if(v){applyConfig(v.config);if(validSave(v.resume))resume=v.resume}}catch{}}
function stopWork(){job++;thinking=false;hinting=false;if(cpu){cpu.terminate();cpu=null}if(workTimer!==null)clearTimeout(workTimer);if(deadlineTimer!==null)clearTimeout(deadlineTimer);workTimer=null;deadlineTimer=null}
function stopAnimation(){if(animationTimer!==null)clearTimeout(animationTimer);animationTimer=null;animating=false}
function exit(){persist();stopWork();stopAnimation();confirmIntent=null;position=null;highlight=null;notice='';screen='setup'}
function open(){load();exit();render();window.scrollTo(0,0)}
function setup(){exit();closeModal();render();window.scrollTo(0,0)}
function start(first=1){starter=first===2?2:1;stopWork();stopAnimation();confirmIntent=null;position=E.newGame(n,mode);undoSnapshot=null;pendingUndo=null;highlight=null;notice='';recorded=false;screen='play';closeModal();persist();render();window.scrollTo(0,0);scheduleAI()}
function requestStart(){FirstTurn.choose('reversi',opponent,p=>start(p))}
function validUndo(s){return E.valid(s)&&!s.winner&&s.n===n&&s.mode===mode&&s.moves<position.moves&&s.turn===humanSide()}
function resumeGame(){if(screen!=='setup'||!validSave(resume))return;const saved=resume;stopWork();stopAnimation();confirmIntent=null;applyConfig(saved.config);position=saved.position;undoSnapshot=validUndo(saved.undoSnapshot)?saved.undoSnapshot:null;pendingUndo=validUndo(saved.pendingUndo)?saved.pendingUndo:null;highlight=null;notice='';recorded=false;screen='play';closeModal();persist();render();window.scrollTo(0,0);scheduleAI()}
function confirmNew(){const id=String(++confirmSerial);confirmIntent={id,resume};modal('<h2>'+T('確定要開始新局？','Start a new game?')+'</h2><p>'+T('你有尚未完成的黑白棋。開始新局會取代原本的棋局，但不會影響收藏與遊戲紀錄。','You have a saved Reversi game. Starting a new one replaces it, but collections and records remain.')+'</p><div class="button-row block-confirm-actions"><button class="primary" data-act="reversi-cancel" data-val="'+id+'">'+T('保留進度','Keep progress')+'</button><button class="secondary block-destructive" data-act="reversi-confirm" data-val="'+id+'">'+T('放棄進度並開始','Discard and start')+'</button></div>')}
function guide(){modal('<h2>'+T('魔法翻轉棋玩法','How to play Reversi')+'</h2><div class="rev-rule-demo">'+[1,2,2,0].map((p,i)=>'<span>'+(p?disc(p):'<b>+</b>')+'</span>').join('')+'<i>→</i>'+[1,1,1,1].map(p=>'<span>'+disc(p)+'</span>').join('')+'</div><ul>'+[
 T('黑棋／太陽先手，雙方輪流在空格放一顆自己的棋子。','Black/Sun goes first. Take turns placing one disc in an empty square.'),
 T('落子必須在橫、直或斜線的兩端夾住至少一顆對方棋子；中間所有被夾住的棋子立即翻成己方。可以同時翻轉多個方向。','A move must enclose at least one enemy disc between your new disc and another friendly disc, horizontally, vertically, or diagonally. Flip every enclosed disc.'),
 T('沒有合法落點時自動跳過當前回合；雙方都不能下棋才結束。','If no legal move exists, the turn passes automatically. The game ends only when neither player can move.'),
 T('經典：棋子較多者獲勝。障礙：岩石不能落子、也不能跨越，棋子較多者獲勝。','Classic: most discs wins. Obstacles: rocks can’t be occupied or crossed; most discs wins.'),
 T('星星：每個星星格由最終占領者額外加 3 分，總分較高者勝。','Stars: each occupied star tile adds 3 points to its final owner; highest total wins.'),
 T('反轉：最後棋子較少者獲勝。若兩方分數相等，則平手。','Reverse: fewest discs wins. Equal scores are a draw.'),
 T('圓點表示可以落子的位置，數字表示會翻轉幾顆棋子（可在設定關閉）。','Dots show legal moves; numbers show how many discs will flip. Turn these aids off in setup.'),
 T('返回設定會保存進度；單人模式可撤回上一輪。','Back to setup saves progress. Solo mode can undo the last round.')
 ].map(t=>'<li>'+t+'</li>').join('')+'</ul>'+closeButton())}
function src(p,skin=theme){return 'reversi-'+skin+'-'+p+'.webp'}
function disc(p,old=0,delay=0,skin=theme){
 let img=v=>'<img src="'+src(v,skin)+'" alt="" draggable="false" decoding="async">';
 return old?'<span class="rev-disc rev-flipping" style="--delay:'+delay+'ms"><span class="rev-face rev-old">'+img(old)+'</span><span class="rev-face rev-new">'+img(p)+'</span></span>':'<span class="rev-disc">'+img(p)+'</span>';
}
function canUndo(){return !!undoSnapshot&&opponent==='ai'&&position?.turn===humanSide()&&!position.winner&&!thinking&&!animating&&!hinting}
function undo(){if(!canUndo())return;stopWork();stopAnimation();position=undoSnapshot;undoSnapshot=null;pendingUndo=null;highlight=null;notice=T('已撤回上一輪。','Last round undone.');persist();render()}
function celebrate(){let el=$('effects');if(!el)return;el.innerHTML='';for(let j=0;j<24;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*100-50)+'px;--dur:'+(1.7+Math.random())+'s;--c:'+['#cba566','#9bb28b','#c98780','#8eaec1','#b3a0be'][j%5];el.appendChild(x)}setTimeout(()=>{el.innerHTML=''},3000)}
function record(){if(recorded||!position.winner)return;recorded=true;settings.played++;if(position.winner===3)settings.draws++;else if(opponent==='ai'&&position.winner===humanSide())settings.aiWins++;else if(opponent==='two')settings.localWins++;save()}
function perform(at){
 if(!position||position.winner||animating)return;
 let before=position,after=E.apply(before,at);if(!after){notice=T('這個位置不能翻轉棋子，請試另一格。','That square cannot flip a disc. Try another.');sfx('invalid');render();return}
 stopWork();stopAnimation();let actor=before.turn;
 if(opponent==='ai'&&actor===humanSide()){pendingUndo=before;undoSnapshot=null}
 position=after;highlight=null;notice='';
 if(opponent==='ai'&&position.turn===humanSide()){undoSnapshot=pendingUndo;pendingUndo=null}
 if(position.winner){undoSnapshot=null;pendingUndo=null;record()}
 persist();animating=true;render();sfx('cover');
 const st=position,reduce=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 animationTimer=setTimeout(()=>{
  animationTimer=null;if(page!=='reversi'||screen!=='play'||position!==st)return;animating=false;
  if(st.winner){let loss=opponent==='ai'&&st.winner===aiSide();sfx(st.winner===3?'draw':loss?'tap':'win');if(!loss)celebrate()}
  render();if(!st.winner)scheduleAI()
 },reduce?0:290+Math.min(st.last.flips.length,9)*24)
}
function requestMove(kind){
 if(!position||position.winner||animating)return;
 stopWork();let st=position,id=++job,ai=kind==='ai',difficulty=ai?level:'hard',begin=Date.now(),used=false;
 thinking=ai;hinting=!ai;highlight=null;notice='';render();
 function done(at){
  if(used||job!==id||position!==st||page!=='reversi'||screen!=='play')return;
  used=true;if(cpu){cpu.terminate();cpu=null}if(deadlineTimer!==null)clearTimeout(deadlineTimer);deadlineTimer=null;
  let legal=E.moves(st.board,st.n,st.turn),m=legal.find(x=>x.at===at)||legal[0];
  function deliver(){
   if(job!==id||position!==st||page!=='reversi'||screen!=='play')return;
   if(menuOver||document.hidden){workTimer=setTimeout(deliver,150);return}
   workTimer=null;thinking=false;hinting=false;
   if(!m){render();return}
   if(ai)perform(m.at);else{highlight=m;notice=T('建議這一格，可翻轉 '+m.flips.length+' 枚棋子。','Try the highlighted square to flip '+m.flips.length+' disc(s).');render()}
  }
  workTimer=setTimeout(deliver,Math.max(0,(ai?340:100)-(Date.now()-begin)))
 }
 function fallback(){if(used||job!==id)return;try{done(E.chooseAI(st,difficulty,Math.random,{ms:130,nodes:1600}))}catch{done(null)}}
 try{cpu=new Worker('reversi-worker.js?v=1.7');cpu.onmessage=e=>{if(e.data.id===id)done(e.data.move)};cpu.onerror=fallback;cpu.postMessage({id,state:st,difficulty});deadlineTimer=setTimeout(fallback,1600)}catch{workTimer=setTimeout(fallback,10)}
}
function scheduleAI(){if(position&&!position.winner&&opponent==='ai'&&position.turn===aiSide()&&!animating&&!thinking)requestMove('ai')}
function blocked(){return !position||position.winner||animating||thinking||hinting||opponent==='ai'&&position.turn===aiSide()}
function cell(i){if(blocked()||!Number.isInteger(i)||i<0||i>=position.board.length)return;if(position.board[i]!==0){notice=position.board[i]===-1?T('岩石不能落子。','You can’t play on rocks.'):T('請在空格落子。','Choose an empty square.');sfx('invalid');render();return}perform(i)}
function setupHTML(){
 const saved=validSave(resume);
 return '<main class="ipad-setup rev-setup"><div class="setup-nav"><button class="soft-back" data-act="home">‹ '+T('樂園','Park')+'</button><span class="connect-mode-chip">'+T('魔法翻轉棋','Forest Reversi')+'</span><button class="soft-back" data-act="reversi-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="reversi-cover.webp" alt="" draggable="false"><div class="setup-art-caption"><h1>'+T('森林魔法翻轉棋','Forest Reversi')+'</h1><p>'+T('夾住、翻轉、用策略改變棋盤！','Surround, flip and turn the tide!')+'</p></div></div><section class="setup-sheet"><h2>'+T('選擇玩法','Game mode')+'</h2><div class="rev-mode-grid">'+modes.map(x=>'<button class="memory-choice rev-mode-choice '+(mode===x[0]?'selected':'')+'" data-act="reversi-mode" data-val="'+x[0]+'" aria-pressed="'+(mode===x[0])+'"><span class="rev-mode-symbol">'+x[5]+'</span><span><b>'+T(x[1],x[2])+'</b><small>'+T(x[3],x[4])+'</small></span></button>').join('')+'</div><h3 class="setup-label">'+T('棋盤大小','Board size')+'</h3><div class="rev-size-grid">'+sizes.map(x=>'<button class="memory-choice '+(n===x[0]?'selected':'')+'" data-act="reversi-size" data-val="'+x[0]+'" aria-pressed="'+(n===x[0])+'"><b>'+x[0]+' × '+x[0]+'</b><small>'+T(x[1],x[2])+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('棋子外觀','Piece style')+'</h3><div class="rev-theme-grid">'+[['classic','經典黑白','Classic black & white'],['celestial','日月魔法','Sun & moon']].map(x=>'<button class="memory-choice rev-theme-choice '+(theme===x[0]?'selected':'')+'" data-act="reversi-theme" data-val="'+x[0]+'" aria-pressed="'+(theme===x[0])+'"><span>'+disc(1,0,0,x[0])+disc(2,0,0,x[0])+'</span><b>'+T(x[1],x[2])+'</b></button>').join('')+'</div><h3 class="setup-label">'+T('和誰一起玩？','Who will you play?')+'</h3><div class="versus-tiles"><button class="versus-tile '+(opponent==='ai'?'selected':'')+'" data-act="reversi-match" data-val="ai"><span class="versus-pawns">'+token(1,3,'forest')+'</span><b>'+T('挑戰 AI','Play AI')+'</b><small>'+T('單人','Solo')+'</small></button><button class="versus-tile '+(opponent==='two'?'selected':'')+'" data-act="reversi-match" data-val="two"><span class="versus-pawns duo">'+token(1,3,'forest')+token(2,3,'forest')+'</span><b>'+T('雙人對戰','Two players')+'</b><small>'+T('同機輪流','Share this device')+'</small></button></div>'+(opponent==='ai'?''+AIDifficulty.tiles('reversi-level',level,{details:true})+'':'')+FirstTurn.markup('reversi',opponent)+'<div class="rev-settings">'+toggleRow(T('顯示合法落點','Show legal moves'),'reversi-assist',assist)+toggleRow(T('顯示預計翻棋數','Show flip counts'),'reversi-preview',preview)+'</div><div class="setup-cta">'+(saved?'<button class="primary big-primary" data-act="reversi-resume">'+T('繼續上次','Resume saved game')+' ›</button><button class="secondary" data-act="reversi-start">'+T('開始新局','Start new game')+'</button>':'<button class="primary big-primary" data-act="reversi-start">'+T('開始遊戲','Play now')+' ›</button>')+'</div></section></div></main>'
}
function playerCard(p,c){
 let active=!position.winner&&position.turn===p;
 return '<section class="rev-player '+(active?'active':'')+' side-'+p+'"><div class="rev-player-top">'+disc(p)+'<div class="rev-player-name"><b>'+name(p)+'</b><small>'+side(p)+'</small></div>'+(active?'<span class="rev-turn">'+T('回合','Turn')+'</span>':'')+'</div><div class="rev-score"><strong>'+c.pieces[p]+'</strong><small>'+T('棋子','discs')+'</small>'+(mode==='stars'?'<span>★ '+c.stars[p]+' × '+E.BONUS+'</span><strong>'+c.score[p]+'</strong><small>'+T('總分','points')+'</small>':'')+'</div></section>'
}
function boardHTML(){
 const l=E.moves(position.board,n,position.turn),legal=new Map(l.map(m=>[m.at,m])),last=position.last,starSet=new Set(position.stars),oldSet=animating?new Set(last?.flips):new Set(),suggested=new Set(highlight?.flips||[]);
 return '<div class="rev-board rev-n'+n+'" style="--n:'+n+'" role="group" aria-label="'+T('黑白棋棋盤','Reversi board')+'">'+position.board.map((p,i)=>{
  let m=legal.get(i),r=i/n|0,c=i%n,star=starSet.has(i),mark=assist&&m&&!position.winner&&!thinking&&!animating&&!hinting&&!(opponent==='ai'&&position.turn===aiSide()),count=mark&&preview;
  let classes=['rev-cell',(r+c)%2?'alt':'',p===-1?'rev-rock':'',p>0?'occupied':'',star?'rev-star':'',last?.at===i?'rev-last':'',highlight?.at===i?'rev-hint':'',suggested.has(i)?'rev-hint-disc':'',animating&&last?.at===i?'rev-newly-placed':''].join(' ');
  let label=T('位置 ','Square ')+(r+1)+', '+(c+1)+' · '+(p===-1?T('岩石','Rock'):p?side(p):T('空格','Empty'))+(star?' · '+T('星星格','Star'):'')+(m&&assist?' · '+T('翻轉 ','Flip ')+m.flips.length:'');
  return '<button class="'+classes+'" data-act="reversi-cell" data-val="'+i+'" aria-label="'+label+'" '+(blocked()?'disabled':'')+'>'+(p===-1?'<span class="rev-rock-shape" aria-hidden="true">◆</span>':p?disc(p,oldSet.has(i)?3-p:0,oldSet.has(i)?Math.min(last.flips.indexOf(i),9)*24:0):star?'<span class="rev-star-symbol" aria-hidden="true">★</span>':'')+(star&&p>0?'<span class="rev-star-corner" aria-hidden="true">★</span>':'')+(mark?'<span class="rev-legal '+(count?'has-number':'')+'">'+(count?m.flips.length:'')+'</span>':'')+'</button>'
 }).join('')+'</div>'
}
function message(){
 if(position.winner)return position.winner===3?T('平手！','A draw!'):opponent==='ai'&&position.winner===aiSide()?T('再接再厲！下一局繼續加油。','Good try! Let’s play again.'):name(position.winner)+T('獲勝！',' wins!');
 if(notice)return notice;
 let pass=position.passed?name(position.passed)+T('無棋可下，跳過回合。',' has no move; turn passed. ')+' ':'';
 if(animating)return T('翻轉 '+position.last.flips.length+' 枚棋子！','Flipping '+position.last.flips.length+' disc(s)!');
 if(thinking)return pass+name(aiSide())+T('正在思考…',' is thinking…');
 if(hinting)return T('正在尋找好棋步…','Finding a move…');
 return pass+name(position.turn)+T('的回合，選擇一個空格。','’s turn. Choose an empty square.')
}
function playHTML(){
 let count=E.counts(position),finished=!!position.winner,empty=position.board.filter(p=>p===0).length;
 return '<main class="rev-play rev-skin-'+theme+'"><div class="table-title"><button class="soft-back" data-act="reversi-back">‹ '+T('返回設定','Back to setup')+'</button><div><h1>'+T('森林魔法翻轉棋','Forest Reversi')+'</h1><p>'+modeName()+' · '+n+' × '+n+'</p></div><button class="soft-back" data-act="reversi-help">'+T('玩法？','Help')+'</button></div><div class="rev-layout"><div class="rev-status"><div class="rev-players">'+playerCard(1,count)+playerCard(2,count)+'</div><div class="rev-rule-note">'+(mode==='reverse'?T('棋子較少者獲勝','Fewest discs wins'):mode==='stars'?T('每個星星格 +3 分','+3 points per star'):T('棋子較多者獲勝','Most discs wins'))+' · '+T('剩餘空格 ','Empty squares ')+empty+'</div><div class="rev-message" role="status">'+message()+'</div></div><div class="rev-board-wrap">'+boardHTML()+'</div><div class="rev-tools"><div class="control-dock rev-dock"><button class="secondary" data-act="reversi-hint" '+(blocked()?'disabled':'')+'>✦ '+T('提示','Hint')+'</button>'+(opponent==='ai'?'<button class="secondary" data-act="reversi-undo" '+(!canUndo()?'disabled':'')+'>↶ '+T('悔棋','Undo')+'</button>':'')+'<button class="secondary" data-act="reversi-aid-play" aria-pressed="'+assist+'">'+(assist?'●':'○')+' '+T('落點','Moves')+'</button></div>'+(finished&&!animating?'<div class="rev-result"><strong>'+message()+'</strong><span>'+T('⭐ 收藏星星 +1','⭐ Collection star +1')+'</span><button class="primary" data-act="reversi-next">'+T('再玩一局','Play again')+'</button></div>':'')+'</div></div></main>'
}
function action(a,v){
 if(a==='reversi-open'){open();return}
 if(page!=='reversi')return;
 if(!menuOver)confirmIntent=null;
 if(menuOver&&!['reversi-confirm','reversi-cancel'].includes(a))return;
 switch(a){
 case 'reversi-mode':if(screen==='setup'&&E.MODES.includes(v)){mode=v;persist();render()}break;
 case 'reversi-size':if(screen==='setup'&&E.SIZES.includes(Number(v))){n=Number(v);persist();render()}break;
 case 'reversi-theme':if(screen==='setup'&&['classic','celestial'].includes(v)){theme=v;persist();render()}break;
 case 'reversi-match':if(screen==='setup'&&['ai','two'].includes(v)){opponent=v;persist();render()}break;
 case 'reversi-level':if(screen==='setup'&&E.LEVELS.includes(v)){level=v;persist();render()}break;
 case 'reversi-assist':if(screen==='setup'){assist=!assist;persist();render()}break;
 case 'reversi-preview':if(screen==='setup'){preview=!preview;persist();render()}break;
 case 'reversi-start':if(screen==='setup'){if(validSave(resume))confirmNew();else requestStart()}break;
 case 'reversi-confirm':if(menuOver&&confirmIntent?.id===String(v)&&confirmIntent.resume===resume&&screen==='setup'){confirmIntent=null;closeModal();requestStart()}break;
 case 'reversi-cancel':if(confirmIntent?.id===String(v)){confirmIntent=null;closeModal()}break;
 case 'reversi-resume':resumeGame();break;
 case 'reversi-cell':if(screen==='play')cell(Number(v));break;
 case 'reversi-help':guide();break;
 case 'reversi-hint':if(screen==='play'&&!blocked())requestMove('hint');break;
 case 'reversi-aid-play':if(screen==='play'){assist=!assist;persist();render()}break;
 case 'reversi-undo':undo();break;
 case 'reversi-back':if(screen==='play')setup();break;
 case 'reversi-next':if(screen==='play'&&position?.winner&&!animating)requestStart();break;
 }
}
return {action,markup:()=>screen==='play'&&position?playHTML():setupHTML(),exit,home:()=>goHome()};
})();
