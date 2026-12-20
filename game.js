import { games, names, bandParts, pairFor, order, question, matches, prepare, resetAudio, example, comparePair, compareRhythms, listenToBand, playBeats, drum, chime, playStep, rhythms, dictations, playStrokes, pulse } from './music.js'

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
const prompts = [
  'O segundo som é mais grave ou mais agudo?',
  'A segunda melodia é mais lenta ou mais rápida?',
  'Que instrumento ouves?',
  'Ouve e repete o ritmo no tambor.',
  'Ouve os dois exemplos. São iguais ou diferentes?',
  'Quem fez este som?',
  'Ouve o ritmo. Depois escolhe os traços.',
  'Os dois ritmos são iguais ou diferentes?',
  'Qual é o caminho das notas?',
  'Que instrumento desapareceu?',
  'Escolhe os músicos pela ordem em que vão tocar.'
]
const levels = games.map((_, i) => Number(read('level' + i, '1', ['0', '1', '2'])))
const stars = games.map((_, i) => read('star' + i, '0', ['0', '1']) === '1')
let voice = read('voice', '1', ['0', '1']) === '1'
let hints = read('hints', '1', ['0', '1']) === '1'
let length = Number(read('length', '5', ['3', '5', '7']))
let secondMap = false
let game = 0
let round = 0
let group = 0
/** @type {number[]} */
let sequence = []
let task = question(0, 1, 0, 0)
let misses = 0
let ready = false
let generation = 0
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
  element('score').hidden = false
  refresh.hidden = settings.hidden = false
  element('total').textContent = stars.filter(Boolean).length + ' / ' + games.length
  element('islands').querySelectorAll('button').forEach(button => button.remove())
  element('extras').hidden = secondMap
  element('more').textContent = secondMap ? '← Primeiro mapa' : 'Mais jogos →'
  const first = secondMap ? 7 : 0
  games.slice(first, first + 4).forEach((label, slot) => {
    const i = first + slot
    const button = document.createElement('button')
    button.className = 'island animal' + slot + (secondMap ? ' adventure' : '')
    button.innerHTML = `<span class="land"></span><span class="tag">${label}</span>${stars[i] ? '<span class="picture star"></span>' : ''}`
    button.onclick = () => start(i)
    element('islands').append(button)
  })
  element('write').classList.toggle('earned', stars[6])
  element('animals').classList.toggle('earned', stars[5])
  element('ear').classList.toggle('earned', stars[4])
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
  if (!confirm('Limpar a cache e voltar a descarregar o jogo? As estrelas e as definições ficam guardadas.')) {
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

element('more').onclick = () => {
  secondMap = !secondMap
  home()
  speak(secondMap ? 'Mais jogos! Escolhe um animal.' : 'Escolhe um animal para jogar!')
}
back.onclick = home
element('ear').onclick = () => start(4)
element('animals').onclick = () => start(5)
element('write').onclick = () => start(6)
element('concert').onclick = () => start(games.length)
settings.onclick = () => {
  cacheStatus.hidden = true
  element('levels').innerHTML = games.map((label, i) =>
    `<label>${label}<select id="level${i}">${['Fácil', 'Médio', 'Difícil'].map((name, j) =>
      `<option value="${j}" ${levels[i] === j ? 'selected' : ''}>${name}</option>`).join('')}</select></label>`
  ).join('')
  const rounds = element('length')
  const tips = element('hints')
  if (rounds instanceof HTMLSelectElement) rounds.value = String(length)
  if (tips instanceof HTMLInputElement) tips.checked = hints
  options?.showModal()
}
if (options) options.onsubmit = () => {
  levels.forEach((_, i) => {
    const select = element('level' + i)
    if (select instanceof HTMLSelectElement) {
      levels[i] = Number(select.value)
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
  window.speechSynthesis?.cancel()
  if (map.hidden && !stage.querySelector('#status')) return
  if (map.hidden && !ready) return
  speak(map.hidden ? prompts[game] : 'Escolhe um animal para jogar!')
}

/** @param {number} ms @param {() => void} action */
function later(ms, action) {
  timers.push(window.setTimeout(action, ms))
}

function cancel() {
  generation++
  ready = false
  timers.splice(0).forEach(id => clearTimeout(id))
  window.speechSynthesis?.cancel()
  resetAudio()
}

function speak(words = '', next = () => {}) {
  if (!voice || !window.speechSynthesis) return next()
  const current = generation
  const utterance = new SpeechSynthesisUtterance(words)
  utterance.lang = 'pt-PT'
  utterance.rate = .94
  const portuguese = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-') === 'pt-PT' && v.localService)
  const local = portuguese.find(v => /premium|enhanced|melhorada/i.test(v.name)) ?? portuguese[0]
  if (local) utterance.voice = local
  let done = false
  function finish() {
    if (done || generation !== current) return
    done = true
    next()
  }
  utterance.onend = utterance.onerror = finish
  later(5500, () => {
    if (!done) {
      speechSynthesis.cancel()
      finish()
    }
  })
  speechSynthesis.speak(utterance)
}

async function start(i = 0) {
  cancel()
  game = i
  round = 0
  let size = 2
  if ([2, 5, 8, 9].includes(i)) size = levels[i] + 2
  if (i === 3) size = rhythms[levels[i]].length
  if (i === 6) size = dictations[levels[i]].length
  sequence = i === 3 || i === 6 ? order(size, Math.max(size, length)).slice(0, length) : order(size, length)
  if (i === 3 && levels[i] === 1) {
    const starter = Math.random() < .5 ? 2 : 3
    sequence = [starter, ...sequence.filter(index => index !== starter)].slice(0, length)
  }
  group = Math.floor(Math.random() * (i === 2 ? 8 : i === 7 ? dictations[levels[i]].length : 4))
  map.hidden = true
  stage.hidden = false
  refresh.hidden = settings.hidden = element('score').hidden = true
  back.hidden = false
  stage.innerHTML = '<h2>A preparar os sons…</h2>'
  const current = generation
  try {
    await prepare(i)
  } catch {
    if (current !== generation) return
    stage.innerHTML = `<h2>Não consegui abrir os sons.</h2><button class="pill" id="retry">${icon('repeat')} Tentar de novo</button>`
    element('retry').onclick = () => start(i)
    return
  }
  if (current !== generation) return
  if (i === games.length) band()
  else if (i === 10) conduct()
  else nextQuestion()
}

function progress() {
  return Array.from({ length }, (_, i) => `<i class="${i < round ? 'won' : ''}"></i>`).join('')
}

function nextQuestion() {
  cancel()
  if (round === length) return complete()
  misses = 0
  if (game === 6) return dictation(dictations[levels[game]][sequence[round]])
  task = question(game, levels[game], round, sequence[round], group)
  const choices = task.choices.map(i => `<button class="choice" id="answer${i}">${picture(i)}${names[i]}</button>`).join('')
  const beats = [0, ...task.beats].map((gap, i) => `<i style="margin-left:${i ? gap / 400 : 0}em"></i>`).join('')
  const pad = `<button id="pad" aria-label="Tambor">${picture(7)}</button><div class="beats">${beats}</div>`
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[game]}</h2>
    <p id="status" role="status">Ouve…</p>
    <div class="choices count${task.choices.length}">${game === 3 ? pad : choices}</div>
    <div class="actions">
      <button id="listen" class="pill gold">${icon('repeat')} Ouvir outra vez</button>
      ${game !== 3 ? `<button id="demo" class="round" aria-label="Ouvir os exemplos">?</button>` : ''}
    </div>`
  if (game === 3) {
    const pad = element('pad')
    pad.onpointerdown = event => {
      if (event.isPrimary && event.button === 0) tap(event.timeStamp)
    }
    pad.onclick = event => { if (!event.detail) tap(event.timeStamp) }
  } else {
    task.choices.forEach(i => { element('answer' + i).onclick = () => answer(i) })
    element('demo').onclick = demonstrate
  }
  element('listen').onclick = () => play()
  if (round === 0 && game !== 3) demonstrate()
  else play(round === 0)
}

function status(text = '') {
  element('status').textContent = text
}

function resetTurn() {
  cancel()
  taps = []
  stage.querySelectorAll('.lit, .hint').forEach(node => node.classList.remove('lit', 'hint'))
  element('listen').classList.add('playing')
  stage.querySelectorAll('button').forEach(node => { node.disabled = true })
}

function demonstrate() {
  resetTurn()
  function show(n = 0) {
    if (n === task.choices.length) return play(true)
    const i = task.choices[n]
    const button = element('answer' + i)
    button.classList.add('lit')
    status(names[i])
    speak(names[i], () => {
      let ms
      if (game === 4) ms = comparePair(pairFor(round % 3, levels[game], 1, i === 17)) * 2 - 300
      else if (game === 7) ms = compareRhythms([[1, 2], i === 17 ? [2, 1] : [1, 2]]) * 2 - 400
      else ms = example(i, game === 2 || game === 9 ? 0 : task.base, levels[game])
      if (game === 0) later(1240, () => button.classList.add(i === 0 ? 'fall' : 'rise'))
      later(ms + 120, () => {
        button.classList.remove('lit', 'rise', 'fall')
        show(n + 1)
      })
    })
  }
  show()
}

function play(explain = false) {
  resetTurn()
  const prompt = game === 4 ? ['Ouve as notas.', 'Ouve os sons curtos e compridos.', 'Ouve as notas. Repara se são curtas ou compridas.'][round % 3] : prompts[game]
  status(prompt)
  const listen = () => {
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
      later(time + 340, invite)
    } else if (task.pair || task.train || game === 9) {
      status('Primeiro exemplo…')
      const delay = task.pair ? comparePair(task.pair) : task.train ? compareRhythms(task.train) : listenToBand(task.choices, task.answer)
      later(delay, () => status('Segundo exemplo…'))
      later(delay * 2 - 420, invite)
    } else {
      status('Ouve…')
      later(example(task.answer, task.base, levels[game]), invite)
    }
  }
  if (game === 4) speak(prompt + (explain ? " São iguais ou diferentes?" : ""), listen)
  else if (explain) speak(prompts[game], listen)
  else listen()
}

function invite() {
  ready = true
  element('listen').classList.remove('playing')
  stage.querySelectorAll('button').forEach(node => { node.disabled = false })
  stage.querySelectorAll('.beats i').forEach(dot => dot.classList.remove('lit'))
  status(game === 3 ? 'Agora é a tua vez!' : prompts[game])
  if (game === 3) {
    element('pad').classList.add('turn')
    speak('Agora é a tua vez!')
  }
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
    window.speechSynthesis?.cancel()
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
      speak('Ouve e tenta outra vez.', () => play())
    })
  } else {
    ready = false
    element('listen').toggleAttribute('disabled', true)
    later(270, () => grade(matches(taps, task.beats, levels[game])))
  }
}

/** @param {number[]} pattern */
function dictation(pattern) {
  const written = pattern.map(() => 0)
  let soundUntil = 0
  let cursor = 0
  const lines = ['', '<span class="stroke"></span>', '<span class="stroke"></span><span class="stroke"></span>']
  const words = ['Vazio', 'Um comprido', 'Dois curtos']
  stage.innerHTML = `
    <div class="progress">${progress()}</div>
    <h2>${games[6]}</h2>
    <p id="status" role="status">Ouve o ritmo…</p>
    <div id="paper">${pattern.map(() => '<button class="slot"></button>').join('')}</div>
    <div class="actions" id="pens">
      <button id="long" class="choice"><span>${lines[1]}</span>${words[1]}</button>
      <button id="short" class="choice"><span>${lines[2]}</span>${words[2]}</button>
    </div>
    <div class="actions" id="controls">
      <button id="listen" class="pill">${icon('repeat')} Ouvir</button>
      <button id="mine" class="pill">${icon('play')} O meu ritmo</button>
      <button id="checkRhythm" class="pill gold">${icon('check')} Confirmar</button>
    </div>`

  const slots = element('paper').querySelectorAll('button')
  const controls = stage.querySelectorAll('button')
  function edit() {
    ready = true
    controls.forEach(button => { button.disabled = false })
    slots.forEach((slot, i) => {
      slot.disabled = !written[i] && i !== written.indexOf(0)
      slot.classList.toggle('selected', cursor === i)
      slot.classList.remove('lit')
      slot.innerHTML = lines[written[i]]
      slot.setAttribute('aria-label', 'Tempo ' + (i + 1) + '. ' + words[written[i]])
    })
    const waiting = soundUntil > performance.now()
    const full = soundUntil - performance.now() > (pattern.length - 1) * pulse
    element('long').toggleAttribute('disabled', full)
    element('short').toggleAttribute('disabled', full)
    element('listen').toggleAttribute('disabled', waiting)
    element('mine').toggleAttribute('disabled', waiting || !written.some(Boolean))
    element('checkRhythm').toggleAttribute('disabled', waiting || written.includes(0))
    status(written.includes(0) ? 'Escolhe os traços.' : 'Ouve o teu ritmo e confirma.')
  }

  /** @param {number[]} notes @param {string} title @param {() => void} done */
  function listen(notes, title, done) {
    cancel()
    soundUntil = 0
    status(title)
    controls.forEach(button => { button.disabled = true })
    slots.forEach(slot => slot.classList.remove('selected'))
    playStrokes(notes)
    notes.forEach((_, i) => {
      later(40 + i * pulse, () => slots[i].classList.add('lit'))
      later(40 + (i + 1) * pulse, () => slots[i].classList.remove('lit'))
    })
    later(100 + notes.length * pulse, done)
  }

  function original() {
    listen(pattern, 'Ouve o ritmo…', edit)
  }

  function enter(count = 1) {
    if (!ready) return
    window.speechSynthesis?.cancel()
    written[cursor] = count
    cursor = written.indexOf(0)
    if (cursor === -1) cursor = written.length - 1
    const now = performance.now()
    const delay = Math.max(0, soundUntil - now)
    soundUntil = now + delay + pulse
    playStrokes([count], delay)
    edit()
    const end = soundUntil
    later(delay + pulse + 50, () => {
      if (end !== soundUntil) return edit()
      soundUntil = 0
      edit()
      if (!written.includes(0)) speak('Ouve o teu ritmo e confirma.')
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
  element('listen').onclick = original
  element('mine').onclick = () => {
    const filled = written.filter(Boolean)
    listen(filled, 'O teu ritmo', edit)
  }
  element('checkRhythm').onclick = () => {
    const difference = written.findIndex((value, i) => pattern[i] !== value)
    if (difference < 0) return listen(written, 'O teu ritmo', () => {
      if (game !== 7) return grade(true)
      chime()
      status('Muito bem!')
      later(1050, complete)
    })
    misses++
    if (hints) cursor = difference
    listen(written, 'O teu ritmo', () => {
      status('Ouve outra vez…')
      if (hints) slots[difference].classList.add('selected')
      const correction = hints && misses >= 2
        ? 'Na caixa marcada, ouve ' + (pattern[difference] === 1 ? 'um som comprido.' : 'dois sons curtos.')
        : 'Agora ouve o ritmo do jogo.'
      speak(correction, () => later(250, original))
    })
  }

  function demonstrateStroke(count = 1) {
    if (count > 2) {
      status(prompts[6])
      return speak(prompts[6], original)
    }
    const label = count === 1 ? 'Um som comprido' : 'Dois sons curtos'
    const button = element(count === 1 ? 'long' : 'short')
    status(label)
    button.classList.add('lit')
    speak(label, () => {
      playStrokes([count])
      later(pulse + 200, () => {
        button.classList.remove('lit')
        demonstrateStroke(count + 1)
      })
    })
  }

  if (round > 0 && game !== 7) return original()
  controls.forEach(button => { button.disabled = true })
  demonstrateStroke()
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
    if (game === 3) help = hints && misses >= 2 ? 'Segue os pontos. Espera mais entre os pontos afastados.' : 'Vou tocar mais devagar. Ouve e repete.'
    if (game === 9) help = 'Ouve quem toca no início e depois fica em silêncio.'
    speak(help, () => later(350, () => play()))
    return
  }
  const article = [5, 9, 14, 15].includes(picked) ? 'a ' : picked >= 4 && picked < 16 ? 'o ' : ''
  const feedback = game === 8 ? 'Ouve o caminho que escolheste.' : 'Escolheste ' + article + names[picked].toLowerCase() + '. Ouve a diferença.'
  status(feedback)
  speak(feedback, () => {
    const duration = example(picked, task.base, levels[game])
    later(duration + 400, () => play())
  })
}

function complete() {
  stars[game] = true
  save('star' + game, '1')
  stage.innerHTML = `
    <h2>Ganhaste uma estrela!</h2>
    <div class="reward ${game < 4 ? 'animal' + game : game >= 7 ? 'adventure animal' + (game - 7) : ''}">
      ${game < 4 || game >= 7 ? '<span class="land"></span>' : game === 5 ? picture(12) : icon(game === 6 ? 'pencil' : 'phones')}
      <span class="picture star"></span>
    </div>
    <div class="actions">
      <button class="pill" id="mapAgain">${icon('home')} Mapa</button>
      ${game === 7 ? `<button class="pill" id="trace">${icon('pencil')} Traços</button>` : ''}
      <button class="pill gold" id="bandNow">${icon('note')} A minha banda</button>
      <button class="round" id="again" aria-label="Jogar outra vez">${icon('repeat')}</button>
    </div>`
  if (game === 7) element('trace').onclick = () => {
    if (!task.train) return
    cancel()
    misses = 0
    const pattern = task.train[1]
    speak('Vamos desenhar o segundo ritmo.', () => dictation(pattern))
  }
  element('mapAgain').onclick = home
  element('again').onclick = () => start(game)
  element('bandNow').onclick = () => start(games.length)
  speak('Muito bem! Ganhaste uma estrela!')
}

function conduct() {
  const size = levels[game] + 2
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
    </div>`
  const slots = element('scoreLine').querySelectorAll('button')
  function edit() {
    stage.querySelectorAll('button').forEach(button => { button.disabled = false })
    slots.forEach((slot, i) => {
      slot.classList.toggle('selected', cursor === i)
      slot.classList.remove('lit')
      slot.innerHTML = score[i] < 0 ? String(i + 1) : picture(score[i])
      slot.setAttribute('aria-label', 'Lugar ' + (i + 1) + '. ' + (names[score[i]] ?? 'Vazio'))
    })
    element('perform').toggleAttribute('disabled', score.includes(-1))
    element('finish').toggleAttribute('disabled', !heard)
  }
  slots.forEach((slot, i) => { slot.onclick = () => { cursor = i; edit() } })
  element('musicians').querySelectorAll('button').forEach((button, i) => {
    button.onclick = () => {
      cancel()
      heard = false
      score[cursor] = i + 4
      cursor = score.includes(-1) ? score.indexOf(-1) : (cursor + 1) % size
      example(i + 4, 0, 0)
      status(score.includes(-1) ? 'Escolhe o próximo músico.' : 'Ouve a tua música!')
      edit()
    }
  })
  element('perform').onclick = () => {
    cancel()
    status('A tua música')
    stage.querySelectorAll('button').forEach(button => { button.disabled = true })
    slots.forEach(slot => slot.classList.remove('selected'))
    function playNext(i = 0) {
      if (i === size) {
        heard = true
        status('Podes trocar os músicos ou terminar.')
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
  edit()
  speak(prompts[game])
}

function band() {
  const tracks = stars.slice(0, 4)
  if (!tracks.some(Boolean)) tracks.fill(true)
  let playing = false
  let speed = 1
  stage.innerHTML = `
    <h2>A minha banda</h2>
    <p>Toca nos animais para escolher quem toca.</p>
    <div class="players">${bandParts.map((sample, i) => `
      <button class="animal${i}" aria-label="${sample}" aria-pressed="${tracks[i]}">
        <span class="land"></span>${picture(i + 4)}
      </button>`).join('')}
    </div>
    <div class="actions">
      <button id="tempo" class="pill">Normal</button>
      <button id="go" class="pill gold">${icon('play')} Tocar</button>
    </div>`
  const go = element('go')
  function perform() {
    cancel()
    go.innerHTML = playing ? icon('stop') + ' Parar' : icon('play') + ' Tocar'
    stage.classList.toggle('music', playing)
    if (playing) {
      let beat = 0
      let start = 0
      const step = () => {
        if (beat === 32) {
          playing = false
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
      if (go.hasAttribute('disabled')) playing = false
      if (!playing) perform()
      if (!playing && tracks[i]) example(i + 4, 0, 0)
    })
  })
  element('tempo').onclick = () => {
    speed = (speed + 1) % 3
    element('tempo').textContent = ['Lento', 'Normal', 'Rápido'][speed]
    if (!playing) speak(element('tempo').textContent ?? '')
  }
  go.onclick = () => {
    playing = !playing
    perform()
  }
  speak('Escolhe os músicos. Depois, toca no botão amarelo.')
}

showVoice()
home()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})
