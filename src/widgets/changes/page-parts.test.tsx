// A change's page (src/widgets/changes/page-parts.tsx), opened from the Changes view of the mounted panel.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, test } from 'orca/testing'
import {
  around,
  boxes,
  change,
  detailKeys,
  done,
  group,
  guide,
  guideKeys,
  mountWith,
  nodes,
  openPage,
  pageTitle,
  rootKeys,
  showAll,
  showDetails,
  startOf,
  stripEnd,
  task,
  text,
  worker,
} from '../../testing'

// Opening a change's page, its title row and its content.

test("shows the change's details on its page as the list shows them, with the progress line and the artifacts pinned and without a divider", async () => {
  const view = await mountWith([worker(3)])
  await showDetails(view, 'add-data-worker')
  const inline = detailKeys(view, 'changes')
  const strip = text(view, 'changes-artifacts-add-data-worker')

  await openPage(view, 'add-data-worker')
  const page = detailKeys(view, 'change-page')
  // The list's rows: the progress line, the artifacts, then the groups, in the same order as on the
  // page, where the line is in the dashboard.
  const [progress, artifacts, ...groups] = inline
  assert.deepEqual(
    [progress, artifacts, groups[0]],
    ['progress-add-data-worker', 'artifacts-add-data-worker', 'group-add-data-worker:1']
  )
  assert.deepEqual(page, inline, 'the same rows')
  assert.equal(text(view, 'change-page-artifacts-add-data-worker'), strip)
  assert.equal(text(view, 'change-page-progress-add-data-worker'), '3/6 · 50%')
  assert.ok(page.includes('task-add-data-worker:2:1'), 'the current group open')
  assert.ok(
    !page.some((key) => key.startsWith('task-add-data-worker:1:') || key.startsWith('task-add-data-worker:3:')),
    'the others collapsed'
  )
  // The progress line and the artifacts stay under the title; the rest scrolls, from the first group on.
  const inBody = (key: string) => view.find({ testId: `change-page-${key}` })?.path.includes('/change-page-body/')
  assert.deepEqual(
    [inBody('progress-add-data-worker'), inBody('artifacts-add-data-worker'), inBody('group-add-data-worker:1')],
    [false, false, true]
  )
  // The list ends a change's details with a divider; the page doesn't. Its only lines are the guides
  // of its open groups and the dividers that end them.
  assert.deepEqual(
    view
      .findAll({ type: 'Separator' })
      .filter((item) => item.path.includes('/change-page-body/') && item.props.orientation !== 'vertical')
      .map((item) => item.path.includes('/change-page-end-add-data-worker:2/')),
    [true],
    "the open group's divider alone"
  )
  assert.ok(!nodes(view).some((node) => node.key === 'change-page-end-add-data-worker'))
  await done(view)
})

test("shows a change's time tree on its page under the strip, in place of its groups, the dashboard as it was", async () => {
  // A sample change with a breakdown of its own (see `sampleTimings`), so nothing is read.
  const key = 'show-change-time'
  const view = await mountWith([
    { ...change(key, [group('1. Work', task('1.1', true), task('1.2', false))]), busyMs: 800_102 },
  ])
  await openPage(view, key)
  const progress = text(view, `change-page-progress-${key}`)
  await view.press({ testId: `change-page-artifact-${key}:spent` })
  const rows = nodes(view)
    .map((node) => node.key ?? '')
    .filter((nodeKey) => new RegExp(`^change-page-(artifacts|progress|group|phase|wall)-${key}(:\\d|$)`).test(nodeKey))
  assert.deepEqual(rows, [
    `change-page-progress-${key}`,
    `change-page-artifacts-${key}`,
    ...[1, 2, 3, 4].map((n) => `change-page-phase-${key}:${n}`),
    `change-page-wall-${key}`,
  ])
  assert.equal(text(view, `change-page-progress-${key}`), progress, 'the progress row as it was')
  assert.equal(
    view.find({ testId: `change-page-wall-${key}` })?.path.includes('/change-page-body/'),
    true,
    'it scrolls'
  )
  await done(view)
})

