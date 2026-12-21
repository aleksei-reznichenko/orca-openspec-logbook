import { env } from 'node:process'
import { mock } from 'node:test'
import { assert, mockHost, test } from 'orca/testing'
import type { Change, ChangesAnswer, ListInput, Unchanged } from '../shared/openspec'
import {
  change,
  changeRequests,
  group,
  localTime,
  mountCounting,
  pinTimeZone,
  showDetails,
  task,
  text,
} from '../testing'

pinTimeZone()

// panel-data, "Keeping the worktree's changes current": what the panel works out from the clock and the
// time zone as it draws stays right past midnight and after a change of zone, though a read that finds
// nothing new draws nothing, save the first in a new minute, which moves the time of the last sync.

/**
 * Mounts the counting panel (see `mountCounting`) on the worktree's changes, `listed` alone, over a
 * worker that names its list, so every read after the first is answered `unchanged`. Orca then names the
 * focused worktree, whose scope keeps the press that shows the change's details. `shown()` says what the change's progress row reads, from its span on, and how
 * many reads there were; `beat(n)` passes n heartbeats, on the `Date` and `setInterval` the test faked.
 */
async function mountUnchanged(listed: Change) {
  const host = mockHost({
    requests: {
      'openspec.changes': (input: unknown): ChangesAnswer | Unchanged =>
        (input as ListInput | undefined)?.have === 'v1'
          ? { kind: 'unchanged' }
          : { kind: 'changes', changes: [listed], version: 'v1' },
    },
  })
  const { view, draws } = await mountCounting({ host, persisted: { plugin: { dataSource: 'worktree' } } })
  const context = { workspaceId: 'workspace-main', branch: 'main', displayName: 'main', terminals: [] }
  await view.emit('workspace.changed', { context })
  await view.settled()
  await showDetails(view, listed.name)
  return {
    view,
    draws,
    shown: () => [text(view, `changes-progress-${listed.name}`), changeRequests(view.host).length],
    beat: async (seconds: number) => {
      for (let i = 0; i < seconds; i++) mock.timers.tick(1000)
      await view.settled()
    },
  }
}

test('draws the panel once when the local day changes, while its reads find nothing new', async () => {
  // Eight seconds before midnight: `Date` is faked with the heartbeat's timer, and moves with its beats.
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse(localTime('2026-12-20T23:59:52')) })
  try {
    // A change without a timing log shows a rough span, in days from the day it was created to today.
    const noLog: Change = {
      ...change('add-notes', [group('1. Work', task('1.1', true), task('1.2', false))]),
      created: '2026-12-17',
    }
    const { view, draws, shown, beat } = await mountUnchanged(noLog)
    assert.deepEqual(shown(), ['~3d 1/2 · 50%', 1])
    draws()
    // 23:59:57: a read that finds nothing new.
    await beat(5)
    assert.deepEqual([shown(), draws()], [['~3d 1/2 · 50%', 2], 0])
    // 23:59:59, and then midnight, between two reads.
    await beat(2)
    assert.equal(draws(), 0, 'not before midnight')
    await beat(1)
    assert.deepEqual([shown(), draws()], [['~4d 1/2 · 50%', 2], 1], 'the day alone drew it, once')
    // 00:00:02: the first read in the new minute draws it once more, as it moves the time the changes
    // were synced, under the title. The next, in the same minute, draws nothing.
    await beat(4)
    assert.deepEqual([shown(), draws()], [['~4d 1/2 · 50%', 3], 1], 'a new sync time, once')
    await beat(5)
    assert.deepEqual([shown(), draws()], [['~4d 1/2 · 50%', 4], 0], 'and nothing after it')
    assert.deepEqual(view.errors, [])
    await view.unmount()
  } finally {
    mock.timers.reset()
  }
})

test('draws the panel once when the time zone changes, though the local day stays the same', async () => {
  // Noon in Kyiv, which is 19:00 in Tokyo: the same day in both.
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse(localTime('2026-12-20T12:00')) })
  try {
    // A change with every task checked ends on the local day its files last changed: 22:30 on Dec 19 in
    // Kyiv, which is 05:30 on Dec 20 in Tokyo.
    const done: Change = {
      ...change('add-notes', [group('1. Work', task('1.1', true), task('1.2', true))]),
      created: '2026-12-17',
      lastModified: localTime('2026-12-19T22:30'),
    }
    const { view, draws, shown, beat } = await mountUnchanged(done)
    assert.deepEqual(shown(), ['~2d 2 · 100%', 1])
    draws()
    await beat(5)
    assert.deepEqual([shown(), draws()], [['~2d 2 · 100%', 2], 0], 'a read that finds nothing new')
    env.TZ = 'Asia/Tokyo'
    await beat(1)
    assert.deepEqual([shown(), draws()], [['~3d 2 · 100%', 2], 1], 'the zone alone drew it, once')
    await beat(4)
    assert.deepEqual([shown(), draws()], [['~3d 2 · 100%', 3], 0], 'and nothing after it')
    assert.deepEqual(view.errors, [])
    await view.unmount()
  } finally {
    pinTimeZone()
    mock.timers.reset()
  }
})
