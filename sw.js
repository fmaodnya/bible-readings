const CACHE = 'readings-v25';
const SHELL = [
  './','index.html','app.css?v=25','app.js?v=25','manifest.webmanifest',
  'data/plan.json','data/manifest.json','data/taranim-index.json','data/taranim-kw.json','data/agpeya.json','data/salawat.json',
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

// بيانات المحتوى: الشبكة الأول، والكاش بديل — عشان التحديثات توصل من غير ما المستخدم يمسح حاجة
async function netFirst(req, fallbackUrl){
  const c = await caches.open(CACHE);
  try{
    const res = await fetch(req, {cache:'no-store'});
    if(res && res.ok) c.put(req, res.clone());
    return res;
  }catch(err){
    const hit = (await c.match(req)) || (fallbackUrl ? await c.match(fallbackUrl) : null);
    if(hit) return hit;
    return new Response('', {status:504});
  }
}

self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;

  if(req.mode==='navigate'){
    e.respondWith(netFirst(req, 'index.html'));
    return;
  }
  if(/\/data\/.*\.json$/.test(url.pathname)){
    e.respondWith(netFirst(req));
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
