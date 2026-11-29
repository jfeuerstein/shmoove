// Shmoove's offline cache. (sw.js next door is a different thing: it only removes the service worker of the
// game that used to live at this address.) Code is fetched fresh when there is a network and falls back to the
// cache when there is not; models, fonts and icons never change under a given name, so they are served from
// the cache first. Bump VERSION when the list of files changes.
var VERSION = 'shmoove-v4';
var CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'vendor/three.min.js', 'vendor/meshopt_decoder.js', 'vendor/GLTFLoader.js',
  'js/sim.js', 'js/world.js', 'js/data.js', 'js/audio.js', 'js/gfx.js', 'js/game.js', 'js/ui.js',
  'assets/anims.glb', 'assets/props.glb',
  'assets/c_knight.glb', 'assets/c_mage.glb', 'assets/c_rogue.glb', 'assets/c_hood.glb', 'assets/c_barb.glb', 'assets/c_smage.glb', 'assets/c_sminion.glb', 'assets/c_srogue.glb', 'assets/c_swar.glb',
  'assets/fonts/Cinzel-500_800.woff2', 'assets/fonts/AlegreyaSans-400.woff2', 'assets/fonts/AlegreyaSans-500.woff2', 'assets/fonts/AlegreyaSans-700.woff2', 'assets/fonts/AlegreyaSans-800.woff2'];
self.addEventListener('install', function (e) {
  // one file at a time: a single missing file must not leave the whole game uncached
  e.waitUntil(caches.open(VERSION).then(function (c) { return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () { /* fetched on demand instead */ }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return k === VERSION ? null : caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var stable = /\/(assets|vendor)\/|\.png$|\.svg$/.test(url.pathname), page = req.mode === 'navigate';
  function put(res) { if (res && res.ok) { var copy = res.clone(); e.waitUntil(caches.open(VERSION).then(function (c) { return c.put(req, copy); })); } return res; }
  function cached() { return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || (page ? caches.match('index.html') : undefined); }); }
  // models, fonts and libraries: answer from the cache at once, and fetch a fresh copy behind it for next time, so a
  // changed file under the same name reaches returning players on their second visit rather than never
  if (stable) { e.respondWith(caches.match(req).then(function (hit) { var fresh = fetch(req).then(put).catch(function () { return hit; }); if (hit) { e.waitUntil(fresh); return hit; } return fresh; })); return; }
  // code: the network first, but not for ever. A weak signal, a failed request or an error page during a deploy all
  // fall back to the copy already held, so a cached game never waits on a bad connection.
  e.respondWith(new Promise(function (resolve) {
    var done = false, timer = setTimeout(function () { cached().then(function (hit) { if (hit && !done) { done = true; resolve(hit); } }); }, 3000);
    fetch(req).then(function (res) {
      clearTimeout(timer); if (done) { put(res); return; }
      if (res.ok) { done = true; resolve(put(res)); } else cached().then(function (hit) { if (!done) { done = true; resolve(hit || res); } });
    }).catch(function () { clearTimeout(timer); cached().then(function (hit) { if (!done) { done = true; resolve(hit || Response.error()); } }); });
  }));
});
