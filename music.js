export const games = ['Grave ou agudo', 'Lento ou rápido', 'Instrumentos', 'Ritmo', 'Ouvido musical', 'Que som é este?', 'Desenha o ritmo', 'Comboio dos ritmos', 'Caminho da melodia', 'Quem desapareceu?', 'O maestro', 'Curto ou longo?', 'Memória musical', 'Forte ou fraco', 'Vozes', 'Pulsação']
export const names = [
  'Grave', 'Agudo', 'Lento', 'Rápido',
  'Piano', 'Flauta', 'Violino', 'Tambor', 'Trompete', 'Harpa', 'Xilofone', 'Triângulo',
  'Gato', 'Cão', 'Ovelha', 'Vaca', 'Iguais', 'Diferentes', 'Sobe', 'Desce', 'Sobe e desce', 'Desce e sobe',
  'Bicicleta', 'Torneira', 'Carro', 'Porta', 'Curto', 'Longo',
  'Tuba', 'Clarinete', 'Pratos', 'Guizos', 'Relógio', 'Comboio', 'Tesoura', 'Aspirador',
  'Mais fraco', 'Mais forte', 'Uma voz', 'Várias vozes',
  'Trombone', 'Trompa', 'Violoncelo', 'Fagote', 'Tímpano', 'Gongo', 'Bongó', 'Órgão'
]
const instruments = ['piano', 'flauta', 'violino', 'tambor', 'trompete', 'harpa', 'xilofone', 'triangulo']
const variants = ['piano-G4', 'flauta-mi', 'violino-sol', 'tambor2', 'trompete-fa', 'harpa-la', 'xilofone-sol', 'triangulo2']
const animals = ['gato', 'cao', 'ovelha', 'vaca']
const objects = ['bicicleta', 'torneira', 'carro', 'porta']
export const sources = [
  4, 22, 5, 12, 6, 23, 7, 24, 8, 13, 9, 25,
  10, 32, 11, 14, 28, 33, 29, 34, 30, 15, 31, 35,
  40, 44, 42, 47, 41, 46, 43, 45
]
// Cada janela de quatro sons reúne pelo menos dois instrumentos, com timbres próximos lado a lado.
const advancedSources = [
  35, 8, 40, 41, 28, 24, 13, 43, 29, 5, 33, 23, 47, 4, 12, 9,
  42, 6, 25, 7, 46, 44, 10, 32, 14, 31, 11, 22, 34, 30, 45, 15
]
const orchestra = ['trombone', 'trompa', 'violoncelo', 'fagote', 'timpano', 'gongo', 'bongo', 'orgao']
const piano = ['piano-C3', 'piano-G3', 'piano', 'piano-G4', 'piano-C5', 'piano-G5', 'piano-C6']
const flute = ['flauta-la', 'flauta', 'flauta-mi']
const trumpet = ['trompete', 'trompete-fa', 'trompete-la']
const otherSounds = ['tuba', 'clarinete', 'pratos', 'guizos', 'relogio', 'comboio', 'tesoura', 'aspirador']
const voiceCounts = [4, 3, 2, 2]
const drums = ['tambor', 'tambor2']
const percussion = [7, 46, 11, 10]
export const bandParts = instruments.slice(0, 4)
const ensemble = [4, 5, 46, 6, 10, 8, 7]
const earPitches = [[0, 2], [1, 2], [0, 1], [0, 1, 2]]
const pitchPairs = [
  [[0, 3], [3, 6]],
  [[0, 2], [1, 3], [2, 4], [3, 5], [4, 6]],
  [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  [[0, 1], [1, 2]]
]
const tunes = [
  [2, 3, 4, 3], [4, 3, 2, 3], [3, 2, 3, 4], [3, 4, 3, 2],
  [2, 4, 3, 4], [4, 2, 3, 2], [2, 3, 2, 4]
]

// Cada intervalo do tambor vale uma ou duas unidades. No ditado, cada número indica quantos sons cabem numa pulsação.
function mixed(size = 2) {
  return Array.from({ length: 2 ** size - 2 }, (_, mask) =>
    Array.from({ length: size }, (_, i) => 1 + ((mask + 1) >> i & 1)))
}

export const rhythms = [
  [[1], [1, 1], [1, 2], [2, 1]],
  [...mixed(2), [2, 1, 1], [1, 1, 2], [1, 2, 1], [1, 1, 2, 2], [2, 2, 1, 1], [2, 1, 1, 2]],
  [...mixed(3), ...mixed(4)],
  mixed(5)
]

export const dictations = [[...mixed(2), ...mixed(3)], rhythms[2], rhythms[3], mixed(6)]
export const rests = [[], dictations[0], mixed(4), rhythms[3]].map(patterns =>
  patterns.map((notes, i) => {
    const pattern = [...notes]
    pattern.splice(1 + i % (notes.length - 1), 0, 0)
    return pattern
  }))
const shortLengths = [.24, .33, .42, .52]
const longLength = .67

/** @param {number} size @param {number} count */
export function order(size, count, last = -1) {
  if (size < 1) return []
  const result = []
  while (result.length < count) {
    const offset = Math.floor(Math.random() * size)
    const values = Array.from({ length: size }, (_, i) => (i + offset) % size)
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const previous = values[i]
      values[i] = values[j]
      values[j] = previous
    }
    if (size > 1 && values[0] === (result.at(-1) ?? last)) values.reverse()
    result.push(...values)
  }
  return result.slice(0, count)
}

