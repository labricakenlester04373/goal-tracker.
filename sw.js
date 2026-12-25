const C="goal-tracker-v77",F=["./","index.html","manifest.json","icon2-180.png","icon2-192.png","icon2-512.png","sounds/vault-open.m4a","sounds/wrong-knock.m4a","sounds/journal-unlock.m4a"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{const q=e.request;if(q.method!=="GET")return;const same=new URL(q.url).origin===location.origin;if(!same)return;
  e.respondWith(fetch(q.url,{cache:"no-cache",credentials:"same-origin"}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(q,cp))}return r}).catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||caches.match("index.html"))))});
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={title:"Goal Tracker",body:e.data?e.data.text():""}}
  e.waitUntil(self.registration.showNotification(d.title||"Goal Tracker",{body:d.body||"",tag:d.tag||undefined,icon:"icon2-192.png",badge:"icon2-192.png",data:{t:d.title||"",b:d.body||""}}))});
self.addEventListener("notificationclick",e=>{const d=e.notification.data||{};e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>{for(const c of l){if("focus" in c){c.postMessage({nf:1,t:d.t,b:d.b});return c.focus()}}return self.clients.openWindow("./?nf="+encodeURIComponent(d.t||"")+"&nb="+encodeURIComponent(d.b||""))}))});
