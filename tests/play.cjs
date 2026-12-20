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
    if (engine === chromium) {
      const session = await page.context().newCDPSession(page)
      for (let i = 0; i < 12; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: 430 - 10 * i, y: 300, id: 1 }, { x: 590 + 10 * i, y: 300, id: 2 }]
        })
        await page.waitForTimeout(20)
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await session.detach()
    } else {
      assert.equal(await page.evaluate(() => document.dispatchEvent(new Event('gesturestart', { cancelable: true }))), false)
    }
    assert.equal(await page.evaluate(() => visualViewport.scale), 1)
    await page.tap('#sound')
    await page.tap('#settings')
    await page.selectOption('#length', '3')
    await page.selectOption('#level2', '2')
    await page.tap('dialog button.gold')
    await page.evaluate(async () => { await navigator.serviceWorker.ready })
    await Promise.all([page.waitForEvent('load'), page.tap('#refresh')])
    await page.tap('#settings')
    assert.equal(await page.inputValue('#level2'), '2')
    assert.equal(await page.inputValue('#length'), '3')
    await page.tap('dialog button.gold')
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
        for (const intervals of [[790, 390, 390], [390, 790], [390, 390, 790]]) {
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
      assert.equal(await page.textContent('#total'), (game + 1) + ' / 11')
      console.log(engine.name(), 'OK', game + 1)
    }
    await page.tap('#write')
    await page.waitForSelector('#long:enabled')
    assert.equal(await page.locator('.slot').count(), 3)
    assert.ok(await page.isDisabled('#checkRhythm'))
    await page.tap('#long')
    await page.tap('#long')
    await page.tap('#long')
    await page.tap('#checkRhythm')
    await page.waitForSelector('#long:enabled')
    assert.equal(await page.locator('.won').count(), 0)
    await page.tap('.slot:nth-child(2)')
    await page.tap('#short')
    await page.waitForSelector('#mine:enabled')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#mine')
    await page.waitForSelector('#checkRhythm:enabled')
    const times = await page.evaluate(() => window.notes.map(note => note.when))
    assert.deepEqual(times.map(t => Math.round((t - times[0]) * 1000)), [0, 820, 1230, 1640])
    await page.tap('#checkRhythm')
    for (const rhythm of [['short', 'short', 'long'], ['long', 'long', 'short']]) {
      for (const stroke of rhythm) await page.tap('#' + stroke + ':enabled')
      await page.tap('#checkRhythm')
    }
    await page.tap('#bandNow')
    console.log(engine.name(), 'OK ditado, correção, reprodução e transição para a banda')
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
    await page.evaluate(async () => {
      const key = (await caches.keys()).find(name => name.startsWith('ilha-dos-sons-'))
      const cache = await caches.open(key)
      await cache.put('./antigo', new Response('antigo'))
      await cache.put('./assets/flauta.mp3', new Response('antigo'))
    })
    await page.tap('#settings')
    page.once('dialog', dialog => dialog.dismiss())
    await page.tap('#clearCache')
    assert.ok(await page.evaluate(async () => !!await caches.match('./antigo')))
    page.once('dialog', dialog => dialog.accept())
    await page.tap('#clearCache')
    await page.waitForSelector('#clearCache:enabled')
    assert.equal(await page.evaluate(async () => !!await caches.match('./antigo')), false)
    await Promise.all([page.waitForEvent('load'), page.tap('dialog button.gold')])
    await page.context().setOffline(true)
    await Promise.all([page.waitForEvent('load'), page.tap('#refresh')])
    assert.equal(await page.textContent('#total'), '7 / 11')
    await page.tap('#settings')
    assert.equal(await page.inputValue('#level2'), '2')
    assert.equal(await page.inputValue('#length'), '3')
    await page.tap('#clearCache')
    assert.match(await page.textContent('#cacheStatus'), /internet/)
    await page.tap('dialog button.gold')
    await page.tap('#write')
    await page.waitForSelector('#long:enabled')
    await page.tap('#listen')
    await page.tap('#back')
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
    await page.evaluate(() => { Math.random = () => 0 })
    await page.tap('#more')
    for (const [i, answers] of [[17, 16, 16], [19, 20, 18], [5, 6, 4]].entries()) {
      await islands.nth(i).tap()
      for (const answer of answers) await page.tap('#answer' + answer + ':enabled')
      if (i === 0) {
        await page.tap('#trace')
        for (const stroke of ['short', 'short', 'long']) await page.tap('#' + stroke + ':enabled')
        await page.tap('#checkRhythm:enabled')
      }
      await page.tap('#mapAgain')
      assert.equal(await page.textContent('#total'), (8 + i) + ' / 11')
      console.log(engine.name(), 'OK', 8 + i)
    }
    await islands.nth(3).tap()
    assert.ok(await page.isDisabled('#perform'))
    for (const i of [1, 2, 3]) await page.tap('#musicians button:nth-child(' + i + ')')
    await page.tap('#perform')
    await page.waitForSelector('#finish:enabled')
    await page.tap('#scoreLine button:nth-child(2)')
    await page.tap('#musicians button:nth-child(4)')
    assert.ok(await page.isDisabled('#finish'))
    assert.match(await page.getAttribute('#scoreLine button:nth-child(2)', 'aria-label'), /Tambor/)
    await page.tap('#perform')
    await page.tap('#finish:enabled')
    await page.tap('#mapAgain')
    assert.equal(await page.textContent('#total'), '11 / 11')
    await page.tap('#more')
    await page.waitForSelector('#write:visible')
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
