const CACHE='jm-bonewake-v1-13';
const CORE=[
 './','./index.html','./00_OPEN_FIRST.html','./manifest.webmanifest','./bonewake-icon.svg',
 './bonewake-estate-standard.css','./bonewake-estate-runtime.js',
 './bonewake-p01.css','./bonewake-p02.css','./bonewake-p03.css','./bonewake-p04.css','./bonewake-p05.css',
 './bonewake-core-p01.js','./bonewake-core-p02.js','./bonewake-core-p03.js','./bonewake-core-p04.js','./bonewake-core-p05.js','./bonewake-core-p06.js','./bonewake-core-p07.js',
 './bonewake-render-p01.js','./bonewake-render-p02.js','./bonewake-render-p03.js','./bonewake-render-p04.js','./bonewake-input.js'
];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('jm-bonewake-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Restrict caching to this game's known shell; never evict or serve other games.
const KNOWN=new Set(CORE.map(p=>new URL(p,self.registration.scope).pathname));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url);if(u.origin!==location.origin||!KNOWN.has(u.pathname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}return r}).catch(async()=>{
   const c=await caches.open(CACHE);const hit=await c.match(e.request,{ignoreSearch:true});
   if(hit)return hit;
   return e.request.mode==='navigate'?await c.match('./00_OPEN_FIRST.html')||Response.error():Response.error()
 }))
});