test("shows a change's Artifacts row on its page under the pinned strip, from the left edge, scrolling with its view", async () => {
  // "Artifacts on the page", in change-page's "Change page content".
  const key = 'add-data-worker'
  const view = await mountWith([worker()])
  await openPage(view, key)
  await view.press({ testId: `change-page-artifact-${key}:artifacts` })
  // Its sample proposal, by section.
  const rows = nodes(view)
    .map((node) => node.key ?? '')
    .filter((nodeKey) => new RegExp(`^change-page-(artifacts|artifact-row|section|group)-${key}(:\\d|$)`).test(nodeKey))
  assert.deepEqual(rows, [
    `change-page-artifacts-${key}`,
    `change-page-artifact-row-${key}`,
    ...[1, 2, 3, 4].map((n) => `change-page-section-${key}:${n}`),
  ])
  assert.equal(startOf(view, `change-page-artifact-row-${key}`), 0, 'from the left edge')
  assert.equal(startOf(view, `change-page-section-chevron-${key}:1`), 0, "as its proposal's sections")
  const inBody = (testId: string) => view.find({ testId })?.path.includes('/change-page-body/')
  assert.deepEqual(
    [inBody(`change-page-artifact-${key}:artifacts`), inBody(`change-page-artifact-choice-${key}:proposal`)],
    [false, true],
    'the strip stays in place, and the row scrolls with the view'
  )
  await done(view)
})

test("starts the page's details at the left edge, without the list's indent under the name", async () => {
  const view = await mountWith([worker(3), change('add-view-switcher')])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // Where each detail row starts (see `startOf`). A task's full text sits in its row, after its mark.
  const indents = (prefix: string, name: string) =>
    [`artifacts-${name}`, `progress-${name}`, `group-${name}:1`, `task-${name}:2:1`].map((key) =>
      startOf(view, `${prefix}-${key}`)
    )
  const inRow = (prefix: string, name: string) =>
    view.find({ testId: `${prefix}-task-details-${name}:2:1` })?.path.includes(`/${prefix}-task-${name}:2:1/`)
  await showDetails(view, 'add-data-worker')
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(indents('changes', 'add-data-worker'), [24, 24, 14, 37], 'in the list: under the name')
  assert.ok(inRow('changes', 'add-data-worker'))

  // On the page the strip, the progress line and the chevrons start at the edge; the tasks and
  // their full text keep their places under the group titles, which follow the chevrons.
  await openPage(view, 'add-data-worker')
  assert.deepEqual(indents('change-page', 'add-data-worker'), [0, 0, 0, 23])
  assert.ok(inRow('change-page', 'add-data-worker'))
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'add-view-switcher')
  assert.equal(
    startOf(view, 'change-page-no-tasks-add-view-switcher'),
    24,
    '"No tasks yet." where a group title would start'
  )
  await done(view)
})

test('shortens a long name in the title row', async () => {
  const long = 'add-a-change-whose-name-is-far-too-long-for-the-sidebar-to-show-in-full'
  const view = await mountWith([change(long, [group('1. Work', task('1.1', false))])])
  await openPage(view, long)
  // The name's box, after the back button in the box they share at the row's start.
  const row = nodes(view).find((node) => node.key === 'change-page-title')
  const nameBox = boxes(boxes(row?.children)[0]?.children)[1]
  assert.deepEqual(
    [nameBox?.type, nameBox?.props?.grow, nameBox?.props?.width],
    ['Box', true, 0],
    'it takes what room is left'
  )
  const name = boxes(boxes(nameBox?.children)[0]?.children)[0]
  assert.deepEqual(
    [name?.type, name?.props?.size, name?.props?.weight, name?.props?.truncate],
    ['Text', 'md', 'medium', true],
    'and ends in an ellipsis'
  )
  assert.equal(text(view, 'change-page-badge'), 'Active', 'with its badge still in view after it')
  await done(view)
})

// Every change has a page, one without tasks too.

test('opens the page of a change without tasks, with its artifact strip and "No tasks yet."', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await openPage(view, 'add-view-switcher')
  assert.equal(pageTitle(view), 'add-view-switcher Active')
  assert.deepEqual(detailKeys(view, 'change-page'), ['artifacts-add-view-switcher', 'no-tasks-add-view-switcher'])
  assert.equal(text(view, 'change-page-no-tasks-add-view-switcher'), 'No tasks yet.')
  await done(view)
})

