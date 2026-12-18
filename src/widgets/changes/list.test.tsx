// The Changes view's list (src/widgets/changes/list.tsx), mounted in the panel with chosen changes.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mount, test } from 'orca/testing'
import * as panel from '../../panel'
import type { Change } from '../../shared/openspec'
import { openBranchNodes } from '../../shared/ui'
import {
  archived,
  around,
  bar,
  boxes,
  change,
  count,
  countLine,
  detailsShown,
  done,
  emptyState,
  goBack,
  group,
  guide,
  guideKeys,
  listed,
  mountWith,
  nodes,
  openGroups,
  openPage,
  pressChevron,
  pressDetails,
  reload,
  rowKeys,
  showAll,
  showDetails,
  showTab,
  sixArchived,
  startOf,
  stripEnd,
  tabs,
  task,
  text,
  treeRows,
  worker,
} from '../../testing'
import { changeList } from './list'
import { changeListState } from './state'

/** Hides a change's details, pressing its details button only while they show. */
async function hideDetails(view: TestPanel, name: string) {
  if (detailsShown(view, name)) await pressDetails(view, name)
}

/** The changes showing their details, by name, in the list's order. */
const shownDetails = (view: TestPanel) =>
  rowKeys(view)
    .filter((key) => key.startsWith('changes-artifacts-'))
    .map((key) => key.slice('changes-artifacts-'.length))

// Change rows, their done marks and expanding a change.

test("opens on the sample changes to do, one row each, alone in the scrolling body, with the first incomplete one's details", async () => {
  const view = await mount(panel)
  const drawn = nodes(view)
  const list = drawn.find((node) => node.key === 'changes-list')
  const body = drawn.find((node) => node.key === 'active-body')
  assert.ok(list && body?.children?.includes(list), 'the list is in the body')
  assert.equal(body?.children?.filter((child) => child !== null).length, 1, 'alone in the body')
  assert.deepEqual(
    rowKeys(view).filter((key) => key.startsWith('changes-row-')),
    ['changes-row-add-data-worker', 'changes-row-update-readme'],
    'those with tasks left: not add-openspec-panel, whose tasks are all checked, nor add-view-switcher, without any'
  )
  // The first with an unchecked task shows its details.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await done(view)
})

test('shows each change as a row with its details button, name, task count and open button', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group(
        '1. Work',
        task('1.1', true),
        task('1.2', true),
        ...'3456789'.split('').map((n) => task(`1.${n}`, false)),
        task('1.10', false),
        task('1.11', false)
      ),
    ]),
    change('add-openspec-panel', [group('1. Work', ...Array.from({ length: 16 }, (_, n) => task(`1.${n + 1}`, true)))]),
    change('add-view-switcher'),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // With the current change's details hidden, as the person can leave them: the rows alone.
  await hideDetails(view, 'add-data-worker')
  assert.deepEqual(
    rowKeys(view),
    ['changes-row-add-data-worker', 'changes-row-add-openspec-panel', 'changes-row-add-view-switcher'],
    'a row per change'
  )
  assert.equal(text(view, 'changes-row-add-data-worker'), 'add-data-worker 2/11', 'the count after the name')
  assert.equal(
    text(view, 'changes-row-add-openspec-panel'),
    'add-openspec-panel 16',
    'one number when every task is checked'
  )
  assert.equal(text(view, 'changes-row-add-view-switcher'), 'add-view-switcher', 'no count without tasks')

  // No mark anywhere in the row: the count's progress line shows how far the change is.
  const marks = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-row-') && ['●', '○'].includes(item.text))
  assert.deepEqual(marks, [], 'no mark')
  // Each count is 12px text with no border or fill, keeping its width, muted until every task is
  // checked and then green, then a 24px progress line, 8px tall. A change without tasks has
  // no count.
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    ['add-data-worker', 'add-openspec-panel'].map((name) => count(view, `changes-count-${name}`)),
    [
      [plain, ['2/11', 'xs', 'muted']],
      [plain, ['16', 'xs', 'success']],
    ]
  )
  assert.deepEqual(countLine(view, 'changes-count-add-data-worker'), [24, bar(18, 2, 11)])
  assert.deepEqual(countLine(view, 'changes-count-add-openspec-panel'), [24, bar(100, 16, 16)], 'full, and white')
  assert.equal(view.find({ testId: 'changes-count-add-view-switcher' }), null)
  // Either line is as wide as a task's expander, keeps its width and comes last in its box, 8px after
  // the count, so the counts end at the same place.
  const badges = nodes(view).filter((node) => node.key?.startsWith('changes-count-'))
  assert.deepEqual(
    badges.map((node) => {
      const [, line, ...rest] = boxes(node.children)
      return [node.props?.gap, line?.props?.width, line?.props?.shrink, rest.length]
    }),
    Array(2).fill(['sm', 24, false, 0])
  )
  // Each name is plain 12px text that ends in an ellipsis when its room runs out, a change without
  // tasks' too; the count keeps its width (see above).
  const names = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-row-') && !item.path.includes('/changes-count-'))
  assert.deepEqual(
    names.map((name) => [name.text, name.props.size, name.props.truncate, name.props.muted]),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => [name, 'xs', true, undefined]),
    'none muted'
  )
  assert.deepEqual(view.findAll({ type: 'Link' }), [], 'and none a link')
  // The details button comes first, at the row's left edge.
  const rows = nodes(view).filter((node) => node.key?.startsWith('changes-row-'))
  assert.deepEqual(
    rows.map((row) => (row.children?.[0] as TreeSnapshot | undefined)?.key),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => `changes-details-${name}`),
    'the details button at the left edge'
  )
  // The open button comes last, 2px after the rest, a change without tasks' too: an empty box that
  // keeps its width, so the button's icon sits as far from a count's line as the count's text does.
  assert.deepEqual(
    rows.map((row) =>
      boxes(row.children)
        .slice(-2)
        .map((child) => child.key ?? [child.props?.width, child.props?.shrink, boxes(child.children).length])
    ),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => [
      [2, false, 0],
      `changes-open-${name}`,
    ]),
    'the open button at the right edge, 2px after the rest'
  )
  // The only controls are the details buttons and, at the rows' ends, the open buttons.
  const buttons = view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/changes-list/'))
  assert.deepEqual(
    buttons.map((button) => [button.props.icon, button.label, button.props.size]),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].flatMap((name) => [
      ['next', `Show details for ${name}`, 'xs'],
      ['open-external', `Open ${name}`, 'xs'],
    ])
  )
  await done(view)
})