// As rondas têm no máximo oito perguntas. Sorteia entre todas as sequências equilibradas sem três respostas seguidas.
/** @param {number} count @param {number[]} recent */
export function binaryOrder(count, recent) {
  const valid = []
  for (let mask = 1; mask < 2 ** count; mask++) {
    const values = Array.from({ length: count }, (_, i) => mask >> i & 1)
    if (Math.abs(count - 2 * values.filter(Boolean).length) > 1) continue
    const history = recent.concat(values).join('')
    // No desafio, cada uma das três competências inclui exemplos iguais e diferentes.
    if (count === 8 && [0, 1, 2].some(mode => {
      const answers = values.filter((_, i) => i % 3 === mode)
      return answers.every(answer => answer === answers[0])
    })) continue
    if (!history.includes('000') && !history.includes('111')) valid.push(values)
  }
  return valid[Math.floor(Math.random() * valid.length)]
}

/** @param {number} mode @param {number} level @param {number} count @param {boolean} different */
export function pairFor(mode, level, count, different) {
  const pitches = earPitches[level]
  const short = shortLengths[level]
  const first = Array.from({ length: count }, () => [
    mode === 1 ? 1 : pitches[Math.floor(Math.random() * pitches.length)],
    mode === 0 ? .48 : (Math.random() < .5 ? short : longLength)
  ])
  const second = first.map(note => [...note])
  if (different) {
    const note = second[Math.floor(Math.random() * count)]
    const change = mode === 2 ? Math.floor(Math.random() * 3) : mode
    if (change !== 1) {
      if (level !== 3) note[0] = note[0] === pitches[0] ? pitches[1] : pitches[0]
      else if (note[0] === 1) note[0] = Math.random() < .5 ? 0 : 2
      else note[0] = 1
    }
    if (change !== 0) note[1] = note[1] === short ? longLength : short
  }
  return [first, second]
}

/** @param {number} id */
function isInstrument(id) {
  return id < 12 || (id >= 28 && id <= 31) || id >= 40
}

