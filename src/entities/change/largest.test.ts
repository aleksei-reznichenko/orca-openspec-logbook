import { read, set } from 'orca'
import { assert, test } from 'orca/testing'
import { archived, change } from '../../testing'
import { panelData } from './data'
import { largestAmounts } from './largest'

// change-list, "Bar of a time or a cost"
test('takes the longest time and the highest cost, of whichever changes have them, for each list apart', () => {
  set(panelData, {
    changes: [
      change('no-log'),
      { ...change('long'), busyMs: 7_200_000, cost: 4 },
      { ...change('costly'), busyMs: 60_000, cost: 50 },
      { ...change('unpriced'), busyMs: 3_600_000 },
    ],
    archive: [
      { ...archived('2026-12-17-short'), busyMs: 30_000, cost: 0.5 },
      archived('2026-12-16-no-log'),
    ],
  })
  assert.deepEqual(read(largestAmounts), {
    active: { time: 7_200_000, cost: 50 },
    archive: { time: 30_000, cost: 0.5 },
  })
})

test('has no largest amount where no change has one', () => {
  set(panelData, {
    changes: [change('no-log')],
    archive: [{ ...archived('2026-12-17-unpriced'), busyMs: 0 }],
  })
  assert.deepEqual(read(largestAmounts), {
    active: { time: undefined, cost: undefined },
    archive: { time: 0, cost: undefined },
  })
})
