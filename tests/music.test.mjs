import { test } from 'node:test'
import assert from 'node:assert/strict'
import { question, matches, order, pairFor } from '../music.js'

test('As rondas variam as respostas e respeitam o nível escolhido', () => {
  for (const level of [0, 1, 2]) {
    for (const game of [0, 1, 2, 4, 5]) {
      const size = game === 2 || game === 5 ? level + 2 : 2
      for (const length of [3, 5, 7]) {
        const questions = order(size, length).map((answer, i) => question(game, level, i, answer))
        assert.equal(new Set(questions.map(q => q.answer)).size, Math.min(length, size))
        assert.ok(questions.every(q => q.choices.length === size && q.choices.includes(q.answer)))
      }
    }
  }
})

test('Ouvido musical distingue altura, duração e sequências mistas', () => {
  for (const level of [0, 1, 2]) {
    for (const mode of [0, 1, 2]) {
      for (const index of [0, 1]) {
        const { pair: [a, b], answer } = question(4, level, mode, index)
        assert.equal(a.length, level + (mode === 2 ? 2 : 1))
        if (answer === 16) assert.deepEqual(a, b)
        else assert.notDeepEqual(a, b)
        if (mode < 2) assert.deepEqual(a.map(n => n[1 - mode]), b.map(n => n[1 - mode]))
      }
    }
  }
})

test('Ritmo aceita mudanças uniformes de andamento e distingue a posição de uma pausa', () => {
  for (const level of [0, 1, 2]) {
    const { beats } = question(3, level, 0, 0)
    assert.equal(beats.length, level + 1)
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
})

test('A ajuda de duração mantém a altura da nota', () => {
  for (const level of [0, 1, 2]) {
    const [[first], [second]] = pairFor(1, level, 1, true)
    assert.equal(first[0], second[0])
    assert.notEqual(first[1], second[1])
  }
})

test('As rondas permitem ouvir os oito instrumentos e os quatro animais', () => {
  for (const [game, count] of [[2, 8], [5, 4]]) {
    const sounds = new Set()
    for (let group = 0; group < count; group++) {
      const { choices, answer } = question(game, 2, 0, 0, group)
      assert.equal(new Set(choices).size, 4)
      sounds.add(answer)
    }
    assert.equal(sounds.size, count)
  }
})
