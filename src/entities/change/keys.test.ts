import { assert, test } from 'orca/testing'
import { changeKey, readChangeKey } from './keys'

test("keys a change by its folder's path, so an active and an archived one of the same name never meet", () => {
  const name = '2026-12-17-tidy-up'
  assert.equal(changeKey({ name }), '2026-12-17-tidy-up')
  assert.equal(changeKey({ name, archived: true }), 'archive/2026-12-17-tidy-up')
})

test("reads a change's key back: whether it is archived, and the name to show, its archive date apart", () => {
  assert.deepEqual(readChangeKey('archive/2026-12-17-tidy-up'), { archived: true, date: '2026-12-17', name: 'tidy-up' })
  assert.deepEqual(readChangeKey('archive/old-experiment'), { archived: true, name: 'old-experiment' })
  // An active change's name is shown whole: a date in it says nothing of an archive.
  assert.deepEqual(readChangeKey('2026-12-17-tidy-up'), { archived: false, name: '2026-12-17-tidy-up' })
  assert.deepEqual(readChangeKey('archive'), { archived: false, name: 'archive' })
})
