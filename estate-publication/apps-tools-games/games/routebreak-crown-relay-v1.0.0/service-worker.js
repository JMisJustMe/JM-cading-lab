const CACHE='routebreak-v1.0.0-r2-contact';
const OLD='routebreak-v1.0.0-split-source';
const VERSION='1.0.0-r2';
const VERSIONED_FILES=['./src/styles.css','./src/game-core.js','./src/game-render.js'];
const FILES=['./','./index.html','./src/game-simulation.js','./manifest.webmanifest',...VERSIONED_FILES,...VERSIONED_FILES.map(path=>path+'?r='+VERSION)];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(p=>new Request(p,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await caches.delete(OLD);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),scope=new URL('./',location.href);if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;e.respondWith((async()=>{const c=await caches.open(CACHE),r=await c.match(e.request);if(r)return r;try{const r=await fetch(e.request);if(r.ok&&r.type!=='opaque')await c.put(e.request,r.clone());return r}catch{if(e.request.mode==='navigate')return await c.match('./index.html')||Response.error();return Response.error()}})())});
