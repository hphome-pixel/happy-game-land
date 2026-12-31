/* Magic Blocks — pointer dragging and tap-to-place share the same atomic engine. */
const BlockUI=(()=>{
'use strict';
const E=BlockRules,KEY='hgl-blocks-v1',MODES=[['classic','經典無限','Classic endless','不限時間','No time limit'],['mission','分數任務','Score mission','達成目標分數','Reach a score target'],['ice','冰晶挑戰','Ice crystals','消除所有冰晶','Clear every crystal'],['race','雙人競賽','Two-player race','輪流 90 秒挑戰','90 seconds each']];
let screen='setup',n=8,mode='classic',difficulty='normal',theme='wood',run=null,history=[],hintCells=[],pending=null,destructive=null,confirmSerial=0,selected=-1,notice='',elapsed=0,lastTick=0,best={},resume=null,loaded=false,player=1,raceScores=[],raceSeed=0,recorded=false,drag=null,suppressUntil=0,animationTimer=null,clearing=[],raceStatus='';
const modeName=()=>{let m=MODES.find(x=>x[0]===mode);return T(m[1],m[2])};
const fmt=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
function valid(s){return s&&E.sizes.includes(s.n)&&E.modes.includes(s.mode)&&Array.isArray(s.board)&&s.board.length===s.n*s.n&&s.board.every(x=>Number.isInteger(x)&&x>=0&&x<=6)&&Array.isArray(s.pieces)&&s.pieces.length===3&&s.pieces.every(p=>p===null||Number.isInteger(p.color)&&p.color>=1&&p.color<=6&&Array.isArray(p.shape)&&p.shape.length>0&&p.shape.length<=9&&p.shape.every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=4)))&&Array.isArray(s.ice)&&s.ice.every(i=>Number.isInteger(i)&&i>=0&&i<s.board.length)&&Number.isFinite(s.score)&&Number.isFinite(s.seed)&&['playing','stuck'].includes(s.status)}
function upgrade(s){return {...s,difficulty:E.levelOf(s),swaps:Number.isInteger(s.swaps)?Math.max(0,Math.min(2,s.swaps)):2}}
function bestKey(){return mode+':'+n+':'+difficulty}
function bestValue(){return Math.max(best[bestKey()]||0,difficulty==='normal'?best[mode+':'+n]||0:0)}
function load(){if(loaded)return;loaded=true;try{let v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){best=v.best||{};if(valid(v.resume?.run)&&v.resume.run.mode!=='race')resume={...v.resume,run:upgrade(v.resume.run),history:(Array.isArray(v.resume.history)?v.resume.history:[]).filter(valid).slice(-8).map(upgrade)}}}catch{}}
function saveData(){try{localStorage.setItem(KEY,JSON.stringify({best,resume}))}catch{}}
function saveRun(){if(run&&run.mode!=='race'){resume=['playing','stuck'].includes(run.status)?{run,elapsed,theme,history:history.slice(-8)}:null;saveData()}}
function clearMotion(){if(animationTimer!==null)clearTimeout(animationTimer);animationTimer=null;clearing=[];pending=null;cancelDrag()}
function exit(){destructive=null;tick();saveRun();clearMotion();screen='setup';run=null;lastTick=0}
function open(){load();exit();render();window.scrollTo(0,0)}
function help(){modal('<h2>'+T('積木消除玩法','How to play')+'</h2><ul>'+[
 T('拖曳積木到空白格，或先點選積木再點選左上角的放置格。','Drag a piece into empty cells, or select it and tap its top-left placement cell.'),
 T('填滿整行或整列就消除，分數依消除數量與連擊增加。','Fill an entire row or column to clear it and earn combo points.'),
 T('每次提供三個積木；放完後自動生成下一組。兔兔和熊熊可在任何棋盤旋轉，其他難度限 6×6。','Three pieces arrive per batch. Use them all for the next batch. Bunny and Bear can rotate on any board; other levels on 6×6.'),
 T('單人可悔棋、取得放置提示，每局有兩次免費更換剩餘積木。雙人競賽不提供救援，雙方使用相同種子。','Solo: undo, placement hints and two replacements of remaining pieces. Race uses the same seed for both players without assists.'),
 T('兔兔會在可能卡住剩餘積木時提醒；最後一塊放不下時，自動使用一次更換機會救援。冰晶挑戰會優先提示消除冰晶的位置。','Bunny warns before a placement that blocks the remaining tray and automatically uses one swap to rescue an unusable final piece. Ice hints prioritize crystals.'),
 T('遊戲中按「返回」會保留單人進度；回到設定後可繼續上次，或確認開始新局。','Back saves solo progress. In setup, resume your game or confirm starting a new one.'),
 T('任務模式要達到目標分數；冰晶模式要清除所有有冰晶的格子；雙人競賽輪流 90 秒，獲得較高分數者獲勝。','Reach the score in Mission, clear all ice crystals in Ice, or take turns for 90 seconds in Race.')
 ].map(t=>'<li>'+t+'</li>').join('')+'</ul>'+closeButton())}
