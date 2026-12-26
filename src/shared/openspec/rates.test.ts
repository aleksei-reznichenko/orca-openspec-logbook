import { assert, test } from 'orca/testing'
import { costOf, rates } from './rates'

test('prices every kind of token at the rates of its model', () => {
  const million = {
    in: 1_000_000,
    out: 1_000_000,
    read: 1_000_000,
    w5m: 1_000_000,
    w1h: 1_000_000,
  }
  assert.equal(
    costOf([{ model: 'claude-opus-5-5', ...million }]),
    4 + 20 + 0.2 + 5 + 8
  )
  assert.equal(
    costOf([{ model: 'claude-opus-5-6', ...million }]),
    4 + 20 + 0.2 + 5 + 8
  )
})

test('keeps the published ratios between the prices of each model', () => {
  for (const [model, rate] of Object.entries(rates)) {
    const { in: input, out, w5m, w1h } = rate
    assert.deepEqual(
      { out, w5m, w1h },
      { out: 5 * input, w5m: 1.25 * input, w1h: 2 * input },
      model
    )
    // A cache read costs a tenth of the input, or less on the models that discount it further.
    assert.ok(
      [0.1, 0.05, 0.025].some(
        (share) => Math.abs(rate.read - share * input) < 1e-9
      ),
      model
    )
  }
})

test('prices nothing on Haiku 5.5, whose price depends on the length of each prompt', () => {
  assert.equal(costOf([{ model: 'claude-haiku-5-5', out: 10 }]), undefined)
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
  assert.equal(
    costOf([{ model: 'claude-opus-5-5', fast: true, out: 10 }]),
    undefined
  )
})

test('prices no rows at nothing', () => {
  assert.equal(costOf([]), 0)
})
