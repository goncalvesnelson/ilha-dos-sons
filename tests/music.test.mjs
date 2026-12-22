import { test } from 'node:test'
import assert from 'node:assert/strict'
import { binaryOrder, inTime, question, matches, order, pairFor, rhythms, dictations, rests, sources } from '../music.js'

test('As rondas variam as respostas e respeitam o nível escolhido', () => {
  for (const level of [0, 1, 2, 3]) {
    for (const game of [0, 1, 2, 4, 5, 13, 14]) {
      const size = game === 2 || game === 5 ? Math.min(4, level + 2) : 2
      for (const length of [3, 5, 7]) {
        const sequence = order(size, length)
        for (let i = 0; i < length; i += size) {
          const block = sequence.slice(i, i + size)
          assert.equal(new Set(block).size, block.length)
          if (i) assert.notEqual(block[0], sequence[i - 1])
        }
        const questions = sequence.map((answer, i) => question(game, level, i, answer))
        assert.equal(new Set(questions.map(q => q.answer)).size, Math.min(length, size))
        assert.ok(questions.every(q => q.choices.length === size && q.choices.includes(q.answer)))
      }
    }
  }
})

test('Forte ou fraco permite os dois pares de volumes para cada nota e resposta', t => {
  let draw = 0
  t.mock.method(Math, 'random', () => draw)
  for (const index of [0, 1]) {
    for (let group = 0; group < 4; group++) {
      draw = 0
      const first = question(13, 1, 0, index, group)
      draw = .99
      const second = question(13, 1, 0, index, group)
      assert.equal(first.answer, second.answer)
      assert.equal(second.base, first.base + 4)
    }
  }
})

test('Ouvido musical distingue altura, duração e sequências mistas', () => {
  for (const level of [0, 1, 2, 3]) {
    for (const mode of [0, 1, 2]) {
      for (const index of [0, 1]) {
        const { pair: [a, b], answer } = question(4, level, mode, index)
        assert.ok(a.length >= level + 2 && a.length <= (level ? level + 3 : 2))
        if (answer === 16) assert.deepEqual(a, b)
        else assert.notDeepEqual(a, b)
        if (mode < 2) assert.deepEqual(a.map(n => n[1 - mode]), b.map(n => n[1 - mode]))
      }
    }
  }
})

test('A diferença pode ocorrer na última nota de uma sequência de cinco notas', t => {
  t.mock.method(Math, 'random', () => .99)
  const { pair: [a, b] } = question(4, 2, 2, 1)
  assert.equal(a.length, 5)
  assert.deepEqual(a.slice(0, 4), b.slice(0, 4))
  assert.notEqual(a[4][0], b[4][0])
  assert.notEqual(a[4][1], b[4][1])
})

test('A nota intermédia pode subir ou descer no nível avançado', t => {
  const random = t.mock.method(Math, 'random')
  for (const direction of [0, .99]) {
    const draws = [.5, 0, direction]
    random.mock.mockImplementation(() => draws.shift())
    const [[first], [second]] = pairFor(0, 3, 1, true)
    assert.equal(first[0], 1)
    assert.equal(second[0], direction ? 2 : 0)
  }
})

test('O nível avançado permite uma diferença na sexta nota', t => {
  t.mock.method(Math, 'random', () => .99)
  for (const mode of [0, 1, 2]) {
    const { pair: [a, b] } = question(4, 3, mode, 1)
    assert.equal(a.length, 6)
    assert.deepEqual(a.slice(0, 5), b.slice(0, 5))
    assert.notDeepEqual(a[5], b[5])
    for (const [pitch, duration] of [...a, ...b]) {
      assert.ok([0, 1, 2].includes(pitch))
      assert.ok(duration > 0 && duration < .81)
    }
  }
})

test('Ritmo aceita mudanças uniformes de andamento e distingue a posição de uma pausa', () => {
  for (const level of [0, 1, 2, 3]) {
    const { beats } = question(3, level, 0, 0)
    assert.ok([level + 1, level + 2].includes(beats.length))
    const taps = [3150]
    for (const gap of beats) taps.push(taps.at(-1) + gap * 1.25)
    assert.ok(matches(taps, beats, level))
    assert.ok(!matches(taps.slice(1), beats, level))
  }
  for (const index of [0, 1]) {
    const { beats } = question(3, 1, 2, index)
    assert.notEqual(beats[0], beats[1])
  }
  assert.ok(!matches([0, 400, 1200], [600, 600], 1))
  assert.ok(!matches([0, 400, 1200], [800, 400], 1))
  assert.ok(!matches([0, 100, 200], [520, 520], 1))
  assert.ok(!matches([0, 500, 980, 1460], [820, 410, 410], 1))
  assert.ok(matches([0, 760, 1140, 1560], [820, 410, 410], 1))
})

