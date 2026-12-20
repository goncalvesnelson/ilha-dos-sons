const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { readFile } = require('node:fs/promises')
const { chromium, webkit } = require('playwright')

const types = { js: 'text/javascript', css: 'text/css', html: 'text/html', mp3: 'audio/mpeg', png: 'image/png', webp: 'image/webp', ttf: 'font/ttf' }

async function serve(request, response) {
  const file = request.url.slice(1) || 'index.html'
  if (!/^(assets\/)?[a-zA-Z0-9-]+\.[a-z0-9]+$/.test(file)) return response.writeHead(404).end()
  if (/(harpa(-la)?|relogio)\.mp3$/.test(file)) return response.writeHead(503).end()
  try {
    const bytes = await readFile(__dirname + '/../' + file)
    response.writeHead(200, { 'Content-Type': types[file.split('.').pop()] || 'text/plain' }).end(bytes)
  } catch {
    response.writeHead(404).end()
  }
}

async function check(engine) {
  const browser = await engine.launch({ headless: true })
  const server = createServer(serve)
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true })
    await page.addInitScript(() => {
      Math.random = () => .425
      localStorage.setItem('ilha.voice', '0')
    })
    await page.goto('http://127.0.0.1:' + server.address().port + '/')
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 })
    await page.context().setOffline(true)
    await page.reload()
    await page.tap('#animals')
    await page.waitForSelector('#game .choice:enabled')
    const choices = await page.locator('.choice').allTextContents()
    assert.equal(choices.length, 3)
    assert.ok(!choices.includes('Harpa') && !choices.includes('Relógio'))
    console.log(engine.name(), 'OK instalação e jogo sem rede com três ficheiros em falta')
  } finally {
    await browser.close()
    server.close()
  }
}

Promise.all([check(chromium), check(webkit)]).catch(error => {
  console.error(error)
  process.exitCode = 1
})