// Destructive actions have no direct route from the live control dock.
function inRace(){return mode==='race'&&screen==='play'&&run&&raceStatus!=='won'}
function requestConfirm(action){
 const data={
  start:[T('確定要開始新局？','Start a new game?'),T('目前有未完成的單人遊戲。開始新局會清除該局棋盤、分數、積木及悔棋紀錄，最高紀錄不受影響。','An unfinished solo game is saved. Starting over replaces its board, score, pieces and undo history. Best scores remain.'),T('保留進度','Keep progress'),T('放棄進度並開始','Discard and start')],
  finish:[T('確定結束本局？','Finish this game?'),T('結束後將不能繼續這個棋盤。你仍可以返回設定保存進度，稍後再試。','You will not be able to continue this board after finishing. You can go back to save your progress and try later.'),T('繼續遊戲','Keep playing'),T('確認結束','Finish game')],
  back:[T('確定離開雙人競賽？','Leave the race?'),T('雙人競賽的本局進度將不會保存。','This race cannot be resumed.'),T('繼續競賽','Continue race'),T('確認離開','Leave race')],
  home:[T('確定離開雙人競賽？','Leave the race?'),T('雙人競賽的本局進度將不會保存。','This race cannot be resumed.'),T('繼續競賽','Continue race'),T('確認離開','Leave race')]
 }[action];
 if(!data)return;cancelDrag();
 const token=String(++confirmSerial);
 destructive={action,token,screen,run,resume};
 modal('<h2>'+data[0]+'</h2><p>'+data[1]+'</p><div class="button-row block-confirm-actions"><button class="primary" data-act="block-confirm-cancel" data-val="'+token+'">'+data[2]+'</button><button class="secondary block-destructive" data-act="block-confirm-do" data-val="'+token+'">'+data[3]+'</button></div>');
}
function applyConfirm(token){
 const intent=destructive;
 if(!menuOver||!intent||String(token)!==intent.token||screen!==intent.screen||run!==intent.run||resume!==intent.resume)return;
 destructive=null;
 if(intent.action==='start'&&screen==='setup'&&mode!=='race'&&valid(resume?.run)){start();return}
 if(intent.action==='finish'&&screen==='play'&&run?.status==='stuck'){closeModal();finishStuck();return}
 if(intent.action==='back'&&inRace()){setup();return}
 if(intent.action==='home'&&inRace()){goHome();return}
 closeModal()
}
function cancelConfirm(token){if(!destructive||String(token)!==destructive.token)return;destructive=null;closeModal()}
function home(){if(inRace()){requestConfirm('home');return}goHome()}
function setup(){destructive=null;tick();saveRun();clearMotion();screen='setup';run=null;lastTick=0;closeModal();render();window.scrollTo(0,0)}
function start(seed){destructive=null;clearMotion();run=E.state(n,mode,seed,difficulty);history=[];hintCells=[];elapsed=0;lastTick=Date.now();selected=-1;notice='';screen='play';recorded=false;player=1;raceScores=[];raceSeed=run.initialSeed;raceStatus='playing';closeModal();saveRun();render();window.scrollTo(0,0)}
function resumeGame(){if(screen!=='setup'||!valid(resume?.run))return;destructive=null;clearMotion();let prior=upgrade(resume.run);run=E.autoRescue(prior);history=resume.history||[];hintCells=[];difficulty=run.difficulty;n=run.n;mode=run.mode;theme=resume.theme==='jelly'?'jelly':'wood';elapsed=Math.max(0,Number(resume.elapsed)||0);lastTick=Date.now();selected=-1;notice=run!==prior?rescueNotice():'';screen='play';recorded=false;raceStatus='playing';closeModal();saveRun();render();window.scrollTo(0,0)}
function tick(){if(page!=='block'||screen!=='play'||!run||raceStatus==='handoff'||raceStatus==='won'||run.status!=='playing')return;let now=Date.now();if(lastTick&&!document.hidden&&!menuOver)elapsed+=Math.min(1250,Math.max(0,now-lastTick));lastTick=now;
 let el=$('block-clock');if(el)el.textContent=fmt(mode==='race'?Math.max(0,90000-elapsed):elapsed);
 if(mode==='race'&&elapsed>=90000){run={...run,status:'over'};end();render()}
}
setInterval(tick,250);
function celebrate(){const el=$('effects');if(!el)return;el.innerHTML='';for(let j=0;j<28;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*120-60)+'px;--dur:'+(1.6+Math.random()*1.2)+'s;--c:'+['#f3c264','#8bbba0','#e9a2aa','#a9a0dd','#76b7e1'][j%5];el.appendChild(x)}setTimeout(()=>el.innerHTML='',3250)}
function end(){
 if(mode==='race'){raceScores[player-1]=run.score;if(player===1){raceStatus='handoff';lastTick=0;sfx('win');return}raceStatus='won';if(recorded)return;recorded=true;settings.played++;if(raceScores[0]===raceScores[1])settings.draws++;else settings.localWins++;save();sfx('win');celebrate();return}
 if(recorded)return;recorded=true;settings.played++;save();let key=bestKey();best[key]=Math.max(bestValue(),run.score);saveRun();sfx(run.status==='won'?'win':'draw');if(run.status==='won')celebrate()
}
function nextRace(){if(raceStatus!=='handoff')return;clearMotion();player=2;run=E.state(n,'race',raceSeed,difficulty);history=[];hintCells=[];elapsed=0;lastTick=Date.now();selected=-1;notice='';raceStatus='playing';render()}
function rescueNotice(){return T('🐰 兔兔幫你更換了一個小積木！剩餘更換：','🐰 Bunny swapped in a smaller piece! Swaps left: ')+run.swaps+'/2'}
function select(i){if(!run||run.status!=='playing'||!run.pieces[i]||raceStatus!=='playing')return;selected=selected===i?-1:i;hintCells=[];pending=null;notice='';render()}
function place(r,c,index=selected,confirmed=false){
 if(!run||raceStatus!=='playing'||run.status!=='playing')return false;
 pending=null;
 if(!E.legal(run,index,r,c)){notice=T('這裡放不下，試試其他位置。','That piece does not fit. Try another space.');sfx('invalid');render();return false}
 if(!confirmed&&E.warn(run,index,r,c)){
  clearMotion();selected=index;hintCells=[];pending={state:run,index,r,c,cells:E.cells(run,run.pieces[index],r,c)};
  notice=T('這樣放會讓剩餘積木無法全部放完。','The remaining pieces will not all fit after this move.');render();return false
 }
 let next=E.place(run,index,r,c);if(!next)return false;
 if(mode!=='race'){history.push(run);history=history.slice(-8)}
 run=next;selected=-1;hintCells=[];if(mode!=='race'){let k=bestKey();best[k]=Math.max(bestValue(),run.score)}notice=run.autoRescued?rescueNotice():run.lastCleared.length?(run.combo>1?'Combo ×'+run.combo+' · ':'')+'+'+run.lastGain+' ✦':'+'+run.lastGain;
 clearing=run.lastCleared.slice();sfx(clearing.length?'cover':'drop');if(animationTimer!==null)clearTimeout(animationTimer);
 if(clearing.length){let expected=run;animationTimer=setTimeout(()=>{animationTimer=null;if(run===expected&&page==='block'){clearing=[];render()}},460)}
 if(['won','over'].includes(run.status))end();else saveRun();render();return true
}
function rotate(){if(selected<0||!run)return;let out=E.rotate(run,selected);if(out){clearMotion();run=out;hintCells=[];notice='';saveRun();render();sfx()}}
function undo(){if(!run||mode==='race'||!history.length||!['playing','stuck'].includes(run.status))return;clearMotion();let prior=history.pop();run={...prior,swaps:Math.min(prior.swaps,run.swaps),lastCleared:[],lastGain:0,autoRescued:false};selected=-1;hintCells=[];notice=T('已撤回上一步','Last move undone');lastTick=Date.now();saveRun();render();sfx()}
function swap(){if(!run)return;let out=E.replace(run);if(!out)return;clearMotion();history.push(run);history=history.slice(-8);run=out;selected=-1;hintCells=[];notice=T('已更換剩餘積木','Remaining pieces replaced');lastTick=Date.now();saveRun();render();sfx()}
function showBlockHint(){if(!run)return;let h=E.hint(run);if(!h)return;clearMotion();for(let k=0;k<h.rotation;k++)run=E.rotate(run,h.index)||run;selected=h.index;hintCells=h.cells;notice=mode==='ice'?T('試試有標記的位置，幫助清除冰晶！','Try the marked spaces to help clear crystals!'):T('試試有標記的位置！','Try the marked spaces!');saveRun();render();sfx()}
function confirmPlacement(){let p=pending;if(!p||p.state!==run)return;place(p.r,p.c,p.index,true)}
function cancelPlacement(){if(!pending)return;pending=null;notice=T('試試其他空格，保留積木的位置。','Try another space to leave room for the pieces.');render()}
function finishStuck(){if(run?.status!=='stuck')return;run={...run,status:'over'};hintCells=[];end();render()}
function dimensions(piece){return [Math.max(...piece.shape.map(p=>p[0]))+1,Math.max(...piece.shape.map(p=>p[1]))+1]}
function pieceHTML(piece,extra=''){if(!piece)return '<span class="block-used">✓</span>';let [h,w]=dimensions(piece);return '<span class="block-piece '+extra+'" style="--piece-cols:'+w+';--piece-rows:'+h+'">'+Array.from({length:h*w},(_,i)=>'<i class="'+(piece.shape.some(([r,c])=>r===Math.floor(i/w)&&c===i%w)?'block-cube bc'+piece.color:'block-empty')+'"></i>').join('')+'</span>'}
function setupHTML(){const saved=valid(resume?.run),resumeFirst=saved&&mode!=='race';return '<main class="ipad-setup block-setup"><div class="setup-nav"><button class="soft-back" data-act="home">‹ '+T('樂園','Park')+'</button><span class="connect-mode-chip">'+T('魔法積木','Magic Blocks')+'</span><button class="soft-back" data-act="block-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="block-cover.webp" alt=""><div class="setup-art-caption"><h1>'+T('魔法積木樂園','Magic Blocks')+'</h1><p>'+T('放置、消除、連擊！','Place, clear and combo!')+'</p></div></div><section class="setup-sheet"><h2>'+T('積木外觀','Block style')+'</h2><div class="memory-opponents">'+[['wood','森林木製','Woodland wood'],['jelly','柔霧糖果','Soft candy']].map(x=>'<button class="memory-choice '+(theme===x[0]?'selected':'')+'" data-act="block-theme" data-val="'+x[0]+'"><b>'+T(x[1],x[2])+'</b></button>').join('')+'</div><h3 class="setup-label">'+T('棋盤','Board')+'</h3><div class="memory-size-grid block-sizes">'+E.sizes.map((z,i)=>'<button class="memory-choice '+(n===z?'selected':'')+'" data-act="block-size" data-val="'+z+'"><b>'+z+' × '+z+'</b><small>'+T(['小棋盤','標準','大棋盤'][i],['Small','Standard','Large'][i])+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('積木難度','Difficulty')+'</h3><div class="opponent-tiles block-levels">'+lvls.map((l,i)=>'<button class="opponent-tile '+(difficulty===l[0]?'selected':'')+'" data-act="block-level" data-val="'+l[0]+'" aria-pressed="'+(difficulty===l[0])+'"><span class="opponent-level">'+l[1]+'</span><b>'+T(l[2],l[3])+'</b><small>'+T(['智慧救援','適中','進階','隨機挑戰'][i],['Smart rescue','Balanced','Advanced','Random challenge'][i])+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('遊戲模式','Game mode')+'</h3><div class="block-mode-grid">'+MODES.map((m,i)=>'<button class="memory-choice '+(mode===m[0]?'selected':'')+'" data-act="block-mode" data-val="'+m[0]+'"><span>'+['∞','◎','❄','⚑'][i]+'</span><b>'+T(m[1],m[2])+'</b><small>'+T(m[3],m[4])+'</small></button>').join('')+'</div><div class="setup-cta">'+(resumeFirst?'<button class="primary big-primary" data-act="block-resume">'+T('繼續上次','Resume saved game')+' ›</button><button class="secondary" data-act="block-start">'+T('開始新局','Start new game')+'</button>':'<button class="primary big-primary" data-act="block-start">'+(mode==='race'?T('開始雙人競賽','Start race'):T('開始遊戲','Play now'))+' ›</button>'+(saved?'<button class="secondary" data-act="block-resume">'+T('繼續上次單人遊戲','Resume solo game')+'</button>':''))+'</div></section></div></main>'}
function playHTML(){
 const stuck=run.status==='stuck',finished=['won','over'].includes(run.status),level=lvls.find(l=>l[0]===difficulty);
 let status=mode==='mission'?T('目標 ','Goal ')+run.target:mode==='ice'?T('剩餘冰晶 ','Crystals left ')+run.ice.length:mode==='race'?T('玩家 ','Player ')+player:T('最高紀錄 ','Best ')+Math.max(bestValue(),run.score);
 let result='';if(finished){const title=mode==='race'?raceStatus==='handoff'?T('玩家 1 完成！','Player 1 finished!'):raceScores[0]===raceScores[1]?T('平手！','A tie!'):T('玩家 '+(raceScores[0]>raceScores[1]?1:2)+' 獲勝！','Player '+(raceScores[0]>raceScores[1]?1:2)+' wins!'):run.status==='won'?T('挑戰完成！','Challenge complete!'):T('積木放不下了！','No space left!');
 result='<div class="block-result"><h2>'+title+'</h2><p>'+(raceStatus==='won'?'P1 '+raceScores[0]+' · P2 '+raceScores[1]:T('分數 ','Score ')+run.score)+'</p>'+(raceStatus==='handoff'?'<button class="primary" data-act="block-race-next">'+T('玩家 2 開始','Player 2 start')+' ›</button>':'<span>⭐ +1 '+T('收藏星星','collection star')+'</span><button class="primary" data-act="block-next">'+T('再玩一局','Play again')+' ↻</button>')+'</div>'}
 return '<main class="block-play block-theme-'+theme+'"><div class="table-title"><button class="soft-back" data-act="block-back">‹ '+(mode==='race'?T('返回','Back'):T('返回設定','Back to setup'))+'</button><div><h1>'+T('魔法積木樂園','Magic Blocks')+'</h1><p>'+n+' × '+n+' · '+modeName()+' · '+T(level[2],level[3])+'</p></div><button class="soft-back" data-act="block-help">'+T('玩法？','Help')+'</button></div><div class="block-game-layout"><div class="block-side"><div class="block-score"><small>'+T('分數','Score')+'</small><b>'+run.score+'</b></div><div class="block-score"><small>'+status+'</small><b id="block-clock">'+fmt(mode==='race'?Math.max(0,90000-elapsed):elapsed)+'</b></div><div class="block-notice '+(pending?'block-notice-warning':'')+'" role="status">'+(stuck?T('積木暫時放不下。可以悔棋、更換或結束本局。','No space for these pieces. Undo, replace or finish.'):notice||T('拖曳積木，或點選積木後再點空格。','Drag a piece, or select it and tap a cell.'))+'</div></div><div class="block-main"><div class="block-board" id="block-board" style="--n:'+n+'" aria-label="'+T('積木棋盤','Block board')+'">'+run.board.map((c,i)=>'<button class="block-cell '+(c?'filled bc'+c:'')+(run.ice.includes(i)?' icy':'')+(clearing.includes(i)?' clearing':'')+(hintCells.includes(i)?' block-hint':'')+(pending?.cells.includes(i)?' block-warning-cell':'')+'" data-act="block-cell" data-val="'+i+'" aria-label="'+T('第 '+(Math.floor(i/n)+1)+' 列 '+(i%n+1)+' 格','Row '+(Math.floor(i/n)+1)+' column '+(i%n+1))+'" '+(finished||stuck?'disabled':'')+'>'+(run.ice.includes(i)?'<span>❄</span>':'')+'</button>').join('')+'</div>'+(finished?result:'<div class="block-tray" aria-label="'+T('積木','Pieces')+'">'+run.pieces.map((p,i)=>'<button class="block-tray-slot '+(selected===i?'selected':'')+'" data-act="block-piece" data-val="'+i+'" aria-label="'+T('積木 ','Piece ')+(i+1)+'" '+(p&&!stuck?'':'disabled')+'>'+pieceHTML(p)+'</button>').join('')+'</div>'+(pending?'<div class="block-warning" role="group" aria-label="'+T('放置提醒','Placement warning')+'"><span>'+T('🐰 換個位置，還是繼續放置？','🐰 Try another space or place anyway?')+'</span><div><button class="secondary" data-act="block-warn-cancel">'+T('換個位置','Try another space')+'</button><button class="primary" data-act="block-warn-confirm">'+T('仍要放置','Place anyway')+'</button></div></div>':'')+(E.canRotate(run)||mode!=='race'?'<div class="block-controls control-dock">'+(E.canRotate(run)?'<button class="secondary" data-act="block-rotate" '+(selected<0||stuck?'disabled':'')+'>↻ '+T('旋轉','Rotate')+'</button>':'')+(mode!=='race'?'<button class="secondary" data-act="block-undo" '+(!history.length?'disabled':'')+'>↶ '+T('悔棋','Undo')+'</button><button class="secondary" data-act="block-hint" '+(stuck?'disabled':'')+'>✦ '+T('提示','Hint')+'</button><button class="secondary" data-act="block-swap" '+(!run.swaps?'disabled':'')+'>⇄ '+T('更換','Swap')+' ('+run.swaps+'/2)</button>':'')+'</div>':'')+(stuck?'<button class="secondary block-finish-safe" data-act="block-finish">'+T('結束本局','Finish game')+'</button>':''))+'</div></div></main>'
}
function erasePreview(){if(typeof document.querySelectorAll==='function')for(const el of document.querySelectorAll('.block-preview'))el.classList.remove('block-preview','bc1','bc2','bc3','bc4','bc5','bc6')}
function cancelDrag(){if(drag?.ghost)drag.ghost.remove();drag=null;erasePreview()}
function boardGeometry(){let board=$('block-board');if(!board||typeof board.querySelector!=='function')return null;let a=board.querySelector('[data-val="0"]'),b=board.querySelector('[data-val="1"]');if(!a||!b)return null;let x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return {x:x.left,y:x.top,step:y.left-x.left,size:x.width}}
function moveDrag(e){
 if(!drag||e.pointerId!==drag.id||page!=='block'||!run)return;
 if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<8)return;
 let p=run.pieces[drag.index],geo=boardGeometry();if(!p||!geo||!geo.step)return;let [h,w]=dimensions(p);
 if(!drag.active){drag.active=true;selected=drag.index;let ghost=document.createElement('div');ghost.className='block-ghost block-theme-'+theme;ghost.innerHTML=pieceHTML(p,'drag-piece');document.body.appendChild(ghost);drag.ghost=ghost}
 e.preventDefault();let left=e.clientX-w*geo.step/2,top=e.clientY-h*geo.step-16;
 let r=Math.round((top-geo.y)/geo.step),c=Math.round((left-geo.x)/geo.step);drag.r=r;drag.c=c;drag.ghost.style.cssText='left:'+left+'px;top:'+top+'px;--tile:'+geo.size+'px;--space:'+(geo.step-geo.size)+'px';
 erasePreview();if(E.legal(run,drag.index,r,c)){let indices=E.cells(run,p,r,c);drag.ghost.style.opacity='.66';for(let i of indices){let el=document.querySelector('[data-act="block-cell"][data-val="'+i+'"]');if(el)el.classList.add('block-preview','bc'+p.color)}}else drag.ghost.style.opacity='.9'
}
document.addEventListener('pointerdown',e=>{if(page!=='block'||screen!=='play'||menuOver||!run||run.status!=='playing'||(e.button!==undefined&&e.button!==0))return;let b=e.target.closest('[data-act="block-piece"]');if(!b||b.disabled)return;cancelDrag();drag={id:e.pointerId,index:Number(b.dataset.val),x:e.clientX,y:e.clientY,active:false,ghost:null,r:-1,c:-1}});
document.addEventListener('pointermove',moveDrag,{passive:false});
document.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;let d=drag;cancelDrag();if(d.active){suppressUntil=Date.now()+350;selected=d.index;if(!place(d.r,d.c,d.index))render()}});
document.addEventListener('pointercancel',()=>{if(drag){cancelDrag();render()}});
function action(a,v){
 if(!menuOver)destructive=null;
 if(menuOver&&a!=='block-confirm-do'&&a!=='block-confirm-cancel')return;
 switch(a){
 case 'block-open':open();break;
 case 'block-theme':if(screen==='setup'&&['wood','jelly'].includes(v)){theme=v;render()}break;
 case 'block-size':if(screen==='setup'&&E.sizes.includes(Number(v))){n=Number(v);render()}break;
 case 'block-level':if(screen==='setup'&&E.levels.includes(v)){difficulty=v;render()}break;
 case 'block-mode':if(screen==='setup'&&E.modes.includes(v)){mode=v;render()}break;
 case 'block-start':if(screen==='setup'){if(mode!=='race'&&valid(resume?.run))requestConfirm('start');else start()}break;
 case 'block-confirm-do':applyConfirm(v);break;
 case 'block-confirm-cancel':cancelConfirm(v);break;
 case 'block-resume':resumeGame();break;
 case 'block-piece':if(Date.now()>=suppressUntil)select(Number(v));break;
 case 'block-cell':if(Date.now()>=suppressUntil&&selected>=0)place(Math.floor(Number(v)/n),Number(v)%n);break;
 case 'block-rotate':rotate();break;
 case 'block-warn-confirm':confirmPlacement();break;
 case 'block-warn-cancel':cancelPlacement();break;
 case 'block-undo':undo();break;
 case 'block-swap':swap();break;
 case 'block-hint':showBlockHint();break;
 case 'block-finish':if(screen==='play'&&run?.status==='stuck')requestConfirm('finish');break;
 case 'block-help':help();break;
 case 'block-next':if(screen==='play'&&run&&['won','over'].includes(run.status)&& (mode!=='race'||raceStatus==='won'))start();break;
 case 'block-back':if(inRace())requestConfirm('back');else setup();break;
 case 'block-race-next':nextRace();break;
}}
return {action,markup:()=>screen==='play'?playHTML():setupHTML(),exit,home};
})();
