// An active change's page (src/pages/active-change/page.tsx), opened from its row in the mounted panel:
// what it pins, its dashboard, and its warning once a reload no longer finds the change. What an archived
// change's page has alike is tested here for both.

import { assert, test } from 'orca/testing'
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

test("opens a change's page from its row, in place of the list", async () => {
  const view = await mountWith([worker(3), change('add-view-switcher')])
  // The sample changes' title row, the tabs and the dashboard, then the list.
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body'])

  await openPage(view, 'add-data-worker')
  // The page in the place of the title row, the tabs and the list, in the main layout's order: under
  // the header, the title row, then the dashboard and the artifacts, pinned, then the body, 4px apart.
  assert.deepEqual(rootKeys(view), [
    'header',
    'change-page-title',
    'change-page-dashboard',
    'change-page-artifacts-add-data-worker',
    'change-page-body',
  ])
  assert.equal(nodes(view)[0]?.props?.gap, 'sm')
  const body = nodes(view).find((node) => node.key === 'change-page-body')
  assert.deepEqual(
    [body?.props?.grow, body?.props?.scroll],
    [true, 'y'],
    'the body takes the rest of the height and scrolls'
  )
  assert.equal(view.find({ testId: 'worktree-title' }), null, "no worktree's title row")
  assert.equal(view.find({ testId: 'tabs' }), null, 'no tabs')
  assert.equal(view.find({ testId: 'changes-list' }), null, 'no list')
  assert.ok(view.find({ testId: 'change-page-back' }), 'a back button')
  assert.equal(text(view, 'change-page-title'), 'add-data-worker', 'then the name alone: no "2/11" count')
  assert.equal(view.find({ testId: 'change-page-body' })?.props.scroll, 'y', 'the content scrolls')
  await done(view)
})

// A change a reload no longer finds.

test('keeps the page with a "No longer active" warning when a reload no longer finds the change', async () => {
  const other = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([worker(3), other])
  await openPage(view, 'add-data-worker')

  // Archived, say: the next reload doesn't list it.
  await reload(view, [other])
  assert.deepEqual(
    rootKeys(view),
    ['header', 'change-page-title', 'change-page-body'],
    'the page stays, without dashboard or artifacts'
  )
  assert.equal(text(view, 'change-page-title'), 'add-data-worker', 'with its name in the title row')
  assert.equal(
    view.find({ testId: 'change-page-groups-add-data-worker' }),
    null,
    'and no groups button, as it shows no groups'
  )
  const warning = view.find({ testId: 'change-page-gone' })
  assert.deepEqual(
    [warning?.type, warning?.props.tone, warning?.props.icon, warning?.props.title],
    ['Callout', 'warning', 'warning', 'No longer active']
  )
  assert.ok(warning?.path.includes('/change-page-body/'), "in the page's body")
  const message = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/change-page-gone/'))
  assert.deepEqual(
    [message?.text, message?.props.size],
    ["This change wasn't found in the last reload. It may have been archived or removed.", 'xs']
  )
  assert.deepEqual(detailKeys(view, 'change-page'), [], 'in place of the details')

  // Back again on a later reload: the details return and the warning goes.
  await reload(view, [worker(3), other])
  assert.equal(view.find({ testId: 'change-page-gone' }), null)
  assert.deepEqual(rootKeys(view), [
    'header',
    'change-page-title',
    'change-page-dashboard',
    'change-page-artifacts-add-data-worker',
    'change-page-body',
  ])
  assert.deepEqual(detailKeys(view, 'change-page').slice(0, 2), [
    'progress-add-data-worker',
    'artifacts-add-data-worker',
  ])
  await done(view)
})

test('goes back from the warning to a list without the change', async () => {
  const other = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([worker(3), other])
  await openPage(view, 'add-data-worker')
  await reload(view, [other])
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body'])
  assert.equal(view.find({ testId: 'changes-row-add-data-worker' }), null, 'no row for it')
  assert.ok(view.find({ testId: 'changes-row-update-readme' }))
  await done(view)
})

// The dashboard under the title row.

