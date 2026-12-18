import { assert, test } from 'orca/testing'
import { changeKey, readChangeKey, splitArchiveName } from './changes'

test("keys a change by its folder's path, so an active and an archived one of the same name never meet", () => {
  const name = '2026-12-17-tidy-up'
  assert.equal(changeKey({ name }), '2026-12-17-tidy-up')
  assert.equal(changeKey({ name, archived: true }), 'archive/2026-12-17-tidy-up')
})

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

test("reads a change's key back: whether it is archived, and the name to show, its archive date apart", () => {
  assert.deepEqual(readChangeKey('archive/2026-12-17-tidy-up'), { archived: true, date: '2026-12-17', name: 'tidy-up' })
  assert.deepEqual(readChangeKey('archive/old-experiment'), { archived: true, name: 'old-experiment' })
  // An active change's name is shown whole: a date in it says nothing of an archive.
  assert.deepEqual(readChangeKey('2026-12-17-tidy-up'), { archived: false, name: '2026-12-17-tidy-up' })
  assert.deepEqual(readChangeKey('archive'), { archived: false, name: 'archive' })
})
