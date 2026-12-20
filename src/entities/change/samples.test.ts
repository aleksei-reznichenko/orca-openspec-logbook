import { assert, test } from 'orca/testing'
import { splitArchiveName } from '../../shared/openspec'
import { pinTimeZone } from '../../testing'
import { changeTimeText, progressStartText } from './labels'
import { sampleArchivedChanges, sampleChanges } from './samples'

// Archive times are read in a known zone (see `pinTimeZone`).
pinTimeZone()

test("every sample change's counts match its tasks", () => {
  for (const change of [...sampleChanges, ...sampleArchivedChanges]) {
    const tasks = change.taskGroups.flatMap((group) => group.tasks)
    assert.equal(change.totalTasks, tasks.length, `${change.name}: total`)
    assert.equal(change.completedTasks, tasks.filter((task) => task.done).length, `${change.name}: checked`)
    const status =
      change.totalTasks === 0 ? 'no-tasks' : change.completedTasks === change.totalTasks ? 'complete' : 'in-progress'
    assert.equal(change.status, status, `${change.name}: status, as the CLI derives it`)
  }
})

test('the sample changes cover each case of the change list, newest first', () => {
  assert.deepEqual(
    sampleChanges.map((change) => [change.name, `${change.completedTasks}/${change.totalTasks}`]),
    [
      ['add-view-switcher', '0/0'],
      ['add-openspec-panel', '16/16'],
      ['add-data-worker', '4/11'],
      ['show-change-time', '7/11'],
      ['update-readme', '0/2'],
    ]
  )
  const times = sampleChanges.map((change) => Date.parse(change.lastModified))
  assert.deepEqual(
    [...times].sort((a, b) => b - a),
    times,
    'newest first'
  )
  // The archived change's notes-only section comes through as a group without tasks.
  const panel = sampleChanges.find((change) => change.name === 'add-openspec-panel')
  assert.deepEqual(panel?.taskGroups.at(-1), { title: 'Workflow follow-up', tasks: [] })
  const statuses = new Set(sampleChanges.flatMap((change) => change.artifacts.map((artifact) => artifact.status)))
  assert.deepEqual([...statuses].sort(), ['blocked', 'done', 'ready', 'skipped'], 'every artifact state appears')
})

test("the archived sample changes cover each case of an archived change's row, newest first", () => {
  // Every task checked, one left unchecked, and no tasks.
  assert.deepEqual(
    sampleArchivedChanges.map((change) => [
      change.name,
      change.archived,
      `${change.completedTasks}/${change.totalTasks}`,
    ]),
    [
      ['2026-12-11-pin-header-and-scroll-body', true, '5/5'],
      ['2026-12-09-try-html-panel', true, '2/3'],
      ['2026-12-08-note-panel-limits', true, '0/0'],
    ]
  )
  const dates = sampleArchivedChanges.map((change) => splitArchiveName(change.name).date)
  assert.ok(
    dates.every((date) => date !== undefined),
    'each with a date'
  )
  assert.deepEqual([...dates].sort().reverse(), dates, 'newest first')
  assert.ok(
    sampleChanges.every((change) => change.archived === undefined),
    'no active one marked archived'
  )
})

test('the sample changes show each kind of time: a busy time, a rough span, under a day, and none', () => {
  assert.deepEqual(
    [...sampleChanges, ...sampleArchivedChanges]
      .filter((change) => change.totalTasks > 0)
      .map((change) => [change.name, changeTimeText(change)]),
    [
      ['add-openspec-panel', '1h 13m'],
      ['add-data-worker', '~3d'],
      ['show-change-time', '13m'],
      ['update-readme', undefined],
      ['2026-12-11-pin-header-and-scroll-body', '<1d'],
      ['2026-12-09-try-html-panel', '2m 05s'],
    ]
  )
})

test("one archived sample change was archived on the day after its folder's date, which its row and page show", () => {
  // The year is left out only in 2026, so the days are compared without it.
  const withoutYear = (text: string | undefined) => text?.replaceAll(', 2026', '')
  assert.deepEqual(
    sampleArchivedChanges.map((change) => [
      change.name,
      withoutYear(progressStartText(change)),
      withoutYear(progressStartText(change, { withTime: true })),
    ]),
    [
      ['2026-12-11-pin-header-and-scroll-body', 'Dec 11 · Spent <1d', 'Dec 11 · Spent <1d'],
      ['2026-12-09-try-html-panel', 'Dec 9 → Dec 10 · Spent 2m 05s', 'Dec 9 → Dec 10, 14:00 · Spent 2m 05s'],
      // No tasks, so no progress row shows this.
      ['2026-12-08-note-panel-limits', 'Dec 8', 'Dec 8'],
    ]
  )
})