test("shows and hides a change's details under its row, for several changes at once", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const details = (name: string) => view.find({ testId: `changes-details-${name}` })

  // The first incomplete change's details show from the start (see the next test).
  assert.equal(details('add-data-worker')?.label, 'Hide details for add-data-worker')
  assert.equal(details('add-data-worker')?.props.icon, 'expand', 'points down while open, like a group')
  const keys = rowKeys(view)
  assert.equal(keys[0], 'changes-row-add-data-worker')
  assert.equal(keys[1], 'changes-artifacts-add-data-worker', 'the details come directly under the row')
  assert.equal(keys.at(-1), 'changes-row-add-view-switcher', 'and before the next change')

  // A second change opens too, without closing the first.
  await pressDetails(view, 'add-view-switcher')
  assert.ok(rowKeys(view).includes('changes-artifacts-add-data-worker'))
  assert.ok(rowKeys(view).includes('changes-artifacts-add-view-switcher'))

  await pressDetails(view, 'add-data-worker')
  assert.equal(details('add-data-worker')?.label, 'Show details for add-data-worker')
  assert.equal(details('add-data-worker')?.props.icon, 'next', 'points right while closed')
  assert.ok(
    !rowKeys(view).some((key) => key.includes('-add-data-worker') && !key.startsWith('changes-row-')),
    'its details are gone'
  )
  assert.ok(rowKeys(view).includes('changes-artifacts-add-view-switcher'), 'the other change stays open')
  await done(view)
})

test("opens on the first incomplete change's details and its first incomplete group, and follows the work until the person chooses", async () => {
  const others = [change('add-view-switcher'), change('all-done', [group('1. One', task('1.1', true))])]
  const readme = change('update-readme', [group('1. Docs', task('1.1', false))])
  const finished = change('add-data-worker', [group('1. Worker entry', task('1.1', true), task('1.2', true))])
  const view = await mountWith([...others, worker(), readme])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)

  // Passing over a change without tasks and a finished one, the first with an unchecked task shows
  // its details, and in them the group with that task, open with its tasks: the work to do next.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  assert.equal(view.find({ testId: 'changes-details-add-data-worker' })?.label, 'Hide details for add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }))

  // Untouched, both follow the work across reloads: the next group opens once one is done, and the
  // next incomplete change's details show once a change is done.
  await reload(view, [...others, worker(4), readme])
  assert.deepEqual([shownDetails(view), openGroups(view, 'add-data-worker')], [['add-data-worker'], [3]])
  await reload(view, [...others, finished, readme])
  assert.deepEqual([shownDetails(view), openGroups(view, 'update-readme')], [['update-readme'], [1]])

  // Details the person shows or hides stay that way across reloads, the current change's too.
  await pressDetails(view, 'all-done')
  await pressDetails(view, 'update-readme')
  assert.deepEqual(shownDetails(view), ['all-done'])
  await reload(view, [...others, finished, readme])
  assert.deepEqual(shownDetails(view), ['all-done'])
  await done(view)
})

test("ends an open change's details with a divider, 4px from either side, before the next change", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // The list's rows, in order, each as [key, type, the type of its only child, its padding above
  // and below]; a row with more children than one shows its type alone. An open change's details are
  // one of them, the box under its row, which holds them beside their guide.
  const rows = () => {
    const list = nodes(view).find((node) => node.key === 'changes-rows')
    return boxes(list?.children).map((row) => {
      const inner = boxes(row.children)
      return inner.length === 1 ? [row.key, row.type, inner[0]?.type, row.props?.paddingY] : [row.key, row.type]
    })
  }
  const end = (name: string) => [`changes-end-${name}`, 'Box', 'Separator', 'xs']
  const isEnd = (row: unknown[]) => row[2] === 'Separator'

  // The first incomplete change's details, shown from the start, end with one.
  assert.deepEqual(
    rows().slice(-2),
    [end('add-data-worker'), ['changes-row-add-view-switcher', 'Box']],
    'after the last task'
  )
  // A change without tasks ends with "No tasks yet.", and the last change's details end with it too:
  // the divider comes right after their box, so their guide ends above it.
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(rows().slice(-2), [['changes-children-add-view-switcher', 'Box'], end('add-view-switcher')])
  assert.equal(treeRows(view, 'changes-rows').at(-2)?.key, 'changes-no-tasks-add-view-switcher')

  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(rows().filter(isEnd), [end('add-view-switcher')], 'gone with the details')
  await pressDetails(view, 'add-view-switcher')
  assert.ok(!rows().some(isEnd), 'none while every change is closed')
  await done(view)
})

