import { assert, test } from 'orca/testing'
import { progressPercent } from './progress'

test('fills a progress line to the rounded share, but only an empty count shows none and only a full one all', () => {
  assert.deepEqual([progressPercent(2, 6), progressPercent(4, 6), progressPercent(2, 11)], [33, 67, 18])
  assert.deepEqual([progressPercent(0, 4), progressPercent(4, 4)], [0, 100])
  assert.equal(progressPercent(1, 300), 1, 'a checked task always shows')
  assert.equal(progressPercent(299, 300), 99, 'an unchecked task always shows')
})
