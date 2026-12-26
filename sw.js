const CACHE_NAME = 'saber-volt-v5';

const PRECACHE_FILES = [
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './src/audio.js',
  './src/game.js',
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/sprites/jungle_bg.jpg',
  './assets/sprites/jungle_bg_2.jpg',
  './assets/sprites/jungle_bg_3.jpg',
  './assets/sprites/bg_swamp.jpg',
  './assets/sprites/bg_glacier.jpg',
  './assets/sprites/bg_canyon.jpg',
  './assets/sprites/hero_tiger.png',
  './assets/sprites/dragon_stalker.png',
  './assets/sprites/dragon_wyvern.png',
  './assets/sprites/dragon_phantom.png',
  './assets/sprites/dragon_brute.png',
  './assets/sprites/dragon_boss.png',
  './assets/sprites/enemy_scorpion.png',
  './assets/sprites/enemy_gorilla.png',
  './assets/sprites/enemy_spider.png',
  './assets/sprites/enemy_raptor.png'
];

// iOS / iPadOS WebKit rejects redirected responses served by a Service Worker for navigations.
// Clone redirected responses into a clean non-redirected Response before caching or returning.
function cleanResponse(resp) {
  if (!resp || !resp.redirected) return resp;
  return new Response(resp.body, {
    status: resp.status,
    statusText: resp.statusText,
    headers: new Headers(resp.headers)
  });
}

function precacheAll(cache) {
  const scope = self.registration.scope;
  const rootUrl = new URL('./', scope).href;
  return Promise.all(
    PRECACHE_FILES.map(function (rel) {
      const absUrl = new URL(rel, scope).href;
      return fetch(new Request(absUrl, { cache: 'reload' })).then(function (resp) {
        if (!resp.ok) {
          throw new Error('Failed to cache ' + rel + ' (' + resp.status + ')');
        }
        const cleaned = cleanResponse(resp);
        if (rel === './index.html') {
          return Promise.all([
            cache.put(absUrl, cleaned.clone()),
            cache.put(rootUrl, cleaned)
          ]);
        }
        return cache.put(absUrl, cleaned);
      });
    })
  );
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(precacheAll).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE_NAME; })
            .map(function (key) { return caches.delete(key); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (!event.data || event.data.type !== 'RECACHE') return;
  const replyTarget = event.source;
  event.waitUntil(
    caches.open(CACHE_NAME).then(precacheAll).then(function () {
      if (replyTarget && replyTarget.postMessage) {
        replyTarget.postMessage({ type: 'RECACHED', count: PRECACHE_FILES.length + 1 });
      }
    }).catch(function () {
      if (replyTarget && replyTarget.postMessage) {
        replyTarget.postMessage({ type: 'RECACHE_ERROR' });
      }
    })
  );
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const scope = self.registration.scope;
  const rootUrl = new URL('./', scope).href;
  const indexUrl = new URL('./index.html', scope).href;
  const cleanUrl = url.origin + url.pathname;
  const isNav = req.mode === 'navigate' || req.destination === 'document';

  if (isNav) {
    // Cache-First + silent background refresh so iPad launches instantaneously offline
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(indexUrl, { ignoreSearch: true }).then(function (cached) {
          const refresh = fetch(new Request(indexUrl, { cache: 'no-cache' })).then(function (resp) {
            if (resp && resp.ok) {
              const cleaned = cleanResponse(resp);
              return Promise.all([
                cache.put(indexUrl, cleaned.clone()),
                cache.put(rootUrl, cleaned.clone())
              ]).then(function () {
                return cleaned;
              });
            }
            return resp;
          }).catch(function () {
            return null;
          });

          if (cached) {
            event.waitUntil(refresh);
            return cached;
          }
          return refresh.then(function (fresh) {
            return fresh || cache.match(rootUrl, { ignoreSearch: true }) || Response.error();
          });
        });
      })
    );
    return;
  }

  const isCodeOrManifest = url.pathname.endsWith('.css') ||
                           url.pathname.endsWith('.js') ||
                           url.pathname.endsWith('.webmanifest');

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(cleanUrl, { ignoreSearch: true }).then(function (cached) {
        const refresh = fetch(req).then(function (resp) {
          if (resp && resp.ok) {
            const cleaned = cleanResponse(resp);
            cache.put(cleanUrl, cleaned.clone());
            return cleaned;
          }
          return resp;
        }).catch(function () {
          return null;
        });

        if (cached) {
          if (isCodeOrManifest) {
            event.waitUntil(refresh);
          }
          return cached;
        }
        return refresh.then(function (fresh) {
          return fresh || Response.error();
        });
      });
    })
  );
});