test("starts the list right under the dashboard, and a page's groups right under its artifacts", async () => {
  const view = await mountWith([worker()])
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  const childKeys = (key: string) => boxes(node(key)?.children).map((child) => child.key)
  /** The panel root's children, by key, and its gap. */
  const root = () => [boxes(nodes(view)[0]?.children).map((child) => child.key), nodes(view)[0]?.props?.gap]

  // The main layout: the panel's 8px gap between the title row, the tabs, the dashboard and the body,
  // which the first change's row starts, with no padding or row above it.
  assert.deepEqual(root(), [['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body'], 'sm'])
  assert.deepEqual(
    [childKeys('active-body'), childKeys('changes-list')[0], node('active-body')?.props?.paddingY],
    [['changes-list'], 'changes-rows', undefined]
  )
  assert.deepEqual(
    [node('changes-rows')?.props?.gap, node('changes-rows')?.props?.paddingY, childKeys('changes-rows')[0]],
    ['none', undefined, 'changes-row-add-data-worker']
  )

  // A change's page: the same gap, between its artifacts and its body, which the first group starts,
  // with no padding or row above it.
  await openPage(view, 'add-data-worker')
  assert.deepEqual(root(), [
    [
      'header',
      'change-page-title',
      'change-page-dashboard',
      'change-page-artifacts-add-data-worker',
      'change-page-body',
    ],
    'sm',
  ])
  const details = boxes(node('change-page-content')?.children)[0]
  assert.deepEqual(
    [childKeys('change-page-body'), node('change-page-body')?.props?.paddingY],
    [['change-page-content'], undefined]
  )
  assert.deepEqual(
    [details?.props?.gap, details?.props?.paddingY, boxes(details?.children)[0]?.key],
    ['none', undefined, 'change-page-group-add-data-worker:1']
  )

  // In the tree, a change's line stays tight: the strip's own 4px padding above it, and the first
  // group right under it.
  await goBack(view)
  await showDetails(view, 'add-data-worker')
  const rows = treeRows(view, 'changes-rows').map((row) => row.key)
  const at = rows.indexOf('changes-progress-add-data-worker')
  assert.deepEqual(
    [
      node('changes-artifacts-add-data-worker')?.props?.paddingY,
      node('changes-progress-add-data-worker')?.props?.paddingY,
    ],
    ['xs', 'none']
  )
  assert.deepEqual(rows.slice(at - 1, at + 2), [
    'changes-artifacts-add-data-worker',
    'changes-progress-add-data-worker',
    'changes-group-add-data-worker:1',
  ])
  await done(view)
})

test("steps the changes' details from the end of the tabs: the first incomplete change's, then all, then none, then the first again", async () => {
  const view = await mountWith([
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true))]),
    worker(),
    change('update-readme', [group('1. Docs', task('1.1', false))]),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  await view.emit('workspace.changed', {
    context: { workspaceId: 'workspace-1', branch: 'aleksei/main', displayName: 'main', terminals: [] },
  })
  const toggle = () => view.find({ testId: 'changes-toggle' })
  /** The button as [its icon, its name, its tooltip]. */
  const describe = () => [toggle()?.props.icon, toggle()?.label, toggle()?.props.tooltip]
  const press = () => view.press({ testId: 'changes-toggle' })
  const shown = () => shownDetails(view)
  const expandFirst = ['expand', 'Expand the first incomplete change', 'Expand first incomplete']
  const expandAll = ['expand', 'Expand all changes', 'Expand all']
  const collapseAll = ['collapse', 'Collapse all changes', 'Collapse all']

  // At the right end of the tabs' row, after Specs and a divider: an `xs` ghost icon button, 24px, as
  // the page's groups button is at the end of the artifacts.
  assert.deepEqual(stripEnd(view, 'tabs'), [33, false, ['Separator', 'changes-toggle']])
  assert.deepEqual([toggle()?.type, toggle()?.props.size, toggle()?.props.variant], ['IconButton', 'xs', 'ghost'])

  // The list opens in the middle mode: only the first incomplete change's details show, passing over
  // a change without tasks and a finished one. The next press shows every change's, the one after
  // hides them all, and the next shows the first incomplete change's alone again.
  assert.deepEqual([shown(), describe()], [['add-data-worker'], expandAll])
  // (The person collapses its first incomplete group and opens another.)
  await pressChevron(view, 'add-data-worker', 2)
  await pressChevron(view, 'add-data-worker', 1)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1])
  await press()
  assert.deepEqual(
    [shown(), describe()],
    [['add-view-switcher', 'all-done', 'add-data-worker', 'update-readme'], collapseAll]
  )
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1], 'showing all leaves the groups as they were')
  await press()
  assert.deepEqual([shown(), describe()], [[], expandFirst])
  await press()
  assert.deepEqual([shown(), describe()], [['add-data-worker'], expandAll])
  // In them, the first incomplete group alone opens, as the change's groups button would open it:
  // the work to do next, as the list first showed it.
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }), 'with its tasks')

  // The mode follows the changes' own details buttons: with the first incomplete change's details
  // hidden, the button shows them and hides the others'; with them shown, it shows them all.
  await pressDetails(view, 'add-data-worker')
  await pressDetails(view, 'update-readme')
  assert.deepEqual(
    [shown(), describe()],
    [['update-readme'], expandFirst],
    "the first incomplete change's details are hidden"
  )
  await press()
  assert.deepEqual(shown(), ['add-data-worker'], "the others' hide")
  await pressDetails(view, 'all-done')
  assert.deepEqual(describe(), expandAll)
  for (const item of ['add-view-switcher', 'update-readme']) await pressDetails(view, item)
  assert.deepEqual(describe(), collapseAll, "every change's shown by hand")
  await press()

  // With every task checked, or none to check, no change is incomplete: from hidden, all shown, then
  // hidden.
  await reload(view, [change('all-done', [group('1. One', task('1.1', true))]), change('add-view-switcher')])
  assert.deepEqual([shown(), describe()], [[], expandAll])
  await press()
  assert.deepEqual([shown(), describe()], [['all-done', 'add-view-switcher'], collapseAll])
  await press()
  assert.deepEqual(shown(), [])

  // With one change, showing the first incomplete change's details shows them all. Its details stay
  // hidden, as the last press left them.
  await reload(view, [worker()])
  assert.deepEqual([shown(), describe()], [[], expandAll])
  await press()
  assert.deepEqual([shown(), describe()], [['add-data-worker'], collapseAll])

  // Only with changes to show.
  await reload(view, [])
  assert.equal(toggle(), null)
  await done(view)
})