test('opens the page of a change without artifacts with no strip under the dashboard', async () => {
  const research = change('try-research', [group('Tasks', task('1', true), task('2', false), task('3', false))])
  const view = await mountWith([
    { ...research, artifacts: [] },
    { ...change('try-notes'), artifacts: [] },
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  await openPage(view, 'try-research')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-dashboard', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page').slice(0, 2), ['progress-try-research', 'group-try-research:1'])
  assert.equal(text(view, 'change-page-progress-try-research'), '1/3 · 33%')
  // With no strip to end, its groups button ends the title row.
  const titleRow = () =>
    boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children).map(
      (child) => child.key ?? child.type
    )
  assert.deepEqual(titleRow(), ['Box', 'change-page-groups-try-research'])
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'try-notes')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-dashboard', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page'), ['no-tasks-try-notes'])
  assert.deepEqual(titleRow(), ['Box'], 'no groups, so no button')
  await done(view)
})

/** The ancestors of the node keyed `key`, from the root down, or [] if it isn't drawn. */
function ancestors(view: TestPanel, key: string): TreeSnapshot[] {
  const walk = (node: TreeSnapshot, above: TreeSnapshot[]): TreeSnapshot[] | null => {
    if (node.key === key) return above
    for (const child of boxes(node.children)) {
      const found = walk(child, [...above, node])
      if (found) return found
    }
    return null
  }
  const root = nodes(view)[0]
  return (root && walk(root, [])) ?? []
}

// The back button, and going back to the Changes view.

test('starts the title row with a 24px "×" back button, the name right after it in 16px text, lined up with the list\'s', async () => {
  const view = await mountWith([worker(3)])
  /** A row's start as [its gap, its first two children's types, the first one's size]. */
  const start = (row: TreeSnapshot | undefined) => {
    const children = boxes(row?.children).slice(0, 2)
    return [row?.props?.gap, children.map((child) => child.type), children[0]?.props?.size]
  }
  /** The padding on the way down to the node keyed `key`, leaving out boxes without any. */
  const padding = (key: string) => {
    const above = ancestors(view, key)
    assert.ok(above.length > 0, `${key} is drawn`)
    return above.flatMap((node) =>
      [node.props?.padding, node.props?.paddingX].filter((value) => value !== undefined && value !== 'none')
    )
  }
  const listRow = start(nodes(view).find((node) => node.key === 'changes-row-add-data-worker'))
  const listPadding = padding('changes-row-add-data-worker')
  await openPage(view, 'add-data-worker')
  const title = nodes(view).find((node) => node.key === 'change-page-title')
  const titleRow = boxes(title?.children)

  const back = view.find({ testId: 'change-page-back' })
  assert.deepEqual(
    [back?.type, back?.props.icon, back?.label, back?.props.tooltip, back?.props.size, back?.props.variant],
    ['IconButton', 'close', 'Back to Changes', 'Back', 'xs', 'ghost']
  )
  // At the left edge, a box that grows from zero width, holding the back button, an `xs` icon button,
  // 24px and ghost, as the header's are, and right after it, with no gap, the name in `md` text,
  // 16px, in a box that grows from zero width too, on one line: the name shortened in a box that
  // may shrink to nothing, then, 8px on, the "Active" badge, which keeps its size. Nothing follows: the
  // groups button ends the artifacts' row. Under that row and the header's buttons, a muted 12px line of facts
  // about the change, which starts as far in as the name.
  assert.deepEqual(
    titleRow.map((child) => child.type),
    ['Box']
  )
  const [backAndName] = titleRow
  assert.deepEqual(
    [title?.props?.align, backAndName?.props?.grow, backAndName?.props?.width, backAndName?.props?.align],
    ['start', true, 0, 'start']
  )
  const [backButton, nameBox] = boxes(backAndName?.children)
  assert.deepEqual(
    [backAndName?.props?.gap, backButton?.key],
    ['none', 'change-page-back'],
    'the name right after the back button'
  )
  assert.deepEqual([nameBox?.props?.grow, nameBox?.props?.width], [true, 0])
  assert.deepEqual([nameBox?.props?.direction, nameBox?.props?.align, nameBox?.props?.gap], ['row', 'center', 'sm'])
  const [space, descriptionBox] = boxes(nodes(view).find((node) => node.key === 'change-page-under')?.children)
  assert.deepEqual([space?.props?.width, space?.props?.shrink], [24, false])
  const description = boxes(descriptionBox?.children)[0]
  assert.deepEqual(
    [descriptionBox?.key, description?.type, description?.props?.size, description?.props?.muted],
    ['change-page-description', 'Text', 'xs', true]
  )
  assert.match(text(view, 'change-page-description') ?? '', /^4\/4 artifacts · loaded \d{2}:\d{2}$/)
  const [nameText, badgeBox] = boxes(nameBox?.children)
  const name = boxes(nameText?.children)[0]
  assert.deepEqual(
    [nameText?.props?.grow, nameText?.props?.minWidth, name?.type, name?.props?.size, name?.props?.truncate],
    [undefined, 0, 'Text', 'md', true]
  )
  const badge = boxes(badgeBox?.children)[0]
  assert.deepEqual(
    [badgeBox?.key, badgeBox?.props?.shrink, badge?.type, badge?.props?.tone, text(view, 'change-page-badge')],
    ['change-page-badge', false, 'Badge', undefined, 'Active']
  )
  // So the name starts 24px in, as the list's names do: in both rows an `xs` icon button comes
  // first, with no gap before the name's box, and no box on the way down pads them from the left edge.
  assert.deepEqual(start(backAndName), ['none', ['IconButton', 'Box'], 'xs'])
  assert.deepEqual(start(backAndName), listRow, "as in the change's row in the list")
  assert.deepEqual([padding('change-page-title'), listPadding], [[], []])
  assert.equal(
    view.findAll({ type: 'Separator' }).filter((item) => item.path.includes('/change-page-title/')).length,
    0,
    'no divider'
  )
  const about = view.find({ testId: 'about-button' })
  assert.deepEqual(
    [back?.props.size, back?.props.variant],
    [about?.props.size, about?.props.variant],
    "as the header's buttons"
  )
  // The title row is no part of what scrolls: it stays put above the page's body.
  assert.deepEqual(
    ancestors(view, 'change-page-title').filter((node) => node.props?.scroll !== undefined),
    []
  )
  assert.ok(
    view.find({ testId: 'change-page-title' })
      && !view.find({ testId: 'change-page-title' })?.path.includes('/change-page-body/')
  )
  await done(view)
})

