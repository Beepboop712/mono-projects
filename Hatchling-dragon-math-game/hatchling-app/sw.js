/* The Hatchling: keeps every file of the game on the device, so that it opens with no network.
   tools/build_app.py fills in the two blanks. BUILD changes whenever any file of the game changes,
   and that change is what makes a device fetch the new copy. */
'use strict';
var BUILD = 'b30181de4538';
var CACHE = 'hatchling-' + BUILD;
var ROOT = new URL('./', self.location.href).pathname;
var FILES = [
  "THIRD-PARTY-NOTICES.txt",
  "app.css",
  "app.js",
  "fonts/baloo-2-latin-ext-wght-normal.woff2",
  "fonts/baloo-2-latin-wght-normal.woff2",
  "fonts/fonts.css",
  "fonts/lilita-one-latin-400-normal.woff2",
  "fonts/lilita-one-latin-ext-400-normal.woff2",
  "game.css",
  "icons/apple-touch-icon-152.png",
  "icons/apple-touch-icon-167.png",
  "icons/apple-touch-icon-180.png",
  "icons/favicon-32.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "./",
  "js/actors.js",
  "js/balance.js",
  "js/beam.js",
  "js/cairn.js",
  "js/cloud.js",
  "js/court.js",
  "js/dens.js",
  "js/downs.js",
  "js/ending.js",
  "js/folk.js",
  "js/frac.js",
  "js/frost.js",
  "js/isles.js",
  "js/jungle.js",
  "js/leap.js",
  "js/line.js",
  "js/main.js",
  "js/moor.js",
  "js/music.js",
  "js/nest.js",
  "js/plot.js",
  "js/puzzle.js",
  "js/ratio.js",
  "js/replay.js",
  "js/ring.js",
  "js/sand.js",
  "js/shop.js",
  "js/sow.js",
  "js/stack.js",
  "js/strand.js",
  "js/terrain.js",
  "js/ui.js",
  "js/util.js",
  "js/weigh.js",
  "js/wood.js",
  "js/world.js",
  "licenses/Baloo-2-OFL.txt",
  "licenses/Lilita-One-OFL.txt",
  "licenses/three.js-LICENSE.txt",
  "manifest.webmanifest",
  "vendor/three.min.js"
];

/* Fetch a file past the browser's own cache, so that an old copy is never kept as the new one. */
function fresh(url) {
  return fetch(new Request(url, { cache: 'reload' })).then(function (r) {
    if (!r.ok) throw new Error(url + ' answered ' + r.status);
    /* A file that arrived by way of a redirect cannot be handed to a page that is opening. Wrap it again. */
    if (!r.redirected) return r;
    return r.blob().then(function (body) { return new Response(body, { status: r.status, statusText: r.statusText, headers: r.headers }); });
  });
}

/* Keep nothing unless everything arrived: a half-filled copy would open a broken game. */
self.addEventListener('install', function (e) {
  e.waitUntil(Promise.all(FILES.map(fresh)).then(function (all) {
    return caches.open(CACHE).then(function (c) {
      return Promise.all(all.map(function (r, i) { return c.put(FILES[i], r); }));
    });
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.map(function (n) { return n.indexOf('hatchling-') === 0 && n !== CACHE ? caches.delete(n) : null; }));
  }).then(function () { return self.clients.claim(); }));
});

/* A newer copy waits until the page says the title screen is showing, so that a game in play is never swapped. */
self.addEventListener('message', function (e) { if (e.data === 'take-over') self.skipWaiting(); });

/* Answer from the kept files first. Anything that is not one of them goes to the network as usual. */
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.indexOf(ROOT) !== 0) return;
  var page = req.mode === 'navigate' && (url.pathname === ROOT || url.pathname === ROOT + 'index.html');
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(page ? ROOT : req, { ignoreSearch: true, ignoreVary: true });
  }).then(function (kept) { return kept || fetch(req); }));
});
