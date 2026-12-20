const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')

async function play(engine) {
  const browser = await engine.launch({ headless: true })
  const errors = []
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true })
    page.setDefaultTimeout(22000)
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      Math.random = () => 0
      window.notes = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.notes.push({ when: args[0], rate: this.playbackRate.value })
        return start.call(this, ...args)
      }
    })
    await page.goto(process.argv[2] || 'http://127.0.0.1:8189/')
    await page.tap('#sound')
    await page.tap('#settings')
    await page.selectOption('#length', '3')
    await page.selectOption('#level2', '2')
    await page.tap('dialog button')
    await page.reload()
    await page.tap('#settings')
    assert.equal(await page.inputValue('#level2'), '2')
    assert.equal(await page.inputValue('#length'), '3')
    await page.tap('dialog button')
    const islands = page.locator('.island')
    const expected = [[1, 0, 0], [3, 2, 2], [7, 5, 4], [], [17, 16, 16], [13, 14, 12]]
    for (const [game, answers] of expected.entries()) {
      if (game === 4) await page.tap('#ear')
      else if (game === 5) await page.tap('#animals')
      else await islands.nth(game).tap()
      if (game === 0) {
        await page.waitForSelector('#answer0:enabled')
        const notes = await page.evaluate(() => window.notes)
        assert.equal(notes.length, 6)
        assert.ok(notes.every(note => note.rate === 1))
        await page.tap('#answer0:enabled')
        await page.waitForSelector('#answer0:enabled')
        assert.equal(await page.locator('.won').count(), 0)
      }
      if (game === 2) {
        await page.waitForSelector('#answer6')
        await page.setViewportSize({ width: 768, height: 1024 })
        assert.equal(await page.locator('.choice').count(), 4)
      }
      if (game === 3) {
        for (const intervals of [[510, 510], [470, 470], [810, 410]]) {
          await page.tap('#pad:enabled')
          for (const gap of intervals) {
            await page.waitForTimeout(gap)
            await page.tap('#pad')
          }
          await page.waitForSelector('#pad:disabled, #bandNow')
        }
      } else {
        for (const answer of answers) await page.tap('#answer' + answer + ':enabled')
      }
      await page.tap('#mapAgain')
      assert.equal(await page.textContent('#total'), (game + 1) + ' / 6')
      console.log(engine.name(), 'OK', game + 1)
    }
    await page.tap('#concert')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#go')
    await page.waitForTimeout(700)
    await page.tap('#tempo')
    await page.tap('.players button')
    await page.waitForTimeout(1100)
    const band = await page.evaluate(() => window.notes)
    assert.ok(band.length > 6 && band.every(note => note.rate === 1))
    await page.tap('#go')
    await page.tap('#back')
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await page.context().setOffline(true)
    await page.reload()
    assert.equal(await page.textContent('#total'), '6 / 6')
    await islands.nth(2).tap()
    await page.waitForSelector('#answer6:enabled')
    await page.tap('#back')
    await page.evaluate(() => { Math.random = () => .5 })
    await islands.nth(2).tap()
    await page.waitForSelector('#answer11:enabled')
    assert.deepEqual(await page.locator('.choice').allTextContents(), ['Trompete', 'Xilofone', 'Harpa', 'Triângulo'])
    await page.tap('#back')
    await page.tap('#animals')
    await page.waitForSelector('#answer15:enabled')
    await page.tap('#back')
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'OK banda, progresso e modo offline')
  } finally {
    await browser.close()
  }
}
Promise.all([play(chromium), play(webkit)]).catch(error => {
  console.error(error)
  process.exitCode = 1
})