/** A row's texts, the count's left out, as [text, size, muted, whether it shortens to fit]. */
const rowTexts = (view: TestPanel, key: string) =>
  view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes(`/changes-row-${key}/`) && !item.path.includes('/changes-count-'))
    .map((item) => [item.text, item.props.size, item.props.muted ?? false, item.props.truncate ?? false])

// The archived changes, which Archived lists.

test("draws an archived change's row as an active one's, with its date muted before the name", async () => {
  const fifteen = group('1. Work', ...Array.from({ length: 15 }, (_, n) => task(`1.${n + 1}`, true)))
  const view = await mountWith(
    [change('tidy-up', [fifteen])],
    [archived('2026-12-17-show-actual-changes', [fifteen]), archived('old-experiment')]
  )
  /**
   * Checks what is the same in either list: a row's count and its line, then the buttons at its two
   * ends, with the name and count's box, growing from zero width, and 2px of space between them.
   */
  const checkForm = (item: string) => {
    assert.deepEqual(count(view, `changes-count-${item}`), [
      ['Box', undefined, undefined, false],
      ['15', 'xs', 'success'],
    ])
    assert.deepEqual(countLine(view, `changes-count-${item}`), [24, bar(100, 15, 15)])
    const row = nodes(view).find((node) => node.key === `changes-row-${item}`)
    assert.deepEqual(
      boxes(row?.children).map((child) => child.key ?? [child.type, child.props?.width]),
      [`changes-details-${item}`, ['Box', 0], ['Box', 2], `changes-open-${item}`]
    )
  }
  assert.deepEqual(rowTexts(view, 'tidy-up'), [['tidy-up', 'xs', false, true]])
  checkForm('tidy-up')

  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-show-actual-changes'
  assert.equal(text(view, `changes-row-${key}`), '2026-12-17 show-actual-changes 15')
  assert.deepEqual(rowTexts(view, key), [
    ['2026-12-17', 'xs', true, false],
    ['show-actual-changes', 'xs', false, true],
  ])
  checkForm(key)
  // "The details button's name": the whole folder name, so it tells two dates of one name apart.
  const details = view.find({ testId: `changes-details-${key}` })
  assert.deepEqual(
    [details?.label, details?.props.tooltip],
    ['Show details for 2026-12-17-show-actual-changes', 'Expand']
  )
  // "A folder without a date": its name alone.
  assert.equal(text(view, 'changes-row-archive/old-experiment'), 'old-experiment')
  assert.deepEqual(rowTexts(view, 'archive/old-experiment'), [['old-experiment', 'xs', false, true]])
  await done(view)
})

test("opens a change's page from the button at its row's end, active or archived, and leaves its details as they were", async () => {
  const view = await mountWith(
    [worker(), change('add-view-switcher')],
    [archived('2026-12-17-tidy-up', [group('1. Work', task('1.1', true))]), archived('old-experiment')]
  )
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /** Checks the button that ends the row of the change keyed `key`, opens its page, titled `title`, with it alone, and goes back. */
  const checkOpen = async (key: string, title: string) => {
    const [before, button] = [[tabs(view), shownDetails(view)], view.find({ testId: `changes-open-${key}` })]
    // It is named after the change's whole folder, as the details button is.
    assert.deepEqual(
      [
        button?.type,
        button?.label,
        button?.props.tooltip,
        button?.props.icon,
        button?.props.size,
        button?.props.variant,
      ],
      ['IconButton', `Open ${key.replace('archive/', '')}`, 'Open', 'open-external', 'xs', 'ghost']
    )
    await openPage(view, key)
    assert.equal(text(view, 'change-page-title'), title)
    assert.equal(view.find({ testId: 'change-page-opened' }), null, 'no artifact opens')
    await goBack(view)
    assert.deepEqual([tabs(view), shownDetails(view)], before)
  }
  // With or without tasks, and whether a change's details show or not.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await checkOpen('add-data-worker', 'add-data-worker')
  await checkOpen('add-view-switcher', 'add-view-switcher')
  await showTab(view, 'archived')
  await checkOpen('archive/2026-12-17-tidy-up', 'tidy-up')
  await checkOpen('archive/old-experiment', 'old-experiment')
  await pressDetails(view, 'archive/2026-12-17-tidy-up')
  assert.deepEqual(shownDetails(view), ['archive/2026-12-17-tidy-up'])
  await checkOpen('archive/2026-12-17-tidy-up', 'tidy-up')
  await done(view)
})

test("keeps a change's groups' counts under its own, which its open button moves in from the right edge", async () => {
  const { taskGroups } = worker()
  const view = await mountWith([worker()], [archived('2026-12-17-load-changes', [...taskGroups])])
  /** What follows the count in a row, up to the right edge: a button by its key, and an empty box by its width. */
  const afterCount = (key: string) => {
    const row = boxes(nodes(view).find((node) => node.key === key)?.children)
    const holdsCount = (node: TreeSnapshot): boolean =>
      (node.key ?? '').includes('-count-') || boxes(node.children).some(holdsCount)
    return row
      .slice(row.findIndex(holdsCount) + 1)
      .map((node) => node.key ?? [node.props?.width, node.props?.shrink, boxes(node.children).length])
  }
  const checkCounts = async (key: string) => {
    await showDetails(view, key)
    // 2px of space, then an `xs` icon button, 24px wide: each group leaves as much room, 26px.
    assert.deepEqual(afterCount(`changes-row-${key}`), [[2, false, 0], `changes-open-${key}`])
    for (const n of [1, 2, 3]) assert.deepEqual(afterCount(`changes-group-${key}:${n}`), [[26, false, 0]])
    // On its page, where its own count isn't drawn, they end at the edge.
    await openPage(view, key)
    assert.deepEqual(afterCount(`change-page-group-${key}:1`), [])
    await goBack(view)
  }
  await checkCounts('add-data-worker')
  await showTab(view, 'archived')
  await checkCounts('archive/2026-12-17-load-changes')
  await done(view)
})

