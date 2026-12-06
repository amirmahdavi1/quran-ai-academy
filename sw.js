const CACHE = 'quran-academy-study-v12';
const SHELL = [
  './', './index.html', './academy-final-preview.html', './study-workspace.css',
  './study-workspace.js', './study-material.js', './study-glossary.js',
  './study-catalog.json', './lesson-tools.js', './lesson-tools.css', './lesson-sheet.js', './lesson-sheet.html', './academy-theme.js', './academy-learning-engine.js',
  './masters.html', './masters.css', './masters.js', './masters-lessons.js', './masters-recordings.js', './masters-motion.js',
  './academy-bank-sources.js', './academy-bank.html', './academy-bank.js', './itqan-package-parser.js', './academy-learning.html', './academy-goals.js', './academy-simulator-history.js', './exam-simulator.html', './academy-accessibility.css', './academy-practice-cinematic.css', './academy-workspace-cinematic.css', './masters-cinematic.css', './academy-3d-preview.html', './academy-cinematic.js', './manifest.webmanifest', './icon.svg',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(async cache => { await cache.addAll(['./index.html','./study-workspace.js','./study-workspace.css','./study-material.js','./study-glossary.js','./lesson-tools.js','./academy-learning-engine.js','./study-catalog.json']); await Promise.allSettled(SHELL.map(path => cache.add(path))); }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('quran-academy-') && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('Range') || url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname) || /\.(mp4|mp3|wav|pdf|zip|webm)$/i.test(url.pathname)) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok && !/no-store|private/i.test(response.headers.get('Cache-Control') || '') && !request.headers.has('Authorization')) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {}));
    }
    return response;
  }).catch(async () => (await caches.match(request)) || (request.mode === 'navigate' ? (await caches.match(url.origin + url.pathname)) || new Response('این صفحه هنوز برای استفاده آفلاین ذخیره نشده است.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}}) : Response.error())));
});
