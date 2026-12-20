const cacheName = 'ilha-dos-sons-v1'
const files = [
  './', './index.html', './style.css', './game.js', './music.js',
  './assets/ilhas.webp', './assets/figuras.webp', './assets/mar.webp', './assets/fredoka.ttf',
  './assets/estrela.png', './assets/tambor.mp3', './assets/flauta.mp3', './assets/piano.mp3', './assets/violino.mp3'
]

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ilha-dos-sons-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(request, { ignoreSearch: true }) || fetch(request)))
})
