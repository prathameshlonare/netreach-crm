// NetReach CRM shell service worker.
// Bump CACHE when the shell asset list changes. Navigations are
// network-first (fresh index.html wins); other shell assets are
// stale-while-revalidate so repeat loads are instant offline too.
// API calls are never intercepted.
var CACHE = 'netreach-shell-v1';
var SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'icons/icon-128.png',
  'vendor/fonts/fonts.css',
  'vendor/fonts/figtree-400.woff2',
  'vendor/fonts/jetbrains-mono-400.woff2',
  'vendor/react.production.min.js',
  'vendor/react-dom.production.min.js',
  'vendor/tailwind.js',
  'css/theme.css',
  'css/crm.css',
  'js/tailwind-config.js',
  'js/crm-data.js',
  'js/crm-icons.js',
  'js/crm-modals.js',
  'js/crm-views.js',
  'js/crm-flow.js',
  'js/crm-app.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; })
          .map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf('/api/') === 0) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(e.request).then(function (cached) {
    var network = fetch(e.request).then(function (res) {
      if (res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(e.request, copy); });
      }
      return res;
    }).catch(function () { return cached; });
    return cached || network;
  }));
});
