const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { readFile } = require('node:fs/promises')
const { chromium, webkit } = require('playwright')

const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', mp3: 'audio/mpeg', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf' }

async function serve(request, response, recovered) {
  const file = request.url.split('?')[0].slice(1) || 'index.html'
  if (!/^(assets\/)?[a-zA-Z0-9-]+\.[a-z0-9]+$/.test(file)) return response.writeHead(404).end()
  if (/(harpa(-la)?|relogio|triangulo)\.mp3$/.test(file) && !recovered) return response.writeHead(503).end()
  try {
    let bytes = await readFile(__dirname + '/../' + file)
    if (file === 'sw.js') bytes = `
      const match = Cache.prototype.match
      Cache.prototype.match = function (request, options) {
        if (request.url.includes('fail=read')) return Promise.reject(new Error('Erro de leitura'))
        return match.call(this, request, options)
      }
    ` + bytes
    response.writeHead(200, { 'Content-Type': types[file.split('.').pop()] || 'text/plain' }).end(bytes)
  } catch {
    response.writeHead(404).end()
  }
}

async function check(engine) {
  const browser = await engine.launch({ headless: true })
  let recovered = false
  const server = createServer((request, response) => serve(request, response, recovered))
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true })
    await page.addInitScript(() => {
      Math.random = () => .425
      localStorage.setItem('ilha.voice', '0')
    })
    await page.goto('http://127.0.0.1:' + server.address().port + '/')
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 })
    for (const file of ['index.html', 'game.js', 'assets/piano.mp3']) {
      assert.equal(await page.evaluate(async url => (await fetch(url + '?fail=read')).status, file), 200)
    }
    await page.tap('#settings')
    page.once('dialog', d => d.accept())
    await page.tap('#clearCache')
    await page.waitForSelector('#clearCache:enabled')
    assert.match(await page.textContent('#cacheStatus'), /Não foi possível atualizar todos/)
    await page.tap('dialog button.gold')
    await page.context().setOffline(true)
    await page.reload()
    await page.tap('#more')
    await page.tap('#more')
    await page.tap('#beat')
    await page.waitForSelector('#lights .lit')
    assert.ok(['Tambor', 'Bongó', 'Xilofone'].includes(await page.getAttribute('#pad', 'aria-label')))
    await page.tap('#back')
    await page.tap('#memory')
    await page.waitForSelector('#keys')
    await page.tap('#back')
    await page.reload()
    await page.evaluate(() => localStorage.setItem('ilha.earned.0', '2'))
    await page.tap('#settings')
    await page.tap('#adjust summary')
    assert.equal(await page.textContent('#level0 option:checked'), 'Geral · Difícil')
    await page.selectOption('#level1', '3')
    await page.tap('#history summary')
    assert.ok(await page.isVisible('#erase'))
    page.once('dialog', d => d.accept())
    await page.tap('#erase')
    await page.waitForSelector('#erase', { state: 'hidden' })
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.recent.12')), null)
    assert.equal(await page.textContent('#level0 option:checked'), 'Geral')
    assert.equal(await page.inputValue('#level1'), '3')
    await page.tap('dialog button.gold')
    await page.tap('#animals')
    await page.waitForSelector('#game .choice:enabled')
    const choices = await page.locator('.choice').allTextContents()
    assert.equal(choices.length, 3)
    assert.ok(!choices.includes('Harpa') && !choices.includes('Relógio'))
    await page.tap('#back')
    await page.tap('#instruments')
    await page.waitForSelector('#game .choice:enabled, #retry')
    assert.equal(await page.locator('#game .choice').count(), 3)
    assert.ok(!await page.locator('#answer9').count())
    await page.tap('#game .choice:first-child')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#back')
    await page.evaluate(() => { Math.random = () => .8 })
    await page.tap('#instruments')
    await page.tap('#answer11:enabled')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#back')
    await page.tap('#settings')
    await page.selectOption('#level', '0')
    await page.selectOption('#length', '3')
    await page.tap('dialog button.gold')
    await page.evaluate(() => { Math.random = () => .9 })
    await page.tap('#animals')
    await page.waitForSelector('#game .choice:enabled')
    const pair = await page.locator('#game .choice').evaluateAll(buttons => buttons.map(button => Number(button.id.slice(6))))
    assert.equal(pair.length, 2)
    assert.equal(pair.filter(id => id < 12 || (id >= 28 && id <= 31) || id >= 40).length, 1)
    await page.tap('#back')
    await page.tap('#settings')
    await page.selectOption('#level', '3')
    await page.tap('dialog button.gold')
    await page.evaluate(() => { Math.random = () => 0 })
    await page.tap('#animals')
    await page.waitForSelector('#answer40:enabled')
    assert.deepEqual(await page.locator('.choice').allTextContents(), ['Trompete', 'Trombone', 'Trompa', 'Tuba'])
    assert.equal(await page.locator('.orchestra').count(), 2)
    assert.ok(await page.evaluate(() => caches.match('./assets/orquestra.webp').then(Boolean)))
    await page.tap('#answer40')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    recovered = true
    await page.context().setOffline(false)
    assert.ok(await page.evaluate(async () => (await fetch('./assets/harpa.mp3')).ok))
    await page.waitForFunction(async () => !!await caches.match('./assets/harpa.mp3'), null, { timeout: 3000 })
    assert.ok(await page.evaluate(async () => {
      const key = (await caches.keys()).find(name => name.startsWith('ilha-dos-sons-'))
      const cache = await caches.open(key)
      return cache.delete('./assets/piano.mp3')
    }))
    assert.ok(await page.evaluate(async () => (await fetch('./assets/piano.mp3')).ok))
    await page.context().setOffline(true)
    assert.ok(await page.evaluate(async () => !!await caches.match('./assets/piano.mp3')))
    console.log(engine.name(), 'OK instalação e jogo sem rede com quatro ficheiros em falta')
  } finally {
    await browser.close()
    server.close()
  }
}

Promise.all([check(chromium), check(webkit)]).catch(error => {
  console.error(error)
  process.exitCode = 1
})
