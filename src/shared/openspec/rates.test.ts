import { assert, test } from 'orca/testing'
import { costOf } from './rates'

test('prices every kind of token at the rates of its model', () => {
  const million = { in: 1_000_000, out: 1_000_000, read: 1_000_000, w5m: 1_000_000, w1h: 1_000_000 }
  assert.equal(costOf([{ model: 'claude-opus-5-5', ...million }]), 4 + 20 + 0.2 + 5 + 8)
  assert.equal(costOf([{ model: 'claude-opus-5-6', ...million }]), 4 + 20 + 0.2 + 5 + 8)
})

test('adds up rows of different models', () => {
  const cost = costOf([
    { model: 'claude-opus-5-5', out: 1_000_000 },
    { model: 'claude-fable-5-2', out: 500_000 },
  ])
  assert.equal(cost, 20 + 20)
})

test('prices nothing when the model of a row has no rates', () => {
  assert.equal(
    costOf([
      { model: 'claude-opus-5-5', out: 10 },
      { model: 'some-other-model', out: 10 },
    ]),
    undefined
  )
})

test('prices nothing when a row ran in fast mode', () => {
  assert.equal(costOf([{ model: 'claude-opus-5-5', fast: true, out: 10 }]), undefined)
})

test('prices no rows at nothing', () => {
  assert.equal(costOf([]), 0)
})
