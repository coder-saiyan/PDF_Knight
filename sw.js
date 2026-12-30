/* Offline cache: app shell is cached on first visit; big vendor files are cached when first used. */
const V='pdfknight-v4',SHELL=['./','index.html','editor.html','css/editor.css','js/editor/core.js','js/editor/view.js','js/editor/ann.js','js/editor/side.js','js/editor/export.js','js/editor/ui.js','css/main.css','css/polish.css','css/classic.css','css/consent.css','css/seo.css','js/slugs.js','terms.html','js/consent.js','manifest.webmanifest','assets/icon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  // network first so a new deploy is never hidden by an old cache; cache is only the offline fallback
  e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(h=>h||(r.mode==='navigate'?caches.match('index.html'):Response.error()))));
});
