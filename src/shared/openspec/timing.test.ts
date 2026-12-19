import { assert, test } from 'orca/testing'
import { archiveTime, busyTime, formatDuration, itemEnds, readTimingLog, taskTimes, workingTimes } from './timing'

/** A log of `[time, session, kind, more]` lines, the times as `HH:MM` on one day and `more` a line's other fields. */
function log(...events: [string, string, string, Record<string, unknown>?][]): string {
  return events
    .map(([time, s, e, more]) => JSON.stringify({ t: `2026-12-19T${time}:00.000Z`, s, e, ...more }))
    .join('\n')
}

const minutes = (count: number) => count * 60_000
/** A line's fields when it records `count` minutes of working time. */
const spent = (count: number) => ({ ms: minutes(count) })

// panel-data, "A change's busy time"

test("adds up the working time that two turns' lines record", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:30', 'a', 'artifact', spent(12)],
    ['10:45', 'a', 'stop', spent(8)],
    ['11:00', 'a', 'prompt', spent(0)],
    ['11:30', 'a', 'stop', spent(5)]
  )
  assert.equal(busyTime(text), minutes(25))
})

test("counts a line's own time, not the clock's", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'a', 'task', spent(12)],
    ['10:30', 'a', 'stop', spent(3)]
  )
  assert.equal(busyTime(text), minutes(15))
})

test("counts the time on a prompt's line, the end of a turn that the person interrupted", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'a', 'task', spent(10)],
    ['11:00', 'a', 'prompt', spent(2)]
  )
  assert.equal(busyTime(text), minutes(12))
})

test('counts each of two sessions that work at the same time', () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'b', 'prompt', spent(0)],
    ['10:30', 'a', 'stop', spent(30)],
    ['10:40', 'b', 'stop', spent(20)]
  )
  assert.equal(busyTime(text), minutes(50))
})

test('counts a turn under way up to its last line', () => {
  assert.equal(busyTime(log(['10:00', 'a', 'prompt', spent(0)], ['10:12', 'a', 'task', spent(9)])), minutes(9))
})

test('gives no busy time for a log without turns, and passes over lines that are not timed events', () => {
  const text = [
    'not json',
    JSON.stringify({ t: 'yesterday', s: 'a', e: 'prompt' }),
    JSON.stringify({ s: 'a', e: 'prompt' }),
    '42',
    log(['10:00', 'a', 'artifact', spent(4)], ['10:05', 'a', 'stop']),
  ].join('\n')
  assert.equal(busyTime(text), undefined)
  assert.equal(busyTime(''), undefined)
  assert.deepEqual(
    readTimingLog(text).map((event) => event.e),
    ['artifact', 'stop']
  )
})

test("adds up an archived change's lines the same way", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['11:40', 'a', 'archived', spent(70)],
    ['11:45', 'a', 'stop', spent(3)]
  )
  assert.equal(busyTime(text), minutes(73))
})

// panel-data, "A line that records no working time"

test('counts two turns by the clock, each from its prompt to the last event its session logs', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:05', 'a', 'artifact'],
    ['10:20', 'a', 'stop'],
    ['11:00', 'a', 'prompt'],
    ['11:05', 'a', 'stop']
  )
  assert.equal(busyTime(text), minutes(25))
  assert.deepEqual(workingTimes(readTimingLog(text)), [0, minutes(5), minutes(15), 0, minutes(5)])
})

test('counts a turn under way by the clock up to its last event', () => {
  assert.equal(busyTime(log(['10:00', 'a', 'prompt'], ['10:12', 'a', 'task'])), minutes(12))
  assert.equal(busyTime(log(['10:00', 'a', 'prompt'])), 0, 'a prompt alone is a turn of no time')
})

test('counts lines of both kinds, each by its own rule', () => {
  const text = log(['10:00', 'a', 'prompt'], ['10:10', 'a', 'artifact'], ['10:30', 'a', 'stop', spent(5)])
  assert.equal(busyTime(text), minutes(15))
})

test('counts each of two sessions that work at the same time by the clock', () => {
  const text = log(['10:00', 'a', 'prompt'], ['10:20', 'b', 'prompt'], ['10:30', 'a', 'stop'], ['10:40', 'b', 'stop'])
  assert.equal(busyTime(text), minutes(50))
})

test("counts nothing by the clock for a session's events before its first prompt", () => {
  const text = log(['10:00', 'a', 'artifact'], ['10:10', 'a', 'task'], ['10:20', 'a', 'prompt'], ['10:25', 'a', 'stop'])
  assert.equal(busyTime(text), minutes(5))
  // Another session's prompt doesn't start this one's turn.
  assert.equal(busyTime(log(['10:00', 'b', 'prompt'], ['10:10', 'a', 'task'], ['10:20', 'a', 'stop'])), 0)
})

