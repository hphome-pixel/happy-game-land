/* Forest Dark Chess — isolated UI, safe local saves, legal-action hints, no live restart. */
const DarkUI=(()=>{
'use strict';
const E=DarkRules,KEY='hgl-dark-v1';
let screen='setup',variant='classic',theme='forest',opponent='ai',level='normal',ranks=true,assist=true,position=null,resume=null,loaded=false,selected=-1,highlight=null,notice='',thinking=false,hinting=false,animating=false,job=0,cpu=null,workTimer=null,deadlineTimer=null,animationTimer=null,undoSnapshot=null,pendingUndo=null,confirmIntent=null,confirmSerial=0,recorded=false;
const other=p=>3-p,modeName=()=>variant==='mini'?T('迷你暗棋','Mini dark chess'):T('經典暗棋','Classic dark chess');
const name=p=>opponent==='ai'&&p===2?T(lvls.find(l=>l[0]===level)[2],lvls.find(l=>l[0]===level)[3]):opponent==='ai'?T('你','You'):T('玩家 '+p,'Player '+p);
const faction=side=>side===1?T('紅方','Red'):side===2?(theme==='forest'?T('藍方','Blue'):T('黑方','Black')):T('待翻棋','Undecided');
const glyph=(p)=>E.CHARS[p.kind][p.side-1];
const rankText=kind=>kind==='cannon'?T('跳','Jump'):String(E.RANK[kind]);
const config=()=>({variant,theme,opponent,level,ranks,assist});
function validSave(v){return v&&E.valid(v.position)&&!v.position.winner&&v.config&&['forest','classic'].includes(v.config.theme)&&['ai','two'].includes(v.config.opponent)&&lvls.some(l=>l[0]===v.config.level)&&v.position.mode===v.config.variant}
function persist(){
 if(screen==='play'&&position){
  resume=position.winner?null:{position,config:config(),undoSnapshot,pendingUndo};
 }
 try{localStorage.setItem(KEY,JSON.stringify({config:config(),resume}))}catch{}
}
function applyConfig(c){if(!c)return;if(E.MODES[c.variant])variant=c.variant;if(['forest','classic'].includes(c.theme))theme=c.theme;if(['ai','two'].includes(c.opponent))opponent=c.opponent;if(lvls.some(l=>l[0]===c.level))level=c.level;ranks=c.ranks!==false;assist=c.assist!==false}
function load(){
 if(loaded)return;loaded=true;
 try{let v=JSON.parse(localStorage.getItem(KEY)||'null');if(v){applyConfig(v.config);if(validSave(v.resume))resume=v.resume}}catch{}
}
function stopWork(){job++;thinking=false;hinting=false;if(cpu){cpu.terminate();cpu=null}if(workTimer!==null)clearTimeout(workTimer);workTimer=null;if(deadlineTimer!==null)clearTimeout(deadlineTimer);deadlineTimer=null}
function stopAnimation(){if(animationTimer!==null)clearTimeout(animationTimer);animationTimer=null;animating=false}
function exit(){persist();stopWork();stopAnimation();confirmIntent=null;position=null;selected=-1;highlight=null;screen='setup';notice=''}
function open(){load();exit();render();window.scrollTo(0,0)}
function setup(){persist();stopWork();stopAnimation();confirmIntent=null;position=null;selected=-1;highlight=null;screen='setup';notice='';closeModal();render();window.scrollTo(0,0)}
function home(){goHome()}
function start(){
 stopWork();stopAnimation();confirmIntent=null;position=E.newGame(variant);undoSnapshot=null;pendingUndo=null;selected=-1;highlight=null;notice='';recorded=false;screen='play';closeModal();persist();render();window.scrollTo(0,0)
}
function resumeGame(){
 if(screen!=='setup'||!validSave(resume))return;
 let saved=resume;stopWork();stopAnimation();confirmIntent=null;applyConfig(saved.config);position=saved.position;
 undoSnapshot=E.valid(saved.undoSnapshot)&&!saved.undoSnapshot.winner?saved.undoSnapshot:null;
 pendingUndo=E.valid(saved.pendingUndo)&&!saved.pendingUndo.winner?saved.pendingUndo:null;
 selected=-1;highlight=null;notice='';recorded=false;screen='play';closeModal();persist();render();window.scrollTo(0,0);scheduleAI()
}
function confirmNew(){
 const id=String(++confirmSerial);confirmIntent={id,resume};
 modal('<h2>'+T('確定要開始新局？','Start a new game?')+'</h2><p>'+T('你有尚未完成的暗棋。開始新局會取代原本的棋局，但不會影響遊戲紀錄。','You have a saved dark chess game. Starting a new one replaces it, but your records remain.')+'</p><div class="button-row block-confirm-actions"><button class="primary" data-act="dark-cancel" data-val="'+id+'">'+T('保留進度','Keep progress')+'</button><button class="secondary block-destructive" data-act="dark-confirm" data-val="'+id+'">'+T('放棄進度並開始','Discard and start')+'</button></div>')
}
function piece(p,opts={}){
 const hidden=!p?.open,kind=hidden?'back':p.side+'-'+p.kind,src='dark-'+theme+'-'+kind+'.webp';
 // A hidden piece never emits its identity in the markup.
 let label=hidden?T('未翻開','Face-down'):faction(p.side)+' '+glyph(p)+' · '+T(E.NAMES[p.kind][0],E.NAMES[p.kind][1]);
 return '<span class="dark-piece '+(hidden?'dark-back':'dark-side'+p.side)+' '+(opts.small?'dark-small':'')+'" aria-label="'+label+'"><img src="'+src+'" alt="" draggable="false" decoding="async">'+(!hidden&&theme==='forest'?'<b class="dark-glyph">'+glyph(p)+'</b>':'')+(!hidden&&ranks&&!opts.small?'<span class="dark-rank '+(p.kind==='cannon'?'special':'')+'">'+rankText(p.kind)+'</span>':'')+'</span>'
}
function previewPiece(skin,p){return '<img class="dark-preview-piece" src="dark-'+skin+'-'+p+'.webp" alt="" draggable="false">'}
function rules(){
 modal('<h2>'+T('暗棋玩法','How to play')+'</h2><ul>'+[
 T('雙方輪流翻棋、移動或吃棋。第一顆翻開的棋子決定玩家 1 的陣營；另一方取得另一個陣營。','Take turns flipping, moving or capturing. The first revealed piece assigns player 1 its side and the other player gets the opposite side.'),
 T('只能移動自己已翻開的棋子；一般棋子沿上下左右移動一格，或吃相同等級／較低等級的敵棋。未翻開的棋子不能移動或被吃。','Move only your own revealed pieces. Ordinary pieces move one orthogonal square or capture an enemy of equal/lower rank. Face-down pieces cannot be moved or captured.'),
 T('特例：兵／卒可吃將／帥，將／帥不能吃兵／卒。','Exception: soldiers capture kings, but kings cannot capture soldiers.'),
 T('炮／砲移動到空格時只能走一格；吃棋時沿直線隔著恰好一顆棋子（不論是否翻開），可吃任何已翻開的敵棋。','Cannons move one square into an empty space. To capture a revealed enemy of any rank, jump over exactly one occupied square in a straight line. The screen may be face-down.'),
 T('吃光對手棋子，或讓對手沒有合法操作，即獲勝；同一局面出現三次，或連續 60 回合操作沒有翻棋或吃棋時，判平手。','Win by removing every enemy piece or leaving the opponent no legal action. Threefold repetition or 60 half-turns without flips/captures is a draw.'),
 T('單人模式可悔棋，但若上一輪有人翻開新棋子，為了公平不能撤回該輪。返回設定會保存進度。','Solo undo is available only if neither player revealed a new tile in the previous round. Back to setup saves progress.')
 ].map(t=>'<li>'+t+'</li>').join('')+'</ul>'+closeButton())
}
function rankGuide(){
 let list=E.KINDS.map(kind=>'<div class="dark-guide-row">'+piece({kind,side:1,open:true},{small:true})+piece({kind,side:2,open:true},{small:true})+'<b>'+E.CHARS[kind].join(' / ')+'</b><span>'+(kind==='cannon'?T('隔一顆吃棋','Jump capture'):T('等級 ','Rank ')+E.RANK[kind])+'</span></div>').join('');
 modal('<h2>'+T('棋子等級表','Piece ranks')+'</h2><div class="dark-guide">'+list+'</div><p>'+T('小兵能吃國王；國王不能吃小兵。炮的普通等級為 2，但炮吃棋必須隔一顆，可吃任何等級。','Soldiers capture kings, not vice versa. Cannon rank is 2 when captured; to capture it must jump one screen and may take any rank.')+'</p>'+closeButton())
}
function checkUndo(){return !!undoSnapshot&&opponent==='ai'&&position?.turn===1&&!position.winner&&!thinking&&!animating&&!hinting}
function undo(){
 if(!checkUndo())return;stopWork();stopAnimation();position=undoSnapshot;undoSnapshot=null;pendingUndo=null;selected=-1;highlight=null;notice=T('已撤回上一輪。','Last round undone.');persist();render()
}
function celebrate(){
 let el=$('effects');if(!el)return;el.innerHTML='';for(let j=0;j<24;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*100-50)+'px;--dur:'+(1.7+Math.random())+'s;--c:'+['#cba566','#9bb28b','#c98780','#8eaec1','#b3a0be'][j%5];el.appendChild(x)}setTimeout(()=>{el.innerHTML=''},3000)
}
function record(){
 if(recorded||!position.winner)return;recorded=true;settings.played++;
 if(position.winner===3)settings.draws++;else if(opponent==='ai'&&position.winner===1)settings.aiWins++;else if(opponent==='two')settings.localWins++;
 save()
}
function perform(a){
 if(!position||!E.legal(position,a)||animating)return;
 stopWork();stopAnimation();let before=position,actor=before.turn;
 if(opponent==='ai'&&actor===1){pendingUndo=a.type==='flip'?null:before;undoSnapshot=null}
 position=E.apply(before,a);selected=-1;highlight=null;notice='';
 if(opponent==='ai'&&actor===2){undoSnapshot=a.type==='flip'?null:pendingUndo;pendingUndo=null}
 if(position.winner)record();
 persist();animating=true;render();
 sfx(a.type==='capture'?'cover':a.type==='flip'?'tap':'drop');
 const st=position;const reduce=typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 animationTimer=setTimeout(()=>{
  animationTimer=null;if(page!=='dark'||screen!=='play'||position!==st)return;animating=false;
  if(st.winner){let loss=opponent==='ai'&&st.winner===2;sfx(st.winner===3?'draw':loss?'tap':'win');if(!loss)celebrate();render()}
  else{render();scheduleAI()}
 },reduce?0:280)
}
function requestMove(kind){
 if(!position||position.winner||animating)return;
 stopWork();const st=position,id=++job,ai=kind==='ai',view=E.publicView(st),difficulty=ai?level:'hard',begin=Date.now();
 thinking=ai;hinting=!ai;highlight=null;selected=-1;
 if(!ai)notice=T('正在尋找好棋步…','Finding a move…');render();
 let used=false;
 function done(move){
  if(used||job!==id||position!==st||page!=='dark'||screen!=='play')return;
  used=true;if(cpu){cpu.terminate();cpu=null}if(deadlineTimer!==null)clearTimeout(deadlineTimer);deadlineTimer=null;
  let m=E.legal(st,move)?move:E.actions(st)[0];
  function deliver(){
   if(job!==id||position!==st||page!=='dark'||screen!=='play')return;
   if(menuOver||document.hidden){workTimer=setTimeout(deliver,150);return}
   workTimer=null;thinking=false;hinting=false;
   if(!m){render();return}
   if(ai)perform(m);
   else{highlight=m;selected=m.from??-1;notice=m.type==='flip'?T('試試翻開標記的棋子！','Try flipping the marked tile!'):T('試試這枚棋子與標記的位置！','Try the selected piece and marked square!');render()}
  }
  workTimer=setTimeout(deliver,Math.max(0,(ai?380:140)-(Date.now()-begin)))
 }
 function fallback(){if(used||job!==id)return;try{done(E.chooseAI(view,difficulty))}catch{done(null)}}
 try{cpu=new Worker('dark-worker.js?v=1.6');cpu.onmessage=e=>{if(e.data.id===id)done(e.data.move)};cpu.onerror=fallback;cpu.postMessage({id,state:view,difficulty});deadlineTimer=setTimeout(fallback,1800)}
 catch{workTimer=setTimeout(fallback,10)}
}
function scheduleAI(){if(position&&!position.winner&&opponent==='ai'&&position.turn===2&&!animating&&!thinking)requestMove('ai')}
function cell(i){
 if(!position||position.winner||animating||thinking||hinting||opponent==='ai'&&position.turn===2||!Number.isInteger(i)||i<0||i>=position.board.length)return;
 let p=position.board[i],team=position.teams[position.turn];highlight=null;
 if(p&&!p.open){
  if(selected>=0){selected=-1;notice=T('未翻開的棋子只能翻開。再點一次即可翻棋。','A face-down tile can only be flipped. Tap again to reveal it.');render();return}
  perform({type:'flip',to:i});return
 }
 if(p?.open&&p.side===team){selected=selected===i?-1:i;notice='';sfx();render();return}
 if(selected>=0){
  let a=E.destinations(position,selected).find(m=>m.to===i);
  if(a){perform(a);return}
  notice=T('這裡不能移動或吃棋，請試其他位置。','That move is not allowed. Try another square.');sfx('invalid');render();return
 }
 notice=T('先點選自己的棋子，或翻開一顆棋子。','Choose your own piece or flip a tile.');render()
}
function setupHTML(){
 const saved=validSave(resume);
 return '<main class="ipad-setup dark-setup"><div class="setup-nav"><button class="soft-back" data-act="home">‹ '+T('樂園','Park')+'</button><span class="connect-mode-chip">'+T('森林暗棋','Forest Dark Chess')+'</span><button class="soft-back" data-act="dark-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="dark-cover.webp" alt="" draggable="false"><div class="setup-art-caption"><h1>'+T('森林暗棋','Forest Dark Chess')+'</h1><p>'+T('翻棋、攻守、運氣與策略','Flip, capture and strategize')+'</p></div></div><section class="setup-sheet"><h2>'+T('棋子外觀','Piece style')+'</h2><div class="dark-theme-grid">'+[['forest','森林王國','Forest kingdom'],['classic','經典木製','Traditional wood']].map(x=>'<button class="memory-choice dark-theme-choice '+(theme===x[0]?'selected':'')+'" data-act="dark-theme" data-val="'+x[0]+'" aria-pressed="'+(theme===x[0])+'"><span>'+previewPiece(x[0],'1-king')+previewPiece(x[0],'2-pawn')+'</span><b>'+T(x[1],x[2])+'</b></button>').join('')+'</div><h3 class="setup-label">'+T('棋盤','Board')+'</h3><div class="dark-option-grid">'+[['classic','經典暗棋','Classic','4 × 8 · 32'],['mini','迷你暗棋','Mini','4 × 6 · 24']].map(x=>'<button class="memory-choice '+(variant===x[0]?'selected':'')+'" data-act="dark-mode" data-val="'+x[0]+'" aria-pressed="'+(variant===x[0])+'"><b>'+T(x[1],x[2])+'</b><small>'+x[3]+' '+T('顆','pieces')+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('和誰一起玩？','Who will you play?')+'</h3><div class="versus-tiles"><button class="versus-tile '+(opponent==='ai'?'selected':'')+'" data-act="dark-match" data-val="ai"><span class="versus-pawns">'+token(1,3,'forest')+'</span><b>'+T('挑戰 AI','Play AI')+'</b><small>'+T('單人','Solo')+'</small></button><button class="versus-tile '+(opponent==='two'?'selected':'')+'" data-act="dark-match" data-val="two"><span class="versus-pawns duo">'+token(1,3,'forest')+token(2,3,'forest')+'</span><b>'+T('雙人對戰','Two players')+'</b><small>'+T('同機輪流','Share this device')+'</small></button></div>'+(opponent==='ai'?'<div class="opponent-tiles">'+lvls.map((l,i)=>'<button class="opponent-tile '+(level===l[0]?'selected':'')+'" data-act="dark-level" data-val="'+l[0]+'" aria-pressed="'+(level===l[0])+'"><span class="opponent-level">'+l[1]+'</span><b>'+T(l[2],l[3])+'</b><small>'+T(l[4],l[5])+'</small></button>').join('')+'</div>':'')+'<div class="dark-settings">'+toggleRow(T('顯示棋子等級','Show ranks'),'dark-ranks',ranks)+toggleRow(T('顯示可移動位置','Show legal moves'),'dark-assist',assist)+'</div><div class="setup-cta">'+(saved?'<button class="primary big-primary" data-act="dark-resume">'+T('繼續上次','Resume saved game')+' ›</button><button class="secondary" data-act="dark-start">'+T('開始新局','Start new game')+'</button>':'<button class="primary big-primary" data-act="dark-start">'+T('開始遊戲','Play now')+' ›</button>')+'</div></section></div></main>'
}
function capturedBy(p){
 let side=position.teams[p];if(!side)return [];
 return position.captured.filter(x=>x.side!==side)
}
function playerCard(p){
 let side=position.teams[p],taken=capturedBy(p),active=!position.winner&&position.turn===p;
 let groups=E.KINDS.map(k=>{let list=taken.filter(x=>x.kind===k);return list.length?'<span class="dark-taken-item">'+piece(list[0],{small:true})+'<b>'+list.length+'</b></span>':''}).join('');
 return '<section class="dark-player '+(active?'active ':'')+'side-'+side+'"><div class="dark-player-main">'+piece(side?{kind:'king',side,open:true}:{open:false},{small:true})+'<div><b>'+name(p)+'</b><small>'+faction(side)+'</small></div>'+(active?'<span class="dark-turn">'+T('回合','Turn')+'</span>':'')+'</div><div class="dark-captured-label">'+T('已吃棋子','Captured')+' <strong>'+taken.length+'</strong></div><div class="dark-taken">'+(groups||'<span class="dark-none">—</span>')+'</div></section>'
}
function boardHTML(){
 let targets=selected>=0&&assist?E.destinations(position,selected):[],targetMap=new Map(targets.map(a=>[a.to,a.type]));
 const last=position.last,cols=position.cols;
 return '<div class="dark-board dark-cols-'+cols+'" style="--cols:'+cols+'" role="group" aria-label="'+T('暗棋棋盤','Dark chess board')+'">'+position.board.map((p,i)=>{
  let r=Math.floor(i/cols),c=i%cols,kind=targetMap.get(i),classes=['dark-cell',(r+c)%2?'alt':'',selected===i?'selected':'',kind?'can-'+kind:'',highlight?.to===i?'dark-hint':'',last?.to===i?'dark-last':'',animating&&last?.to===i?'dark-anim-'+last.type:''].join(' ');
  let a=p?.open?faction(p.side)+' '+glyph(p):p?T('未翻開','Face-down'):T('空格','Empty');
  let disabled=position.winner||animating||thinking||hinting||opponent==='ai'&&position.turn===2;
  return '<button class="'+classes+'" style="--col:'+(c+1)+';--row:'+(r+1)+';--pcol:'+(4-r)+';--prow:'+(c+1)+'" data-act="dark-cell" data-val="'+i+'" aria-label="'+T('位置 ','Square ')+(r+1)+', '+(c+1)+' · '+a+'" '+(disabled?'disabled':'')+'>'+(p?piece(p):'<span class="dark-empty"></span>')+(kind?'<i class="dark-target" aria-hidden="true"></i>':'')+'</button>'
 }).join('')+'</div>'
}
function message(){
 if(position.winner){
  return position.winner===3?T('平手！','A draw!'):opponent==='ai'&&position.winner===2?T('再接再厲！下次再挑戰森林高手。','Good try! Challenge the forest again!'):name(position.winner)+T('獲勝！',' wins!')
 }
 if(thinking)return name(2)+T('正在思考…',' is thinking…');
 if(notice)return notice;
 if(!position.teams[1])return T('翻開第一顆棋子，決定你的陣營！','Flip the first tile to choose your side!');
 return name(position.turn)+T('的回合：翻棋或移動自己的棋子。','’s turn: flip or move your piece.')
}
function playHTML(){
 let finished=!!position.winner;
 const result=finished?'<div class="dark-result"><strong>'+message()+'</strong><span>'+T('⭐ 收藏星星 +1','⭐ Collection star +1')+'</span><button class="primary" data-act="dark-next">'+T('再玩一局','Play again')+'</button></div>':'';
 return '<main class="dark-play dark-skin-'+theme+'"><div class="table-title"><button class="soft-back" data-act="dark-back">‹ '+T('返回設定','Back to setup')+'</button><div><h1>'+T('森林暗棋','Forest Dark Chess')+'</h1><p>'+modeName()+' · 4 × '+position.cols+'</p></div><button class="soft-back" data-act="dark-help">'+T('玩法？','Help')+'</button></div><div class="dark-match-layout"><div class="dark-players">'+playerCard(1)+playerCard(2)+'</div><div class="dark-message" role="status">'+message()+'</div>'+boardHTML()+'<div class="dark-dock control-dock"><button class="secondary" data-act="dark-guide">'+T('棋子等級','Ranks')+'</button><button class="secondary" data-act="dark-hint" '+(finished||thinking||hinting||animating||opponent==='ai'&&position.turn===2?'disabled':'')+'>✦ '+T('提示','Hint')+'</button>'+(opponent==='ai'?'<button class="secondary" data-act="dark-undo" '+(!checkUndo()?'disabled':'')+'>↶ '+T('悔棋','Undo')+'</button>':'')+'</div>'+result+'</div></main>'
}
function action(a,v){
 if(!menuOver)confirmIntent=null;
 if(menuOver&&!['dark-confirm','dark-cancel'].includes(a))return;
 switch(a){
 case 'dark-open':open();break;
 case 'dark-theme':if(screen==='setup'&&['classic','forest'].includes(v)){theme=v;persist();render()}break;
 case 'dark-mode':if(screen==='setup'&&E.MODES[v]){variant=v;persist();render()}break;
 case 'dark-match':if(screen==='setup'&&['ai','two'].includes(v)){opponent=v;persist();render()}break;
 case 'dark-level':if(screen==='setup'&&lvls.some(l=>l[0]===v)){level=v;persist();render()}break;
 case 'dark-ranks':if(screen==='setup'){ranks=!ranks;persist();render()}break;
 case 'dark-assist':if(screen==='setup'){assist=!assist;persist();render()}break;
 case 'dark-start':if(screen==='setup'){if(validSave(resume))confirmNew();else start()}break;
 case 'dark-confirm':if(menuOver&&confirmIntent?.id===String(v)&&confirmIntent.resume===resume&&screen==='setup'){confirmIntent=null;start()}break;
 case 'dark-cancel':if(confirmIntent?.id===String(v)){confirmIntent=null;closeModal()}break;
 case 'dark-resume':resumeGame();break;
 case 'dark-cell':if(screen==='play')cell(Number(v));break;
 case 'dark-guide':rankGuide();break;
 case 'dark-help':rules();break;
 case 'dark-hint':if(screen==='play'&&position&&!position.winner&&!thinking&&!hinting&&!animating&&!(opponent==='ai'&&position.turn===2))requestMove('hint');break;
 case 'dark-undo':undo();break;
 case 'dark-back':if(screen==='play')setup();break;
 case 'dark-next':if(screen==='play'&&position?.winner&&!animating)start();break;
 }
}
return {action,markup:()=>screen==='play'&&position?playHTML():setupHTML(),exit,home};
})();
