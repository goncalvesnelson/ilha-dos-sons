const cacheName = 'ilha-dos-sons-v28'
const files = [
  './', './index.html', './style.css', './game.js', './music.js',
  './assets/escuta.webp', './assets/ritmos.webp',
  ...[1, 2, 3, 4].flatMap(count => [0, 1, 2, 3].map(i => './assets/canto-' + count + '-' + i + '.mp3')),
  './assets/OFL.txt', './assets/papagaio.png',
  './assets/figuras.webp', './assets/flauta-la.mp3', './assets/flauta-mi.mp3',
  './assets/flauta.mp3', './assets/fredoka.ttf',
  './assets/sons.webp', './assets/orquestra.webp', './assets/objetos.webp', './assets/aventuras.webp', './assets/ilhas.webp',
  './assets/mar.webp', './assets/piano-C3.mp3',
  './assets/piano-C5.mp3', './assets/piano-C6.mp3', './assets/piano-G3.mp3',
  './assets/piano-G4.mp3', './assets/piano-G5.mp3', './assets/piano.mp3',
  './assets/tambor.mp3', './assets/tambor2.mp3',
  './assets/trompete.mp3', './assets/violino-sol.mp3',
  './assets/violino.mp3'
]

// O jogo de identificação pode escolher outras fontes sonoras se faltar uma gravação.
const optional = [
  'harpa', 'harpa-la', 'trompete-fa', 'trompete-la', 'triangulo', 'triangulo2', 'xilofone', 'xilofone-sol',
  'aspirador', 'bicicleta', 'carro', 'clarinete', 'comboio', 'guizos', 'porta', 'pratos',
  'relogio', 'tesoura', 'torneira', 'tuba', 'cao', 'gato', 'ovelha', 'vaca',
  'trombone', 'trompa', 'violoncelo', 'fagote', 'timpano', 'gongo', 'bongo', 'orgao'
].map(name => new Request('./assets/' + name + '.mp3', { cache: 'reload' }))
const requests = files.map(file => new Request(file, { cache: 'reload' }))
const current = new Set([...requests, ...optional].map(request => request.url))

async function fillCache() {
  const cache = await caches.open(cacheName)
  // addAll substitui os ficheiros em conjunto e mantém a cópia anterior se uma transferência falhar.
  await cache.addAll(requests)
  const results = await Promise.allSettled(optional.map(request => cache.add(request)))
  return { cache, complete: results.every(result => result.status === 'fulfilled') }
}

self.addEventListener('install', event => {
  event.waitUntil(fillCache().then(() => self.skipWaiting()))
})
self.addEventListener('message', event => {
  if (event.data !== 'clearCache' || !event.ports[0]) return
  event.waitUntil(fillCache().then(async ({ cache, complete }) => {
    const stale = (await cache.keys()).filter(request => !current.has(request.url))
    await Promise.all(stale.map(request => cache.delete(request)))
    event.ports[0].postMessage(complete)
  }).catch(() => event.ports[0].postMessage(false)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ilha-dos-sons-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(caches.open(cacheName).catch(() => null).then(async cache => {
    const saved = await cache?.match(request, { ignoreSearch: true }).catch(() => undefined)
    if (saved) return saved
    const response = await fetch(request)
    if (cache && response.status === 200 && current.has(request.url)) {
      await cache.put(request, response.clone()).catch(() => {})
    }
    return response
  }))
})
