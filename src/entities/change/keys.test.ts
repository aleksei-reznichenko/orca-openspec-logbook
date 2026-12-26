import { assert, test } from 'orca/testing'
import { changeKey, isArchiveOf, readChangeKey } from './keys'

test("keys a change by its folder's path, so an active and an archived one of the same name never meet", () => {
  const name = '2026-12-17-tidy-up'
  assert.equal(changeKey({ name }), '2026-12-17-tidy-up')
  assert.equal(
    changeKey({ name, archived: true }),
    'archive/2026-12-17-tidy-up'
  )
})

test("reads a change's key back: whether it is archived, and the name to show, its archive date apart", () => {
  assert.deepEqual(readChangeKey('archive/2026-12-17-tidy-up'), {
    archived: true,
    date: '2026-12-17',
    name: 'tidy-up',
  })
  assert.deepEqual(readChangeKey('archive/old-experiment'), {
    archived: true,
    name: 'old-experiment',
  })
  // An active change's name is shown whole: a date in it says nothing of an archive.
  assert.deepEqual(readChangeKey('2026-12-17-tidy-up'), {
    archived: false,
    name: '2026-12-17-tidy-up',
  })
  assert.deepEqual(readChangeKey('archive'), {
    archived: false,
    name: 'archive',
  })
})

test('knows the folder a change is archived in by its name, after an archive date or alone', () => {
  assert.equal(isArchiveOf('2026-12-24-tidy-up', 'tidy-up'), true)
  assert.equal(
    isArchiveOf('tidy-up', 'tidy-up'),
    true,
    'moved by hand, without a date'
  )
  // A name that starts with a date gets no second one, but from a CLI older than 1.7.
  assert.equal(isArchiveOf('2026-12-17-tidy-up', '2026-12-17-tidy-up'), true)
  assert.equal(
    isArchiveOf('2026-12-24-2026-12-17-tidy-up', '2026-12-17-tidy-up'),
    true
  )
  assert.equal(
    isArchiveOf('2026-12-24-tidy-up', '2026-12-17-tidy-up'),
    false,
    'another day in its name'
  )
  // Names that only end or start alike.
  assert.equal(isArchiveOf('2026-12-24-re-tidy-up', 'tidy-up'), false)
  assert.equal(isArchiveOf('2026-12-24-tidy-up-2', 'tidy-up'), false)
})
