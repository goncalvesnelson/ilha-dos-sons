const cacheName = 'ilha-dos-sons-v2'
const files = [
  './', './index.html', './style.css', './game.js', './music.js',
  './assets/OFL.txt', './assets/cao.mp3', './assets/estrela.png',
  './assets/figuras.webp', './assets/flauta-la.mp3', './assets/flauta-mi.mp3',
  './assets/flauta.mp3', './assets/fredoka.ttf', './assets/gato.mp3',
  './assets/harpa-la.mp3', './assets/harpa.mp3', './assets/ilhas.webp',
  './assets/mar.webp', './assets/ovelha.mp3', './assets/piano-C3.mp3',
  './assets/piano-C5.mp3', './assets/piano-C6.mp3', './assets/piano-G3.mp3',
  './assets/piano-G4.mp3', './assets/piano-G5.mp3', './assets/piano.mp3',
  './assets/tambor.mp3', './assets/tambor2.mp3', './assets/triangulo.mp3',
  './assets/trompete.mp3', './assets/vaca.mp3', './assets/violino-sol.mp3',
  './assets/violino.mp3', './assets/xilofone.mp3'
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
