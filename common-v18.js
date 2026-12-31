/* Shared difficulty presentation, opening turn selection and music. */
const AIDifficulty=(()=>{
 const levels=[['easy','', '入門','Easy','輕鬆入門','Beginner'],['normal','', '普通','Normal','友善挑戰','Friendly challenge'],['hard','', '進階','Hard','策略高手','Challenging'],['master','', '大師','Expert','大師挑戰','Expert']];
 function icon(id,small=false){const k=levels.some(x=>x[0]===id)?id:'normal';return '<img class="ai-robot '+(small?'ai-robot-small':'')+'" src="ai-level-'+k+'.webp" alt="" draggable="false">'}
 function stars(id){let n=Math.max(1,levels.findIndex(x=>x[0]===id)+1);return '<span class="ai-stars" aria-hidden="true">'+('★'.repeat(n))+'<span class="ai-stars-empty">'+('☆'.repeat(4-n))+'</span></span>'}
 function tiles(action,current,{details=true,descriptions=null}={}){return '<div class="opponent-tiles ai-tiles">'+levels.map((l,i)=>'<button class="opponent-tile ai-tile '+l[0]+(current===l[0]?' selected':'')+'" data-act="'+action+'" data-val="'+l[0]+'" aria-pressed="'+(current===l[0])+'" aria-label="'+T(l[2],l[3])+' · '+(i+1)+' '+T('星','stars')+'">'+icon(l[0])+stars(l[0])+'<b>'+T(l[2],l[3])+'</b>'+(details?'<small>'+(descriptions?T(descriptions[0][i],descriptions[1][i]):T(l[4],l[5]))+'</small>':'')+'</button>').join('')+'</div>'}
 return {levels,icon,stars,tiles};
})();

