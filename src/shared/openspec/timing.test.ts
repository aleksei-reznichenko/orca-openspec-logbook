import { assert, test } from 'orca/testing'
import { costOf } from './rates'
import {
  archiveTime,
  busyTime,
  costText,
  formatDuration,
  itemEnds,
  logCost,
  minuteDuration,
  readTimingLog,
  roundedHours,
  taskCosts,
  taskTimes,
  timingBreakdown,
  tokensText,
  workingTimes,
} from './timing'

/** A log of `[time, session, kind, more]` lines, the times as `HH:MM` on one day and `more` a line's other fields. */
function log(
  ...events: [string, string, string, Record<string, unknown>?][]
): string {
  return events
    .map(([time, s, e, more]) =>
      JSON.stringify({ t: `2026-12-19T${time}:00.000Z`, s, e, ...more })
    )
    .join('\n')
}

const minutes = (count: number) => count * 60_000
/** A line's fields when it records `count` minutes of working time. */
const spent = (count: number) => ({ ms: minutes(count) })

// panel-data, "A change's busy time"

test("prices a log's requests, or gives no cost without one, or with one the rates can't price", () => {
  // 1M output tokens at $20 and 1M read from the cache at $0.20, over two lines.
  const opus = (out: number, read = 0) => ({
    use: [{ model: 'claude-opus-5-5', req: 1, out, read }],
  })
  const priced = log(
    ['10:00', 'a', 'prompt', opus(600_000)],
    ['10:10', 'a', 'stop', opus(400_000, 1_000_000)]
  )
  assert.equal(logCost(readTimingLog(priced), costOf)?.toFixed(2), '20.20')
  assert.equal(
    logCost(readTimingLog(log(['10:00', 'a', 'prompt', spent(1)])), costOf),
    undefined,
    'no request recorded'
  )
  assert.equal(logCost(readTimingLog(''), costOf), undefined)
  const unknown = log([
    '10:20',
    'a',
    'stop',
    { use: [{ model: 'claude-unknown', req: 1, out: 10 }] },
  ])
  assert.equal(
    logCost(readTimingLog(`${priced}\n${unknown}`), costOf),
    undefined,
    'a request of a model without rates'
  )
})

test("adds up the working time that two turns' lines record", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:30', 'a', 'artifact', spent(12)],
    ['10:45', 'a', 'stop', spent(8)],
    ['11:00', 'a', 'prompt', spent(0)],
    ['11:30', 'a', 'stop', spent(5)]
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(25))
})

test("counts a line's own time, not the clock's", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'a', 'task', spent(12)],
    ['10:30', 'a', 'stop', spent(3)]
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(15))
})

test("counts the time on a prompt's line, the end of a turn that the person interrupted", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'a', 'task', spent(10)],
    ['11:00', 'a', 'prompt', spent(2)]
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(12))
})

test('counts each of two sessions that work at the same time', () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:20', 'b', 'prompt', spent(0)],
    ['10:30', 'a', 'stop', spent(30)],
    ['10:40', 'b', 'stop', spent(20)]
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(50))
})

test('counts a turn under way up to its last line', () => {
  assert.equal(
    busyTime(
      readTimingLog(
        log(
          ['10:00', 'a', 'prompt', spent(0)],
          ['10:12', 'a', 'task', spent(9)]
        )
      )
    ),
    minutes(9)
  )
})

test('gives no busy time for a log without turns, and passes over lines that are not timed events', () => {
  const text = [
    'not json',
    JSON.stringify({ t: 'yesterday', s: 'a', e: 'prompt' }),
    JSON.stringify({ s: 'a', e: 'prompt' }),
    '42',
    log(['10:00', 'a', 'artifact', spent(4)], ['10:05', 'a', 'stop']),
  ].join('\n')
  assert.equal(busyTime(readTimingLog(text)), undefined)
  assert.equal(busyTime(readTimingLog('')), undefined)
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
  assert.equal(busyTime(readTimingLog(text)), minutes(73))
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
  assert.equal(busyTime(readTimingLog(text)), minutes(25))
  assert.deepEqual(workingTimes(readTimingLog(text)), [
    0,
    minutes(5),
    minutes(15),
    0,
    minutes(5),
  ])
})

test('counts a turn under way by the clock up to its last event', () => {
  assert.equal(
    busyTime(
      readTimingLog(log(['10:00', 'a', 'prompt'], ['10:12', 'a', 'task']))
    ),
    minutes(12)
  )
  assert.equal(
    busyTime(readTimingLog(log(['10:00', 'a', 'prompt']))),
    0,
    'a prompt alone is a turn of no time'
  )
})

