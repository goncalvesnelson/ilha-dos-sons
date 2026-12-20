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
      Object.defineProperty(AbortSignal, 'timeout', { value: undefined })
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
      window.tones = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.tones.push(this.buffer)
        return start.call(this, ...args)
      }
      window.disconnected = []
      const disconnect = GainNode.prototype.disconnect
      GainNode.prototype.disconnect = function () {
        window.disconnected.push(this.context.currentTime)
        return disconnect.call(this)
      }
    })
    await page.goto(process.argv[2] || 'http://127.0.0.1:8189/')
    await page.route('**/piano-C6.mp3', route => route.abort())
    await page.tap('.animal1')
    await page.waitForSelector('#answer2:enabled')
    await page.tap('#back')
    await page.unroute('**/piano-C6.mp3')
    for (const selector of ['.animal0', '.animal2', '#ear', '#animals', '#concert']) {
      await page.tap(selector)
      await page.waitForSelector('#game .choices, #game .players', {timeout: 4500})
      if (selector === '#ear') {
        await page.tap('#sound')
        await page.tap('#sound')
        assert.match(await page.evaluate(() => window.words.at(-1)), /Iguais ou diferentes.*curto ou longo/)
      }
      if (selector === '#concert') {
        assert.equal(await page.textContent('#tempo'), 'Moderado')
        for (const tempo of ['Rápido', 'Lento', 'Moderado']) {
          await page.tap('#tempo')
          assert.equal(await page.textContent('#tempo'), tempo)
          assert.equal(await page.evaluate(() => window.words.at(-1)), tempo)
        }
      }
      await page.tap('#back')
    }
    await page.route('**/flauta-mi.mp3', route => route.abort())
    await page.tap('#settings')
    await page.selectOption('#length', '3')
    await page.tap('dialog button.gold')
    await page.tap('#ear')
    await page.tap('#duration')
    await page.waitForSelector('#answer27:enabled')
    await page.evaluate(() => { window.tones = [] })
    await page.tap('#demo')
    await page.waitForSelector('#answer27:enabled')
    assert.ok(await page.evaluate(() => window.tones.length === 4 && new Set(window.tones).size === 1))
    await page.evaluate(() => { window.first = window.tones.at(-1) })
    await page.tap('#listen')
    await page.waitForSelector('#answer27:enabled')
    assert.ok(await page.evaluate(() => window.tones.slice(-2).every(tone => tone === window.first)))
    await page.tap('#answer27')
    await page.waitForSelector('#answer26:enabled')
    assert.ok(await page.evaluate(() => window.tones.at(-1) !== window.first && window.tones.at(-2) === window.tones.at(-1)))
    await page.tap('#back')
    await page.unroute('**/flauta-mi.mp3')
    await page.tap('.animal3')
    await page.tap('#pad:enabled')
    assert.equal(await page.locator('.beats .lit').count(), 1)
    await page.waitForSelector('#pad:disabled', {timeout: 3000})
    await page.waitForSelector('#pad:enabled')
    assert.equal(await page.locator('.beats .lit').count(), 0)
    await page.tap('#back')
    await page.tap('#write')
    await page.waitForSelector('#short:enabled')
    assert.equal(await page.evaluate(() => window.words.includes('Um som longo')), false)
    await page.tap('#demo')
    await page.waitForSelector('#short:enabled')
    assert.equal(await page.textContent('#long'), 'Um longo')
    assert.equal(await page.getAttribute('.slot', 'aria-label'), 'Pulsação 1. Vazia')
    await page.tap('#short')
    await page.evaluate(() => { window.disconnected = [] })
    await page.waitForTimeout(170)
    await page.tap('#long')
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => window.disconnected.length), 0)
    assert.equal(await page.locator('.slot .stroke').count(), 3)
    assert.equal(await page.getAttribute('.slot', 'aria-label'), 'Pulsação 1. Dois sons curtos')
    assert.equal(await page.getAttribute('.slot:nth-child(2)', 'aria-label'), 'Pulsação 2. Um som longo')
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
    assert.ok(words.includes('Um som longo'))
    assert.ok(words.includes('Pausa. Uma pulsação em silêncio.'))
    assert.ok(words.includes('Na caixa marcada, ouve um som longo.'))
    await page.tap('#back')
    await page.tap('#settings')
    await page.selectOption('#level8', '2')
    await page.tap('dialog button.gold')
    await page.tap('#more')
    for (const selector of ['.animal0', '.animal1', '.animal2', '.animal3']) {
      await page.tap(selector)
      await page.waitForSelector('#game .choices', {timeout: 4500})
      if (selector === '.animal1') {
        await page.waitForSelector('#answer21:enabled')
        await page.tap('#demo')
        await page.waitForSelector('#answer21:enabled')
        const paths = ['Sobe', 'Desce', 'Sobe e desce', 'Desce e sobe']
        assert.deepEqual((await page.locator('.choice').allTextContents()).map(text => text.trim()), paths)
        assert.deepEqual(await page.evaluate(() => window.words.slice(-5, -1)), paths)
      }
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
