import { binaryOrder, inTime, pulseBeat, pulseHit, playPulse, audioTime, playKeys, playScore, games, names, rests, bandParts, pairFor, order, question, matches, prepare, resetAudio, audioRemaining, audioInterrupted, comparison, example, comparePair, compareRhythms, listenToBand, playBeats, drum, chime, noteGap, rhythms, dictations, playStrokes, pulse } from './music.js'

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
  'Escolhe um músico ou uma pausa. Junta outro músico por baixo.',
  'O segundo som é mais curto ou mais longo?',
  'Ouve as notas e toca nas teclas pela mesma ordem.',
  'O segundo som é mais forte ou mais fraco?',
  'Ouve o canto. É uma voz ou são várias?',
  'Ouve quatro batidas. Quando vires o verde, começa na batida seguinte.'
]
const levels = ['Fácil', 'Médio', 'Difícil', 'Avançado']
const levelValues = levels.map((_, i) => String(i))
let generalLevel = read('level', '', levelValues)
const durationIndex = 11
const challenge = 16
const challengeTitle = 'Desafio musical'
const earPrompts = ['Ouve as notas.', 'Ouve os sons curtos e longos.', 'Ouve a altura e a duração.']
const listening = ['Altura', 'Duração', 'Altura e duração']
// O registo 16 pertence ao antigo exercício de andamento.
const earSkills = [17, 18, 19]
const drawing = 20
const skills = [...games, '', ...listening, 'Caminho da melodia · Desenho']
skills[4] = 'Iguais ou diferentes? (anterior)'
const answerDuringSound = [0, 2, 5, 13, 14]
const adjustments = games.slice(0, durationIndex).map((_, i) => read('level' + i, 'auto', [...levelValues, 'auto']))
if (!generalLevel) {
  // Antes do nível geral, Guardar gravava um nível para todos os jogos.
  generalLevel = adjustments.every(value => value === adjustments[0]) && adjustments[0] !== 'auto' ? adjustments[0] : '1'
  adjustments.forEach((value, i) => {
    if (value === generalLevel) adjustments[i] = 'auto'
  })
}
for (let i = durationIndex; i < drawing; i++) {
  adjustments.push(read('level' + i, i === durationIndex || earSkills.includes(i) ? adjustments[4] : 'auto', [...levelValues, 'auto']))
}
let automatic = read('auto', '1', ['0', '1']) === '1'
let skill = 0
/** @type {number[][]} */
const recent = skills.map((_, i) => i === challenge ? [] :
  read('recent.' + i, '', ['0', '1', '00', '01', '10', '11']).split('').map(Number))

let level = 1
let voice = read('voice', '1', ['0', '1']) === '1'
let hints = read('hints', '1', ['0', '1']) === '1'
let roundLength = Number(read('length', '5', ['3', '5', '7']))
const maps = [[0, 1, 2, 4, 5, 9], [3, 6, 7, 8, 10, challenge], [12, 13, 14, 15]]
const islands = ['pitch', 'speed', 'instruments', 'rhythm', 'ear', 'animals', 'write', 'train', 'path', 'missing', 'maestro', '', 'memory', 'dynamics', 'voices', 'beat', 'challenge']
const artwork = [
  'animal0', 'animal1', 'animal2', 'animal3',
  'escuta animal0', 'escuta animal1', 'ritmos animal0',
  'adventure animal0', 'adventure animal1', 'adventure animal2', 'adventure animal3', '',
  'ritmos animal1', 'escuta animal2', 'escuta animal3', 'ritmos animal2', 'ritmos animal3'
]
let page = 0
let durationOnly = false
let exercise = 0
let mode = 0
/** @type {number[]} */
let earLevels = []
/** @type {{pair: number[][][], notes: string[], correct: boolean}[]} */
const responses = []
/** @type {string[][]} */
let timbres = []
/** @type {string[]} */
let notes
/** @type {number[]} */
let sourceGroups = []
/** @type {number[]} */
let variations = []
/** @type {number[][]} */
let patterns = []
/** @type {Set<string>} */
const heard = new Set()
/** @type {number[]} */
let availableSounds = []
let game = 0
let round = 0
let group = 0
/** @type {number[]} */
let sequence = []
let task = question(0, 1, 0, 0)
let misses = 0
let recorded = false
let memoryCheck = false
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
  const adjustment = adjustments[i]
  if (adjustment !== 'auto') return Number(adjustment)
  if (!automatic) return Number(generalLevel)
  return Math.max(Number(generalLevel), Number(read('earned.' + i, '0', levelValues)))
}

function twoChoices(i = 0, difficulty = 0) {
  return [0, 1, 7, durationIndex, 13, 14, ...earSkills].includes(i) ||
    (difficulty === 0 && [2, 5, 8, 9].includes(i))
}

function blockPosition(i = 0, difficulty = 0, count = 0) {
  const value = read('block.' + i + '.' + difficulty, String(count % 10), '0123456789'.split(''))
  return Number(value)
}

function record(correct = false) {
  if (recorded) return
  recorded = true
  const history = skill === 8 && level > 0 ? drawing : skill
  const previous = results(history, level)
  const last = (previous + Number(correct)).slice(-10)
  save('progress.' + history + '.' + level, last)
  const binary = twoChoices(skill, level)
  if (binary) {
    const position = (blockPosition(skill, level, previous.length) + 1) % 10
    save('block.' + skill + '.' + level, String(position))
    if (position) return
  }
  if (!automatic || adjustments[skill] !== 'auto' || level === levels.length - 1) return
  if (skill === 12 && (!memoryCheck || !correct)) return
  const goal = binary ? 9 : 8
  if (last.length === 10 && last.replaceAll('0', '').length >= goal) save('earned.' + skill, String(level + 1))
}

function showResults() {
  const rows = skills.map((name, i) => {
    const scores = levels.map((label, n) => {
      const last = results(i, n)
      if (!last) return ''
      const hits = last.replaceAll('0', '').length
      const binary = twoChoices(i, n)
      const position = binary ? blockPosition(i, n, last.length) : 0
      let feedback = last.length < 10 ? 'A explorar' : hits >= (binary ? 9 : 8) ? 'Consolidado' : 'A praticar'
      if (position) feedback = `Bloco atual · ${position}/10 perguntas`
      if (i === 12 && n < 3 && last.length === 10 && hits >= 8 && difficultyFor(i) === n && automatic && adjustments[i] === 'auto') {
        feedback = 'Falta confirmar sem luzes'
      }
      return `<div>${label} · ${hits}/${last.length} · ${feedback}</div>`
    }).join('')
    if (!name || !scores) return ''
    const next = i === 4 || (i === 8 && difficultyFor(8) > 0) ? '' : `<small>Próxima ronda · ${levels[difficultyFor(i === drawing ? 8 : i)]}</small>`
    return `<section><b>${i === 8 ? name + ' · Escolha' : name}</b>${scores}${next}</section>`
  }).join('')
  element('results').innerHTML = rows || '<p>Ainda não há respostas neste dispositivo.</p>'
  let hasProgress = !!rows
  try {
    hasProgress ||= Object.keys(localStorage).some(key => /^ilha\.(progress|earned|recent|block)\./.test(key))
  } catch {}
  element('erase').hidden = !hasProgress
}

