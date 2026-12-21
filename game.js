import { games, names, rests, bandParts, pairFor, order, question, matches, prepare, resetAudio, audioRemaining, audioInterrupted, comparison, example, comparePair, compareRhythms, listenToBand, playBeats, drum, chime, playStep, rhythms, dictations, playStrokes, pulse } from './music.js'

/** @param {string} id */
function element(id) {
  const node = document.getElementById(id)
  if (!node) throw new Error(id)
  return node
}

const map = element('map')
const stage = element('game')
const options = document.querySelector('dialog')
const refresh = element('refresh')
const sound = element('sound')
const settings = element('settings')
const back = element('back')
const more = element('more')
const replayPrompt = 'O som parou. Toca em Ouvir para tentar outra vez.'
const prompts = [
  'O segundo som é mais grave ou mais agudo?',
  'A segunda melodia é mais lenta ou mais rápida?',
  'Que instrumento ouves?',
  'Ouve e repete o ritmo no tambor.',
  'Ouve os dois exemplos. São iguais ou diferentes?',
  'Que som é este?',
  'Ouve o ritmo. Depois escolhe os traços.',
  'Os dois ritmos são iguais ou diferentes?',
  'Qual é o caminho das notas?',
  'Que instrumento desapareceu?',
  'Escolhe os músicos pela ordem em que vão tocar.'
]
const levelValues = ['0', '1', '2']
let generalLevel = read('level', '', levelValues)
const adjustments = games.map((_, i) => read('level' + i, 'auto', [...levelValues, 'auto']))
if (!generalLevel) {
  // Antes do nível geral, Guardar gravava um nível para todos os jogos.
  generalLevel = adjustments.every(value => value === adjustments[0]) && adjustments[0] !== 'auto' ? adjustments[0] : '1'
  adjustments.forEach((value, i) => {
    if (value === generalLevel) adjustments[i] = 'auto'
  })
}
const durationIndex = adjustments.length
adjustments.push(read('level' + durationIndex, adjustments[4], [...levelValues, 'auto']))
let level = 1
let voice = read('voice', '1', ['0', '1']) === '1'
let hints = read('hints', '1', ['0', '1']) === '1'
let length = Number(read('length', '5', ['3', '5', '7']))
let secondMap = false
let durationOnly = false
let singleMelody = false
/** @type {string[][]} */
let timbres = []
/** @type {string[]} */
let notes
/** @type {number[]} */
let sourceGroups = []
/** @type {number[]} */
let availableSounds = []
let game = 0
let round = 0
let group = 0
/** @type {number[]} */
let sequence = []
let task = question(0, 1, 0, 0)
let misses = 0
let ready = false
let generation = 0
/** @type {(() => void) | null} */
let finishSpeech = null
/** @type {number[]} */
let taps = []
/** @type {number[]} */
const timers = []

function read(key = '', fallback = '', allowed = ['']) {
  try {
    const value = localStorage.getItem('ilha.' + key)
    if (value && allowed.includes(value)) return value
  } catch {}
  return fallback
}

function save(key = '', value = '') {
  try { localStorage.setItem('ilha.' + key, value) } catch {}
}

function icon(id = '') {
  return `<svg aria-hidden="true"><use href="#${id}"/></svg>`
}

function picture(i = 0) {
  if (i >= 28) return `<span class="picture sounds" style="--x:${i % 4 * 100 / 3}%;--y:${i >= 32 ? 100 : 0}%"></span>`
  if (i >= 26) return `<span aria-hidden="true" class="duration ${i === 26 ? 'short' : ''}"></span>`
  if (i >= 22) return `<span class="picture object" style="--x:${i % 2 * 100}%;--y:${i >= 24 ? 100 : 0}%"></span>`
  if (i >= 18) {
    const points = [[66, 42, 18], [18, 42, 66], [66, 18, 66], [18, 66, 18]][i - 18]
    const path = points.map((y, n) => (12 + n * 48) + ',' + y).join(' ')
    return `<svg class="contour" viewBox="0 0 120 84" aria-hidden="true">
      <polyline points="${path}" fill="none" stroke="#2269af" stroke-width="6"/>
      ${points.map((y, n) => `<circle cx="${12 + n * 48}" cy="${y}" r="10" fill="${['#8454de','#ff9543','#1ab784'][n]}"/>`).join('')}
    </svg>`
  }
  if (i >= 16) return `<span aria-hidden="true" class="pair ${i === 17 ? 'different' : ''}"><i></i><i></i></span>`
  return `<span class="picture" style="--x:${i % 4 * 100 / 3}%;--y:${Math.floor(i / 4) * 100 / 3}%"></span>`
}

