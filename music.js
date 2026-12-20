export const games = ['Grave ou agudo', 'Lento ou rápido', 'Instrumentos', 'Ritmo', 'Ouvido musical']
export const names = ['Grave', 'Agudo', 'Lento', 'Rápido', 'Piano', 'Flauta', 'Violino', 'Tambor', 'Iguais', 'Diferentes']
export const samples = ['piano', 'flauta', 'violino', 'tambor']

const rhythms = [
  [[640], [500], [760]],
  [[520, 520], [440, 880], [880, 440], [600, 600]],
  [[400, 800, 400], [800, 400, 400], [400, 400, 800], [380, 760, 760], [720, 720, 360]]
]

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

/** @param {number} game @param {number} level @param {number} round @param {number} index */
export function question(game, level, round, index) {
  const size = level + 2
  if (game === 4) {
    const mode = round % 3
    const count = mode === 2 ? level + 2 : level + 1
    const first = Array.from({ length: count }, () => [
      mode === 1 ? 392 : (Math.random() < .5 ? 330 : 494),
      mode === 0 ? .36 : (Math.random() < .5 ? .21 : .52)
    ])
    const second = first.map(note => [...note])
    const answer = 8 + index
    if (answer === 9) {
      const note = second[Math.floor(Math.random() * count)]
      const change = mode === 2 ? Math.floor(Math.random() * 3) : mode
      if (change !== 1) note[0] = note[0] === 330 ? 494 : 330
      if (change !== 0) note[1] = note[1] === .21 ? .52 : .21
    }
    return { choices: [8, 9], answer, beats: [], base: 0, pair: [first, second] }
  }
  if (game === 3) {
    const patterns = rhythms[level]
    let pattern = (round + index) % patterns.length
    if (level === 1 && round < 2) pattern = 0
    if (level === 1 && round === 2) pattern = index ? 1 : 2
    return { choices: [], beats: patterns[pattern], answer: 7, base: 0 }
  }
  if (game === 2) {
    const choices = [4, 7, 5, 6].slice(0, size)
    return { choices, beats: [], answer: choices[index], base: 0 }
  }
  const choices = game === 0 ? [0, 1] : [2, 3]
  const answer = choices[index]
  const base = game === 0 ? [330, 392, 440, 523][Math.floor(Math.random() * 4)] : [92, 104, 120][round % 3]
  return { choices, beats: [], answer, base }
}

/** @param {number[]} taps @param {number[]} beats @param {number} level */
export function matches(taps, beats, level) {
  if (taps.length !== beats.length + 1) return false
  const elapsed = taps[taps.length - 1] - taps[0]
  const scale = elapsed / beats.reduce((a, b) => a + b, 0)
  if (scale < .55 || scale > 1.65) return false
  const tolerance = level === 2 ? .29 : .32
  return beats.every((gap, i) => Math.abs(taps[i + 1] - taps[i] - gap * scale) <= gap * scale * tolerance)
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
  const needed = game === 3 ? ['tambor'] : game === 2 || game === 5 ? samples : []
  await Promise.all(needed.map(async name => {
    if (buffers.has(name)) return
    const response = await fetch('assets/' + name + '.mp3')
    if (!response.ok) throw new Error(name)
    buffers.set(name, await audio.decodeAudioData(await response.arrayBuffer()))
  }))
}

export function resetAudio() {
  if (!audio) return
  output?.disconnect()
  output = audio.createGain()
  output.gain.value = .62
  output.connect(audio.destination)
}

/** @param {number} frequency @param {number} start @param {number} duration */
function tone(frequency, start, duration, sustain = false) {
  const source = audio.createOscillator()
  source.type = 'triangle'
  source.frequency.value = frequency
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(.26, start + .024)
  if (sustain) gain.gain.setValueAtTime(.26, start + duration - .06)
  gain.gain.exponentialRampToValueAtTime(.001, start + duration)
  source.connect(gain).connect(output)
  source.start(start)
  source.stop(start + duration)
}

export function chime() {
  const start = audio.currentTime
  for (const [i, hz] of [523, 659, 784].entries()) tone(hz, start + i * .12, .43)
}

/** @param {number} index @param {number} start */
function sample(index, start, pitch = 0, duration = 1.25, volume = 1) {
  const buffer = buffers.get(samples[index])
  if (!buffer) return
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = 2 ** (pitch / 12)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(volume, start)
  gain.gain.setValueAtTime(volume, start + duration * .7)
  gain.gain.linearRampToValueAtTime(0, start + duration)
  source.connect(gain).connect(output)
  source.start(start)
  source.stop(start + duration)
}

export function drum() {
  sample(3, audio.currentTime, 0, .35, .68)
}

/** @param {number} index @param {number} base @param {number} level @param {boolean} compare */
export function example(index, base, level, compare) {
  const now = audio.currentTime
  const direction = index % 2 ? 1 : -1
  if (index < 2) {
    const semitones = [12, 7, 4][level]
    if (compare) tone(base, now, .72)
    const delay = compare ? .86 : 0
    tone(base * 2 ** (direction * semitones / 12), now + delay, .78)
    return (delay + .8) * 1000
  }
  if (index < 4) {
    const factor = [2, 1.5, 1.35][level] ** direction
    const melody = [392, 494, 440, 523]
    const play = (start = 0, bpm = 100) => {
      const gap = 30 / bpm
      melody.forEach((hz, i) => tone(hz, start + gap * i, .28))
      return gap * 3 + .3
    }
    const delay = compare ? play(now, base) + .38 : 0
    return (delay + play(now + delay, base * factor)) * 1000
  }
  sample(index - 4, now)
  return index === 7 ? 650 : 1250
}

/** @param {number[]} beats */
export function playBeats(beats) {
  let time = audio.currentTime + .04
  sample(3, time, 0, .35, .68)
  for (const gap of beats) {
    time += gap / 1000
    sample(3, time, 0, .35, .68)
  }
}

/** @param {boolean[]} tracks @param {number} bpm */
export function playBar(tracks, bpm) {
  const step = 30 / bpm
  const now = audio.currentTime + .03
  for (let i = 0; i < 8; i++) {
    const start = now + step * i
    if (tracks[0]) sample(0, start, [0, 4, 7, 9, 7, 4, 2, 4][i], step * 1.5, .65)
    if (tracks[1] && i % 2 === 0) sample(1, start, i < 4 ? 7 : 4, step * 2, .5)
    if (tracks[2] && i % 4 === 0) sample(2, start, i === 0 ? 0 : -5, step * 4, .45)
    if (tracks[3] && [0, 3, 4, 6].includes(i)) sample(3, start, 0, .28, .36)
  }
  return step * 8000
}

/** @param {number[][][]} pair */
export function comparePair(pair) {
  const gap = .69
  const separation = pair[0].length * gap + .52
  pair.forEach((sequence, n) => {
    sequence.forEach(([hz, length], i) => tone(hz, audio.currentTime + n * separation + i * gap, length, true))
  })
  return separation * 1000
}