const FirstTurn=(()=>{
 'use strict';
 const KEY='hgl-opening-v1',games=['gomoku','ooxx','connect','memory','dark','reversi'],opts=['p1','p2','random','rps','alternate'];
 let data={prefs:{},last:{}};try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&typeof v==='object')data={prefs:v.prefs||{},last:v.last||{}}}catch{}
 let pending=null,serial=0,timer=null;
 const pick=()=>Math.floor(Math.random()*3),random=()=>Math.random()<.5?1:2;
 const slot=(game,match)=>game+':'+match;
 const pref=(game,match)=>opts.includes(data.prefs[slot(game,match)])?data.prefs[slot(game,match)]:'random';
 function savePrefs(){try{localStorage.setItem(KEY,JSON.stringify(data))}catch{}}
 function label(p,match){return match==='ai'?(p===1?T('你','You'):'AI'):T('玩家 '+p,'Player '+p)}
 function select(v){let [game,match,opt]=String(v||'').split(':');if(games.includes(game)&&['ai','two'].includes(match)&&opts.includes(opt)){data.prefs[slot(game,match)]=opt;savePrefs();render()}}
 function markup(game,match){
  if(!['ai','two'].includes(match))return '';
  const chosen=pref(game,match),items=[['p1','①',label(1,match)+T('先手',' first')],['p2','②',label(2,match)+T('先手',' first')],['random','↝',T('隨機','Random')],['rps','✊',T('猜拳','Rock-paper-scissors')],['alternate','⇄',T('輪流先手','Alternate')]];
  return '<section class="opening-setup"><h3 class="setup-label">'+T('誰先開始？','Who goes first?')+'</h3><div class="opening-grid">'+items.map(([id,ico,title])=>'<button class="opening-choice '+(id===chosen?'selected':'')+'" data-act="first-select" data-val="'+slot(game,match)+':'+id+'" aria-pressed="'+(id===chosen)+'"><span aria-hidden="true">'+ico+'</span><b>'+title+'</b></button>').join('')+'</div>'+(chosen==='alternate'?'<small class="opening-note">'+T('第一次隨機，下一局輪到另一方。','The first round is random; then players alternate.')+'</small>':chosen==='rps'?'<small class="opening-note">'+T('猜拳獲勝者先手；平手再猜。','The winner starts; ties play again.')+'</small>':'')+'</section>';
 }
 function cancel(){serial++;if(timer!==null)clearTimeout(timer);timer=null;pending=null}
 function finish(game,match,starter,callback){
  data.last[slot(game,match)]=starter;savePrefs();callback(starter)
 }
 function choose(game,match,callback,{force=null,remember=true}={}){
  if(match==='one'){callback(1);return}
  cancel();const key=slot(game,match),option=pref(game,match),prev=data.last[key];
  if(force===1||force===2){if(remember)finish(game,match,force,callback);else callback(force);return}
  if(option!=='rps'){const p=option==='p1'?1:option==='p2'?2:option==='alternate'&&(prev===1||prev===2)?3-prev:random();finish(game,match,p,callback);return}
  pending={id:++serial,game,match,callback,page,stage:'p1',p1:null,p2:null,result:null,count:3};show()
 }
 const hands=['✊','✌️','🖐️'],handName=i=>[T('石頭','Rock'),T('剪刀','Scissors'),T('布','Paper')][i];
 function handButton(i){return '<button class="rps-hand" data-act="first-hand" data-val="'+i+'" aria-label="'+handName(i)+'"><span>'+hands[i]+'</span><b>'+handName(i)+'</b></button>'}
 function show(){
  const p=pending;if(!p)return;
  const cancelButton='<button class="secondary opening-cancel" data-act="first-cancel">'+T('取消','Cancel')+'</button>';
  let body='<h2>'+T('猜拳決定先手','Rock, paper, scissors')+'</h2>';
  if(p.stage==='p1'||p.stage==='p2'){
   const i=p.stage==='p1'?1:2;
   body+='<p class="rps-label">'+label(i,p.match)+T('，選一個手勢！',' — choose a hand!')+'</p>';
   if(p.match==='two')body+='<p class="rps-private">'+T('請另一位玩家先不要偷看。','The other player should look away.')+'</p>';
   body+='<div class="rps-hands">'+hands.map((_,i)=>handButton(i)).join('')+'</div>'+cancelButton;
  }else if(p.stage==='handoff'){
   body+='<div class="rps-secret"><span>✓</span><p>'+T('玩家 1 的選擇已隱藏。','Player 1’s choice is hidden.')+'</p></div><button class="primary" data-act="first-handoff">'+T('交給玩家 2','Pass to Player 2')+' ›</button>'+cancelButton;
  }else if(p.stage==='countdown'){
   body+='<div class="rps-countdown" role="status">'+p.count+'</div><p>'+T('準備揭曉！','Get ready!')+'</p>'+cancelButton;
  }else{
   body+='<div class="rps-reveal"><div><small>'+label(1,p.match)+'</small><span>'+hands[p.p1]+'</span><b>'+handName(p.p1)+'</b></div><div><small>'+label(2,p.match)+'</small><span>'+hands[p.p2]+'</span><b>'+handName(p.p2)+'</b></div></div><div class="rps-result" role="status">'+(p.result?label(p.result,p.match)+T('獲勝，先手！',' wins and goes first!'):T('平手，再猜一次！','A tie! Try again.'))+'</div><button class="primary" data-act="'+(p.result?'first-begin':'first-retry')+'">'+(p.result?T('開始遊戲','Start game'):T('再猜一次','Try again'))+' ›</button>'+cancelButton;
  }
  modal(body,'opening-modal')
 }
 function countDown(){
  if(!pending)return;pending.stage='countdown';pending.count=3;show();sfx('tap');
  const id=pending.id;
  function step(){timer=null;if(!pending||pending.id!==id||!menuOver||pending.page!==page){cancel();return}
   if(document.hidden){timer=setTimeout(step,250);return}
   if(--pending.count>0){show();sfx('tap');timer=setTimeout(step,420)}
   else{const p=pending;p.result=p.p1===p.p2?0:(p.p1+1)%3===p.p2?1:2;p.stage='result';show();sfx(p.result?'win':'draw')}
  }
  timer=setTimeout(step,420)
 }
 function action(a,v){
  if(a==='first-select'){if(!menuOver)select(v);return}
  if(!pending||pending.page!==page||!menuOver)return;
  const p=pending;
  if(a==='first-cancel'){cancel();closeModal();return}
  if(a==='first-hand'){
   let i=Number(v);if(!Number.isInteger(i)||i<0||i>2)return;
   if(p.stage==='p1'){p.p1=i;if(p.match==='ai'){p.p2=pick();countDown()}else{p.stage='handoff';show()}}
   else if(p.stage==='p2'){p.p2=i;countDown()}
  }else if(a==='first-handoff'&&p.stage==='handoff'){p.stage='p2';show()}
  else if(a==='first-retry'&&p.stage==='result'&&!p.result){p.stage='p1';p.p1=p.p2=null;p.result=null;show()}
  else if(a==='first-begin'&&p.stage==='result'&&p.result){const {game,match,result,callback}=p;cancel();closeModal();finish(game,match,result,callback)}
 }
 return {markup,choose,action,cancel,active:()=>!!pending,pref};
})();

