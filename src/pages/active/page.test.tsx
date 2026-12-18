// The Active tab's page (src/pages/active/page.tsx), mounted in the panel: its dashboard and its empty state.
// What the Archived page has alike is tested here for both.

import type { TreeSnapshot } from 'orca/testing'
import { assert, test } from 'orca/testing'
import {
  archived,
  boxes,
  change,
  done,
  emptyState,
  group,
  listed,
  look,
  mountWith,
  noActive,
  noArchived,
  nodes,
  openPage,
  pressEmptySwitch,
  reload,
  showTab,
  sixArchived,
  tabs,
  tabsOn,
  task,
  text,
  worker,
} from '../../testing'

test('shows the empty state in place of the list without changes', async () => {
  const view = await mountWith([])
  assert.equal(view.find({ testId: 'changes-empty' })?.props.description, 'New changes will show up here.')
  assert.equal(view.find({ testId: 'changes-list' }), null, 'in place of the list')
  await done(view)
})

test('sums up the listed changes under the tabs, active or archived, with the progress of all their tasks', async () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60_000).toISOString()
  const work = (done: number, left: number) =>
    group('1. Work', ...Array.from({ length: done + left }, (_, n) => task(`1.${n + 1}`, n < done)))
  const active = [
    { ...change('add-data-worker', [work(2, 4)]), lastModified: daysAgo(6) },
    { ...change('update-readme', [work(3, 0)]), lastModified: daysAgo(2) },
    { ...change('add-view-switcher'), lastModified: daysAgo(9) },
  ]
  const undated = archived('old-experiment', [work(0, 1)])
  // This year's dates show without their year.
  const day = (monthAndDay: string, name: string) => `${new Date().getFullYear()}-${monthAndDay}-${name}`
  const finished = archived(day('12-16', 'tidy-up'), [work(2, 0)])
  const archive = [
    undated,
    finished,
    archived(day('12-17', 'add-notes'), [work(4, 1)]),
    archived(day('12-08', 'note-panel-limits')),
  ]
  const view = await mountWith(active, archive)
  const dashboard = () => text(view, 'changes-dashboard')
  // The last update and the last date are the newest ones, wherever in the list. A change without
  // tasks isn't done.
  assert.equal(dashboard(), 'Updated 2d ago Changes 3 Done 1 Tasks 5/9 56%')
  await showTab(view, 'archived')
  assert.equal(dashboard(), 'Last archived Dec 17 Changes 4 Tasks 6/8 75%')
  // With every task done, their number alone, as in a change's row.
  await reload(view, active.slice(1), [finished])
  assert.equal(dashboard(), 'Last archived Dec 16 Changes 1 Tasks 2 100%')
  await showTab(view, 'active')
  assert.equal(dashboard(), 'Updated 2d ago Changes 2 Done 1 Tasks 3 100%')
  // Folders named by hand may have no date.
  await reload(view, active, [undated])
  await showTab(view, 'archived')
  assert.equal(dashboard(), 'Last archived Unknown Changes 1 Tasks 0/1 0%')
  await done(view)
})

test('shows zeros under the tabs for an empty list, and no dashboard on Specs', async () => {
  const view = await mountWith([])
  const rows = () => boxes(nodes(view)[0]?.children).map((child) => child.key)
  for (const [tab, shown] of [
    ['active', 'Updated – Changes 0 Done 0 Tasks 0 0%'],
    ['archived', 'Last archived – Changes 0 Tasks 0 0%'],
  ] as const) {
    await showTab(view, tab)
    assert.deepEqual(
      [text(view, 'changes-dashboard'), rows()],
      [shown, ['header', 'worktree-title', 'tabs', 'changes-dashboard', `${tab}-body`]]
    )
    // None of none isn't all of them: the line is empty, and the percentage not green.
    assert.equal(view.find({ type: 'Progress' }), null)
    assert.deepEqual(
      view
        .findAll({ type: 'Text' })
        .filter((item) => item.text === '0%')
        .map((item) => item.props),
      [{ size: 'xs', muted: true }]
    )
  }
  await showTab(view, 'specs')
  assert.deepEqual(rows(), ['header', 'worktree-title', 'tabs', 'specs-body'], 'the tabs stay where they are')
  await done(view)
})

