import { read, set } from 'orca'
import { assert, beforeEach, test } from 'orca/testing'
import { refresh, refreshing } from './refresh'

/** A load the test settles by hand, counting how often it was started. */
function manualLoad() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const settled = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  let calls = 0
  const load = () => {
    calls += 1
    return settled
  }
  return { load, resolve, reject, calls: () => calls }
}

beforeEach(() => set(refreshing, false))

test('is refreshing while the load is pending', async () => {
  const pending = manualLoad()
  const done = refresh(pending.load)
  assert.equal(read(refreshing), true)
  pending.resolve()
  await done
})

test('stops refreshing once the load settles, also when it rejects', async () => {
  const resolving = manualLoad()
  const resolved = refresh(resolving.load)
  resolving.resolve()
  await resolved
  assert.equal(read(refreshing), false)

  const rejecting = manualLoad()
  const rejected = refresh(rejecting.load)
  rejecting.reject(new Error('load failed'))
  await assert.rejects(rejected, /load failed/)
  assert.equal(read(refreshing), false)
})

test('does not call the loader again while a load is pending', async () => {
  const pending = manualLoad()
  const first = refresh(pending.load)
  const second = refresh(pending.load)
  assert.equal(pending.calls(), 1)

  pending.resolve()
  await Promise.all([first, second])
  // Once the load has settled, the next refresh loads again.
  await refresh(pending.load)
  assert.equal(pending.calls(), 2)
})
