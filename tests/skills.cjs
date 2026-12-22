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
      const stop = AudioBufferSourceNode.prototype.stop
      const gain = AudioParam.prototype.setValueAtTime
      window.notes = []
      AudioParam.prototype.setValueAtTime = function (value, when) {
        window.volume = value
        return gain.call(this, value, when)
      }
      AudioBufferSourceNode.prototype.stop = function (when) {
        window.notes.at(-1).end = when
        return stop.call(this, when)
      }
      AudioBufferSourceNode.prototype.start = function (when) {
        window.audio = this.context
        window.lastSound = this.buffer
        window.notes.push({ when, duration: this.buffer.duration, volume: window.volume })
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
      localStorage.setItem('ilha.progress.0.1', '001111111')
      localStorage.setItem('ilha.level13', '1')
      localStorage.setItem('ilha.progress.16.1', '101')
      localStorage.setItem('ilha.progress.14.1', '111111111')
    })
    await page.context().setOffline(true)
    await page.reload()
    await page.tap('#pitch')
    for (const n of [1, 0, 0]) await page.tap('#answer' + n + ':enabled')
    await page.tap('#mapAgain')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.0')), null)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.0.1')), '1111111111')
    await page.reload()
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.block.0.1')), '2')
    await page.evaluate(() => { Math.random = () => .2 })
    await page.tap('#pitch')
    await page.tap('#answer1:enabled')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#back')
    await page.evaluate(() => { Math.random = () => 0 })
    await page.tap('#more')
    await page.tap('#more')
    await page.tap('#settings')
    await page.selectOption('#length', '7')
    await page.tap('dialog button.gold')
    function watchKeys() {
      window.lights = []
      new MutationObserver(changes => {
        for (const change of changes) {
          if (change.target.matches('#keys button.lit')) {
            window.lights.push([...document.querySelectorAll('#keys button')].indexOf(change.target) + 1)
          }
        }
      }).observe(document.getElementById('game'), { attributes: true, attributeFilter: ['class'], subtree: true })
    }
    await page.evaluate(watchKeys)
    await page.evaluate(() => {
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
    await page.waitForSelector('#keys .lit')
    const box = await page.locator('#keys button:last-child').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForSelector('#keys button:enabled')
    await page.mouse.up()
    assert.ok(await page.isEnabled('#keys button:last-child'))
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.1')), '111111100')
    assert.deepEqual(await page.evaluate(() => window.lights), [1, 2, 1])
    const patterns = new Set()
    for (let i = 0; i < 7; i++) {
      await page.waitForSelector('#keys button:enabled')
      if (i === 1 || i === 2) {
        assert.equal(await page.evaluate(() => window.lights.length), 0)
        assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.12')), null)
        if (i === 1) {
          await page.tap('#demo')
          await page.waitForSelector('#keys button:enabled')
          assert.deepEqual(await page.evaluate(() => window.lights), [2, 1, 3])
        }
      }
      const keys = i === 2 ? [2, 1, 1] : await page.evaluate(() => window.lights.slice(-3))
      patterns.add(keys.join())
      for (const n of keys) await page.tap('#keys button:nth-child(' + n + '):enabled')
      if (!i) assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.1')), '1111111001')
      await page.waitForSelector('#keys button:disabled, #again')
      await page.evaluate(() => { window.lights = [] })
    }
    assert.equal(patterns.size, 7)
    assert.ok([...patterns].some(keys => /([123]),\1/.test(keys)))
    await page.evaluate(() => { window.lights = [] })
    await page.tap('#again')
    await page.waitForSelector('#keys .key:enabled')
    assert.deepEqual(await page.evaluate(() => window.lights), [1, 2, 3, 1])
    assert.equal(await page.locator('#keys .key').count(), 4)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.1')), '1001111111')
    await page.tap('#keys button:last-child')
    await page.waitForSelector('#keys button:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.2')), '0')
    await page.tap('#back')
    await page.tap('#settings')
    await page.selectOption('#length', '3')
    await page.tap('dialog button.gold')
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
    await page.evaluate(async () => {
      await window.audio.suspend()
      document.getElementById('answer38').click()
    })
    await page.waitForSelector('#listen.hint:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.14.1')), '1111111110')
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
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.14.1')), '1111111011')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.14')), '2')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#beat')
    await page.waitForSelector('#lights .lit')
    await page.evaluate(() => {
      Object.defineProperty(window.audio, 'currentTime', { value: window.audio.currentTime, configurable: true })
    })
    await page.waitForSelector('#listen.hint:enabled', { timeout: 3500 })
    await page.evaluate(() => {
      delete window.audio.currentTime
      window.notes = []
    })
    await page.tap('#listen')
    await page.waitForSelector('#lights .lit')
    assert.equal(await page.locator('#lights i:visible').count(), 4)
    assert.equal(await page.evaluate(() => window.notes.length), 12)
    assert.ok(await page.evaluate(() => window.notes.every(note => note.end - note.when < .3)))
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
      const beats = window.notes.slice(4, 12)
      const pad = document.getElementById('pad')
      window.offsets = []
      function strike() {
        if (pad.disabled) return
        const elapsed = window.audio.currentTime - beats[window.offsets.length].when
        if (elapsed >= 0) {
          window.offsets.push(Math.round(1000 * elapsed))
          pad.click()
        }
        if (window.offsets.length < beats.length) requestAnimationFrame(strike)
      }
      strike()
    })
    await page.waitForSelector('#lights .hit')
    assert.equal(await page.locator('#lights i:visible').count(), 8)
    await page.waitForSelector('#lights i:last-child.hit, #listen.hint, .won')
    assert.equal(await page.locator('#lights .hit').count(), 8,
      'Atrasos dos toques em ms: ' + await page.evaluate(() => window.offsets.join(', ')))
    await page.tap('#back')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.15.1')), '1')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#beat')
    await page.waitForSelector('#pad:enabled')
    const hits = await page.evaluate(() => {
      const first = window.notes[4].when
      const gap = first - window.notes[3].when
      let time = first
      Object.defineProperty(window.audio, 'currentTime', { configurable: true, get: () => time })
      for (let i = 0; i < 7; i++) {
        time = first + i * gap
        document.getElementById('pad').click()
      }
      time = first + 7.5 * gap
      const count = document.querySelectorAll('#lights .hit').length
      document.getElementById('back').click()
      delete window.audio.currentTime
      return count
    })
    assert.equal(hits, 7)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.15.1')), '11')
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
    assert.deepEqual(await page.evaluate(() => window.lights), [1, 2, 1])
    await page.tap('#back')
    await page.tap('#settings')
    await page.tap('#history summary')
    page.once('dialog', d => d.dismiss())
    await page.tap('#erase')
    assert.ok(await page.isVisible('#erase'))
    page.once('dialog', d => d.accept())
    await page.tap('#erase')
    await page.waitForSelector('#erase', { state: 'hidden' })
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /^ilha\.(progress|earned|recent|block)\./.test(k))), [])
    assert.equal(await page.inputValue('#level13'), '1')
    await page.check('#auto')
    await page.check('#hints')
    await page.selectOption('#level', '0')
    await page.tap('dialog button.gold')
    await page.evaluate(() => localStorage.setItem('ilha.progress.12.0', '1111111111'))
    await page.tap('#memory')
    await page.tap('#keys button:last-child:enabled')
    await page.waitForSelector('#keys button:enabled')
    assert.deepEqual(await page.evaluate(() => window.lights.slice(-2)), [1, 1])
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.0')), '1111111110')
    for (const n of [1, 1]) await page.tap('#keys button:nth-child(' + n + '):enabled')
    await page.waitForSelector('.won')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.recent.12')), '00')
    await page.reload()
    await page.evaluate(watchKeys)
    await page.tap('#more')
    await page.tap('#more')
    await page.tap('#memory')
    await page.waitForSelector('#keys button:enabled')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.12')), null)
    assert.deepEqual(await page.evaluate(() => window.lights), [])
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.recent.12')), '01')
    for (const n of [1, 2]) await page.tap('#keys button:nth-child(' + n + '):enabled')
    await page.waitForSelector('.won')
    await page.tap('#back')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.12')), '1')
    await page.tap('#settings')
    await page.selectOption('#level', '2')
    await page.tap('dialog button.gold')
    await page.evaluate(() => localStorage.setItem('ilha.progress.12.2', '111111100'))
    await page.tap('#memory')
    for (let round = 0; round < 3; round++) {
      await page.waitForSelector('#keys button:enabled')
      assert.equal(await page.locator('#keys button').count(), 4)
      const keys = round === 1 ? [2, 1, 3, 4] : await page.evaluate(() => window.lights.slice(-4))
      for (const n of keys) await page.tap('#keys button:nth-child(' + n + '):enabled')
    }
    await page.tap('#again')
    await page.waitForSelector('#keys button:enabled')
    assert.equal(await page.locator('#keys button').count(), 5)
    await page.setViewportSize({ width: 568, height: 320 })
    assert.ok(await page.locator('#game button').evaluateAll(buttons =>
      buttons.every(button => button.getBoundingClientRect().bottom <= innerHeight)))
    await page.setViewportSize({ width: 768, height: 1024 })
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.12')), '3')
    await page.evaluate(() => localStorage.setItem('ilha.progress.12.3', '111111111'))
    for (const n of [1, 2, 3, 4, 1]) await page.tap('#keys button:nth-child(' + n + '):enabled')
    await page.waitForSelector('.won')
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.earned.12')), '3')
    await page.tap('#back')
    await page.tap('#settings')
    await page.tap('#history summary')
    assert.match(await page.textContent('#results'), /Memória musical.*Avançado · 10\/10/)
    await page.selectOption('#level', '3')
    await page.tap('#adjust summary')
    await page.selectOption('#level11', '3')
    await page.tap('dialog button.gold')
    await page.reload()
    await page.tap('#settings')
    assert.equal(await page.inputValue('#level'), '3')
    assert.equal(await page.inputValue('#level11'), '3')
    assert.equal(await page.inputValue('#level13'), '1')
    await page.tap('dialog button.gold')
    await page.tap('#more')
    await page.tap('#more')
    await page.evaluate(() => { window.notes = [] })
    await page.tap('#beat')
    const tempos = []
    const accents = []
    const instruments = []
    const recordings = []
    for (let round = 1; round <= 3; round++) {
      await page.waitForSelector('#lights .lit')
      const notes = await page.evaluate(() => window.notes)
      const gap = Math.round(1000 * (notes[1].when - notes[0].when))
      const accent = notes.findIndex((note, i) => i > 0 && note.volume === notes[0].volume)
      assert.equal(notes.length, 12)
      assert.ok([2, 3, 4].includes(accent))
      for (const [i, note] of notes.entries()) {
        assert.equal(Math.round(1000 * (note.when - notes[0].when)), i * gap)
        assert.equal(note.volume, notes[i % accent ? 1 : 0].volume)
        assert.equal(note.duration, notes[0].duration)
        assert.ok(note.end - note.when < .3)
      }
      assert.ok(notes[0].volume > notes[1].volume)
      tempos.push(gap)
      accents.push(accent)
      instruments.push(await page.getAttribute('#pad', 'aria-label'))
      recordings.push(notes[0].duration)
      const lead = await page.evaluate(() => new Promise(resolve => {
        const pad = document.getElementById('pad')
        const observer = new MutationObserver(() => {
          if (!pad.classList.contains('active')) return
          observer.disconnect()
          const first = window.notes[4].when
          const gap = first - window.notes[3].when
          resolve(1000 * (first - window.audio.currentTime))
          setTimeout(() => pad.click(), 300)
          for (let i = 1; i < 8; i++) {
            setTimeout(() => pad.click(), 1000 * (first + i * gap - window.audio.currentTime))
          }
        })
        observer.observe(pad, { attributes: true, attributeFilter: ['class'] })
      }))
      assert.ok(lead > 200 && lead <= 301, 'Antecedência do sinal verde em ms: ' + lead)
      await page.waitForSelector('.won:nth-child(' + round + ')')
      assert.equal(await page.locator('#lights .hit').count(), 8)
      assert.equal(await page.evaluate(() => window.notes[12].duration), notes[0].duration)
      await page.evaluate(() => { window.notes = [] })
    }
    tempos.sort((a, b) => a - b)
    assert.ok(tempos[1] - tempos[0] >= 100 && tempos[2] - tempos[1] >= 100)
    assert.equal(new Set(accents).size, 3)
    assert.equal(new Set(instruments).size, 3)
    assert.equal(new Set(recordings).size, 3)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.15.3')), '111')
    await page.tap('#back')
    await page.tap('#voices')
    await page.waitForSelector('#answer39:enabled')
    await page.evaluate(() => { window.chorus = window.lastSound })
    await page.tap('#answer39')
    await page.waitForSelector('#answer38:enabled')
    assert.ok(await page.evaluate(() => window.chorus !== window.lastSound))
    await page.tap('#answer38')
    assert.equal(await page.textContent('#status'), 'Muito bem!')
    await page.tap('#back')
    await page.tap('#settings')
    await page.tap('#history summary')
    page.once('dialog', d => d.accept())
    await page.tap('#erase')
    await page.waitForSelector('#erase', { state: 'hidden' })
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.12.3')), null)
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
