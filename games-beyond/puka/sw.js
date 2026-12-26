const CACHE='jm-puka-v17a-r2b';
const CORE=['./','./00_OPEN_FIRST.html','./index.html','./puka.css','./puka-art.css','./puka-v05.css','./puka-v05-room.css','./puka-v06.css','./puka-v07.css','./puka-v08.css','./puka-v08-academy.css','./puka-v09.css','./puka-v10.css','./puka-v11.css','./puka-v12.css','./puka-v13.css','./puka-table-read-v02.css','./puka-read-lab-v01.css','./puka-read-calibration-v01.css','./puka-pattern-window-v01.css','./puka-core.js','./puka-human-game-v02.js','./puka-ui.js','./puka-ui.js?r=17a-r2','./puka-input-r2.css','./puka-input-r2.css?r=17a-r2b','./puka-cards-v05.js','./puka-character-v06.js','./puka-world-v07.js','./puka-table-theatre-v09.js','./puka-living-table-v10.js','./puka-deep-house-v13.js','./puka-read-lab-v01.js','./puka-read-calibration-v01.js','./puka-pattern-window-v01.js','./manifest.webmanifest','./registry.json','./assets/puka-card-back.svg','./assets/royal-felt-medallion.svg','./assets/royal-room-backdrop.svg','./assets/portrait-academy-backdrop.svg','./assets/puka-chip-stack.svg','./assets/felt-grain.svg','./assets/court-lower-v07.svg','./assets/court-middle-v07.svg','./assets/court-high-v07.svg','./assets/court-heir-v07.svg','./assets/court-throne-v07.svg','./assets/puka-table-inlay-v08.svg','./assets/puka-treasury-v08.svg','./assets/puka-academy-banner-v08.svg','./assets/puka-dealer-medallion-v09.svg','./assets/puka-board-runway-v09.svg','./assets/puka-chip-column-v10.svg','./assets/puka-deep-house-lattice-v13.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k.startsWith('jm-puka-')).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),scope=new URL('./',self.location.href);
 if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const hit=await cache.match(e.request);
  if(hit)return hit;
  try{
    const r=await fetch(e.request);
    if(r.ok&&r.type!=='opaque')await cache.put(e.request,r.clone());
    return r;
  }catch(err){
    if(e.request.mode==='navigate')return (await cache.match('./00_OPEN_FIRST.html'))||Response.error();
    return Response.error();
  }
 })());
});
