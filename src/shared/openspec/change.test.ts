import { assert, test } from 'orca/testing'
import { isCalendarDate, splitArchiveName } from './change'

test("splits an archived change's folder name into its date and the rest", () => {
  assert.deepEqual(splitArchiveName('2026-12-17-show-actual-changes'), {
    date: '2026-12-17',
    name: 'show-actual-changes',
  })
  assert.deepEqual(
    splitArchiveName('2026-12-17-2026-01-07-report'),
    { date: '2026-12-17', name: '2026-01-07-report' },
    'the first date only'
  )
  assert.deepEqual(
    splitArchiveName('old-experiment'),
    { name: 'old-experiment' },
    'no date'
  )
})

test('leaves a name that only looks dated whole', () => {
  for (const name of [
    '2026-12-17-',
    '2026-12-17',
    '2026-1-7-foo',
    '20261217-foo',
    'foo-2026-12-17-bar',
  ]) {
    assert.deepEqual(splitArchiveName(name), { name }, name)
  }
})

test('tells a real `YYYY-MM-DD` date from one that only looks like one', () => {
  for (const text of ['2026-12-19', '2024-02-29', '0001-01-01'])
    assert.ok(isCalendarDate(text), text)
  for (const text of [
    '2026-13-01',
    '2026-02-30',
    '2025-02-29',
    '2026-12-1',
    '2026-12-19T00:00:00Z',
    'today',
    '',
  ]) {
    assert.ok(!isCalendarDate(text), text)
  }
})