test('steps the groups from the title row: collapsed, then the first incomplete one open, then all open, then collapsed', async () => {
  const view = await mountWith([
    worker(3),
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true)), group('2. Two', task('2.1', true))]),
    change('one-group', [group('1. One', task('1.1', false))]),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const toggle = (name: string) => view.find({ testId: `change-page-groups-${name}` })
  /** The button as [its icon, its name, its tooltip]. */
  const describe = (name = 'add-data-worker') => [
    toggle(name)?.props.icon,
    toggle(name)?.label,
    toggle(name)?.props.tooltip,
  ]
  const press = (name = 'add-data-worker') => view.press({ testId: `change-page-groups-${name}` })
  /** The groups of `name` showing their tasks, by number. */
  const open = (prefix: string, name = 'add-data-worker') => [
    ...new Set(
      detailKeys(view, prefix)
        .filter((key) => key.startsWith(`task-${name}:`))
        .map((key) => key.split(':')[1])
    ),
  ]
  const expandFirst = ['expand', 'Expand the first incomplete group', 'Expand first incomplete']
  const expandAll = ['expand', 'Expand all groups', 'Expand all']
  const collapseAll = ['collapse', 'Collapse all groups', 'Collapse all']

  // Group 1 is finished, 2 is the first incomplete one, and 3 is still to do too. The page opens
  // with only group 2 open: the middle mode.
  await openPage(view, 'add-data-worker')
  assert.deepEqual([open('change-page'), describe()], [['2'], expandAll])
  // "At the end of the artifacts": at the right end of the strip, after Spent, a divider and the groups
  // button: an `xs` ghost icon button, 24px.
  assert.deepEqual(stripEnd(view, 'change-page-artifacts-add-data-worker'), [
    33,
    false,
    ['Separator', 'change-page-groups-add-data-worker'],
  ])
  assert.deepEqual([toggle('add-data-worker')?.props.size, toggle('add-data-worker')?.props.variant], ['xs', 'ghost'])
  await press()
  assert.deepEqual([open('change-page'), describe()], [['1', '2', '3'], collapseAll], 'every group open')
  await press()
  assert.deepEqual([open('change-page'), describe()], [[], expandFirst], 'every group collapsed')
  await press()
  assert.deepEqual([open('change-page'), describe()], [['2'], expandAll], 'only the first incomplete group open')

  // The mode follows the chevrons: with the first incomplete group collapsed, the button opens it
  // and collapses the rest; with it open, it opens them all.
  await press()
  await press()
  await view.press({ testId: 'change-page-chevron-add-data-worker:1' })
  await view.press({ testId: 'change-page-chevron-add-data-worker:3' })
  assert.deepEqual(describe(), expandFirst, 'the first incomplete group is still collapsed')
  await press()
  assert.deepEqual(open('change-page'), ['2'], 'the others close')
  await view.press({ testId: 'change-page-chevron-add-data-worker:3' })
  assert.deepEqual(describe(), expandAll)
  await view.press({ testId: 'change-page-chevron-add-data-worker:1' })
  assert.deepEqual(describe(), collapseAll, 'every group open by hand')

  // The list shows the groups as the page left them.
  await press()
  await view.press({ testId: 'change-page-back' })
  await showDetails(view, 'add-data-worker')
  assert.ok(view.find({ testId: 'changes-group-add-data-worker:1' }), 'the details show')
  assert.deepEqual(open('changes'), [], 'collapsed in the list too')

  // With every task checked, no group is incomplete: from collapsed, all open, then collapsed.
  await openPage(view, 'all-done')
  assert.deepEqual([open('change-page', 'all-done'), describe('all-done')], [[], expandAll], 'none starts open')
  await press('all-done')
  assert.deepEqual([open('change-page', 'all-done'), describe('all-done')], [['1', '2'], collapseAll])
  await press('all-done')
  assert.deepEqual(open('change-page', 'all-done'), [])
  await view.press({ testId: 'change-page-back' })

  // With one group, opening the first incomplete one opens them all.
  await openPage(view, 'one-group')
  assert.deepEqual([open('change-page', 'one-group'), describe('one-group')], [['1'], collapseAll])
  await press('one-group')
  assert.deepEqual([open('change-page', 'one-group'), describe('one-group')], [[], expandAll])
  await press('one-group')
  assert.deepEqual(open('change-page', 'one-group'), ['1'])
  await view.press({ testId: 'change-page-back' })

  // "No groups": a change without groups has no groups button, but its room stays empty, with no divider
  // while it holds nothing: the tabs are where every change's are. The title row holds only the back
  // button and the name.
  await openPage(view, 'add-view-switcher')
  assert.deepEqual(stripEnd(view, 'change-page-artifacts-add-view-switcher'), [33, false, []])
  const row = boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children)
  assert.deepEqual(
    row.map((child) => child.type),
    ['Box']
  )
  assert.deepEqual(
    boxes(row[0]?.children).map((child) => child.key ?? child.type),
    ['change-page-back', 'Box']
  )
  await done(view)
})

