/* NONAME service worker — offline cache */
'use strict';

var CACHE = 'noname-v5';

var CORE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './obf.js',
  './manifest.webmanifest',
  './fonts/fonts.css',
  "./fonts/cIf6MapbsEk7TDLdtEz1BwkWi6pgeL4.woff2",
  "./fonts/cIf6MapbsEk7TDLdtEz1BwkWkapgeL4.woff2",
  "./fonts/cIf6MapbsEk7TDLdtEz1BwkWn6pg.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeJI91R5_F.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeJI91SZ_F7AY.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeJI91U5_F7AY.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeQI51R5_F.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeQI51SZ_F7AY.woff2",
  "./fonts/cIflMapbsEk7TDLdtEz1BwkeQI51U5_F7AY.woff2",
  "./fonts/tDbv2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKwBNntkaToggR7BYRbKPx7cwhsk.woff2",
  "./fonts/tDbv2o-flEEny0FZhsfKu5WU4zr3E_BX0PnT8RD8yKwBNntkaToggR7BYRbKPxDcwg.woff2",
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-32.png',
  './icons/favicon-16.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k !== CACHE;
      }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(request, copy);
          });
        }
        return response;
      }).catch(function () {
        return cached || caches.match('./index.html');
      });
      return cached || network;
    })
  );
});
