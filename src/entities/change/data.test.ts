import { read, set } from 'orca'
import { assert, hostError, mockHost, mount, test } from 'orca/testing'
import * as panel from '../../panel'
import type { TimingAnswer, TimingBreakdown } from '../../shared/openspec'
import { deferred } from '../../testing'
import {
  forgetWorktree,
  noteSpentView,
  readChangeTime,
  refreshTimes,
  staleTimes,
  startDrawing,
  timingData,
} from './data'
import { dataSource } from './source'

/** A breakdown of `ms` of busy time, with no phases. */
const breakdown = (ms: number): TimingBreakdown => ({
  ms,
  use: [],
  wallMs: ms,
  pricedCost: 0,
  anyPriced: false,
  phases: [],
})
const timing = (ms: number): TimingAnswer => ({ kind: 'timing', breakdown: breakdown(ms) })

/** The busy time of the answer that landed for `key`, or the answer's kind, and the read's error. */
const landed = (key: string) => {
  const data = read(timingData)[key]
  const answer = data?.answer
  return [answer?.kind === 'timing' ? answer.breakdown.ms : answer?.kind, data?.error]
}

/**
 * Mounts the panel on the worktree's changes, none of them, answering `openspec.timing` with
 * `answer`, and records the keys asked for.
 */
async function mountTiming(answer: (input: { key: string }) => TimingAnswer | Promise<TimingAnswer>) {
  const asked: string[] = []
  const host = mockHost({
    requests: {
      'openspec.changes': { kind: 'changes', changes: [] },
      'openspec.timing': (input: unknown) => {
        const { key } = input as { key: string }
        asked.push(key)
        return answer({ key })
      },
    },
  })
  const view = await mount(panel, { host, persisted: { plugin: { dataSource: 'worktree' } } })
  set(timingData, {})
  return { view, asked }
}

// change-list, "Reading a change's time"

test("lands only the newest read's answer for a change", async () => {
  const first = deferred<TimingAnswer>()
  const second = deferred<TimingAnswer>()
  const pending = [first, second]
  const { view } = await mountTiming(() => (pending.shift() ?? first).promise)
  const one = readChangeTime('add-data-worker', 1000)
  const two = readChangeTime('add-data-worker', 2000)
  second.resolve(timing(2000))
  await two
  first.resolve(timing(1000))
  await one
  assert.deepEqual(landed('add-data-worker'), [2000, ''])
  assert.equal(read(timingData)['add-data-worker']?.readAt, 2000)
  await view.unmount()
})

test('keeps the earlier answer when a read fails, with its reason', async () => {
  let fail = false
  const { view } = await mountTiming(() => {
    if (fail) throw hostError('action_failed', 'EACCES: permission denied')
    return timing(1000)
  })
  await readChangeTime('add-data-worker', 1000)
  fail = true
  await readChangeTime('add-data-worker', 2000)
  const [ms, error] = landed('add-data-worker')
  assert.equal(ms, 1000)
  assert.match(String(error), /permission denied/)
  await view.unmount()
})

test('forgets the time of every change with the worktree', async () => {
  const { view } = await mountTiming(() => timing(1000))
  await readChangeTime('add-data-worker', 1000)
  forgetWorktree()
  assert.deepEqual(read(timingData), {})
  await view.unmount()
})

test('reads the Spent views drawn: those never read, those whose busy time changed and those asked again', async () => {
  const { view, asked } = await mountTiming(() => timing(1000))
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  startDrawing()
  noteSpentView('a', 1000)
  noteSpentView('b', 5000)
  refreshTimes()
  await settle()
  assert.deepEqual(asked.sort(), ['a', 'b'], 'never read')
  refreshTimes()
  await settle()
  assert.equal(asked.length, 2, 'nothing new')
  startDrawing()
  noteSpentView('a', 1500)
  noteSpentView('b', 5000)
  refreshTimes()
  await settle()
  assert.deepEqual(asked.slice(2), ['a'], "a's busy time grew")
  startDrawing()
  noteSpentView('b', 5000)
  staleTimes()
  refreshTimes()
  await settle()
  assert.deepEqual(asked.slice(3), ['b'], 'asked again, and a no longer drawn')
  set(dataSource, 'sample')
  noteSpentView('c', 1)
  refreshTimes()
  await settle()
  assert.equal(asked.length, 4, 'nothing read for the sample changes')
  await view.unmount()
})