test('goes back to the Changes view with its details as they were', async () => {
  const view = await mountWith([worker(3), change('update-readme', [group('1. Docs', task('1.1', false))])])
  // The first incomplete change's details show from the start: the person hides them, shows the
  // other change's and opens it from the button in them.
  await view.press({ testId: 'changes-details-add-data-worker' })
  await view.press({ testId: 'changes-details-update-readme' })
  await view.press({ testId: 'changes-open-update-readme' })

  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(
    rootKeys(view),
    ['header', 'tabs', 'changes-dashboard', 'active-body'],
    'the header, the tabs, the dashboard and the list are back'
  )
  assert.ok(view.find({ testId: 'changes-artifacts-update-readme' }), 'the opened change still shows its details')
  assert.equal(
    view.find({ testId: 'changes-artifacts-add-data-worker' }),
    null,
    'and the change whose details the person hid still hides them'
  )
  await done(view)
})

test('shares opened and collapsed groups between the page and the list, both ways', async () => {
  const view = await mountWith([worker(3)])
  const open = (prefix: string) =>
    detailKeys(view, prefix)
      .filter((key) => key.startsWith('task-add-data-worker:'))
      .map((key) => key.split(':')[1])

  // Collapsed on the page: collapsed inline.
  await openPage(view, 'add-data-worker')
  assert.deepEqual([...new Set(open('change-page'))], ['2'], 'the current group starts open')
  await view.press({ testId: 'change-page-chevron-add-data-worker:2' })
  await view.press({ testId: 'change-page-chevron-add-data-worker:3' })
  await view.press({ testId: 'change-page-back' })
  await showDetails(view, 'add-data-worker')
  assert.deepEqual([...new Set(open('changes'))], ['3'], 'the list shows what the page left')

  // Opened inline: open on the page, and a task's details too.
  await view.press({ testId: 'changes-chevron-add-data-worker:1' })
  await view.press({ testId: 'changes-expander-add-data-worker:1:1' })
  await openPage(view, 'add-data-worker')
  assert.deepEqual([...new Set(open('change-page'))], ['1', '3'], 'the page shows what the list left')
  assert.ok(view.find({ testId: 'change-page-task-details-add-data-worker:1:1' }), "with the task's details")
  await done(view)
})

