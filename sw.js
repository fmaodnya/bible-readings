const CACHE = 'bible-plan-v17';
const SHELL = [
  './','index.html','app.css','app.js','manifest.webmanifest',
  'data/plan.json','data/manifest.json','data/taranim-index.json','data/taranim/h-00.json','data/taranim/h-01.json','data/taranim/h-02.json','data/taranim/h-03.json','data/taranim/h-04.json','data/taranim/h-05.json','data/taranim/h-06.json','data/taranim/h-07.json','data/taranim/h-08.json','data/taranim/h-09.json','data/taranim/h-10.json','data/taranim/h-11.json','data/taranim/h-12.json','data/taranim/h-13.json','data/taranim/h-14.json','data/taranim/h-15.json','data/taranim/h-16.json','data/taranim/h-17.json','data/taranim/h-18.json','data/taranim/h-19.json','data/taranim/h-20.json','data/taranim/h-21.json','data/taranim/h-22.json','data/taranim/h-23.json','data/taranim/h-24.json','data/taranim/h-25.json','data/taranim/h-26.json','data/taranim/h-27.json','data/taranim/h-28.json','data/agpeya.json','data/salawat.json',
  'assets/hero.webp','assets/sun.webp','assets/moon.webp','assets/icon-192.png','assets/icon-512.png','assets/icon-180.png','assets/icon-maskable-512.png',
  'fonts/baloo.woff2','fonts/cairo.woff2'
];
self.addEventListener('install', e=>{
  e.waitUntil((async()=>{
    const c = await caches.open(CACHE);
    await Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e=>{
  e.waitUntil((async()=>{
    const keys = await caches.keys();
    await Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;
  if(req.mode==='navigate'){
    e.respondWith((async()=>{
      const c = await caches.open(CACHE);
      return (await c.match('index.html')) || (await c.match('./')) || fetch(req);
    })());
    return;
  }
  e.respondWith((async()=>{
    const c = await caches.open(CACHE);
    const hit = await c.match(req);
    if(hit) return hit;
    try{
      const res = await fetch(req);
      if(res && res.ok) c.put(req, res.clone());
      return res;
    }catch(err){
      return new Response('', {status:504});
    }
  })());
});
