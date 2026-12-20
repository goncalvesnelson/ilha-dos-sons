export const games = ['Grave ou agudo', 'Lento ou rápido', 'Instrumentos', 'Ritmo', 'Ouvido musical', 'Quem fez este som?', 'Desenha o ritmo', 'Comboio dos ritmos', 'Caminho da melodia', 'Quem desapareceu?', 'O maestro']
export const names = [
  'Grave', 'Agudo', 'Lento', 'Rápido',
  'Piano', 'Flauta', 'Violino', 'Tambor', 'Trompete', 'Harpa', 'Xilofone', 'Triângulo',
  'Gato', 'Cão', 'Ovelha', 'Vaca', 'Iguais', 'Diferentes', 'Sobe', 'Desce', 'Monte', 'Vale'
]
const instruments = ['piano', 'flauta', 'violino', 'tambor', 'trompete', 'harpa', 'xilofone', 'triangulo']
const variants = ['piano-G4', 'flauta-mi', 'violino-sol', 'tambor2', 'trompete-fa', 'harpa-la', 'xilofone-sol', 'triangulo2']
const animals = ['gato', 'cao', 'ovelha', 'vaca']
const piano = ['piano-C3', 'piano-G3', 'piano', 'piano-G4', 'piano-C5', 'piano-G5', 'piano-C6']
const flute = ['flauta-la', 'flauta', 'flauta-mi']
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

/** @param {number} mode @param {number} level @param {number} count @param {boolean} different */
export function pairFor(mode, level, count, different) {
  const high = [2, 2, 1][level]
  const low = level === 1 ? 1 : 0
  const short = [.24, .33, .42][level]
  const first = Array.from({ length: count }, () => [
    mode === 1 ? 1 : (Math.random() < .5 ? low : high),
    mode === 0 ? .48 : (Math.random() < .5 ? short : .67)
  ])
  const second = first.map(note => [...note])
  if (different) {
    const note = second[Math.floor(Math.random() * count)]
    const change = mode === 2 ? Math.floor(Math.random() * 3) : mode
    if (change !== 1) note[0] = note[0] === low ? high : low
    if (change !== 0) note[1] = note[1] === short ? .67 : short
  }
  return [first, second]
}

/** @param {number} game @param {number} level @param {number} round @param {number} index */
export function question(game, level, round, index, group = 0) {
  const size = level + 2
  if (game === 4) {
    const mode = round % 3
    const count = mode === 2 ? level + 2 : level + 1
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
    const pool = game === 2 ? [4, 7, 5, 6, 8, 10, 9, 11] : [12, 13, 14, 15]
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
/** @type {Map<string, AudioBuffer>} */
const buffers = new Map()

/** @param {number} game */
export async function prepare(game) {
  audio ??= new AudioContext()
  resetAudio()
  await audio.resume()
  const sounds = [
    piano, piano, instruments, drums, flute, animals, ['flauta'],
    ['flauta'], piano, [...piano, ...flute, ...drums, 'violino', 'violino-sol'], bandParts,
    [...piano, ...flute, ...drums, 'violino', 'violino-sol']
  ]
  /** @param {string} name */
  async function load(name) {
    if (buffers.has(name)) return
    const response = await fetch('assets/' + name + '.mp3')
    if (!response.ok) throw new Error(name)
    buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()))
  }
  const optional = ['harpa', 'harpa-la']
  if (game === 2) optional.push(...variants.filter(name => !optional.includes(name)))
  const needed = sounds[game].filter(name => !optional.includes(name))
  const extras = Promise.allSettled(optional.map(load))
  await Promise.all(needed.map(load))
  if (game === 2) {
    await extras
    if (!buffers.has('harpa') && !buffers.has('harpa-la')) throw new Error('harpa')
  }
}

export function resetAudio() {
  if (!audio) return
  output?.disconnect()
  output = audio.createGain()
  output.gain.value = .62
  output.connect(audio.destination)
}

