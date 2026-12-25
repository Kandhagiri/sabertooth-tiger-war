const CACHE_NAME = 'saber-volt-v4';

const PRECACHE_URLS = [
  './',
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

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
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

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isAsset = url.pathname.indexOf('/assets/sprites/') !== -1 ||
                  url.pathname.indexOf('/assets/icons/') !== -1;

  if (isAsset) {
    // Cache-first for sprites & icons for instant offline rendering
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (resp) {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          }
          return resp;
        });
      })
    );
    return;
  }

  // Network-first with instant cache fallback for HTML, CSS, JS, and manifest
  event.respondWith(
    fetch(req).then(function (resp) {
      if (resp && resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
      }
      return resp;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return caches.match('./index.html', { ignoreSearch: true });
        }
        return Response.error();
      });
    })
  );
});
