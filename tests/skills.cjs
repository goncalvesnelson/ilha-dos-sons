const assert = require('node:assert/strict')
const { chromium, webkit } = require('playwright')

async function check(engine) {
  const browser = await engine.launch({ headless: true })
  const errors = []
  const page = await browser.newPage({ viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true })
  try {
    page.setDefaultTimeout(16000)
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(() => {
      Math.random = () => 0
      const start = AudioBufferSourceNode.prototype.start
      window.notes = []
      AudioBufferSourceNode.prototype.start = function (when) {
        window.audio = this.context
        window.notes.push({ when, duration: this.buffer.duration })
        return start.call(this, when)
      }
    })
    await page.goto(process.argv[2] || 'http://127.0.0.1:8189/')
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.evaluate(() => {
      localStorage.setItem('ilha.voice', '0')
      localStorage.setItem('ilha.length', '3')
      localStorage.setItem('ilha.progress.12.1', '111111100')
      localStorage.setItem('ilha.progress.13.1', '111111111')
      localStorage.setItem('ilha.level13', '1')
      localStorage.setItem('ilha.progress.16.1', '101')
    })
    await page.context().setOffline(true)
    await page.reload()
    await page.tap('#pitch')
    for (const n of [1, 0, 0]) await page.tap('#answer' + n + ':enabled')
    await page.tap('#mapAgain')
    await page.reload()
    await page.evaluate(() => { Math.random = () => .2 })
    await page.tap('#pitch')
    await page.tap('#answer1:enabled')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#back')
    await page.evaluate(() => { Math.random = () => 0 })
    await page.tap('#more')
    await page.tap('#more')
    await page.evaluate(() => {
      window.lights = []
      new MutationObserver(changes => {
        for (const change of changes) {
          if (change.target.matches('#keys button.lit')) {
            window.lights.push([...document.querySelectorAll('#keys button')].indexOf(change.target) + 1)
          }
        }
      }).observe(document.getElementById('game'), { attributes: true, attributeFilter: ['class'], subtree: true })
      const resume = AudioContext.prototype.resume
      AudioContext.prototype.resume = function () {
        AudioContext.prototype.resume = resume
        return new Promise(() => {})
      }
    })
    await page.tap('#memory')
    await page.waitForSelector('#retry', { timeout: 5000 })
    await page.tap('#retry')
    await page.waitForSelector('#keys .lit')
    await page.evaluate(() => window.audio.suspend())
    await page.waitForSelector('#listen.hint:enabled')
    assert.ok(await page.isDisabled('#keys button:first-child'))
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.1')), '111111100')
    await page.evaluate(() => { window.lights = [] })
    await page.tap('#listen')
    await page.waitForSelector('#keys button:enabled')
    assert.deepEqual(await page.evaluate(() => window.lights), [2, 3, 2])
    for (let i = 0; i < 3; i++) {
      for (const n of [2, 3, 2]) await page.tap('#keys button:nth-child(' + n + '):enabled')
      await page.waitForSelector('#keys button:disabled, #again')
    }
    await page.evaluate(() => { window.lights = [] })
    await page.tap('#again')
    await page.waitForSelector('#keys .key:enabled')
    assert.deepEqual(await page.evaluate(() => window.lights), [2, 3, 4, 2])
    assert.equal(await page.locator('#keys .key').count(), 4)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.1')), '1111100111')
    await page.tap('#keys button:first-child')
    await page.waitForSelector('#keys button:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.2')), '0')
    await page.tap('#back')
    await page.tap('#dynamics')
    await page.waitForSelector('#answer37:disabled')
    if (engine === chromium) {
      const session = await page.context().newCDPSession(page)
      const box = await page.locator('#answer37').boundingBox()
      const touchPoints = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }]
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints })
      await page.waitForSelector('#answer37:enabled')
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      assert.equal(await page.locator('.feedback').count(), 0)
    }
    await page.waitForSelector('#answer37:enabled')
    assert.ok(await page.evaluate(() => {
      const elapsed = window.audio.currentTime - window.notes.at(-1).when
      return elapsed >= 0 && elapsed < .95
    }))
    assert.ok(await page.isDisabled('#demo'))
    await page.tap('#answer37:enabled')
    assert.ok(await page.isVisible('#answer37 .feedback'))
    await page.tap('#answer36:enabled')
    await page.tap('#answer36:enabled')
    await page.tap('#mapAgain')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.13')), null)
    await page.evaluate(() => {
      window.starts = []
      new MutationObserver(() => {
        if (document.querySelector('#answer38:enabled')) window.starts.push(window.audio.currentTime - window.notes.at(-1).when)
      }).observe(document.getElementById('game'), { attributes: true, subtree: true })
    })
    await page.tap('#voices')
    await page.waitForSelector('#answer39:enabled')
    const last = await page.evaluate(() => window.notes.at(-1))
    assert.ok(await page.evaluate(() => window.starts[0] >= 0))
    assert.ok(last.duration > 3 && last.duration < 3.3)
    assert.ok(await page.isDisabled('#demo'))
    assert.ok(await page.evaluate(() => window.audio.currentTime < window.notes.at(-1).when + 1))
    await page.tap('#answer38')
    assert.ok(await page.isVisible('#answer38 .feedback'))
    assert.equal(await page.textContent('#status'), 'Tenta outra vez.')
    await page.waitForSelector('#answer39:enabled', { timeout: 1500 })
    assert.ok(await page.isHidden('#answer38 .feedback'))
    await page.tap('#answer39:enabled')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    assert.ok(await page.isVisible('#answer39 .feedback'))
    await page.waitForSelector('#answer38:enabled')
    await page.evaluate(() => window.audio.suspend())
    await page.tap('#answer38')
    await page.waitForSelector('#listen.hint:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.14.1')), '0')
    await page.evaluate(() => {
      const resume = window.audio.resume.bind(window.audio)
      window.audio.resume = () => new Promise(resolve => {
        window.resumeSound = () => resolve(resume())
      })
    })
    await page.tap('#listen')
    assert.ok(await page.isDisabled('#answer38'))
    await page.evaluate(() => {
      delete window.audio.resume
      window.resumeSound()
    })
    await page.waitForSelector('#answer38:enabled', { timeout: 1500 })
    await page.waitForSelector('#demo:enabled')
    await page.evaluate(async () => {
      await window.audio.suspend()
      await new Promise(resolve => setTimeout(resolve, 100))
      await window.audio.resume()
    })
    await page.tap('#answer38:enabled')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#answer38:enabled')
    await page.tap('#mapAgain')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.14.1')), '011')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#beat')
    await page.waitForSelector('#lights .lit')
    assert.equal(await page.locator('#lights i:visible').count(), 4)
    assert.equal(await page.evaluate(() => window.notes.length), 12)
    assert.ok(await page.evaluate(() => window.notes.every(note => note.duration < 1)))
    await page.waitForSelector('#pad.active:enabled')
    await page.evaluate(() => window.audio.suspend())
    await page.waitForSelector('#listen.hint:enabled')
    assert.equal(await page.locator('#pad.active').count(), 0)
    await page.tap('#listen')
    await page.waitForSelector('#pad.active:enabled')
    await page.waitForSelector('#listen.hint:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.15.1')), null)
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#listen')
    await page.waitForSelector('#pad:enabled')
    await page.evaluate(() => {
      const first = window.notes[4].when
      for (let i = 0; i < 8; i++) {
        const delay = 1000 * (first - window.audio.currentTime) + i * 650 + 245
        setTimeout(() => document.getElementById('pad').click(), delay)
      }
    })
    await page.waitForSelector('#lights .hit')
    assert.equal(await page.locator('#lights i:visible').count(), 8)
    await page.waitForSelector('.won')
    assert.equal(await page.locator('#lights .hit').count(), 8)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.15.1')), '1')
    await page.tap('#back')
    await page.tap('#settings')
    assert.ok(await page.isChecked('#auto'))
    await page.tap('#history summary')
    assert.match(await page.textContent('#results'), /Memória musical.*8\/10.*Difícil/)
    assert.doesNotMatch(await page.textContent('#results'), /Uma melodia/)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.16.1')), '101')
    await page.uncheck('#auto')
    await page.uncheck('#hints')
    await page.evaluate(() => { window.lights = [] })
    await page.tap('dialog button.gold')
    await page.tap('#memory')
    await page.waitForSelector('#keys button:enabled')
    assert.equal(await page.locator('#keys button').count(), 3)
    assert.deepEqual(await page.evaluate(() => window.lights), [])
    await page.tap('#demo')
    await page.waitForSelector('#keys button:enabled')
    assert.deepEqual(await page.evaluate(() => window.lights), [2, 3, 2])
    await page.tap('#back')
    await page.tap('#settings')
    await page.tap('#history summary')
    page.once('dialog', d => d.dismiss())
    await page.tap('#erase')
    assert.ok(await page.isVisible('#erase'))
    page.once('dialog', d => d.accept())
    await page.tap('#erase')
    await page.waitForSelector('#erase', { state: 'hidden' })
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /^ilha\.(progress|earned|recent)\./.test(k))), [])
    assert.equal(await page.inputValue('#level13'), '1')
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'OK jogos, correção, progressão, nível manual e privacidade sem rede')
  } catch (error) {
    console.error(engine.name(), errors, await page.locator('#game').textContent())
    throw error
  } finally {
    await browser.close()
  }
}

Promise.all([check(chromium), check(webkit)]).catch(error => {
  console.error(error)
  process.exitCode = 1
})