test('counts lines of both kinds, each by its own rule', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:10', 'a', 'artifact'],
    ['10:30', 'a', 'stop', spent(5)]
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(15))
})

test('counts each of two sessions that work at the same time by the clock', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:20', 'b', 'prompt'],
    ['10:30', 'a', 'stop'],
    ['10:40', 'b', 'stop']
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(50))
})

test("counts nothing by the clock for a session's events before its first prompt", () => {
  const text = log(
    ['10:00', 'a', 'artifact'],
    ['10:10', 'a', 'task'],
    ['10:20', 'a', 'prompt'],
    ['10:25', 'a', 'stop']
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(5))
  // Another session's prompt doesn't start this one's turn.
  assert.equal(
    busyTime(
      readTimingLog(
        log(
          ['10:00', 'b', 'prompt'],
          ['10:10', 'a', 'task'],
          ['10:20', 'a', 'stop']
        )
      )
    ),
    0
  )
})

test('reads an `ms` or a `use` that is not well formed as not recorded', () => {
  const row = { model: 'claude-opus-5-5', effort: 'high', req: 2, out: 300 }
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:10', 'a', 'task', { ms: -1 }],
    ['10:20', 'a', 'task', { ms: '9000' }],
    [
      '10:30',
      'a',
      'task',
      { ms: minutes(1), use: [{ effort: 'high', req: 1 }] },
    ],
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
  assert.equal(
    busyTime(readTimingLog(text)),
    minutes(10 + 10 + 3),
    'the lines without a time count by the clock'
  )
})

test('reads the events oldest first, whatever order the lines are in', () => {
  const text = log(['10:30', 'a', 'stop'], ['10:00', 'a', 'prompt'])
  assert.deepEqual(
    readTimingLog(text).map((event) => event.e),
    ['prompt', 'stop']
  )
  assert.equal(busyTime(readTimingLog(text)), minutes(30))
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

test('writes a time in whole minutes, as rows end in one', () => {
  assert.equal(minuteDuration(0), '0m')
  assert.equal(minuteDuration(4_000), '<1m')
  assert.equal(minuteDuration(29_499), '<1m')
  assert.equal(minuteDuration(29_500), '1m')
  // To the nearest minute: 2m 05s down, 1m 40s up.
  assert.equal(minuteDuration(125_000), '2m')
  assert.equal(minuteDuration(100_000), '2m')
  assert.equal(minuteDuration(minutes(13)), '13m')
  // Under an hour, never up to 60; from an hour on, as formatDuration writes it.
  assert.equal(minuteDuration(3_599_000), '59m')
  assert.equal(minuteDuration(minutes(73)), '1h 13m')
})

test('rounds a busy time to whole hours from 10h up, to the nearest', () => {
  // Under 10h, none: the time keeps its minutes.
  assert.equal(roundedHours(minutes(9 * 60 + 59)), undefined)
  assert.equal(roundedHours(36_000_000 - 501), undefined)
  // From 10h, as formatDuration writes it, on: never under 10h, and up from half an hour.
  assert.equal(roundedHours(36_000_000 - 500), '10h')
  assert.equal(roundedHours(minutes(10 * 60 + 29)), '10h')
  assert.equal(roundedHours(minutes(10 * 60 + 30)), '11h')
  assert.equal(roundedHours(minutes(13 * 60 + 55)), '14h')
  assert.equal(roundedHours(minutes(152 * 60 + 10)), '152h')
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
  assert.deepEqual(taskTimes(readTimingLog(text)), {
    '1.1': minutes(4),
    '1.2': minutes(5),
    '1.3': 0,
    '2.1': minutes(9),
  })
  assert.deepEqual(taskTimes(readTimingLog('')), {}, 'no log, no times')
})

test("prices each ticked task's requests by the same split as its time, and leaves out those without a price", () => {
  // A million output tokens at $20 a million, so each request's price is its `out` in dollars over a million.
  const opus = (out: number) => ({
    use: [{ model: 'claude-opus-5-5', req: 1, out: out * 50_000 }],
  })
  const text = log(
    ['10:00', 'a', 'prompt', opus(1)],
    ['10:01', 'a', 'phase', { phase: 'apply', ...opus(2) }],
    // 1.1 gets its own line's and the lines since the phase began: $3 and $4.
    ['10:05', 'a', 'artifact', opus(3)],
    ['10:10', 'a', 'task', { id: '1.1', done: true, ...opus(4) }],
    // 1.2's lines record no request: no cost.
    ['10:12', 'a', 'task', { id: '1.2', done: true }],
    // 1.3's request is of a model the rates don't have: no cost either.
    [
      '10:15',
      'a',
      'task',
      {
        id: '1.3',
        done: true,
        use: [{ model: 'claude-unknown', req: 1, out: 10 }],
      },
    ],
    ['10:20', 'a', 'stop', opus(5)]
  )
  assert.deepEqual(
    Object.entries(taskCosts(readTimingLog(text), costOf)).map(([id, cost]) => [
      id,
      cost.toFixed(2),
    ]),
    [['1.1', '7.00']]
  )
  assert.deepEqual(taskCosts(readTimingLog(''), costOf), {}, 'no log, no costs')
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
  assert.deepEqual(taskTimes(readTimingLog(text)), {
    '1.1': minutes(6),
    '1.2': minutes(7),
    '1.3': 0,
    '2.1': minutes(9),
  })
  assert.equal(
    busyTime(readTimingLog(text)),
    minutes(23),
    "the tasks' times and the phase's own line add up to the change's"
  )
})

test("adds another session's lines to the task ticked next", () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'task', { id: '1.1', done: true, ...spent(5) }],
    ['10:08', 'b', 'stop', spent(3)],
    ['10:10', 'a', 'task', { id: '1.2', done: true, ...spent(5) }]
  )
  assert.deepEqual(taskTimes(readTimingLog(text)), {
    '1.1': minutes(5),
    '1.2': minutes(8),
  })
})

