import { binaryOrder, inTime, pulseBeat, playPulse, audioTime, playKeys, games, names, rests, bandParts, pairFor, order, question, matches, prepare, resetAudio, audioRemaining, audioInterrupted, comparison, example, comparePair, compareRhythms, listenToBand, playBeats, drum, chime, playStep, rhythms, dictations, playStrokes, pulse } from './music.js'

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
const previous = element('previous')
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
  'Escolhe os músicos pela ordem em que vão tocar.',
  'O segundo som é mais curto ou mais longo?',
  'Ouve as notas e toca nas teclas pela mesma ordem.',
  'O segundo som é mais forte ou mais fraco?',
  'Ouve o canto. É uma voz ou são várias?',
  'Ouve quatro batidas. Quando o tambor ficar verde, toca ao mesmo tempo.'
]
const levelValues = ['0', '1', '2']
let generalLevel = read('level', '', levelValues)
const durationIndex = 11
const answerDuringSound = [0, 2, 5, 13, 14]
const adjustments = games.slice(0, durationIndex).map((_, i) => read('level' + i, 'auto', [...levelValues, 'auto']))
if (!generalLevel) {
  // Antes do nível geral, Guardar gravava um nível para todos os jogos.
  generalLevel = adjustments.every(value => value === adjustments[0]) && adjustments[0] !== 'auto' ? adjustments[0] : '1'
  adjustments.forEach((value, i) => {
    if (value === generalLevel) adjustments[i] = 'auto'
  })
}
for (let i = durationIndex; i < games.length; i++) {
  adjustments.push(read('level' + i, i === durationIndex ? adjustments[4] : 'auto', [...levelValues, 'auto']))
}
let automatic = read('auto', '1', ['0', '1']) === '1'
const levels = ['Fácil', 'Médio', 'Difícil']
const skills = [...games, 'Uma melodia']
skills[1] = 'Duas melodias'
skills[4] = 'Iguais ou diferentes?'
let skill = 0
/** @type {number[][]} */
const recent = skills.map((_, i) =>
  read('recent.' + i, '', ['0', '1', '00', '01', '10', '11']).split('').map(Number))

let level = 1
let voice = read('voice', '1', ['0', '1']) === '1'
let hints = read('hints', '1', ['0', '1']) === '1'
let length = Number(read('length', '5', ['3', '5', '7']))
const maps = [[0, 1, 2, 4, 5, 9], [3, 6, 7, 8, 10, 16], [12, 13, 14, 15]]
const islands = ['pitch', 'speed', 'instruments', 'rhythm', 'ear', 'animals', 'write', 'train', 'path', 'missing', 'maestro', '', 'memory', 'dynamics', 'voices', 'beat', 'concert']
const artwork = [
  'animal0', 'animal1', 'animal2', 'animal3',
  'escuta animal0', 'escuta animal1', 'ritmos animal0',
  'adventure animal0', 'adventure animal1', 'adventure animal2', 'adventure animal3', '',
  'ritmos animal1', 'escuta animal2', 'escuta animal3', 'ritmos animal2', 'ritmos animal3'
]
let page = 0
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

function results(i = 0, difficulty = 0) {
  try {
    const value = localStorage.getItem('ilha.progress.' + i + '.' + difficulty)
    if (value && /^[01]{1,10}$/.test(value)) return value
  } catch {}
  return ''
}

function difficultyFor(i = 0) {
  const adjustment = adjustments[i === games.length ? 1 : i]
  if (adjustment !== 'auto') return Number(adjustment)
  if (!automatic) return Number(generalLevel)
  return Math.max(Number(generalLevel), Number(read('earned.' + i, '0', levelValues)))
}

function record(correct = false) {
  if (misses) return
  const last = (results(skill, level) + Number(correct)).slice(-10)
  save('progress.' + skill + '.' + level, last)
  if (!automatic || adjustments[game === 4 && durationOnly ? durationIndex : game] !== 'auto') return
  if (level < 2 && last.length === 10 && last.replaceAll('0', '').length >= 8) save('earned.' + skill, String(level + 1))
}