/** @param {number} game @param {number} level @param {number} round @param {number} index */
export function question(game, level, round, index, group = 0, durationOnly = false, availableSounds = game === 9 ? ensemble : level === 3 ? advancedSources : sources) {
  const size = Math.min(4, level + 2)
  if (durationOnly) {
    const ratio = [1.85, 1.65, 1.4, 1.25][level]
    const middle = .42 + round * .01
    const lengths = Math.random() < .5 ? [middle, middle / ratio] : [middle * ratio, middle]
    if (index === 1) lengths.reverse()
    const pair = lengths.map(length => [[1, length]])
    return { choices: [26, 27], answer: 26 + index, beats: [], base: 0, pair }
  }
  if (game === 13 || game === 14) {
    const choices = game === 13 ? [36, 37] : [38, 39]
    const note = (group + round + 2 * index) % 4
    const base = game === 13 && Math.random() >= .5 ? note + 4 : note
    return { choices, answer: choices[index], beats: [], base }
  }
  if (game === 4) {
    const mode = round % 3
    const count = level + 2 + (level && Math.random() >= .5 ? 1 : 0)
    const pair = pairFor(mode, level, count, index === 1)
    return { choices: [16, 17], answer: 16 + index, beats: [], base: 0, pair }
  }
  if (game === 7) {
    const pool = dictations[level]
    const first = pool[(group + round) % pool.length]
    const second = [...first]
    if (index) {
      const pos = Math.floor(Math.random() * first.length)
      if (level === 0) second[pos] = 3 - first[pos]
      else {
        const other = first.findIndex(value => value !== first[pos])
        second[other] = first[pos]
        second[pos] = first[other]
      }
    }
    return { choices: [16, 17], answer: 16 + index, beats: [], base: 0, train: [first, second] }
  }
  if (game === 9) {
    const choices = Array.from({ length: size }, (_, i) =>
      availableSounds[(group + i - index + availableSounds.length) % availableSounds.length])
    return { choices, beats: [], answer: choices[index], base: round }
  }
  if (game === 8) {
    const choices = Array.from({ length: size }, (_, i) => 18 + i)
    return { choices, beats: [], answer: choices[index], base: (round + group) % 3 }
  }
  if (game === 3) {
    const unit = [520, 410, 350, 350][level]
    const beats = rhythms[level][index].map(value => value * unit)
    return { choices: [], beats, answer: 7, base: 0 }
  }
  if (game === 2 || game === 5) {
    const pool = game === 2 ? [4, 7, 5, 6, 8, 10, 9, 11] : availableSounds
    const choices = Array.from({ length: size }, (_, i) => pool[(group + i) % pool.length])
    const answer = choices[index]
    if (game === 5 && level === 0) {
      const instrument = isInstrument(answer)
      const others = pool.filter(id => isInstrument(id) !== instrument)
      if (others.length) choices[1 - index] = others[Math.floor(Math.random() * others.length)]
    }
    return { choices, beats: [], answer, base: game === 2 ? round % 2 : 0 }
  }
  const choices = game === 0 ? [0, 1] : [2, 3]
  const anchor = 1 + (game === 0 ? (group + round + index) % pitchPairs[level].length : round % tunes.length)
  const base = game === 0 || Math.random() < .5 ? anchor : -anchor
  return { choices, beats: [], answer: choices[index], base }
}

/** @param {number[]} taps @param {number[]} beats @param {number} level */
export function matches(taps, beats, level) {
  if (taps.length !== beats.length + 1) return false
  const elapsed = taps[taps.length - 1] - taps[0]
  const scale = elapsed / beats.reduce((a, b) => a + b, 0)
  if (scale < .55 || scale > 1.65) return false
  const gaps = beats.map((_, i) => taps[i + 1] - taps[i])
  const shortest = Math.min(...beats)
  const long = gaps.filter((_, i) => beats[i] > shortest)
  const short = gaps.filter((_, i) => beats[i] === shortest)
  const longTotal = long.reduce((sum, gap) => sum + gap, 0)
  if (long.length && longTotal / long.length < 1.4 * (elapsed - longTotal) / short.length) return false
  const tolerance = level >= 2 ? .29 : .32
  return beats.every((gap, i) => Math.abs(gaps[i] - gap * scale) <= gap * scale * tolerance)
}

/** @type {AudioContext} */
let audio
/** @type {GainNode} */
let output
let interrupted = false
let resuming = false
let soundEnd = 0
/** @type {Map<string, AudioBuffer>} */
const buffers = new Map()

/** @param {number} index */
function recording(index) {
  if (index >= 40) return orchestra[index - 40]
  if (index >= 28) return otherSounds[index - 28]
  if (index >= 22) return objects[index - 22]
  return index < 12 ? instruments[index - 4] : animals[index - 12]
}

/**
 * @param {number} game
 * @param {number} level
 * @param {boolean} durationOnly
 * @param {() => Promise<void>} [intro]
 */