test("shows an active change's last update, number of tasks, status, next task and progress in the dashboard under its title row", async () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000).toISOString()
  const groups = [
    group('1. Worker entry', task('1.1', true)),
    group('2. Load changes', task('2.1', true), task('2.2', false), task('2.3', false)),
    group('3. Wire Refresh', task('3.1', false)),
  ]
  const view = await mountWith([
    { ...change('add-data-worker', groups), lastModified: daysAgo(3) },
    { ...change('tidy-up', [group('1. Work', task('1.1', true), task('1.2', true))]), lastModified: daysAgo(8) },
    { ...change('add-view-switcher'), lastModified: daysAgo(11) },
  ])
  // The next task is the first one left, in the order of the list.
  assert.equal(await readDashboard(view, 'add-data-worker'), 'Updated 3d ago Tasks 2/5 Status Ongoing Next 2.2 40%')
  // With none left, or none at all, the status says so, and there is no next one.
  assert.equal(await readDashboard(view, 'tidy-up'), 'Updated 8d ago Tasks 2 Status Done 100%')
  assert.equal(await readDashboard(view, 'add-view-switcher'), 'Updated 11d ago Tasks 0 Status No tasks')
  await done(view)
})

test('draws the dashboard as a row of cells with lines between them, each a small muted heading over a larger value, then the progress line', async () => {
  const name = '2026-12-17-show-actual-changes'
  const active = worker(3)
  const view = await mountWith(
    [active, change('no-tasks-yet')],
    [{ ...archived(name, [group('1. Scan', task('1.1', true))]), artifacts: [] }]
  )
  /** Checks the dashboard of the change keyed `key` on its page, and gives its cells as [heading, the width it starts from, whether it shrinks]. */
  const checkDashboard = (key: string) => {
    const dashboard = nodes(view).find((node) => node.key === 'change-page-dashboard')
    const [row, ...below] = boxes(dashboard?.children)
    assert.deepEqual(
      below.pop()?.props,
      { height: 8, shrink: false },
      'it ends with space before the tabs, which a long page leaves alone'
    )
    // The cells and, right under them with no gap, the progress of a change with tasks, from the left edge.
    const [progress, ...rest] = below
    const progressKey = key === 'no-tasks-yet' ? undefined : `change-page-progress-${key}`
    assert.deepEqual([dashboard?.props?.gap, progress?.key, rest], ['none', progressKey, []])
    if (progress) assert.deepEqual([boxes(progress.children)[0]?.props?.width, progress.props?.paddingY], [0, 'none'])
    // 40px is the cells' two lines of text. Orca's vertical Separator needs its row to have a height.
    assert.deepEqual([row?.props?.direction, row?.props?.gap, row?.props?.height], ['row', 'sm', 40])
    const items = boxes(row?.children)
    assert.equal(items.length % 2, 1, 'it ends with a cell')
    assert.deepEqual(
      items.map((item) => [item.type, item.props?.orientation]),
      items.map((_, n) => (n % 2 === 0 ? ['Box', undefined] : ['Separator', 'vertical']))
    )
    const cells = items.filter((item) => item.type === 'Box')
    for (const cell of cells) {
      // It shares the room left, and its texts end in an ellipsis once it has too little.
      assert.deepEqual([cell.props?.grow, cell.props?.minWidth, cell.props?.gap], [true, 0, 'none'])
      assert.deepEqual(
        boxes(cell.children).map((line) => [
          line.type,
          line.props?.size,
          line.props?.muted ?? false,
          line.props?.truncate,
        ]),
        [
          ['Text', 'xs', true, true],
          ['Text', 'md', false, true],
        ]
      )
    }
    return cells.map((cell) => [boxes(cell.children)[0]?.children?.[0], cell.props?.width, cell.props?.shrink ?? true])
  }
  await openPage(view, 'add-data-worker')
  // Orca keeps "Updated" current, each second at first. A width of its own keeps the lines still meanwhile.
  const times = view
    .findAll({ type: 'RelativeTime' })
    .filter((item) => item.path.includes('/change-page-dashboard-updated/'))
  assert.deepEqual(
    times.map((time) => time.props),
    [{ at: Date.parse(active.lastModified) }]
  )
  // In a narrow panel the numbers stay whole, and the other cells give way.
  assert.deepEqual(checkDashboard('add-data-worker'), [
    ['Updated', 66, true],
    ['Tasks', undefined, false],
    ['Status', undefined, true],
    ['Next', undefined, false],
  ])
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'no-tasks-yet')
  assert.deepEqual(checkDashboard('no-tasks-yet'), [
    ['Updated', 66, true],
    ['Tasks', undefined, false],
    ['Status', undefined, true],
  ])
  await view.press({ testId: 'change-page-back' })
  await openArchived(view, name)
  assert.deepEqual(
    rootKeys(view),
    ['header', 'change-page-title', 'change-page-dashboard', 'change-page-body'],
    'with or without artifacts'
  )
  assert.deepEqual(checkDashboard(`archive/${name}`), [
    ['Archived', undefined, true],
    ['Tasks', undefined, false],
    ['Status', undefined, true],
  ])
  await done(view)
})
