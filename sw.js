// GitHub Pages-safe service worker: only manages this game's cache/scope.
const SCOPE=self.registration.scope;
const PREFIX='happy-chess-land:'+new URL(SCOPE).pathname+':';
const CACHE=PREFIX+'2.0';
const ASSETS=['./','index.html','style.css?v=1.4','ipad.css?v=1.4','game.js?v=1.5.2','app.js?v=2.0','connect.css?v=1.5.2','connect-engine.js?v=1.5.2','connect-ui.js?v=1.8','connect-worker.js?v=1.8','connect-variants.js?v=1.8','memory-engine.js?v=1.5.2','memory-ui.js?v=1.8','block-engine.js?v=1.5.3','block-ui.js?v=1.8','expansion.css?v=1.5.4','block-cover.webp','memory-acorn.webp','memory-bamboo.webp','memory-banana.webp','memory-bear.webp','memory-bee.webp','memory-bone.webp','memory-carrot.webp','memory-cat.webp','memory-cheese.webp','memory-cover.webp','memory-dog.webp','memory-elephant.webp','memory-eucalyptus.webp','memory-fish.webp','memory-flower.webp','memory-honey.webp','memory-koala.webp','memory-monkey.webp','memory-mouse.webp','memory-panda.webp','memory-peanut.webp','memory-penguin.webp','memory-rabbit.webp','memory-squirrel.webp','memory-yarn.webp','connect-cover.webp','ai-worker.js?v=1.5.2','forest.webp','sort-workshop.webp','gomoku-cover.webp','ooxx-cover.webp','potion-lab.webp','candy-shop.webp','sort-engine.js?v=1.4','sort-ui.js?v=1.4','sort-worker.js?v=1.4','icon.png?v=1.2','icon-512.png?v=1.2','apple-touch-icon.png?v=1.2','manifest.webmanifest?v=1.2','music.mp3','dark.css?v=1.6','dark-engine.js?v=1.6','dark-ui.js?v=1.8','dark-worker.js?v=1.6','dark-classic-1-advisor.webp','dark-classic-1-cannon.webp','dark-classic-1-chariot.webp','dark-classic-1-elephant.webp','dark-classic-1-horse.webp','dark-classic-1-king.webp','dark-classic-1-pawn.webp','dark-classic-2-advisor.webp','dark-classic-2-cannon.webp','dark-classic-2-chariot.webp','dark-classic-2-elephant.webp','dark-classic-2-horse.webp','dark-classic-2-king.webp','dark-classic-2-pawn.webp','dark-classic-back.webp','dark-cover.webp','dark-forest-1-advisor.webp','dark-forest-1-cannon.webp','dark-forest-1-chariot.webp','dark-forest-1-elephant.webp','dark-forest-1-horse.webp','dark-forest-1-king.webp','dark-forest-1-pawn.webp','dark-forest-2-advisor.webp','dark-forest-2-cannon.webp','dark-forest-2-chariot.webp','dark-forest-2-elephant.webp','dark-forest-2-horse.webp','dark-forest-2-king.webp','dark-forest-2-pawn.webp','dark-forest-back.webp','reversi.css?v=1.7','reversi-engine.js?v=1.7','reversi-ui.js?v=1.8','reversi-worker.js?v=1.7','reversi-celestial-1.webp','reversi-celestial-2.webp','reversi-classic-1.webp','reversi-classic-2.webp','reversi-cover.webp','common-v18.js?v=1.8','polish-v18.css?v=1.8','ai-level-easy.webp','ai-level-normal.webp','ai-level-hard.webp','ai-level-master.webp','music-forest.mp3','music-magic.mp3','music-candy.mp3','music-afternoon.mp3','music-stars.mp3','golf.css?v=2.0','golf-engine.js?v=2.0','golf-ui.js?v=2.0','golf-worker.js?v=2.0','golf-cover.webp','golf-forest.webp','golf-candy.webp','golf-island.webp','golf-space.webp','golf-prop-flowers.webp','golf-prop-lantern.webp','golf-prop-mill.webp','golf-prop-mushrooms.webp','golf-prop-pines.webp','golf-prop-rocks.webp','golf-prop-sign.webp','golf-prop-stump.webp','golf-turf.webp','golf-wood-brook.webp','golf-wood-glade.webp','golf-wood-meadow.webp','golf-wood-twilight.webp','golf-candy-berry.webp','golf-candy-castle.webp','golf-candy-cookie.webp','golf-candy-mint.webp','golf-island-cove.webp','golf-island-harbor.webp','golf-island-ocean.webp','golf-island-temple.webp','golf-prop-candycastle.webp','golf-prop-crystals.webp','golf-prop-gumdrops.webp','golf-prop-islandrock.webp','golf-prop-jelly.webp','golf-prop-lollipop.webp','golf-prop-meteor.webp','golf-prop-planet.webp','golf-prop-ship.webp','golf-prop-spacearch.webp','golf-prop-stonearch.webp','golf-prop-treasure.webp','golf-space-asteroid.webp','golf-space-cosmic.webp','golf-space-moon.webp','golf-space-void.webp'].map(a=>new URL(a,SCOPE).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function cachedRange(req,cached){
 const range=req.headers.get('range'), m=/^bytes=(\d*)-(\d*)$/.exec(range||'');
 if(!m||(!m[1]&&!m[2]))return fetch(req);
 const data=await cached.arrayBuffer(), total=data.byteLength;
 let start=m[1]?Number(m[1]):Math.max(0,total-Number(m[2]));
 let end=m[1]?(m[2]?Math.min(Number(m[2]),total-1):total-1):total-1;
 if(start<0||start>=total||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
 return new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'audio/mpeg','Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+total,'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(SCOPE))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(req.mode==='navigate'){
   try{return await fetch(req)}catch{return (await cache.match(new URL('index.html',SCOPE).href))||Response.error()}
  }
  const hit=await cache.match(req.url);
  if(hit&&req.headers.has('range')&&url.pathname.endsWith('/music.mp3'))return cachedRange(req,hit);
  return hit||fetch(req);
 })());
});