element('erase').onclick = () => {
  if (!confirm('Apagar os resultados e os níveis conquistados neste dispositivo? As definições ficam guardadas.')) return
  try {
    for (const i of skills.keys()) {
      levels.forEach((_, n) => {
        localStorage.removeItem('ilha.progress.' + i + '.' + n)
        localStorage.removeItem('ilha.block.' + i + '.' + n)
      })
      localStorage.removeItem('ilha.earned.' + i)
      localStorage.removeItem('ilha.recent.' + i)
      recent[i] = []
    }
    element('levels').querySelectorAll('option[value="auto"]').forEach(option => { option.textContent = 'Geral' })
    showResults()
  } catch {
    element('results').textContent = 'Não foi possível apagar o progresso.'
  }
}

function icon(id = '') {
  return `<svg aria-hidden="true"><use href="#${id}"/></svg>`
}

function picture(i = 0) {
  if (i >= 40) return `<span class="picture orchestra" style="--x:${i % 4 * 100 / 3}%;--y:${i >= 44 ? 100 : 0}%"></span>`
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
  back.onclick = home
  cancel()
  map.hidden = false
  stage.hidden = true
  stage.replaceChildren()
  responses.length = 0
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
    button.innerHTML = `<span class="land"></span><span class="tag">${games[i] ?? challengeTitle}</span>`
    button.onclick = i === 4 ? chooseListening : () => start(i)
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
    cacheStatus.textContent = cacheCleared ? 'Cache limpa. Toca em Guardar para atualizar o jogo.' : 'Não foi possível atualizar todos os ficheiros. Tenta outra vez com internet.'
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

settings.onclick = () => {
  cacheStatus.hidden = true
  const general = element('level')
  if (general instanceof HTMLSelectElement) general.value = generalLevel
  element('adjust').removeAttribute('open')
  element('history').removeAttribute('open')
  const auto = element('auto')
  if (auto instanceof HTMLInputElement) auto.checked = automatic
  showResults()
  const order = maps.flat().filter(i => i !== challenge)
  order.splice(order.indexOf(4), 1, ...earSkills, durationIndex)
  element('levels').innerHTML = order.map(i =>
    `<label>${skills[i]}<select id="level${i}">
      <option value="auto">Geral${adjustments[i] === 'auto' && difficultyFor(i) > Number(generalLevel) ? ' · ' + levels[difficultyFor(i)] : ''}</option>
      ${levels.map((name, j) =>
        `<option value="${j}" ${adjustments[i] === String(j) ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`
  ).join('')
  const rounds = element('length')
  const tips = element('hints')
  if (rounds instanceof HTMLSelectElement) rounds.value = String(roundLength)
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
    if (i === 4 || i === challenge) return
    const select = element('level' + i)
    if (select instanceof HTMLSelectElement) {
      adjustments[i] = select.value
      save('level' + i, select.value)
    }
  })
  const rounds = element('length')
  const tips = element('hints')
  if (rounds instanceof HTMLSelectElement) roundLength = Number(rounds.value)
  if (tips instanceof HTMLInputElement) hints = tips.checked
  save('length', String(roundLength))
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
  try { window.speechSynthesis?.cancel() } catch {}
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
  if (!voice) return next()
  if (finishSpeech) return
  const current = generation
  function finish() {
    if (finishSpeech !== finish) return
    finishSpeech = null
    if (generation !== current) return
    next()
  }
  finishSpeech = finish
  try {
    if (!window.speechSynthesis) return finish()
    const utterance = new SpeechSynthesisUtterance(words)
    utterance.lang = 'pt-PT'
    utterance.rate = .94
    const portuguese = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-') === 'pt-PT' && v.localService)
    const local = portuguese.find(v => /premium|enhanced|melhorada/i.test(v.name)) ?? portuguese[0]
    if (local) utterance.voice = local
    utterance.onend = utterance.onerror = finish
    let started = false
    utterance.onstart = () => { started = true }
    later(1000, () => {
      if (!started && finishSpeech === finish && !speechSynthesis.speaking) stopSpeech()
    })
    later(5500, () => {
      if (finishSpeech === finish) stopSpeech()
    })
    speechSynthesis.speak(utterance)
  } catch {
    finish()
  }
}

function openGame() {
  cancel()
  map.hidden = true
  stage.hidden = false
  refresh.hidden = settings.hidden = true
  back.hidden = false
}

async function start(i = 0, selected = i, length = roundLength) {
  openGame()
  game = i
  exercise = selected
  durationOnly = selected === durationIndex
  skill = selected
  responses.length = 0
  earLevels = earSkills.map(id => difficultyFor(id))
  if (i === challenge) level = Number(generalLevel)
  else if (selected === 4) level = Math.max(...earLevels)
  else level = difficultyFor(selected)
  round = 0
  heard.clear()
  let size = 2
  if ([2, 5, 8, 9].includes(i)) size = Math.min(4, level + 2)
  if (i === 3) size = rhythms[level].length
  if (i === 6) size = dictations[level].length
  if (i === 12) {
    patterns = [[]]
    for (let key = level + 1; key >= 0; key--) {
      patterns = patterns.flatMap(keys => Array.from({ length: keys.length + 1 },
        (_, pos) => [...keys.slice(0, pos), key, ...keys.slice(pos)]))
    }
    patterns = patterns.flatMap(keys => [keys, [...keys.slice(0, -1), keys[0]]])
    const size = patterns.length
    if (level) {
      for (const keys of patterns.filter((_, n) => n % 2 === 0)) {
        for (let pos = 0; pos <= level; pos++) {
          patterns.push([...keys.slice(0, pos + 1), ...keys.slice(pos, -1)])
        }
      }
    }
    const codes = patterns.map(keys => keys.join(''))
    const last = codes.indexOf(read('recent.' + i, '', codes))
    sequence = order(size, length, last)
    if (level) {
      const repeats = order(patterns.length - size, length, last - size)
      const kinds = order(3, length)
      sequence = sequence.map((index, n) => kinds[n] === 0 ? size + repeats[n] : index)
    }
  } else if (i === 8 && level > 0) {
    patterns = [[1]]
    for (let step = 0; step < (level === 1 ? 3 : 4); step++) {
      patterns = patterns.flatMap(keys => [0, 1, 2]
        .filter(key => Math.abs(key - keys[keys.length - 1]) <= 1)
        .map(key => [...keys, key]))
    }
    patterns = patterns.filter(keys => keys.some(key => key !== 1))
    sequence = order(patterns.length, length)
  } else if (i === 15) {
    sequence = order(3, length, recent[i][0])
    variations = order(3, length, recent[i][1])
  } else if (i === 3 || i === 6) sequence = order(size, length)
  else if (i === challenge) sequence = binaryOrder(8, recent[challenge])
  else if (size === 2) sequence = binaryOrder(length, recent[exercise])
  else if (length < size) sequence = order(size, length)
  else {
    // Deixar uma carta de fora evita revelar a última posição por eliminação.
    const positions = order(size, length + 1)
    sequence = order(positions.length, length).map(n => positions[n])
    if (sequence.some((value, n) => value === sequence[n - 1] && (i === 9 || value === sequence[n - 2]))) {
      sequence = positions.slice(0, length)
    }
  }
  if (i === 3 && level === 1) {
    const starter = Math.random() < .5 ? 2 : 3
    sequence = [starter, ...sequence.filter(index => index !== starter)].slice(0, length)
  }
  if (i === 1 || i === 9 || durationOnly) variations = order(7, length)
  let groups = 4
  if (i === 2) groups = 8
  if (i === 6) groups = rests[level].length
  if (i === 7) groups = dictations[level].length
  group = Math.floor(Math.random() * groups)
  if (i === 4 && !durationOnly) mode = selected === 4 ? 0 : earSkills.indexOf(selected)
  const prompt = instruction()
  stage.innerHTML = '<h2>' + (games[i] ?? challengeTitle) + '</h2><p role="status">' + prompt + '</p>'
  const current = generation
  try {
    // O Safari pode ignorar o primeiro pedido de voz depois de uma espera assíncrona.
    const available = await prepare(selected, level, durationOnly || selected === earSkills[1],
      voice ? () => new Promise(resolve => speak(prompt, resolve)) : undefined)
    if (current !== generation) return
    const instruments = available.timbres
    const sounds = order(instruments.length, sequence.length)
    if (i === 6) {
      // As perguntas com e sem pausa variam de instrumento de forma independente.
      const pauses = order(instruments.length, Math.floor(length / 2))
      timbres = sequence.map((_, n) => instruments[(n % 2 ? pauses : sounds)[Math.floor(n / 2)]])
    } else {
      timbres = sounds.map((index, n) => instruments[selected === 4 && !earLevels[n % 3] ? 0 : index])
    }
    if (i === 2) group = available.groups[Math.floor(Math.random() * available.groups.length)]
    if (i === 15) {
      const last = available.pool.indexOf(recent[i][2])
      availableSounds = order(available.pool.length, length, last).map(index => available.pool[index])
    }
    if (i === 9) {
      availableSounds = available.pool
      sourceGroups = order(available.pool.length, length)
    }
    if (i === 5) {
      availableSounds = available.pool
      const starts = available.groups
      sourceGroups = order(starts.length, starts.length).map(index => starts[index])
    }
  } catch {
    if (current !== generation) return
    cancel()
    stage.innerHTML = `<h2>Não consegui abrir os sons.</h2><button class="pill" id="retry">${icon('repeat')} Tentar de novo</button>`
    element('retry').onclick = () => start(i, selected, length)
    return
  }
  if (i === 10) conduct()
  else nextQuestion()
}

function chooseListening() {
  openGame()
  stage.innerHTML = `
    <h2>Ouvido musical</h2>
    <p id="status">O que queres treinar?</p>
    <div id="listening">
      <button class="choice" id="height">${picture(18)}Altura</button>
      <button class="choice" id="lengths"><span class="durations">${picture(26)}${picture(27)}</span>Duração</button>
      <button class="choice" id="combined"><span class="durations diagonal">${picture(26)}${picture(27)}</span>Altura e duração</button>
      <button class="choice" id="mixed">${picture(17)}Treino misto</button>
    </div>
    <button class="pill gold" id="duration">${icon('note')} Curto ou longo?</button>`
  element('listening').querySelectorAll('button').forEach((button, i) => {
    button.onclick = () => start(4, earSkills[i] ?? 4)
  })
  element('duration').onclick = () => start(4, durationIndex)
}

function joinsBand() {
  return game === 9 && level >= 2 && round % 2 === 1
}

function instruction() {
  if (game === 9 && level >= 2 && round === 0) return 'Ouve a banda. Que instrumento saiu ou entrou?'
  if (joinsBand()) return 'Que instrumento entrou?'
  if (durationOnly) return prompts[durationIndex]
  if (game === 4) return earPrompts[mode] + ' São iguais ou diferentes?'
  if (game === 8 && level > 0) return 'Ouve as notas. A seguir, escolhe se a melodia sobe, fica ou desce.'
  if (game === challenge) return 'Ouve as notas. São iguais ou diferentes?'
  return prompts[game]
}

function progress() {
  return Array.from({ length: sequence.length }, (_, i) => `<i class="${i < round ? 'won' : ''}"></i>`).join('')
}

function nextQuestion() {
  cancel()
  if (round === sequence.length) return complete()
  misses = 0
  recorded = false
  if ((game === 4 && !durationOnly) || game === challenge) {
    mode = exercise === 4 || game === challenge ? round % 3 : earSkills.indexOf(exercise)
    if (game === 4) {
      skill = earSkills[mode]
      level = earLevels[mode]
    }
  }
  notes = timbres[round]
  if (game === 8 && level > 0) return drawPath()
  if (game === 12) return memory()
  if (game === 15) return followPulse()
  if (game === 6) {
    const pauses = rests[level]
    if (pauses.length && round % 2) return dictation(pauses[(group + Math.floor(round / 2)) % pauses.length])
    return dictation(dictations[level][sequence[round]])
  }
  const index = sequence[round]
  if (game === 5) {
    const next = sourceGroups.findIndex(start => !heard.has(String(availableSounds[(start + index) % availableSounds.length])))
    group = sourceGroups.splice(Math.max(0, next), 1)[0]
    sourceGroups.push(group)
  }
  if (durationOnly) {
    task = question(4, level, variations[round], index, group, true)
  } else if (game === challenge || game === 4) {
    for (let attempt = 0; attempt < 12; attempt++) {
      task = question(4, level, mode, index)
      const phrase = JSON.stringify(task.pair)
      if (!heard.has(phrase)) {
        heard.add(phrase)
        break
      }
    }
  } else {
    let variant = round
    if (game === 1) variant = variations[round]
    if (game === 9) {
      variant = variations[round]
      group = sourceGroups[round]
    }
    if ([0, 2, 8, 13, 14].includes(game)) variant = sequence.slice(0, round).filter(value => value === index).length
    task = question(game, level, variant, index, group, false, availableSounds)
    if (game === 5) heard.add(String(task.answer))
  }
  if (task.choices.length === 2) {
    recent[exercise] = [...recent[exercise].slice(-1), sequence[round]]
    if (game !== challenge) save('recent.' + exercise, recent[exercise].join(''))
  }
  const choices = task.choices.map(i => `<button class="choice" id="answer${i}">${picture(i)}${names[i]}</button>`).join('')
  const beats = [0, ...task.beats].map((gap, i) => `<i style="margin-left:${i ? gap / 400 : 0}em"></i>`).join('')
  const pad = `<button id="pad" aria-label="Tambor">${picture(7)}</button><div class="beats">${beats}</div>`
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${game === challenge ? challengeTitle : joinsBand() ? 'Quem entrou?' : exercise === 4 ? 'Treino misto' : skills[exercise]}</h2>
    <p id="status" role="status">Ouve…</p>
    <div class="choices count${task.choices.length}">${game === 3 ? pad : choices}</div>
    <div class="actions">
      <button id="listen" class="pill gold">${icon('repeat')} Ouvir outra vez</button>
      <button id="demo" class="round" aria-label="${game === 3 || game === challenge ? 'Ouvir a instrução' : 'Ouvir os exemplos'}">?</button>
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
      element('answer' + i).onclick = () => answer(i)
    })
    element('demo').onclick = () => game === challenge ? play(true) : replay(() => demonstrate(true), 'demo')
  }
  play()
}

function status(text = '') {
  element('status').textContent = text
}

// Um toque pode começar com o botão desativado e terminar quando já aceita respostas.
let pressed = -1
stage.addEventListener('pointerdown', event => {
  const button = event.target instanceof Element && event.target.closest('button')
  pressed = button && !button.disabled && event.isPrimary ? generation : -1
}, true)
stage.addEventListener('click', event => {
  if (!event.detail) return
  if (pressed !== generation) event.stopPropagation()
  pressed = -1
}, true)

function resetTurn() {
  cancel()
  taps = []
  stage.querySelector('.feedback')?.remove()
  stage.querySelector('#comparison')?.remove()
  stage.querySelectorAll('.lit').forEach(node => node.classList.remove('lit'))
  stage.querySelector('#listen')?.classList.add('playing')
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
      if (game === 4 && !durationOnly) ms = comparePair(pairFor(mode, level, 1, i === 17), notes) * 2 - 300
      else if (game === 7) ms = compareRhythms([[1, 2], i === 17 ? [2, 1] : [1, 2]], notes[1]) * 2 - 400
      else ms = example(i, game === 2 || game === 9 ? 0 : task.base, level, notes[1])
      if (game === 0) button.classList.add(i === 0 ? 'fall' : 'rise')
      followAudio(audioTime(), elapsed => {
        if (elapsed < ms + 120 || audioRemaining() > 0) return true
        button.classList.remove('lit', 'rise', 'fall')
        show(n + 1)
        return false
      }, 'demo')
    }
    if (explain) speak(names[i], playExample)
    else playExample()
  }
  show()
}

/** @param {number[]} beats @param {() => void} done */
function showRhythm(beats, done) {
  playBeats(beats)
  const times = [40]
  for (const gap of beats) times.push(times[times.length - 1] + gap)
  const dots = stage.querySelectorAll('.beats i')
  followAudio(audioTime(), elapsed => {
    let playing = false
    dots.forEach((dot, i) => {
      const lit = elapsed >= times[i] && elapsed < times[i] + 160
      dot.classList.toggle('lit', lit)
      if (lit) playing = true
    })
    element('pad').classList.toggle('lit', playing)
    if (elapsed < times[times.length - 1] + 430 || audioRemaining() > 0) return true
    done()
    return false
  })
}

function play(explain = false) {
  resetTurn()
  element('listen').onclick = () => replay(play)
  const prompt = instruction()
  status(prompt)
  const listen = () => {
    resetAudio()
    if (game === 3) {
      status('Ouve o ritmo…')
      const beats = task.beats.map(gap => gap * (misses ? 1.16 : 1))
      showRhythm(beats, invite)
    } else if (task.pair || task.train || game === 9) {
      status(durationOnly ? 'Primeiro som…' : 'Primeiro exemplo…')
      if (task.pair) {
        if (hints && misses >= 2) return explainPair(task.pair, notes, invite)
        const start = audioTime() + 30
        const delay = comparePair(task.pair, notes)
        let second = false
        followAudio(start, elapsed => {
          if (!second && elapsed >= delay) {
            second = true
            status(durationOnly ? 'Segundo som…' : 'Segundo exemplo…')
          }
          if (audioRemaining() > 0) return true
          invite()
          return false
        })
        return
      }
      const delay = task.train ? compareRhythms(task.train, notes[1]) : listenToBand(task.choices, task.answer, task.base, level, joinsBand())
      let second = false
      followAudio(audioTime(), elapsed => {
        if (!second && elapsed >= delay) {
          second = true
          status('Segundo exemplo…')
        }
        if (elapsed < delay * 2 - (game === 9 ? 0 : 420) || audioRemaining() > 0) return true
        invite()
        return false
      })
    } else {
      status('Ouve…')
      const twoSounds = game === 0 || game === 13
      const playSound = twoSounds || game === 1 ? comparison : example
      const delay = playSound(task.answer, task.base, level, notes[1])
      const early = answerDuringSound.includes(game)
      const wait = early && !twoSounds ? 0 : delay
      followAudio(audioTime(), elapsed => {
        if (elapsed <= wait || (!early && audioRemaining() > 0)) return true
        invite()
        return false
      })
    }
  }
  if (explain) speak(prompt, listen)
  else listen()
}

/** @param {number} start @param {(elapsed: number) => boolean} update */
function followAudio(start, update, control = 'listen') {
  const current = generation
  let lastTime = start
  let lastChange = performance.now()
  function frame() {
    if (generation !== current) return
    const now = audioTime()
    if (now > lastTime) {
      lastTime = now
      lastChange = performance.now()
    }
    if (performance.now() - lastChange > 1000) return requestReplay(control)
    if (audioInterrupted()) {
      if (now > start) return requestReplay(control)
      return requestAnimationFrame(frame)
    }
    if (update(now - start)) requestAnimationFrame(frame)
  }
  later(25, frame)
}

/** @param {() => void} listen */
async function replay(listen, control = 'listen') {
  if (audioInterrupted() || (element(control).classList.contains('hint') && !ready)) {
    resetTurn()
    stage.querySelector('#return')?.removeAttribute('disabled')
    const current = generation
    try {
      await prepare(exercise, level, durationOnly || exercise === earSkills[1])
    } catch {
      if (generation === current) requestReplay(control)
      return
    }
    if (generation !== current) return
  }
  listen()
}

function requestReplay(id = 'listen') {
  cancel()
  stage.querySelectorAll('.lit, #pad.active').forEach(node => node.classList.remove('lit', 'active', 'rise', 'fall'))
  stage.querySelectorAll('button').forEach(button => { button.disabled = button.id !== id && button.id !== 'return' })
  stage.querySelector('#listen')?.classList.remove('playing')
  stage.querySelector('#pad')?.classList.remove('playingBeat', 'guide')
  const button = element(id)
  button.classList.add('hint')
  if (id === 'perform') return status(replayPrompt)
  const label = id === 'demo' ? 'no ponto de interrogação' : 'em ' + button.textContent?.trim()
  const help = 'O som parou. Toca ' + label + ' para repetir.'
  status(help)
}

function invite() {
  if (answerDuringSound.includes(game)) {
    stage.querySelectorAll('.choices button').forEach(button => button.removeAttribute('disabled'))
    followAudio(audioTime(), () => {
      if (audioRemaining() > 0) return true
      element('listen').classList.remove('playing')
      element('listen').removeAttribute('disabled')
      element('demo').removeAttribute('disabled')
      return false
    })
  } else {
    if (audioInterrupted()) return requestReplay()
    element('listen').classList.remove('playing')
    stage.querySelectorAll('button').forEach(node => { node.disabled = false })
  }
  ready = true
  stage.querySelectorAll('.beats i').forEach(dot => dot.classList.remove('lit'))
  if (!stage.querySelector('#comparison')) status(game === 3 ? 'Agora é a tua vez!' : instruction())
  if (game === 3) {
    element('pad').classList.add('turn')
    if (hints && misses >= 2) {
      status(task.beats.every(gap => gap === task.beats[0])
        ? 'Mantém o mesmo tempo entre as batidas.'
        : 'Espera mais entre os pontos afastados.')
    }
  }
  if (hints && game !== challenge) {
    if (misses >= 2 && game !== 3) element('answer' + task.answer).classList.add('hint')
    later(12000, () => {
      if (!taps.length) element(game === 3 ? 'pad' : 'listen').classList.add('hint')
    })
  }
}

function tap(time = 0) {
  if (!ready) return
  if (audioInterrupted()) return requestReplay()
  if (time - taps[taps.length - 1] < 110) return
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
      if (audioInterrupted()) return requestReplay()
      resetTurn()
      status('Ouve e tenta outra vez.')
      later(350, () => play())
    })
  } else {
    ready = false
    element('listen').toggleAttribute('disabled', true)
    const correct = matches(taps, task.beats, level)
    record(correct)
    followAudio(audioTime(), elapsed => {
      if (elapsed < 430) return true
      grade(correct)
      return false
    })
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
    element('listen').classList.remove('playing')
    slots.forEach((slot, i) => {
      slot.disabled = written[i] === -1 && i !== written.indexOf(-1)
      slot.classList.toggle('selected', cursor === i)
      slot.setAttribute('aria-pressed', String(cursor === i))
      slot.classList.remove('lit')
      slot.innerHTML = lines[written[i]] ?? ''
      slot.setAttribute('aria-label', 'Pulsação ' + (i + 1) + '. ' + (words[written[i]] ?? 'Vazia'))
    })
    const waiting = soundUntil > audioTime()
    const full = soundUntil - audioTime() > (pattern.length - 1) * pulse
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
    slots.forEach((slot, i) => {
      const selected = hints && misses > 0 && cursor === i && pattern[i] !== written[i]
      slot.classList.toggle('selected', selected)
      slot.setAttribute('aria-pressed', String(selected))
    })
    playStrokes(pattern, notes[1])
    followAudio(audioTime(), elapsed => {
      const beat = Math.floor((elapsed - 40) / pulse)
      slots.forEach((slot, i) => slot.classList.toggle('lit', i === beat && i < pattern.length))
      if (elapsed < 100 + pattern.length * pulse || audioRemaining() > 0) return true
      done()
      return false
    }, id)
  }

  function original() {
    listen(pattern, 'listen', edit)
  }

  function enter(count = 1) {
    if (!ready) return
    written[cursor] = count
    cursor = written.indexOf(-1)
    if (cursor === -1) cursor = written.length - 1
    const now = audioTime()
    const delay = Math.max(0, soundUntil - now)
    if (!delay && audioInterrupted()) resetAudio()
    soundUntil = now + delay + pulse
    playStrokes([count], notes[1], delay)
    edit()
    const end = soundUntil
    followAudio(now, () => {
      if (audioTime() < end) return true
      if (end === soundUntil) {
        if (audioRemaining() > 0) return true
        soundUntil = 0
      }
      edit()
      return false
    }, 'mine')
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
  element('listen').onclick = () => replay(original)
  element('mine').onclick = () => replay(() => {
    const filled = written.filter(count => count >= 0)
    listen(filled, 'mine', edit)
  }, 'mine')
  element('checkRhythm').onclick = () => replay(() => {
    const difference = written.findIndex((value, i) => pattern[i] !== value)
    if (game === 6) record(difference < 0)
    if (difference < 0) return listen(written, 'checkRhythm', () => {
      if (game !== 7) return grade(true)
      chime()
      status('Muito bem!')
      later(1050, complete)
    })
    listen(written, 'checkRhythm', () => {
      misses++
      if (hints) cursor = difference
      if (hints) {
        slots[difference].classList.add('selected')
        slots[difference].setAttribute('aria-pressed', 'true')
      }
      let correction = 'Agora ouve o ritmo do jogo.'
      if (hints && misses >= 2) {
        const count = pattern[difference]
        correction = count ? 'Na caixa marcada, ouve ' + words[count].toLowerCase() + '.' : 'Na caixa marcada, há uma pausa.'
      }
      status(correction)
      later(1000, original)
    })
  }, 'checkRhythm')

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
      followAudio(audioTime(), elapsed => {
        if (elapsed < pulse + 200) return true
        button.classList.remove('lit')
        demonstrateStroke(i + 1)
        return false
      }, 'demo')
    })
  }

  element('demo').onclick = () => replay(() => {
    cancel()
    controls.forEach(button => { button.disabled = true })
    demonstrateStroke()
  }, 'demo')
  controls.forEach(button => { button.disabled = true })
  original()
}

function answer(i = 0) {
  if (!ready) return
  const correct = i === task.answer
  if (game === challenge && task.pair) {
    responses.push({ pair: task.pair, notes, correct })
    round++
    nextQuestion()
    return
  }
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
  if (game === 3) {
    status('O teu ritmo…')
    const attempt = taps.slice(1).map((time, i) => time - taps[i])
    stage.querySelectorAll('.beats .lit').forEach(dot => dot.classList.remove('lit'))
    showRhythm(attempt, () => {
      status('Agora ouve mais devagar…')
      later(500, () => play())
    })
    return
  }
  status('Ouve outra vez…')
  if (misses === 2 && hints && !task.pair) {
    later(550, demonstrate)
    return
  }
  if ([4, 7, 9].includes(game)) {
    let help = 'Ouve os dois exemplos outra vez.'
    if (durationOnly) help = 'Ouve quanto tempo dura cada som.'
    if (game === 9) help = joinsBand() ? 'Quem só toca na segunda vez?' : 'Quem só toca na primeira vez?'
    status(help)
    later(800, () => play())
    return
  }
  const feedback = game === 8 ? 'Ouve o caminho que escolheste.'
    : picked === 2 ? 'Ouve uma melodia lenta.' : 'Ouve uma melodia rápida.'
  function replayChoice() {
    resetTurn()
    status(feedback)
    const duration = example(picked, task.base, level, notes[1])
    followAudio(audioTime(), elapsed => {
      if (elapsed < duration + 400) return true
      play()
      return false
    })
  }
  element('listen').onclick = () => replay(replayChoice)
  replayChoice()
}

/** @param {number[][][]} pair @param {string[]} sounds @param {() => void} done */
function explainPair(pair, sounds, done) {
  const [first, second] = pair
  const change = first.findIndex(([pitch, length], i) => pitch !== second[i][0] || length !== second[i][1])
  let message = 'Os dois exemplos são iguais.'
  if (change >= 0) {
    const [pitch, duration] = first[change]
    const [nextPitch, nextDuration] = second[change]
    const differences = []
    if (pitch !== nextPitch) differences.push(nextPitch > pitch ? 'mais aguda' : 'mais grave')
    if (duration !== nextDuration) differences.push(nextDuration > duration ? 'mais longa' : 'mais curta')
    const note = first.length === 1 ? 'A segunda nota' : 'A ' + (change + 1) + '.ª nota do segundo exemplo'
    message = note + ' é ' + differences.join(' e ') + '.'
  }
  status(message)
  const pitches = pair.flat().map(note => note[0])
  const low = Math.min(...pitches)
  const high = Math.max(...pitches)
  element('status').insertAdjacentHTML('afterend', `<div id="comparison" aria-hidden="true">${pair.map((row, n) =>
    `<div><b>${n + 1}</b>${row.map(([pitch, length], i) => {
      const top = low === high ? 50 : 74 - 48 * (pitch - low) / (high - low)
      return `<span class="${i === change ? 'changed' : ''}"><i style="top:${top}%;width:${length * 110}%"></i></span>`
    }).join('')}</div>`).join('')}</div>`)
  const marks = element('comparison').querySelectorAll('span')
  const start = audioTime() + 30
  const delay = comparePair(pair, sounds)
  followAudio(start, elapsed => {
    const row = elapsed >= delay ? 1 : 0
    const position = elapsed - row * delay
    const index = Math.floor(position / noteGap)
    const length = pair[row][index]?.[1] ?? 0
    marks.forEach((mark, i) => mark.classList.toggle('lit',
      i === row * first.length + index && position % noteGap < length * 1000 && length > 0))
    if (audioRemaining() > 0) return true
    done()
    return false
  })
}

function challengeResults() {
  const total = responses.filter(item => item.correct).length
  let weakest = -1
  let accuracy = 1
  const rows = listening.map((name, n) => {
    const items = responses.map((item, i) => ({ ...item, i })).filter(item => item.i % 3 === n)
    const hits = items.filter(item => item.correct).length
    if (hits / items.length < accuracy) {
      weakest = n
      accuracy = hits / items.length
    }
    return `<div><b>${name}</b><strong>${hits}/${items.length}</strong>
      ${items.map(({ correct, i }) => `<button data-review="${i}" class="${correct ? 'right' : 'retry'}"
        aria-label="Ouvir pergunta ${i + 1}. ${correct ? 'Acertaste' : 'Para rever'}">${icon(correct ? 'check' : 'repeat')}</button>`).join('')}</div>`
  }).join('')
  return `<h2>Desafio musical · ${total}/8</h2>
    <p>Toca num símbolo para ouvir a pergunta.</p>
    <div id="summary">${rows}</div>
    ${weakest < 0 ? '' : `<button class="pill" id="practice" data-skill="${earSkills[weakest]}">${icon('note')} Treinar ${listening[weakest].toLowerCase()}</button>`}`
}

function review(index = 0) {
  cancel()
  const { pair, notes } = responses[index]
  stage.innerHTML = `
    <h2>Pergunta ${index + 1} · ${listening[index % 3]}</h2>
    <p id="status" role="status"></p>
    <div class="actions">
      <button class="pill" id="return">Resultados</button>
      <button class="pill gold" id="listen">${icon('repeat')} Ouvir outra vez</button>
    </div>`
  element('return').onclick = () => {
    cancel()
    complete()
  }
  function repeat() {
    resetTurn()
    element('return').removeAttribute('disabled')
    explainPair(pair, notes, () => {
      element('listen').classList.remove('playing')
      element('listen').removeAttribute('disabled')
    })
  }
  element('listen').onclick = () => replay(repeat)
  repeat()
}

function complete() {
  stage.innerHTML = `
    ${game === challenge ? challengeResults() : `<h2>Muito bem!</h2>
    <div class="reward ${artwork[game]}"><span class="land"></span></div>`}
    <div class="actions">
      <button class="pill" id="mapAgain">${icon('home')} Mapa</button>
      ${game === 7 ? `<button class="pill" id="trace">${icon('pencil')} Traços</button>` : ''}
      <button class="pill gold" id="again">${icon('repeat')} Jogar outra vez</button>
    </div>`
  stage.querySelectorAll('button[data-review]').forEach(button => {
    button.addEventListener('click', () => review(Number(button.getAttribute('data-review'))))
  })
  if (game === 7) element('trace').onclick = () => {
    if (!task.train) return
    cancel()
    misses = 0
    dictation(task.train[1])
  }
  const practice = stage.querySelector('button[data-skill]')
  if (practice) practice.addEventListener('click', () => start(4, Number(practice.getAttribute('data-skill')), 3))
  element('mapAgain').onclick = home
  element('again').onclick = () => start(game, exercise)
}

function enableHelp() {
  const button = element('demo')
  const wait = audioRemaining()
  button.toggleAttribute('disabled', wait > 0)
  if (wait <= 0) return
  const start = audioTime()
  later(wait + 20, () => {
    if (audioTime() <= start) resetAudio()
    enableHelp()
  })
}

function drawPath() {
  const target = patterns[sequence[round]]
  const path = [1]
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[game]}</h2>
    <p id="status" role="status">Ouve…</p>
    <svg id="route" viewBox="0 0 300 102" role="img"></svg>
    <div id="steps" class="choices">
      <button class="choice" id="up">${icon('arrow')} Sobe</button>
      <button class="choice" id="same">${icon('arrow')} Fica</button>
      <button class="choice" id="down">${icon('arrow')} Desce</button>
      <button class="round" id="undo" aria-label="Apagar a última nota">${icon('repeat')}</button>
    </div>
    <div class="actions" id="controls">
      <button id="listen" class="pill">${icon('repeat')} Ouvir</button>
      <button id="mine" class="pill">${icon('play')} O meu caminho</button>
      <button id="confirmPath" class="pill gold">${icon('check')} Confirmar</button>
      <button id="demo" class="round" aria-label="Ouvir a instrução">?</button>
    </div>`
  const route = element('route')
  function draw(keys = path, lit = -1, error = -1) {
    const x = (n = 0) => 24 + n * 252 / (target.length - 1)
    const y = (key = 1) => 85 - 34 * key
    const points = keys.map((key, i) => x(i) + ',' + y(key))
    route.setAttribute('aria-label', keys.map(key => ['grave', 'média', 'aguda'][key]).join(', '))
    route.innerHTML = `
      ${[0, 1, 2].map(key => `<path d="M12 ${y(key)}h276" stroke="#b5d8ed" stroke-width="2"/>`).join('')}
      <polyline fill="none" stroke="#2269af" stroke-width="5" points="${points.join(' ')}"/>
      ${target.map((_, i) => `<circle cx="${x(i)}" cy="${y(keys[i])}" r="${i === lit ? 13 : 9}"
        stroke="${i === error ? '#bb4316' : '#2269af'}" stroke-width="${i === error ? 5 : 2}"
        fill="${i === lit ? '#ffd434' : i < keys.length ? '#37c5ae' : 'white'}"/>`).join('')}`
  }
  function edit(error = -1) {
    const last = path[path.length - 1]
    const full = path.length === target.length
    draw(path, -1, error)
    element('listen').classList.remove('playing')
    element('listen').removeAttribute('disabled')
    ready = true
    enableHelp()
    element('up').toggleAttribute('disabled', full || last === 2)
    element('same').toggleAttribute('disabled', full)
    element('down').toggleAttribute('disabled', full || last === 0)
    element('undo').toggleAttribute('disabled', path.length === 1)
    element('mine').toggleAttribute('disabled', path.length === 1)
    element('confirmPath').toggleAttribute('disabled', !full)
    status(error >= 0 ? 'Corrige a nota marcada.' : full ? 'Ouve ou confirma o teu caminho.' : 'Sobe, fica ou desce?')
  }
  function listen(mine = false, explain = false, error = -1) {
    resetTurn()
    const keys = mine ? path : target
    status(mine ? 'O teu caminho…' : 'Ouve…')
    function begin() {
      const show = mine || (hints && misses >= 2)
      let last = -1
      followAudio(playKeys(keys, notes), elapsed => {
        const index = Math.floor(elapsed / 650)
        if (index >= keys.length) {
          edit(error)
          return false
        }
        if (index >= 0 && last !== index) {
          last = index
          if (show) draw(keys.slice(0, index + 1), index)
          else {
            route.setAttribute('aria-label', 'Nota ' + (index + 1) + ' de ' + keys.length)
            route.innerHTML = keys.map((_, i) => `<circle cx="${24 + 252 * i / (keys.length - 1)}" cy="51" r="10"
              stroke="#2269af" stroke-width="2" fill="${i === index ? '#ffd434' : 'white'}"/>`).join('')
          }
        }
        return true
      }, mine ? 'mine' : 'listen')
    }
    if (explain) speak(instruction(), begin)
    else begin()
  }
  for (const [i, id] of ['down', 'same', 'up'].entries()) {
    element(id).onclick = () => {
      if (audioInterrupted()) return requestReplay()
      cancel()
      path.push(path[path.length - 1] + i - 1)
      playKeys(path.slice(-1), notes)
      edit()
    }
  }
  element('undo').onclick = () => {
    cancel()
    path.pop()
    edit()
  }
  element('listen').onclick = () => replay(listen)
  element('demo').onclick = () => replay(() => listen(false, true), 'demo')
  element('mine').onclick = () => replay(() => listen(true), 'mine')
  element('confirmPath').onclick = () => {
    const error = path.findIndex((key, i) => key !== target[i])
    if (error < 0) return grade(true)
    record(false)
    misses++
    if (hints) path.splice(error)
    else path.splice(1)
    listen(false, false, hints ? error : -1)
  }
  listen()
}

function memory() {
  const keys = patterns[sequence[round]]
  save('recent.' + game, keys.join(''))
  const last = results(skill, level)
  memoryCheck = automatic && adjustments[skill] === 'auto' && level < levels.length - 1 &&
    difficultyFor(skill) === level && last.length === 10 && last.replaceAll('0', '').length >= 8
  const labels = ['Sol grave', 'Dó central', 'Sol agudo', 'Dó agudo', 'Sol mais agudo']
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
      status(memoryCheck ? 'Agora só com os ouvidos…' : 'Ouve…')
      resetAudio()
      followAudio(playKeys(keys), elapsed => {
        const index = Math.floor(elapsed / 650)
        if (index >= keys.length) {
          dots.forEach(dot => dot.classList.remove('lit'))
          keyboard.forEach(button => button.classList.remove('lit'))
          element('listen').classList.remove('playing')
          stage.querySelectorAll('button').forEach(button => { button.disabled = false })
          ready = true
          status('Agora toca as notas.')
          return false
        }
        if (index >= 0 && !dots[index].classList.contains('lit')) dots[index].classList.add('lit')
        if (show || (hints && !memoryCheck)) {
          keyboard.forEach((button, i) => {
            button.classList.toggle('lit', i === keys[index] && elapsed % 650 < 560)
          })
        }
        return true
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
      record(correct)
      later(620, () => {
        if (correct) return grade(true)
        memoryCheck = false
        misses++
        status('Ouve outra vez…')
        later(450, listen)
      })
    }
  })
  element('listen').onclick = () => replay(listen)
  element('demo').onclick = () => {
    memoryCheck = false
    replay(() => listen(true, true), 'demo')
  }
  listen()
}

function followPulse() {
  const gaps = [[940, 790, 640], [900, 720, 560], [880, 680, 520]]
  const gap = gaps[Math.min(level, 2)][sequence[round]] + Math.floor(round / 3) * 20
  const accent = variations[round] + 2
  const instrument = availableSounds[round]
  recent[game] = [sequence[round], variations[round], instrument]
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[game]}</h2>
    <p id="status" role="status">${instruction()}</p>
    <div class="choices count0" id="pulse">
      <button id="pad" aria-label="${names[instrument]}">${picture(instrument)}</button>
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
      start = playPulse(gap, accent, instrument) + 4 * gap
      let lastBeat = -5
      followAudio(audioTime(), () => {
        const time = audioTime() - start
        if (time >= 7.6 * gap) {
          finish()
          return false
        }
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
          if (beat === 0) status('Toca ao mesmo tempo!')
          const index = beat < 0 ? beat + 4 : beat
          lights.forEach((light, i) => light.classList.toggle('lit', guide && i === index))
        }
        if ((time >= -300 || ready) && !pad.classList.contains('active')) {
          pad.classList.add('active')
          if (beat < 0) lights.forEach(light => light.classList.remove('lit'))
        }
        pad.classList.toggle('playingBeat', guide && phase < .22)
        if (guide) pad.style.setProperty('--ring', String(1 + .21 * (1 - phase)))
        return true
      })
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
    if (taps.length > 8) return status('Toca uma vez por batida.')
    const hits = stage.querySelectorAll('#lights .hit').length
    status(hits >= 5 + level ? 'Mantém a pulsação.' : 'Ouve e tenta outra vez!')
  }
  back.onclick = () => {
    const lastBeat = audioTime() - start >= 7 * gap || lights[7].classList.contains('hit')
    if (ready && taps.length && lastBeat) record(inTime(taps, gap, level))
    home()
  }
  function strike() {
    if (!ready || audioInterrupted()) return
    const time = audioTime() - start
    if (time - taps[taps.length - 1] < 110) return
    taps.push(time)
    const beat = pulseBeat(time, gap, level)
    if (beat >= 0) lights[beat].classList.add('hit')
    pulseHit(instrument)
    pad.classList.add('lit')
    later(140, () => pad.classList.remove('lit'))
  }
  pad.onpointerdown = event => {
    if (event.isPrimary && event.button === 0) strike()
  }
  pad.onclick = event => { if (!event.detail) strike() }
  element('listen').onclick = () => replay(listen)
  element('demo').onclick = () => replay(() => listen(true), 'demo')
  listen()
}

