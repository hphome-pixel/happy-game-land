/* Magic Color Lab — integrated with the shared Happy Game Land navigation and audio. */
const SortUI=(()=>{
'use strict';
const E=SortEngine,KEY='hgl-sort-v1';
const colors=[
 ['#ee758f','#ffb2bf','heart','♥','草莓紅','Strawberry'],['#efb64d','#ffe199','sun','☀','蜂蜜黃','Honey'],
 ['#509fdd','#a7dfff','diamond','◆','天空藍','Sky'],['#65b77b','#a9edb2','leaf','✿','葉子綠','Leaf'],
 ['#9b79d7','#d6bdff','star','★','葡萄紫','Grape'],['#f18d4b','#ffc18b','triangle','▲','蜜桃橘','Peach'],
 ['#3babad','#9be3dd','wave','≈','海洋青','Ocean'],['#c27f54','#f1c39b','square','■','可可棕','Cocoa'],
 ['#ed88c5','#fcc4e9','flower','✾','櫻花粉','Blossom'],['#6974bc','#bdc5fc','moon','☾','靛藍','Indigo'],
 ['#a5c750','#e0ef9e','plus','✚','萊姆綠','Lime'],['#8a96a2','#dce8e9','circle','●','銀灰','Silver']
];
const themes=[
 ['potion','✧','魔法藥水','Potion Lab','把同色藥水裝滿瓶子','Fill matching potion bottles','sort-workshop.webp'],
 ['candy','◆','糖果工坊','Candy Shop','讓糖果回到同一個罐子','Sort the candy into jars','candy-shop.webp']
];
const modes=[
 ['classic','✨','經典／無限','Classic · endless','不限時間，可以一直玩','Relax and play endless puzzles'],
 ['steps','👣','步數挑戰','Move challenge','在指定步數內完成','Solve within the move limit'],
 ['mystery','❔','神秘分類','Mystery sort','下面的顏色暫時隱藏','Reveal hidden colors as you sort'],
 ['frozen','❄️','冰凍容器','Frozen jar','完成一瓶後解凍額外空瓶','Finish one jar to unlock a bonus jar'],
 ['race','🏁','雙人競速','Two-player race','同一裝置，輪流挑戰相同關卡','Take turns solving the same puzzle']
];
let cfg={theme:'potion',level:'easy',mode:'classic'},progress={cleared:0,best:{},stage:1},session=null,screen='themes',selected=-1,hint=null,flash='',busy=false,worker=null,job=0,lastMove=null,clock=0,loaded=false,moving=false,motionTimer=null,motionLayer=null;
const level=()=>E.levels.find(l=>l.id===cfg.level)||E.levels[1];
const theme=()=>themes.find(l=>l[0]===cfg.theme)||themes[0];
const mode=()=>modes.find(l=>l[0]===cfg.mode)||modes[0];
const validConfig=c=>c&&themes.some(t=>t[0]===c.theme)&&E.levels.some(t=>t.id===c.level)&&modes.some(t=>t[0]===c.mode);
const validBoard=(b,l)=>Array.isArray(b)&&b.length>=l.colors+2&&b.length<=l.colors+4&&b.every(t=>Array.isArray(t)&&t.length<=l.cap&&t.every(c=>Number.isInteger(c)&&c>=0&&c<l.colors))&&Array.from({length:l.colors},(_,c)=>b.flat().filter(x=>x===c).length===l.cap).every(Boolean);
function load(){
 if(loaded)return;loaded=true;
 try{
  const data=JSON.parse(localStorage.getItem(KEY)||'null');if(!data)return;
  const migrate=c=>c&&(['crystal','monster'].includes(c.theme)?{...c,theme:'potion'}:c);
  data.cfg=migrate(data.cfg);if(validConfig(data.cfg))cfg=data.cfg;
  if(data.progress&&Number.isInteger(data.progress.cleared))progress={cleared:Math.max(0,data.progress.cleared),best:data.progress.best||{},stage:Math.max(1,Number(data.progress.stage)||1)};
  const s=data.session;if(s)s.cfg=migrate(s.cfg);const l=E.levels.find(x=>x.id===s?.cfg?.level)||level();
  if(s&&validConfig(s.cfg)&&validBoard(s.board,l)&&validBoard(s.initial,l)&&Array.isArray(s.solution)&&Array.isArray(s.history)&&s.history.every(h=>validBoard(h.board,l))&&['playing','handoff','won'].includes(s.status)){
   session=s;screen='themes';session.elapsed=Math.max(0,Number(session.elapsed)||0);
  }
 }catch(e){}
}
function saveSort(){try{localStorage.setItem(KEY,JSON.stringify({cfg,progress,session,screen}))}catch(e){}}
function stopHint(){job++;busy=false;if(worker){worker.terminate();worker=null}}
function tick(){
 if(!clock)return;
 const now=Date.now();if(session&&screen==='play'&&session.status==='playing'&&!document.hidden&&page==='sort'&&!menuOver)session.elapsed+=Math.min(1500,Math.max(0,now-clock));
 clock=now;
 const node=document.getElementById('sort-clock');if(node&&session)node.textContent=formatTime(session.elapsed);
}
function formatTime(t){let ms=Math.max(0,t||0),s=Math.floor(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+(cfg.mode==='race'?'.'+Math.floor(ms/100)%10:'')}
function open(){load();cancelMotion();screen='themes';clock=0;selected=-1;hint=null;flash='';render()}
function exit(){tick();clock=0;cancelMotion();stopHint();saveSort()}
function showSetup(){cancelMotion();stopHint();tick();clock=0;screen='setup';selected=-1;hint=null;flash='';saveSort();render();window.scrollTo(0,0)}
function make(){
 cancelMotion();stopHint();let l=level(),p=E.generate(l);
 let b=E.copy(p.board);
 if(cfg.mode==='frozen')b.push([]);
 session={cfg:{...cfg},stage:progress.stage,initial:E.copy(b),board:b,solution:p.solution,seed:p.seed,history:[],moves:0,elapsed:0,status:'playing',locked:cfg.mode==='frozen'?b.length-1:-1,extra:false,limit:p.solution.length+Math.max(3,Math.ceil(p.solution.length*.35)),player:1,raceTimes:[],raceMoves:[],counted:false};
 selected=-1;hint=null;flash='';lastMove=null;screen='play';clock=Date.now();saveSort();render();window.scrollTo(0,0);
}
function restore(){
 if(!session){make();return}
 cancelMotion();stopHint();session.board=E.copy(session.initial);session.history=[];session.moves=0;session.elapsed=0;session.status='playing';session.locked=cfg.mode==='frozen'?session.initial.length-1:-1;session.extra=false;session.player=1;session.raceTimes=[];session.raceMoves=[];session.counted=false;
 selected=-1;hint=null;flash='';lastMove=null;clock=Date.now();saveSort();render()
}
function nextRace(){
 if(!session||session.status!=='handoff')return;
 session.board=E.copy(session.initial);session.history=[];session.moves=0;session.elapsed=0;session.status='playing';session.player=2;selected=-1;hint=null;flash='';lastMove=null;clock=Date.now();saveSort();render()
}
function completeLevel(){
 tick();
 if(cfg.mode==='race'){
  session.raceTimes[session.player-1]=session.elapsed;session.raceMoves[session.player-1]=session.moves;
  if(session.player===1){session.status='handoff';sfx('win');saveSort();return}
 }
 session.status='won';
 if(!session.counted){
  session.counted=true;progress.cleared++;progress.stage++;settings.played++;save();
  if(cfg.mode!=='race'){const k=cfg.mode+':'+cfg.level;progress.best[k]=Math.min(progress.best[k]||Infinity,session.moves)}
 }
 sfx('win');celebrate();saveSort();
}
function celebrate(){
 let el=document.getElementById('effects');if(!el)return;el.innerHTML='';
 for(let j=0;j<34;j++){const x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*150-75)+'px;--dur:'+(1.8+Math.random()*1.5)+'s;--c:'+colors[j%colors.length][0]+';animation-delay:'+(Math.random()*.35)+'s';el.appendChild(x)}
 setTimeout(()=>{el.innerHTML=''},4200)
}
function cancelMotion(){
 if(motionTimer!==null){clearTimeout(motionTimer);motionTimer=null}
 if(motionLayer){motionLayer.remove();motionLayer=null}
 moving=false;
}
function pourEffect(kind){
 if(!settings.sound||!audioCtx)return;
 try{
  const c=audioCtx,t=c.currentTime,count=kind==='potion'?3:2;
  for(let j=0;j<count;j++){
   let o=c.createOscillator(),g=c.createGain(),at=t+j*.055;
   o.type='sine';o.frequency.setValueAtTime(kind==='potion'?520+j*76:760+j*125,at);
   o.frequency.exponentialRampToValueAtTime(kind==='potion'?260+j*90:430+j*100,at+.12);
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.045,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+.14);
   o.connect(g);g.connect(c.destination);o.start(at);o.stop(at+.15)
  }
 }catch(e){}
}
function animateMove(from,to,m,done){
 if(typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches){done();return}
 const a=document.querySelector('[data-act="sort-jar"][data-val="'+from+'"] .sort-vessel');
 const b=document.querySelector('[data-act="sort-jar"][data-val="'+to+'"] .sort-vessel');
 if(!a||!b||typeof a.getBoundingClientRect!=='function'){done();return}
 const x=a.getBoundingClientRect(),y=b.getBoundingClientRect(),cc=colors[m.color],candy=cfg.theme==='candy';
 if(!x.width||!y.width){done();return}
 cancelMotion();moving=true;
 const layer=document.createElement('div');layer.className='sort-motion-layer theme-'+cfg.theme;layer.setAttribute('aria-hidden','true');
 motionLayer=layer;document.body.appendChild(layer);
 const sx=x.left+x.width/2,sy=x.top+x.height*.3,tx=y.left+y.width/2,ty=y.top+y.height*.17;
 if(candy){
  for(let i=0;i<Math.min(m.n,5);i++){
   const ball=document.createElement('i');ball.className='flying-candy';
   ball.style.cssText='left:'+sx+'px;top:'+sy+'px;--dx:'+ (tx-sx)+'px;--dy:'+(ty-sy+y.height*.32)+'px;--color:'+cc[0]+';--light:'+cc[1]+';--delay:'+i*45+'ms';
   layer.appendChild(ball)
  }
 }else{
  // Tilt the source vessel toward the destination and show a flowing colored stream.
  const dx=tx-sx,dy=ty-x.top,sign=dx>=0?1:-1;
  const ghost=a.cloneNode(true);ghost.classList.add('pouring-ghost');
  ghost.style.cssText='left:'+x.left+'px;top:'+x.top+'px;width:'+x.width+'px;height:'+x.height+'px;--dx:'+(tx-sx-sign*x.width*.58)+'px;--dy:'+(dy-x.height*.30)+'px;--angle:'+(sign*67)+'deg';
  layer.appendChild(ghost);a.classList.add('motion-source');
  const stream=document.createElement('i');stream.className='liquid-stream';
  stream.style.cssText='left:'+tx+'px;top:'+(ty-24)+'px;--color:'+cc[0]+';--light:'+cc[1]+';--stream-height:'+Math.max(32,y.height*.4)+'px';
  layer.appendChild(stream)
 }
 for(let i=0;i<5;i++){
  const spark=document.createElement('i');spark.className='pour-spark';spark.style.cssText='left:'+tx+'px;top:'+(ty+y.height*.4)+'px;--sx:'+((i-2)*12)+'px;--sy:'+(-12-Math.abs(i-2)*8)+'px;--color:'+cc[1];layer.appendChild(spark)
 }
 pourEffect(cfg.theme);
 motionTimer=setTimeout(()=>{cancelMotion();if(page==='sort'&&screen==='play')done()},candy?450:570)
}
function tap(i){
 if(moving||!session||session.status!=='playing'||!Number.isInteger(i)||!session.board[i])return;
 if(i===session.locked){flash=T('完成一個彩色容器就會解凍！','Complete a color to unlock this jar!');sfx('invalid');render();return}
 if(busy)stopHint();
 const b=session.board,l=level();
 lastMove=null;
 if(i===selected){selected=-1;flash='';hint=null;render();return}
 if(selected<0){if(!b[i].length)return;selected=i;if(!hint||hint[0]!==i)hint=null;flash='';sfx('tap');render();return}
 if(cfg.mode==='steps'&&session.moves>=session.limit){selected=-1;flash=T('步數已用完，試試悔棋或重玩。','Move limit reached. Undo or restart.');render();return}
 const from=selected,m=E.move(b,l.cap,from,i,session.locked);
 if(!m){if(b[i].length){selected=i;flash=T('選擇空瓶或頂層相同的顏色。','Choose an empty jar or a matching top color.')}else{selected=-1;flash=T('這次不能移動喔。','That move is not available.')}sfx('invalid');hint=null;render();return}
 tick();session.history.push({board:E.copy(b),locked:session.locked,extra:session.extra,moves:session.moves});session.board=m.board;session.moves++;selected=-1;hint=null;flash='';lastMove=i;
 if(session.locked>=0&&E.complete(m.board[i],l.cap)&&!E.complete(b[i],l.cap)){session.locked=-1;flash=T('❄️ 魔法解凍！額外空瓶已開放。','❄️ The bonus jar has melted!');sfx('win')}
 else sfx(E.complete(m.board[i],l.cap)?'cover':'drop');
 if(E.won(m.board,l.cap))completeLevel();
 saveSort();animateMove(from,i,m,render)
}
function undo(){
 if(!session||session.status!=='playing'||!session.history.length)return;
 stopHint();let h=session.history.pop();session.board=h.board;session.moves=h.moves;session.locked=h.locked;session.extra=h.extra;selected=-1;hint=null;flash='';lastMove=null;saveSort();render()
}
function extra(){
 if(!session||session.status!=='playing'||session.extra||['steps','race'].includes(cfg.mode))return;
 stopHint();session.history.push({board:E.copy(session.board),locked:session.locked,extra:false,moves:session.moves});session.board.push([]);session.extra=true;selected=-1;hint=null;lastMove=null;flash=T('已增加一個空容器！','An empty jar was added!');saveSort();render()
}
function findHint(){
 if(!session||session.status!=='playing'||cfg.mode==='race'||busy)return;
 selected=-1;hint=null;lastMove=null;flash='';
 const l=level(),b=session.board,initial=E.copy(session.initial);
 if(b.length>initial.length)initial.push([]);
 const map=E.pathMap(initial,l.cap,session.solution);
 let direct=map.get(E.key(b));
 if(direct&&E.move(b,l.cap,...direct,session.locked)){hint=direct;flash=T('點選發光容器，再點另一個發光容器。','Tap the glowing source, then the destination.');render();return}
 const id=++job;busy=true;flash=T('正在找可以完成的路線…','Finding a route to solve…');render();
 const finish=path=>{
  if(id!==job||page!=='sort'||session?.board!==b)return;
  stopHint();
  if(path?.length&&E.move(b,l.cap,...path[0],session.locked)){hint=path[0];flash=T('試試這兩個發光容器。','Try these two glowing jars.')}
  else{flash=T('這條路暫時找不到解法；可悔棋或增加空瓶，再試一次。','No route found yet. Undo or add an empty jar, then try again.')}
  render()
 };
 try{worker=new Worker('sort-worker.js?v=1.4');worker.onmessage=e=>finish(e.data.path);worker.onerror=()=>finish(null);worker.postMessage({board:b,cap:l.cap,locked:session.locked,id});setTimeout(()=>{if(id===job&&busy)finish(null)},1600)}
 catch(e){setTimeout(()=>finish(null),0)}
}
function confirm(kind){
 modal('<h2>'+T('要重新開始嗎？','Start over?')+'</h2><p>'+T('目前這個分類關卡的進度將會重置。','Progress in the current puzzle will be reset.')+'</p><div class="button-row"><button class="secondary" data-act="close">'+T('繼續玩','Keep playing')+'</button><button class="primary" data-act="sort-'+kind+'-confirm">'+T('確定','Confirm')+'</button></div>');
}
function choose(key,value){
 if(key==='theme'){
  if(!themes.some(t=>t[0]===value))return;
 }else if(key==='level'){
  if(!E.levels.some(t=>t.id===value))return;
 }else if(key==='mode'){
  if(!modes.some(t=>t[0]===value))return;
 }else return;
 if(cfg[key]===value)return;
 // A session is only replaced when the new puzzle is actually started.
 cfg={...cfg,[key]:value};saveSort();render()
}
function isResume(){return session&&session.status!=='won'&&session.cfg.level===cfg.level&&session.cfg.mode===cfg.mode&&session.cfg.theme===cfg.theme}
function help(){
 modal('<h2>🧪 '+T('玩法說明','How to play')+'</h2><ul><li>'+T('點選一個有顏色的容器，再點空容器或頂層同色的容器。','Tap a nonempty jar, then an empty jar or one with a matching top color.')+'</li><li>'+T('相連的同色物品一起移動，直到目標裝滿。','Matching items move together until the destination is full.')+'</li><li>'+T('所有非空容器都裝滿同一顏色就完成關卡。','Fill every nonempty jar with one color to finish.')+'</li><li>'+T('可悔棋、提示及重玩。競速模式兩位玩家挑戰同一關卡，最快完成的人獲勝。','Undo, get hints or retry. In the race, two players solve the same puzzle; fastest wins.')+'</li></ul>'+closeButton());
}
function themeHTML(){
 const resumable=session&&session.status!=='won';
 return '<main class="workshop-menu"><div class="setup-nav"><button class="soft-back" data-act="home">‹ <span>'+T('樂園','Park')+'</span></button><div class="workshop-menu-title"><h1>'+T('魔法彩色工坊','Magic Color Lab')+'</h1><p>★ '+progress.cleared+' '+T('關卡完成','puzzles solved')+'</p></div><button class="soft-back" data-act="sort-help">'+T('玩法？','Help')+'</button></div><div class="workshop-cards">'+themes.map(t=>'<button class="workshop-card theme-'+t[0]+'" data-act="sort-theme" data-val="'+t[0]+'"><div class="workshop-card-art"><img src="'+t[6]+'" alt="" draggable="false">'+(t[0]==='candy'?'<span class="candy-card-jars" aria-hidden="true"><i></i><i></i><i></i></span>':'')+'</div><div class="workshop-card-bottom"><div><h2>'+T(t[2],t[3])+'</h2><p>'+T(t[4],t[5])+'</p></div><span class="park-play"><i></i></span></div></button>').join('')+'</div>'+(resumable?'<button class="resume-card" data-act="sort-resume"><span class="resume-icon">↻</span><span><b>'+T('繼續上次關卡','Continue last puzzle')+'</b><small>'+T((themes.find(t=>t[0]===session.cfg.theme)||themes[0])[2],(themes.find(t=>t[0]===session.cfg.theme)||themes[0])[3])+' · '+session.moves+' '+T('步','moves')+'</small></span><span class="resume-arrow">›</span></button>':'')+'</main>'
}
function setupHTML(){
 const resume=isResume(),th=theme();
 return '<main class="ipad-setup sort-choice theme-'+cfg.theme+'"><div class="setup-nav"><button class="soft-back" data-act="sort-themes">‹ <span>'+T('工坊','Workshop')+'</span></button><div class="setup-steps"><span class="done">1</span><i></i><span class="active">2</span></div><button class="soft-back" data-act="sort-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="'+th[6]+'" alt="" draggable="false"><div class="setup-art-caption"><h1>'+T(th[2],th[3])+'</h1><p>'+T('選擇你的挑戰','Choose your challenge')+'</p></div></div><section class="setup-sheet sort-choice-sheet"><h2>'+T('難度','Difficulty')+'</h2><div class="sort-level-grid">'+E.levels.map((l,i)=>'<button class="sort-level-choice '+(cfg.level===l.id?'selected':'')+'" data-act="sort-level" data-val="'+l.id+'" aria-pressed="'+(cfg.level===l.id)+'"><span class="sort-level-dots">'+('●'.repeat(i+1))+'</span><b>'+T(l.zh,l.en)+'</b><small>'+l.colors+' '+T('色','colors')+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('遊戲模式','Play mode')+'</h3><div class="sort-mode-grid">'+modes.map((m,i)=>'<button class="sort-mode-choice '+(cfg.mode===m[0]?'selected':'')+'" data-act="sort-mode" data-val="'+m[0]+'" aria-pressed="'+(cfg.mode===m[0])+'"><span class="mode-glyph">'+['∞','↗','?','❄','⚑'][i]+'</span><div><b>'+T(m[2],m[3])+'</b><small>'+T(m[4],m[5])+'</small></div></button>').join('')+'</div><div class="setup-cta"><button class="primary big-primary" data-act="sort-start">'+T(resume?'繼續遊戲':'開始遊戲',resume?'Continue puzzle':'Play now')+' <span class="cta-arrow">›</span></button>'+(resume?'<button class="secondary" data-act="sort-new">'+T('新關卡','New puzzle')+'</button>':'')+'</div></section></div></main>'
}
function htmlBottle(t,i){
 const l=level(),full=E.complete(t,l.cap),locked=i===session.locked,sel=i===selected,glow=hint&&hint.includes(i),last=lastMove===i,candy=cfg.theme==='candy';
 const visible=cfg.mode==='mystery'&&!full?E.topCount(t):t.length;
 const legal=selected>=0&&selected!==i&&!!E.move(session.board,l.cap,selected,i,session.locked);
 const label=T(candy?'糖果罐 ':'藥水瓶 ',candy?'Candy jar ':'Potion bottle ')+(i+1)+' · '+t.length+'/'+l.cap+(locked?T(' 冰凍',' Frozen'):t.length?' · '+T(colors[t[t.length-1]][4],colors[t[t.length-1]][5]):T(' 空',' Empty'));
 const items=t.map((c,k)=>{
  const hide=k<t.length-visible,cc=colors[c],same=k<t.length-1&&t[k+1]===c&&!hide&&k+1>=t.length-visible;
  return '<span class="sort-piece '+(hide?'unknown ':'')+(k===t.length-1?'top-piece ':'')+(same?'joined':'')+'" '+(hide?'':'style="--color:'+cc[0]+';--light:'+cc[1]+'"')+'><i class="sort-symbol">'+(hide?'?':cc[3])+'</i></span>';
 }).join('');
 return '<button class="sort-jar '+(full?'full ':'')+(sel?'picked ':'')+(glow?'glow ':'')+(legal?'target ':'')+(last?'land ':'')+(locked?'locked ':'')+'" data-act="sort-jar" data-val="'+i+'" aria-label="'+label+'" aria-pressed="'+sel+'"><span class="sort-jar-icon">'+(locked?'❄':full?'✓':glow?(hint[0]===i?'1':'2'):'')+'</span><span class="sort-vessel"><span class="sort-neck"></span><span class="sort-lip"></span><span class="sort-glass"><span class="sort-stack" style="--capacity:'+l.cap+'">'+items+'</span><i class="glass-shine"></i><i class="glass-rim"></i></span></span><span class="sort-jar-number">'+(i+1)+'</span></button>'
}
function resultHTML(){
 if(!session||session.status==='playing')return '';
 if(session.status==='handoff')return '<div class="sort-result"><div class="sort-medal">🏁</div><h2>'+T('玩家 1 完成！','Player 1 finished!')+'</h2><p>'+formatTime(session.elapsed)+' · '+session.moves+' '+T('步','moves')+'</p><p>'+T('將 iPad 交給玩家 2，挑戰同一關。','Pass the iPad to Player 2 for the same puzzle.')+'</p><button class="primary" data-act="sort-race-next">'+T('玩家 2 開始','Player 2 start')+' ▶</button></div>';
 let title=T('分類完成！','All sorted!'),text=T('太棒了！每種顏色都回家了。','Wonderful! Every color is home.');
 if(cfg.mode==='race'){
  const [a,b]=session.raceTimes;
  const t1=Math.floor(a/100),t2=Math.floor(b/100);const first=t1===t2?(session.raceMoves[0]===session.raceMoves[1]?0:session.raceMoves[0]<session.raceMoves[1]?1:2):t1<t2?1:2;
  title=first?T('玩家 '+first+' 獲勝！','Player '+first+' wins!'):T('平手！','A tie!');
  text='P1 '+formatTime(a)+' · P2 '+formatTime(b);
 }else text+=' '+session.moves+' '+T('步','moves')+' · '+formatTime(session.elapsed);
 return '<div class="sort-result"><div class="sort-medal">🏆</div><h2>'+title+'</h2><p>'+text+'</p><strong>⭐ +1 '+T('收藏星星','collection star')+'</strong><div class="sort-result-actions"><button class="primary" data-act="sort-next">'+T('下一關','Next puzzle')+' ▶</button><button class="secondary" data-act="sort-setup">'+T('返回工坊','Workshop')+'</button></div></div>'
}
function playHTML(){
 if(!session)return themeHTML();
 const l=level(),m=mode(),th=theme(),count=session.board.filter(t=>E.complete(t,l.cap)).length,over=session.status!=='playing',limit=cfg.mode==='steps',n=session.board.length,cols=n<=7?n:n<=10?5:n<=14?7:Math.ceil(n/2);
 const control=(act,symbol,label,disabled=false)=>'<button class="secondary" data-act="'+act+'" '+(disabled?'disabled':'')+'><span class="control-symbol">'+symbol+'</span>'+label+'</button>';
 return '<main class="sort-page sort-play immersive-sort theme-'+cfg.theme+'"><div class="table-title"><button class="soft-back" data-act="sort-setup">‹ <span>'+T('工坊','Workshop')+'</span></button><div><h1>'+T(th[2],th[3])+'</h1><p>'+T('關卡','Puzzle')+' '+(session.stage||progress.stage)+' · '+T(l.zh,l.en)+' · '+T(m[2],m[3])+'</p></div><button class="soft-back" data-act="sort-help">'+T('玩法？','Help')+'</button></div><div class="sort-hud"><div class="hud-progress"><span class="hud-label">'+T('進度','Progress')+'</span><strong>'+count+' / '+l.colors+'</strong><span class="sort-meter"><i style="width:'+count/l.colors*100+'%"></i></span></div><div><span class="hud-label">'+T('步數','Moves')+'</span><strong>'+session.moves+(limit?' / '+session.limit:'')+'</strong></div><div><span class="hud-label">'+T(cfg.mode==='race'?'玩家 '+session.player:'時間',cfg.mode==='race'?'Player '+session.player:'Time')+'</span><strong id="sort-clock">'+formatTime(session.elapsed)+'</strong></div></div><section class="sort-stage sort-scene '+(n>7?'multi-row':'single-row')+(over?' solved':'')+'" style="--cols:'+cols+'"><div class="sort-shelf '+(over?'finished':'')+'" style="--cols:'+cols+'">'+session.board.map(htmlBottle).join('')+'</div><p class="sort-feedback" role="status">'+(flash||(!over?T('點選相同顏色的容器，或一個空容器。','Tap a matching color or an empty jar.'):' '))+'</p>'+resultHTML()+'</section>'+(!over?'<div class="sort-controls control-dock">'+control('sort-undo','↶',T('悔棋','Undo'),!session.history.length)+(cfg.mode!=='race'?control('sort-hint','✧',T('提示','Hint'),busy):'')+(!['steps','race'].includes(cfg.mode)?control('sort-extra','＋',T('空瓶','Jar'),session.extra):'')+control('sort-restart','↻',T('重玩','Restart'))+'</div>':'')+'</main>'
}
function markup(){load();return screen==='play'?playHTML():screen==='setup'?setupHTML():themeHTML()}
function action(a,v){
 if(moving&&a!=='sort-setup'&&a!=='sort-themes')return;
 tick();
 switch(a){
  case 'sort-open':open();break;
  case 'sort-theme':if(themes.some(t=>t[0]===v)){cfg={...cfg,theme:v};screen='setup';saveSort();render();window.scrollTo(0,0)}break;
  case 'sort-themes':cancelMotion();stopHint();clock=0;screen='themes';saveSort();render();window.scrollTo(0,0);break;
  case 'sort-resume':if(session&&session.status!=='won'){cfg={...session.cfg};screen='play';clock=Date.now();selected=-1;hint=null;flash='';saveSort();render();window.scrollTo(0,0)}break;
  case 'sort-level':choose('level',v);break;
  case 'sort-mode':choose('mode',v);break;
  case 'sort-start':if(isResume()){screen='play';clock=Date.now();flash='';saveSort();render()}else if(session&&session.status!=='won'){confirm('new')}else make();break;
  case 'sort-new':if(session&&session.status!=='won')confirm('new');else make();break;
  case 'sort-new-confirm':closeModal();make();break;
  case 'sort-setup':showSetup();break;
  case 'sort-jar':tap(Number(v));break;
  case 'sort-undo':undo();break;
  case 'sort-extra':extra();break;
  case 'sort-hint':findHint();break;
  case 'sort-restart':confirm('restart');break;
  case 'sort-restart-confirm':closeModal();restore();break;
  case 'sort-next':make();break;
  case 'sort-race-next':nextRace();break;
  case 'sort-help':help();break;
 }
}
setInterval(()=>{if(page==='sort'&&session&&screen==='play'){tick();saveSort()}},1000);
document.addEventListener('visibilitychange',()=>{if(page==='sort'){clock=Date.now();saveSort()}});
window.addEventListener('pagehide',()=>{if(page==='sort'){tick();saveSort()}});
return {open,exit,markup,action};
})();
