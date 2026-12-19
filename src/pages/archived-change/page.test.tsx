// An archived change's page (src/pages/archived-change/page.tsx), opened from its row on the Archived tab
// of the mounted panel.

import type { TestPanel } from 'orca/testing'
import { assert, test } from 'orca/testing'
import { archiveDate } from '../../entities/change'
import {
  archived,
  boxes,
  change,
  detailKeys,
  done,
  group,
  mountWith,
  nodes,
  openArchived,
  openPage,
  readDashboard,
  reload,
  rootKeys,
  task,
  text,
  worker,
} from '../../testing'

/** The title row's texts, as [text, size, muted, whether it shortens to fit]. */
const titleTexts = (view: TestPanel) =>
  view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/change-page-title/'))
    .map((item) => [item.text, item.props.size, item.props.muted ?? false, item.props.truncate ?? false])

/** The title row's back button and the box after it, with the name. */
const backAndTitle = (view: TestPanel) =>
  boxes(boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children)[0]?.children)

test("opens an archived change's page from its row, with its name alone in the title row and its groups collapsed", async () => {
  const name = '2026-12-17-show-actual-changes'
  const view = await mountWith(
    [worker(3)],
    [
      archived(name, [group('1. Scan', task('1.1', true), task('1.2', true)), group('2. Panel', task('2.1', true))]),
      archived('old-experiment'),
    ]
  )
  await openArchived(view, name)
  // The name as an active change's page shows it. Its date is in the dashboard, under the row.
  assert.deepEqual(titleTexts(view), [['show-actual-changes', 'md', false, true]])
  assert.deepEqual(
    backAndTitle(view).map((child) => child.key ?? child.type),
    ['change-page-back', 'Box']
  )
  // "Details on the page": as an active change's, every group collapsed as every task is checked.
  assert.deepEqual(rootKeys(view), [
    'header',
    'change-page-title',
    'change-page-dashboard',
    `change-page-artifacts-archive/${name}`,
    'change-page-body',
  ])
  assert.deepEqual(detailKeys(view, 'change-page'), [
    `progress-archive/${name}`,
    `artifacts-archive/${name}`,
    `group-archive/${name}:1`,
    `group-archive/${name}:2`,
  ])
  assert.equal(
    text(view, `change-page-progress-archive/${name}`),
    `${archiveDate('2026-12-17')} 3 · 100%`,
    'the date from its name'
  )
  assert.ok(view.find({ testId: `change-page-groups-archive/${name}` }), 'its groups button')
  assert.equal(view.find({ testId: 'title' })?.text, 'OpenSpec · Changes')
  // Back to the list, with the archived changes still there.
  await view.press({ testId: 'change-page-back' })
  assert.ok(view.find({ testId: `changes-row-archive/${name}` }))
  // A folder without a date shows its whole name.
  await openPage(view, 'archive/old-experiment')
  assert.deepEqual(titleTexts(view), [['old-experiment', 'md', false, true]])
  await done(view)
})

