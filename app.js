'use strict';
const R=Rules,$=id=>document.getElementById(id);
const defaults={lang:'zh',sound:true,music:true,musicTrack:'random',musicVolume:35,soundVolume:75,skin:'forest',face:false,played:0,aiWins:0,draws:0,localWins:0,classicSkin:'symbols'};
let settings;try{settings={...defaults,...JSON.parse(localStorage.getItem('hcl-v1')||'{}')}}catch(e){settings={...defaults}}
let page='home',family='gomoku',mode='g13',match='ai',difficulty='normal',state=null,history=[],selection=null,hint=null,score=[0,0,0],worker=null,job=0,thinking=false,menuOver=false,recorded=false,flash='',audioCtx=null,startedSound=false,category='classic',bestOf=1,turnLimit=0,roundNo=1,remainingMs=0,lastTick=Date.now(),setupStep='board',setupMore=false;
const T=(zh,en)=>settings.lang==='en'?en:zh;
const labels={
g9:['迷你五子棋','Mini Gomoku','9 × 9','五子連線','Five in a row'],g13:['森林五子棋','Forest Gomoku','13 × 13','五子連線','Five in a row'],g15:['標準五子棋','Classic Gomoku','15 × 15','五子連線','Five in a row'],
c3:['經典 OOXX','Classic Tic-Tac-Toe','3 × 3','三顆連線','3 in a row'],c4:['進階 OOXX','Advanced Tic-Tac-Toe','4 × 4','三顆連線','3 in a row'],c5:['挑戰 OOXX','Challenge Tic-Tac-Toe','5 × 5','四顆連線','4 in a row'],
s3:['小小套疊棋','Little Stack','3 × 3','三連線 · 3 種尺寸','3 in a row · 3 sizes'],s4:['森林套疊棋','Forest Stack','4 × 4','四連線 · 4 種尺寸','4 in a row · 4 sizes'],s5:['超級套疊棋','Mega Stack','5 × 5','四連線 · 4 種尺寸','4 in a row · 4 sizes'],u9:['終極連線棋','Ultimate Lines','9 × 9','九個小棋盤 · 三連線','9 mini boards · 3 in a row']
};
const lvls=AIDifficulty.levels;let roundStarter=1;ParkMusic.normalize();
const classicSkins=[['symbols','OOXX','X & O','✕ ◯'],['forest','森林','Forest','🐻 🐰'],['dino','恐龍','Dinos','🦖 🦕'],['candy','糖果','Candy','🍭 🍬'],['space','星球','Space','🌟 🪐']];
const skins=[['forest','森林','Forest',0],['candy','糖果','Candy',5],['space','星球','Space',10]];
function save(){try{localStorage.setItem('hcl-v1',JSON.stringify(settings))}catch(e){}}
function token(p,z=3,skin=settings.skin,extra=''){return '<span class="token p'+p+' size'+z+' skin-'+skin+' '+extra+'" aria-hidden="true"><i class="ear"></i><i class="ear right"></i><i class="face"><i class="eyes"></i><i class="nose"></i><i class="cheek"></i><i class="cheek right"></i></i></span>'}
function stone(p,extra=''){return '<span class="stone p'+p+' skin-'+settings.skin+' '+extra+'" aria-hidden="true"></span>'}
function nlabel(k){return T(labels[k][0],labels[k][1])}
function classicActive(){return R.MODES[mode]?.type==='classic'&&family==='ooxx'}
function classicIcon(p){if(settings.classicSkin==='forest')return p===1?'🐻':'🐰';if(settings.classicSkin==='dino')return p===1?'🦖':'🦕';if(settings.classicSkin==='candy')return p===1?'🍭':'🍬';if(settings.classicSkin==='space')return p===1?'🌟':'🪐';return p===roundStarter?'✕':'◯'}
function classicToken(p,extra=''){if(settings.classicSkin==='forest')return token(p,3,'forest',extra);if(settings.classicSkin==='symbols')return '<span class="classic-mark p'+(p===roundStarter?1:2)+' '+extra+'" aria-hidden="true"><span></span></span>';return '<span class="classic-emoji p'+p+' '+extra+'" aria-hidden="true">'+classicIcon(p)+'</span>'}
function playerName(p){if(classicActive()){let id=settings.classicSkin;if(id==='symbols')return p===roundStarter?'X':'O';if(id==='dino')return p===1?T('暴龍','T-Rex'):T('長頸龍','Longneck');if(id==='candy')return p===1?T('棒棒糖','Lollipop'):T('糖果','Candy');if(id==='space')return p===1?T('星星','Star'):T('星球','Planet')}return p===1?T('熊熊','Bear'):T('兔兔','Bunny')}
function avatar(p){return classicActive()?classicIcon(p):p===1?'🐻':'🐰'}
function titleTag(){return '<button class="brand" data-act="home" aria-label="'+T('回首頁','Home')+'"><span class="mark brand-mark"><img src="icon.png?v=1.2" class="brand-icon" alt="" width="45" height="45"></span><div><strong>'+T('歡樂遊戲樂園','Happy Game Land')+'</strong><span>'+T('Happy Game Land','歡樂遊戲樂園')+'</span></div></button>'}
function header(){return '<header class="topbar">'+titleTag()+'<div class="top-actions"><button class="pill countpill" data-act="collection" aria-label="'+T('收藏','Collection')+'"><span class="header-star" aria-hidden="true">★</span> '+settings.played+'</button><button class="iconbtn" data-act="sound" aria-label="'+T('音效','Sound effects')+'" title="'+T('音效','Sound effects')+'">'+(settings.sound?'<span class="ui-icon speaker" aria-hidden="true"></span>':'<span class="ui-icon speaker muted" aria-hidden="true"></span>')+'</button><button class="iconbtn" data-act="music" aria-label="'+T('背景音樂','Music')+'" title="'+T('背景音樂','Music')+'">'+(settings.music?'<span class="ui-icon music-on" aria-hidden="true">♫</span>':'<span class="ui-icon music-off" aria-hidden="true">♫</span>')+'</button><button class="iconbtn" data-act="settings" aria-label="'+T('設定','Settings')+'"><span class="ui-icon gear" aria-hidden="true">⚙</span></button></div></header>'}
function home(){
 const items=[
  ['gomoku','gomoku-cover.webp',T('五子棋','Gomoku'),T('3 種棋盤','3 boards'),'family','gomoku'],
  ['ooxx','ooxx-cover.webp',T('OOXX 井字棋','Tic-Tac-Toe'),T('經典 · 套疊 · 終極','Classic · Stack · Ultimate'),'family','ooxx'],
  ['connect','connect-cover.webp',T('森林四子棋','Forest Four'),T('經典 · 抽底 · 翻轉','Classic · Pop Out · Flip'),'connect-open',''],
  ['sort','sort-workshop.webp',T('魔法彩色工坊','Magic Color Lab'),T('2 個工坊 · 無限關卡','2 workshops · Endless puzzles'),'sort-open',''],
  ['memory','memory-cover.webp',T('森林記憶翻牌','Forest Memory'),T('經典 · 關聯 · 超級','Classic · Smart · Super'),'memory-open',''],
  ['block','block-cover.webp',T('魔法積木樂園','Magic Blocks'),T('放置 · 消除 · 連擊','Place · Clear · Combo'),'block-open',''],
  ['dark','dark-cover.webp',T('森林暗棋','Forest Dark Chess'),T('經典 · 迷你 · 雙人與 AI','Classic · Mini · AI & two players'),'dark-open',''],
  ['reversi','reversi-cover.webp',T('森林魔法翻轉棋','Forest Reversi'),T('經典 · 障礙 · 星星 · 反轉','Classic · Rocks · Stars · Reverse'),'reversi-open',''],
  ['golf','golf-cover.webp',T('森林迷你高爾夫','Forest Mini Golf'),T('4 個主題 · 36 洞','4 worlds · 36 holes'),'golf-open','']
 ];
 return '<main class="park-home"><section class="park-hero"><div class="park-hero-copy"><h1>'+T('歡樂遊戲樂園','Happy Game Land')+'</h1><p>'+T('今天想玩什麼？','What shall we play today?')+'</p></div></section><div class="park-games">'+items.map(([id,src,title,sub,act,val])=>'<button class="game-card park-game '+id+'" data-act="'+act+'" data-val="'+val+'"><div class="park-card-art"><img src="'+src+'" alt="" draggable="false"></div><div class="park-card-content"><div><h2>'+title+'</h2><p>'+sub+'</p></div><span class="park-play" aria-hidden="true"><i></i></span></div></button>').join('')+'</div><div class="park-foot"><span>'+T('無廣告 · 親子同樂','Ad-free · Family fun')+'</span><button class="park-record" data-act="stats">'+T('遊戲紀錄','My records')+' <span aria-hidden="true">›</span></button></div></main>'
}
function option(action,value,chosen,main,sub,icon=''){return '<button class="option '+(chosen?'selected':'')+'" data-act="'+action+'" data-val="'+value+'" aria-pressed="'+chosen+'">'+(icon?'<span>'+icon+'</span>':'')+'<b>'+main+'</b><small>'+sub+'</small></button>'}
function segment(action,value,selected,text){return '<button class="segment '+(selected?'selected':'')+'" data-act="'+action+'" data-val="'+value+'" aria-pressed="'+selected+'">'+text+'</button>'}
function setup(){
 const ooxx=family==='ooxx',name=T(ooxx?'OOXX 井字棋':'五子棋',ooxx?'Tic-Tac-Toe':'Gomoku'),art=ooxx?'ooxx-cover.webp':'gomoku-cover.webp';
 const modes=ooxx?(category==='classic'?['c3','c4','c5']:category==='stack'?['s3','s4','s5']:['u9']):['g9','g13','g15'];
 const cat=ooxx?'<div class="category-tabs">'+segment('category','classic',category==='classic',T('經典','Classic'))+segment('category','stack',category==='stack',T('套疊','Stack'))+segment('category','ultimate',category==='ultimate',T('終極','Ultimate'))+'</div>':'';
 const themes=ooxx&&category==='classic'?'<h3 class="setup-label">'+T('棋子外觀','Pieces')+'</h3><div class="theme-options">'+classicSkins.map(([id,zh,en,icon])=>'<button class="theme-option '+(settings.classicSkin===id?'selected':'')+'" data-act="classic-skin" data-val="'+id+'" aria-pressed="'+(settings.classicSkin===id)+'"><span>'+icon+'</span><small>'+T(zh,en)+'</small></button>').join('')+'</div>':'';
 const series=ooxx?'<button class="setup-more" data-act="setup-more" aria-expanded="'+setupMore+'"><span>'+T('進階比賽設定','Match settings')+'</span><span>'+(setupMore?'−':'+')+'</span></button>'+(setupMore?'<div class="match-settings"><div class="match-setting"><b>'+T('比賽局數','Series')+'</b><div class="segments">'+segment('best-of',1,bestOf===1,T('單局','Single'))+segment('best-of',3,bestOf===3,T('三戰兩勝','Best of 3'))+segment('best-of',5,bestOf===5,T('五戰三勝','Best of 5'))+'</div></div><div class="match-setting"><b>'+T('每回合時間','Time per turn')+'</b><div class="segments">'+segment('turn-limit',0,turnLimit===0,T('不限時','Untimed'))+segment('turn-limit',10,turnLimit===10,T('10 秒','10 sec'))+segment('turn-limit',30,turnLimit===30,T('30 秒','30 sec'))+'</div></div></div>':''):'';
 const boards='<div class="setup-board-grid">'+modes.map(k=>{const n=R.MODES[k].n||3,type=R.MODES[k].type;return '<button class="setup-board-choice '+(k===mode?'selected':'')+'" data-act="mode" data-val="'+k+'" aria-pressed="'+(k===mode)+'"><span class="mini-choice-board '+type+'" style="--n:'+Math.min(n,15)+'">'+(type==='stack'?token(1,3,'forest')+token(2,2,'forest'):type==='classic'?'<i class="mini-x">×</i><i class="mini-o">○</i>':type==='gomoku'?'<i class="mini-stone"></i><i class="mini-stone light"></i>':'<i class="mini-x">×</i>')+'</span><b>'+labels[k][2]+'</b><small>'+nlabel(k)+'</small></button>'}).join('')+'</div>';
 const boardStep='<h2>'+T('選擇玩法','Choose your board')+'</h2>'+cat+boards+themes;
 const versusStep='<h2>'+T('和誰一起玩？','Who will you play?')+'</h2><div class="versus-tiles"><button class="versus-tile '+(match==='ai'?'selected':'')+'" data-act="match" data-val="ai" aria-pressed="'+(match==='ai')+'"><span class="versus-pawns">'+token(1,3,'forest')+'</span><b>'+T('挑戰電腦','Play AI')+'</b><small>'+T('單人遊戲','Solo')+'</small></button><button class="versus-tile '+(match==='two'?'selected':'')+'" data-act="match" data-val="two" aria-pressed="'+(match==='two')+'"><span class="versus-pawns duo">'+token(1,3,'forest')+token(2,3,'forest')+'</span><b>'+T('雙人對戰','Two players')+'</b><small>'+T('同機輪流','Share this device')+'</small></button></div>'+(match==='ai'?'<h3 class="setup-label">'+T('對手難度','Opponent')+'</h3>'+AIDifficulty.tiles('difficulty',difficulty,{details:true})+'':'<div class="setting-row face-option"><span>'+T('面對面模式（直向）','Face-to-face (portrait)')+'</span><button class="switch '+(settings.face?'on':'')+'" data-act="face" role="switch" aria-checked="'+settings.face+'"><span></span></button></div>')+FirstTurn.markup(family,match)+series;
 const isBoard=setupStep==='board';
 return '<main class="ipad-setup"><div class="setup-nav"><button class="soft-back" data-act="'+(isBoard?'home':'setup-back')+'">‹ <span>'+T(isBoard?'樂園':'上一步',isBoard?'Park':'Back')+'</span></button><div class="setup-steps" aria-label="'+T('設定步驟','Setup steps')+'"><span class="'+(isBoard?'active':'done')+'">1</span><i></i><span class="'+(!isBoard?'active':'')+'">2</span></div><button class="soft-back" data-act="rules">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="'+art+'" alt="" draggable="false"><div class="setup-art-caption"><h1>'+name+'</h1><p>'+nlabel(mode)+'</p></div></div><section class="setup-sheet">'+(isBoard?boardStep:versusStep)+'<div class="setup-cta"><button class="primary big-primary" data-act="'+(isBoard?'setup-next':'start')+'">'+T(isBoard?'下一步':'開始遊戲',isBoard?'Continue':'Play now')+' <span class="cta-arrow">›</span></button></div></section></div></main>'
}
function playerPortrait(p){
 if(classicActive())return classicToken(p);
 return token(p,3,settings.skin);
}
function playerPanel(p){let active=state.turn===p&&!state.winner;let tray='';if(state.type==='stack'){tray='<div class="tray">'+Array.from({length:state.sizes},(_,j)=>{let z=j+1,count=state.stock[p][z],can=active&&(!thinking)&&!(match==='ai'&&p===2)&&count>0;let s=selection?.z===z&&active&&selection.from===undefined;return '<button class="supply '+(s?'selected':'')+'" data-act="supply" data-val="'+z+'" data-p="'+p+'" aria-label="'+T('尺寸','Size')+' '+z+', '+T('剩餘','Remaining')+' '+count+'" '+(!can?'disabled':'')+'>'+token(p,z)+'<div><b>×'+count+'</b><small>'+['','S','M','L','XL'][z]+'</small></div></button>'}).join('')+'</div>'}
return '<section class="player p'+p+(active?' active':'')+'"><div class="avatar" aria-hidden="true">'+playerPortrait(p)+'</div><div class="name">'+playerName(p)+'</div><div class="role">'+(p===1?T('玩家 1','Player 1'):match==='ai'?AIDifficulty.icon(difficulty,true)+T(' AI · ',' AI · ')+T(lvls.find(x=>x[0]===difficulty)[2],lvls.find(x=>x[0]===difficulty)[3]):T('玩家 2','Player 2'))+'</div><div class="score">'+score[p]+' <small>'+T('勝','wins')+'</small></div>'+(active?'<div class="turntag">'+T('本回合','Current turn')+'</div>':'')+tray+'</section>'}
function getMessage(){if(state.winner)return state.winner===3?T('平手！','It’s a draw!'):playerName(state.winner)+T('獲勝！',' wins!');if(thinking)return avatar(2)+' '+T('正在思考…','Thinking…');if(state.type==='stack'){if(selection)return T('點選發光位置放置棋子','Tap a glowing space');return avatar(state.turn)+' '+T('選擇棋子或移動棋盤上的棋子','Choose a piece or move one on the board')}
if(state.type==='ultimate')return avatar(state.turn)+' '+(state.target!==null?T('在發光的小棋盤落子','Play in the highlighted mini board'):T('可選任意未完成小棋盤','Choose any open mini board'));return avatar(state.turn)+' '+playerName(state.turn)+T(' 的回合','’s turn')}
function hintFor(i){return hint?.to===i}
function boardCell(i){let n=state.n,row=Math.floor(i/n),col=i%n,owner=R.owner(state,i),last=state.last?.to===i,win=state.type!=='ultimate'&&state.line.includes(i),klass='cell';if(last)klass+=' last';if(win)klass+=' win';if(hintFor(i))klass+=' hint';let inner='';
if(state.type==='gomoku'){
 if(row===0)klass+=' edge-t';if(row===n-1)klass+=' edge-b';if(col===0)klass+=' edge-l';if(col===n-1)klass+=' edge-r';if(row===(n-1)/2&&col===(n-1)/2)klass+=' star';if(owner)inner=stone(owner===roundStarter?1:2,last?'pop':'');
}else if(state.type==='stack'){
 if(selection?.from===i)klass+=' selected';else if(selection&&R.legal(state,{...selection,to:i})&&!thinking)klass+=' legal';
 if(owner){let t=R.top(state,i);inner=token(t.p,t.z,settings.skin,last?'pop':'')}
}else if(owner)inner=state.type==='classic'?classicToken(owner,last?'pop':''):token(owner,3,settings.skin,last?'pop':'');
return '<button class="'+klass+'" data-act="cell" data-val="'+i+'" aria-label="'+T('第','Row ') +(row+1)+T('列，第',', column ')+(col+1)+T('格','')+(owner?' '+playerName(owner):'')+'">'+inner+'</button>'}
function winLine(){if(!['classic','gomoku'].includes(state.type)||state.line.length<2)return '';let n=state.n,a=state.line[0],b=state.line[state.line.length-1],x0=a%n,y0=Math.floor(a/n),x1=b%n,y1=Math.floor(b/n),dx=x1-x0,dy=y1-y0;return '<i class="classic-win-line" style="left:'+(x0+.5)*100/n+'%;top:'+(y0+.5)*100/n+'%;width:'+Math.hypot(dx,dy)*100/n+'%;transform:translateY(-50%) rotate('+Math.atan2(dy,dx)*180/Math.PI+'deg)" aria-hidden="true"></i>'}
function renderBoard(){if(state.type==='ultimate'){let html='';for(let m=0;m<9;m++){let closed=state.major[m],allowed=!closed&&(state.target===null||state.target===m);html+='<div class="mini-board '+(allowed?'allowed ':'')+(closed?'closed ':'')+(state.line.includes(m)?'win':'')+'">'+Array.from({length:9},(_,i)=>boardCell(R.subIndex(m,i))).join('')+(closed?'<div class="closedmark '+(closed===3?'draw':'p'+closed)+'">'+(closed===3?'—':token(closed))+'</div>':'')+'</div>'}return '<div class="board ultimate-board">'+html+'</div>'}
return '<div class="board '+(state.type==='gomoku'?'gomoku-board':state.type==='classic'?'classic-board n'+state.n:'stack-board n'+state.n)+'" style="grid-template-columns:repeat('+state.n+',1fr)">'+state.board.map((_,i)=>boardCell(i)).join('')+winLine()+'</div>'}
function seriesTarget(){return bestOf===5?3:bestOf===3?2:1}
function seriesWinner(){if(family!=='ooxx')return 0;let target=seriesTarget();return score[1]>=target?1:score[2]>=target?2:0}
function seriesDone(){return family==='ooxx'&&(bestOf===1?recorded:!!seriesWinner())}
function seriesText(){return family==='ooxx'?T(' · 第 '+roundNo+' 局',' · Round '+roundNo)+(bestOf>1?T(' · 先得 '+seriesTarget()+' 勝',' · First to '+seriesTarget()+' wins'):''):''}
function clockMarkup(){if(family!=='ooxx'||!turnLimit||state.winner)return '';let seconds=Math.ceil(remainingMs/1000);return '<div class="round-clock '+(seconds<=3?'urgent':'')+'" id="round-clock" aria-label="'+T('剩餘秒數','Seconds remaining')+'"><div class="clock-track"><span id="clock-progress" style="width:'+Math.max(0,remainingMs/(turnLimit*10))+'%"></span></div><b id="clock-seconds">⏱ '+seconds+'s</b></div>'}
function resetClock(){remainingMs=turnLimit*1000;lastTick=Date.now()}
function updateClock(){
 let now=Date.now(),elapsed=Math.max(0,now-lastTick);lastTick=now;
 if(page!=='game'||!state||state.winner||family!=='ooxx'||!turnLimit||menuOver||document.hidden)return;
 remainingMs=Math.max(0,remainingMs-elapsed);
 let clock=$('round-clock'),seconds=$('clock-seconds'),progress=$('clock-progress');
 if(seconds)seconds.textContent='⏱ '+Math.ceil(remainingMs/1000)+'s';if(progress)progress.style.width=remainingMs/(turnLimit*10)+'%';if(clock)clock.classList.toggle('urgent',remainingMs<=3000);
 if(remainingMs<=0){stopAI();state={...state,winner:3-state.turn,line:[],reason:'timeout'};selection=null;hint=null;flash='';finishRound();render()}
}
setInterval(updateClock,100);
function game(){
 const sub=labels[mode][2]+' · '+(match==='ai'?T('單人挑戰','Play AI'):T('雙人對戰','Two players'))+seriesText();
 return '<main class="ipad-game mode-'+state.type+'"><div class="table-title"><button class="soft-back" data-act="leave">‹ <span>'+T('返回','Back')+'</span></button><div><h1>'+nlabel(mode)+'</h1><p>'+sub+'</p></div><button class="soft-back" data-act="rules">'+T('玩法？','Help')+'</button></div><div class="game-layout type-'+state.type+' '+(match==='two'&&settings.face?'face-to-face':'')+(thinking?' thinking':'')+'">'+playerPanel(1)+'<div class="middle"><div class="statusbar" role="status">'+getMessage()+'</div>'+clockMarkup()+'<div class="board-box">'+renderBoard()+'</div><div class="game-controls control-dock"><button class="secondary" data-act="undo" '+(!history.length||recorded?'disabled':'')+'><span class="control-symbol">↶</span>'+T('悔棋','Undo')+'</button><button class="secondary" data-act="hint" '+(thinking||state.winner?'disabled':'')+'><span class="control-symbol">✧</span>'+T('提示','Hint')+'</button><button class="secondary" data-act="restart"><span class="control-symbol">↻</span>'+T('重玩','Restart')+'</button></div><div class="message" role="status">'+(flash||'')+'</div></div>'+playerPanel(2)+'</div></main>'
}
function render(){document.body.dataset.page=page;document.body.dataset.family=family;document.documentElement.lang=settings.lang==='en'?'en':'zh-Hant';$('app').innerHTML=header()+(page==='home'?home():page==='setup'?setup():page==='sort'?SortUI.markup():page==='connect'?ConnectUI.markup():page==='memory'?MemoryUI.markup():page==='block'?BlockUI.markup():page==='dark'?DarkUI.markup():page==='reversi'?ReversiUI.markup():page==='golf'?GolfUI.markup():game());if(page==='golf')GolfUI.mount();}
function playMusic(){ParkMusic.update()}
function wakeAudio(){startedSound=true;try{if(!audioCtx){const AC=window.AudioContext||window.webkitAudioContext;audioCtx=AC?new AC():null}ParkMusic.attach(audioCtx);if(audioCtx?.state==='suspended')audioCtx.resume().catch(()=>{})}catch(e){}playMusic()}
function sfx(kind='tap'){if(!settings.sound||!audioCtx||settings.soundVolume===0)return;try{let ctx=audioCtx,t=ctx.currentTime;let osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=kind==='win'?'triangle':'sine';let freq=kind==='drop'?480:kind==='cover'?280:kind==='win'?780:kind==='invalid'?150:kind==='draw'?360:660;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(kind==='invalid'?100:freq*1.45,t+.06);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,.075*settings.soundVolume/100),t+.013);gain.gain.exponentialRampToValueAtTime(.0001,t+(kind==='win'?.34:.11));osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.36)}catch(e){}}
function toast(s){let old=document.querySelector('.toast');if(old)old.remove();let el=document.createElement('div');el.className='toast';el.textContent=s;document.body.appendChild(el);setTimeout(()=>el.remove(),2200)}
function closeModal(){FirstTurn.cancel();lastTick=Date.now();menuOver=false;$('modal-root').innerHTML=''}
function modal(body,cls=''){lastTick=Date.now();menuOver=true;$('modal-root').innerHTML='<div class="modal-bg" data-act="dismiss"><div class="modal '+cls+'" role="dialog" aria-modal="true">'+body+'</div></div>'}
function closeButton(){return '<button class="primary" style="margin-top:17px" data-act="close">'+T('完成','Done')+'</button>'}
function rules(){let type=R.MODES[mode].type,items;if(type==='gomoku')items=[T('雙方輪流在棋盤交叉點放下一顆棋子。','Take turns placing one stone on an empty intersection.'),T('橫、直或斜方向連成五顆或更多相同棋子即可獲勝。','Make five or more stones in a row, column or diagonal to win.'),T('棋子放下後不能移動。棋盤全滿則平手。','Placed stones stay in place; a full board without a winner is a draw.')];else if(type==='classic')items=[T('雙方輪流選擇一個空格，放下自己的棋子。','Take turns placing your mark in an empty square.'),T('橫、直或斜方向連成 '+R.MODES[mode].k+' 顆相同棋子即可獲勝。','Make '+R.MODES[mode].k+' matching marks in a row, column or diagonal to win.'),T('棋子放下後不能移動，也不能蓋住其他棋子。棋盤全滿且無獲勝者即平手。','Placed marks cannot move or cover other marks. A full board without a winner is a draw.')];else if(type==='stack')items=[T('先點下方或左右側的棋子，選擇空格或比它小的棋子，然後放下。','Choose a piece, then tap an empty space or a smaller piece to cover it.'),T('也能點選自己露在最上面的棋子，再移到合法位置。移開後底下棋子會露出。','Tap one of your visible top pieces to move it. Any piece underneath is revealed.'),T('相同尺寸不能互相覆蓋，只能大蓋小；被蓋住的棋子不能直接移動。','Only larger pieces can cover smaller ones. Covered pieces cannot be moved.'),T('用最上層的棋子連成 '+R.MODES[mode].k+' 顆就獲勝。移棋若露出對手的獲勝線，對手優先獲勝。','Make '+R.MODES[mode].k+' visible pieces in a line. If moving reveals an enemy winning line, the opponent wins first.'),T('同一局面重複三次或達 140 手判平手。','Three repeated positions or 140 moves end in a draw.')];else items=[T('整個棋盤有九個小棋盤，每個小棋盤連成三顆即可取得。','Win a mini board with three pieces in a row.'),T('你落子的小格位置會指定對手下一個小棋盤。例如左上角會送對手去左上小棋盤。','The cell you choose sends your opponent to the corresponding mini board.'),T('若指定的小棋盤已結束，對手可自由選未完成的小棋盤。','When the target board is closed, the opponent may choose any open board.'),T('取得三個連線的小棋盤，即贏得整場遊戲。','Win three mini boards in a line to win the match.')];
if(family==='ooxx'){if(bestOf>1)items.push(T('先取得 '+seriesTarget()+' 勝即贏得系列賽；平手不計入勝場，雙方輪流先手。','The first to win '+seriesTarget()+' rounds wins the series. Draws don’t count as wins. Players alternate who goes first.'));if(turnLimit)items.push(T('每回合限時 '+turnLimit+' 秒，逾時則該局由對手獲勝。開啟說明或設定時暫停計時。','Each turn has '+turnLimit+' seconds; running out of time loses the round. Help and settings pause the timer.'))}
modal('<h2>'+T('玩法說明','How to play')+'</h2><p>'+nlabel(mode)+'</p><ul>'+items.map(i=>'<li>'+i+'</li>').join('')+'</ul>'+closeButton())}
function toggleRow(title,action,on){return '<div class="setting-row"><span>'+title+'</span><button class="switch '+(on?'on':'')+'" role="switch" aria-checked="'+on+'" data-act="'+action+'"><span></span></button></div>'}
function settingsModal(){modal('<h2>'+T('設定','Settings')+'</h2>'+toggleRow(T('棋子與按鈕音效','Sound effects'),'sound',settings.sound)+toggleRow(T('背景音樂','Background music'),'music',settings.music)+ParkMusic.markup()+toggleRow(T('雙人面對面（直向）','Face-to-face (portrait)'),'face',settings.face)+'<div class="setting-row"><span>'+T('語言','Language')+'</span><div class="button-row"><button class="secondary" data-act="lang" data-val="zh">中文</button><button class="secondary" data-act="lang" data-val="en">EN</button></div></div><p>'+T('iPad Safari：分享 → 加入主畫面，即可像 App 一樣遊玩。首次載入後若瀏覽器允許快取，即可離線開啟。','On iPad Safari, use Share → Add to Home Screen. After the first visit, offline play works if the browser allows caching.')+'</p>'+closeButton());}
function collection(){modal('<h2>⭐ '+T('棋子收藏','Piece collection')+'</h2><p>'+T('完成遊戲即可獲得星星，解鎖新配色。','Earn a star for every completed game to unlock new colors.')+'</p><div class="collection-grid">'+skins.map(([id,zh,en,need])=>'<button class="skin-card '+(settings.skin===id?'selected':'')+'" data-act="skin" data-val="'+id+'" '+(settings.played<need?'disabled':'')+'>'+token(1,3,id)+T(zh,en)+'<small>'+(settings.played<need?'🔒 '+need+' ⭐':settings.skin===id?T('使用中','Selected'):T('已解鎖','Unlocked'))+'</small></button>').join('')+'</div>'+closeButton())}
function statsModal(){modal('<h2>'+T('遊戲紀錄','Game records')+'</h2><div class="stats-grid"><div><strong>'+settings.played+'</strong>'+T('完成場數','Games')+'</div><div><strong>'+settings.aiWins+'</strong>'+T('挑戰成功','AI wins')+'</div><div><strong>'+settings.draws+'</strong>'+T('平手','Draws')+'</div></div><p>'+T('星星與紀錄儲存在此裝置。','Stars and records are stored on this device.')+'</p>'+closeButton())}
function confirmAction(action){modal('<h2>'+T('確定嗎？','Are you sure?')+'</h2><p>'+T('目前這局尚未完成，棋局將重置。','This game is unfinished and the board will be reset.')+'</p><div class="button-row"><button class="secondary" data-act="close">'+T('繼續玩','Keep playing')+'</button><button class="primary" data-act="'+action+'">'+T('確定','Confirm')+'</button></div>')}
function confetti(){let el=$('effects');el.innerHTML='';if(match==='ai'&&state.winner===2)return;for(let j=0;j<40;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*160-80)+'px;--dur:'+(2+Math.random()*1.7)+'s;--c:'+['#efb651','#8dc18a','#eaa1ab','#b6a1de','#89c8d6'][j%5]+';animation-delay:'+(Math.random()*.5)+'s';el.appendChild(x)}setTimeout(()=>el.innerHTML='',4300)}
function resultModal(){
 if(!state?.winner||page!=='game')return;
 let p=state.winner,draw=p===3,loss=match==='ai'&&p===2,champ=seriesWinner(),finished=seriesDone(),series=family==='ooxx'&&bestOf>1;
 let headline=series&&finished?playerName(champ)+T(' 贏得系列賽！',' wins the series!'):(draw?T('平手！','A draw!'):loss?T('再接再厲！','Keep it up!'):playerName(p)+T('獲勝！',' wins!'));
 let nextLabel=series?(finished?T('開始新系列','New series'):T('下一局','Next round')):T('再玩一局','Play again');
 modal('<div class="bigicon">'+(draw?'🤝':loss?'🌱':'🏆')+'</div><h2>'+headline+'</h2><p>'+(draw?T('你們都是森林棋王！','Two brilliant players!'):loss?T('每一次挑戰都讓你更厲害。','Every challenge makes you better.'):T('太棒了！棋盤上的小英雄！','Amazing, little board game hero!'))+'</p>'+(state.reason==='revealed'?'<p>'+T('移開棋子後露出了對手的獲勝線。','Moving revealed the opponent’s winning line.')+'</p>':'')+(state.reason==='timeout'?'<p>'+T('本回合時間到了！','Time ran out this turn!')+'</p>':'')+(series?'<div class="series-result"><b>'+playerName(1)+' '+score[1]+'</b><span>·</span><b>'+score[2]+' '+playerName(2)+'</b></div>'+(!finished?'<p>'+T('先取得 '+seriesTarget()+' 場勝利','First to '+seriesTarget()+' wins')+'</p>':''):'')+'<p>⭐ +1 '+T('收藏星星','collection star')+'</p><div class="button-row"><button class="secondary" data-act="close">'+T('查看棋盤','View board')+'</button><button class="primary" data-act="new-round">'+nextLabel+'</button></div><button class="secondary" style="width:100%;margin-top:12px" data-act="leave-confirm">'+T('回到選單','Back to menu')+'</button>','result')
}
function stopAI(){job++;thinking=false;if(worker){worker.terminate();worker=null}}
function startGame(resetScore=true,starter=1){
 stopAI();if(resetScore){score=[0,0,0];roundNo=1}else if(recorded)roundNo++;
 roundStarter=starter;state=R.newGame(mode);state.turn=roundStarter;
 history=[];selection=null;hint=null;flash='';recorded=false;page='game';resetClock();closeModal();render();window.scrollTo(0,0);scheduleAI()
}
function requestStart(resetScore=true,restart=false){const force=restart?roundStarter:!resetScore&&recorded&&family==='ooxx'&&bestOf>1?3-roundStarter:null;FirstTurn.choose(family,match,p=>startGame(resetScore,p),{force,remember:!restart})}
function nextGame(){requestStart(seriesDone())}
function goHome(){if(page==='golf')GolfUI.exit();if(page==='sort')SortUI.exit();if(page==='connect')ConnectUI.exit();if(page==='memory')MemoryUI.exit();if(page==='block')BlockUI.exit();if(page==='dark')DarkUI.exit();if(page==='reversi')ReversiUI.exit();stopAI();page='home';state=null;closeModal();render();window.scrollTo(0,0)}
function goSetup(){stopAI();page='setup';state=null;closeModal();render();window.scrollTo(0,0)}
function scheduleAI(){if(!state||state.winner||page!=='game'||match!=='ai'||state.turn!==2)return;thinking=true;selection=null;render();let id=++job;let st=state;let begin=Date.now();let used=false;function done(move){if(used)return;used=true;function deliver(){if(job!==id||page!=='game'||state!==st)return;if(menuOver||document.hidden){setTimeout(deliver,150);return}thinking=false;if(!move||!R.legal(state,move))move=R.moves(state,state.turn,false)[0];if(move)perform(move);else{render();toast(T('沒有合法棋步','No legal move'))}}setTimeout(deliver,Math.max(0,420-(Date.now()-begin)))}
 try{worker=new Worker('ai-worker.js?v=1.5.2');worker.onmessage=e=>{worker?.terminate();worker=null;if(e.data.id===id)done(e.data.move)};worker.onerror=()=>{worker?.terminate();worker=null;done(R.moves(st)[0])};worker.postMessage({state:st,difficulty,id})}
 catch(e){setTimeout(()=>done(R.chooseAI(st,difficulty)),20)}
}
function finishRound(){
 if(!state?.winner||recorded)return;recorded=true;settings.played++;
 if(state.winner===3)settings.draws++;else{score[state.winner]++;if(match==='ai'&&state.winner===1)settings.aiWins++;if(match==='two')settings.localWins++}
 save();sfx(state.winner===3?'draw':state.winner===2&&match==='ai'?'tap':'win');confetti();let st=state;setTimeout(()=>{if(state===st&&page==='game')resultModal()},560)
}
function perform(m){
 updateClock();if(state.winner)return;let next=R.apply(state,m);if(!next){flash=T('這裡不能放喔！','You can’t play there!');sfx('invalid');render();return}
 let covered=state.type==='stack'&&R.top(state,m.to);history.push(state);state=next;selection=null;hint=null;flash='';sfx(covered?'cover':'drop');resetClock();finishRound();render();if(!state.winner)scheduleAI()
}
function clickCell(i){if(state.winner){resultModal();return}if(thinking||(match==='ai'&&state.turn===2))return;hint=null;flash='';
if(state.type!=='stack'){if(R.legal(state,{to:i}))perform({to:i});else{sfx('invalid');toast(T('請選擇合法的空格','Choose a legal empty space'))}return}
if(selection){if(selection.from===i){selection=null;render();return}let m={...selection,to:i};if(R.legal(state,m)){perform(m);return}}
let t=R.top(state,i);if(t&&t.p===state.turn){selection={from:i};sfx();render();return}
if(!selection){flash=T('先選擇一顆棋子喔！','Choose a piece first!');sfx('invalid')}else{flash=T('大棋子才能蓋住小棋子。','Only a larger piece can cover a smaller one.');sfx('invalid')}render()}
function undo(){if(!history.length)return;if(match==='ai'&&history.length===1&&history[0].turn===2&&!recorded){toast(T('請先完成自己的棋步。','Make your own move first.'));return}if(recorded){toast(T('已完成的棋局不能悔棋，請再玩一局。','Finished games can’t be undone. Start a new round.'));return}stopAI();state=history.pop();if(match==='ai'&&state.turn===2&&history.length)state=history.pop();selection=null;hint=null;flash='';resetClock();closeModal();render();scheduleAI()}
let hintJob=0;
function showHint(){if(thinking||state.winner)return;let st=state;let id=++hintJob;flash=T('正在尋找好棋步…','Looking for a good move…');render();const finish=m=>{if(page!=='game'||state!==st||hintJob!==id||!m)return;hint=m;if(st.type==='stack')selection=m.from!==undefined?{from:m.from}:{z:m.z};flash=T('試試看發光的格子！','Try the glowing space!');render()};try{let w=new Worker('ai-worker.js?v=1.5.2');w.onmessage=e=>{w.terminate();finish(e.data.move)};w.onerror=()=>{w.terminate();finish(R.moves(st)[0])};w.postMessage({state:st,difficulty:'hard',id})}catch(e){setTimeout(()=>finish(R.chooseAI(st,'normal')),10)}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-act]');if(!b||b.disabled)return;let a=b.dataset.act,v=b.dataset.val;if(a==='dismiss'){if(e.target===b)closeModal();return}wakeAudio();if(a.startsWith('first-')){sfx();FirstTurn.action(a,v);return}if(FirstTurn.active())return;if(a.startsWith('golf-')){if(a==='golf-open'){stopAI();page='golf';closeModal();window.scrollTo(0,0)}sfx();GolfUI.action(a,v);return}if(a.startsWith('reversi-')){if(a==='reversi-open'){stopAI();page='reversi';closeModal();window.scrollTo(0,0)}if(a!=='reversi-cell')sfx();ReversiUI.action(a,v);return}if(a.startsWith('dark-')){if(a==='dark-open'){stopAI();page='dark';closeModal();window.scrollTo(0,0)}if(a!=='dark-cell')sfx();DarkUI.action(a,v);return}if(a.startsWith('memory-')){if(a==='memory-open'){stopAI();page='memory';closeModal();window.scrollTo(0,0)}if(a!=='memory-card')sfx();MemoryUI.action(a,v);return}if(a.startsWith('block-')){if(a==='block-open'){stopAI();page='block';closeModal();window.scrollTo(0,0)}if(a!=='block-cell'&&a!=='block-piece')sfx();BlockUI.action(a,v);return}if(a.startsWith('connect-')){if(a==='connect-open'){stopAI();page='connect';closeModal();window.scrollTo(0,0)}if(a!=='connect-drop')sfx();ConnectUI.action(a,v);return}if(a.startsWith('sort-')){if(a==='sort-open'){stopAI();page='sort';closeModal();window.scrollTo(0,0)}if(a!=='sort-jar')sfx();SortUI.action(a,v);return}if(!['cell','supply','sound','music'].includes(a))sfx();switch(a){
case 'home': if(page==='golf'){GolfUI.home();break}if(page==='reversi'){ReversiUI.home();break}if(page==='dark'){DarkUI.home();break}if(page==='memory'){MemoryUI.home();break}if(page==='block'){BlockUI.home();break}if(page==='connect'){ConnectUI.home();break}if(page==='game'&&!state.winner&&state.moves)confirmAction('home-confirm');else goHome();break;
case 'home-confirm':goHome();break;
case 'family':family=v;setupStep='board';setupMore=false;category='classic';mode=v==='gomoku'?'g13':'c3';bestOf=1;turnLimit=0;page='setup';render();window.scrollTo(0,0);break;
case 'setup-next':setupStep='versus';render();window.scrollTo(0,0);break;
case 'setup-back':setupStep='board';render();window.scrollTo(0,0);break;
case 'setup-more':setupMore=!setupMore;render();break;
case 'category':category=v;mode=v==='classic'?'c3':v==='stack'?'s3':'u9';render();break;
case 'classic-skin':if(classicSkins.some(x=>x[0]===v)){settings.classicSkin=v;save();render()}break;
case 'best-of':bestOf=Number(v);render();break;
case 'turn-limit':turnLimit=Number(v);render();break;
case 'mode':mode=v;render();break;
case 'match':match=v;render();break;
case 'difficulty':difficulty=v;render();break;
case 'start':if(page==='setup')requestStart();break;
case 'supply':if(Number(b.dataset.p)===state.turn&&!thinking){selection=selection?.z===Number(v)&&selection.from===undefined?null:{z:Number(v)};hint=null;flash='';sfx();render()}break;
case 'cell':clickCell(Number(v));break;
case 'rules':rules();break;
case 'settings':settingsModal();break;
case 'collection':collection();break;
case 'stats':statsModal();break;
case 'sound':settings.sound=!settings.sound;save();if(settings.sound)sfx();render();if(menuOver)settingsModal();break;
case 'music-track':ParkMusic.setTrack(v);break;
case 'music-next':ParkMusic.next();break;
case 'music':settings.music=!settings.music;save();playMusic();render();if(menuOver)settingsModal();break;
case 'face':settings.face=!settings.face;save();render();if(menuOver)settingsModal();break;
case 'lang':settings.lang=v;save();render();settingsModal();break;
case 'skin':if(skins.find(x=>x[0]===v)?.[3]<=settings.played){settings.skin=v;save();render();collection()}break;
case 'close':closeModal();break;
case 'undo':undo();break;
case 'hint':showHint();break;
case 'restart':if(!state.winner&&state.moves)confirmAction('restart-confirm');else if(state.winner)nextGame();else requestStart(false,true);break;
case 'restart-confirm':requestStart(false,true);break;
case 'new-round':nextGame();break;
case 'leave':if(!state.winner&&state.moves)confirmAction('leave-confirm');else goSetup();break;
case 'leave-confirm':goSetup();break;
}});
document.addEventListener('input',e=>{const kind=e.target.dataset?.audioVolume;if(kind)ParkMusic.slider(kind,e.target.value)});
document.addEventListener('visibilitychange',()=>{lastTick=Date.now();if(document.hidden)$('music').pause();else playMusic()});
render();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