test('counts a tick that records no working time by the clock, beside one that records it', () => {
  const text = log(
    ['10:00', 'a', 'prompt'],
    ['10:04', 'a', 'task', { id: '1.1', done: true }],
    ['10:30', 'a', 'task', { id: '1.2', done: true, ...spent(2) }]
  )
  assert.deepEqual(taskTimes(readTimingLog(text)), {
    '1.1': minutes(4),
    '1.2': minutes(2),
  })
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
  const ends = itemEnds(events).map((end) =>
    end ? events.indexOf(end) : undefined
  )
  assert.deepEqual(ends, [
    undefined,
    undefined,
    2,
    3,
    undefined,
    undefined,
    undefined,
    9,
    9,
    9,
    undefined,
  ])
  assert.deepEqual(itemEnds([]), [])
})

/** An archive phase's start at `HH:MM`, as the hook logs it. */
function archivePhase(time: string): string {
  return JSON.stringify({
    t: `2026-12-19T${time}:00.000Z`,
    s: 'a',
    e: 'phase',
    phase: 'archive',
  })
}

const at = (time: string) => Date.parse(`2026-12-19T${time}:00.000Z`)

test('gives the start of the archive phase as the archive time, not the events after it', () => {
  const text = [
    log(['13:40', 'a', 'prompt']),
    archivePhase('13:57'),
    log(['13:58', 'a', 'stop']),
  ].join('\n')
  assert.equal(archiveTime(readTimingLog(text)), at('13:57'))
})

test('gives the latest start of the archive phase of a change archived twice', () => {
  const text = [
    archivePhase('13:57'),
    log(['10:20', 'a', 'stop']),
    archivePhase('10:15'),
  ].join('\n')
  assert.equal(archiveTime(readTimingLog(text)), at('13:57'))
})

test('gives the last event as the archive time of a log without an archive phase', () => {
  const apply = JSON.stringify({
    t: '2026-12-19T15:00:00.000Z',
    s: 'a',
    e: 'phase',
    phase: 'apply',
  })
  const text = [
    apply,
    log(['16:40', 'a', 'stop'], ['16:00', 'a', 'prompt']),
  ].join('\n')
  assert.equal(archiveTime(readTimingLog(text)), at('16:40'))
})

test('gives no archive time for a log without a timed event, passing over lines that are not one', () => {
  assert.equal(archiveTime(readTimingLog('')), undefined)
  assert.equal(
    archiveTime(
      readTimingLog(
        [
          'not json',
          JSON.stringify({ t: 'yesterday', s: 'a', e: 'phase' }),
        ].join('\n')
      )
    ),
    undefined
  )
  const unreadable = ['not json', archivePhase('09:00'), '42'].join('\n')
  assert.equal(archiveTime(readTimingLog(unreadable)), at('09:00'))
})

