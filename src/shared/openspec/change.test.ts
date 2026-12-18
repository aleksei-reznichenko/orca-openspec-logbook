import { assert, test } from 'orca/testing'
import { splitArchiveName } from './change'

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
  assert.deepEqual(splitArchiveName('old-experiment'), { name: 'old-experiment' }, 'no date')
})

test('leaves a name that only looks dated whole', () => {
  for (const name of ['2026-12-17-', '2026-12-17', '2026-1-7-foo', '20261217-foo', 'foo-2026-12-17-bar']) {
    assert.deepEqual(splitArchiveName(name), { name }, name)
  }
})
