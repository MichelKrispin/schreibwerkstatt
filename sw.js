const prefix='werkstatt:'+self.registration.scope+':';
const cacheName=prefix+'11';
const index=new URL('./index.html',self.registration.scope).href;
const files=['./index.html','./style.css','./app.js','./routes.js','./views.js','./sample.js','./storage.js','./export.js','./app.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(files.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  let resource=request;
  if(request.mode==='navigate'){
    const url=new URL(request.url);
    url.search='';
    url.hash='';
    if(url.href!==self.registration.scope&&url.href!==index)return;
    resource=index;
  }
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return await cache.match(resource)||fetch(request);
  })());
});
