/* sw.js — офлайн-кэш оболочки игры.
   Манифест (manifest.webmanifest) был с DS-045, а Service Worker — нет: на
   повторном заходе с телефона игра тянула 4 МБ заново, а без сети не
   открывалась вовсе. Стратегия бережная:
     - только same-origin GET; чужие домены (SDK Яндекс Игр) не кэшируются;
     - оболочка (index.html, css, манифест) — network-first, чтобы обновление
       площадки не показывало старую версию;
     - код и ассеты — cache-first с догрузкой в фоне.
   Файл лежит в корне и копируется в dist/ (build.js), потому что область
   видения SW берётся из пути самого файла. */
var CACHE = 'starpatrol-v1';
var SHELL = ['index.html', 'css/game.css', 'manifest.webmanifest', 'js/utils.js'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL).catch(function(){ /* офлайн-старта не критичен */ }); })
    .then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; })
      .map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin !== self.location.origin) return;           // SDK и CDN площадки — без кэша
  if (u.pathname.indexOf('/sw.js') >= 0) return;           // сам себя не кэшируем
  e.respondWith(
    (SHELL.indexOf(u.pathname.replace(/^.*\/(dist\/)?/, '')) >= 0
      ? fetch(req).then(function(r){ var c=r.clone(); caches.open(CACHE).then(function(k){ k.put(req,c); }); return r; })
          .catch(function(){ return caches.match(req); })
      : caches.match(req).then(function(hit){
          var bg = fetch(req).then(function(r){ var c=r.clone(); caches.open(CACHE).then(function(k){ k.put(req,c); }); return r; }).catch(function(){});
          return hit || bg;
        }))
  );
});