test('A ajuda de duração mantém a altura da nota', () => {
  for (const level of [0, 1, 2, 3]) {
    const [[first], [second]] = pairFor(1, level, 1, true)
    assert.equal(first[0], second[0])
    assert.notEqual(first[1], second[1])
  }
})

test('A mesma duração pode ser curta ou longa e o contraste diminui com o nível', t => {
  const random = t.mock.method(Math, 'random')
  let previous = Infinity
  for (const level of [0, 1, 2, 3]) {
    const pairs = []
    for (const value of [0, .99]) {
      random.mock.mockImplementation(() => value)
      const { pair: [[a], [b]], answer } = question(4, level, 0, 0, 0, true)
      assert.equal(answer, 26)
      assert.equal(a[0], b[0])
      assert.ok(a[1] > b[1])
      const long = question(4, level, 0, 1, 0, true)
      assert.equal(long.answer, 27)
      assert.deepEqual(long.pair, [[b], [a]])
      pairs.push([a[1], b[1]])
    }
    const [[middle, short], [long, other]] = pairs
    assert.equal(middle, other)
    assert.ok(Math.abs(long / middle - middle / short) < .001)
    assert.ok(Math.abs(long / middle - [1.85, 1.65, 1.4, 1.25][level]) < .001)
    assert.ok(long / middle < previous)
    const durations = new Set()
    for (const variant of order(7, 7)) {
      const { pair: [[first], [second]] } = question(4, level, variant, 0, 0, true)
      assert.ok(Math.abs(first[1] / second[1] - long / middle) < .001)
      durations.add(first[1])
    }
    assert.equal(durations.size, 7)
    previous = long / middle
  }
})

test('As rondas misturam animais, instrumentos e objetos sem repetir opções', () => {
  for (const [game, count] of [[2, 8], [5, sources.length]]) {
    const sounds = new Set()
    for (let group = 0; group < count; group++) {
      const { choices, answer } = question(game, 2, 0, 0, group)
      assert.equal(new Set(choices).size, 4)
      sounds.add(answer)
    }
    assert.equal(sounds.size, count)
  }
  assert.equal(sources.length, 32)
  const advanced = new Set()
  for (let group = 0; group < sources.length; group++) {
    for (const level of [0, 1, 2, 3]) {
      const { choices } = question(5, level, 0, 0, group)
      const animals = choices.filter(i => i >= 12 && i <= 15)
      assert.ok(animals.length <= 1)
      assert.equal(new Set(choices).size, Math.min(4, level + 2))
      const instruments = choices.filter(i => i < 12 || (i >= 28 && i <= 31) || i >= 40)
      assert.ok(instruments.length >= (level === 3 ? 2 : 1))
      if (level === 0) {
        for (const index of [0, 1]) {
          const pair = question(5, level, 0, index, group)
          assert.equal(pair.answer, sources[(group + index) % sources.length])
          assert.equal(pair.choices.filter(i => i < 12 || (i >= 28 && i <= 31) || i >= 40).length, 1)
        }
      }
      if (level === 3) advanced.add(choices[0])
    }
  }
  assert.deepEqual(advanced, new Set(sources))
  assert.deepEqual(question(5, 3, 0, 0, 1).choices, [8, 40, 41, 28])
})

test('O ditado introduz uma pulsação de silêncio entre sons a partir do médio', () => {
  assert.deepEqual(rests[0], [])
  for (const level of [1, 2, 3]) {
    assert.ok(rests[level].length >= 3)
    assert.equal(new Set(rests[level].map(p => p.join())).size, rests[level].length)
    for (const pattern of rests[level]) {
      assert.equal(pattern.filter(n => n === 0).length, 1)
      assert.ok(pattern[0] && pattern.at(-1))
      assert.ok(level === 1 ? [3, 4].includes(pattern.length) : pattern.length === level + 3)
    }
  }
})

test('O tambor e o ditado variam as figuras e misturam durações a partir do médio', () => {
  for (const level of [0, 1, 2, 3]) {
    const drum = rhythms[level].map((_, i) => question(3, level, 0, i).beats)
    const dictation = dictations[level]
    for (const patterns of [drum, dictation]) {
      assert.equal(new Set(patterns.map(p => p.join(','))).size, patterns.length)
      if (level > 0) {
        assert.ok(patterns.length >= 7)
        assert.ok(patterns.every(pattern => new Set(pattern).size === 2))
      }
    }
    assert.ok(dictation.every(pattern => pattern.every(n => n === 1 || n === 2)))
  }
  assert.ok(rhythms[2].some(pattern => pattern.join('') === '221'))
})