// The guides on a change's page (see `treeNode`), one test for each scenario of the change-page spec's
// "Guides on a change's page".

test("guides on a change's page, an open group: a line under its chevron, in the dashboard's first line's column", async () => {
  const view = await mountWith([worker()])
  await openPage(view, 'add-data-worker')
  // Group 2 holds the first unchecked task, so it is open. The groups' chevrons start at the left
  // edge, so its line is 12px in, under the middle of its chevron, as the dashboard's first line is.
  assert.deepEqual(guide(view, 'change-page', 'add-data-worker:2'), [
    12,
    [
      'change-page-task-add-data-worker:2:1',
      'change-page-task-add-data-worker:2:2',
      'change-page-end-add-data-worker:2',
    ],
  ])
  assert.deepEqual(around(view, 'change-page-children-add-data-worker:2'), [
    'change-page-group-add-data-worker:2',
    'change-page-end-space-add-data-worker:2',
  ])
  const first = nodes(view).find((node) => node.key?.startsWith('change-page-dashboard-line-'))?.key ?? ''
  assert.equal(startOf(view, first), 12, "the dashboard's first line")
  // Its tasks' marks start right of the line, their boxes 1px before the group's title, after its
  // 24px chevron, so each circle's left edge lines up with the title's first letter.
  const title = startOf(view, 'change-page-chevron-add-data-worker:2') + 24
  assert.deepEqual(
    ['2:1', '2:2'].map((at) => startOf(view, `change-page-task-add-data-worker:${at}`)),
    [title - 1, title - 1]
  )
  assert.ok(title - 1 >= 12 + 1, 'right of the line')
  await done(view)
})

test("guides on a change's page, beside the groups: no line beside the groups' rows, only along the open one's tasks", async () => {
  const view = await mountWith([worker()])
  await openPage(view, 'add-data-worker')
  // Three groups, only the second open: its guide is the only one, beside its tasks alone, and no
  // group's row is beside a guide.
  assert.deepEqual(guideKeys(view), ['change-page-guide-add-data-worker:2'])
  assert.deepEqual(guide(view, 'change-page', 'add-data-worker:2')?.[1], [
    'change-page-task-add-data-worker:2:1',
    'change-page-task-add-data-worker:2:2',
    'change-page-end-add-data-worker:2',
  ])
  assert.deepEqual(
    [1, 2, 3].map((n) => view.find({ testId: `change-page-group-add-data-worker:${n}` })?.path.includes('-children-')),
    [false, false, false]
  )
  // The page draws no divider after the groups, so the last one, open, ends with its own.
  await view.press({ testId: 'change-page-chevron-add-data-worker:3' })
  assert.deepEqual(guide(view, 'change-page', 'add-data-worker:3')?.[1].at(-1), 'change-page-end-add-data-worker:3')
  await done(view)
})

test("guides on a change's page, every group collapsed: no line under any group's chevron", async () => {
  const view = await mountWith([worker()])
  await openPage(view, 'add-data-worker')
  await view.press({ testId: 'change-page-chevron-add-data-worker:2' })
  assert.deepEqual(guideKeys(view), [])
  assert.equal(
    view.findAll({ type: 'Separator' }).filter((item) => item.path.includes('/change-page-body/')).length,
    0,
    'no line in the body'
  )
  await done(view)
})
