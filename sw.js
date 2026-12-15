/* WargaHuma — Service Worker
   Aset statis: cache-dulu + segarkan di latar · Navigasi: jaringan-dulu, cadangan offline
   API Google Apps Script TIDAK PERNAH di-cache (data selalu dari server).
   Naikkan VERSI setiap rilis (otomatis oleh tools/build.js). */
const VERSI = '1.1.0';
const CACHE = 'wargahub-' + VERSI;
const ASET = ['./', './index.html', './manifest.json', './css/style.css?v=' + VERSI,
  './js/config.js?v=' + VERSI, './js/ikon.js?v=' + VERSI, './js/ekspor.js?v=' + VERSI, './js/inti.js?v=' + VERSI,
  './js/hal-dasbor.js?v=' + VERSI, './js/hal-warga.js?v=' + VERSI, './js/hal-keuangan.js?v=' + VERSI,
  './js/hal-komunitas.js?v=' + VERSI, './js/hal-sistem.js?v=' + VERSI, './js/hal-ekstra.js?v=' + VERSI, './js/ai-setup.js?v=' + VERSI, './js/app.js?v=' + VERSI,
  './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ASET.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('wargahub-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;                                                     // POST API: langsung ke jaringan
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return;                  // API GAS: jangan di-cache
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const s = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', s)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then((hit) => {
      const jaringan = fetch(req).then((r) => { if (r && r.ok) { const s = r.clone(); caches.open(CACHE).then((c) => c.put(req, s)); } return r; }).catch(() => hit);
      return hit || jaringan;
    }));
  }
});
