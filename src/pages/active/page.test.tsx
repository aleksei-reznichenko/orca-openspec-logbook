// The Active tab's page (src/pages/active/page.tsx), mounted in the panel: its dashboard and its empty state.
// What the Archived page has alike is tested here for both.

import type { TreeSnapshot } from 'orca/testing'
import { assert, test } from 'orca/testing'
import {
  archived,
  boxes,
  change,
  changeRow,
  detailsShown,
  done,
  emptyState,
  group,
  listed,
  localDaysAgo,
  look,
  mountWith,
  noActive,
  noArchived,
  nodes,
  openPage,
  pressEmptySwitch,
  reload,
  rootKeys,
  showAll,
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
  assert.equal(
    view.find({ testId: 'changes-empty' })?.props.description,
    'New changes will show up here.'
  )
  assert.equal(
    view.find({ testId: 'changes-list' }),
    null,
    'in place of the list'
  )
  await done(view)
})

test('sums up the listed changes under the tabs, active or archived, without a progress line', async () => {
  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 24 * 60 * 60_000).toISOString()
  const work = (done: number, left: number) =>
    group(
      '1. Work',
      ...Array.from({ length: done + left }, (_, n) =>
        task(`1.${n + 1}`, n < done)
      )
    )
  const active = [
    {
      ...change('add-data-worker', [work(2, 4)]),
      lastModified: daysAgo(6),
      busyMs: 13 * 60_000,
    },
    {
      ...change('update-readme', [work(3, 0)]),
      lastModified: daysAgo(2),
      busyMs: 73 * 60_000,
    },
    // Without a log, not counted in the time spent.
    {
      ...change('add-view-switcher'),
      lastModified: daysAgo(9),
      created: localDaysAgo(9),
    },
    {
      ...change('tidy-up', [work(1, 0)]),
      lastModified: daysAgo(4),
      busyMs: 37_000,
    },
  ]
  const undated = archived('old-experiment', [work(0, 1)])
  const day = (monthAndDay: string, name: string) =>
    `${new Date().getFullYear()}-${monthAndDay}-${name}`
  const finished = {
    ...archived(day('12-16', 'tidy-up'), [work(2, 0)]),
    busyMs: 125_000,
  }
  const archive = [
    undated,
    finished,
    {
      ...archived(day('12-17', 'add-notes'), [work(4, 1)]),
      busyMs: 60 * 60_000,
    },
    // A rough span in days, without a log, can't be added to the others.
    {
      ...archived(day('12-08', 'note-panel-limits')),
      created: `${new Date().getFullYear()}-12-01`,
    },
  ]
  const view = await mountWith(active, archive)
  const dashboard = () => text(view, 'changes-dashboard')
  // Each state of the Active tab sums up the changes it lists, from the busy times of those with a log
  // added up, and of their changes and tasks those done, then how many are left.
  assert.equal(dashboard(), 'Spent 13m Changes 0/1 +1 Tasks 2/6 +4')
  /** A cell's texts after its heading, as [its words, its tone, its size]. */
  const counts = (cell: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/changes-dashboard-${cell}/`))
      .map((item) => [item.text, item.props.tone, item.props.size])
      .slice(-2)
  assert.deepEqual(
    counts('tasks'),
    [
      ['2/6', 'warning', 'md'],
      ['+4', 'warning', 'xs'],
    ],
    'yellow on "Todo" too'
  )
  // On "Done", every change and task it lists is: their numbers alone.
  await showTab(view, 'active')
  assert.equal(dashboard(), 'Spent 1h 13m Changes 2 Tasks 4')
  assert.deepEqual(
    view
      .findAll({ type: 'Text' })
      .filter(
        (item) =>
          item.path.includes('/changes-dashboard-tasks/')
          || item.path.includes('/changes-dashboard-changes/')
      )
      .map((item) => item.props.tone),
    [undefined, undefined, undefined, undefined],
    'not with every change and task done'
  )
  // "Active" counts those done. A change without tasks isn't.
  await showTab(view, 'active')
  assert.equal(dashboard(), 'Spent 1h 26m Changes 2/4 +2 Tasks 6/10 +4')
  // Yellow, Orca's warning tone, while changes or tasks are left, and then how many are, small, in the same yellow.
  assert.deepEqual(counts('changes'), [
    ['2/4', 'warning', 'md'],
    ['+2', 'warning', 'xs'],
  ])
  assert.deepEqual(counts('tasks'), [
    ['6/10', 'warning', 'md'],
    ['+4', 'warning', 'xs'],
  ])
  // The archive's time spent: the logged busy times added up, the others left out. Its changes and tasks
  // count as the active ones do: one of the four has every task checked.
  await showTab(view, 'archived')
  assert.equal(dashboard(), 'Spent 1h 02m Changes 1/4 +3 Tasks 6/8 +2')
  assert.equal(
    view.find({ testId: 'changes-spent-info' })?.label,
    'Show times',
    'a times button with a time'
  )
  /** The tones of the texts in the Tasks cell of the dashboard. */
  const tasksTones = () =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/changes-dashboard-tasks/'))
      .map((item) => [item.text, item.props.tone])
  // With tasks left, their count is yellow, Orca's warning tone: the work stopped part way.
  assert.deepEqual(tasksTones().slice(-2), [
    ['6/8', 'warning'],
    ['+2', 'warning'],
  ])
  // With every task done, their number alone, as in a change's row.
  await reload(view, active.slice(1), [finished])
  assert.equal(dashboard(), 'Spent 2m Changes 1 Tasks 2')
  assert.ok(
    !tasksTones().some(([, tone]) => tone === 'warning'),
    'not once every task is done'
  )
  await showTab(view, 'active')
  assert.equal(dashboard(), 'Spent 1h 13m Changes 2/3 +1 Tasks 4')
  // Without a logged change, a dash.
  await reload(view, active, [undated])
  await showTab(view, 'archived')
  assert.equal(dashboard(), 'Spent – Changes 0/1 +1 Tasks 0/1 +1')
  // And no times button after "Spent": there is nothing to show at the end of the rows.
  assert.equal(
    view.find({ testId: 'changes-spent-info' }) ?? undefined,
    undefined
  )
  await done(view)
})

test("adds the listed changes' costs after their time spent, small and green, active or archived", async () => {
  const work = (done: number, left: number) =>
    group(
      '1. Work',
      ...Array.from({ length: done + left }, (_, n) =>
        task(`1.${n + 1}`, n < done)
      )
    )
  const view = await mountWith(
    [
      {
        ...change('add-data-worker', [work(2, 4)]),
        busyMs: 13 * 60_000,
        cost: 1.5,
      },
      {
        ...change('update-readme', [work(3, 0)]),
        busyMs: 73 * 60_000,
        cost: 10.25,
      },
      // Without a cost, as when the rates can't price a request: left out of the sum.
      { ...change('add-notes'), busyMs: 60_000 },
    ],
    [
      {
        ...archived('2026-12-16-tidy-up', [work(2, 0)]),
        busyMs: 125_000,
        cost: 0.4,
      },
    ]
  )
  const dashboard = () => text(view, 'changes-dashboard')
  /** The Spent cell's last text, as [its words, its tone, its size]. */
  const costText = () =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/changes-dashboard-spent/'))
      .map((item) => [item.text, item.props.tone, item.props.size])
      .at(-1)
  // On "Todo", the one change with tasks left.
  assert.equal(dashboard(), 'Spent 13m $2 Changes 0/1 +1 Tasks 2/6 +4')
  await showTab(view, 'active')
  await showTab(view, 'active')
  // On "Active", all three.
  assert.equal(dashboard(), 'Spent 1h 27m $12 Changes 1/3 +2 Tasks 5/9 +4')
  assert.deepEqual(costText(), ['$12', 'success', 'xs'])
  // And on the Archived tab.
  await showTab(view, 'archived')
  assert.equal(dashboard(), 'Spent 2m $0.40 Changes 1 Tasks 2')
  assert.deepEqual(costText(), ['$0.40', 'success', 'xs'])
  await done(view)
})

test('shows zeros under the tabs for an empty list, and no dashboard on Specs', async () => {
  const view = await mountWith([])
  const rows = () => rootKeys(view)
  // Archived first, as a press on the Active tab while it shows would step it to its next state.
  for (const [tab, shown] of [
    ['archived', 'Spent – Changes 0 Tasks 0'],
    ['active', 'Spent – Changes 0 Tasks 0'],
  ] as const) {
    await showTab(view, tab)
    assert.deepEqual(
      [text(view, 'changes-dashboard'), rows()],
      [shown, ['header', 'tabs', 'changes-dashboard', `${tab}-body`]]
    )
  }
  await showTab(view, 'specs')
  assert.deepEqual(
    rows(),
    ['header', 'tabs', 'specs-body'],
    'the tabs stay where they are'
  )
  await done(view)
})

test("draws the list's dashboard as a change's page draws the change's", async () => {
  // One change, so that both give the same time, tasks and progress.
  const view = await mountWith([worker()], sixArchived())
  const node = (key: string) =>
    nodes(view).find((item) => item.key === key) as TreeSnapshot
  /**
   * The rows of the dashboard `id` in order, each as its height or, for the cells and the progress, as
   * its key. A change's page has its progress under the cells, 8px down, and the list has none. The same space sets each dashboard apart from the tabs: above the list's, and
   * below the change's.
   */
  const rows = (id: string) => {
    const { props, children } = node(`${id}-dashboard`)
    return [
      props?.gap,
      ...boxes(children).map((item) => item.key ?? item.props?.height),
    ]
  }
  /**
   * The looks of what both dashboards have: the line before the tasks' cell, and that cell with its
   * heading, but not its value, which the list colours yellow while tasks are left.
   */
  const shared = (id: string) => {
    const [type, props, children] = look(node(`${id}-dashboard-tasks`)) as [
      unknown,
      unknown,
      unknown[],
    ]
    return [
      look(node(`${id}-dashboard-line-tasks`)),
      [type, props, children[0]],
    ]
  }
  /**
   * The row of cells of the dashboard `id`: the width of its indent, if it has one, then its cells, the
   * lines before them and the spaces around those, each cell as [its heading, whether it grows, the
   * width it starts from], each line as "|" and each space as its width.
   */
  const cells = (id: string) => {
    const parts = boxes(node(`${id}-dashboard-cells`).children)
    return [
      ...parts.slice(0, -1).map((indent) => indent.props?.width),
      ...boxes(parts.at(-1)?.children).map((item) => {
        if (item.type === 'Separator') return '|'
        const texts = boxes(item.children)
        return texts.length === 0
          ? item.props?.width
          : [texts[0]?.children?.[0], item.props?.grow, item.props?.width]
      }),
    ]
  }
  /**
   * The cells `headings`, each after a line: 8px after the text of the cell before it, if any, the 1px
   * line, then 11px to its own text. Every cell starts from nothing and grows as much as the others, so
   * all are equally wide.
   */
  const lined = (headings: string[]) =>
    headings.flatMap((heading, index) => [
      ...(index > 0 ? [8] : []),
      '|',
      11,
      [heading, true, 0],
    ])
  /**
   * How the row `row` starts: the width of the indent before its first button, that button's type and
   * size, and the row's gap, so that what follows the button starts right after it.
   */
  const start = (row: TreeSnapshot | undefined) => {
    const [first, second] = boxes(row?.children)
    const [width, button] =
      first?.type === 'IconButton' ? [0, first] : [first?.props?.width, second]
    return [width, button?.type, button?.props?.size, row?.props?.gap]
  }
  /** A row that starts with a 24px button at the left edge, and its name right after it. */
  const atEdge = [0, 'IconButton', 'xs', 'none']
  const listRows = ['none', 8, 'changes-dashboard-cells']
  assert.deepEqual(rows('changes'), listRows)
  const own = shared('changes')
  // The list's starts 12px in, with a line before its first cell too, over the middle of the buttons
  // whose chevrons start the rows under it. Its first cell's text then starts 24px in, 12px, the 1px
  // line and 11px, where the rows' names start, right after those buttons.
  assert.deepEqual(start(changeRow(view, 'add-data-worker')), atEdge)
  // On "Todo", as on the Archived tab, three cells.
  assert.deepEqual(cells('changes'), [
    12,
    ...lined(['Spent', 'Changes', 'Tasks']),
  ])
  await showTab(view, 'archived')
  assert.deepEqual(cells('changes'), [
    12,
    ...lined(['Spent', 'Changes', 'Tasks']),
  ])
  assert.deepEqual(rows('changes'), listRows)
  await showTab(view, 'active')
  await openPage(view, 'add-data-worker')
  assert.deepEqual(rows('change-page'), [
    'none',
    'change-page-dashboard-cells',
    'change-page-dashboard-before-progress',
    'change-page-progress-add-data-worker',
    8,
  ])
  // A change's starts as far in, with the same line before its first cell, under the middle of the
  // title row's back button and over the middle of the chevrons that start the groups' rows. Its first
  // cell's text is then under the change's name and over the groups' names.
  assert.deepEqual(start(boxes(node('change-page-title').children)[0]), atEdge)
  assert.deepEqual(start(node('change-page-group-add-data-worker:1')), atEdge)
  assert.deepEqual(cells('change-page'), [
    12,
    ...lined(['Spent', 'Tasks', 'Next']),
  ])
  assert.deepEqual(shared('change-page'), own)
  await done(view)
})

test('shows an empty state without active changes, whose button puts the archived ones in its place', async () => {
  const view = await mountWith([], sixArchived())
  assert.deepEqual(
    [emptyState(view), tabs(view)],
    [noActive, tabsOn('active', 'Active')]
  )
  const button = view.find({ testId: 'changes-empty-switch' })
  assert.deepEqual(
    [button?.type, button?.props.size, button?.props.variant],
    ['Button', 'xs', 'outline']
  )
  await pressEmptySwitch(view)
  assert.deepEqual(
    [listed(view), emptyState(view), tabs(view)],
    [
      sixArchived().map((item) => `archive/${item.name}`),
      null,
      tabsOn('archived', 'Active'),
    ],
    'as the Archived tab does'
  )
  await done(view)
})

test('shows one empty state at a time without any change, each tab its own', async () => {
  const view = await mountWith([], [])
  for (const [shown, tab] of [
    [noActive, 'active'],
    [noArchived, 'archived'],
    [noActive, 'active'],
  ] as const) {
    // Without changes, the Active tab is named "Active" (see `activeView`).
    assert.deepEqual(
      [emptyState(view), tabs(view)],
      [shown, tabsOn(tab, 'Active')]
    )
    assert.equal(view.findAll({ type: 'EmptyState' }).length, 1)
    assert.equal(
      view.find({ testId: 'changes-list' }),
      null,
      'in place of the list'
    )
    await pressEmptySwitch(view)
  }
  await done(view)
})

/**
 * The empty state of "Todo" while no change has tasks left, as [its icon, its title, its description,
 * its button's text].
 */
const nothingToDo = [
  'check',
  'Nothing to do',
  'Changes show up here while they have unchecked tasks.',
  'Active changes',
]

/** The same for "Done" while no change is. */
const nothingDone = [
  'flag',
  'Nothing done yet',
  'Changes show up here once all their tasks are checked.',
  'Active changes',
]

test('lists on "Todo" only the changes with tasks left, not those done or without tasks', async () => {
  const tidyUp = change('tidy-up', [
    group('1. Work', task('1.1', true), task('1.2', true)),
  ])
  const readme = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([
    worker(),
    tidyUp,
    change('add-view-switcher'),
    readme,
  ])
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active'), ['add-data-worker', 'update-readme']]
  )
  // The button at the end of the tabs expands the listed changes alone: once all are listed, the
  // others' details are still hidden.
  await view.press({ testId: 'changes-toggle' })
  await showAll(view)
  assert.deepEqual(
    ['add-data-worker', 'tidy-up', 'add-view-switcher', 'update-readme'].map(
      (name) => detailsShown(view, name)
    ),
    [true, false, false, true]
  )
  await done(view)
})

test('opens on "Active" while no change has tasks left, and on "Todo" shows an empty state whose button lists them all', async () => {
  // One change done, and one without tasks.
  const view = await mountWith([
    change('tidy-up', [group('1. Work', task('1.1', true))]),
    change('add-notes'),
  ])
  const all = ['tidy-up', 'add-notes']
  assert.deepEqual(
    [tabs(view), listed(view), emptyState(view)],
    [tabsOn('active', 'Active'), all, null]
  )
  // Nothing to expand on "Todo", and nothing for its dashboard to count.
  await showTab(view, 'active')
  assert.deepEqual(
    [
      tabs(view),
      listed(view),
      emptyState(view),
      view.find({ testId: 'changes-toggle' }),
    ],
    [tabsOn('active'), [], nothingToDo, null]
  )
  assert.equal(text(view, 'changes-dashboard'), 'Spent – Changes 0 Tasks 0')
  await pressEmptySwitch(view)
  assert.deepEqual(
    [tabs(view), listed(view), emptyState(view)],
    [tabsOn('active', 'Active'), all, null]
  )
  // Without any change at all, "Todo" shows the empty state that "Active" does.
  await showTab(view, 'active')
  await reload(view, [])
  assert.deepEqual([tabs(view), emptyState(view)], [tabsOn('active'), noActive])
  await done(view)
})

test('follows the reads with its default state until the person chooses one, which lasts one panel run', async () => {
  const view = await mountWith([worker()])
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active'), ['add-data-worker']]
  )
  // Its last task checked, no change has tasks left, as none has in a change without tasks: "Active"
  // lists them all.
  await reload(view, [worker(6), change('add-notes')])
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active', 'Active'), ['add-data-worker', 'add-notes']]
  )
  // A new change to do: "Todo" lists it alone.
  const next = [
    worker(6),
    change('add-view-switcher', [group('1. Work', task('1.1', false))]),
  ]
  await reload(view, next)
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active'), ['add-view-switcher']]
  )
  // Once the person chooses, here "Done", reads leave their choice as it is.
  await showTab(view, 'active')
  await reload(view, [worker()])
  await reload(view, next)
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active', 'Done'), ['add-data-worker']]
  )
  // The next panel run starts on the default again, as the choice isn't kept.
  const kept = view.persisted.plugin
  await done(view)
  const again = await mountWith(next, [], { persisted: { plugin: kept } })
  assert.deepEqual(
    [tabs(again), listed(again)],
    [tabsOn('active'), ['add-view-switcher']]
  )
  await done(again)
})

test('lists on "Done" only the done changes, and without any shows an empty state whose button lists them all', async () => {
  const tidyUp = change('tidy-up', [group('1. Work', task('1.1', true))])
  const view = await mountWith([worker(), tidyUp, change('add-view-switcher')])
  await showTab(view, 'active')
  assert.deepEqual(
    [tabs(view), listed(view), emptyState(view)],
    [tabsOn('active', 'Done'), ['tidy-up'], null]
  )
  // None done: nothing to expand, and nothing for its dashboard to count.
  await reload(view, [worker(), change('add-view-switcher')])
  assert.deepEqual(
    [
      tabs(view),
      listed(view),
      emptyState(view),
      view.find({ testId: 'changes-toggle' }),
    ],
    [tabsOn('active', 'Done'), [], nothingDone, null]
  )
  assert.equal(text(view, 'changes-dashboard'), 'Spent – Changes 0 Tasks 0')
  await pressEmptySwitch(view)
  assert.deepEqual(
    [tabs(view), listed(view)],
    [tabsOn('active', 'Active'), ['add-data-worker', 'add-view-switcher']]
  )
  // Without any change at all, "Done" shows the empty state that "Active" does.
  await showTab(view, 'active')
  await showTab(view, 'active')
  await reload(view, [])
  assert.deepEqual(
    [tabs(view), emptyState(view)],
    [tabsOn('active', 'Done'), noActive]
  )
  await done(view)
})
