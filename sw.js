const CACHE = 'quran-academy-study-v9';
const SHELL = [
  './', './index.html', './academy-final-preview.html', './study-workspace.css',
  './study-workspace.js', './study-material.js', './study-glossary.js',
  './study-catalog.json', './lesson-tools.js', './lesson-tools.css', './lesson-sheet.js', './lesson-sheet.html', './academy-theme.js', './academy-learning-engine.js',
  './masters.html', './masters.css', './masters.js', './masters-lessons.js', './masters-recordings.js', './masters-motion.js',
  './academy-bank-sources.js', './manifest.webmanifest', './icon.svg',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('quran-academy-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('Range') || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  }).catch(async () => (await caches.match(request)) || Response.error()));
});
