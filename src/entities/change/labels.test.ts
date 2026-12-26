import { assert, test } from 'orca/testing'
import { archived, change, localTime, pinTimeZone } from '../../testing'
import { changeDays, changeFacts, factsLine, timeFact } from './labels'

pinTimeZone()

/** A year that is never the current one, so the dates read the same whatever year the tests run in. */
const year = 2020

test('says when the changes were synced or loaded: its time on the same day, the day too on another', () => {
  const at = Date.parse(localTime(`${year}-12-18T14:32`))
  assert.equal(
    timeFact('synced', at, new Date(localTime(`${year}-12-18T23:59`))),
    'synced 14:32'
  )
  assert.equal(
    timeFact('synced', at, new Date(localTime(`${year}-12-19T00:01`))),
    `synced Dec 18, ${year}, 14:32`
  )
  assert.equal(
    timeFact(
      'synced',
      Date.parse(localTime(`${year}-12-19T00:03`)),
      new Date(localTime(`${year}-12-19T08:00`))
    ),
    'synced 00:03',
    'by the local day, not UTC'
  )
  assert.equal(timeFact('synced', null), undefined, 'none before a first sync')
  assert.equal(
    timeFact('loaded', at, new Date(localTime(`${year}-12-18T15:00`))),
    'loaded 14:32'
  )
})

test('joins the facts that are there into a line, the first with a capital', () => {
  assert.equal(
    factsLine(['created Dec 14', undefined, '', '3/4 artifacts']),
    'Created Dec 14 · 3/4 artifacts'
  )
  assert.equal(factsLine([undefined, 'synced 14:32']), 'Synced 14:32')
  assert.equal(
    factsLine(['created Dec 14', 'synced 14:32'], { start: false }),
    'created Dec 14 · synced 14:32'
  )
  assert.equal(factsLine([]), '')
})

test('says when an active change was created and how many of its artifacts are done', () => {
  const item = { ...change('add-scan'), created: `${year}-12-14` }
  assert.deepEqual(changeFacts(item), [
    `created Dec 14, ${year}`,
    '4/4 artifacts',
  ])
  const planned = {
    ...item,
    artifacts: [
      { id: 'proposal', status: 'done' as const },
      { id: 'tasks', status: 'ready' as const },
    ],
  }
  assert.deepEqual(changeFacts(planned).at(-1), '1/2 artifacts')
  // Its days alone, as the lists say them, leave its artifacts out.
  assert.deepEqual(changeDays(item), [`created Dec 14, ${year}`])
  // What it has no data for is left out.
  assert.deepEqual(
    changeFacts({ ...item, created: undefined, artifacts: [] }),
    []
  )
})

test('says how many days an archived change stayed open, to the date its folder starts with', () => {
  const item = {
    ...archived(`${year}-12-17-tidy-up`),
    created: `${year}-12-14`,
  }
  assert.deepEqual(changeDays(item), [
    `created Dec 14, ${year}`,
    'archived after 3 days',
  ])
  assert.equal(
    changeDays({ ...item, created: `${year}-12-16` })[1],
    'archived after 1 day'
  )
  assert.equal(
    changeDays({ ...item, created: `${year}-12-17` })[1],
    'archived the same day'
  )
  assert.deepEqual(
    changeFacts(item),
    [...changeDays(item), '4/4 artifacts'],
    'before its artifacts on its page'
  )
  // No count without both dates, or with a creation date after the folder's.
  assert.deepEqual(changeDays({ ...item, name: 'old-experiment' }), [
    `created Dec 14, ${year}`,
  ])
  assert.deepEqual(changeDays({ ...item, created: `${year}-12-18` }), [
    `created Dec 18, ${year}`,
  ])
})