test('O comboio muda a posição dos sons sem mudar a sua quantidade a partir do médio', () => {
  for (const level of [0, 1, 2, 3]) {
    for (let i = 0; i < dictations[level].length; i++) {
      for (const answer of [0, 1]) {
        const { train: [a, b] } = question(7, level, i, answer)
        if (answer) assert.notDeepEqual(a, b)
        else assert.deepEqual(a, b)
        if (level) assert.deepEqual([...a].sort(), [...b].sort())
      }
    }
  }
})

test('No Fácil, a melodia sobe ou desce. A banda varia o músico e a frase.', () => {
  for (const index of [0, 1]) {
    const { choices, answer } = question(8, 0, 0, index)
    assert.deepEqual(choices, [18, 19])
    assert.equal(choices[index], answer)
  }
  for (const level of [0, 1, 2, 3]) {
    const size = Math.min(4, level + 2)
    const musicians = new Set()
    for (let n = 0; n < 7; n++) {
      const index = n % size
      const { choices, answer, base } = question(9, level, n, index, n)
      assert.equal(new Set(choices).size, size)
      assert.equal(choices[index], answer)
      assert.equal(base, n)
      musicians.add(answer)
    }
    assert.deepEqual(musicians, new Set([4, 5, 6, 7, 8, 10, 46]))
  }
})

test('Nenhuma ronda binária tem três respostas seguidas, mesmo ao mudar de ronda', t => {
  const random = t.mock.method(Math, 'random')
  for (const previous of [[], [0], [1], [0, 0], [1, 0], [0, 1], [1, 1]]) {
    for (const size of [3, 5, 7, 8]) {
      const patterns = new Set()
      for (let n = 0; n < 128; n++) {
        random.mock.mockImplementation(() => n / 128)
        const values = binaryOrder(size, previous)
        assert.equal(values.length, size)
        assert.equal(Math.abs(size - 2 * values.filter(Boolean).length), size % 2)
        if (size === 8) {
          for (const mode of [0, 1, 2]) {
            assert.equal(new Set(values.filter((_, i) => i % 3 === mode)).size, 2)
          }
        }
        assert.doesNotMatch(previous.concat(values).join(''), /000|111/)
        patterns.add(values.join(''))
      }
      assert.ok(patterns.size > 1)
    }
  }
})

test('A pulsação exige sincronização e rejeita uma sequência de toques rápidos', () => {
  assert.ok(inTime([0, 800, 1580, 2100, 2620, 3400, 4200, 4900], 700, 1))
  assert.ok(inTime([60, 1540, 2460, 3940, 5540], 800, 0))
  assert.ok(!inTime([0, 500, 840, 1680, 2520, 3360, 4200, 5040], 700, 1))
  assert.ok(!inTime([0, 350, 840, 1680, 2520, 3360, 4200, 5040], 700, 1))
  assert.ok(!inTime([0, 570, 1080, 1710, 2240, 2800, 3360, 3920], 700, 1))
  assert.ok(inTime([0, 1600, 3200, 4800, 5600], 800, 0))
  assert.ok(inTime([0, 440, 1360, 1640, 2560, 2840, 3760, 4200], 600, 3))
  assert.ok(!inTime([-300, 950, 1600, 2400, 3500], 800, 0))
  assert.ok(inTime([0, 800, 1600, 2400, 2800, 3200, 4000], 800, 0))
  for (const level of [0, 1, 2, 3]) {
    const taps = Array.from({ length: 8 }, (_, i) => i * 650 + 65)
    assert.ok(inTime(taps, 650, level))
    const extra = [...taps, 2.5 * 650, 5.5 * 650].sort((a, b) => a - b)
    assert.ok(inTime(extra, 650, level))
    for (const scale of [.8, 1.2]) {
      const drift = taps.map((_, i) => i * 650 * scale).filter(t => t < 7.6 * 650)
      assert.ok(!inTime(drift, 650, level))
    }
    assert.ok(inTime(taps.map((time, i) => time + (i % 2 ? 85 : -85)), 650, level))
    assert.ok(inTime(taps.slice(0, 5 + level), 650, level))
    assert.ok(!inTime(taps.slice(0, 4 + level), 650, level))
    assert.ok(!inTime(taps.map(t => t + 250), 650, level))
    assert.equal(inTime(taps.map(t => t + 200), 650, level), level < 2)
    assert.equal(inTime(taps.map(t => t + 225), 650, level), level === 0)
    const outside = taps.map((time, i) => i < 5 + level ? time : time + 250)
    assert.ok(inTime(outside, 650, level))
    assert.ok(!inTime(Array(8).fill(60), 650, level))
    assert.ok(!inTime(Array.from({ length: 32 }, (_, i) => i * 150), 650, level))
  }
})