test("draws the list's dashboard as a change's page draws the change's", async () => {
  // One change, so that both give the same time, tasks and progress.
  const view = await mountWith([worker()], sixArchived())
  const node = (key: string) => nodes(view).find((item) => item.key === key) as TreeSnapshot
  /**
   * The rows of the dashboard `id` in order, each as its height or, for the progress, as its key. On
   * every page the progress is right under the cells, with no gap between the two. The same space sets
   * each dashboard apart from the tabs: above the list's, and below the change's.
   */
  const rows = (id: string) => {
    const { props, children } = node(`${id}-dashboard`)
    return [props?.gap, ...boxes(children).map((item) => item.key ?? item.props?.height)]
  }
  /** The looks of what both dashboards have: the first and the tasks' cells, a line between cells and the progress. */
  const shared = (id: string, progress: string) =>
    [...['updated', 'line-tasks', 'tasks'].map((cell) => `${id}-dashboard-${cell}`), progress].map((key) =>
      look(node(key))
    )
  /** The cells and the lines between them, each cell as [its heading, the width it starts from, whether it shrinks]. */
  const cells = () =>
    boxes(boxes(node('changes-dashboard').children)[1]?.children).map((item) =>
      item.type === 'Separator'
        ? '|'
        : [boxes(item.children)[0]?.children?.[0], item.props?.width, item.props?.shrink ?? true]
    )
  const listRows = ['none', 8, 40, 'changes-dashboard-progress']
  assert.deepEqual(rows('changes'), listRows)
  const own = shared('changes', 'changes-dashboard-progress')
  // In a narrow panel the numbers stay whole, and the time or the date gives way.
  const numbers = ['Changes', 'Done', 'Tasks'].map((heading) => [heading, undefined, false])
  assert.deepEqual(cells(), [['Updated', 66, true], ...numbers.flatMap((cell) => ['|', cell])])
  await showTab(view, 'archived')
  assert.deepEqual(cells(), [['Last archived', undefined, true], '|', numbers[0], '|', numbers[2]])
  assert.deepEqual(rows('changes'), listRows)
  await showTab(view, 'active')
  await openPage(view, 'add-data-worker')
  assert.deepEqual(rows('change-page'), ['none', 40, 'change-page-progress-add-data-worker', 8])
  assert.deepEqual(shared('change-page', 'change-page-progress-add-data-worker'), own)
  await done(view)
})

test('shows an empty state without active changes, whose button puts the archived ones in its place', async () => {
  const view = await mountWith([], sixArchived())
  assert.deepEqual([emptyState(view), tabs(view)], [noActive, tabsOn('Active')])
  const button = view.find({ testId: 'changes-empty-switch' })
  assert.deepEqual([button?.type, button?.props.size, button?.props.variant], ['Button', 'xs', 'outline'])
  await pressEmptySwitch(view)
  assert.deepEqual(
    [listed(view), emptyState(view), tabs(view)],
    [sixArchived().map((item) => `archive/${item.name}`), null, tabsOn('Archived')],
    'as the Archived tab does'
  )
  await done(view)
})

test('shows one empty state at a time without any change, each tab its own', async () => {
  const view = await mountWith([], [])
  for (const [shown, tab] of [
    [noActive, 'Active'],
    [noArchived, 'Archived'],
    [noActive, 'Active'],
  ] as const) {
    assert.deepEqual([emptyState(view), tabs(view)], [shown, tabsOn(tab)])
    assert.equal(view.findAll({ type: 'EmptyState' }).length, 1)
    assert.equal(view.find({ testId: 'changes-list' }), null, 'in place of the list')
    await pressEmptySwitch(view)
  }
  await done(view)
})