function home() {
  cancel()
  map.hidden = false
  stage.hidden = true
  stage.classList.remove('music')
  stage.replaceChildren()
  back.hidden = true
  refresh.hidden = settings.hidden = false
  element('islands').querySelectorAll('button').forEach(button => button.remove())
  element('extras').hidden = secondMap
  more.classList.toggle('previous', secondMap)
  more.setAttribute('aria-label', secondMap ? 'Voltar ao primeiro mapa' : 'Ir para o segundo mapa')
  const first = secondMap ? 7 : 0
  games.slice(first, first + 4).forEach((label, slot) => {
    const i = first + slot
    const button = document.createElement('button')
    button.className = 'island animal' + slot + (secondMap ? ' adventure' : '')
    button.innerHTML = `<span class="land"></span><span class="tag">${label}</span>`
    button.onclick = i === 1 ? chooseTempo : () => start(i)
    element('islands').append(button)
  })
}

document.addEventListener('gesturestart', event => event.preventDefault(), { passive: false })

refresh.onclick = async () => {
  refresh.toggleAttribute('disabled', true)
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    await registration?.update()
    const worker = registration?.installing ?? registration?.waiting
    if (worker) {
      await new Promise(resolve => {
        worker.onstatechange = () => {
          if (worker.state === 'activated' || worker.state === 'redundant') resolve(undefined)
        }
      })
    }
  } catch {
    // Sem rede, o jogo pode continuar a usar a versão guardada.
  }
  if (map.hidden || options?.open) refresh.removeAttribute('disabled')
  else location.reload()
}

const clearCache = element('clearCache')
const cacheStatus = element('cacheStatus')
let cacheCleared = false
clearCache.onclick = () => {
  const worker = navigator.serviceWorker?.controller
  cacheStatus.hidden = false
  if (!worker || !navigator.onLine) {
    cacheStatus.textContent = 'Abre o jogo com internet para limpar a cache.'
    return
  }
  if (!confirm('Limpar a cache e voltar a descarregar o jogo? As definições ficam guardadas.')) {
    cacheStatus.hidden = true
    return
  }
  clearCache.toggleAttribute('disabled', true)
  cacheStatus.textContent = 'A descarregar o jogo…'
  const channel = new MessageChannel()
  channel.port1.onmessage = event => {
    channel.port1.close()
    clearCache.removeAttribute('disabled')
    cacheCleared = event.data
    cacheStatus.textContent = cacheCleared ? 'Cache limpa. Toca em Guardar para atualizar o jogo.' : 'Não foi possível limpar a cache. Tenta outra vez.'
  }
  worker.postMessage('clearCache', [channel.port2])
}

more.onclick = () => {
  secondMap = !secondMap
  home()
}

/** @type {Touch | null} */
let mapTouch = null
document.addEventListener('touchstart', event => {
  const onMap = event.target instanceof Node && map.contains(event.target)
  mapTouch = onMap && event.touches.length === 1 ? event.touches[0] : null
}, { passive: true })
map.addEventListener('touchcancel', () => { mapTouch = null })
map.addEventListener('touchend', event => {
  const start = mapTouch
  mapTouch = null
  if (!start || event.touches.length || map.hidden || options?.open) return
  const end = event.changedTouches[0]
  if (end.identifier !== start.identifier) return
  const dx = end.clientX - start.clientX
  const dy = end.clientY - start.clientY
  if (Math.abs(dx) < 48 || Math.abs(dx) < 1.5 * Math.abs(dy)) return
  event.preventDefault()
  if (secondMap === (dx > 0)) more.click()
}, { passive: false })

