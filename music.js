export const games = ['Grave ou agudo', 'Lento ou rápido', 'Instrumentos', 'Ritmo', 'Ouvido musical', 'Que som é este?', 'Desenha o ritmo', 'Comboio dos ritmos', 'Caminho da melodia', 'Quem desapareceu?', 'O maestro', 'Curto ou longo?', 'Memória musical', 'Forte ou fraco', 'Vozes', 'Pulsação']
export const names = [
  'Grave', 'Agudo', 'Lento', 'Rápido',
  'Piano', 'Flauta', 'Violino', 'Tambor', 'Trompete', 'Harpa', 'Xilofone', 'Triângulo',
  'Gato', 'Cão', 'Ovelha', 'Vaca', 'Iguais', 'Diferentes', 'Sobe', 'Desce', 'Sobe e desce', 'Desce e sobe',
  'Bicicleta', 'Torneira', 'Carro', 'Porta', 'Curto', 'Longo',
  'Tuba', 'Clarinete', 'Pratos', 'Guizos', 'Relógio', 'Comboio', 'Tesoura', 'Aspirador',
  'Mais fraco', 'Mais forte', 'Uma voz', 'Várias vozes'
]
const instruments = ['piano', 'flauta', 'violino', 'tambor', 'trompete', 'harpa', 'xilofone', 'triangulo']
const variants = ['piano-G4', 'flauta-mi', 'violino-sol', 'tambor2', 'trompete-fa', 'harpa-la', 'xilofone-sol', 'triangulo2']
const animals = ['gato', 'cao', 'ovelha', 'vaca']
const objects = ['bicicleta', 'torneira', 'carro', 'porta']
export const sources = [
  4, 22, 5, 12, 6, 23, 7, 24, 8, 13, 9, 25,
  10, 32, 11, 14, 28, 33, 29, 34, 30, 15, 31, 35
]
const piano = ['piano-C3', 'piano-G3', 'piano', 'piano-G4', 'piano-C5', 'piano-G5', 'piano-C6']
const flute = ['flauta-la', 'flauta', 'flauta-mi']
const trumpet = ['trompete', 'trompete-fa', 'trompete-la']
const otherSounds = ['tuba', 'clarinete', 'pratos', 'guizos', 'relogio', 'comboio', 'tesoura', 'aspirador']
const drums = ['tambor', 'tambor2']
export const bandParts = instruments.slice(0, 4)
const registers = [
  [[0, 3, 6]],
  [[0, 2, 4], [1, 3, 5], [2, 4, 6]],
  [[0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4, 5], [4, 5, 6]]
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

export const dictations = [[...mixed(2), ...mixed(3)], rhythms[2], rhythms[3]]
export const rests = [[], dictations[0], mixed(4)].map(patterns =>
  patterns.map((notes, i) => {
    const pattern = [...notes]
    pattern.splice(1 + i % (notes.length - 1), 0, 0)
    return pattern
  }))
const shortLengths = [.24, .33, .42]
const longLength = .67

/** @param {number} size @param {number} count */
export function order(size, count) {
  const values = Array.from({ length: count }, (_, i) => i % size)
  const offset = Math.floor(Math.random() * size)
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const previous = values[i]
    values[i] = values[j]
    values[j] = previous
  }
  return values.map(value => (value + offset) % size)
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
  const high = [2, 2, 1][level]
  const low = level === 1 ? 1 : 0
  const short = shortLengths[level]
  const first = Array.from({ length: count }, () => [
    mode === 1 ? 1 : (Math.random() < .5 ? low : high),
    mode === 0 ? .48 : (Math.random() < .5 ? short : longLength)
  ])
  const second = first.map(note => [...note])
  if (different) {
    const note = second[Math.floor(Math.random() * count)]
    const change = mode === 2 ? Math.floor(Math.random() * 3) : mode
    if (change !== 1) note[0] = note[0] === low ? high : low
    if (change !== 0) note[1] = note[1] === short ? longLength : short
  }
  return [first, second]
}

