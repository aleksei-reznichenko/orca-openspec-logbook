import { assert, test } from 'orca/testing'
import { busyIntervals, busyTime, formatDuration, readTimingLog } from './timing'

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