/** @param {string} name @param {number} start */
function sample(name, start, duration = 0, volume = 1) {
  const buffer = buffers.get(name)
  if (!buffer) throw new Error(name)
  const source = audio.createBufferSource()
  source.buffer = buffer
  const length = duration || buffer.duration
  const gain = audio.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.setValueAtTime(volume, start + length - Math.min(.25, length * .35))
  gain.gain.linearRampToValueAtTime(0, start + length)
  source.connect(gain).connect(output)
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

/** @param {number} index @param {number} base @param {number} level */
export function example(index, base, level) {
  const now = audio.currentTime + .025
  if (index < 2) {
    const [low, reference, high] = registers[level][Math.abs(base) - 1]
    const first = base > 0 ? reference : index === 0 ? high : low
    const second = base < 0 ? reference : index === 0 ? low : high
    sample(piano[first], now, 1.05)
    sample(piano[second], now + 1.24, 1.05)
    return 2350
  }
  if (index < 4) {
    const factor = [2, 1.5, 1.35][level]
    const play = (start = 0, bpm = 100) => {
      const gap = 30 / bpm
      const melody = [2, 3, 4, 3]
      melody.forEach((note, i) => sample(piano[note], start + gap * i, .47, .83))
      return gap * 3 + .47
    }
    const ratio = index === 2 ? 1 / factor : factor
    const first = base > 0 ? base : -base / ratio
    const delay = play(now, first) + .43
    return (delay + play(now + delay, first * ratio) + .05) * 1000
  }
  if (index >= 18) {
    const paths = [[0, 1, 2], [2, 1, 0], [0, 2, 0], [2, 0, 2]]
    const step = level === 0 ? 2 : 1
    paths[index - 18].forEach((note, i) => sample(piano[base + note * step], now + i * .58, .54))
    return 1830
  }
  const alt = variants[index - 4]
  const normal = index < 12 ? instruments[index - 4] : animals[index - 12]
  const name = (base || !buffers.has(normal)) && buffers.has(alt) ? alt : normal
  const sustained = [5, 6, 8].includes(index)
  return sample(name, now, sustained ? 1.7 : 0) * 1000 + 60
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

/** @param {boolean[]} tracks @param {number} bpm @param {number} beat @param {number} time */
export function playStep(tracks, bpm, beat, time) {
  const step = 30 / bpm
  const start = Math.max(time, audio.currentTime + .025)
  const melody = [2, 3, 4, 3, 5, 4, 3, 4, 3, 4, 5, 4, 3, 2, 1, 2]
  const i = beat % 8
  if (tracks[0]) sample(piano[melody[beat % 16]], start, step * 2, .5)
  if (tracks[1] && i % 2 === 0) sample(flute[[1, 2, 0, 1][i / 2]], start, step * 2, .48)
  if (tracks[2] && i % 4 === 0) sample(i === 0 ? 'violino-sol' : 'violino', start, step * 4, .44)
  if (tracks[3] && [0, 3, 4, 6].includes(i)) sample(drums[i === 0 || i === 4 ? 0 : 1], start, .4, .32)
  const next = start + step
  return { time: next, wait: (next - audio.currentTime - .09) * 1000 }
}

/** @param {number[][][]} pair */
export function comparePair(pair) {
  const gap = .81
  const separation = pair[0].length * gap + .52
  const now = audio.currentTime + .03
  pair.forEach((sequence, n) => {
    sequence.forEach(([note, length], i) => sample(flute[note], now + n * separation + i * gap, length))
  })
  return separation * 1000
}

export const pulse = 820

/** @param {number[]} pattern */
export function playStrokes(pattern, delay = 0) {
  const start = audio.currentTime + .04 + delay / 1000
  pattern.forEach((count, i) => {
    const interval = pulse / 1000 / count
    for (let j = 0; j < count; j++) {
      sample('flauta', start + i * pulse / 1000 + j * interval, interval * .87)
    }
  })
}

/** @param {number[][]} train */
export function compareRhythms(train) {
  const delay = train[0].length * pulse + 550
  playStrokes(train[0])
  playStrokes(train[1], delay)
  return delay
}

/** @param {number[]} choices @param {number} missing */
export function listenToBand(choices, missing) {
  const delay = 3000
  const start = audio.currentTime + .08
  for (const part of [0, 1]) {
    const tracks = bandParts.map((_, i) => choices.includes(i + 4) && !(part && missing === i + 4))
    for (let beat = 0; beat < 8; beat++) playStep(tracks, 100, beat, start + part * 3 + beat * .3)
  }
  return delay
}
