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
      window.overlaps = []
      window.soundEnd = 0
      Object.defineProperty(window, 'speechSynthesis', { value: {
        cancel() {},
        getVoices() {
          if (window.voiceFailure) throw new Error('Vozes indisponíveis')
          return []
        },
        async speak(utterance) {
          window.words.push(utterance.text)
          if (window.audio && window.audio.currentTime < window.soundEnd) window.overlaps.push(utterance.text)
          if (window.hold) return
          if (utterance.text === 'O segundo som é mais forte ou mais fraco?') {
            this.speaking = true
            utterance.onstart()
            await window.audio.suspend()
            await new Promise(resolve => setTimeout(resolve, 3000))
            this.speaking = false
            await window.audio.resume()
          }
          if (window.delayHelp) {
            window.delayHelp = false
            const audio = window.audio
            await audio.suspend()
            const resume = audio.resume.bind(audio)
            audio.resume = async () => {
              await new Promise(resolve => setTimeout(resolve, 150))
              audio.dispatchEvent(new Event('statechange'))
              delete audio.resume
              await resume()
            }
          } else if (window.audio && utterance.text.startsWith('Ouve as notas.')) {
            await window.audio.suspend()
            await new Promise(resolve => setTimeout(resolve, 150))
            await window.audio.resume()
          }
          utterance.onend()
        }
      } })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
        constructor(text) { this.text = text }
      } })
      window.tones = []
      window.starts = []
      window.lengths = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (document.querySelector('#scoreLine .lit') && args[0] < window.soundEnd - .01) window.overlapAtStart = true
        this.when = args[0]
        window.audio = this.context
        window.tones.push(this.buffer)
        window.starts.push(args[0])
        return start.call(this, ...args)
      }
      const stop = AudioBufferSourceNode.prototype.stop
      AudioBufferSourceNode.prototype.stop = function (time) {
        window.lengths.push(time - this.when)
        window.soundEnd = Math.max(window.soundEnd, Math.min(time, this.when + this.buffer.duration))
        return stop.call(this, time)
      }
      window.disconnected = []
      const disconnect = GainNode.prototype.disconnect
      GainNode.prototype.disconnect = function () {
        window.soundEnd = 0
        window.disconnected.push(this.context.currentTime)
        return disconnect.call(this)
      }
    })
    async function toggleVoice() {
      const count = await page.evaluate(() => window.words.length)
      await page.tap('#sound')
      await page.tap('#sound')
      assert.equal(await page.evaluate(() => window.words.length), count)
    }
    const words = () => page.evaluate(() => window.words)
    async function interruptAndReplay(control, playing, retry = control) {
      await page.tap(control + ':enabled')
      await page.waitForSelector(playing)
      await page.evaluate(async () => {
        await window.audio.suspend()
        await new Promise(resolve => setTimeout(resolve, 150))
        await window.audio.resume()
      })
      await page.waitForSelector(retry + '.hint:enabled')
      assert.match(await page.textContent('#status'), /O som parou/)
      assert.equal(await page.locator('#game button:enabled').count(), 1)
      await toggleVoice()
      await page.tap(retry)
    }
    async function delayResume(ms = 1200) {
      await page.evaluate(async delay => {
        await window.audio.suspend()
        const resume = window.audio.resume.bind(window.audio)
        const delayed = new Promise(resolve => setTimeout(resolve, delay)).then(() => {
          delete window.audio.resume
          return resume()
        })
        window.audio.resume = () => delayed
      }, ms)
    }
    async function freezeAudio(control = '#answer16') {
      await page.evaluate(async () => {
        const now = window.audio.currentTime
        Object.defineProperty(window.audio, 'currentTime', { configurable: true, get: () => now })
        Object.defineProperty(window.audio, 'state', { configurable: true, get: () => 'running' })
        await window.audio.suspend()
      })
      await page.waitForSelector('#listen.hint:enabled', { timeout: 3500 })
      assert.ok(await page.isDisabled(control))
      await page.evaluate(() => {
        delete window.audio.currentTime
        delete window.audio.state
      })
      await page.tap('#listen')
    }
    await page.goto(process.argv[2] || 'http://127.0.0.1:8189/')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } })
      window.AudioContext = class extends AudioContext {
        constructor() {
          window.sessionAtStart = navigator.audioSession.type
          super()
        }
      }
    })
    await page.route('**/piano-C6.mp3', route => route.abort())
    await page.evaluate(() => {
      window.hold = true
      const request = window.fetch
      window.fetch = (...args) => {
        if (args[0] === 'assets/piano.mp3' && window.hold) window.loadingDuringSpeech = true
        return request(...args)
      }
      document.addEventListener('click', () => { window.wordsAtClick = window.words.length }, { once: true })
    })
    await page.tap('#speed')
    assert.equal(await page.evaluate(() => window.wordsAtClick), 1)
    assert.equal(await page.evaluate(() => window.loadingDuringSpeech), true)
    assert.equal(await page.evaluate(() => window.starts.length), 0)
    await page.tap('#sound')
    await page.waitForSelector('#answer2:enabled')
    await page.evaluate(() => { window.hold = false })
    await page.tap('#sound')
    assert.equal((await words()).length, 1)
    assert.equal(await page.evaluate(() => window.sessionAtStart), 'playback')
    assert.deepEqual(await words(), ['A segunda melodia é mais lenta ou mais rápida?'])
    await page.tap('#listen')
    await page.waitForSelector('#answer3:enabled')
    assert.equal((await words()).length, 1)
    await page.tap('#demo')
    await page.waitForSelector('#answer3:enabled')
    assert.deepEqual((await words()).slice(1), ['Lento', 'Rápido', 'A segunda melodia é mais lenta ou mais rápida?'])
    await page.tap('#back')
    await page.tap('#more')
    await page.tap('#more')
    await page.evaluate(() => { window.hold = true })
    await page.tap('#memory')
    await page.waitForSelector('#keys .lit', { timeout: 3500 })
    await page.evaluate(() => { window.hold = false })
    await page.tap('#back')
    await page.tap('#dynamics')
    await page.waitForSelector('#answer36:enabled', { timeout: 7000 })
    await page.tap('#back')
    await page.tap('#previous')
    await page.tap('#previous')
    await page.unroute('**/piano-C6.mp3')
    for (const selector of ['#pitch', '#instruments', '#ear', '#animals', '#challenge']) {
      if (selector === '#challenge') await page.tap('#more')
      await page.tap(selector)
      await page.waitForSelector('#game .choices, #listening', {timeout: 4500})
      if (selector === '#pitch') {
        await page.waitForFunction(() => window.soundEnd > window.audio.currentTime)
        await freezeAudio('#answer0')
        await page.waitForSelector('#answer0:enabled')
      }
      if (selector === '#ear') await toggleVoice()
      if (selector === '#challenge') {
        const intro = await words()
        assert.equal(intro.at(-1), 'Ouve as notas. São iguais ou diferentes?')
        await page.waitForFunction(() => window.audio.state === 'running' && window.soundEnd > window.audio.currentTime)
        await freezeAudio()
        await page.waitForSelector('#demo:enabled')
        await page.tap('#demo')
        await page.waitForSelector('#answer16:enabled')
        assert.deepEqual(await words(), [...intro, intro.at(-1)])
        await interruptAndReplay('#listen', '#listen.playing')
        await page.waitForSelector('#answer16:enabled')
        assert.equal(await page.locator('.progress .won').count(), 0)
      }
      await page.tap('#back')
    }
    await page.tap('#previous')
    await page.tap('#settings')
    await page.selectOption('#length', '3')
    await page.tap('#adjust summary')
    await page.selectOption('#level3', '0')
    await page.tap('dialog button.gold')
    await page.route('**/flauta-mi.mp3', route => route.abort())
    await page.tap('#ear')
    await page.tap('#duration')
    await page.waitForSelector('#answer27:enabled')
    await page.evaluate(() => { window.tones = [] })
    await page.tap('#demo')
    await page.waitForSelector('#answer27:enabled')
    assert.ok(await page.evaluate(() => window.tones.length === 4 && new Set(window.tones).size === 1))
    await page.evaluate(() => { window.first = window.tones.at(-1) })
    const stopped = await page.evaluate(async () => {
      await window.audio.suspend()
      return window.audio.currentTime
    })
    await page.tap('#listen')
    await page.waitForSelector('#answer27:enabled')
    assert.ok(await page.evaluate(time => window.audio.state === 'running' && window.audio.currentTime > time, stopped))
    assert.ok(await page.evaluate(() => window.tones.slice(-2).every(tone => tone === window.first)))
    await page.tap('#answer27')
    await page.waitForSelector('#answer26:enabled')
    assert.ok(await page.evaluate(() => window.tones.at(-1) !== window.first && window.tones.at(-2) === window.tones.at(-1)))
    await page.tap('#back')
    await page.tap('#ear')
    await page.tap('#lengths')
    await page.waitForSelector('#answer16:enabled')
    await page.tap('#back')
    await page.unroute('**/flauta-mi.mp3')
    await page.tap('#ear')
    await page.tap('#mixed')
    await page.waitForSelector('#listen:enabled')
    assert.ok(await page.isEnabled('#answer16'))
    const mixed = await words()
    assert.equal(mixed.at(-1), 'Ouve as notas. São iguais ou diferentes?')
    await page.tap('#listen')
    await page.tap('#answer16:enabled')
    await page.tap('#answer16:enabled')
    await page.waitForSelector('#comparison .changed.lit')
    assert.match(await page.textContent('#status'), /1.ª nota.*mais aguda/)
    assert.equal(await page.locator('#comparison .changed').count(), 2)
    await freezeAudio()
    await page.waitForSelector('#comparison .changed.lit')
    await page.tap('#answer17:enabled')
    await page.waitForSelector('#answer16:enabled')
    assert.equal(await page.locator('.progress .won').count(), 1)
    assert.deepEqual(await words(), mixed)
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.17.1')), '0')
    assert.equal(await page.locator('#comparison').count(), 0)
    await page.tap('#back')
    await page.tap('#more')
    await page.tap('#rhythm')
    await page.waitForSelector('.beats .lit')
    const drum = await words()
    await page.evaluate(async () => {
      window.disconnected = []
      await window.audio.suspend()
    })
    await page.waitForSelector('#listen:enabled')
    assert.ok(await page.isDisabled('#pad'))
    assert.match(await page.textContent('#status'), /O som parou/)
    await toggleVoice()
    assert.ok(await page.evaluate(() => window.disconnected.length > 0))
    await page.tap('#listen')
    await page.waitForSelector('#pad:enabled')
    assert.equal(await page.evaluate(() => window.audio.state), 'running')
    await toggleVoice()
    assert.deepEqual(await words(), drum)
    await page.tap('#demo')
    await page.waitForSelector('#pad:enabled')
    await page.tap('#pad')
    await page.evaluate(async () => {
      await window.audio.suspend()
      await new Promise(resolve => setTimeout(resolve, 900))
      await window.audio.resume()
    })
    await page.tap('#pad')
    await page.waitForSelector('#listen.hint:enabled', { timeout: 2500 })
    assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.3.0')), null)
    await page.tap('#listen')
    await page.waitForSelector('#pad:enabled')
    const help = [...drum, drum.at(-1)]
    assert.deepEqual(await words(), help)
    for (let attempt = 0; attempt < 2; attempt++) {
      await page.evaluate(() => {
        window.starts = []
        for (const time of [0, 170, 340]) {
          const tap = new PointerEvent('pointerdown', { isPrimary: true })
          Object.defineProperty(tap, 'timeStamp', { value: 1000 + time })
          document.getElementById('pad').dispatchEvent(tap)
        }
      })
      await page.waitForSelector('#pad:disabled')
      await page.waitForFunction(() => document.getElementById('status').textContent === 'O teu ritmo…')
      const attemptTimes = await page.evaluate(() => window.starts.slice(3).map(t => Math.round(1000 * (t - window.starts[3]))))
      assert.deepEqual(attemptTimes, [0, 170, 340])
      await page.waitForSelector('#pad:enabled')
    }
    assert.match(await page.textContent('#status'), /mesmo tempo entre as batidas/)
    assert.deepEqual(await words(), help)
    await page.tap('#pad:enabled')
    assert.ok(await page.isDisabled('#demo'))
    assert.equal(await page.locator('.beats .lit').count(), 1)
    await page.waitForSelector('#pad:disabled', {timeout: 3000})
    await page.waitForSelector('#pad:enabled')
    assert.equal(await page.locator('.beats .lit').count(), 0)
    await page.tap('#back')
    await page.tap('#write')
    await page.waitForSelector('#short:enabled')
    assert.equal(await page.evaluate(() => window.words.includes('Um som longo')), false)
    await interruptAndReplay('#demo', '#short.lit')
    await page.waitForSelector('#short:enabled')
    await page.tap('#listen')
    await page.waitForSelector('#paper .lit')
    await page.evaluate(() => window.audio.close())
    await page.tap('#listen.hint:enabled')
    await page.waitForSelector('#short:enabled', { timeout: 6000 })
    assert.equal(await page.locator('#listen.playing').count(), 0)
    await delayResume()
    await page.tap('#listen')
    await page.evaluate(() => window.audio.dispatchEvent(new Event('statechange')))
    await page.waitForSelector('#long:enabled')
    assert.ok(await page.evaluate(() => window.soundEnd <= window.audio.currentTime))
    const dictation = await words()
    assert.ok(dictation.includes('Um som longo'))
    assert.ok(dictation.includes('Pausa. Uma pulsação em silêncio.'))
    assert.equal(await page.textContent('#long'), 'Um longo')
    assert.equal(await page.getAttribute('.slot', 'aria-label'), 'Pulsação 1. Vazia')
    await delayResume(300)
    await page.tap('#silence')
    await page.waitForSelector('#mine:enabled')
    assert.equal(await page.evaluate(() => window.audio.state), 'running')
    assert.ok(await page.isEnabled('#short'))
    await page.evaluate(() => window.audio.suspend())
    await page.tap('#mine')
    await page.waitForSelector('#mine:enabled')
    assert.equal(await page.evaluate(() => window.audio.state), 'running')
    assert.ok(await page.isEnabled('#short'))
    await page.tap('.slot:first-child')
    assert.equal(await page.getAttribute('.slot:first-child', 'aria-pressed'), 'true')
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
    await page.waitForSelector('#long:enabled', { timeout: 1450 })
    assert.ok(await page.isDisabled('#checkRhythm'))
    await page.waitForSelector('#checkRhythm:enabled')
    await interruptAndReplay('#listen', '.slot.lit')
    await interruptAndReplay('#mine', '.slot.lit')
    await page.waitForSelector('#checkRhythm:enabled')
    assert.equal(await page.getAttribute('.slot', 'aria-label'), 'Pulsação 1. Dois sons curtos')
    await toggleVoice()
    await interruptAndReplay('#checkRhythm', '.slot.lit', '#listen')
    await page.waitForSelector('#short:enabled')
    assert.equal(await page.locator('.slot > *').count(), 0)
    assert.ok(await page.isDisabled('#checkRhythm'))
    for (const stroke of ['short', 'long', 'long']) await page.tap('#' + stroke + ':enabled')
    await page.tap('#checkRhythm:enabled')
    await page.waitForSelector('.slot.lit')
    assert.equal(await page.textContent('#status'), 'Na caixa marcada, ouve um som longo.')
    assert.ok(await page.locator('.slot').first().evaluate(slot => slot.classList.contains('selected')))
    await page.waitForSelector('#short:enabled')
    assert.equal(await page.locator('.slot > *').count(), 0)
    assert.ok(await page.isDisabled('#checkRhythm'))
    assert.deepEqual(await words(), dictation)
    await page.tap('#back')
    await page.tap('#settings')
    await page.tap('#adjust summary')
    await page.evaluate(() => localStorage.setItem('ilha.progress.8.2', '111111111'))
    await page.selectOption('#level8', '2')
    await page.selectOption('#level9', '2')
    await page.tap('dialog button.gold')
    for (const selector of ['#train', '#path', '#maestro', '#missing']) {
      if (selector === '#missing') {
        await page.tap('#previous')
        await page.tap('#settings')
        await page.selectOption('#length', '5')
        await page.tap('dialog button.gold')
        await page.evaluate(() => { Math.random = () => .19 })
      }
      await page.tap(selector)
      await page.waitForSelector('#game .choices', {timeout: 4500})
      if (selector === '#train') {
        const train = await words()
        for (const answer of [17, 16, 16]) await page.tap('#answer' + answer + ':enabled')
        await page.tap('#trace')
        await page.waitForSelector('#short:enabled')
        assert.deepEqual(await words(), train)
      }
      if (selector === '#path') {
        await page.waitForSelector('#route circle[fill="#ffd434"]')
        assert.equal(await page.locator('#route polyline').count(), 0)
        await page.waitForSelector('#down:enabled')
        assert.equal(await page.locator('#route polyline').count(), 1)
        const intro = await words()
        await page.evaluate(() => { window.delayHelp = true })
        await page.tap('#demo')
        await page.waitForSelector('#down:enabled, #listen.hint')
        assert.ok(await page.isEnabled('#down'), await page.textContent('#status'))
        assert.deepEqual(await words(), [...intro, intro.at(-1)])
        await page.evaluate(() => {
          Object.defineProperty(window.audio, 'currentTime', { value: window.audio.currentTime, configurable: true })
        })
        await page.tap('#down')
        assert.ok(await page.isDisabled('#down'))
        await page.waitForSelector('#demo:enabled', { timeout: 2500 })
        await page.evaluate(() => { delete window.audio.currentTime })
        await page.tap('#undo')
        await page.tap('#same')
        await page.tap('#same')
        await page.tap('#same')
        await page.tap('#same')
        await page.tap('#confirmPath')
        await page.waitForSelector('#down:enabled')
        assert.equal(await page.textContent('#status'), 'Corrige a nota marcada.')
        await page.evaluate(() => { window.tones = [] })
        await interruptAndReplay('#listen', '#listen.playing')
        await page.waitForSelector('#down:enabled')
        assert.equal(await page.evaluate(() => window.tones.length), 10)
        for (const id of ['down', 'same', 'same', 'up']) await page.tap('#' + id)
        await page.tap('#mine')
        await page.waitForSelector('#confirmPath:enabled')
        await page.tap('#confirmPath')
        await page.waitForSelector('.won')
        assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.8.2')), '111111111')
        assert.equal(await page.evaluate(() => localStorage.getItem('ilha.progress.20.2')), '0')
      }
      if (selector === '#missing') {
        assert.match((await words()).at(-1), /saiu ou entrou/)
        for (const answer of [7, 6]) {
          await page.waitForSelector('#answer' + answer + ':enabled')
          assert.equal(await page.textContent('#game h2'), answer === 7 ? 'Quem desapareceu?' : 'Quem entrou?')
          await page.tap('#answer' + answer + ':enabled')
          assert.equal(await page.textContent('#status'), 'Muito bem!')
        }
      }
      if (selector === '#maestro') {
        await toggleVoice()
        const maestro = await words()
        await page.evaluate(() => {
          Object.defineProperty(window.audio, 'currentTime', { value: window.audio.currentTime, configurable: true })
        })
        await page.tap('#musicians button:first-child')
        await page.waitForSelector('#demo:enabled', { timeout: 2500 })
        await page.evaluate(() => { delete window.audio.currentTime })
        await page.tap('#musicians button:nth-child(2)')
        await page.waitForFunction(() => window.audio.currentTime > window.starts.at(-1))
        await page.evaluate(() => window.audio.close())
        await page.waitForSelector('#demo:enabled', { timeout: 2500 })
        await page.tap('#scoreLine button:nth-child(2)')
        await page.tap('#musicians button:nth-child(2)')
        await page.waitForFunction(() => window.audio.state === 'running' && window.soundEnd > window.audio.currentTime)
        assert.match(await page.getAttribute('#scoreLine button:first-child', 'aria-label'), /Piano/)
        await page.evaluate(() => window.audio.suspend())
        await page.tap('#musicians button:nth-child(3)')
        assert.ok(await page.isDisabled('#demo'))
        await page.waitForSelector('#demo:enabled')
        assert.ok(await page.evaluate(() => window.soundEnd <= window.audio.currentTime))
        assert.equal(await page.locator('#scoreLine .selected').count(), 0)
        await page.tap('#scoreLine button:first-child')
        assert.equal(await page.getAttribute('#scoreLine button:first-child', 'aria-pressed'), 'true')
        await delayResume()
        await page.evaluate(() => { window.overlapAtStart = false })
        await page.tap('#perform')
        await page.waitForSelector('#scoreLine button:last-child.lit')
        assert.equal(await page.evaluate(() => window.overlapAtStart), false)
        await page.evaluate(() => window.audio.suspend())
        await page.waitForSelector('#perform:enabled')
        assert.ok(await page.isDisabled('#finish'))
        assert.match(await page.textContent('#status'), /Toca em Ouvir/)
        await page.tap('#perform')
        await page.waitForSelector('#finish:enabled')
        assert.deepEqual(await words(), maestro)
        await page.tap('#demo:enabled')
        const afterHelp = [...maestro, await page.textContent('#status')]
        assert.deepEqual(await words(), afterHelp)
        await page.tap('#finish')
        await page.waitForSelector('#again')
        assert.deepEqual(await words(), afterHelp)
      }
      await page.tap('#back')
    }
    assert.deepEqual(await page.evaluate(() => window.overlaps), [])
    await page.evaluate(() => {
      localStorage.removeItem('ilha.level')
      for (const id of [11, 17, 18, 19]) localStorage.removeItem('ilha.level' + id)
      localStorage.setItem('ilha.level4', '0')
      localStorage.setItem('ilha.level1', '1')
      localStorage.setItem('ilha.star0', '1')
    })
    await page.reload()
    await page.tap('#settings')
    await page.tap('#adjust summary')
    assert.equal(await page.inputValue('#level1'), 'auto')
    for (const id of [17, 18, 19]) assert.equal(await page.inputValue('#level' + id), '0')
    assert.equal(await page.inputValue('#level11'), '0')
    await page.selectOption('#level', '2')
    await page.selectOption('#level11', 'auto')
    await page.tap('dialog button.gold')
    await page.reload()
    await page.tap('#settings')
    assert.equal(await page.inputValue('#level'), '2')
    for (const id of [17, 18, 19]) assert.equal(await page.inputValue('#level' + id), '0')
    assert.equal(await page.inputValue('#level11'), 'auto')
    await page.tap('dialog button.gold')
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'audioSession', { value: {
        set type(value) {
          window.requestedSession = value
          throw new DOMException('Denied', 'NotAllowedError')
        }
      } })
    })
    await page.tap('#more')
    await page.tap('#challenge')
    await page.waitForSelector('#answer16, #retry')
    assert.ok(await page.isVisible('#answer16'), await page.innerText('#game'))
    assert.equal(await page.evaluate(() => window.requestedSession), 'playback')
    assert.equal(await page.locator('.progress i').count(), 8)
    await page.tap('#back')
    await page.tap('#previous')
    await page.tap('#ear')
    await page.evaluate(() => { window.tones = [] })
    await page.tap('#mixed')
    await page.waitForSelector('#answer16:enabled')
    assert.equal(await page.evaluate(() => window.tones.length), 4)
    await page.tap('#back')
    await page.tap('#ear')
    await page.evaluate(() => { window.lengths = [] })
    await page.tap('#duration')
    await page.waitForSelector('#answer26:enabled')
    const ratio = await page.evaluate(() => Math.max(...window.lengths) / Math.min(...window.lengths))
    assert.ok(Math.abs(ratio - 1.4) < .001)
    await page.tap('#back')
    await page.tap('#settings')
    await page.selectOption('#level', '1')
    await page.tap('dialog button.gold')
    await page.tap('#ear')
    await page.evaluate(() => { window.lengths = [] })
    await page.tap('#duration')
    await page.waitForSelector('#answer26:enabled')
    const medium = await page.evaluate(() => Math.max(...window.lengths) / Math.min(...window.lengths))
    assert.ok(Math.abs(medium - 1.65) < .001)
    assert.deepEqual(await page.evaluate(() => window.overlaps), [])
    await page.evaluate(() => {
      localStorage.clear()
      localStorage.setItem('ilha.level', '0')
      localStorage.setItem('ilha.voice', '1')
    })
    await page.reload()
    await page.evaluate(() => { window.voiceFailure = true })
    const unused = /\/piano(-G3|-C5|-G5)?\.mp3$/
    await page.route(unused, route => route.abort())
    await page.route('**/piano-C6.mp3', route => route.abort())
    await page.tap('#pitch')
    await page.waitForSelector('#retry')
    await page.unroute('**/piano-C6.mp3')
    await page.tap('#retry')
    await page.waitForSelector('#demo:enabled')
    const notes = await page.evaluate(() => window.starts.length)
    assert.equal(notes, 2)
    await page.tap('#demo')
    await page.waitForSelector('#answer0:enabled')
    assert.equal(await page.evaluate(() => window.starts.length), notes + 4)
    assert.deepEqual(await words(), [])
    await page.unroute(unused)
    await page.evaluate(() => localStorage.setItem('ilha.voice', '0'))
    for (const [level, file] of ['flauta', 'flauta-la', 'flauta-mi'].entries()) {
      await page.evaluate(n => localStorage.setItem('ilha.level', String(n)), level)
      const pattern = '**/' + file + '.mp3'
      await page.route(pattern, route => route.abort())
      for (const id of ['#height', '#combined']) {
        await page.reload()
        await page.tap('#ear')
        await page.tap(id)
        await page.waitForSelector('#answer16, #retry')
        assert.ok(await page.isVisible('#answer16'), id + ' sem ' + file)
        await page.waitForFunction(() => window.starts.length > 0)
      }
      await page.unroute(pattern)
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