test('shortens a long archived name with an ellipsis, while its date, its count and its button keep their width', async () => {
  const name = '2026-12-17-add-a-change-whose-name-is-far-too-long-for-the-sidebar-to-show-in-full'
  const view = await mountWith([], [archived(name, [group('1. Work', task('1.1', true), task('1.2', false))])])
  await showTab(view, 'archived')
  const row = nodes(view).find((node) => node.key === `changes-row-archive/${name}`)
  const [beforeCount, count] = boxes(boxes(boxes(row?.children)[1]?.children)[0]?.children)
  const [date, rest] = boxes(beforeCount?.children)
  assert.deepEqual([beforeCount?.props?.grow, beforeCount?.props?.width], [true, 0], 'the room the count leaves')
  assert.deepEqual([date?.props?.shrink, boxes(date?.children)[0]?.children], [false, ['2026-12-17']])
  // Orca ends a Text's own words in an ellipsis, but only cuts a Link in it off.
  const words = boxes(rest?.children)[0]
  assert.deepEqual(
    [rest?.props?.grow, rest?.props?.width, words?.type, words?.props?.truncate],
    [true, 0, 'Text', true],
    'the name gives way'
  )
  assert.deepEqual(words?.children, [name.slice('2026-12-17-'.length)])
  assert.deepEqual([count?.key, count?.props?.shrink], [`changes-count-archive/${name}`, false])
  assert.equal(boxes(row?.children).at(-1)?.key, `changes-open-archive/${name}`)
  await done(view)
})

test("shows an archived change's details under its row, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith([worker()], [archived('2026-12-17-load-changes', [...taskGroups])])
  /** The keys of a change's rows in the list, the divider too, with its own key taken out of them. */
  const rowsOf = (item: string) =>
    treeRows(view, 'changes-rows')
      .map((row) => row.key ?? '')
      .filter((rowKey) => rowKey.endsWith(`-${item}`) || rowKey.includes(`-${item}:`))
      .map((rowKey) => rowKey.replace(item, '*'))
  const activeRows = rowsOf('add-data-worker')
  assert.deepEqual(activeRows.slice(0, 4), [
    'changes-row-*',
    'changes-artifacts-*',
    'changes-progress-*',
    'changes-group-*:1',
  ])

  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-load-changes'
  assert.deepEqual(listed(view), [key])
  await pressDetails(view, key)
  assert.deepEqual(rowsOf(key), activeRows, 'the same rows, in the same order')
  assert.deepEqual([rowsOf(key).at(-1), openGroups(view, key)], ['changes-end-*', [2]])
  await pressChevron(view, key, 1)
  await view.press({ testId: `changes-expander-${key}:2:1` })
  assert.deepEqual(openGroups(view, key), [1, 2])
  assert.ok(view.find({ testId: `changes-task-details-${key}:2:1` }))

  // Its own groups and tasks: nothing of the active change's moved. Back among the archived ones, its
  // details are as the person left them.
  await showTab(view, 'active')
  assert.deepEqual([rowsOf('add-data-worker'), openGroups(view, 'add-data-worker')], [activeRows, [2]])
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), null)
  await showTab(view, 'archived')
  assert.deepEqual([shownDetails(view), openGroups(view, key)], [[key], [1, 2]])
  await pressDetails(view, key)
  assert.deepEqual([shownDetails(view), rowsOf(key)], [[], ['changes-row-*']], 'hidden again')
  await done(view)
})

test('keeps an active and an archived change in folders of the same name apart', async () => {
  const name = '2026-12-17-tidy-up'
  const twoGroups = () => [group('1. One', task('1.1', false)), group('2. Two', task('2.1', false))]
  const view = await mountWith([change(name, twoGroups())], [archived(name, twoGroups())])
  await hideDetails(view, name)
  await showTab(view, 'archived')
  assert.deepEqual([listed(view), shownDetails(view)], [[`archive/${name}`], []])
  await pressDetails(view, `archive/${name}`)
  await pressChevron(view, `archive/${name}`, 1)
  assert.deepEqual([shownDetails(view), openGroups(view, `archive/${name}`)], [[`archive/${name}`], []])
  await showTab(view, 'active')
  assert.deepEqual([listed(view), shownDetails(view)], [[name], []], "the active one's stay hidden")
  // Nor do they share their groups.
  await pressDetails(view, name)
  assert.deepEqual(openGroups(view, name), [1])
  await done(view)
})

test('reports the artifact opened last under the list its change is in, and not under the other one', async () => {
  const view = await mountWith([worker()], sixArchived())
  const opened = () => text(view, 'changes-opened')
  await view.press({ testId: 'changes-artifact-add-data-worker:design' })
  assert.equal(opened(), 'Opened: add-data-worker/design')
  await showTab(view, 'archived')
  assert.equal(opened(), undefined, 'nothing of the active changes under the archived ones')
  await pressDetails(view, 'archive/2026-12-17-f')
  await view.press({ testId: 'changes-artifact-archive/2026-12-17-f:design' })
  assert.equal(opened(), 'Opened: archive/2026-12-17-f/design')
  await showTab(view, 'active')
  assert.equal(opened(), undefined, 'nor the other way round')
  await done(view)
})

test("keeps archived changes' details hidden until the person shows them, unchecked tasks or not", async () => {
  const tried = () =>
    archived('2026-12-09-try-html-panel', [group('1. Trial', task('1.1', true), task('1.2', true), task('1.3', false))])
  const finished = change('all-done', [group('1. One', task('1.1', true))])
  const view = await mountWith([finished], [tried()])
  await showTab(view, 'archived')
  assert.equal(text(view, 'changes-row-archive/2026-12-09-try-html-panel'), '2026-12-09 try-html-panel 2/3')
  assert.deepEqual(shownDetails(view), [], 'no active change has an unchecked task, and the archived one stays closed')
  await reload(view, [], [tried()])
  assert.deepEqual(shownDetails(view), [], 'nor as the only change listed')
  await pressDetails(view, 'archive/2026-12-09-try-html-panel')
  await reload(view, [finished], [tried()])
  assert.deepEqual(shownDetails(view), ['archive/2026-12-09-try-html-panel'], 'shown, they stay shown across a reload')
  await done(view)
})

