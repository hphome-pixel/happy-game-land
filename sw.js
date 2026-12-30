// GitHub Pages-safe service worker: only manages this game's cache/scope.
const SCOPE=self.registration.scope;
const PREFIX='happy-chess-land:'+new URL(SCOPE).pathname+':';
const CACHE=PREFIX+'1.1.1';
const ASSETS=['./','index.html','style.css?v=1.1','game.js?v=1.1','app.js?v=1.1','ai-worker.js?v=1.1','forest.webp','icon.png','icon-512.png','manifest.webmanifest','music.mp3'].map(a=>new URL(a,SCOPE).href);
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