const ParkMusic=(()=>{
 'use strict';
 const tracks=[
  ['forest','森林早晨','Forest Morning','🌿','music-forest.mp3'],
  ['magic','魔法工坊','Magic Workshop','✨','music-magic.mp3'],
  ['candy','糖果派對','Candy Party','🍬','music-candy.mp3'],
  ['afternoon','悠閒午後','Cozy Afternoon','☁','music-afternoon.mp3'],
  ['stars','星空夢境','Starry Dreams','☾','music-stars.mp3']
 ];
 const legacy=['original','樂園原曲','Original Park Theme','♫','music.mp3'];
 let current=null,bag=[],source=null,gain=null,media=null;
 const find=id=>[...tracks,legacy].find(t=>t[0]===id);
 function clamp(v,fallback){v=Number(v);return Number.isFinite(v)?Math.max(0,Math.min(100,v)):fallback}
 function normalize(){
  settings.musicVolume=clamp(settings.musicVolume,35);settings.soundVolume=clamp(settings.soundVolume,75);
  if(settings.musicTrack!=='random'&&!find(settings.musicTrack))settings.musicTrack='random'
 }
 function chooseRandom(){
  if(!bag.length){bag=tracks.map(t=>t[0]);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}if(bag.length>1&&bag[bag.length-1]===current)[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]]}
  return bag.pop()
 }
 function element(){
  const a=$('music');if(media!==a){media=a;a.addEventListener?.('ended',()=>{if(settings.musicTrack==='random'){update(true)}else if(settings.music&&!document.hidden){a.currentTime=0;a.play().catch(()=>{})}});a.addEventListener?.('error',()=>{if(current&&current!=='original'&&settings.music&&startedSound){current='original';a.src=legacy[4];a.loop=true;a.play().catch(()=>{});updateLabel()}})}
  return a
 }
 function attach(ctx){
  if(!ctx||source)return;const a=element();
  if(!ctx.createMediaElementSource||!ctx.createGain)return;
  try{source=ctx.createMediaElementSource(a);gain=ctx.createGain();source.connect(gain);gain.connect(ctx.destination)}catch(e){if(source){try{source.connect(ctx.destination)}catch{}}gain=null}
 }
 function volume(){const a=element(),v=clamp(settings.musicVolume,35)/100;try{if(gain){a.volume=1;gain.gain.value=v}else a.volume=v}catch{}}
 function updateLabel(){let e=$('music-now');if(e)e.textContent=current&&settings.music?T('正在播放：','Now playing: ')+T(find(current)?.[1]||'',find(current)?.[2]||''):T('背景音樂已關閉','Music is off')}
 function update(advance=false){
  normalize();const a=element();volume();
  if(!settings.music||!startedSound||document.hidden){a.pause();updateLabel();return}
  let chosen=settings.musicTrack==='random'?(advance||!find(current)?chooseRandom():current):settings.musicTrack;
  if(!find(chosen))chosen='original';
  if(current!==chosen||!a.getAttribute?.('src')){current=chosen;a.src=find(chosen)[4];}
  a.loop=settings.musicTrack!=='random';
  // Reuse the same audio element, do not restart songs while moving around the park.
  if(a.paused||advance)a.play().catch(()=>{});
  updateLabel()
 }
 function setTrack(id){if(id!=='random'&&!find(id))return;settings.musicTrack=id;settings.music=true;bag=[];if(id==='random')update(true);else update();save();render();settingsModal()}
 function next(){if(settings.musicTrack==='random'){update(true)}else{const i=tracks.findIndex(t=>t[0]===settings.musicTrack);settings.musicTrack=tracks[(i+1)%tracks.length][0];settings.music=true;update();save();settingsModal()}updateLabel()}
 function slider(kind,value){const key=kind==='music'?'musicVolume':kind==='sfx'?'soundVolume':null;if(!key)return;settings[key]=clamp(value,key==='musicVolume'?35:75);save();if(key==='musicVolume')volume();const lab=$('volume-'+kind+'-value');if(lab)lab.textContent=settings[key]+'%'}
 function markup(){
  normalize();
  let sel=settings.musicTrack;
  const item=(id,title,ico)=>'<button class="music-option '+(sel===id?'selected':'')+'" data-act="music-track" data-val="'+id+'" aria-pressed="'+(sel===id)+'"><span>'+ico+'</span><b>'+title+'</b>'+(sel===id?'<i>✓</i>':'')+'</button>';
  return '<section class="music-settings"><div class="music-heading"><h3>'+T('背景音樂','Background music')+'</h3><button class="secondary music-next" data-act="music-next" '+(!settings.music?'disabled':'')+'>'+T('下一首','Next')+' ›</button></div><p id="music-now" class="music-now">'+(settings.music?(current?T('正在播放：','Now playing: ')+T(find(current)?.[1]||'',find(current)?.[2]||''):T('播放選擇','Playlist')):T('背景音樂已關閉','Music is off'))+'</p><div class="music-options">'+item('random',T('隨機播放','Shuffle'),'⇄')+tracks.map(t=>item(t[0],T(t[1],t[2]),t[3])).join('')+item('original',T(legacy[1],legacy[2]),legacy[3])+'</div>'+[['music','musicVolume',T('背景音樂音量','Music volume')],['sfx','soundVolume',T('遊戲音效音量','Effects volume')]].map(([id,key,title])=>'<label class="volume-row" for="volume-'+id+'"><span>'+title+'</span><b id="volume-'+id+'-value">'+settings[key]+'%</b><input id="volume-'+id+'" data-audio-volume="'+id+'" type="range" min="0" max="100" step="5" value="'+settings[key]+'" aria-label="'+title+'"></label>').join('')+'</section>'
 }
 return {normalize,attach,update,markup,setTrack,next,slider,tracks};
})();
