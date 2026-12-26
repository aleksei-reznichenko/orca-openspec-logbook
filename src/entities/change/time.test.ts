import { assert, test } from 'orca/testing'
import type { Change } from '../../shared/openspec'
import { archived, change, group, task } from '../../testing'
import { changeTimeLabel } from './labels'
import { changeTime } from './time'

/** Noon on 2026-12-19, local time, so no time zone moves the day. */
const today = new Date(2026, 11, 19, 12)
/** Noon, local time, on day `date` of December 2026, as ISO 8601, as `lastModified` is. */
const on = (date: number) => new Date(2026, 11, date, 12).toISOString()

const open = change('add-scan', [
  group('1. Scan', task('1.1', true), task('1.2', false)),
])
const finished = change('tidy-up', [group('1. Work', task('1.1', true))])

const time = (item: Change) => changeTime(item, today)

test('spans the days from the creation date to today for a change with tasks left, or none', () => {
  // "An open change".
  assert.deepEqual(time({ ...open, created: '2026-12-16' }), { days: 3 })
  assert.deepEqual(
    time({
      ...change('add-notes'),
      created: '2026-12-18',
      lastModified: on(18),
    }),
    { days: 1 }
  )
})

test("spans the days to an archived change's archive date, whatever its files' times", () => {
  // "An archived change".
  const item = {
    ...archived('2026-12-17-show-actual-changes'),
    created: '2026-12-16',
    lastModified: on(19),
  }
  assert.deepEqual(time(item), { days: 1 })
  assert.deepEqual(
    time({ ...item, created: '2026-12-17' }),
    { days: 0 },
    'archived on the day it was created'
  )
})

test('spans the days to the last change to a file for a finished change, or an archived one without a real date', () => {
  // "A finished change not yet archived".
  assert.deepEqual(
    time({ ...finished, created: '2026-12-14', lastModified: on(18) }),
    { days: 4 }
  )
  for (const name of ['old-experiment', '2026-13-01-slip-of-the-pen']) {
    assert.deepEqual(
      time({ ...archived(name), created: '2026-12-10', lastModified: on(12) }),
      { days: 2 },
      name
    )
  }
})

test('counts a span that ends before it starts as no days', () => {
  assert.deepEqual(time({ ...open, created: '2026-12-25' }), { days: 0 })
  assert.deepEqual(
    time({ ...archived('2026-12-01-early'), created: '2026-12-10' }),
    { days: 0 }
  )
})

test('gives no time without a busy time or a creation date', () => {
  // "No creation date".
  assert.equal(time(open), undefined)
  assert.equal(time(archived('2026-12-17-show-actual-changes')), undefined)
})

test('takes the busy time over any span', () => {
  // "A log takes precedence".
  assert.deepEqual(
    time({ ...open, created: '2026-12-10', busyMs: 13 * 60_000 }),
    { busyMs: 13 * 60_000 }
  )
  assert.deepEqual(
    time({ ...open, busyMs: 0 }),
    { busyMs: 0 },
    'a log of a prompt alone'
  )
})

test('writes a busy time in whole minutes, and marks a span as rough', () => {
  assert.equal(changeTimeLabel({ busyMs: 73 * 60_000 }), '1h 13m')
  assert.equal(changeTimeLabel({ busyMs: 125_000 }), '2m')
  assert.equal(changeTimeLabel({ busyMs: 520_000 }), '9m')
  assert.equal(changeTimeLabel({ days: 3 }), '~3d')
  assert.equal(changeTimeLabel({ days: 0 }), '<1d')
})
