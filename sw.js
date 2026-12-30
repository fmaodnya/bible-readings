const VERSION = 'v29';
// قشرة التطبيق (الكود والأيقونات): بتتغير مع كل نسخة
const SHELL_CACHE = 'readings-shell-' + VERSION;
// المحتوى (القراءات والترانيم والأجبية): كاش ثابت مش بيتمسح مع تحديث التطبيق
const DATA_CACHE = 'readings-data';
const SHELL = [
  './','index.html','app.css?v=28','app.js?v=28','manifest.webmanifest','data/offline-manifest.json',
  'assets/hero.webp','assets/sun.webp','assets/moon.webp','assets/icon-192.png','assets/icon-512.png','assets/icon-180.png','assets/icon-maskable-512.png',
  'fonts/baloo.woff2','fonts/cairo.woff2'
];

self.addEventListener('install', e=>{
  e.waitUntil((async()=>{
    const c = await caches.open(SHELL_CACHE);
    const failed = [];
    await Promise.all(SHELL.map(async u=>{
      for(let i=0;i<2;i++){
        try{
          const r = await fetch(new Request(u, {cache:'reload'}));
          if(!r.ok) throw new Error('HTTP ' + r.status);
          await c.put(new Request(u), r);
          return;
        }catch(err){}
      }
      failed.push(u);
    }));
    if(failed.length){
      // النزول ما كملش: بنسيب النسخة القديمة شغالة زي ما هي
      throw new Error('shell incomplete: ' + failed.join(', '));
    }
    try{ if(navigator.storage && navigator.storage.persist) await navigator.storage.persist(); }catch(err){}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e=>{
  e.waitUntil((async()=>{
    const keys = await caches.keys();
    // بنمسح قشرة النسخ القديمة بس. المحتوى المنزّل بيفضل.
    await Promise.all(keys.filter(k=>k!==SHELL_CACHE && k!==DATA_CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});

async function netFirst(cacheName, req, fallbackUrl){
  const c = await caches.open(cacheName);
  try{
    const res = await fetch(req);
    if(res && res.ok) c.put(req, res.clone());
    return res;
  }catch(err){
    const hit = (await c.match(req)) || (fallbackUrl ? await c.match(fallbackUrl) : null);
    if(hit) return hit;
    return new Response('', {status:504});
  }
}

async function cacheFirst(req){
  for(const name of [SHELL_CACHE, DATA_CACHE]){
    const c = await caches.open(name);
    const hit = await c.match(req);
    if(hit) return hit;
  }
  try{
    const res = await fetch(req);
    if(res && res.ok){ const c = await caches.open(SHELL_CACHE); c.put(req, res.clone()); }
    return res;
  }catch(err){ return new Response('', {status:504}); }
}

self.addEventListener('fetch', e=>{
  const req = e.request;
  if(req.method!=='GET') return;
  const url = new URL(req.url);
  if(url.origin!==location.origin) return;

  if(req.mode==='navigate'){ e.respondWith(netFirst(SHELL_CACHE, req, 'index.html')); return; }
  if(url.pathname.endsWith('/data/offline-manifest.json')){ e.respondWith(netFirst(SHELL_CACHE, req)); return; }
  if(/\/data\/.*\.json$/.test(url.pathname)){ e.respondWith(netFirst(DATA_CACHE, req)); return; }
  e.respondWith(cacheFirst(req));
});
