'use strict';
const GolfUI=(()=>{
 const G=GolfEngine,KEY='hgl-golf-v1',MAX_STROKES=15;
 const modes=[['campaign','冒險闖關','Adventure','依序解鎖 36 洞','Unlock all 36 holes'],['practice','自由練習','Free practice','36 洞自由選擇','Choose any of 36 holes'],['quick','三洞快賽','Quick round','3 洞','3 holes'],['theme9','主題巡迴','Theme tour','9 洞','9 holes'],['mixed18','混合巡迴','Mixed tour','18 洞','18 holes'],['grand36','樂園大賽','Grand tour','36 洞','36 holes'],['random','驚喜挑戰','Surprise round','隨機 3 洞','3 random holes']];
 const skins=[['#ffffff','經典珍珠','Pearl',0],['#f5a7b4','草莓糖','Strawberry',3],['#9dd1ed','海洋藍','Ocean',6],['#f7cc66','黃金球','Gold',10],['#bb9cdb','紫水晶','Amethyst',18],['#9ed9a1','薄荷球','Mint',30],['#f8a36e','夕陽球','Sunset',45],['#a5abed','星光球','Starlight',65]];
 let data={records:{},config:{theme:0,hole:0,mode:'campaign',match:'solo',level:'normal',skin:0,first:'random'},session:null};
 try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object'){data.records=v.records||{};data.config={...data.config,...v.config};if(validSession(v.session))data.session=v.session}}catch{}
 let cfg=data.config;if(!G.themes[cfg.theme])cfg.theme=0;if(!modes.some(m=>m[0]===cfg.mode))cfg.mode='campaign';if(!['solo','two','ai'].includes(cfg.match))cfg.match='solo';if(!skins[cfg.skin])cfg.skin=0;if(!AIDifficulty.levels.some(l=>l[0]===cfg.level))cfg.level='normal';if(!['random','p1','p2'].includes(cfg.first))cfg.first='random';
 let screen='setup',session=null,drag=null,aim=0,power=.44,anim=null,raf=0,idleRaf=0,idleLast=0,idleDraw=0,canvas=null,ctx=null,worker=null,aiTimer=0,aiTimeout=0,serial=0,waiting=false,message='',hinting=false,feedback='',visualPhase=0,images={},lastSound=0;
 function validSession(s){return !!(s&&Array.isArray(s.route)&&s.route.length>0&&s.route.length<=36&&s.route.every(i=>Number.isInteger(i)&&i>=0&&i<36)&&Number.isInteger(s.index)&&s.index>=0&&s.index<s.route.length&&Array.isArray(s.players)&&s.players.length>=1&&s.players.length<=2&&s.players.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.strokes))&&[0,1].includes(s.turn)&&s.turn<s.players.length&&['solo','ai','two'].includes(s.match)&&Number.isFinite(s.phase)&&Array.isArray(s.scores))}
 function persist(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}}
 const stars=()=>Object.values(data.records).reduce((n,r)=>n+(Number(r?.stars)||0),0);
 const unlocked=t=>{let k=0;while(k<8&&data.records[t*9+k]?.stars>0)k++;return k};
 const selectable=t=>cfg.mode==='practice'?8:unlocked(t);
 const curr=()=>G.courses[session.route[session.index]];
 const txt=(zh,en)=>T(zh,en), button=(a,v,label,cls='',disabled=false)=>'<button class="'+cls+'" data-act="golf-'+a+'" data-val="'+v+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 const label=m=>txt(m[1],m[2]),themeTitle=t=>txt(G.themes[t].zh,G.themes[t].en);
 const playerName=(i)=>session?.match==='ai'?(i===0?txt('你','You'):'AI'):session?.match==='solo'?txt('你','You'):txt('玩家 '+(i+1),'Player '+(i+1));
 const total=i=>session.scores.reduce((n,s)=>n+(s[i]||0),0);
 const ballSkin=i=>i===0?skins[cfg.skin]?.[0]||skins[0][0]:'#ef9e63';
 function setupMarkup(){
  const single=cfg.mode==='campaign'||cfg.mode==='practice',hole=Math.min(selectable(cfg.theme),Math.max(0,cfg.hole||0));cfg.hole=hole;
  const resume=data.session&&!data.session.finished&&!data.session.discarded?'<div class="golf-resume"><div><b>'+txt('上次的冒險','Your saved game')+'</b><small>'+themeTitle(G.courses[data.session.route[data.session.index]].theme)+' · '+txt('第 ','Hole ')+(data.session.index+1)+' / '+data.session.route.length+'</small></div>'+button('resume','',txt('繼續遊戲','Resume'),'golf-main')+'</div>':'';
  return '<main class="golf-setup"><div class="golf-hero"><img src="golf-cover.webp" alt=""><div><span>'+txt('V2.0 · 36 個立體球洞','V2.0 · 36 sculpted courses')+'</span><h1>'+txt('森林迷你高爾夫','Forest Mini Golf')+'</h1><p>'+txt('輕輕拖曳，瞄準，讓小球找到旗子！','Pull back, aim and find the flag!')+'</p><div class="golf-pill">★ '+stars()+' / 108</div></div></div>'+resume+'<section class="golf-panel"><h2>'+txt('選擇球場','Choose a world')+'</h2><div class="golf-themes">'+G.themes.map((t,i)=>'<button class="golf-theme '+(cfg.theme===i?'selected':'')+'" data-act="golf-theme" data-val="'+i+'" aria-pressed="'+(cfg.theme===i)+'"><img src="golf-'+t.id+'.webp" alt=""><b>'+themeTitle(i)+'</b><span class="golf-world-stars">'+('★'.repeat(i+1)+'☆'.repeat(3-i))+'</span><small>'+txt('已完成 ','Completed ')+Array.from({length:9},(_,j)=>data.records[i*9+j]?.stars>0).filter(Boolean).length+' / 9</small></button>').join('')+'</div></section><section class="golf-panel"><h2>'+txt('選擇玩法','Game mode')+'</h2><div class="golf-modes">'+modes.map(m=>button('mode',m[0],'<b>'+label(m)+'</b><small>'+txt(m[3],m[4])+'</small>','golf-choice '+(cfg.mode===m[0]?'selected':''))).join('')+'</div>'+(single?'<h3>'+txt('球洞','Hole')+'</h3><div class="golf-holes '+'forest-holes'+'">'+Array.from({length:9},(_,i)=>{let rec=data.records[cfg.theme*9+i];return button('hole',i,('<canvas class="golf-mini-map" width="240" height="150" data-golf-preview="'+(cfg.theme*9+i)+'" aria-hidden="true"></canvas><span class="golf-mini-name"><b>'+(i+1)+'</b> '+txt(G.courses[cfg.theme*9+i].zh,G.courses[cfg.theme*9+i].en)+'</span>')+'<small>'+(i>selectable(cfg.theme)?'🔒':rec?'★'.repeat(rec.stars)+'☆'.repeat(3-rec.stars):'☆☆☆')+'</small>','golf-hole '+(hole===i?'selected':''),i>selectable(cfg.theme))}).join('')+'</div><p class="golf-help">'+txt(G.courses[cfg.theme*9+hole].zh,G.courses[cfg.theme*9+hole].en)+' · '+txt('標準桿','Par')+' '+G.courses[cfg.theme*9+hole].par+(data.records[cfg.theme*9+hole]?' · '+(data.records[cfg.theme*9+hole].revision!==3?txt('舊版最佳','Previous layout best'):txt('最佳','Best'))+' '+data.records[cfg.theme*9+hole].best:'')+'</p>':'<p class="golf-help">'+txt('賽事可直接挑戰全部球洞。','Tours include all holes, even those not yet unlocked.')+'</p>')+'</section><section class="golf-panel"><h2>'+txt('和誰一起打球？','Play with')+'</h2><div class="golf-matches">'+[['solo','⛳',txt('自己練習','Solo')],['two','👥',txt('雙人同機','Two players')],['ai','♟',txt('AI 對戰','Play AI')]].map(x=>button('match',x[0],'<span>'+x[1]+'</span><b>'+x[2]+'</b>','golf-choice '+(cfg.match===x[0]?'selected':''))).join('')+'</div>'+(cfg.match==='ai'?AIDifficulty.tiles('golf-level',cfg.level,{details:true}):'')+(cfg.match!=='solo'?'<h3>'+txt('第一洞誰先打？','First tee')+'</h3><div class="golf-first">'+[['random',txt('隨機','Random')],['p1',txt('玩家 1','Player 1')],['p2',cfg.match==='ai'?'AI':txt('玩家 2','Player 2')]].map(x=>button('first',x[0],x[1],'golf-choice '+(cfg.first===x[0]?'selected':''))).join('')+'</div>':'')+'</section><section class="golf-panel"><h2>'+txt('我的高爾夫球','My golf ball')+'</h2><div class="golf-skins">'+skins.map((s,i)=>button('skin',i,'<span class="golf-skin" style="--ball:'+s[0]+'"></span><b>'+txt(s[1],s[2])+'</b><small>'+(stars()<s[3]?'🔒 '+s[3]+' ★':cfg.skin===i?txt('使用中','Selected'):'')+'</small>','golf-choice '+(cfg.skin===i?'selected':''),stars()<s[3])).join('')+'</div></section><div class="golf-bottom">'+button('start','',txt('開始打球','Let’s play')+'  ›','golf-main')+button('help','',txt('玩法說明','How to play'),'golf-secondary')+'</div></main>';
 }
 function resultMarkup(){
  const a=total(0),b=session.players.length===2?total(1):null,win=b===null?txt('巡迴完成！','Round complete!'):a===b?txt('精彩平手！','It’s a tie!'):a<b?playerName(0)+txt(' 獲勝！',' wins!'):playerName(1)+txt(' 獲勝！',' wins!');
  return '<main class="golf-result golf-panel"><div class="golf-trophy">🏆</div><h1>'+win+'</h1><p>'+txt('總桿數越少越好。','Lowest total strokes wins.')+'</p><div class="golf-players">'+session.players.map((_,i)=>'<div class="golf-player"><b>'+playerName(i)+'</b><strong>'+total(i)+'</strong>'+txt(' 總桿',' strokes')+'</div>').join('')+'</div><div class="golf-scorelist">'+session.route.map((id,j)=>'<div><span>'+themeTitle(G.courses[id].theme)+' · '+G.courses[id].hole+'</span><b>'+session.scores[j].map((n,i)=>session.completed?.[j]?.[i]===false?n+'*':n).join(' / ')+'</b></div>').join('')+'</div><p class="golf-help">'+txt('* 已達 15 桿上限，該洞未進球。','* Stroke limit reached; hole not sunk.')+'</p><div class="golf-bottom">'+button('setup','',txt('選擇新遊戲','New game'),'golf-main')+button('home','',txt('回遊戲樂園','Game land'),'golf-secondary')+'</div></main>';
 }
 function playMarkup(){
  const c=curr(),done=session.holeDone&&!anim,ai=session.match==='ai'&&session.turn===1;
  return '<main class="golf-play" style="--golf-accent:'+G.themes[c.theme].accent+'"><div class="golf-playhead"><button data-act="golf-menu" class="golf-secondary">‹ '+txt('球場','Courses')+'</button><div><h1>'+txt(c.zh,c.en)+'</h1><small>'+themeTitle(c.theme)+' · '+txt('第 ','Hole ')+c.hole+' · '+txt('標準桿','Par')+' '+c.par+' · '+(session.index+1)+'/'+session.route.length+'</small></div>'+button('help','', '?','golf-secondary')+'</div><div class="golf-players">'+session.players.map((p,i)=>'<div class="golf-player '+(!done&&session.turn===i?'active':'')+'"><span class="golf-skin" style="--ball:'+ballSkin(i)+'"></span>'+(i===1&&session.match==='ai'?AIDifficulty.icon(session.level,true):'')+'<b>'+playerName(i)+'</b><strong>'+p.strokes+'</strong><small>'+(p.sunk?'✓ '+txt('進洞','In hole'):p.done?txt('已達上限','Limit reached'):txt('桿','strokes'))+'</small>'+(session.route.length>1?'<small>'+txt('總分','Total')+' '+(total(i)+(done?0:p.strokes))+'</small>':'')+'</div>').join('')+'</div><div class="golf-board-wrap"><canvas id="golf-canvas" tabindex="0" aria-label="'+txt('高爾夫球場。拖曳後放開擊球，或使用下方力道與方向控制。','Golf course. Drag and release, or use direction and power controls.')+'" width="800" height="500"></canvas><div class="golf-board-note" id="golf-status" aria-live="polite">'+(anim?txt('小球滾動中…','Ball rolling…'):done?txt('完成此洞！','Hole complete!'):ai?txt('AI 正在瞄準…','AI is aiming…'):feedback||txt('向後拖曳，放開擊球','Pull back and release'))+'</div></div>'+(done?holeSummary():('<div class="golf-controls"><div class="golf-aim"><button id="golf-left" class="golf-secondary" aria-label="'+txt('向左轉','Aim left')+'">↶</button><button id="golf-right" class="golf-secondary" aria-label="'+txt('向右轉','Aim right')+'">↷</button><label>'+txt('力道','Power')+' <strong id="golf-pct">'+Math.round(power*100)+'%</strong><input id="golf-power" type="range" min="5" max="100" value="'+Math.round(power*100)+'" aria-label="'+txt('擊球力道','Shot power')+'"></label><button id="golf-hit" class="golf-main" '+(ai||anim?'disabled':'')+'>'+txt('擊球','Putt')+'</button></div><div class="golf-tools">'+button('hint','',txt('✦ 瞄準提示','✦ Aim hint'),'golf-secondary',ai||!!anim||hinting)+button('restart','',txt('↻ 重玩這洞','↻ Restart hole'),'golf-secondary',!!anim)+'</div></div>'))+'</main>';
 }
 function holeSummary(){let p=session.players[0],r=p.sunk?Math.max(1,p.strokes<=curr().par?3:p.strokes<=curr().par+2?2:1):0;return '<div class="golf-hole-summary"><div><strong>'+(r?'★'.repeat(r)+'☆'.repeat(3-r):'☆ ☆ ☆')+'</strong><b>'+txt(p.sunk?'漂亮的一球！':'完成本洞！',p.sunk?'Nice putting!':'Hole finished!')+'</b><small>'+p.strokes+' '+txt('桿','strokes')+' · '+txt('標準桿','Par')+' '+curr().par+'</small></div>'+button('next','',session.index+1<session.route.length?txt('下一洞 ›','Next hole ›'):txt('查看成績 ›','View score ›'),'golf-main')+(session.mode==='campaign'&&session.players.length===1&&p.sunk&&curr().hole<9?button('continue','',txt('下一個冒險球洞','Next adventure hole'),'golf-secondary'):'')+'</div>'}
 function markup(){return screen==='play'&&session?playMarkup():screen==='result'&&session?resultMarkup():setupMarkup()}
 function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function route(){const t=cfg.theme*9,h=cfg.hole,all=Array.from({length:36},(_,i)=>i);switch(cfg.mode){case'campaign':case'practice':return[t+h];case'quick':return[t,t+1,t+2];case'theme9':return Array.from({length:9},(_,i)=>t+i);case'mixed18':return shuffle(all).slice(0,18);case'grand36':return all;case'random':return shuffle(all).slice(0,3);default:return[t]}}
 function setAim(){let c=curr(),p=session.players[session.turn];let h=G.holeAt(c,session.phase);aim=Math.atan2(h.y-p.y,h.x-p.x);power=.44;drag=null}
 function newHole(){let c=curr(),starter=session.match==='solo'?0:(session.start+session.index)%2;session.players=Array.from({length:session.match==='solo'?1:2},()=>({...c.s,strokes:0,sunk:false,done:false}));session.turn=starter;session.phase=0;session.holeDone=false;session.holeRecorded=false;session.courseRevision=3;feedback='';setAim();data.session=session;persist()}
 function start(force=false){if(data.session&&!data.session.finished&&!force){modal('<h2>'+txt('開始新遊戲？','Start a new game?')+'</h2><p>'+txt('上次未完成的球局會被取代，已取得的星星與紀錄保留。','The saved round will be replaced. Stars and records are kept.')+'</p><div class="button-row">'+button('start-confirm','',txt('開始','Start'),'primary')+closeButton()+'</div>');return}cancel();session={route:route(),index:0,match:cfg.match,mode:cfg.mode,level:cfg.level,start:cfg.first==='p1'?0:cfg.first==='p2'?1:Math.random()<.5?0:1,scores:[],completed:[],finished:false,players:[],phase:0};newHole();screen='play';closeModal();render();window.scrollTo(0,0);scheduleAI()}
 function resume(){if(!validSession(data.session))return;cancel();session=data.session;screen=session.finished?'result':'play';feedback='';if(!session.finished){if(!session.holeDone&&session.courseRevision!==3){newHole();feedback=txt('球場已重新設計，本洞重新開始。','Course redesigned; this hole has restarted.')}else setAim()}render();window.scrollTo(0,0);if(screen==='play')scheduleAI()}
 function recordHole(){if(session.holeRecorded)return;session.holeRecorded=true;const c=curr(),p=session.players[0];
  if(p.sunk){const r=p.strokes<=c.par?3:p.strokes<=c.par+2?2:1,old=data.records[c.id];data.records[c.id]={stars:Math.max(old?.stars||0,r),best:Math.min(old?.revision!==3?Infinity:old?.best||Infinity,p.strokes),revision:3,...(old?.revision!==3&&old?.best?{legacyBest:old.best}:old?.legacyBest?{legacyBest:old.legacyBest}:{})};}
  session.scores[session.index]=session.players.map(p=>p.strokes);session.completed[session.index]=session.players.map(p=>p.sunk);session.holeDone=true;
 }
 function advance(){if(!session.holeDone||anim)return;cancel();if(session.index+1<session.route.length){session.index++;newHole();render();scheduleAI()}else{session.finished=true;data.session=session;persist();settings.played++;if(session.match==='ai'&&total(0)<total(1))settings.aiWins++;if(session.match!=='solo'&&total(0)===total(1))settings.draws++;if(session.match==='two'&&total(0)!==total(1))settings.localWins++;save();sfx('win');screen='result';render();window.scrollTo(0,0)}}
 function canHit(){return screen==='play'&&session&&!session.holeDone&&!anim&&!waiting&&!hinting&&!menuOver&&!document.hidden&&!(session.match==='ai'&&session.turn===1)}
 function setControls(){let blocked=screen!=='play'||!session||session.holeDone||!!anim||waiting||hinting||(session.match==='ai'&&session.turn===1);for(let id of ['golf-left','golf-right','golf-power','golf-hit']){let el=$(id);if(el)el.disabled=blocked}if($('golf-power'))$('golf-power').value=Math.round(power*100);if($('golf-pct'))$('golf-pct').textContent=Math.round(power*100)+'%'}
 function fire(a,p){if(!session||session.holeDone||anim||!Number.isFinite(a)||!Number.isFinite(p))return;const c=curr(),player=session.players[session.turn],index=session.turn,from={x:player.x,y:player.y};const r=G.shoot(c,from,a,p,session.phase,true);
  player.strokes++;player.x=r.x;player.y=r.y;player.sunk=r.outcome==='hole';player.done=player.sunk||((session.mode!=='practice'||session.match!=='solo')&&player.strokes>=MAX_STROKES);session.phase=r.t;
  if(session.players.every(p=>p.done))recordHole();else if(session.players.length===2&&!session.players[1-index].done)session.turn=1-index;
  data.session=session;persist();drag=null;waiting=false;hinting=false;feedback=r.outcome==='water'?txt('掉進水裡了！回到上一桿位置。','Splash! Back to the previous spot.'):r.outcome==='blocked'?txt('球回到安全位置。','Ball returned to a safe spot.'):r.outcome==='hole'?txt('進洞！','In the hole!'):'';
  anim={r,index,lastFrame:performance.now(),elapsed:0,duration:Math.min(7600,Math.max(350,(r.points.at(-1).t-r.points[0].t)*1000)),pos:from,lastEvent:0,indexPoint:0};visualPhase=r.points[0].t;wakeAudio();sfx('drop');setControls();if($('golf-status'))$('golf-status').textContent=txt('小球滾動中…','Ball rolling…');tick();
 }
 function tick(){
  if(raf)cancelAnimationFrame(raf);raf=0;if(!anim||screen!=='play')return;
  const a=anim,now=performance.now(),dt=Math.min(120,Math.max(0,now-a.lastFrame));a.lastFrame=now;
  if(menuOver||document.hidden){raf=requestAnimationFrame(tick);return}
  a.elapsed+=dt;let ratio=G.clamp(a.elapsed/a.duration,0,1),pts=a.r.points,target=pts[0].t+(pts.at(-1).t-pts[0].t)*ratio;
  while(a.indexPoint<pts.length-1&&pts[a.indexPoint+1].t<=target)a.indexPoint++;
  let p=pts[a.indexPoint],n=pts[Math.min(pts.length-1,a.indexPoint+1)],f=n.jump||n.t<=p.t?0:G.clamp((target-p.t)/(n.t-p.t),0,1);
  a.pos={x:p.x+(n.x-p.x)*f,y:p.y+(n.y-p.y)*f-(n.flight?Math.sin(Math.PI*f)*47:0)};visualPhase=target;
  while(a.lastEvent<a.r.events.length&&a.r.events[a.lastEvent].t<=visualPhase){let ev=a.r.events[a.lastEvent++];if(['water','portal','cannon','boost','jelly'].includes(ev.type))a.fx=ev;if(now-lastSound>85){sfx(ev.type==='water'?'invalid':ev.type==='portal'||ev.type==='cannon'?'drop':'cover');lastSound=now}}
  draw();if(ratio<1){raf=requestAnimationFrame(tick);return}
  const won=a.r.outcome==='hole',done=session.holeDone;anim=null;visualPhase=session.phase;if(won)sfx('win');if(done&&session.players[0].sunk)celebrate();setAim();render();scheduleAI()
 }
 // The course clock runs while aiming or waiting for AI, not just when the ball rolls.
 // Paused overlays and hidden tabs do not accumulate time. The shot trace uses this exact phase.
 function idleTick(){
  idleRaf=0;if(page!=='golf'||screen!=='play'||!session)return;
  let now=performance.now(),dt=Math.min(.15,Math.max(0,(now-idleLast)/1000));idleLast=now;
  if(!anim&&!session.holeDone&&!document.hidden&&!menuOver){session.phase+=dt;visualPhase=session.phase;let c=curr();
   if(now-idleDraw>=42&&(c.dynamic||c.portals.length||c.belt.length||c.flow.length||c.launch.length)){idleDraw=now;draw()}}
  idleRaf=requestAnimationFrame(idleTick)
 }
 function celebrate(){let el=$('effects');if(!el)return;el.innerHTML='';for(let j=0;j<24;j++){let x=document.createElement('i');x.className='confetti';x.style.cssText='--x:'+Math.random()*100+'%;--dx:'+(Math.random()*120-60)+'px;--dur:'+(1.5+Math.random()*1.2)+'s;--c:'+['#efb651','#8dc18a','#eaa1ab','#b6a1de','#89c8d6'][j%5]+';animation-delay:'+(Math.random()*.3)+'s';el.appendChild(x)}setTimeout(()=>{if(el)el.innerHTML=''},3000)}
 function terminate(){serial++;if(worker)worker.terminate();worker=null;clearTimeout(aiTimer);clearTimeout(aiTimeout);aiTimer=aiTimeout=0;waiting=hinting=false}
 function cancel(){terminate();if(raf)cancelAnimationFrame(raf);if(idleRaf)cancelAnimationFrame(idleRaf);raf=idleRaf=0;if(session&&data.session===session)persist();anim=null;drag=null;canvas=ctx=null}
 function scheduleAI(){
  if(screen!=='play'||!session||session.holeDone||anim||waiting||session.match!=='ai'||session.turn!==1)return;
  waiting=true;let id=++serial,st=session,course=curr(),p={...st.players[1]},target=st.phase+(course.dynamic?1.15:.52),seed=Math.floor(Math.random()*0xffffffff),complete=false;
  const active=()=>id===serial&&session===st&&screen==='play'&&waiting;
  function deliver(v){
   if(!active())return;if(menuOver||document.hidden||st.phase<target-.025){aiTimer=setTimeout(()=>deliver(v),55);return}
   // If computation was late, recalculate at the actual phase rather than using stale obstacle positions.
   if(!Number.isFinite(v?.angle)||course.dynamic&&Math.abs(st.phase-target)>.15){try{v=G.chooseShot(course,p,st.phase,st.level,seed)}catch{v=null}}
   const h=G.holeAt(course,st.phase),a=Number.isFinite(v?.angle)?v.angle:Math.atan2(h.y-p.y,h.x-p.x),power=Number.isFinite(v?.power)?v.power:.5;
   waiting=false;fire(a,power)
  }
  function finish(v){if(!active()||complete)return;complete=true;clearTimeout(aiTimeout);if(worker){worker.terminate();worker=null}clearTimeout(aiTimer);aiTimer=setTimeout(()=>deliver(v),35)}
  try{worker=new Worker('golf-worker.js?v=2.0');worker.onmessage=e=>{if(e.data.id===id)finish(e.data)};worker.onerror=()=>finish(null);worker.postMessage({id,course:course.id,pos:p,phase:target,level:st.level,seed});aiTimeout=setTimeout(()=>finish(null),2900)}
  catch{aiTimer=setTimeout(()=>{try{finish(G.chooseShot(course,p,target,st.level,seed))}catch{finish(null)}},25)}
 }
 function hint(){if(!canHit())return;hinting=true;let id=++serial,st=session,c=curr(),p={...st.players[st.turn]};setControls();if($('golf-status'))$('golf-status').textContent=txt('尋找路線…','Finding a route…');function done(v){if(id!==serial||session!==st||screen!=='play')return;clearTimeout(aiTimeout);if(worker)worker.terminate();worker=null;hinting=false;aim=Number.isFinite(v?.angle)?v.angle:Math.atan2(c.h.y-p.y,c.h.x-p.x);power=Number.isFinite(v?.power)?v.power:.5;feedback=txt('參考路線已準備好！注意移動機關的時機。','Suggested shot ready! Watch the moving obstacles.');if($('golf-status'))$('golf-status').textContent=feedback;setControls();draw()}
  try{worker=new Worker('golf-worker.js?v=2.0');worker.onmessage=e=>{if(e.data.id===id)done(e.data)};worker.onerror=()=>{try{done(G.chooseShot(c,p,st.phase,'master',1))}catch{done(null)}};worker.postMessage({id,course:c.id,pos:p,phase:st.phase,level:'master',seed:1});aiTimeout=setTimeout(()=>done(null),2600)}catch{setTimeout(()=>done(G.chooseShot(c,p,st.phase,'master')),25)}
 }
 // Artwork palettes and static scenery cache. The same collision contour is rendered in all four worlds.
 const woodScenes=['meadow','glade','brook','twilight'],propNames=['pines','mushrooms','stump','rocks','lantern','flowers','sign'];
 const scenery=[woodScenes,['berry','cookie','mint','castle'],['cove','harbor','ocean','temple'],['moon','asteroid','void','cosmic']];
 const worldProps=[propNames,['jelly','lollipop','candycastle','gumdrops'],['islandrock','ship','stonearch','treasure'],['meteor','planet','spacearch','crystals']];
 const bgPrefix=['wood','candy','island','space'];
 const propPlaces=[
  [['pines',178,112,112],['mushrooms',625,353,100],['flowers',443,400,80],['sign',97,204,65]],
  [['stump',268,165,106],['flowers',397,185,95],['pines',133,139,115],['lantern',590,45,57]],
  [['pines',127,148,122],['rocks',601,139,98],['mushrooms',400,402,80],['lantern',725,194,47]],
  [['mushrooms',395,105,92],['rocks',397,372,100],['flowers',98,82,90],['sign',678,65,55]],
  [['stump',400,246,115],['flowers',299,262,74],['rocks',498,258,66]],
  [['pines',139,76,95],['lantern',297,105,58],['flowers',577,410,80],['rocks',666,53,68]],
  [['pines',127,343,122],['stump',310,383,106],['flowers',617,130,93],['lantern',530,87,56]],
  [['stump',399,300,136],['mushrooms',331,354,92],['lantern',466,354,64],['flowers',399,208,65]],
  [['stump',243,251,104],['pines',556,226,127],['mushrooms',549,286,64],['flowers',241,304,63]]
 ];
 const pal=[
 {grass:['#c0d18d','#9bb971','#729958'],rim:['#604b31','#64492d','#9a7345','#d5b27c','#f2d9ad'],rock:'rocks',portal:'stump',spin:'#b17b50',spinHi:'#e6bd83',hub:'#6a8155'},
 {grass:['#f6d5db','#e1b1c4','#cf99b3'],rim:['#966377','#8d536b','#be7f98','#f6ccb8','#fff0d5'],rock:'jelly',portal:'candycastle',spin:'#d57c9b',spinHi:'#ffe0d9',hub:'#e6b36f'},
 {grass:['#dbe2a1','#bfc88b','#9bad71'],rim:['#684b37','#6e5139','#a67a4d','#dfbc83','#f9dc9f'],rock:'islandrock',portal:'stonearch',spin:'#ac7041',spinHi:'#e1b577',hub:'#507c83'},
 {grass:['#bbc4d9','#a0abc8','#7888ad'],rim:['#4d506c','#575773','#797a9a','#c1c4d9','#e9e6f9'],rock:'meteor',portal:'spacearch',spin:'#7c8fbf',spinHi:'#d2e9f5',hub:'#635da2'}
 ];
 const baseCache=new Map();let woodRefresh=0;
 const circle=(g,x,y,r,color)=>{g.beginPath();g.arc(x,y,Math.max(.1,r),0,Math.PI*2);g.fillStyle=color;g.fill()};
 const rounded=(g,x,y,w,h,r)=>{g.beginPath();typeof g.roundRect==='function'?g.roundRect(x,y,w,h,Math.min(r,w/2,h/2)):g.rect(x,y,w,h)};
 const fillRect=(g,x,y,w,h,r,color)=>{rounded(g,x,y,w,h,r);g.fillStyle=color;g.fill()};
 const gradient=(g,x,y,w,h,a,b)=>{let gr=g.createLinearGradient(x,y,x+w,y+h);gr.addColorStop(0,a);gr.addColorStop(1,b);return gr};
 function contourPath(g,c){g.beginPath();for(const poly of c.contours){g.moveTo(poly[0][0],poly[0][1]);for(let i=1;i<poly.length;i++)g.lineTo(poly[i][0],poly[i][1]);g.closePath()}}
 function woodenRim(g,c,color,width){g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.lineCap='round';if(!c.edgeWater){contourPath(g,c);g.stroke();return}
  g.beginPath();for(const poly of c.contours)for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],mx=(a[0]+b[0])/2;if(mx>c.edgeWater[0]&&mx<c.edgeWater[1])continue;g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1])}g.stroke()}
 function asset(id){let im=images[id];return im?.complete&&im.naturalWidth?im:null}
 function sprite(g,id,x,y,w,anchor=.58){let im=asset('prop-'+id);if(!im)return false;let h=w*im.naturalHeight/im.naturalWidth;g.drawImage(im,x-w/2,y-h*anchor,w,h);return true}
 function loadWorldAssets(t){for(const id of [...scenery[t].map(n=>bgPrefix[t]+'-'+n),...worldProps[t].map(n=>'prop-'+n),'turf',G.themes[t].id])if(!images[id]){let im=new Image();images[id]=im;im.onload=()=>{baseCache.clear();clearTimeout(woodRefresh);woodRefresh=setTimeout(()=>{if(page==='golf'){if(screen==='play')draw();else drawCourseCards()}},45)};im.src='golf-'+id+'.webp'}}
 function decor(g,c){
  if(c.theme===0){for(const [id,x,y,w] of propPlaces[c.hole-1]||[])sprite(g,id,x,y,w);return}
  let ids=worldProps[c.theme],seed=c.id*13;
  // Place scenery inside the actual non-playable islands first, then in open pockets outside the fairway.
  for(let p=1;p<c.contours.length;p++){let poly=c.contours[p],x=poly.reduce((s,a)=>s+a[0],0)/poly.length,y=poly.reduce((s,a)=>s+a[1],0)/poly.length,ww=Math.max(...poly.map(a=>a[0]))-Math.min(...poly.map(a=>a[0])),hh=Math.max(...poly.map(a=>a[1]))-Math.min(...poly.map(a=>a[1]));sprite(g,ids[(seed+p)%ids.length],x,y,Math.min(ww*.7,hh*.86,132),.56)}
  let pts=[[170,105],[398,95],[625,110],[118,250],[397,251],[678,252],[170,395],[410,400],[637,398]],placed=0;
  for(let k=0;k<pts.length&&placed<4;k++){let [x,y]=pts[(k+seed)%pts.length];if(G.within(c,{x,y},0)||[[x-35,y],[x+35,y],[x,y-35],[x,y+35]].some(([xx,yy])=>G.within(c,{x:xx,y:yy},0)))continue;if(c.bridge&&x>330&&x<470)continue;if(c.contours.slice(1).some(poly=>Math.hypot(x-poly.reduce((a,b)=>a+b[0],0)/poly.length,y-poly.reduce((a,b)=>a+b[1],0)/poly.length)<110))continue;sprite(g,ids[(seed+placed+1)%ids.length],x,y,70+(placed%2)*24);placed++}
 }
 function sculptedBase(g,c){
  let theme=pal[c.theme],img=asset(bgPrefix[c.theme]+'-'+c.scene)||asset(G.themes[c.theme].id);
  if(img)g.drawImage(img,0,0,G.W,G.H);else{g.fillStyle=theme.grass[2];g.fillRect(0,0,G.W,G.H)}
  decor(g,c);let r=theme.rim;
  g.save();g.translate(0,9);g.shadowColor='#19251599';g.shadowBlur=15;g.shadowOffsetX=3;g.shadowOffsetY=7;contourPath(g,c);g.fillStyle=r[0];g.fill('evenodd');g.restore();
  g.save();g.translate(0,4);woodenRim(g,c,r[1],22);g.restore();woodenRim(g,c,r[2],19);woodenRim(g,c,r[3],14);woodenRim(g,c,r[4],6);
  g.save();contourPath(g,c);g.clip('evenodd');let gr=g.createLinearGradient(70,50,735,445);gr.addColorStop(0,theme.grass[0]);gr.addColorStop(.45,theme.grass[1]);gr.addColorStop(1,theme.grass[2]);g.fillStyle=gr;g.fillRect(0,0,G.W,G.H);
  const tex=asset('turf');if(tex){g.save();g.globalAlpha=c.theme===0?.18:.075;g.globalCompositeOperation='multiply';for(let y=0;y<G.H;y+=144)for(let x=0;x<G.W;x+=144)g.drawImage(tex,x,y,144,144);g.restore()}
  g.save();g.globalAlpha=.065;g.rotate(-.13);for(let x=-100;x<900;x+=56){g.fillStyle='#fffbe6';g.fillRect(x,0,28,620)}g.restore();
  woodenRim(g,c,'#36433e55',13);woodenRim(g,c,'#ffffff22',6);
  if(c.bridge){const [x,y,w,h]=c.bridge;g.fillStyle=r[1];g.fillRect(x,y,w,h);for(let xx=x;xx<x+w;xx+=13){let width=Math.min(12,x+w-xx),gg=g.createLinearGradient(xx,y,xx+width,y);gg.addColorStop(0,r[4]);gg.addColorStop(.7,r[3]);gg.addColorStop(1,r[2]);g.fillStyle=gg;g.fillRect(xx,y,width,h);g.fillStyle=r[0]+'77';g.fillRect(xx+2,y+5,2,3);g.fillRect(xx+2,y+h-8,2,3)}g.fillStyle='#fff4d680';g.fillRect(x,y,w,3);g.fillStyle='#49382a88';g.fillRect(x,y+h-3,w,3)}
  g.beginPath();g.ellipse(c.s.x,c.s.y,21,18,0,0,Math.PI*2);g.strokeStyle='#fff5d8a1';g.lineWidth=1.5;g.setLineDash([3,4]);g.stroke();g.setLineDash([]);g.restore();
  woodenRim(g,c,r[3],6);woodenRim(g,c,r[4],2);
 }
 function cachedSculpt(g,c){let base=baseCache.get(c.id);if(!base){base=document.createElement('canvas');base.width=G.W;base.height=G.H;let bctx=base.getContext('2d');if(!bctx){sculptedBase(g,c);return}sculptedBase(bctx,c);baseCache.set(c.id,base);if(baseCache.size>10)baseCache.delete(baseCache.keys().next().value)}g.drawImage(base,0,0,G.W,G.H)}
 function region(g,o){if(o.ellipse){g.beginPath();g.ellipse(o.x+o.w/2,o.y+o.h/2,o.w/2,o.h/2,0,0,Math.PI*2)}else rounded(g,o.x,o.y,o.w,o.h,9)}
 function area(g,o,a,b,border){region(g,o);g.fillStyle=gradient(g,o.x,o.y,0,o.h,a,b);g.fill();if(border){g.strokeStyle=border;g.lineWidth=2;g.stroke()}}
 function drawMechanisms(g,c,phase){
  const theme=pal[c.theme];g.save();contourPath(g,c);g.clip('evenodd');
  for(const o of c.sand){area(g,o,'#f5e4b4','#c9a46c','#b99d65');g.save();region(g,o);g.clip();for(let i=0;i<90;i++){let x=o.x+(i*31.171)%o.w,y=o.y+(i*17.621)%o.h;circle(g,x,y,i%5===0?1.2:.75,i%2?'#c3a16c88':'#fff6d899')}g.restore()}
  for(const o of c.water){area(g,o,'#a6e7dd','#438fa4','#cdf8d5');g.save();region(g,o);g.clip();g.strokeStyle='#e8ffffbe';g.lineWidth=2;for(let y=o.y+12;y<o.y+o.h;y+=15){g.beginPath();g.moveTo(o.x,y);g.quadraticCurveTo(o.x+o.w/2,y-6+Math.sin(phase*3+y)*4,o.x+o.w,y);g.stroke()}g.restore()}
  for(const o of c.ice){area(g,o,'#dcecf0b8','#9fc9dfbd','#d7ebef');g.save();region(g,o);g.clip();g.strokeStyle='#f7ffff90';g.lineWidth=2;for(let k=0;k<6;k++){g.beginPath();g.moveTo(o.x+k*26,o.y+o.h);g.lineTo(o.x+30+k*26,o.y);g.stroke()}g.restore()}
  for(const o of [...c.slope,...c.boost,...c.belt,...c.flow]){let boost=c.boost.includes(o),belt=c.belt.includes(o),flow=c.flow.includes(o);
   area(g,o,flow?'#a5d8d7':belt?'#dfac91':boost?'#ffe8a2':'#b8d1bb',flow?'#5fa8b3':belt?'#ad7b7b':boost?'#cc9949':'#729989',flow?'#c6f4e2':theme.rim[3]);
   g.save();region(g,o);g.clip();g.translate(o.x+o.w/2,o.y+o.h/2);g.rotate(Math.atan2(o.dy,o.dx));let span=Math.max(o.w,o.h);
   if(belt||flow){for(let j=-span;j<span;j+=15){let x=j+(phase*(belt?32:20))%15;g.fillStyle=flow?'#d9f6ec55':'#f9d8ba55';g.fillRect(x,-span,5,span*2)}}
   for(let j=-16;j<=16;j+=16){g.strokeStyle=flow?'#e3fff1':belt?'#fff4d4':'#fffaf0d0';g.lineWidth=4.2;g.lineCap='round';g.beginPath();g.moveTo(j-8,-10);g.lineTo(j+4,0);g.lineTo(j-8,10);g.stroke()}g.restore()
  }
  for(const o of c.carry){let q=G.movingAt(o,phase);fillRect(g,q.x+3,q.y+6,q.w,q.h,8,'#31344f77');fillRect(g,q.x,q.y,q.w,q.h,8,gradient(g,q.x,q.y,0,q.h,'#d7dded','#8390b5'));g.strokeStyle='#eef7ff';g.lineWidth=2;rounded(g,q.x+3,q.y+3,q.w-6,q.h-6,6);g.stroke();for(let x=q.x+12;x<q.x+q.w-6;x+=14){circle(g,x,q.y+8,2,'#eaf9fc');circle(g,x,q.y+q.h-8,2,'#eaf9fc')}g.strokeStyle='#6173a2';g.lineWidth=4;g.beginPath();g.moveTo(q.x+q.w/2-13,q.y+q.h/2);g.lineTo(q.x+q.w/2+13,q.y+q.h/2);g.moveTo(q.x+q.w/2-13,q.y+q.h/2);g.lineTo(q.x+q.w/2-5,q.y+q.h/2-7);g.moveTo(q.x+q.w/2+13,q.y+q.h/2);g.lineTo(q.x+q.w/2+5,q.y+q.h/2-7);g.stroke()}
  for(const pair of c.portals)for(const [j,o] of pair.entries()){
   const col=j?'#ae8eda':'#65d6d5';circle(g,o.x+2,o.y+4,o.r+3,'#253e5655');circle(g,o.x,o.y,o.r+2,col);circle(g,o.x,o.y,o.r-1,j?'#65569a':'#3b8296');
   if(!sprite(g,theme.portal,o.x,o.y-5,o.r*2.55,.67)){circle(g,o.x,o.y,o.r+2,theme.rim[3])}
   // Lit activation area always remains visible and matches the physical entry circle.
   g.save();g.globalAlpha=.9;circle(g,o.x,o.y+2,o.r*.79,j?'#7462aa':'#478f9a');g.strokeStyle='#f9f3ff';g.lineWidth=2.5;g.beginPath();g.arc(o.x,o.y+2,o.r*.67,phase*1.65+j,phase*1.65+j+4.5);g.stroke();g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(o.x,o.y+2,o.r*.44,-phase*2,-phase*2+4.4);g.stroke();g.restore()
  }
  for(const pair of c.launch){let [a,b]=pair,ang=Math.atan2(b.y-a.y,b.x-a.x);g.save();g.translate(a.x,a.y);g.rotate(ang);circle(g,0,3,a.r+5,'#342f49aa');circle(g,0,0,a.r,theme.rim[2]);fillRect(g,-a.r,-a.r*.55,a.r*1.8,a.r*1.1,6,gradient(g,-a.r,-a.r*.55,0,a.r*1.1,theme.rim[4],theme.rim[1]));circle(g,a.r*.65,0,a.r*.5,theme.rim[0]);circle(g,a.r*.65,0,a.r*.32,'#3e3343');g.restore();circle(g,b.x,b.y,b.r+2,'#f5dc8e88');g.strokeStyle='#fff4c4';g.lineWidth=2;g.setLineDash([6,4]);g.beginPath();g.arc(b.x,b.y,b.r,0,Math.PI*2);g.stroke();g.setLineDash([])}
  function gate(o){fillRect(g,o.x+3,o.y+6,o.w,o.h,6,'#342e3d66');fillRect(g,o.x,o.y,o.w,o.h,6,theme.rim[2]);fillRect(g,o.x+2,o.y+2,o.w-4,o.h-7,4,gradient(g,o.x,o.y,0,o.h,theme.rim[4],theme.rim[3]));g.strokeStyle=theme.rim[1]+'99';g.lineWidth=1.1;for(let x=o.x+7;x<o.x+o.w-3;x+=7){g.beginPath();g.moveTo(x,o.y+4);g.lineTo(x,o.y+o.h-6);g.stroke()}circle(g,o.x+o.w/2,o.y+6,2.7,theme.rim[1])}
  for(const o of c.walls)gate(o);for(const o of c.moving)gate(G.movingAt(o,phase));
  function rock(o){circle(g,o.x+3,o.y+5,o.r+1,'#2a3b4055');if(!sprite(g,theme.rock,o.x,o.y,o.r*2.22,.58)){let gr=g.createRadialGradient(o.x-o.r*.35,o.y-o.r*.4,1,o.x,o.y,o.r);gr.addColorStop(0,theme.rim[4]);gr.addColorStop(1,theme.rim[1]);circle(g,o.x,o.y,o.r,gr)}}
  for(const o of c.bumpers)rock(o);for(const o of c.rolling)rock(G.movingAt(o,phase));
  for(const o of c.spins){
   circle(g,o.x+3,o.y+5,Math.min(20,o.r*.5),'#2d354044');circle(g,o.x,o.y,Math.min(17,o.r*.43),theme.rim[1]);
   for(let k=0;k<(o.arms===4?2:1);k++){let b=G.barAt(o,phase,k);g.lineCap='round';g.lineJoin='round';g.strokeStyle='#2d273d55';g.lineWidth=17;g.beginPath();g.moveTo(b.ax+2,b.ay+4);g.lineTo(b.bx+2,b.by+4);g.stroke();
    g.strokeStyle=theme.spin;g.lineWidth=14;g.beginPath();g.moveTo(b.ax,b.ay);g.lineTo(b.bx,b.by);g.stroke();g.strokeStyle=theme.spinHi;g.lineWidth=8;g.stroke();
    let dx=b.ax-o.x,dy=b.ay-o.y,ln=Math.hypot(dx,dy)||1;for(let j of [-1,1]){g.save();g.translate(o.x+dx*j*.69,o.y+dy*j*.69);g.rotate(Math.atan2(dy,dx));fillRect(g,-o.r*.23,-6,o.r*.46,12,3,theme.spinHi);g.strokeStyle=theme.spin;g.lineWidth=1;for(let x=-o.r*.16;x<o.r*.19;x+=5){g.beginPath();g.moveTo(x,-5);g.lineTo(x,5);g.stroke()}g.restore()}}
   circle(g,o.x,o.y,12,theme.hub);circle(g,o.x-2,o.y-3,7,theme.rim[4]);circle(g,o.x-2,o.y-3,3,theme.rim[1])
  }
  g.restore()
 }
 function drawCup(g,c,phase){let h=G.holeAt(c,phase);circle(g,h.x+1,h.y+3,21,'#40513f4d');circle(g,h.x,h.y,20,'#f8f0d7');circle(g,h.x,h.y,15,'#253b31');circle(g,h.x,h.y+2,11,'#17291f');g.strokeStyle='#fff2dd';g.lineWidth=4;g.beginPath();g.moveTo(h.x,h.y-2);g.lineTo(h.x,h.y-49);g.stroke();g.beginPath();g.moveTo(h.x+2,h.y-49);g.quadraticCurveTo(h.x+20,h.y-54,h.x+34,h.y-41);g.lineTo(h.x+2,h.y-30);g.closePath();g.fillStyle=['#e97d72','#ae597d','#da9948','#8d76cf'][c.theme];g.fill()}
 function drawCourseCards(){if(screen!=='setup')return;for(const el of document.querySelectorAll('[data-golf-preview]')){let c=G.courses[Number(el.dataset.golfPreview)],g=el.getContext('2d');if(!c||!g)continue;g.setTransform(el.width/G.W,0,0,el.height/G.H,0,0);cachedSculpt(g,c);drawMechanisms(g,c,0);drawCup(g,c,0);circle(g,c.s.x,c.s.y,12,'#fff9e7')}}
 function draw(){
  if(!ctx||!canvas||!session||screen!=='play')return;const c=curr(),g=ctx,phase=anim?visualPhase:session.phase;
  g.setTransform(canvas.width/G.W,0,0,canvas.height/G.H,0,0);g.clearRect(0,0,G.W,G.H);cachedSculpt(g,c);drawMechanisms(g,c,phase);drawCup(g,c,phase);
  let p=session.players[session.turn];if(!anim&&!session.holeDone&&!p.done&&!(session.match==='ai'&&session.turn===1)){let b=G.shoot(c,p,aim,power,session.phase,true).points;g.save();g.globalAlpha=.9;g.strokeStyle='#fffdf0';g.lineWidth=2.5;g.setLineDash([3,9]);g.lineCap='round';g.beginPath();g.moveTo(p.x,p.y);let limit=Math.min(b.length-1,drag?24:17);for(let i=1;i<=limit;i++){if(b[i].jump||b[i].flight||G.dist(b[i],b[i-1])>65)break;g.lineTo(b[i].x,b[i].y)}g.stroke();g.setLineDash([]);let ex=p.x+Math.cos(aim)*38,ey=p.y+Math.sin(aim)*38;g.beginPath();g.moveTo(ex,ey);g.lineTo(ex-Math.cos(aim-.55)*11,ey-Math.sin(aim-.55)*11);g.moveTo(ex,ey);g.lineTo(ex-Math.cos(aim+.55)*11,ey-Math.sin(aim+.55)*11);g.stroke();g.restore()}
  function ball(pos,i,active){if(!pos)return;g.save();g.globalAlpha=active?1:.55;circle(g,pos.x+2,pos.y+5,10,'#20352975');if(active){g.strokeStyle='#fff9d0';g.lineWidth=2;g.beginPath();g.arc(pos.x,pos.y,14,0,2*Math.PI);g.stroke()}let gr=g.createRadialGradient(pos.x-3,pos.y-4,1,pos.x,pos.y,10);gr.addColorStop(0,'#fff');gr.addColorStop(.55,ballSkin(i));gr.addColorStop(1,'#66737b');circle(g,pos.x,pos.y,10,gr);for(let k=0;k<4;k++)circle(g,pos.x+Math.cos(k*2)*4,pos.y+Math.sin(k*2)*4,1,'#5e6b7838');g.restore()}
  for(let i=0;i<session.players.length;i++){if(anim?.index===i)continue;let pl=session.players[i];if(!pl.sunk&&i!==session.turn)ball(pl,i,false)}
  if(anim){ball(anim.pos,anim.index,true);if(anim.fx&&visualPhase-anim.fx.t<.45){let f=G.clamp((visualPhase-anim.fx.t)/.45,0,1);g.save();g.globalAlpha=1-f;g.strokeStyle=anim.fx.type==='water'?'#b3f3f3':'#fff4aa';g.lineWidth=3;g.beginPath();g.arc(anim.pos.x,anim.pos.y,12+f*30,0,2*Math.PI);g.stroke();for(let k=0;k<7;k++)circle(g,anim.pos.x+Math.cos(k*2.4)*(13+f*25),anim.pos.y+Math.sin(k*2.4)*(13+f*25),2.3,'#fff4b8');g.restore()}}
  else if(!session.players[session.turn].sunk)ball(session.players[session.turn],session.turn,!session.holeDone)
 }

 function mount(){if(page!=='golf')return;loadWorldAssets(screen==='play'&&session?curr().theme:cfg.theme);if(screen==='setup'){drawCourseCards();return}if(screen!=='play')return;let el=$('golf-canvas');if(!el)return;canvas=el;ctx=el.getContext('2d');let ratio=Math.min(2,window.devicePixelRatio||1);el.width=G.W*ratio;el.height=G.H*ratio;
  const xy=e=>{let r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*G.W/r.width,y:(e.clientY-r.top)*G.H/r.height}};
  el.addEventListener('pointerdown',e=>{if(!canHit()||drag||e.button>0)return;e.preventDefault();wakeAudio();let p=xy(e);drag={id:e.pointerId,x:p.x,y:p.y,oldAim:aim,oldPower:power};el.setPointerCapture?.(e.pointerId)});
  el.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;let p=xy(e),dx=drag.x-p.x,dy=drag.y-p.y,d=Math.hypot(dx,dy);if(d>5){aim=Math.atan2(dy,dx);power=G.clamp(d/150,.05,1);setControls();draw()}});
  el.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;let p=xy(e),dx=drag.x-p.x,dy=drag.y-p.y,d=Math.hypot(dx,dy),old=drag;drag=null;if(!canHit())return;if(d>11){aim=Math.atan2(dy,dx);power=G.clamp(d/150,.05,1);fire(aim,power)}else{let q=session.players[session.turn];if(G.dist(p,q)>10)aim=Math.atan2(p.y-q.y,p.x-q.x);else aim=old.oldAim;setControls();draw()}});
  el.addEventListener('pointercancel',()=>{if(drag){aim=drag.oldAim;power=drag.oldPower;drag=null;setControls();draw()}});el.addEventListener('lostpointercapture',()=>{if(drag){drag=null;draw()}});
  const adjust=(da,dp=0)=>{if(!canHit())return;aim+=da;power=G.clamp(power+dp,.05,1);setControls();draw()};
  $('golf-left')?.addEventListener('click',()=>adjust(-Math.PI/36));$('golf-right')?.addEventListener('click',()=>adjust(Math.PI/36));$('golf-power')?.addEventListener('input',e=>{if(canHit()){power=Number(e.target.value)/100;setControls();draw()}});$('golf-hit')?.addEventListener('click',()=>{if(canHit())fire(aim,power)});
  el.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')adjust(-Math.PI/36);else if(e.key==='ArrowRight')adjust(Math.PI/36);else if(e.key==='ArrowUp')adjust(0,.05);else if(e.key==='ArrowDown')adjust(0,-.05);else if(canHit())fire(aim,power)}});
  if(!anim)visualPhase=session.phase;draw();setControls();if(idleRaf)cancelAnimationFrame(idleRaf);idleLast=performance.now();idleDraw=idleLast;idleRaf=requestAnimationFrame(idleTick);
 }
 function help(){modal('<h2>'+txt('小小高爾夫教練','Your golf coach')+'</h2><ul><li>'+txt('在球場任何位置拖曳：向後拉，放開時球往反方向滾。拉得越長，力道越大。','Drag anywhere: pull back and release to shoot in the opposite direction. Longer pulls mean more power.')+'</li><li>'+txt('也可以點想瞄準的位置，調整方向和力道，再按「擊球」。虛線顯示初段路線。','Tap a target, adjust direction and power, then press Putt. Dots preview the first part of the path.')+'</li><li>'+txt('球停止後才可再次擊球。球道護欄會反彈、沙地會減速、木橋沒有護欄，掉進水裡則回到上一桿位置（計一桿）。','Wait for the ball to stop. Rails bounce, sand slows, an unguarded bridge can drop you into water, and water returns the ball to its previous spot (one stroke).')+'</li><li>'+txt('風車、滑動閘門和移動岩石在瞄準時也會持續運作。傳送門、彈射砲、水流、輸送帶和低重力區會改變球路。','Windmills, sliding gates and rolling rocks keep moving while aiming. Portals, launchers, currents, belts and low-gravity areas change the ball path.')+'</li><li>'+txt('低於或等於標準桿得 3 星，兩桿以內得 2 星，完成至少得 1 星。賽事每洞上限 15 桿；自由單人練習不限桿。','Par or better earns 3 stars, up to two over par earns 2, and any sink earns 1. Rounds cap at 15 strokes per hole; solo practice is unlimited.')+'</li><li>'+txt('雙人與 AI 各有自己的球，輪流擊球，總桿數較少者勝。每洞輪流先開始。','In two-player and AI games, each has a ball and takes turns. Lowest total wins. The starting player alternates by hole.')+'</li></ul>'+closeButton())}
 function leavePrompt(target){if(screen!=='play'){target==='home'?goHome():toSetup();return}modal('<h2>'+txt('要先休息一下嗎？','Take a break?')+'</h2><p>'+txt('進度已自動儲存。下次可以繼續這場球賽。','Progress is automatically saved. Resume this game next time.')+'</p><div class="button-row">'+button(target==='home'?'leave-home':'leave-menu','',txt('儲存並離開','Save and leave'),'primary')+closeButton()+'</div>')}
 function toSetup(){cancel();screen='setup';session=null;closeModal();render();window.scrollTo(0,0)}
 function action(a,v){switch(a){
 case'golf-open':toSetup();break;
 case'golf-theme':cfg.theme=Number(v);cfg.hole=unlocked(cfg.theme);persist();render();break;
 case'golf-mode':cfg.mode=v;persist();render();break;
 case'golf-hole':if(Number(v)<=selectable(cfg.theme)){cfg.hole=Number(v);persist();render()}break;
 case'golf-match':cfg.match=v;persist();render();break;
 case'golf-level':cfg.level=v;persist();render();break;
 case'golf-first':cfg.first=v;persist();render();break;
 case'golf-skin':if(skins[v]&&stars()>=skins[v][3]){cfg.skin=Number(v);persist();render()}break;
 case'golf-start':start();break;case'golf-start-confirm':start(true);break;case'golf-resume':resume();break;
 case'golf-help':help();break;case'golf-hint':hint();break;case'golf-next':advance();break;
 case'golf-continue':if(!anim&&session?.holeDone&&curr().hole<9&&session.players[0].sunk){const id=curr().id+1;data.session.finished=true;persist();cfg.theme=Math.floor(id/9);cfg.hole=id%9;cfg.mode='campaign';start(true)}break;
 case'golf-restart':if(!anim)modal('<h2>'+txt('確定重玩這一洞？','Restart this hole?')+'</h2><p>'+txt('本洞所有玩家桿數會歸零，其他球洞紀錄不變。','All strokes on this hole will reset; other holes are unchanged.')+'</p><div class="button-row">'+button('restart-confirm','',txt('重玩','Restart'),'primary')+closeButton()+'</div>');break;
 case'golf-restart-confirm':cancel();newHole();closeModal();render();scheduleAI();break;
 case'golf-menu':leavePrompt('menu');break;case'golf-home':leavePrompt('home');break;case'golf-leave-home':goHome();break;case'golf-leave-menu':toSetup();break;case'golf-setup':toSetup();break;
 }}
 function exit(){cancel();screen='setup';session=null}
 return {markup,mount,action,exit,home:()=>leavePrompt('home')};
})();
