import { assert, test } from 'orca/testing'
import { waitUpTo } from './wait'

test('waits for work until it ends, whether it resolves or rejects, and no longer than it may', async () => {
  const at = performance.now()
  await waitUpTo(Promise.resolve(), 5000)
  await waitUpTo(Promise.reject(new Error('failed')), 5000)
  assert.ok(performance.now() - at < 1000, 'as soon as it ends')

  const from = performance.now()
  await waitUpTo(new Promise(() => {}), 50)
  const took = performance.now() - from
  assert.ok(took >= 45 && took < 1000, `${took} ms`)
})
