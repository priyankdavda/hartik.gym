/* Offline support: the app files are kept on the device; data goes through the API and is never cached here. */
'use strict';
var SHELL = 'repbook-v1', PHOTOS = 'repbook-photos';
var FILES = ['./', 'index.html', 'css/app.css?v=1', 'js/store.js?v=1', 'js/body.js?v=1', 'js/charts.js?v=1', 'js/app.js?v=1', 'js/exercise.js?v=1', 'js/day.js?v=1',
  'data/exercises.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== SHELL && k !== PHOTOS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.indexOf('/api/') >= 0) return;
  if (url.pathname.indexOf('/img/ex/') >= 0) {   // photos: keep each one after it was first seen
    e.respondWith(caches.open(PHOTOS).then(function (c) {
      return c.match(e.request).then(function (hit) {
        return hit || fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; });
      });
    }));
    return;
  }
  // app files: newest from the network, saved copy when offline
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(SHELL).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request).then(function (hit) { return hit || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()); }); }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var repeat = e.action === 'repeat', ex = e.notification.data && e.notification.data.ex;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (list) {
    if (!list.length) return self.clients.openWindow(ex ? './#/ex/' + ex : './');
    if (repeat) list[0].postMessage({ type: 'repeat', ex: ex });
    return list[0].focus();
  }));
});
