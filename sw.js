/* 推しガチャ・天井シミュレーター Service Worker
   画像・音はすべて index.html の中にあるので、HTMLとアイコンをキャッシュすればオフラインで動く。
   index.html を更新したら CACHE のバージョン番号を上げること（古いキャッシュが残るため）。 */
const CACHE = 'oshi-gacha-v4';
const ASSETS = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {            // ページはネットワーク優先（約2秒でタイムアウト→キャッシュ）
    e.respondWith((async () => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2000);
      try {
        const r = await fetch(req, { signal: ctrl.signal, cache: 'no-store' });
        clearTimeout(timer);
        if (r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
        }
        return r;
      } catch (err) {
        clearTimeout(timer);
        const hit = await caches.match('./index.html');
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return r;
  })));
});
