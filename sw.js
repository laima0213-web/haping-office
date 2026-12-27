/* 은혜의 하핑 비서실 — 오프라인 껍데기 캐시 */
var CACHE = 'haping-office-v73';
var SHELL = [
  './',
  'index.html',
  'styles.css',
  'fonts/KyoboHandwriting2019.woff',
  'app.js',
  'wb-covers.js?v=2',
  'font-pref.js',
  'trips-seed.js',
  'kr-map-data.js',
  'manifest.json',
  'img/studio-villa-bg.webp?v=20261227villa',
  'camping.html?v=72',
  'assets/ootd-yunbom.png',
  'assets/camping/all.png',
  'assets/camping/adults.png',
  'assets/camping/kids.png',
  'icon-192.png?v=cheese2',
  'icon-512.png?v=cheese2',
  'icon-180.png?v=cheese2',
  'icon-maskable-512.png?v=cheese2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(SHELL).catch(function () {});
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* Firebase·폰트는 그대로 */
  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match('index.html'); });
    })
  );
});
