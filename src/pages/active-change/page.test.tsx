// An active change's page (src/pages/active-change/page.tsx), opened from its row in the mounted panel:
// what it pins, its dashboard, and its warning once a reload no longer finds the change. What an archived
// change's page has alike is tested here for both.

import type { TreeSnapshot } from 'orca/testing'
import { assert, test } from 'orca/testing'
import {
  archived,
  boxes,
  change,
  detailKeys,
  done,
  group,
  localDaysAgo,
  mountWith,
  nodes,
  openArchived,
  openPage,
  pageTitle,
  readDashboard,
  reload,
  remount,
  rootKeys,
  showAll,
  showTab,
  task,
  text,
  worker,
} from '../../testing'

test("opens a change's page from its row, in place of the list", async () => {
  const view = await mountWith([worker(3), change('add-view-switcher')])
  // The header, with the sample changes' title row, the tabs and the dashboard, then the list.
  assert.deepEqual(rootKeys(view), [
    'header',
    'tabs',
    'changes-dashboard',
    'active-body',
  ])

  await openPage(view, 'add-data-worker')
  // The page in the place of the tabs and the list, in the main layout's order: the header, with the page's
  // title row in place of theirs, then the dashboard and the artifacts, pinned, then the body, 8px apart.
  assert.deepEqual(rootKeys(view), [
    'header',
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
  assert.equal(
    view.find({ testId: 'worktree-title' }),
    null,
    "no worktree's title row"
  )
  assert.equal(view.find({ testId: 'tabs' }), null, 'no tabs')
  assert.equal(view.find({ testId: 'changes-list' }), null, 'no list')
  assert.ok(view.find({ testId: 'change-page-back' }), 'a back button')
  assert.equal(
    pageTitle(view),
    'add-data-worker Active',
    'then the name and its badge alone: no "2/11" count'
  )
  assert.equal(
    view.find({ testId: 'change-page-body' })?.props.scroll,
    'y',
    'the content scrolls'
  )
  await done(view)
})

test("shows a change's goal under its name with its facts after it, whole and as wide as the panel, in the header alone, active or archived", async () => {
  // "A goal longer than a line": 80 characters.
  const goal =
    'Read the changes of the focused worktree in the worker, and keep them up to date'
  const old = {
    ...archived('2026-12-17-tidy-up', [group('1. Work', task('1.1', true))]),
    goal: 'Tidy up',
  }
  const view = await mountWith(
    [{ ...worker(3), goal }, change('no-goal')],
    [old]
  )
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  const look = (item: TreeSnapshot | undefined) => [
    item?.type,
    item?.props?.size,
    item?.props?.muted ?? false,
    item?.props?.truncate ?? false,
  ]
  /** What stands under the line with the name and the header's buttons: how far in, and its one paragraph. */
  const underName = () => {
    const [space, box, end, ...others] = boxes(
      node('change-page-under')?.children
    )
    assert.deepEqual(
      [others.length, box?.props?.grow, box?.props?.width],
      [0, true, 0],
      'one box, as wide as it can'
    )
    assert.deepEqual(
      [end?.props?.width, end?.props?.shrink],
      [12, false],
      "to the middle of the header's last button"
    )
    const paragraphs = boxes(box?.children)
    assert.equal(paragraphs.length, 1)
    return { inset: space?.props?.width, paragraph: paragraphs[0] }
  }
  /** The text of the facts after a goal, muted, inside the goal's. */
  const factsText = () => boxes(underName().paragraph?.children)[0]
  /** That paragraph's text as it is drawn: the harness's `text` makes its no-break spaces plain. */
  const words = () =>
    (underName().paragraph?.children ?? [])
      .flatMap((child) =>
        child !== null && typeof child === 'object'
          ? (child.children ?? [])
          : [child]
      )
      .join('')

  // "A change with a goal": it, in full color, then a dot and the facts, muted, in one text that isn't shortened.
  await openPage(view, 'add-data-worker')
  assert.equal(pageTitle(view), 'add-data-worker Active')
  assert.deepEqual(
    [underName().inset, look(underName().paragraph), look(factsText())],
    [24, ['Text', 'xs', false, false], ['Text', 'xs', true, false]]
  )
  assert.equal(words().slice(0, goal.length), goal)
  assert.match(
    words().slice(goal.length),
    /^\u00a0· (created \w+ \d+\u00a0· )?4\/4 artifacts\u00a0· loaded \d{2}:\d{2}$/
  )
  // Under the row with the header's buttons, not beside them, and from where the name starts.
  assert.deepEqual(
    boxes(node('header')?.children).map((item) => item.key),
    ['header-line', 'change-page-under']
  )
  // "Scrolling the page" and "Once on the page": in the header, which stays, and nowhere else.
  assert.equal(JSON.stringify(view.tree()).split(goal).length - 1, 1)
  await view.press({ testId: 'change-page-back' })

  // "A change without a goal": its facts alone, right under its name, and starting with a capital or a number.
  await showAll(view)
  await openPage(view, 'no-goal')
  assert.deepEqual(
    [underName().inset, look(underName().paragraph)],
    [24, ['Text', 'xs', true, false]]
  )
  assert.match(text(view, 'change-page-description') ?? '', /^[A-Z\d]/)
  await view.press({ testId: 'change-page-back' })

  // "An archived change".
  await openArchived(view, old.name)
  assert.deepEqual(
    [underName().inset, look(underName().paragraph), look(factsText())],
    [24, ['Text', 'xs', false, false], ['Text', 'xs', true, false]]
  )
  assert.match(words(), /^Tidy up\u00a0· /)
  await view.press({ testId: 'change-page-back' })

  // "A change no longer found": the name and the badge stay alone.
  await showTab(view, 'active')
  await openPage(view, 'add-data-worker')
  await reload(view, [change('no-goal')])
  assert.deepEqual(
    [pageTitle(view), node('change-page-under')],
    ['add-data-worker Active', undefined]
  )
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
    ['header', 'change-page-body'],
    'the page stays, without dashboard or artifacts'
  )
  assert.equal(
    pageTitle(view),
    'add-data-worker Active',
    'with its name in the title row'
  )
  assert.equal(
    view.find({ testId: 'change-page-groups-add-data-worker' }),
    null,
    'and no groups button, as it shows no groups'
  )
  const warning = view.find({ testId: 'change-page-gone' })
  assert.deepEqual(
    [
      warning?.type,
      warning?.props.tone,
      warning?.props.icon,
      warning?.props.title,
    ],
    ['Callout', 'warning', 'warning', 'No longer active']
  )
  assert.ok(warning?.path.includes('/change-page-body/'), "in the page's body")
  const message = view
    .findAll({ type: 'Text' })
    .find((item) => item.path.includes('/change-page-gone/'))
  assert.deepEqual(
    [message?.text, message?.props.size],
    [
      "This change wasn't found in the last reload. It may have been archived or removed.",
      'xs',
    ]
  )
  assert.deepEqual(
    detailKeys(view, 'change-page'),
    [],
    'in place of the details'
  )

  // Back again on a later reload: the details return and the warning goes.
  await reload(view, [worker(3), other])
  assert.equal(view.find({ testId: 'change-page-gone' }), null)
  assert.deepEqual(rootKeys(view), [
    'header',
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
  assert.deepEqual(rootKeys(view), [
    'header',
    'tabs',
    'changes-dashboard',
    'active-body',
  ])
  assert.equal(
    view.find({ testId: 'changes-row-add-data-worker' }),
    null,
    'no row for it'
  )
  assert.ok(view.find({ testId: 'changes-row-update-readme' }))
  await done(view)
})

// The dashboard under the title row.

test("shows an active change's time spent, number of tasks, next task and progress in the dashboard under its title row", async () => {
  const daysAgo = (days: number) =>
    new Date(Date.now() - days * 24 * 60 * 60_000).toISOString()
  const groups = [
    group('1. Worker entry', task('1.1', true)),
    group(
      '2. Load changes',
      task('2.1', true),
      task('2.2', false),
      task('2.3', false)
    ),
    group('3. Wire Refresh', task('3.1', false)),
  ]
  const view = await mountWith([
    // "A change under way", with 1 hour 13 minutes of busy time and its cost.
    {
      ...change('add-data-worker', groups),
      lastModified: daysAgo(3),
      busyMs: 73 * 60_000,
      cost: 4.5,
    },
    // Without a log, a rough span in days from its creation.
    {
      ...change('tidy-up', [
        group('1. Work', task('1.1', true), task('1.2', true)),
      ]),
      lastModified: daysAgo(8),
      created: localDaysAgo(11),
    },
    // Without either, a dash.
    { ...change('add-view-switcher'), lastModified: daysAgo(11) },
    // Not started: no task checked yet.
    {
      ...change('not-started', [
        group('1. Work', task('1.1', false), task('1.2', false)),
      ]),
      lastModified: daysAgo(1),
    },
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // The busy time first. The next task is the first one left, in the order of the list. Under the cells,
  // the progress row starts with the busy time and the cost, a dot apart, as the change's row in the list does.
  assert.equal(
    await readDashboard(view, 'add-data-worker'),
    'Spent 1h 13m $5 Tasks 2/5 +3 Next 2.2 1h 13m · $5 2/5 · 40%'
  )
  // Its count in yellow, Orca's warning tone, while tasks are left, and then how many are, small and yellow
  // too, as in the lists' dashboards; its cost after its time, small and green.
  await openPage(view, 'add-data-worker')
  /** The texts of the dashboard's cell `cell` after its heading, as [their words, their tone, their size]. */
  const cellTexts = (cell: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/change-page-dashboard-${cell}/`))
      .map((item) => [item.text, item.props.tone, item.props.size])
      .slice(1)
  const tasksTone = () => cellTexts('tasks').at(0)?.slice(0, 2)
  assert.deepEqual(cellTexts('tasks'), [
    ['2/5', 'warning', 'md'],
    ['+3', 'warning', 'xs'],
  ])
  assert.deepEqual(cellTexts('spent').at(-1), ['$5', 'success', 'xs'])
  // The time and cost at the left end of the row under the line, and the count at the right one.
  const progress = nodes(view).find(
    (node) => node.key === 'change-page-progress-add-data-worker'
  )
  const under = boxes(boxes(progress?.children).at(-1)?.children).at(-1)
  assert.deepEqual(
    [
      under?.props?.justify,
      view
        .findAll({ type: 'Text' })
        .filter((item) =>
          item.path.includes('/change-page-progress-add-data-worker/')
        )
        .map((item) => item.text),
    ],
    ['between', ['1h 13m · $5', '2/5 · 40%']]
  )
  await view.press({ testId: 'change-page-back' })
  // With none left, or none at all, there is no next one, and the count isn't yellow.
  assert.equal(
    await readDashboard(view, 'tidy-up'),
    'Spent ~3d Tasks 2 ~3d 2 · 100%'
  )
  await openPage(view, 'tidy-up')
  assert.deepEqual(tasksTone(), ['2', undefined])
  await view.press({ testId: 'change-page-back' })
  assert.equal(
    await readDashboard(view, 'add-view-switcher'),
    'Spent – Tasks 0'
  )
  // Before any task is checked, as the lists' dashboards count them: none of them, all left.
  assert.equal(
    await readDashboard(view, 'not-started'),
    'Spent – Tasks 0/2 +2 Next 1.1 0/2 · 0%'
  )
  await openPage(view, 'not-started')
  assert.deepEqual(tasksTone(), ['0/2', 'warning'])
  await view.press({ testId: 'change-page-back' })
  await done(view)
})

test('draws the dashboard 12px in, as a row of cells that each follow a line and show a small muted heading over a larger value, then the progress line', async () => {
  const name = '2026-12-17-show-actual-changes'
  const active = worker(3)
  const view = await mountWith(
    [active, change('no-tasks-yet')],
    [
      {
        ...archived(name, [group('1. Scan', task('1.1', true))]),
        artifacts: [],
      },
    ]
  )
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /** Checks the dashboard of the change keyed `key` on its page, and gives its cells' headings. */
  const checkDashboard = (key: string) => {
    const dashboard = nodes(view).find(
      (node) => node.key === 'change-page-dashboard'
    )
    const [cellsRow, ...below] = boxes(dashboard?.children)
    assert.deepEqual(
      below.pop()?.props,
      { height: 8, shrink: false },
      'it ends with space before the tabs, which a long page leaves alone'
    )
    // The cells and, 8px under them, the progress of a change with tasks, from the left edge.
    const [space, progress, ...rest] = key === 'no-tasks-yet' ? [] : below
    const progressKey =
      key === 'no-tasks-yet' ? undefined : `change-page-progress-${key}`
    assert.deepEqual(
      [dashboard?.props?.gap, progress?.key, rest],
      ['none', progressKey, []]
    )
    if (space) {
      assert.deepEqual(
        [space.key, space.props?.height, space.props?.shrink],
        ['change-page-dashboard-before-progress', 8, false]
      )
    } else assert.deepEqual(below, [], 'no space without a progress line')
    if (progress)
      assert.deepEqual(
        [boxes(progress.children).length, progress.props?.paddingY],
        [1, undefined]
      )
    // The row of cells starts 12px in, half the 24px buttons whose chevrons start the groups' rows: an
    // indent, then the cells and the lines before them, which fill the rest. 56px is the cells' two lines
    // of text, 40px, and their padding. Orca's vertical Separator needs its row to have a height.
    const [inset, row, ...more] = boxes(cellsRow?.children)
    assert.deepEqual(
      [
        cellsRow?.key,
        cellsRow?.props?.direction,
        inset?.props?.width,
        inset?.props?.shrink,
        more,
      ],
      ['change-page-dashboard-cells', 'row', 12, false, []]
    )
    assert.deepEqual(
      [
        row?.props?.direction,
        row?.props?.gap,
        row?.props?.height,
        row?.props?.grow,
        row?.props?.width,
      ],
      ['row', 'none', 56, true, 0]
    )
    // The cells, each after a vertical line, which comes 8px after the text of the cell before it, if
    // any, and 11px before the cell's own.
    const items = boxes(row?.children)
    const cells = items.filter((item) => boxes(item.children).length > 0)
    assert.deepEqual(
      items.map((item) =>
        item.type === 'Separator'
          ? ['|', item.props?.orientation]
          : cells.includes(item)
            ? 'cell'
            : [item.props?.width, item.props?.shrink]
      ),
      cells.flatMap((_, n) => [
        ...(n > 0 ? [[8, false]] : []),
        ['|', 'vertical'],
        [11, false],
        'cell',
      ])
    )
    for (const cell of cells) {
      // It starts from nothing and takes an equal share of the row, whatever its texts, which end in an
      // ellipsis once it is too narrow for them. They keep 8px from its top and bottom, as from the lines
      // beside it.
      assert.deepEqual(
        [
          cell.props?.grow,
          cell.props?.width,
          cell.props?.minWidth,
          cell.props?.shrink,
          cell.props?.paddingY,
          cell.props?.gap,
        ],
        [true, 0, 0, undefined, 'sm', 'none']
      )
      const [heading, value] = boxes(cell.children)
      const text = (line: TreeSnapshot | undefined) => [
        line?.type,
        line?.props?.size,
        line?.props?.muted ?? false,
        line?.props?.truncate,
      ]
      assert.deepEqual(text(heading), ['Text', 'xs', true, true])
      if (value?.type === 'Text') {
        assert.deepEqual(text(value), ['Text', 'md', false, true])
        continue
      }
      // With an addition, the value's line is a row: the value at its own width, which never shrinks,
      // then the addition at the right end, both on the line's bottom, the addition ending in an ellipsis
      // when the room left is too short. Its 12px text sits in a 16px line, as the value does, so the
      // bottoms that the row lines up put the two on one baseline.
      const [main, end] = boxes(value?.children)
      const line = boxes(end?.children)[0]
      assert.deepEqual(
        [
          [value?.props?.direction, value?.props?.align, value?.props?.gap],
          [main?.props?.shrink, main?.props?.grow],
          [
            end?.props?.grow,
            end?.props?.width,
            end?.props?.minWidth,
            end?.props?.justify,
          ],
          text(boxes(main?.children)[0]),
          text(line),
          text(boxes(line?.children)[0]),
        ],
        [
          ['row', 'end', 'xs'],
          [false, undefined],
          [true, 0, 0, 'end'],
          ['Text', 'md', false, true],
          ['Text', 'md', false, true],
          ['Text', 'xs', false, undefined],
        ]
      )
    }
    return cells.map((cell) => boxes(cell.children)[0]?.children?.[0])
  }
  await openPage(view, 'add-data-worker')
  assert.deepEqual(checkDashboard('add-data-worker'), [
    'Spent',
    'Tasks',
    'Next',
  ])
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'no-tasks-yet')
  assert.deepEqual(checkDashboard('no-tasks-yet'), ['Spent', 'Tasks'])
  await view.press({ testId: 'change-page-back' })
  await openArchived(view, name)
  assert.deepEqual(
    rootKeys(view),
    ['header', 'change-page-dashboard', 'change-page-body'],
    'with or without artifacts'
  )
  assert.deepEqual(checkDashboard(`archive/${name}`), [
    'Spent',
    'Archived',
    'Tasks',
  ])
  await done(view)
})

// The remembered page: a second mount with what the first persisted stands for the panel shown again
// after being hidden, which Orca unloads, and for Orca restarted (see `remount`).

test('shows the page again when the panel shows again, and goes back to the tab it was opened from', async () => {
  let view = await mountWith([worker(3), change('add-view-switcher')])
  await showAll(view)
  await openPage(view, 'add-view-switcher')
  view = await remount(view)
  assert.equal(pageTitle(view), 'add-view-switcher Active')
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(rootKeys(view), [
    'header',
    'tabs',
    'changes-dashboard',
    'active-body',
  ])
  assert.deepEqual(
    [
      view.find({ testId: 'tab-active' })?.props.current,
      text(view, 'tab-active'),
    ],
    [true, 'Todo']
  )
  await done(view)
})

test('shows the list when the panel shows again after the person went back from the page', async () => {
  let view = await mountWith([worker(3)])
  await openPage(view, 'add-data-worker')
  await view.press({ testId: 'change-page-back' })
  view = await remount(view)
  assert.equal(view.find({ testId: 'change-page-title' }), null)
  assert.ok(view.find({ testId: 'changes-row-add-data-worker' }))
  await done(view)
})
