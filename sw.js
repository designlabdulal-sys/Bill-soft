/* Design Lab Service Worker — offline app shell (PWA) */
var CACHE = 'designlab-v1.0.3';
var SHELL = [
  './',
  './index.html',
  './css/app.css',
  './css/fonts/noto-sans-bengali-bengali-400-normal.woff2',
  './css/fonts/noto-sans-bengali-bengali-700-normal.woff2',
  './css/fonts/noto-sans-bengali-latin-400-normal.woff2',
  './css/fonts/noto-sans-bengali-latin-700-normal.woff2',
  './js/utils.js',
  './js/i18n.js',
  './js/db.js',
  './js/drive.js',
  './js/vendor/qrcode.min.js',
  './js/views/dashboard.js',
  './js/views/billing.js',
  './js/views/customers.js',
  './js/views/products.js',
  './js/views/payments.js',
  './js/views/jobs.js',
  './js/views/deliveries.js',
  './js/views/accounts.js',
  './js/views/inventory.js',
  './js/views/employees.js',
  './js/views/reports.js',
  './js/views/comms.js',
  './js/views/settings.js',
  './js/app.js',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
    }).then(function () { self.skipWaiting(); })
  );
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { self.clients.claim(); })
  );
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // let external (e.g. Google) go network directly
  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () { return caches.match(req); })
  );
});