/** Mounts a list of archived changes by itself, as the panel draws it once it reads a worktree's archive. */
function mountArchive(changes: Change[], older: number): Promise<TestPanel> {
  const state = changeListState()
  return mount(() =>
    changeList({
      id: 'changes',
      changes,
      archived: true,
      older,
      state,
      onOpen: () => {},
      empty: {
        icon: 'package',
        title: 'No archived changes',
        description: 'Changes you archive will show up here.',
        button: 'Active changes',
        onPress: () => {},
      },
    })
  )
}

const listRows = (view: TestPanel) =>
  boxes(nodes(view).find((node) => node.key === 'changes-rows')?.children).map((row) => row.key)

test('counts the older archived changes it leaves out in a line under the others', async () => {
  const two = sixArchived().slice(0, 2)
  const rows = two.map((item) => `changes-row-archive/${item.name}`)
  const many = await mountArchive(two, 12)
  assert.deepEqual(listRows(many), [...rows, 'changes-older'])
  assert.equal(text(many, 'changes-older'), "12 older archived changes aren't shown.")
  const words = many.findAll({ type: 'Text' }).find((item) => item.path.includes('/changes-older/'))
  assert.deepEqual([words?.props.size, words?.props.muted], ['xs', true])
  await done(many)
  const one = await mountArchive(two, 1)
  assert.equal(text(one, 'changes-older'), "1 older archived change isn't shown.")
  await done(one)
  const none = await mountArchive(two, 0)
  assert.deepEqual(listRows(none), rows)
  await done(none)
  // Even the newest may be too large to read: there are archived changes, only none to show.
  const tooLarge = await mountArchive([], 3)
  assert.deepEqual([listRows(tooLarge), emptyState(tooLarge)], [['changes-older'], null])
  await done(tooLarge)
})

test("lists 100 archived changes the size of this repository's, with room to open some, without Orca refusing the layout", async () => {
  const groups = ['1. One', '2. Two', '3. Three', '4. Four'].map((title, n) =>
    group(title, ...[1, 2, 3].map((i) => task(`${n + 1}.${i}`, true)))
  )
  const hundred = Array.from({ length: 100 }, (_, i) =>
    archived(`2026-12-17-change-${String(i).padStart(3, '0')}`, groups)
  )
  const view = await mountWith([worker(), change('update-readme')], hundred)
  await showTab(view, 'archived')
  // Orca refuses a layout past 5,000 elements, which `view.errors` would report, and keeps the last.
  assert.deepEqual([listed(view).length, view.errors], [100, []])
  for (const { name } of hundred.slice(0, 10)) await pressDetails(view, `archive/${name}`)
  assert.equal(shownDetails(view).length, 10)
  await done(view)
})

/** How many elements and texts are drawn, as Orca counts them. */
const layoutSize = (view: TestPanel) =>
  nodes(view).reduce(
    (sum, node) => sum + 1 + (node.children ?? []).filter((child) => typeof child === 'string').length,
    0
  )

/** How many elements and texts `node` and all it holds count for, as `layoutSize` counts them. */
const sizeOf = (node: TreeSnapshot): number =>
  1
  + (node.children ?? []).filter((child) => typeof child === 'string').length
  + boxes(node.children).reduce((sum, child) => sum + sizeOf(child), 0)

test('expands only the first changes that fit in what Orca accepts, and says how many', async () => {
  /** `count` groups of `tasks` tasks, all checked or, with `open`, all but the first, so its group starts open. */
  const groups = (count: number, tasks: number, open = false) =>
    Array.from({ length: count }, (_, n) =>
      group(
        `${n + 1}. Group`,
        ...Array.from({ length: tasks }, (_, i) => task(`${n + 1}.${i + 1}`, !open || n + i > 0))
      )
    )
  /** 100 changes like `item`, archived or active, on their tab. */
  const mountHundred = async (item: Change) => {
    const hundred = Array.from({ length: 100 }, (_, i) => ({
      ...item,
      name: `2026-12-17-change-${String(i).padStart(3, '0')}`,
    }))
    const view = await (item.archived ? mountWith([], hundred) : mountWith(hundred))
    // The Active tab shows already: a press on it would step it to its next state.
    if (item.archived) await showTab(view, 'archived')
    return { view, keys: hundred.map(({ name }) => (item.archived ? `archive/${name}` : name)) }
  }
  const button = (view: TestPanel) => view.find({ testId: 'changes-toggle' })
  const press = (view: TestPanel) => view.press({ testId: 'changes-toggle' })
  /** The changes whose details show, by their rows' chevrons, as one without artifacts has no strip to go by. */
  const expanded = (view: TestPanel) =>
    view
      .findAll({ type: 'IconButton' })
      .filter((item) => item.key?.startsWith('changes-details-') && item.props.icon === 'expand')
      .map((item) => item.key?.slice('changes-details-'.length))
  /** Presses the button, which expands the first changes, and gives how many it said it would. */
  const expandFirst = async (view: TestPanel, keys: string[]) => {
    const count = Number(/^Expand first (\d+)$/.exec(String(button(view)?.props.tooltip))?.[1])
    assert.equal(button(view)?.label, `Expand the first ${count} changes`)
    await press(view)
    assert.deepEqual([expanded(view), view.errors], [keys.slice(0, count), []])
    assert.equal(button(view)?.props.tooltip, 'Collapse all')
    // Orca accepts 5,000: 500 are left for what the person opens next, and few of the others go unused.
    assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 3500, `${layoutSize(view)} for ${count} changes`)
    return count
  }

  const many = archived('', groups(8, 3))
  for (const item of [
    many,
    archived('', groups(1, 12, true)),
    archived(''),
    { ...archived('', groups(2, 2)), artifacts: [] },
  ]) {
    const { view, keys } = await mountHundred(item)
    await expandFirst(view, keys)
    await press(view)
    assert.deepEqual(expanded(view), [], 'then none')
    await done(view)
  }

  // Opening every group of one of them still works, and the next press still hides them all.
  const { view, keys } = await mountHundred(many)
  const count = await expandFirst(view, keys)
  await view.press({ testId: `changes-groups-${keys[0]}` })
  assert.deepEqual([openGroups(view, keys[0]).length, expanded(view).length, view.errors], [8, count, []])
  await press(view)
  assert.deepEqual(expanded(view), [])
  await done(view)

  // As many active changes: the first incomplete one's, then the first ones that fit, then none.
  const active = await mountHundred(change('', groups(8, 3, true)))
  assert.deepEqual(expanded(active.view), [active.keys[0]])
  await expandFirst(active.view, active.keys)
  await press(active.view)
  assert.deepEqual([expanded(active.view), button(active.view)?.props.tooltip], [[], 'Expand first incomplete'])
  await done(active.view)

  // A change too large on its own still counts as one to expand, not as one already shown.
  const giant = await mountWith(
    [],
    [archived('2026-12-17-giant', groups(300, 1)), archived('2026-12-16-small', groups(1, 1))]
  )
  await showTab(giant, 'archived')
  assert.equal(button(giant)?.props.tooltip, 'Expand first 1')
  await done(giant)
})