function showResults() {
  const rows = skills.map((name, i) => {
    const scores = levels.map((label, n) => {
      const last = results(i, n)
      if (!last) return ''
      const hits = last.replaceAll('0', '').length
      const feedback = last.length < 10 ? 'A explorar' : hits >= 8 ? 'Consolidado' : 'A praticar'
      return `<div>${label} · ${hits}/${last.length} · ${feedback}</div>`
    }).join('')
    return scores ? `<section><b>${name}</b>${scores}<small>Próxima ronda · ${levels[difficultyFor(i)]}</small></section>` : ''
  }).join('')
  element('results').innerHTML = rows || '<p>Ainda não há respostas neste dispositivo.</p>'
  element('erase').hidden = !rows
}

element('erase').onclick = () => {
  if (!confirm('Apagar os resultados e os níveis conquistados neste dispositivo? As definições ficam guardadas.')) return
  try {
    skills.forEach((_, i) => {
      levels.forEach((_, n) => localStorage.removeItem('ilha.progress.' + i + '.' + n))
      localStorage.removeItem('ilha.earned.' + i)
      localStorage.removeItem('ilha.recent.' + i)
      recent[i] = []
    })
    showResults()
  } catch {
    element('results').textContent = 'Não foi possível apagar o progresso.'
  }
}

function icon(id = '') {
  return `<svg aria-hidden="true"><use href="#${id}"/></svg>`
}

function picture(i = 0) {
  if (i === 36 || i === 37) return `<span class="volume ${i === 36 ? 'soft' : ''}">${icon('voice')}</span>`
  if (i === 38 || i === 39) return `<span class="singers">${'<i></i>'.repeat(i === 38 ? 1 : 3)}</span>`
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
  previous.toggleAttribute('disabled', page === 0)
  more.toggleAttribute('disabled', page === maps.length - 1)
  const dots = element('dots')
  dots.innerHTML = maps.map((_, i) => `<i class="${i === page ? 'here' : ''}"></i>`).join('')
  dots.setAttribute('aria-label', 'Mapa ' + (page + 1) + ' de ' + maps.length)
  const grid = element('islands')
  grid.replaceChildren()
  grid.classList.toggle('four', maps[page].length === 4)
  for (const i of maps[page]) {
    const button = document.createElement('button')
    button.id = islands[i]
    button.className = 'island ' + artwork[i]
    button.innerHTML = `<span class="land"></span><span class="tag">${games[i] ?? 'A minha banda'}</span>`
    button.onclick = i === 1 ? chooseTempo : i === 4 ? chooseListening : () => start(i)
    grid.append(button)
  }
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

previous.onclick = () => {
  page--
  home()
}
more.onclick = () => {
  page++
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
  if (dx > 0) previous.click()
  else more.click()
}, { passive: false })

