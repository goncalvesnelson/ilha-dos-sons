const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')

async function check(engine) {
  const browser = await engine.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/harpa-la.mp3', route => route.abort())
    await page.addInitScript(() => {
      Math.random = () => 0
      window.words = []
      Object.defineProperty(window, 'speechSynthesis', { value: {
        cancel() {},
        getVoices() { return [] },
        speak(utterance) {
          window.words.push(utterance.text)
          utterance.onend()
        }
      } })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
        constructor(text) { this.text = text }
      } })
      window.disconnected = []
      const disconnect = GainNode.prototype.disconnect
      GainNode.prototype.disconnect = function () {
        window.disconnected.push(this.context.currentTime)
        return disconnect.call(this)
      }
    })
    await page.goto(process.argv[2] || 'http://127.0.0.1:8189/')
    for (const selector of ['.animal0', '.animal1', '.animal2', '#ear', '#animals', '#concert']) {
      await page.tap(selector)
      await page.waitForSelector('#game .choices, #game .players', {timeout: 4500})
      await page.tap('#back')
    }
    await page.tap('.animal3')
    await page.tap('#pad:enabled')
    assert.equal(await page.locator('.beats .lit').count(), 1)
    await page.waitForSelector('#pad:disabled', {timeout: 3000})
    await page.waitForSelector('#pad:enabled')
    assert.equal(await page.locator('.beats .lit').count(), 0)
    await page.tap('#back')
    await page.tap('#write')
    await page.tap('#short:enabled')
    await page.evaluate(() => { window.disconnected = [] })
    await page.waitForTimeout(170)
    await page.tap('#long')
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => window.disconnected.length), 0)
    assert.equal(await page.locator('.slot .stroke').count(), 3)
    await page.tap('#long')
    await page.waitForSelector('#checkRhythm:enabled')
    await page.tap('#checkRhythm')
    await page.waitForSelector('#checkRhythm:enabled')
    await page.tap('#checkRhythm')
    await page.waitForSelector('#checkRhythm:enabled')
    const words = await page.evaluate(() => window.words)
    assert.ok(words.includes('Agora é a tua vez!'))
    assert.ok(words.includes('Ouve o teu ritmo e confirma.'))
    assert.ok(words.includes('Agora ouve o ritmo do jogo.'))
    assert.ok(words.includes('Na caixa marcada, ouve um som comprido.'))
    await page.tap('#back')
    await page.tap('#more')
    for (const selector of ['.animal0', '.animal1', '.animal2', '.animal3']) {
      await page.tap(selector)
      await page.waitForSelector('#game .choices', {timeout: 4500})
      await page.tap('#back')
    }
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'OK sem recompensa, tambor e toques rápidos')
  } finally {
    await browser.close()
  }
}
Promise.all([check(chromium), check(webkit)]).catch(error => {
  console.error(error)
  process.exitCode = 1
})