/** @param {number} game @param {number} level @param {number} round @param {number} index */
export function question(game, level, round, index, group = 0, durationOnly = false, availableSounds = sources) {
  const size = level + 2
  if (durationOnly) {
    const ratio = [1.85, 1.65, 1.4][level]
    const middle = .45
    const lengths = Math.random() < .5 ? [middle, middle / ratio] : [middle * ratio, middle]
    if (index === 1) lengths.reverse()
    const pair = lengths.map(length => [[1, length]])
    return { choices: [26, 27], answer: 26 + index, beats: [], base: 0, pair }
  }
  if (game === 13 || game === 14) {
    const choices = game === 13 ? [36, 37] : [38, 39]
    return { choices, answer: choices[index], beats: [], base: (group + round) % 4 }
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
  if (game === 8 || game === 9) {
    const choices = Array.from({ length: size }, (_, i) => game === 8 ? 18 + i : 4 + (group + i) % 4)
    return { choices, beats: [], answer: choices[index], base: (round + group) % 3 }
  }
  if (game === 3) {
    const unit = [520, 410, 350][level]
    const beats = rhythms[level][index].map(value => value * unit)
    return { choices: [], beats, answer: 7, base: 0 }
  }
  if (game === 2 || game === 5) {
    const pool = game === 2 ? [4, 7, 5, 6, 8, 10, 9, 11] : availableSounds
    const choices = Array.from({ length: size }, (_, i) => pool[(group + i) % pool.length])
    return { choices, beats: [], answer: choices[index], base: game === 2 ? Math.floor(round / size) % 2 : 0 }
  }
  const choices = game === 0 ? [0, 1] : [2, 3]
  const anchor = game === 0 ? 1 + Math.floor(Math.random() * registers[level].length) : [90, 105, 120][round % 3]
  const base = Math.random() < .5 ? anchor : -anchor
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
  const tolerance = level === 2 ? .29 : .32
  return beats.every((gap, i) => Math.abs(gaps[i] - gap * scale) <= gap * scale * tolerance)
}

/** @type {AudioContext} */
let audio
/** @type {GainNode} */
let output
let interrupted = false
let soundEnd = 0
/** @type {Map<string, AudioBuffer>} */
const buffers = new Map()

/** @param {number} index */
function recording(index) {
  if (index >= 28) return otherSounds[index - 28]
  if (index >= 22) return objects[index - 22]
  return index < 12 ? instruments[index - 4] : animals[index - 12]
}

/** @param {number} game @param {number} level @param {boolean} durationOnly */
export async function prepare(game, level, durationOnly) {
  if (!audio || audio.state === 'closed') {
    try {
      const session = 'audioSession' in navigator && navigator.audioSession
      if (session && typeof session === 'object' && 'type' in session) session.type = 'playback'
    } catch {
      // Se o navegador recusar o modo de reprodução, mantém a sessão de áudio predefinida.
    }
    audio = new AudioContext()
    audio.onstatechange = () => {
      // O relógio do áudio pode parar enquanto o jogo avança para a resposta.
      if (audio.state !== 'running' && audio.state !== 'closed') interruptAudio()
    }
  }
  resetAudio()
  // No Safari, resume() pode ficar pendente ou o relógio pode parar mesmo no estado running.
  const context = audio
  const channel = output
  const before = context.currentTime
  let timer = 0
  const deadline = performance.now() + 2500
  try {
    await Promise.race([
      context.resume(),
      new Promise((_, reject) => { timer = window.setTimeout(reject, 2500) })
    ])
    while (context.currentTime <= before) {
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
  const band = [...piano, ...flute, ...drums, 'violino', 'violino-sol']
  const sounds = [
    piano, piano.slice(2, 5), instruments, drums, durationOnly ? ['flauta'] : flute, sources.map(recording), ['flauta'],
    ['flauta'], piano, band, bandParts, [], piano, piano,
    [1, 4 - level].flatMap(count => [0, 1, 2, 3].map(i => 'canto-' + count + '-' + i)),
    drums
  ]
  /** @param {string} name */
  async function load(name) {
    if (buffers.has(name)) return
    const response = await fetch('assets/' + name + '.mp3', { signal: AbortSignal.timeout?.(8000) })
    if (!response.ok) throw new Error(name)
    buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()))
  }
  const vary = level > 0 && [4, 6, 7].includes(game)
  const alternate = game === 4 && !durationOnly ? trumpet : [trumpet[1]]
  const optional = ['harpa', 'harpa-la']
  if (vary) optional.push(...alternate)
  if (game === 2) optional.push(...variants.filter(name => !optional.includes(name)))
  const needed = sounds[game].filter(name => !optional.includes(name))
  const extras = Promise.allSettled(optional.map(load))
  const downloads = needed.map(load)
  if (game === 5) await Promise.allSettled(downloads)
  else await Promise.all(downloads)
  if (vary || game === 2 || game === 5) await extras
  const hasHarp = buffers.has('harpa') || buffers.has('harpa-la')
  if (game === 2 && !hasHarp) throw new Error('harpa')
  const groups = []
  const pool = sources.filter(id => id === 9 ? hasHarp : buffers.has(recording(id)))
  if (game === 5 && pool.length >= level + 2) {
    for (let i = 0; i < pool.length; i++) {
      const { choices } = question(game, level, 0, 0, i, false, pool)
      const animals = choices.filter(id => id >= 12 && id <= 15)
      const hasInstrument = choices.some(id => id < 12 || id >= 28 && id <= 31)
      if (animals.length <= 1 && hasInstrument) groups.push(i)
    }
  }
  if (game === 5 && !groups.length) throw new Error('sons')
  const timbres = vary && alternate.every(name => buffers.has(name)) ? [flute, trumpet] : [flute]
  return { timbres, groups, pool }
}

export function resetAudio() {
  if (!audio || audio.state === 'closed') return
  interrupted = false
  soundEnd = 0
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
  return Math.max(0, soundEnd - audio.currentTime) * 1000
}

function resumeAudio() {
  if (audio.state === 'running' || audio.state === 'closed') return
  const channel = output
  audio.resume().catch(() => {
    if (output === channel && audio.state !== 'running') interruptAudio()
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

/** @param {number} start @param {number} notesPerMinute */
function melody(start, notesPerMinute) {
  const gap = 60 / notesPerMinute
  const notes = [2, 3, 4, 3]
  notes.forEach((note, i) => sample(piano[note], start + gap * i, .47, .83))
  return gap * 3 + .47
}

/** @param {number} index @param {number} base @param {number} level */
export function comparison(index, base, level) {
  const now = audio.currentTime + .025
  if (index === 36 || index === 37) {
    const quiet = [.18, .32, .5][level]
    const note = piano[base + 1]
    const secondStart = now + 1.15
    sample(note, now, .95, index === 36 ? 1 : quiet)
    sample(note, secondStart, .95, index === 36 ? quiet : 1)
    return (secondStart - audio.currentTime) * 1000
  }
  if (index < 2) {
    const [low, reference, high] = registers[level][Math.abs(base) - 1]
    const first = base > 0 ? reference : index === 0 ? high : low
    const second = base < 0 ? reference : index === 0 ? low : high
    const secondStart = now + 1.24
    sample(piano[first], now, 1.05)
    sample(piano[second], secondStart, 1.05)
    return (secondStart - audio.currentTime) * 1000
  }
  const factor = [2, 1.5, 1.35][level]
  const ratio = index === 2 ? 1 / factor : factor
  const first = 2 * (base > 0 ? base : -base / ratio)
  const delay = melody(now, first) + .43
  return (delay + melody(now + delay, first * ratio) + .05) * 1000
}

/** @param {number} index @param {number} base @param {number} level */
export function example(index, base, level, sound = 'flauta') {
  const now = audio.currentTime + .025
  if (index === 36 || index === 37) return sample(piano[base + 1], now, 1, index === 36 ? .2 : 1) * 1000 + 60
  if (index === 38 || index === 39) {
    const count = index === 38 ? 1 : 4 - level
    return sample('canto-' + count + '-' + base, audio.currentTime) * 1000 + 60
  }
  if (index < 2) return sample(index === 0 ? 'piano-C3' : 'piano-C6', now, 1.05) * 1000 + 60
  if (index < 4) return melody(now, index === 2 ? 144 : 288) * 1000 + 60
  if (index === 26 || index === 27) return sample(sound, now, index === 26 ? shortLengths[level] : longLength) * 1000 + 60
  if (index >= 18 && index < 22) {
    const paths = [[0, 1, 2], [2, 1, 0], [0, 2, 0], [2, 0, 2]]
    const step = level === 0 ? 2 : 1
    paths[index - 18].forEach((note, i) => sample(piano[base + note * step], now + i * .58, .54))
    return 1830
  }
  const alt = variants[index - 4]
  const normal = recording(index)
  const name = (base || !buffers.has(normal)) && buffers.has(alt) ? alt : normal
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

/** @param {number[]} choices @param {number} missing */
export function listenToBand(choices, missing) {
  const keys = [2, 3, 4, 3, 5, 4, 3, 4]
  const wind = [1, 2, 0, 1]
  const delay = 3000
  const start = audio.currentTime + .08
  for (const part of [0, 1]) {
    const tracks = bandParts.map((_, i) => choices.includes(i + 4) && !(part && missing === i + 4))
    keys.forEach((key, i) => {
      const time = start + part * 3 + i * .3
      if (tracks[0]) sample(piano[key], time, .6, .5)
      if (tracks[1] && i % 2 === 0) sample(flute[wind[i / 2]], time, .6, .48)
      if (tracks[2] && i % 4 === 0) sample(i === 0 ? 'violino-sol' : 'violino', time, 1.2, .44)
      if (tracks[3] && [0, 3, 4, 6].includes(i)) sample(drums[i % 4 === 0 ? 0 : 1], time, .4, .32)
    })
  }
  return delay
}

/** @param {number[]} keys */
export function playKeys(keys) {
  const start = audio.currentTime + .025
  keys.forEach((key, i) => sample(piano[key + 1], start + i * .65, .56))
  return start * 1000
}

/** @param {number} gap */
export function playPulse(gap) {
  const start = audio.currentTime + .1
  for (let i = 0; i < 12; i++) {
    sample(drums[0], start + i * gap / 1000, .35, i % 4 ? .66 : .88)
  }
  return start * 1000
}

export function audioTime() {
  return audio.currentTime * 1000
}

/** @param {number} time @param {number} gap @param {number} level */
export function pulseBeat(time, gap, level) {
  const beat = Math.round(time / gap)
  const tolerance = gap * [.46, .425, .29][level]
  if (beat < 0 || beat >= 8 || Math.abs(time - beat * gap) > tolerance) return -1
  return beat
}

/** @param {number[]} taps @param {number} gap @param {number} level */
export function inTime(taps, gap, level) {
  const beats = new Set(taps.map(time => pulseBeat(time, gap, level)))
  beats.delete(-1)
  return beats.size >= 5 + level && taps.length <= Math.max(8, beats.size + 2)
}
