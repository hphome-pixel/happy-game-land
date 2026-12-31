/* Full-art memory cards, three game modes and fair local opponents. */
const MemoryUI=(()=>{
'use strict';
const E=MemoryRules,MODE=[['classic','經典配對','Classic match','找出相同的兩張卡','Find two identical cards'],['association','關聯配對','Smart match','找出動物和牠的好朋友','Match animals and related items'],['super','超級記憶','Super memory','先看卡片，再憑記憶挑戰','Study the cards, then remember']];
const levels=[['幼幼','Little'],['簡單','Easy'],['普通','Normal'],['困難','Hard'],['專家','Expert'],['大師','Master']];
let roundStarter=1;let screen='setup',mode='classic',count=6,opponent='one',level='normal',cards=[],shown=[],matched=[],scores=[0,0],turn=0,attempts=0,elapsed=0,lastTick=0,previewUntil=0,preview=false,locked=false,finished=false,recorded=false,timer=null,aiTimer=null,epoch=0,known=new Map(),newest=[],lastMessage='',best={};
try{best=JSON.parse(localStorage.getItem('hgl-memory-best')||'{}')||{}}catch{}
const modeRow=()=>MODE.find(x=>x[0]===mode)||MODE[0],name=()=>T(modeRow()[1],modeRow()[2]),fmt=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
function stop(){epoch++;if(timer!==null)clearTimeout(timer);if(aiTimer!==null)clearTimeout(aiTimer);timer=aiTimer=null;lastTick=0;locked=false;preview=false}
function exit(){stop();screen='setup';cards=[];shown=[];matched=[];finished=false}
function open(){exit();render();window.scrollTo(0,0)}
function help(){modal('<h2>'+T('記憶翻牌玩法','How to play')+'</h2><ul>'+[
 T('每次翻兩張卡，找出一對。配對成功會保留翻開，失敗會自動蓋牌。','Turn over two cards. A matching pair stays visible; a mismatch flips back.'),
 T('關聯配對：找出動物與牠的相關物品，例如兔子和紅蘿蔔。','Smart match: match the animal with a related object, such as rabbit and carrot.'),
 T('超級記憶：開始時短暫顯示所有卡片，倒數結束後再翻牌。','Super memory: study all cards during the countdown, then play from memory.'),
 T('雙人或 AI 對戰時，成功配對可繼續翻，失敗換下一位。配對最多者獲勝。','In two-player or AI games, keep playing when you match a pair; a mismatch passes the turn. Most pairs wins.')
 ].map(t=>'<li>'+t+'</li>').join('')+'</ul>'+closeButton())}
function confirm(a){modal('<h2>'+T('離開目前的關卡？','Leave this puzzle?')+'</h2><p>'+T('這一局的進度會重置。','This round will reset.')+'</p><div class="button-row"><button class="secondary" data-act="close">'+T('繼續玩','Keep playing')+'</button><button class="primary" data-act="memory-'+a+'-confirm">'+T('確定','Confirm')+'</button></div>')}
function home(){if(screen==='play'&&!finished&&attempts)confirm('home');else goHome()}
function setup(){stop();screen='setup';cards=[];closeModal();render();window.scrollTo(0,0)}
function tick(){
 if(page!=='memory'||screen!=='play'||finished)return;
 let now=Date.now();
 if(preview){let el=$('memory-preview-clock');if(el)el.textContent=Math.max(0,Math.ceil((previewUntil-now)/1000));return}
 if(lastTick&&!document.hidden&&!menuOver)elapsed+=Math.min(1250,Math.max(0,now-lastTick));lastTick=now;let el=$('memory-clock');if(el)el.textContent=fmt(elapsed)
}
setInterval(tick,250);
function remember(i){
 if(opponent!=='ai')return;known.delete(i);known.set(i,cards[i].pair);
 let cap={easy:Math.max(3,Math.ceil(count*.65)),normal:Math.max(4,Math.ceil(count*.85)),hard:Math.ceil(count*1.5),master:count*2}[level]||count;
 while(known.size>cap)known.delete(known.keys().next().value)
}
function endPreview(){if(page!=='memory'||screen!=='play'||!preview)return;preview=false;locked=false;timer=null;lastTick=Date.now();render();scheduleAI()}
function start(starter=1){
 stop();epoch++;cards=E.deck(mode,count);if(typeof Image!=='undefined')cards.forEach(c=>{let img=new Image();img.src='memory-'+c.art+'.webp'});shown=[];matched=[];scores=[0,0];roundStarter=starter;turn=opponent==='one'?0:starter-1;attempts=0;elapsed=0;finished=false;recorded=false;known=new Map();newest=[];lastMessage='';screen='play';closeModal();
 if(mode==='super'){preview=true;locked=true;let secs=count<=4?4:count<=8?6:9;previewUntil=Date.now()+secs*1000;
  if(opponent==='ai'){let sample=E.shuffle(cards.map((_,i)=>i)).slice(0,Math.max(2,Math.round(cards.length*({easy:.22,normal:.30,hard:.55,master:.8}[level]||.30))));sample.forEach(remember)}
  let id=epoch;timer=setTimeout(()=>{if(epoch===id)endPreview()},secs*1000)
 }else{lastTick=Date.now()}
 render();window.scrollTo(0,0);scheduleAI()
}
function requestStart(restart=false){FirstTurn.choose('memory',opponent,p=>start(p),{force:restart?roundStarter:null,remember:!restart})}
function celebrate(){const effect=$('effects');if(!effect)return;effect.innerHTML='';for(let j=0;j<34;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*120-60)+'px;--dur:'+(1.5+Math.random()*1.6)+'s;--c:'+['#f4c96f','#aed3a0','#e6a9bb','#bca6d7','#94c7dd'][j%5];effect.appendChild(x)}setTimeout(()=>effect.innerHTML='',3500)}
function finish(){
 tick();finished=true;locked=false;lastTick=0;if(recorded)return;recorded=true;
 settings.played++;if(opponent==='ai'&&scores[0]>scores[1])settings.aiWins++;else if(opponent!=='one'&&scores[0]===scores[1])settings.draws++;else if(opponent==='two')settings.localWins++;
 if(opponent==='one'){let k=mode+':'+count,old=best[k];if(!old||attempts<old.attempts||attempts===old.attempts&&elapsed<old.elapsed){best[k]={attempts,elapsed};try{localStorage.setItem('hgl-memory-best',JSON.stringify(best))}catch{}}}
 save();sfx(opponent==='ai'&&scores[1]>scores[0]?'draw':'win');if(opponent!=='ai'||scores[0]>=scores[1])celebrate()
}
function flip(i,ai=false){
 if(screen!=='play'||finished||preview||locked||!Number.isInteger(i)||!cards[i]||matched.includes(i)||shown.includes(i)||opponent==='ai'&&turn===1&&!ai)return;
 newest=[i];shown.push(i);remember(i);lastMessage='';sfx('tap');
 if(shown.length===1){render();scheduleAI();return}
 attempts++;locked=true;let same=cards[shown[0]].pair===cards[shown[1]].pair,both=shown.slice(),id=epoch;render();
 timer=setTimeout(()=>{
  timer=null;if(epoch!==id||page!=='memory'||screen!=='play')return;
  if(same){matched.push(...both);scores[turn]++;both.forEach(x=>known.delete(x));lastMessage=T('配對成功！','A perfect match!');sfx('cover')}
  else{lastMessage=T('再試一次！','Try again!');if(opponent!=='one')turn=1-turn}
  shown=[];newest=[];locked=false;if(matched.length===cards.length)finish();render();if(!finished)scheduleAI()
 },same?630:1050)
}
function scheduleAI(){if(opponent!=='ai'||turn!==1||finished||preview||locked||aiTimer!==null)return;let id=epoch;aiTimer=setTimeout(()=>{aiTimer=null;if(id!==epoch||page!=='memory'||turn!==1||locked||finished)return;if(menuOver||document.hidden){scheduleAI();return}let i=E.choose(cards,matched,shown,known,level);if(i!==null)flip(i,true)},shown.length?650:850)}
function setupHTML(){
 const icons=['✦','↔','◷'];return '<main class="ipad-setup memory-setup"><div class="setup-nav"><button class="soft-back" data-act="home">‹ '+T('樂園','Park')+'</button><span class="connect-mode-chip">'+T('森林記憶翻牌','Forest Memory')+'</span><button class="soft-back" data-act="memory-help">'+T('玩法？','Help')+'</button></div><div class="setup-scene"><div class="setup-art"><img src="memory-cover.webp" alt=""><div class="setup-art-caption"><h1>'+T('森林記憶翻牌','Forest Memory')+'</h1><p>'+T('翻開屬於你的森林朋友','Discover your forest friends')+'</p></div></div><section class="setup-sheet"><h2>'+T('選擇玩法','Choose a mode')+'</h2><div class="memory-mode-grid">'+MODE.map((m,i)=>'<button class="memory-choice '+(mode===m[0]?'selected':'')+'" data-act="memory-mode" data-val="'+m[0]+'"><span>'+icons[i]+'</span><b>'+T(m[1],m[2])+'</b><small>'+T(m[3],m[4])+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('卡片數量','Cards')+'</h3><div class="memory-size-grid">'+E.sizes.map((n,i)=>'<button class="memory-choice '+(count===n?'selected':'')+'" data-act="memory-size" data-val="'+n+'"><b>'+n*2+'</b><small>'+T(levels[i][0],levels[i][1])+'</small></button>').join('')+'</div><h3 class="setup-label">'+T('和誰一起玩？','Who will you play?')+'</h3><div class="memory-opponents">'+[['one','單人','Solo'],['two','雙人','Two players'],['ai','挑戰 AI','Play AI']].map(x=>'<button class="memory-choice '+(opponent===x[0]?'selected':'')+'" data-act="memory-match" data-val="'+x[0]+'"><b>'+T(x[1],x[2])+'</b></button>').join('')+'</div>'+(opponent==='ai'?''+AIDifficulty.tiles('memory-level',level,{details:false})+'':'')+FirstTurn.markup('memory',opponent)+'<div class="setup-cta"><button class="primary big-primary" data-act="memory-start">'+T('開始遊戲','Play now')+' ›</button></div></section></div></main>'
}
function cardHTML(card,i){
 let isMatched=matched.includes(i),face=preview||isMatched||shown.includes(i),disabled=preview||locked||finished||isMatched||shown.includes(i)||opponent==='ai'&&turn===1;
 return '<button class="memory-card '+(face?'face-up ':'')+(isMatched?'matched ':'')+(newest.includes(i)?'fresh':'')+'" data-act="memory-card" data-val="'+i+'" '+(disabled?'disabled':'')+' aria-label="'+T('卡片 ','Card ')+(i+1)+(face?' · '+T(card.zh,card.en):'')+'"><span class="memory-card-inner"><span class="memory-back" aria-hidden="true"><span class="memory-emblem">✦</span></span><span class="memory-front">'+(face?'<img src="memory-'+card.art+'.webp" alt="" draggable="false"><span class="memory-caption">'+T(card.zh,card.en)+'</span>'+(isMatched?'<i class="memory-check">✓</i>':''):'')+'</span></span></button>'
}
function playHTML(){
 const n=cards.length,cols=n<=8?Math.ceil(n/2):n<=16?4:n===20?5:6,pcols=n<=6?3:n<=8?4:4,rows=Math.ceil(n/cols),pr=Math.ceil(n/pcols);
 const status=preview?T('記住所有卡片！','Remember the cards!')+' <strong id="memory-preview-clock">'+Math.max(0,Math.ceil((previewUntil-Date.now())/1000))+'</strong>':finished?T('全部配對完成！','All pairs found!'):opponent==='one'?(lastMessage||T('找出兩張配對卡片','Find a matching pair')):(turn===0?T('玩家 1 的回合','Player 1’s turn'):opponent==='ai'?T('AI 正在思考…','AI is thinking…'):T('玩家 2 的回合','Player 2’s turn'));
 let result='';if(finished){let msg=opponent==='one'?T('太棒了！','Well done!'):scores[0]===scores[1]?T('平手！','A tie!'):scores[0]>scores[1]?T('玩家 1 獲勝！','Player 1 wins!'):opponent==='ai'?T('AI 獲勝！再挑戰一次！','AI wins! Try again!'):T('玩家 2 獲勝！','Player 2 wins!');result='<div class="memory-result"><b>'+msg+'</b><span>⭐ +1 '+T('收藏星星','collection star')+'</span><button class="primary" data-act="memory-next">'+T('再玩一局','Play again')+' ↻</button></div>'}
 return '<main class="memory-play"><div class="table-title"><button class="soft-back" data-act="memory-back">‹ '+T('返回','Back')+'</button><div><h1>'+T('森林記憶翻牌','Forest Memory')+'</h1><p>'+name()+' · '+n+' '+T('張','cards')+'</p></div><button class="soft-back" data-act="memory-help">'+T('玩法？','Help')+'</button></div><div class="memory-hud">'+(opponent==='one'?'<div><small>'+T('配對','Pairs')+'</small><b>'+matched.length/2+' / '+count+'</b></div>':'<div class="'+(turn===0&&!finished?'active':'')+'"><small>'+T('玩家 1','Player 1')+'</small><b>'+scores[0]+'</b></div><div class="'+(turn===1&&!finished?'active':'')+'"><small>'+(opponent==='ai'?'AI':T('玩家 2','Player 2'))+'</small><b>'+scores[1]+'</b></div>')+'<div><small>'+T('嘗試','Attempts')+'</small><b>'+attempts+'</b></div><div><small>'+T('時間','Time')+'</small><b id="memory-clock">'+fmt(elapsed)+'</b></div></div><div class="memory-status" role="status">'+status+'</div><section class="memory-grid" style="--cols:'+cols+';--pcols:'+pcols+';--rows:'+rows+';--prows:'+pr+';--ratio:'+(cols/rows)+';--pratio:'+(pcols/pr)+'">'+cards.map(cardHTML).join('')+'</section>'+result+(!finished?'<div class="memory-controls control-dock"><button class="secondary" data-act="memory-restart">↻ '+T('重玩','Restart')+'</button></div>':'')+'</main>'
}
function action(a,v){switch(a){
 case 'memory-open':open();break;
 case 'memory-mode':if(screen==='setup'&&E.modes.includes(v)){mode=v;render()}break;
 case 'memory-size':if(screen==='setup'&&E.sizes.includes(Number(v))){count=Number(v);render()}break;
 case 'memory-match':if(screen==='setup'&&['one','two','ai'].includes(v)){opponent=v;render()}break;
 case 'memory-level':if(screen==='setup'&&lvls.some(l=>l[0]===v)){level=v;render()}break;
 case 'memory-start':if(screen==='setup')requestStart();break;
 case 'memory-card':flip(Number(v));break;
 case 'memory-help':help();break;
 case 'memory-back':if(!finished&&attempts)confirm('back');else setup();break;
 case 'memory-back-confirm':setup();break;
 case 'memory-home-confirm':goHome();break;
 case 'memory-restart':if(attempts&&!finished)confirm('restart');else requestStart(true);break;
 case 'memory-restart-confirm':requestStart(true);break;
 case 'memory-next':if(finished)requestStart();break;
}}
return {action,markup:()=>screen==='play'?playHTML():setupHTML(),exit,home};
})();