// panel-data, "A change's time breakdown", "A change's wall time" and "A change's cost"

/** A breakdown of `text` priced by the rates table. */
const breakdown = (text: string) => timingBreakdown(readTimingLog(text), costOf)
/** A breakdown's phases and their items, without usage or costs: each phase's name, time and items. */
const shape = (text: string) =>
  breakdown(text)?.phases.map(({ phase, ms, items }) => ({
    phase,
    ms,
    items: items.map(({ use: _use, cost: _cost, ...item }) => item),
  }))
/** A line's fields when it records `count` output tokens on `model`. */
const tokens = (
  count: number,
  model = 'claude-opus-5-5',
  more: Record<string, unknown> = {}
) => ({
  use: [{ model, req: 1, out: count, ...more }],
})

test('splits a change by phase and item', () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:01', 'a', 'phase', { phase: 'explore', ...spent(0) }],
    [
      '10:04',
      'a',
      'artifact',
      { file: 'proposal.md', op: 'created', ...spent(3) },
    ],
    ['10:05', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:09', 'a', 'task', { id: '1.1', done: true, ...spent(4) }],
    ['10:10', 'a', 'stop', spent(1)]
  )
  assert.deepEqual(shape(text), [
    { phase: undefined, ms: 0, items: [] },
    {
      phase: 'explore',
      ms: minutes(3),
      items: [
        {
          kind: 'artifact',
          file: 'proposal.md',
          op: 'created',
          ms: minutes(3),
        },
      ],
    },
    {
      phase: 'apply',
      ms: minutes(5),
      items: [
        { kind: 'task', id: '1.1', ms: minutes(4) },
        { kind: 'rest', ms: minutes(1) },
      ],
    },
  ])
  assert.equal(breakdown(text)?.current, 'apply')
})

test('leaves out the phase before the first when the log starts with a phase line', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:04', 'a', 'stop', spent(3)]
  )
  assert.deepEqual(
    breakdown(text)?.phases.map(({ phase, ms }) => ({ phase, ms })),
    [{ phase: 'apply', ms: minutes(3) }]
  )
})

test('adds a phase started again to its first span, in its first place', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'stop', spent(4)],
    ['10:06', 'a', 'phase', { phase: 'verify', ...spent(0) }],
    ['10:08', 'a', 'stop', spent(2)],
    ['10:09', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:15', 'a', 'stop', spent(6)]
  )
  assert.deepEqual(
    breakdown(text)?.phases.map(({ phase, ms, wallMs }) => ({
      phase,
      ms,
      wallMs,
    })),
    [
      { phase: 'apply', ms: minutes(10), wallMs: minutes(12) },
      { phase: 'verify', ms: minutes(2), wallMs: minutes(3) },
    ]
  )
  assert.equal(breakdown(text)?.current, 'apply')
})

test('keeps the lines before the first phase in a phase without a name', () => {
  const text = log(
    ['10:00', 'a', 'prompt', spent(0)],
    ['10:02', 'a', 'stop', spent(2)],
    ['10:05', 'a', 'phase', { phase: 'explore', ...spent(0) }],
    ['10:06', 'a', 'stop', spent(1)]
  )
  assert.deepEqual(
    breakdown(text)?.phases.map(({ phase, ms }) => ({ phase, ms })),
    [
      { phase: undefined, ms: minutes(2) },
      { phase: 'explore', ms: minutes(1) },
    ]
  )
})

test('names the task ticked in the same edit before a task with no time of its own', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:07', 'a', 'task', { id: '1.2', done: true, ...spent(6) }],
    ['10:07', 'a', 'task', { id: '1.3', done: true, ...spent(0) }]
  )
  assert.deepEqual(shape(text)?.[0]?.items, [
    { kind: 'task', id: '1.2', ms: minutes(6) },
    { kind: 'task', id: '1.3', with: '1.2', ms: 0 },
  ])
})

test('shows no rest under a second, nor in a phase without items', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'task', { id: '1.1', done: true, ...spent(4) }],
    ['10:06', 'a', 'stop', { ms: 999 }],
    ['10:07', 'a', 'phase', { phase: 'verify', ...spent(0) }],
    ['10:09', 'a', 'stop', spent(2)]
  )
  assert.deepEqual(
    shape(text)?.map(({ phase, items }) => ({
      phase,
      items: items.map((item) => item.kind),
    })),
    [
      { phase: 'apply', items: ['task'] },
      { phase: 'verify', items: [] },
    ]
  )
})