test('draws `openBranchNodes` layout nodes for each open change or group beyond its rows, as the changes button counts them', async () => {
  // The current change shows its details, and in them its current group, the second, its tasks.
  const view = await mountWith([worker()])
  const key = 'changes-children-add-data-worker'
  const box = nodes(view).find((node) => node.key === key)
  if (!box) throw new Error(`nothing is keyed ${key}`)
  const rows = treeRows(view, key)
  assert.equal(rows.length, 7, "the strip, the progress row, the three groups and the open group's two tasks")
  // All else under the change's row: the boxes and the lines of two guides, the change's and its group's.
  assert.equal(sizeOf(box) - rows.reduce((sum, row) => sum + sizeOf(row), 0), 2 * openBranchNodes)
  await done(view)
})

test("steps the listed changes' details alone from the changes button, and on Archived goes from all to none", async () => {
  const oneTask = (done: boolean) => [group('1. Work', task('1.1', done))]
  const active = [change('all-done', oneTask(true)), change('next-up', oneTask(false)), change('later', oneTask(false))]
  const archive = [...sixArchived(), archived('2026-12-13-given-up', oneTask(false))]
  const view = await mountWith(active, archive)
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const newest = 'archive/2026-12-17-f'
  await showTab(view, 'archived')
  await pressDetails(view, newest)
  await showTab(view, 'active')
  // The active changes open on the first incomplete one's details. Each press steps them on, whatever
  // shows among the archived ones, which stay as the person left them.
  assert.deepEqual(shownDetails(view), ['next-up'])
  for (const shown of [['all-done', 'next-up', 'later'], [], ['next-up']]) {
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual(shownDetails(view), shown)
    await showTab(view, 'archived')
    assert.deepEqual(shownDetails(view), [newest])
    await showTab(view, 'active')
  }
  // On Archived it steps the archived ones. None of them is the one to do next, even with an
  // unchecked task, so it shows them all, then none.
  await showTab(view, 'archived')
  const all = archive.map(({ name }) => `archive/${name}`)
  for (const [tooltip, shown] of [
    ['Expand all', all],
    ['Collapse all', []],
    ['Expand all', all],
  ] as const) {
    assert.equal(view.find({ testId: 'changes-toggle' })?.props.tooltip, tooltip)
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual(shownDetails(view), shown)
  }
  await showTab(view, 'active')
  assert.deepEqual(shownDetails(view), ['next-up'], "the active ones' are as they were")
  await done(view)
})

// The guides under open chevrons (see `treeNode`), one test for each scenario of the change-list
// spec's "Guides under open chevrons" and "Guides take no room". Tests see props, not layout: each
// reads the boxes that place a line and the rows beside it, and shots check the drawing.

test('guides, an open change: a line under its details button runs along its details and ends before the divider', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group('1. Worker entry', task('1.1', true), task('1.2', true)),
      group('2. Load changes', task('2.1', false), task('2.2', false)),
    ]),
  ])
  // The current change shows its details, and in them its current group, the second, is open. Its
  // line is 12px in, under the middle of the 24px details button, along all its details.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker'), [
    12,
    [
      'changes-artifacts-add-data-worker',
      'changes-progress-add-data-worker',
      'changes-group-add-data-worker:1',
      'changes-group-add-data-worker:2',
      'changes-task-add-data-worker:2:1',
      'changes-task-add-data-worker:2:2',
    ],
  ])
  // Its box comes right under the change's row, and the divider right after it, outside it.
  assert.deepEqual(around(view, 'changes-children-add-data-worker'), [
    'changes-row-add-data-worker',
    'changes-end-add-data-worker',
  ])
  await done(view)
})

test("guides, an open group: a second line runs under the group's chevron along its tasks", async () => {
  const view = await mountWith([worker()])
  // Group 2 holds the first unchecked task, so it is open. Its chevron's button starts 14px in, so
  // its line is 26px in, under the middle of it.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker:2'), [
    26,
    ['changes-task-add-data-worker:2:1', 'changes-task-add-data-worker:2:2'],
  ])
  assert.deepEqual(around(view, 'changes-children-add-data-worker:2'), [
    'changes-group-add-data-worker:2',
    'changes-group-add-data-worker:3',
  ])
  assert.deepEqual(guideKeys(view), ['changes-guide-add-data-worker', 'changes-guide-add-data-worker:2'])
  await done(view)
})