back.onclick = home
settings.onclick = () => {
  cacheStatus.hidden = true
  const general = element('level')
  if (general instanceof HTMLSelectElement) general.value = generalLevel
  element('adjust').removeAttribute('open')
  element('history').removeAttribute('open')
  const auto = element('auto')
  if (auto instanceof HTMLInputElement) auto.checked = automatic
  showResults()
  const labels = [...games]
  labels[4] = 'Iguais ou diferentes?'
  const order = maps.flat().filter(i => i !== games.length)
  order.splice(order.indexOf(4) + 1, 0, durationIndex)
  element('levels').innerHTML = order.map(i =>
    `<label>${labels[i]}<select id="level${i}">
      <option value="auto">Geral</option>
      ${levels.map((name, j) =>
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
  const auto = element('auto')
  if (auto instanceof HTMLInputElement) automatic = auto.checked
  save('auto', automatic ? '1' : '0')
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
  skill = durationOnly ? durationIndex : singleMelody ? games.length : i
  level = i === games.length ? Number(generalLevel) : difficultyFor(skill)
  round = 0
  let size = 2
  if ([2, 5, 8, 9].includes(i)) size = level + 2
  if (i === 3) size = rhythms[level].length
  if (i === 6) size = dictations[level].length
  if (i === 3 || i === 6) sequence = order(size, Math.max(size, length)).slice(0, length)
  else if (size === 2 && i !== games.length) sequence = binaryOrder(length, recent[skill])
  else sequence = order(size, length)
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
  if (durationOnly) return prompts[durationIndex]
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
  if (game === 12) return memory()
  if (game === 15) return followPulse()
  if (game === 5) group = sourceGroups[round]
  if (game === 6) {
    const pauses = rests[level]
    if (pauses.length && round % 2) return dictation(pauses[(group + Math.floor(round / 2)) % pauses.length])
    return dictation(dictations[level][sequence[round]])
  }
  task = question(game, level, round, sequence[round], group, durationOnly, availableSounds)
  if (task.choices.length === 2) {
    recent[skill] = [...recent[skill].slice(-1), sequence[round]]
    save('recent.' + skill, recent[skill].join(''))
  }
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
    task.choices.forEach(i => {
      const button = element('answer' + i)
      let pressed = -1
      button.onpointerdown = () => { pressed = ready ? generation : -1 }
      button.onclick = event => {
        if (event.detail && answerDuringSound.includes(game) && pressed !== generation) return
        answer(i)
      }
    })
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
  stage.querySelector('.feedback')?.remove()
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
      function advance() {
        if (audioInterrupted()) {
          button.classList.remove('rise', 'fall')
          return requestReplay('demo')
        }
        const remaining = audioRemaining()
        if (remaining > 0) return later(remaining + 25, advance)
        button.classList.remove('lit', 'rise', 'fall')
        show(n + 1)
      }
      later(ms + 120, advance)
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
      const twoSounds = game === 0 || game === 13
      const playSound = twoSounds || (game === 1 && !singleMelody) ? comparison : example
      const delay = playSound(task.answer, task.base, level)
      if (!answerDuringSound.includes(game)) return later(delay, invite)
      const onset = audioTime() + (twoSounds ? delay : 0)
      const deadline = performance.now() + delay
      function waitForSound() {
        if (audioInterrupted()) {
          if (performance.now() >= deadline) return requestReplay()
          return later(20, waitForSound)
        }
        const wait = onset - audioTime()
        if (wait >= 0) return later(wait + 5, waitForSound)
        invite()
      }
      waitForSound()
    }
  }
  if (explain) speak(mixed ? prompt + ' São iguais ou diferentes?' : prompt, listen)
  else listen()
}

function requestReplay(id = 'listen') {
  cancel()
  stage.querySelectorAll('.lit, #pad.active').forEach(node => node.classList.remove('lit', 'active'))
  stage.querySelectorAll('button').forEach(button => { button.disabled = button.id !== id })
  element('listen').classList.remove('playing')
  const button = element(id)
  button.classList.add('hint')
  const label = id === 'demo' ? 'no ponto de interrogação' : 'em ' + button.textContent?.trim()
  const help = 'O som parou. Toca ' + label + ' para repetir.'
  status(help)
}

function enableReplay() {
  if (audioInterrupted()) return requestReplay()
  const wait = audioRemaining()
  if (wait > 0) return later(wait + 20, enableReplay)
  element('listen').classList.remove('playing')
  element('listen').removeAttribute('disabled')
  element('demo').removeAttribute('disabled')
}

function invite() {
  if (answerDuringSound.includes(game)) {
    stage.querySelectorAll('.choices button').forEach(button => button.removeAttribute('disabled'))
    later(audioRemaining() + 20, enableReplay)
  } else {
    if (audioInterrupted()) return requestReplay()
    element('listen').classList.remove('playing')
    stage.querySelectorAll('button').forEach(node => { node.disabled = false })
  }
  ready = true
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
      if (game === 6) record(false)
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
  const correct = i === task.answer
  const button = element('answer' + i)
  if (answerDuringSound.includes(game)) {
    if (element('listen').hasAttribute('disabled') && audioInterrupted()) return requestReplay()
    button.insertAdjacentHTML('beforeend', `<span aria-hidden="true" class="feedback">${icon(correct ? 'check' : 'repeat')}</span>`)
  }
  if (correct) button.classList.add('lit')
  grade(correct, i)
}

function grade(correct = false, picked = 7) {
  cancel()
  stage.querySelectorAll('button').forEach(node => { node.disabled = true })
  record(correct)
  if (correct) {
    round++
    status('Muito bem!')
    stage.querySelectorAll('.progress i')[round - 1].classList.add('won')
    chime()
    later(1050, nextQuestion)
    return
  }
  misses++
  if (answerDuringSound.includes(game)) {
    status('Tenta outra vez.')
    later(550, () => play())
    return
  }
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
  const feedback = game === 8 ? 'Ouve o caminho que escolheste.'
    : picked === 2 ? 'Ouve uma melodia lenta.' : 'Ouve uma melodia rápida.'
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
    <div class="reward ${artwork[game]}"><span class="land"></span></div>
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

function memory() {
  const size = level + 2
  const keys = order(size, size)
  if (level && Math.random() < .5) keys[size - 1] = keys[0]
  const labels = ['Sol grave', 'Dó central', 'Sol agudo', 'Dó agudo']
  let cursor = 0
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[game]}</h2>
    <p id="status" role="status">${instruction()}</p>
    <div class="beats">${keys.map(() => '<i></i>').join('')}</div>
    <div id="keys">${keys.map((_, i) =>
      `<button aria-label="${labels[i]}" class="choice key">${icon('note')}</button>`).join('')}</div>
    <div class="actions">
      <button id="listen" class="pill gold">${icon('repeat')} Ouvir outra vez</button>
      <button id="demo" class="round" aria-label="Mostrar as notas">?</button>
    </div>`
  const keyboard = element('keys').querySelectorAll('button')
  const dots = stage.querySelectorAll('.beats i')
  function listen(explain = false, show = false) {
    resetTurn()
    cursor = 0
    status(instruction())
    function begin() {
      status('Ouve…')
      playKeys(keys)
      keys.forEach((key, i) => {
        later(25 + i * 650, () => {
          dots[i].classList.add('lit')
          if (show || level === 0 || (hints && misses > 0) || i === 0 && level === 1) keyboard[key].classList.add('lit')
        })
        later(580 + i * 650, () => keyboard[key].classList.remove('lit'))
      })
      later(keys.length * 650, () => {
        if (audioInterrupted()) return requestReplay()
        dots.forEach(dot => dot.classList.remove('lit'))
        element('listen').classList.remove('playing')
        stage.querySelectorAll('button').forEach(button => { button.disabled = false })
        ready = true
        status('Agora toca as notas.')
      })
    }
    if (explain) speak(instruction(), begin)
    else begin()
  }
  keyboard.forEach((button, i) => {
    button.onclick = () => {
      if (!ready) return
      if (audioInterrupted()) return requestReplay()
      playKeys([i])
      button.classList.add('lit')
      later(320, () => button.classList.remove('lit'))
      const correct = keys[cursor] === i
      if (correct) dots[cursor++].classList.add('lit')
      if (correct && cursor < keys.length) return
      ready = false
      stage.querySelectorAll('button').forEach(node => { node.disabled = true })
      later(620, () => {
        if (audioInterrupted()) return requestReplay()
        if (correct) return grade(true)
        record(false)
        misses++
        status('Ouve outra vez…')
        later(450, listen)
      })
    }
  })
  element('listen').onclick = () => listen()
  element('demo').onclick = () => listen(true, true)
  listen(round === 0)
}

function followPulse() {
  const gap = [[850, 800], [750, 650], [600, 520]][level][sequence[round]]
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[game]}</h2>
    <p id="status" role="status">${instruction()}</p>
    <div class="choices count0" id="pulse">
      <button id="pad" aria-label="Tambor">${picture(7)}</button>
      <div id="lights" aria-hidden="true">${('<i>' + icon('check') + '</i>').repeat(8)}</div>
    </div>
    <div class="actions">
      <button id="listen" class="pill gold">${icon('repeat')} Ouvir outra vez</button>
      <button id="demo" class="round" aria-label="Ouvir a instrução">?</button>
    </div>`
  const pad = element('pad')
  const lights = stage.querySelectorAll('#lights i')
  let start = 0
  function listen(explain = false) {
    resetTurn()
    pad.classList.remove('active', 'finished', 'playingBeat', 'guide')
    lights.forEach(light => light.classList.remove('hit'))
    status('Ouve quatro batidas…')
    function begin() {
      start = playPulse(gap) + 4 * gap
      const current = generation
      let lastBeat = -5
      function draw() {
        if (generation !== current) return
        if (audioInterrupted()) {
          pad.classList.remove('playingBeat', 'guide')
          return requestReplay()
        }
        const time = audioTime() - start
        if (time >= 7.6 * gap) return finish()
        const beat = Math.floor(time / gap)
        const phase = time / gap - beat
        if (!ready && pulseBeat(time, gap, level) >= 0) {
          ready = true
          pad.removeAttribute('disabled')
        }
        const guide = beat < 0 || hints || level === 0
        if (beat !== lastBeat) {
          lastBeat = beat
          pad.classList.toggle('guide', guide)
          if (beat === -1) status('Prepara-te…')
          if (beat === 0) {
            pad.classList.add('active')
            status('Toca ao mesmo tempo!')
          }
          const index = beat < 0 ? beat + 4 : beat
          lights.forEach((light, i) => light.classList.toggle('lit', guide && i === index))
        }
        pad.classList.toggle('playingBeat', guide && phase < .22)
        if (guide) pad.style.setProperty('--ring', String(1 + .21 * (1 - phase)))
        requestAnimationFrame(draw)
      }
      later(100, draw)
    }
    if (explain) speak(instruction(), begin)
    else begin()
  }
  function finish() {
    pad.classList.remove('active', 'playingBeat', 'guide')
    pad.classList.add('finished')
    lights.forEach(light => light.classList.remove('lit'))
    if (inTime(taps, gap, level)) return grade(true)
    if (taps.length) {
      record(false)
      misses++
    }
    ready = false
    pad.toggleAttribute('disabled', true)
    element('listen').classList.remove('playing')
    element('listen').classList.add('hint')
    element('listen').removeAttribute('disabled')
    element('demo').removeAttribute('disabled')
    status(taps.length > 8 ? 'Toca uma vez por batida.' : 'Ouve e tenta outra vez!')
  }
  function strike() {
    if (!ready || audioInterrupted()) return
    const time = audioTime() - start
    if (time - taps[taps.length - 1] < 110) return
    taps.push(time)
    const beat = pulseBeat(time, gap, level)
    if (beat >= 0) lights[beat].classList.add('hit')
    drum(1)
    pad.classList.add('lit')
    later(140, () => pad.classList.remove('lit'))
  }
  pad.onpointerdown = event => {
    if (event.isPrimary && event.button === 0) strike()
  }
  pad.onclick = event => { if (!event.detail) strike() }
  element('listen').onclick = () => listen()
  element('demo').onclick = () => listen(true)
  listen(round === 0)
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
  let tune = 0
  stage.innerHTML = `
    <h2>A minha banda</h2>
    <p id="status" role="status">${prompt}</p>
    <div class="players">${bandParts.map((sample, i) => `
      <button class="animal${i}" aria-label="${sample}" aria-pressed="${tracks[i]}">
        <span class="land"></span>${picture(i + 4)}
      </button>`).join('')}
    </div>
    <div class="actions">
      <button id="tune" class="pill">Melodia 1</button>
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
        const next = playStep(tracks, [72, 100, 140][speed], beat, start, tune)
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
  element('tune').onclick = () => {
    tune = (tune + 1) % 3
    element('tune').textContent = 'Melodia ' + (tune + 1)
    if (playing) {
      playing = false
      perform()
    }
  }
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