test('reads an `ms` or a `use` that is not well formed as not recorded', () => {
  const row = { model: 'claude-opus-5-5', effort: 'high', req: 2, out: 300 }
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:10', 'a', 'task', { ms: -1 }],
    ['10:20', 'a', 'task', { ms: '9000' }],
    ['10:30', 'a', 'task', { ms: minutes(1), use: [{ effort: 'high', req: 1 }] }],
    ['10:40', 'a', 'task', { ms: minutes(1), use: [{ ...row, out: -300 }] }],
    ['10:50', 'a', 'stop', { ms: minutes(1), use: [row] }]
  )
  const events = readTimingLog(text)
  assert.deepEqual(
    events.map((event) => event.ms),
    [undefined, undefined, undefined, minutes(1), minutes(1), minutes(1)]
  )
  assert.deepEqual(
    events.map((event) => event.use),
    [undefined, undefined, undefined, undefined, undefined, [row]]
  )
  assert.equal(busyTime(text), minutes(10 + 10 + 3), 'the lines without a time count by the clock')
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

// panel-data, "A task's busy time"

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

test("gives a task the working time its item's lines record, not the clock's", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:01', 'a', 'phase', { phase: 'apply', ...spent(1) }],
    // The person took 3 of these 4 minutes to approve a call.
    ['10:05', 'a', 'task', { id: '1.1', done: true, ...spent(1) }],
    ['10:12', 'a', 'task', { id: '1.2', done: true, ...spent(7) }],
    // Ticked in the same edit as 1.2: its own line records nothing.
    ['10:12', 'a', 'task', { id: '1.3', done: true, ...spent(0) }],
    // What is left of the turn goes to the task ticked next, in the next turn.
    ['10:20', 'a', 'stop', spent(5)],
    ['11:00', 'a', 'prompt', spent(0)],
    ['11:10', 'a', 'task', { id: '2.1', done: true, ...spent(4) }],
    // 1.1 is unticked and ticked done again: what that took adds to the minute it had.
    ['11:12', 'a', 'task', { id: '1.1', done: false, ...spent(2) }],
    ['11:15', 'a', 'task', { id: '1.1', done: true, ...spent(3) }]
  )
  assert.deepEqual(taskTimes(text), { '1.1': minutes(6), '1.2': minutes(7), '1.3': 0, '2.1': minutes(9) })
  assert.equal(busyTime(text), minutes(23), "the tasks' times and the phase's own line add up to the change's")
})

test("adds another session's lines to the task ticked next", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'task', { id: '1.1', done: true, ...spent(5) }],
    ['10:08', 'b', 'stop', spent(3)],
    ['10:10', 'a', 'task', { id: '1.2', done: true, ...spent(5) }]
  )
  assert.deepEqual(taskTimes(text), { '1.1': minutes(5), '1.2': minutes(8) })
})

test('counts a tick that records no working time by the clock, beside one that records it', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:04', 'a', 'task', { id: '1.1', done: true }],
    ['10:30', 'a', 'task', { id: '1.2', done: true, ...spent(2) }]
  )
  assert.deepEqual(taskTimes(text), { '1.1': minutes(4), '1.2': minutes(2) })
})

test('gives each line the line that ends its item, and none to a phase line or to a line after the last item', () => {
  const events = readTimingLog(
    log(
      ['10:00', 'a', 'prompt'],
      ['10:01', 'a', 'phase', { phase: 'propose' }],
      // Outside apply and verify, an artifact ends an item.
      ['10:02', 'a', 'artifact', { file: 'proposal.md', op: 'created' }],
      ['10:03', 'a', 'artifact', { file: 'design.md', op: 'created' }],
      ['10:04', 'a', 'stop'],
      ['10:05', 'a', 'prompt'],
      ['10:06', 'a', 'phase', { phase: 'apply' }],
      // In apply it doesn't, and neither does a task unticked: both are lines of the task ticked next.
      ['10:07', 'a', 'artifact', { file: 'design.md', op: 'edited' }],
      ['10:08', 'a', 'task', { id: '1.1', done: false }],
      ['10:09', 'a', 'task', { id: '1.1', done: true }],
      ['10:10', 'a', 'stop']
    )
  )
  const ends = itemEnds(events).map((end) => (end ? events.indexOf(end) : undefined))
  assert.deepEqual(ends, [undefined, undefined, 2, 3, undefined, undefined, undefined, 9, 9, 9, undefined])
  assert.deepEqual(itemEnds([]), [])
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
