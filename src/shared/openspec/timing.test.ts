import { assert, test } from 'orca/testing'
import { archiveTime, busyIntervals, busyTime, formatDuration, readTimingLog, taskTimes } from './timing'

/** A log of `[time, session, kind]` lines, the times as `HH:MM` on one day. */
function log(...events: [string, string, string][]): string {
  return events.map(([time, s, e]) => JSON.stringify({ t: `2026-12-19T${time}:00.000Z`, s, e })).join('\n')
}

const minutes = (count: number) => count * 60_000

test('counts each turn from its prompt to the last event its session logs before its next prompt', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:05', 'a', 'artifact'],
    ['10:20', 'a', 'stop'],
    ['11:00', 'a', 'prompt'],
    ['11:05', 'a', 'stop']
  )
  assert.equal(busyTime(text), minutes(25))
  assert.equal(busyIntervals(readTimingLog(text)).length, 2, 'the time between the turns is not counted')
})

test('counts the time where two sessions overlap once', () => {
  const text = log(['10:00', 'a', 'prompt'], ['10:20', 'b', 'prompt'], ['10:30', 'a', 'stop'], ['10:40', 'b', 'stop'])
  assert.equal(busyTime(text), minutes(40))
})

test('counts a turn under way up to its last event', () => {
  assert.equal(busyTime(log(['10:00', 'a', 'prompt'], ['10:12', 'a', 'task'])), minutes(12))
  assert.equal(busyTime(log(['10:00', 'a', 'prompt'])), 0, 'a prompt alone is a turn of no time')
})

test('gives no busy time for a log without turns, and passes over lines that are not timed events', () => {
  const text = [
    'not json',
    JSON.stringify({ t: 'yesterday', s: 'a', e: 'prompt' }),
    JSON.stringify({ s: 'a', e: 'prompt' }),
    '42',
    log(['10:00', 'a', 'artifact'], ['10:05', 'a', 'stop']),
  ].join('\n')
  assert.equal(busyTime(text), undefined)
  assert.equal(busyTime(''), undefined)
  assert.deepEqual(
    readTimingLog(text).map((event) => event.e),
    ['artifact', 'stop']
  )
})

test('reads the events oldest first, whatever order the lines are in', () => {
  const text = log(['10:30', 'a', 'stop'], ['10:00', 'a', 'prompt'])
  assert.deepEqual(
    readTimingLog(text).map((event) => event.e),
    ['prompt', 'stop']
  )
  assert.equal(busyTime(text), minutes(30))
})

test('writes a time as the report does', () => {
  assert.equal(formatDuration(37_000), '37s')
  assert.equal(formatDuration(125_000), '2m 05s')
  assert.equal(formatDuration(minutes(13)), '13m')
  assert.equal(formatDuration(minutes(73)), '1h 13m')
  assert.equal(formatDuration(0), '0s')
  // Under an hour, the minutes never round up to 60.
  assert.equal(formatDuration(59 * 60_000 + 40_000), '59m')
  assert.equal(formatDuration(3_599_000), '59m')
  assert.equal(formatDuration(3_600_000), '1h 00m')
})

test('splits the busy time between the tasks ticked done, each getting the time since the item before it', () => {
  const line = (time: string, fields: Record<string, unknown>) =>
    JSON.stringify({ t: `2026-12-19T${time}:00.000Z`, s: 'a', ...fields })
  const text = [
    line('10:00', { e: 'prompt' }),
    line('10:01', { e: 'phase', phase: 'propose' }),
    // Outside apply, an artifact ends an item.
    line('10:05', { e: 'artifact', file: 'tasks.md', op: 'created' }),
    line('10:06', { e: 'phase', phase: 'apply' }),
    line('10:10', { e: 'task', id: '1.1', done: true }),
    // In apply, an artifact doesn't: 1.2 gets the time since 1.1.
    line('10:12', { e: 'artifact', file: 'design.md', op: 'edited' }),
    line('10:15', { e: 'task', id: '1.2', done: true }),
    // Ticked in the same edit as 1.2: nothing.
    line('10:15', { e: 'task', id: '1.3', done: true }),
    line('10:20', { e: 'stop' }),
    // A wait for the person isn't busy time; the end of the turn before it, 10:15 to 10:20, goes to the
    // task ticked next.
    line('11:00', { e: 'prompt' }),
    line('11:03', { e: 'task', id: '2.1', done: false }),
    line('11:04', { e: 'task', id: '2.1', done: true }),
  ].join('\n')
  assert.deepEqual(taskTimes(text), { '1.1': minutes(4), '1.2': minutes(5), '1.3': 0, '2.1': minutes(9) })
  assert.deepEqual(taskTimes(''), {}, 'no log, no times')
})

/** An archive phase's start at `HH:MM`, as the hook logs it. */
function archivePhase(time: string): string {
  return JSON.stringify({ t: `2026-12-19T${time}:00.000Z`, s: 'a', e: 'phase', phase: 'archive' })
}

const at = (time: string) => Date.parse(`2026-12-19T${time}:00.000Z`)

test('gives the start of the archive phase as the archive time, not the events after it', () => {
  const text = [log(['13:40', 'a', 'prompt']), archivePhase('13:57'), log(['13:58', 'a', 'stop'])].join('\n')
  assert.equal(archiveTime(text), at('13:57'))
})

test('gives the latest start of the archive phase of a change archived twice', () => {
  const text = [archivePhase('13:57'), log(['10:20', 'a', 'stop']), archivePhase('10:15')].join('\n')
  assert.equal(archiveTime(text), at('13:57'))
})

test('gives the last event as the archive time of a log without an archive phase', () => {
  const apply = JSON.stringify({ t: '2026-12-19T15:00:00.000Z', s: 'a', e: 'phase', phase: 'apply' })
  const text = [apply, log(['16:40', 'a', 'stop'], ['16:00', 'a', 'prompt'])].join('\n')
  assert.equal(archiveTime(text), at('16:40'))
})

test('gives no archive time for a log without a timed event, passing over lines that are not one', () => {
  assert.equal(archiveTime(''), undefined)
  assert.equal(archiveTime(['not json', JSON.stringify({ t: 'yesterday', s: 'a', e: 'phase' })].join('\n')), undefined)
  const unreadable = ['not json', archivePhase('09:00'), '42'].join('\n')
  assert.equal(archiveTime(unreadable), at('09:00'))
})