test("shows an archived change's time spent, archive date, number of tasks and progress in its dashboard", async () => {
  const year = new Date().getFullYear()
  const view = await mountWith(
    [],
    [
      // "An archived change", with no timing log, created the day before it was archived.
      {
        ...archived(`${year}-12-17-show-actual-changes`, [
          group('1. Scan', task('1.1', true)),
          group('2. Panel', task('2.1', true)),
        ]),
        created: `${year}-12-16`,
      },
      // With a timing log.
      {
        ...archived(`${year}-03-09-try-html-panel`, [
          group('1. Trial', task('1.1', true), task('1.2', false), task('1.3', false)),
        ]),
        created: `${year - 1}-12-30`,
        busyMs: 125_000,
      },
      archived('2019-01-01-note-panel-limits'),
      archived(`${year}-13-01-slip-of-the-pen`),
      archived('old-experiment', [group('1. Trial', task('1.1', false))]),
    ]
  )
  await view.press({ testId: 'tab-archived' })
  const dashboard = (name: string) => readDashboard(view, `archive/${name}`)
  // The rough span from its creation to its archive date, which the progress row under the cells starts
  // with too, and the date as Orca writes its own, without the year while it is the current one.
  assert.equal(
    await dashboard(`${year}-12-17-show-actual-changes`),
    `Spent ~1d Archived Dec 17 Tasks 2 Dec 17 · Spent ~1d 2 · 100%`
  )
  // Archived with tasks left: the number says how many were done, as in the change's row in the list.
  // The busy time from its log.
  assert.equal(
    await dashboard(`${year}-03-09-try-html-panel`),
    `Spent 2m 05s Archived Mar 9 Tasks 1/3 Mar 9 · Spent 2m 05s 1/3 · 33%`
  )
  // Its tasks left in orange, Orca's warning tone, as its row's count.
  await openPage(view, `archive/${year}-03-09-try-html-panel`)
  const tasksTone = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/change-page-dashboard-tasks/'))
    .map((item) => [item.text, item.props.tone])
    .at(-1)
  assert.deepEqual(tasksTone, ['1/3', 'warning'])
  await view.press({ testId: 'change-page-back' })
  assert.equal(await dashboard('2019-01-01-note-panel-limits'), 'Spent – Archived Jan 1, 2019 Tasks 0')
  // A folder named by hand may have a date that isn't one, shown as it is, or none.
  assert.equal(await dashboard(`${year}-13-01-slip-of-the-pen`), `Spent – Archived ${year}-13-01 Tasks 0`)
  assert.equal(await dashboard('old-experiment'), 'Spent – Archived Unknown Tasks 0/1 0/1 · 0%')
  // None checked: unlike an active change's, the count stays orange, as the work stopped before it began.
  await openPage(view, 'archive/old-experiment')
  assert.deepEqual(
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/change-page-dashboard-tasks/'))
      .map((item) => [item.text, item.props.tone])
      .at(-1),
    ['0/1', 'warning']
  )
  await view.press({ testId: 'change-page-back' })
  await done(view)
})

test('opens the archived change, not the active one in a folder of the same name', async () => {
  const name = '2026-12-17-tidy-up'
  const view = await mountWith(
    [change(name, [group('1. Still to do', task('1.1', false))])],
    [archived(name, [group('1. Done then', task('1.1', true))])]
  )
  await openArchived(view, name)
  assert.equal(text(view, `change-page-group-archive/${name}:1`), '1. Done then 1')
  assert.deepEqual(
    titleTexts(view).map(([words]) => words),
    ['tidy-up']
  )
  await view.press({ testId: 'change-page-back' })
  // The active one, from its own list. Its name is shown whole: the date in it is no archive date.
  await view.press({ testId: 'tab-active' })
  await openPage(view, name)
  assert.equal(text(view, `change-page-group-${name}:1`), '1. Still to do 1')
  assert.deepEqual(
    titleTexts(view).map(([words]) => words),
    [name]
  )
  await done(view)
})

test('keeps the page with a "No longer in the archive" warning when a reload no longer finds the archived change', async () => {
  const name = '2026-12-17-show-actual-changes'
  const shown = () => archived(name, [group('1. Scan', task('1.1', true))])
  // An active change in a folder of the same name doesn't stand in for it.
  const active = [change(name, [group('1. Other', task('1.1', false))])]
  const view = await mountWith(active, [shown()])
  await openArchived(view, name)

  await reload(view, active, [])
  assert.deepEqual(
    rootKeys(view),
    ['header', 'change-page-title', 'change-page-body'],
    'the page stays, without dashboard or artifacts'
  )
  assert.deepEqual(
    titleTexts(view).map(([words]) => words),
    ['show-actual-changes'],
    'with its name'
  )
  assert.equal(view.find({ testId: `change-page-groups-archive/${name}` }), null)
  const warning = view.find({ testId: 'change-page-gone' })
  assert.deepEqual(
    [warning?.type, warning?.props.tone, warning?.props.icon, warning?.props.title],
    ['Callout', 'warning', 'warning', 'No longer in the archive']
  )
  const message = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/change-page-gone/'))
  assert.deepEqual(
    [message?.text, message?.props.size],
    ["This change wasn't found in the last reload. It may have been moved or removed.", 'xs']
  )
  assert.deepEqual(detailKeys(view, 'change-page'), [], 'in place of the details')

  // Back again on a later reload: the details return and the warning goes.
  await reload(view, active, [shown()])
  assert.equal(view.find({ testId: 'change-page-gone' }), null)
  assert.ok(view.find({ testId: 'change-page-dashboard' }), 'and so does the dashboard')
  assert.deepEqual(detailKeys(view, 'change-page').slice(0, 2), [
    `progress-archive/${name}`,
    `artifacts-archive/${name}`,
  ])
  await done(view)
})