export async function prepare(game, level, durationOnly, intro) {
  if (!audio || audio.state === 'closed') {
    try {
      const session = 'audioSession' in navigator && navigator.audioSession
      if (session && typeof session === 'object' && 'type' in session) session.type = 'playback'
    } catch {
      // Se o navegador recusar o modo de reprodução, mantém a sessão de áudio predefinida.
    }
    audio = new AudioContext()
    audio.onstatechange = () => {
      // Uma suspensão anterior à primeira nota ainda pode ser notificada durante resume().
      if (soundEnd && !resuming && audio.state !== 'running' && audio.state !== 'closed') interruptAudio()
    }
  }
  resetAudio()
  // No Safari, resume() pode ficar pendente ou o relógio pode parar mesmo no estado running.
  const context = audio
  const channel = output
  // Ativa o áudio e a voz no toque, enquanto as gravações carregam.
  if (intro) context.resume().catch(() => {})
  const narration = intro?.()
  const pitch = level === 3 ? flute : piano.filter((_, i) => pitchPairs[level].some(pair => pair.includes(i)))
  const pitches = durationOnly ? [1] : game === 17 || game === 19 ? earPitches[level] : [0, 1, 2]
  if (durationOnly || game >= 16) game = 4
  const band = [...piano.slice(2, 5), 'flauta', 'flauta-mi', ...drums, 'violino', 'violino-sol']
  const path = [piano, [piano[1], piano[3], piano[5]], piano.slice(2, 5), flute][level]
  const sounds = [
    pitch, piano.slice(2, 5), instruments, drums, pitches.map(i => flute[i]), sources.map(recording), ['flauta'],
    ['flauta'], path, band, bandParts, [], piano.slice(1, level + 3), piano.slice(1, 5),
    [1, voiceCounts[level]].flatMap(count => [0, 1, 2, 3].map(i => 'canto-' + count + '-' + i)),
    percussion.map(recording)
  ]
  /** @param {string} name */
  async function load(name) {
    if (buffers.has(name)) return
    const response = await fetch('assets/' + name + '.mp3', { signal: AbortSignal.timeout?.(8000) })
    if (!response.ok) throw new Error(name)
    buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()))
  }
  const varyPitch = level === 3 && (game === 0 || game === 8)
  const vary = varyPitch || (level > 0 && [4, 6, 7].includes(game))
  const alternate = varyPitch ? trumpet : game === 4 ? pitches.map(i => trumpet[i]) : [trumpet[1]]
  const optional = ['harpa', 'harpa-la']
  if (game === 9) optional.push('bongo', 'trompete', 'xilofone', 'xilofone-sol')
  if (vary) optional.push(...alternate)
  if (game === 2) optional.push(...variants.filter(name => !optional.includes(name)))
  const needed = sounds[game].filter(name => !optional.includes(name))
  const extras = Promise.allSettled(optional.map(load))
  const downloads = Promise.allSettled(needed.map(load))
  if (narration) {
    await narration
    if (channel !== output) throw new Error('A ronda terminou.')
  }
  const before = context.currentTime
  let timer = 0
  const deadline = performance.now() + 2500
  try {
    await Promise.race([
      context.resume(),
      new Promise((_, reject) => { timer = window.setTimeout(reject, 2500) })
    ])
    while (context.state !== 'running' || context.currentTime <= before) {
      if (output !== channel || performance.now() >= deadline) throw new Error('O relógio do áudio não avançou.')
      await new Promise(resolve => setTimeout(resolve, 25))
    }
  } catch (error) {
    if (channel === output) {
      context.onstatechange = null
      context.close().catch(() => {})
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
  const results = await downloads
  if (![2, 5, 15].includes(game) && results.some(result => result.status === 'rejected')) throw new Error('sons')
  if (vary || game === 2 || game === 5 || game === 9) await extras
  const hasHarp = buffers.has('harpa') || buffers.has('harpa-la')
  const groups = []
  if (game === 2) {
    for (let i = 0; i < instruments.length; i++) {
      const { choices } = question(2, level, 0, 0, i)
      if (choices.every(id => buffers.has(recording(id)) || buffers.has(variants[id - 4]))) groups.push(i)
    }
    if (!groups.length) throw new Error('instrumentos')
  }
  const candidates = game === 15 ? percussion : game === 9 ? ensemble : level === 3 ? advancedSources : sources
  const pool = candidates.filter(id => id === 9 ? hasHarp : buffers.has(recording(id)))
  if (game === 15 && !pool.length) throw new Error('percussão')
  if (game === 5 && pool.length >= Math.min(4, level + 2)) {
    for (let i = 0; i < pool.length; i++) {
      const { choices } = question(game, level, 0, 0, i, false, pool)
      const animals = choices.filter(id => id >= 12 && id <= 15)
      const instruments = choices.filter(isInstrument)
      if (animals.length <= 1 && instruments.length >= (level === 3 ? 2 : 1)) groups.push(i)
    }
  }
  if (game === 5 && !groups.length) throw new Error('sons')
  let timbres = vary && alternate.every(name => buffers.has(name)) ? [flute, trumpet] : [flute]
  if (game === 8 && level < 3) timbres = [path]
  return { timbres, groups, pool }
}

export function resetAudio() {
  interrupted = false
  resuming = false
  soundEnd = 0
  if (!audio || audio.state === 'closed') return
  output?.disconnect()
  output = audio.createGain()
  output.gain.value = .62
  output.connect(audio.destination)
}

function interruptAudio() {
  resetAudio()
  interrupted = true
}

export function audioInterrupted() {
  return interrupted || audio.state !== 'running'
}

export function audioRemaining() {
  if (audio.state === 'closed') return 0
  return Math.max(0, soundEnd - audio.currentTime) * 1000
}

function resumeAudio() {
  if (resuming || audio.state === 'running' || audio.state === 'closed') return
  const channel = output
  resuming = true
  audio.resume().then(() => {
    if (output === channel) resuming = false
  }, () => {
    if (output !== channel) return
    resuming = false
    if (audio.state !== 'running') interruptAudio()
  })
}

/** @param {string} name @param {number} start */
function sample(name, start, duration = 0, volume = 1) {
  const buffer = buffers.get(name)
  if (!buffer) throw new Error(name)
  resumeAudio()
  const source = audio.createBufferSource()
  source.buffer = buffer
  const length = duration || buffer.duration
  const gain = audio.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.setValueAtTime(volume, start + length - Math.min(.25, length * .35))
  gain.gain.linearRampToValueAtTime(0, start + length)
  source.connect(gain).connect(output)
  soundEnd = Math.max(soundEnd, start + Math.min(length, buffer.duration))
  source.start(start)
  source.stop(start + length)
  return length
}

export function chime() {
  const now = audio.currentTime
  if (buffers.has('harpa-la')) sample('harpa-la', now, .83, .8)
  if (buffers.has('harpa')) sample('harpa', now + .18, .8, .45)
}

export function drum(i = 0) {
  sample(drums[i % 2], audio.currentTime, .43, .76)
}

/** @param {number} start @param {number} notesPerMinute @param {number[]} notes */
function melody(start, notesPerMinute, notes) {
  const gap = 60 / notesPerMinute
  notes.forEach((note, i) => sample(piano[note], start + gap * i, .47, .83))
  return gap * 3 + .47
}

/** @param {number} index @param {number} base @param {number} level */
export function comparison(index, base, level, sound = 'flauta') {
  const now = audio.currentTime + .025
  if (index === 36 || index === 37) {
    const middle = [.30, .39, .5, .67][level]
    const strong = base < 4 ? 1 : middle
    const weak = base < 4 ? middle : middle * middle
    const note = piano[base % 4 + 1]
    const secondStart = now + 1.15
    sample(note, now, .95, index === 36 ? strong : weak)
    sample(note, secondStart, .95, index === 36 ? weak : strong)
    return (secondStart - audio.currentTime) * 1000
  }
  if (index < 2) {
    const [low, high] = pitchPairs[level][base - 1]
    const first = index === 0 ? high : low
    const second = index === 0 ? low : high
    const secondStart = now + 1.24
    const notes = level < 3 ? piano : sound === trumpet[1] ? trumpet : flute
    sample(notes[first], now, 1.05)
    sample(notes[second], secondStart, 1.05)
    return (secondStart - audio.currentTime) * 1000
  }
  const factor = [2, 1.5, 1.35, 1.2][level]
  const ratio = index === 2 ? 1 / factor : factor
  const tune = Math.abs(base) - 1
  const tempo = [180, 210, 240][tune % 3]
  const first = base > 0 ? tempo : tempo / ratio
  const delay = melody(now, first, tunes[tune]) + .43
  return (delay + melody(now + delay, first * ratio, tunes[tune]) + .05) * 1000
}

/** @param {number} index @param {number} base @param {number} level */
export function example(index, base, level, sound = 'flauta') {
  const now = audio.currentTime + .025
  if (index === 36 || index === 37) return sample(piano[base % 4 + 1], now, 1, index === 36 ? .2 : 1) * 1000 + 60
  if (index === 38 || index === 39) {
    const count = index === 38 ? 1 : voiceCounts[level]
    return sample('canto-' + count + '-' + base, audio.currentTime, level === 3 ? 1.8 : 0) * 1000 + 60
  }
  if (index < 2) {
    const notes = level < 3 ? piano : sound === trumpet[1] ? trumpet : flute
    return sample(notes[index === 0 ? 0 : notes.length - 1], now, 1.05) * 1000 + 60
  }
  if (index < 4) return melody(now, index === 2 ? 144 : 288, tunes[Math.abs(base) - 1]) * 1000 + 60
  if (index === 26 || index === 27) return sample(sound, now, index === 26 ? shortLengths[level] : longLength) * 1000 + 60
  if (index >= 18 && index < 22) {
    const paths = [[0, 1, 2], [2, 1, 0], [0, 2, 0], [2, 0, 2]]
    const step = level === 0 ? 2 : 1
    const wind = sound === trumpet[1] ? trumpet : flute
    paths[index - 18].forEach((note, i) => sample(level === 3 ? wind[note] : piano[base + note * step], now + i * .58, .54))
    return 1830
  }
  const alt = variants[index - 4]
  const normal = recording(index)
  const name = (base || !buffers.has(normal)) && buffers.has(alt) ? alt : normal
  if (level === 3) {
    // O ataque lento do violino reduz o volume médio do primeiro segundo.
    const volume = name === 'violino' ? 2.4 : name === 'violino-sol' ? 1.7 : 1
    return sample(name, audio.currentTime, 1, volume) * 1000 + 60
  }
  const sustained = [5, 6, 8].includes(index)
  return sample(name, audio.currentTime, sustained ? 1.7 : 0) * 1000 + 60
}

/** @param {number[]} beats */
export function playBeats(beats) {
  let time = audio.currentTime + .04
  sample(drums[0], time, .43, .76)
  beats.forEach((gap, i) => {
    time += gap / 1000
    sample(drums[(i + 1) % 2], time, .43, .76)
  })
}

export const noteGap = 810

/** @param {number[][][]} pair @param {string[]} notes */
export function comparePair(pair, notes) {
  const gap = noteGap / 1000
  const separation = pair[0].length * gap + .52
  const now = audio.currentTime + .03
  pair.forEach((sequence, n) => {
    sequence.forEach(([note, length], i) => sample(notes[note], now + n * separation + i * gap, length))
  })
  return separation * 1000
}

export const pulse = 820

/** @param {number[]} pattern */
export function playStrokes(pattern, sound = 'flauta', delay = 0) {
  if (!pattern.some(Boolean)) resumeAudio()
  const start = audio.currentTime + .04 + delay / 1000
  pattern.forEach((count, i) => {
    if (!count) return
    const interval = pulse / 1000 / count
    for (let j = 0; j < count; j++) {
      sample(sound, start + i * pulse / 1000 + j * interval, interval * .87)
    }
  })
}

/** @param {number[][]} train */
export function compareRhythms(train, sound = 'flauta') {
  const delay = train[0].length * pulse + 550
  playStrokes(train[0], sound)
  playStrokes(train[1], sound, delay)
  return delay
}

/** @param {number[]} choices @param {number} changed @param {number} tune @param {number} level @param {boolean} enters */
export function listenToBand(choices, changed, tune, level, enters) {
  const keys = tunes[tune]
  const beat = level === 3 ? .34 : .6
  const delay = level === 3 ? 1800 : 3000
  const start = audio.currentTime + .08
  for (const part of [0, 1]) {
    const plays = (id = 0) => choices.includes(id) && (changed !== id || Boolean(part) === enters)
    keys.forEach((key, i) => {
      const time = start + part * delay / 1000 + i * beat
      if (plays(4)) sample(piano[key], time, beat, .48)
      if (plays(5) && i % 2 === 0) sample(key === 3 ? 'flauta-mi' : 'flauta', time, beat * 1.8, .45)
      if (plays(6) && i % 2 === 0) sample(key === 3 ? 'violino-sol' : 'violino', time, beat * 2, .54)
      if (plays(7) && (i % 2 === 0 || key === 4)) sample(drums[i % 2], time, beat * .8, .34)
      if (plays(8) && i % 2) sample('trompete', time, beat * .8, .33)
      if (plays(10)) sample(key === 3 && buffers.has('xilofone-sol') ? 'xilofone-sol' : 'xilofone', time, beat * .7, .42)
      if (plays(46) && (i % 2 || key === 2)) pulseHit(46, time, .41)
    })
  }
  return delay
}

/** @param {number[]} score */
export function playScore(score) {
  const size = score.length / 2
  const start = audio.currentTime + .06
  for (let pass = 0; pass < 2; pass++) {
    score.forEach((id, i) => {
      if (id <= 0) return
      const beat = pass * size + i % size
      sample(recording(id), start + beat * pulse / 1000, .74, id === 6 ? 1.15 : .7)
    })
  }
  return start * 1000
}

/** @param {number[]} keys */
export function playKeys(keys, sounds = piano.slice(1)) {
  const start = audio.currentTime + .025
  keys.forEach((key, i) => sample(sounds[key], start + i * .65, .56))
  return start * 1000
}

/** @param {number} instrument */
export function pulseHit(instrument, time = audio.currentTime, volume = .3) {
  const name = recording(instrument)
  const gain = name === 'triangulo' ? 1.6 : name === 'bongo' ? 1.4 : name === 'xilofone' ? 1.1 : 1
  // A segunda batida da gravação do bongó começa aos 300 ms.
  sample(name, time, .27, volume * gain)
}

/** @param {number} gap @param {number} accent @param {number} instrument */
export function playPulse(gap, accent, instrument) {
  const start = audio.currentTime + .1
  for (let i = 0; i < 12; i++) {
    pulseHit(instrument, start + i * gap / 1000, i % accent ? .46 : .88)
  }
  return start * 1000
}

export function audioTime() {
  return audio.currentTime * 1000
}

/** @param {number} time @param {number} gap @param {number} level */
export function pulseBeat(time, gap, level) {
  const beat = Math.round(time / gap)
  const tolerance = gap * [.46, .425, .29, .29][level]
  if (beat < 0 || beat >= 8 || Math.abs(time - beat * gap) > tolerance) return -1
  return beat
}

/** @param {number[]} taps @param {number} gap @param {number} level */
export function inTime(taps, gap, level) {
  const beats = new Map()
  for (const time of taps) {
    const beat = pulseBeat(time, gap, level)
    if (beat >= 0 && !beats.has(beat)) beats.set(beat, time)
  }
  if (beats.size < 5 + level || taps.length > Math.max(8, beats.size + 2)) return false
  const first = Math.min(...beats.keys())
  const last = Math.max(...beats.keys())
  const average = (beats.get(last) - beats.get(first)) / (last - first)
  const margin = .16 * gap
  if (Math.abs(average - gap) > margin) return false

  // Um andamento regular diferente pode voltar a coincidir com o tambor.
  // Os dois toques extra permitidos não devem esconder esse desvio.
  /** @param {number[]} times @param {number} extras @returns {boolean} */
  function offTempo(times, extras) {
    const mean = (times[times.length - 1] - times[0]) / (times.length - 1)
    if (Math.abs(mean - gap) > margin &&
        times.every((time, i) => Math.abs(time - times[0] - i * mean) <= margin)) return true
    if (!extras || times.length === beats.size) return false
    const hits = times.map(time => pulseBeat(time, gap, level))
    return hits.some((beat, i) => {
      if (beat >= 0 && hits.indexOf(beat) === hits.lastIndexOf(beat)) return false
      return offTempo(times.filter((_, n) => n !== i), extras - 1)
    })
  }
  return !offTempo(taps, 2)
}