function conduct() {
  const size = level + 2
  const score = Array.from({ length: size * 2 }, () => -1)
  let cursor = 0
  let heard = false
  stage.innerHTML = `
    <h2>O maestro</h2>
    <p id="status" role="status">${prompts[game]}</p>
    <div id="scoreLine" style="--beats:${size}">${score.map(() => '<button class="slot"></button>').join('')}</div>
    <div class="choices" id="musicians">${bandParts.map((_, i) =>
      `<button class="choice" aria-label="${names[i + 4]}">${picture(i + 4)}${names[i + 4]}</button>`).join('')}
      <button class="choice">${icon('rest')} Pausa</button>
    </div>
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
    musicians.forEach((button, i) => {
      const other = score[(cursor + size) % score.length]
      button.disabled = cursor === -1 || other === i + 4
    })
    slots.forEach((slot, i) => {
      slot.disabled = false
      slot.classList.toggle('selected', cursor === i)
      slot.setAttribute('aria-pressed', String(cursor === i))
      slot.classList.remove('lit')
      const id = score[i]
      const label = id < 0 ? 'Vazio' : id === 0 ? 'Pausa' : names[id]
      slot.setAttribute('aria-label', `Batida ${i % size + 1}, linha ${i < size ? 1 : 2}. ${label}`)
      slot.innerHTML = id < 0 ? (i < size ? String(i + 1) : '+') : id === 0 ? icon('rest') : picture(id)
    })
    element('perform').toggleAttribute('disabled', score.slice(0, size).includes(-1) || !score.some(id => id > 0))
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
    button.id = 'musician' + i
    button.onclick = () => replay(() => {
      cancel()
      heard = false
      const id = i === bandParts.length ? 0 : i + 4
      score[cursor] = id
      cursor = score.slice(0, size).indexOf(-1)
      if (id) example(id, 0, 0)
      if (cursor >= 0) status('Escolhe o próximo som.')
      else if (!score.some(id => id > 0)) status('Escolhe um lugar e junta um músico.')
      else status('Toca em Ouvir ou escolhe um sinal de mais.')
      edit()
    }, button.id)
  })
  element('perform').onclick = () => replay(() => {
    cancel()
    heard = false
    status('A tua música')
    stage.querySelectorAll('button').forEach(button => { button.disabled = true })
    slots.forEach(slot => {
      slot.classList.remove('selected')
      slot.setAttribute('aria-pressed', 'false')
    })
    let last = -1
    followAudio(playScore(score), elapsed => {
      const beat = Math.floor(elapsed / pulse)
      if (beat >= 2 * size) {
        heard = true
        status('Toca num lugar para trocar o músico ou em Terminar.')
        edit()
        return false
      }
      if (beat !== last) {
        last = beat
        slots.forEach((slot, i) => slot.classList.toggle('lit', i % size === beat % size))
      }
      return true
    }, 'perform')
  }, 'perform')
  element('finish').onclick = () => {
    cancel()
    chime()
    complete()
  }
  element('demo').onclick = () => speak(element('status').textContent ?? '')
  edit()
}

showVoice()
home()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