test("guides, a task's details: the group's line runs past them, and none runs under the task's expander", async () => {
  const view = await mountWith([worker()])
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(guide(view, 'changes', 'add-data-worker:2')?.[1], [
    'changes-task-add-data-worker:2:1',
    'changes-task-details-add-data-worker:2:1',
    'changes-task-add-data-worker:2:2',
  ])
  assert.deepEqual(
    guideKeys(view),
    ['changes-guide-add-data-worker', 'changes-guide-add-data-worker:2'],
    "the change's and the group's alone"
  )
  await done(view)
})

test("guides, nothing open: no line under a hidden change's button or a collapsed group's chevron", async () => {
  const view = await mountWith([worker(), { ...worker(), name: 'add-sample-data' }])
  // The current change's details show, the next change's don't; its open group is collapsed.
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual([detailsShown(view, 'add-sample-data'), openGroups(view, 'add-data-worker')], [false, []])
  assert.equal(guide(view, 'changes', 'add-sample-data'), null)
  assert.equal(guide(view, 'changes', 'add-data-worker:2'), null)
  assert.deepEqual(guideKeys(view), ['changes-guide-add-data-worker'], "the open change's alone")
  await done(view)
})

test("guides, several changes open: each change's line runs along its own details and ends before its divider", async () => {
  const view = await mountWith([worker(), { ...worker(4), name: 'add-sample-data' }])
  await showDetails(view, 'add-sample-data')
  const details = (name: string, open: number) => [
    `changes-artifacts-${name}`,
    `changes-progress-${name}`,
    ...[1, 2, 3].flatMap((n) => [
      `changes-group-${name}:${n}`,
      ...(n === open ? [1, 2].map((i) => `changes-task-${name}:${n}:${i}`) : []),
    ]),
  ]
  // Each opens on its current group: the second of the first, the third of the other.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker'), [12, details('add-data-worker', 2)])
  assert.deepEqual(guide(view, 'changes', 'add-sample-data'), [12, details('add-sample-data', 3)])
  for (const name of ['add-data-worker', 'add-sample-data']) {
    assert.deepEqual(around(view, `changes-children-${name}`), [`changes-row-${name}`, `changes-end-${name}`])
  }
  await done(view)
})

test('guides, a change without tasks: its line runs past its artifact strip to the end of "No tasks yet."', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await showDetails(view, 'add-view-switcher')
  assert.deepEqual(guide(view, 'changes', 'add-view-switcher'), [
    12,
    ['changes-artifacts-add-view-switcher', 'changes-no-tasks-add-view-switcher'],
  ])
  assert.deepEqual(around(view, 'changes-children-add-view-switcher'), [
    'changes-row-add-view-switcher',
    'changes-end-add-view-switcher',
  ])
  await done(view)
})

test("guides, an archived change: a line runs under its details button along its details, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith([worker()], [archived('2026-12-17-load-changes', [...taskGroups])])
  /** The guide under a change's details button, the change's key in its rows' keys taken out. */
  const guideOf = (key: string) => {
    const [line, rows] = guide(view, 'changes', key) ?? [null, []]
    return [line, rows.map((row) => row.replace(key, '*'))]
  }
  const active = guideOf('add-data-worker')
  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-load-changes'
  await pressDetails(view, key)
  assert.deepEqual(guideOf(key), active)
  assert.deepEqual(around(view, `changes-children-${key}`), [`changes-row-${key}`, `changes-end-${key}`])
  await done(view)
})

test("guides, under the dashboard's first line: the change's line is in that line's column", async () => {
  const view = await mountWith([worker()])
  const first = nodes(view).find((node) => node.key?.startsWith('changes-dashboard-line-'))?.key ?? ''
  assert.equal(startOf(view, first), 12, "the dashboard's first line, half a slot in")
  assert.equal(guide(view, 'changes', 'add-data-worker')?.[0], startOf(view, first))
  await done(view)
})

test('guides, beside the rows: every row keeps its place, right of the lines, each mark under its title', async () => {
  const view = await mountWith([worker()])
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  const [changeLine = 0] = guide(view, 'changes', 'add-data-worker') ?? []
  const [groupLine = 0] = guide(view, 'changes', 'add-data-worker:2') ?? []
  const starts = (keys: string[]) => keys.map((key) => startOf(view, `changes-${key}`))
  // Where they start without the guides, past the change's 1px line: the strip and the progress row
  // under the change's name, the chevrons 10px before it, and the marks.
  const besideChange = [
    'artifacts-add-data-worker',
    'progress-add-data-worker',
    ...[1, 2, 3].map((n) => `group-add-data-worker:${n}`),
    'task-add-data-worker:2:1',
    'task-add-data-worker:2:2',
  ]
  assert.deepEqual(starts(besideChange), [24, 24, 14, 14, 14, 37, 37])
  assert.ok(Math.min(...starts(besideChange)) >= changeLine + 1, "right of the change's line")
  // Past the group's line: its tasks' marks and the task's details line, lined up with the number.
  const besideGroup = ['task-add-data-worker:2:1', 'task-details-add-data-worker:2:1', 'task-add-data-worker:2:2']
  assert.deepEqual(starts(besideGroup), [37, 53, 37])
  assert.ok(Math.min(...starts(besideGroup)) >= groupLine + 1, "right of the group's line")
  // Each mark's box starts 1px before the group's title, after the 24px chevron, so the circle's
  // left edge lines up with the title's first letter.
  const title = startOf(view, 'changes-chevron-add-data-worker:2') + 24
  assert.deepEqual(starts(['task-add-data-worker:2:1', 'task-add-data-worker:2:2']), [title - 1, title - 1])
  await done(view)
})