back.onclick = home
element('ear').onclick = chooseListening
element('animals').onclick = () => start(5)
element('write').onclick = () => start(6)
element('concert').onclick = () => start(games.length)
settings.onclick = () => {
  cacheStatus.hidden = true
  const general = element('level')
  if (general instanceof HTMLSelectElement) general.value = generalLevel
  element('adjust').removeAttribute('open')
  const labels = [...games, 'Curto ou longo?']
  labels[4] = 'Iguais ou diferentes?'
  const order = games.map((_, i) => i)
  order.splice(5, 0, durationIndex)
  element('levels').innerHTML = order.map(i =>
    `<label>${labels[i]}<select id="level${i}">
      <option value="auto">Geral</option>
      ${['Fácil', 'Médio', 'Difícil'].map((name, j) =>
        `<option value="${j}" ${adjustments[i] === String(j) ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`
  ).join('')
  const rounds = element('length')
  const tips = element('hints')
  if (rounds instanceof HTMLSelectElement) rounds.value = String(length)
  if (tips instanceof HTMLInputElement) tips.checked = hints
  options?.showModal()
}
if (options) options.onsubmit = () => {
  const general = element('level')
  if (general instanceof HTMLSelectElement) {
    generalLevel = general.value
    save('level', generalLevel)
  }
  adjustments.forEach((_, i) => {
    const select = element('level' + i)
    if (select instanceof HTMLSelectElement) {
      adjustments[i] = select.value
      save('level' + i, select.value)
    }
  })
  const rounds = element('length')
  const tips = element('hints')
  if (rounds instanceof HTMLSelectElement) length = Number(rounds.value)
  if (tips instanceof HTMLInputElement) hints = tips.checked
  save('length', String(length))
  save('hints', hints ? '1' : '0')
  if (cacheCleared) location.reload()
}

function showVoice() {
  sound.innerHTML = icon(voice ? 'voice' : 'mute')
  sound.setAttribute('aria-label', voice ? 'Desligar a voz' : 'Ligar a voz')
}
sound.onclick = () => {
  voice = !voice
  save('voice', voice ? '1' : '0')
  showVoice()
  if (!voice) stopSpeech()
}

function stopSpeech() {
  const finish = finishSpeech
  if (!finish) return
  window.speechSynthesis?.cancel()
  finish()
}

/** @param {number} ms @param {() => void} action */
function later(ms, action) {
  timers.push(window.setTimeout(action, ms))
}

function cancel() {
  generation++
  ready = false
  stage.querySelectorAll('.hint').forEach(node => node.classList.remove('hint'))
  timers.splice(0).forEach(id => clearTimeout(id))
  stopSpeech()
  resetAudio()
}

function speak(words = '', next = () => {}) {
  if (!voice || !window.speechSynthesis) return next()
  if (finishSpeech) return
  const current = generation
  const utterance = new SpeechSynthesisUtterance(words)
  utterance.lang = 'pt-PT'
  utterance.rate = .94
  const portuguese = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-') === 'pt-PT' && v.localService)
  const local = portuguese.find(v => /premium|enhanced|melhorada/i.test(v.name)) ?? portuguese[0]
  if (local) utterance.voice = local
  function finish() {
    if (finishSpeech !== finish) return
    finishSpeech = null
    if (generation === current) next()
  }
  finishSpeech = finish
  utterance.onend = utterance.onerror = finish
  later(5500, () => {
    if (finishSpeech === finish) stopSpeech()
  })
  speechSynthesis.speak(utterance)
}

function openGame() {
  cancel()
  map.hidden = true
  stage.hidden = false
  refresh.hidden = settings.hidden = true
  back.hidden = false
}

async function start(i = 0, alternate = false) {
  openGame()
  game = i
  durationOnly = i === 4 && alternate
  singleMelody = i === 1 && alternate
  const adjustment = adjustments[durationOnly ? durationIndex : i]
  level = Number(adjustment === 'auto' || i === games.length ? generalLevel : adjustment)
  round = 0
  let size = 2
  if ([2, 5, 8, 9].includes(i)) size = level + 2
  if (i === 3) size = rhythms[level].length
  if (i === 6) size = dictations[level].length
  sequence = i === 3 || i === 6 ? order(size, Math.max(size, length)).slice(0, length) : order(size, length)
  if (i === 3 && level === 1) {
    const starter = Math.random() < .5 ? 2 : 3
    sequence = [starter, ...sequence.filter(index => index !== starter)].slice(0, length)
  }
  let groups = 4
  if (i === 2) groups = 8
  if (i === 6) groups = rests[level].length
  if (i === 7) groups = dictations[level].length
  group = Math.floor(Math.random() * groups)
  stage.innerHTML = '<h2>A preparar os sons…</h2>'
  const current = generation
  try {
    const available = await prepare(i, level, durationOnly)
    if (current !== generation) return
    const instruments = available.timbres
    timbres = order(instruments.length, length).map(index => instruments[index])
    if (i === 5) {
      availableSounds = available.pool
      const starts = available.groups
      const orderOfGroups = order(starts.length, Math.max(starts.length, length))
      sourceGroups = orderOfGroups.map(index => starts[index])
    }
  } catch {
    if (current !== generation) return
    stage.innerHTML = `<h2>Não consegui abrir os sons.</h2><button class="pill" id="retry">${icon('repeat')} Tentar de novo</button>`
    element('retry').onclick = () => start(i, alternate)
    return
  }
  if (i === games.length) band()
  else if (i === 10) conduct()
  else nextQuestion()
}

function chooseTempo() {
  openGame()
  stage.innerHTML = `
    <h2>Lento ou rápido</h2>
    <p>Quantas melodias queres ouvir?</p>
    <div class="choices" id="listening">
      <button class="choice" id="single"><span class="tunes">${icon('note')}</span>Uma melodia</button>
      <button class="choice" id="compare"><span class="tunes">${icon('note')}${icon('note')}</span>Duas melodias</button>
    </div>`
  element('single').onclick = () => start(1, true)
  element('compare').onclick = () => start(1)
}

function chooseListening() {
  openGame()
  stage.innerHTML = `
    <h2>Ouvido musical</h2>
    <p id="status">O que queres treinar?</p>
    <div class="choices" id="listening">
      <button class="choice" id="mixed">${picture(17)}Iguais ou diferentes?</button>
      <button class="choice" id="duration"><span class="durations">${picture(26)}${picture(27)}</span>Curto ou longo?</button>
    </div>`
  element('mixed').onclick = () => start(4)
  element('duration').onclick = () => start(4, true)
}

function instruction() {
  if (singleMelody) return 'A melodia é lenta ou rápida?'
  if (durationOnly) return 'O segundo som é mais curto ou mais longo?'
  return prompts[game]
}

function progress() {
  return Array.from({ length }, (_, i) => `<i class="${i < round ? 'won' : ''}"></i>`).join('')
}

function nextQuestion() {
  cancel()
  if (round === length) return complete()
  misses = 0
  notes = timbres[round]
  if (game === 5) group = sourceGroups[round]
  if (game === 6) {
    const pauses = rests[level]
    if (pauses.length && round % 2) return dictation(pauses[(group + Math.floor(round / 2)) % pauses.length])
    return dictation(dictations[level][sequence[round]])
  }
  task = question(game, level, round, sequence[round], group, durationOnly, availableSounds)
  if (singleMelody) task.base = 0
  const choices = task.choices.map(i => `<button class="choice" id="answer${i}">${picture(i)}${names[i]}</button>`).join('')
  const beats = [0, ...task.beats].map((gap, i) => `<i style="margin-left:${i ? gap / 400 : 0}em"></i>`).join('')
  const pad = `<button id="pad" aria-label="Tambor">${picture(7)}</button><div class="beats">${beats}</div>`
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${durationOnly ? 'Curto ou longo?' : games[game]}</h2>
    <p id="status" role="status">Ouve…</p>
    <div class="choices count${task.choices.length}">${game === 3 ? pad : choices}</div>
    <div class="actions">
      <button id="listen" class="pill gold">${icon('repeat')} Ouvir outra vez</button>
      <button id="demo" class="round" aria-label="${game === 3 ? 'Ouvir a instrução' : 'Ouvir os exemplos'}">?</button>
    </div>`
  if (game === 3) {
    const pad = element('pad')
    element('demo').onclick = () => play(true)
    pad.onpointerdown = event => {
      if (event.isPrimary && event.button === 0) tap(event.timeStamp)
    }
    pad.onclick = event => { if (!event.detail) tap(event.timeStamp) }
  } else {
    task.choices.forEach(i => { element('answer' + i).onclick = () => answer(i) })
    element('demo').onclick = () => demonstrate(true)
  }
  play(round === 0)
}

function status(text = '') {
  element('status').textContent = text
}

function resetTurn() {
  cancel()
  taps = []
  stage.querySelectorAll('.lit').forEach(node => node.classList.remove('lit'))
  element('listen').classList.add('playing')
  stage.querySelectorAll('button').forEach(node => { node.disabled = true })
}

function demonstrate(explain = false) {
  resetTurn()
  function show(n = 0) {
    if (n === task.choices.length) return play(explain)
    const i = task.choices[n]
    const button = element('answer' + i)
    button.classList.add('lit')
    status(names[i])
    function playExample() {
      resetAudio()
      let ms
      if (game === 4 && !durationOnly) ms = comparePair(pairFor(round % 3, level, 1, i === 17), notes) * 2 - 300
      else if (game === 7) ms = compareRhythms([[1, 2], i === 17 ? [2, 1] : [1, 2]], notes[1]) * 2 - 400
      else ms = example(i, game === 2 || game === 9 ? 0 : task.base, level, notes[1])
      if (game === 0) button.classList.add(i === 0 ? 'fall' : 'rise')
      later(ms + 120, () => {
        button.classList.remove('lit', 'rise', 'fall')
        if (audioInterrupted()) return requestReplay('demo')
        show(n + 1)
      })
    }
    if (explain) speak(names[i], playExample)
    else playExample()
  }
  show()
}

function play(explain = false) {
  resetTurn()
  element('listen').onclick = () => play()
  const mixed = game === 4 && !durationOnly
  const prompt = mixed ? ['Ouve as notas.', 'Ouve os sons curtos e longos.', 'Ouve a altura e a duração.'][round % 3] : instruction()
  status(prompt)
  const listen = () => {
    resetAudio()
    if (game === 3) {
      status('Ouve o ritmo…')
      const beats = task.beats.map(gap => gap * (misses ? 1.16 : 1))
      playBeats(beats)
      let time = 40
      stage.querySelectorAll('.beats i').forEach((dot, i) => {
        later(time, () => {
          dot.classList.add('lit')
          element('pad').classList.add('lit')
        })
        later(time + 160, () => element('pad').classList.remove('lit'))
        time += beats[i] ?? 0
      })
      later(time + 430, invite)
    } else if (task.pair || task.train || game === 9) {
      status(durationOnly ? 'Primeiro som…' : 'Primeiro exemplo…')
      const delay = task.pair ? comparePair(task.pair, notes) : task.train ? compareRhythms(task.train, notes[1]) : listenToBand(task.choices, task.answer)
      later(delay, () => status(durationOnly ? 'Segundo som…' : 'Segundo exemplo…'))
      later(game === 9 ? delay * 2 : delay * 2 - 420, invite)
    } else {
      status('Ouve…')
      const playSound = game === 0 || (game === 1 && !singleMelody) ? comparison : example
      later(playSound(task.answer, task.base, level), invite)
    }
  }
  if (explain) speak(mixed ? prompt + ' São iguais ou diferentes?' : prompt, listen)
  else listen()
}

function requestReplay(id = 'listen') {
  cancel()
  stage.querySelectorAll('.lit').forEach(node => node.classList.remove('lit'))
  stage.querySelectorAll('button').forEach(button => { button.disabled = button.id !== id })
  element('listen').classList.remove('playing')
  const button = element(id)
  button.classList.add('hint')
  const label = id === 'demo' ? 'no ponto de interrogação' : 'em ' + button.textContent?.trim()
  const help = 'O som parou. Toca ' + label + ' para repetir.'
  status(help)
}

function invite() {
  if (audioInterrupted()) return requestReplay()
  ready = true
  element('listen').classList.remove('playing')
  stage.querySelectorAll('button').forEach(node => { node.disabled = false })
  stage.querySelectorAll('.beats i').forEach(dot => dot.classList.remove('lit'))
  status(game === 3 ? 'Agora é a tua vez!' : instruction())
  if (game === 3) element('pad').classList.add('turn')
  if (hints) {
    if (misses >= 2 && game !== 3) element('answer' + task.answer).classList.add('hint')
    later(12000, () => {
      if (!taps.length) element(game === 3 ? 'pad' : 'listen').classList.add('hint')
    })
  }
}

function tap(time = 0) {
  if (!ready || time - taps[taps.length - 1] < 110) return
  const dots = stage.querySelectorAll('.beats i')
  if (time - taps[taps.length - 1] > 2000) {
    taps = []
    dots.forEach(dot => dot.classList.remove('lit'))
  }
  if (!taps.length) {
    element('demo').toggleAttribute('disabled', true)
    element('pad').classList.remove('turn', 'hint')
  }
  drum(taps.length)
  dots[taps.length].classList.add('lit')
  taps.push(time)
  if (taps.length < dots.length) {
    later(2000, () => {
      if (!ready || taps[taps.length - 1] !== time) return
      resetTurn()
      status('Ouve e tenta outra vez.')
      later(350, () => play())
    })
  } else {
    ready = false
    element('listen').toggleAttribute('disabled', true)
    later(430, () => grade(matches(taps, task.beats, level)))
  }
}

/** @param {number[]} pattern */
function dictation(pattern) {
  const withRests = game === 6 && level > 0
  const written = pattern.map(() => -1)
  let soundUntil = 0
  let cursor = 0
  const lines = [icon('rest'), '<span class="stroke"></span>', '<span class="stroke"></span><span class="stroke"></span>']
  const words = ['Pausa', 'Um som longo', 'Dois sons curtos']
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[6]}</h2>
    <p id="status" role="status">Ouve o ritmo…</p>
    <div id="paper">${pattern.map(() => '<button class="slot"></button>').join('')}</div>
    <div class="actions" id="pens">
      <button id="long" class="choice"><span>${lines[1]}</span>Um longo</button>
      <button id="short" class="choice"><span>${lines[2]}</span>Dois curtos</button>
      ${withRests ? `<button id="silence" class="choice"><span>${lines[0]}</span>Pausa</button>` : ''}
    </div>
    <div class="actions" id="controls">
      <button id="listen" class="pill">${icon('repeat')} Ouvir</button>
      <button id="mine" class="pill">${icon('play')} O meu ritmo</button>
      <button id="checkRhythm" class="pill gold">${icon('check')} Confirmar</button>
      <button id="demo" class="round" aria-label="Ouvir os exemplos">?</button>
    </div>`

  const pens = element('pens').querySelectorAll('button')
  const slots = element('paper').querySelectorAll('button')
  const controls = stage.querySelectorAll('button')
  function edit() {
    ready = true
    controls.forEach(button => { button.disabled = false })
    slots.forEach((slot, i) => {
      slot.disabled = written[i] === -1 && i !== written.indexOf(-1)
      slot.classList.toggle('selected', cursor === i)
      slot.classList.remove('lit')
      slot.innerHTML = lines[written[i]] ?? ''
      slot.setAttribute('aria-label', 'Pulsação ' + (i + 1) + '. ' + (words[written[i]] ?? 'Vazia'))
    })
    const waiting = soundUntil > performance.now()
    const full = soundUntil - performance.now() > (pattern.length - 1) * pulse
    pens.forEach(button => { button.disabled = full })
    element('listen').toggleAttribute('disabled', waiting)
    element('demo').toggleAttribute('disabled', waiting)
    element('mine').toggleAttribute('disabled', waiting || !written.some(count => count >= 0))
    element('checkRhythm').toggleAttribute('disabled', waiting || written.includes(-1))
    status(written.includes(-1) ? 'Escolhe os traços.' : 'Ouve o teu ritmo e confirma.')
  }

  /** @param {number[]} pattern @param {string} id @param {() => void} done */
  function listen(pattern, id, done) {
    cancel()
    soundUntil = 0
    status(id === 'listen' ? 'Ouve o ritmo…' : 'O teu ritmo')
    controls.forEach(button => { button.disabled = true })
    slots.forEach((slot, i) => slot.classList.toggle('selected', hints && misses > 0 && cursor === i && pattern[i] !== written[i]))
    playStrokes(pattern, notes[1])
    pattern.forEach((_, i) => {
      later(40 + i * pulse, () => slots[i].classList.add('lit'))
      later(40 + (i + 1) * pulse, () => slots[i].classList.remove('lit'))
    })
    later(100 + pattern.length * pulse, () => audioInterrupted() ? requestReplay(id) : done())
  }

  function original() {
    listen(pattern, 'listen', edit)
  }

  function enter(count = 1) {
    if (!ready) return
    written[cursor] = count
    cursor = written.indexOf(-1)
    if (cursor === -1) cursor = written.length - 1
    const now = performance.now()
    const delay = Math.max(0, soundUntil - now)
    if (!delay && audioInterrupted()) resetAudio()
    soundUntil = now + delay + pulse
    playStrokes([count], notes[1], delay)
    edit()
    const end = soundUntil
    later(delay + pulse + 50, () => {
      if (end !== soundUntil) return edit()
      soundUntil = 0
      if (audioInterrupted()) return requestReplay('mine')
      edit()
    })
  }

  slots.forEach((slot, i) => {
    slot.addEventListener('click', () => {
      cursor = i
      edit()
    })
  })
  element('long').onclick = () => enter(1)
  element('short').onclick = () => enter(2)
  if (withRests) element('silence').onclick = () => enter(0)
  element('listen').onclick = original
  element('mine').onclick = () => {
    const filled = written.filter(count => count >= 0)
    listen(filled, 'mine', edit)
  }
  element('checkRhythm').onclick = () => {
    const difference = written.findIndex((value, i) => pattern[i] !== value)
    if (difference < 0) return listen(written, 'checkRhythm', () => {
      if (game !== 7) return grade(true)
      chime()
      status('Muito bem!')
      later(1050, complete)
    })
    listen(written, 'checkRhythm', () => {
      misses++
      if (hints) cursor = difference
      if (hints) slots[difference].classList.add('selected')
      let correction = 'Agora ouve o ritmo do jogo.'
      if (hints && misses >= 2) {
        const count = pattern[difference]
        correction = count ? 'Na caixa marcada, ouve ' + words[count].toLowerCase() + '.' : 'Na caixa marcada, há uma pausa.'
      }
      status(correction)
      later(1000, original)
    })
  }

  function demonstrateStroke(i = 0) {
    if (i === pens.length) {
      status(prompts[6])
      return speak(prompts[6], original)
    }
    const count = [1, 2, 0][i]
    const label = count ? words[count] : 'Pausa. Uma pulsação em silêncio.'
    const button = pens[i]
    status(label)
    button.classList.add('lit')
    speak(label, () => {
      resetAudio()
      playStrokes([count], notes[1])
      later(pulse + 200, () => {
        button.classList.remove('lit')
        if (audioInterrupted()) return requestReplay('demo')
        demonstrateStroke(i + 1)
      })
    })
  }

  element('demo').onclick = () => {
    cancel()
    controls.forEach(button => { button.disabled = true })
    demonstrateStroke()
  }
  controls.forEach(button => { button.disabled = true })
  if (round === 0 && game === 6) speak(prompts[6], original)
  else original()
}

function answer(i = 0) {
  if (!ready) return
  if (i === task.answer) element('answer' + i).classList.add('lit')
  grade(i === task.answer, i)
}

function grade(correct = false, picked = 7) {
  cancel()
  stage.querySelectorAll('button').forEach(node => { node.disabled = true })
  if (correct) {
    round++
    status('Muito bem!')
    stage.querySelectorAll('.progress i')[round - 1].classList.add('won')
    chime()
    later(1050, nextQuestion)
    return
  }
  misses++
  status(game === 3 ? 'Vamos mais devagar…' : 'Ouve outra vez…')
  if (misses === 2 && hints && game !== 3) {
    later(550, demonstrate)
    return
  }
  if ([3, 4, 7, 9].includes(game)) {
    let help = 'Ouve os dois exemplos outra vez.'
    if (game === 3) {
      help = 'Vou tocar mais devagar. Ouve e repete.'
      if (hints && misses >= 2) {
        help = task.beats.every(gap => gap === task.beats[0])
          ? 'Segue os pontos. Mantém o mesmo tempo entre as batidas.'
          : 'Segue os pontos. Espera mais entre os pontos afastados.'
      }
    }
    if (durationOnly) help = 'Ouve quanto tempo dura cada som.'
    if (game === 9) help = 'Ouve quem toca no início e depois fica em silêncio.'
    status(help)
    later(800, () => play())
    return
  }
  let article = 'o '
  if ([5, 9, 14, 15, 22, 23, 25, 28, 34].includes(picked)) article = 'a '
  if (picked === 30 || picked === 31) article = 'os '
  let feedback = 'Escolheste ' + article + names[picked].toLowerCase() + '. Ouve a diferença.'
  if (game === 0) feedback = 'Ouve um som ' + names[picked].toLowerCase() + '.'
  if (game === 1) feedback = picked === 2 ? 'Ouve uma melodia lenta.' : 'Ouve uma melodia rápida.'
  if (game === 8) feedback = 'Ouve o caminho que escolheste.'
  function replayChoice() {
    resetTurn()
    status(feedback)
    const duration = example(picked, task.base, level)
    later(duration + 400, () => {
      if (audioInterrupted()) return requestReplay()
      play()
    })
  }
  element('listen').onclick = replayChoice
  replayChoice()
}

function complete() {
  stage.innerHTML = `
    <h2>Muito bem!</h2>
    <div class="reward ${game < 4 ? 'animal' + game : game >= 7 ? 'adventure animal' + (game - 7) : ''}">
      ${game < 4 || game >= 7 ? '<span class="land"></span>' : game === 5 ? picture(task.answer) : icon(game === 6 ? 'pencil' : 'phones')}
    </div>
    <div class="actions">
      <button class="pill" id="mapAgain">${icon('home')} Mapa</button>
      ${game === 7 ? `<button class="pill" id="trace">${icon('pencil')} Traços</button>` : ''}
      <button class="pill gold" id="again">${icon('repeat')} Jogar outra vez</button>
    </div>`
  if (game === 7) element('trace').onclick = () => {
    if (!task.train) return
    cancel()
    misses = 0
    dictation(task.train[1])
  }
  element('mapAgain').onclick = home
  element('again').onclick = () => start(game, durationOnly || singleMelody)
}

function enableHelp() {
  const button = element('demo')
  const wait = audioRemaining()
  button.toggleAttribute('disabled', !ready || wait > 0)
  if (ready && wait > 0) later(wait + 20, enableHelp)
}

function conduct() {
  const size = level + 2
  const score = Array.from({ length: size }, () => -1)
  let cursor = 0
  let heard = false
  stage.innerHTML = `
    <h2>O maestro</h2>
    <p id="status" role="status">${prompts[game]}</p>
    <div id="scoreLine">${score.map(() => '<button class="slot"></button>').join('')}</div>
    <div class="choices count4" id="musicians">${bandParts.map((_, i) =>
      `<button class="choice" aria-label="${names[i + 4]}">${picture(i + 4)}${names[i + 4]}</button>`).join('')}</div>
    <div class="actions">
      <button class="pill" id="perform">${icon('play')} Ouvir</button>
      <button class="pill gold" id="finish">${icon('check')} Terminar</button>
      <button class="round" id="demo" aria-label="Ouvir a instrução">?</button>
    </div>`
  const slots = element('scoreLine').querySelectorAll('button')
  const musicians = element('musicians').querySelectorAll('button')
  function edit() {
    ready = true
    enableHelp()
    musicians.forEach(button => { button.disabled = cursor === -1 })
    slots.forEach((slot, i) => {
      slot.disabled = false
      slot.classList.toggle('selected', cursor === i)
      slot.classList.remove('lit')
      slot.innerHTML = score[i] < 0 ? String(i + 1) : picture(score[i])
      slot.setAttribute('aria-label', 'Lugar ' + (i + 1) + '. ' + (names[score[i]] ?? 'Vazio'))
    })
    element('perform').toggleAttribute('disabled', score.includes(-1))
    element('finish').toggleAttribute('disabled', !heard)
  }
  slots.forEach((slot, i) => {
    slot.onclick = () => {
      cancel()
      cursor = i
      status('Escolhe um músico para este lugar.')
      edit()
    }
  })
  musicians.forEach((button, i) => {
    button.onclick = () => {
      cancel()
      heard = false
      score[cursor] = i + 4
      cursor = score.indexOf(-1)
      example(i + 4, 0, 0)
      status(cursor === -1 ? 'Toca no botão Ouvir.' : 'Escolhe o próximo músico.')
      edit()
    }
  })
  element('perform').onclick = () => {
    cancel()
    status('A tua música')
    stage.querySelectorAll('button').forEach(button => { button.disabled = true })
    slots.forEach(slot => slot.classList.remove('selected'))
    function playNext(i = 0) {
      const stopped = i > 0 && audioInterrupted()
      if (stopped || i === size) {
        heard = !stopped
        status(heard ? 'Toca num lugar para trocar o músico ou em Terminar.' : replayPrompt)
        edit()
        return
      }
      slots[i].classList.add('lit')
      later(example(score[i], 0, 0), () => {
        slots[i].classList.remove('lit')
        playNext(i + 1)
      })
    }
    playNext()
  }
  element('finish').onclick = () => {
    cancel()
    chime()
    complete()
  }
  element('demo').onclick = () => speak(element('status').textContent ?? '')
  edit()
  speak(prompts[game])
}

function band() {
  const tracks = bandParts.map(() => true)
  const prompt = 'Escolhe os músicos. Depois, toca no botão amarelo.'
  let playing = false
  const tempos = ['Lento', 'Moderado', 'Rápido']
  let speed = 1
  stage.innerHTML = `
    <h2>A minha banda</h2>
    <p id="status" role="status">${prompt}</p>
    <div class="players">${bandParts.map((sample, i) => `
      <button class="animal${i}" aria-label="${sample}" aria-pressed="${tracks[i]}">
        <span class="land"></span>${picture(i + 4)}
      </button>`).join('')}
    </div>
    <div class="actions">
      <button id="tempo" class="pill">${tempos[speed]}</button>
      <button id="go" class="pill gold">${icon('play')} Tocar</button>
      <button class="round" id="demo" aria-label="Ouvir a instrução">?</button>
    </div>`
  const go = element('go')
  function perform() {
    cancel()
    ready = !playing
    enableHelp()
    go.innerHTML = playing ? icon('stop') + ' Parar' : icon('play') + ' Tocar'
    stage.classList.toggle('music', playing)
    if (playing) {
      status(prompt)
      let beat = 0
      let start = 0
      const step = () => {
        const stopped = beat > 0 && audioInterrupted()
        if (stopped || beat === 32) {
          if (stopped) {
            resetAudio()
            status('O som parou. Toca em Tocar para tentar outra vez.')
          }
          playing = false
          ready = true
          enableHelp()
          go.innerHTML = icon('play') + ' Tocar'
          stage.classList.remove('music')
          return
        }
        const next = playStep(tracks, [72, 100, 140][speed], beat, start)
        start = next.time
        beat++
        later(next.wait, step)
      }
      step()
    }
  }
  stage.querySelectorAll('.players button').forEach((b, i) => {
    b.addEventListener('click', () => {
      tracks[i] = !tracks[i]
      b.setAttribute('aria-pressed', String(tracks[i]))
      go.toggleAttribute('disabled', !tracks.some(Boolean))
      status(go.hasAttribute('disabled') ? 'Escolhe pelo menos um músico.' : prompt)
      if (go.hasAttribute('disabled')) playing = false
      if (!playing) perform()
      if (!playing && tracks[i]) {
        example(i + 4, 0, 0)
        enableHelp()
      }
    })
  })
  element('tempo').onclick = () => {
    speed = (speed + 1) % tempos.length
    element('tempo').textContent = tempos[speed]
  }
  go.onclick = () => {
    playing = !playing
    perform()
  }
  element('demo').onclick = () => speak(element('status').textContent ?? '')
  ready = true
  speak(prompt)
}

showVoice()
home()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