test("gives each phase the wall time from its line to the next phase's, adding up to the change's", () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'explore', ...spent(0) }],
    ['10:22', 'a', 'stop', spent(22)],
    ['10:43', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['11:20', 'a', 'stop', spent(36)]
  )
  const { phases = [], wallMs } = breakdown(text) ?? {}
  assert.deepEqual(
    phases.map((phase) => [phase.phase, phase.wallMs]),
    [
      ['explore', minutes(43)],
      ['apply', minutes(37)],
    ]
  )
  assert.equal(wallMs, minutes(80))
  // Lines before the first phase count to a phase of their own, so the sum still holds.
  const early = breakdown(
    `${log(['09:50', 'a', 'prompt', spent(0)], ['09:55', 'a', 'stop', spent(5)])}\n${text}`
  )
  assert.deepEqual(
    early?.phases.map((phase) => phase.wallMs),
    [minutes(10), minutes(43), minutes(37)]
  )
  assert.equal(early?.wallMs, minutes(90))
})

test("gives a change's wall time from its log's first line to its last", () => {
  const text = log(
    ['12:24', 'a', 'prompt', spent(0)],
    ['13:23', 'a', 'stop', spent(30)]
  )
  assert.equal(breakdown(text)?.wallMs, minutes(59))
})

test('prices the tokens its lines record', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'stop', { ...spent(4), ...tokens(1_000_000) }]
  )
  const result = breakdown(text)
  assert.equal(result?.cost, 20)
  assert.equal(result?.phases[0]?.cost, 20)
  assert.equal(result?.pricedCost, 20)
  assert.equal(result?.anyPriced, true)
})

test('gives no cost to a part, nor to the change, with a request on a model the rates do not list', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'explore', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'stop', { ...spent(4), ...tokens(1_000_000) }],
    ['10:06', 'a', 'phase', { phase: 'verify', ...spent(0) }],
    [
      '10:08',
      'a',
      'stop',
      { ...spent(2), ...tokens(1_000, 'some-other-model') },
    ]
  )
  const result = breakdown(text)
  assert.equal(result?.phases[0]?.cost, 20)
  assert.equal(result?.phases[1]?.cost, undefined)
  assert.equal(result?.cost, undefined)
  assert.equal(result?.pricedCost, 20)
})

test('gives no cost to an item with a request in fast mode', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    [
      '10:05',
      'a',
      'task',
      {
        id: '1.1',
        done: true,
        ...spent(4),
        ...tokens(1_000, 'claude-opus-5-5', { fast: true }),
      },
    ],
    [
      '10:07',
      'a',
      'task',
      { id: '1.2', done: true, ...spent(2), ...tokens(1_000_000) },
    ]
  )
  const items = breakdown(text)?.phases[0]?.items
  assert.equal(items?.[0]?.cost, undefined)
  assert.equal(items?.[1]?.cost, 20)
})

test('gives no costs at all when no request can be priced', () => {
  const text = log(
    ['10:00', 'a', 'phase', { phase: 'apply', ...spent(0) }],
    ['10:01', 'a', 'prompt', spent(0)],
    ['10:05', 'a', 'stop', spent(4)]
  )
  const result = breakdown(text)
  assert.equal(result?.anyPriced, false)
  assert.equal(result?.cost, undefined)
  assert.equal(result?.phases[0]?.cost, undefined)
})

test('gives no breakdown for a log without events', () => {
  assert.equal(breakdown('not json'), undefined)
})

test('writes a cost in whole dollars from $1 on, and in cents under it', () => {
  assert.deepEqual(
    [0, 0.004, 0.5, 0.994, 0.995, 1, 1.49, 1.5, 12.345, 340.86].map(costText),
    ['$0.00', '$0.00', '$0.50', '$0.99', '$1', '$1', '$1', '$2', '$12', '$341']
  )
})

test('writes tokens in at most three digits, in thousands and millions', () => {
  assert.deepEqual(
    [
      0, 940, 999, 1000, 34_259, 422_853, 999_499, 999_600, 1_492_100,
      2_000_000, 9_960_000, 12_345_678,
    ].map(tokensText),
    [
      '0',
      '940',
      '999',
      '1k',
      '34k',
      '423k',
      '999k',
      '1M',
      '1.5M',
      '2M',
      '10M',
      '12M',
    ]
  )
})
