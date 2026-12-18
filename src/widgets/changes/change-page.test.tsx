import { set } from 'orca'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mount, test } from 'orca/testing'
import { panelData } from '../../entities/change'
import * as panel from '../../panel'
import type { ArtifactStatus, Change, Task, TaskGroup } from '../../shared/openspec'

// A change's page (src/widgets/changes/page-parts.tsx), opened from the Changes view of the mounted panel.

function task(id: string, done: boolean, text = `Task ${id}`): Task {
  return { id, done, text }
}

function group(title: string, ...tasks: Task[]): TaskGroup {
  return { title, tasks }
}

function artifacts({
  proposal,
  specs,
  design,
  tasks,
}: Record<'proposal' | 'specs' | 'design' | 'tasks', ArtifactStatus>) {
  return [
    { id: 'proposal', status: proposal },
    { id: 'specs', status: specs },
    { id: 'design', status: design },
    { id: 'tasks', status: tasks },
  ]
}

/** A change with `groups`, its counts and status worked out as the CLI would. */
function change(name: string, groups: TaskGroup[] = []): Change {
  const tasks = groups.flatMap((item) => item.tasks)
  const completedTasks = tasks.filter((item) => item.done).length
  const totalTasks = tasks.length
  const status = totalTasks === 0 ? 'no-tasks' : completedTasks === totalTasks ? 'complete' : 'in-progress'
  return {
    name,
    completedTasks,
    totalTasks,
    lastModified: new Date().toISOString(),
    status,
    artifacts: artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'ready' }),
    taskGroups: groups,
  }
}

/** An archived change, named as its folder is: usually with its date first. */
function archived(name: string, groups: TaskGroup[] = []): Change {
  return { ...change(name, groups), archived: true }
}

/** A change being applied: group 1 done, group 2 under way, group 3 not started. */
function worker(): Change {
  return change('add-data-worker', [
    group('1. Worker entry', task('1.1', true), task('1.2', true)),
    group('2. Load changes', task('2.1', true), task('2.2', false)),
    group('3. Wire Refresh', task('3.1', false), task('3.2', false)),
  ])
}

/** Mounts the panel and replaces its changes, and its archived ones, as a reload would. */
async function mountWith(changes: Change[], archive: Change[] = []): Promise<TestPanel> {
  const view = await mount(panel)
  await reload(view, changes, archive)
  return view
}

async function reload(view: TestPanel, changes: Change[], archive: Change[] = []): Promise<void> {
  set(panelData, { changes, archive })
  await view.settled()
}

/** Every drawn node, depth first. Unlike find and findAll, the drawn tree also holds layout boxes. */
function nodes(view: TestPanel): TreeSnapshot[] {
  const walk = (node: TreeSnapshot | string | null): TreeSnapshot[] =>
    node === null || typeof node === 'string' ? [] : [node, ...(node.children ?? []).flatMap(walk)]
  return walk(view.tree())
}

/** The boxes among `children`, leaving out strings and empty slots. */
function boxes(children: TreeSnapshot['children']): TreeSnapshot[] {
  return ((children ?? []) as (TreeSnapshot | string | null)[]).filter(
    (child): child is TreeSnapshot => typeof child === 'object' && child !== null
  )
}

/**
 * The keys of the panel root's children: the header, then the title row, the tabs and the body, or the
 * page's title row, its artifacts and its body.
 */
const rootKeys = (view: TestPanel) => boxes(nodes(view)[0]?.children).map((child) => child.key)

/** The keys, in drawing order, of the detail rows keyed under `prefix`, with `prefix` taken off. */
function detailKeys(view: TestPanel, prefix: string): string[] {
  const row = new RegExp(`^${prefix}-(artifacts|progress|group|task|no-tasks)-`)
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => row.test(key))
    .map((key) => key.slice(prefix.length + 1))
}

const text = (view: TestPanel, testId: string) => view.find({ testId })?.text
/** Opens a change's page, by the change's key, from the button at its row's end. */
const openPage = (view: TestPanel, key: string) => view.press({ testId: `changes-open-${key}` })
/** The room kept at the right end of the strip keyed `key`, as [its width, whether it shrinks, what is in it, by key or type]. */
const stripEnd = (view: TestPanel, key: string) => {
  const end = boxes(nodes(view).find((node) => node.key === key)?.children)[2]
  return [end?.props?.width, end?.props?.shrink, boxes(end?.children).map((child) => child.key ?? child.type)]
}

/**
 * Shows a change's details in the list, pressing its details button only while they are hidden:
 * the first incomplete change's show from the start.
 */
async function showDetails(view: TestPanel, name: string) {
  if (view.find({ testId: `changes-details-${name}` })?.label === `Show details for ${name}`) {
    await view.press({ testId: `changes-details-${name}` })
  }
}

async function done(view: TestPanel) {
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
}

// Task 2.1: opening a change's page, its title row and its content.

test("opens a change's page from its row, in place of the list", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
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

test("shows the change's details on its page as the list shows them, with the progress line and the artifacts pinned and without a divider", async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  const inline = detailKeys(view, 'changes')
  const strip = text(view, 'changes-artifacts-add-data-worker')

  await openPage(view, 'add-data-worker')
  const page = detailKeys(view, 'change-page')
  // The list's rows: the artifacts, the progress line, then the groups. On the page the line comes
  // first, in the dashboard.
  const [artifacts, progress, ...groups] = inline
  assert.deepEqual(
    [artifacts, progress, groups[0]],
    ['artifacts-add-data-worker', 'progress-add-data-worker', 'group-add-data-worker:1']
  )
  assert.deepEqual(page, [progress, artifacts, ...groups], 'the same rows')
  assert.equal(text(view, 'change-page-artifacts-add-data-worker'), strip)
  assert.equal(text(view, 'change-page-progress-add-data-worker'), '50%')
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
  // The list ends a change's details with a divider; the page doesn't.
  assert.equal(
    view.findAll({ type: 'Separator' }).filter((item) => item.path.includes('/change-page-body/')).length,
    0,
    'no divider'
  )
  assert.ok(!nodes(view).some((node) => node.key?.startsWith('change-page-end-')))
  await done(view)
})

test("starts the page's details at the left edge, without the list's indent under the name", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // Each detail row starts with its indent: a box as wide as the indent.
  const indents = (prefix: string, name: string) =>
    [`artifacts-${name}`, `progress-${name}`, `group-${name}:1`, `task-${name}:2:1`, `task-details-${name}:2:1`].map(
      (key) => boxes(nodes(view).find((node) => node.key === `${prefix}-${key}`)?.children)[0]?.props?.width ?? null
    )
  await showDetails(view, 'add-data-worker')
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(indents('changes', 'add-data-worker'), [24, 24, 14, 37, 53], 'in the list: under the name')

  // On the page the strip, the progress line and the chevrons start at the edge; the tasks and
  // their details keep their places under the group titles, which follow the chevrons.
  await openPage(view, 'add-data-worker')
  assert.deepEqual(indents('change-page', 'add-data-worker'), [0, 0, 0, 23, 39])
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'add-view-switcher')
  const noTasks = boxes(nodes(view).find((node) => node.key === 'change-page-no-tasks-add-view-switcher')?.children)[0]
  assert.equal(noTasks?.props?.width, 24, '"No tasks yet." where a group title would start')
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
  const name = boxes(nameBox?.children)[0]
  assert.deepEqual(
    [name?.type, name?.props?.size, name?.props?.truncate],
    ['Text', 'md', true],
    'and ends in an ellipsis'
  )
  await done(view)
})

// Task 2.2: every change has a page, one without tasks too.

test('opens the page of a change without tasks, with its artifact strip and "No tasks yet."', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await openPage(view, 'add-view-switcher')
  assert.equal(text(view, 'change-page-title'), 'add-view-switcher')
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
  await openPage(view, 'try-research')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-dashboard', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page').slice(0, 2), ['progress-try-research', 'group-try-research:1'])
  assert.equal(text(view, 'change-page-progress-try-research'), '33%')
  // With no strip to end, its groups button ends the title row.
  const titleRow = () =>
    boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children).map(
      (child) => child.key ?? child.type
    )
  assert.deepEqual(titleRow(), ['Box', 'change-page-groups-try-research'])
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'try-notes')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-dashboard', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page'), ['no-tasks-try-notes'])
  assert.deepEqual(titleRow(), ['Box'], 'no groups, so no button')
  await done(view)
})

// Task 2.3: the back button, and going back to the Changes view.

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

test('starts the title row with a 24px "×" back button, the name right after it in 16px text, lined up with the list\'s', async () => {
  const view = await mountWith([worker()])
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
  // 16px, in a box that grows from zero width too. Nothing follows: the groups button ends the
  // artifacts' row.
  assert.deepEqual(
    titleRow.map((child) => child.type),
    ['Box']
  )
  const [backAndName] = titleRow
  assert.deepEqual([backAndName?.props?.grow, backAndName?.props?.width], [true, 0])
  const [backButton, nameBox] = boxes(backAndName?.children)
  assert.deepEqual(
    [backAndName?.props?.gap, backButton?.key],
    ['none', 'change-page-back'],
    'the name right after the back button'
  )
  assert.deepEqual([nameBox?.props?.grow, nameBox?.props?.width], [true, 0])
  const name = boxes(nameBox?.children)[0]
  assert.deepEqual([name?.type, name?.props?.size, name?.props?.truncate], ['Text', 'md', true])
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
  const gallerySwitch = view.find({ testId: 'gallery-switch' })
  assert.deepEqual(
    [back?.props.size, back?.props.variant],
    [gallerySwitch?.props.size, gallerySwitch?.props.variant],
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
    worker(),
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true)), group('2. Two', task('2.1', true))]),
    change('one-group', [group('1. One', task('1.1', false))]),
  ])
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
  // At the right end of the artifacts' row, after Design and a divider: an `xs` ghost icon button, 24px.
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

  // A change without groups has no groups button, nor a divider, but the artifacts keep their room:
  // the tabs are where every change's are. The title row holds only the back button and the name.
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
  const view = await mountWith([worker(), change('update-readme', [group('1. Docs', task('1.1', false))])])
  // The first incomplete change's details show from the start: the person hides them and shows the
  // other change's.
  await view.press({ testId: 'changes-details-add-data-worker' })
  await view.press({ testId: 'changes-details-update-readme' })
  await openPage(view, 'add-data-worker')

  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(
    rootKeys(view),
    ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body'],
    'the title row, the tabs, the dashboard and the list are back'
  )
  assert.ok(view.find({ testId: 'changes-artifacts-update-readme' }), 'a change whose details showed still shows them')
  assert.equal(
    view.find({ testId: 'changes-artifacts-add-data-worker' }),
    null,
    'and the opened one is as it was, hidden'
  )
  await done(view)
})

test('shares opened and collapsed groups between the page and the list, both ways', async () => {
  const view = await mountWith([worker()])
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

// Task 2.4: the header on a change's page.

test('reads "OpenSpec · Changes" in the header on a change\'s page, "· Changes" muted, thin and spaced', async () => {
  const view = await mountWith([worker()])
  // The title's texts, as [text, size, weight, muted].
  const title = () =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/header/title/'))
      .map((item) => [item.text, item.props.size, item.props.weight, item.props.muted ?? false])
  const headerButtons = () =>
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/header-buttons/'))
      .map((button) => button.label)
  // The list of the sample changes reads "OpenSpec · Sample".
  const sample = [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Sample', 'xs', undefined, true],
  ]
  assert.deepEqual(title(), sample, 'the list: "OpenSpec · Sample"')

  await openPage(view, 'add-data-worker')
  // "·" and "Changes" are texts of their own, muted and in the regular weight, 4px apart.
  assert.deepEqual(title(), [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Changes', 'xs', undefined, true],
  ])
  assert.equal(view.find({ testId: 'title' })?.props.gap, 'sm')
  assert.equal(view.find({ testId: 'title' })?.text, 'OpenSpec · Changes')
  assert.deepEqual(
    headerButtons(),
    ['Show component gallery', "Show this worktree's changes", 'Refresh'],
    'the buttons stay as they are'
  )

  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(title(), sample, 'and "OpenSpec · Sample" again')
  await done(view)
})

// Task 3.1: a change a reload no longer finds.

test('keeps the page with a "No longer active" warning when a reload no longer finds the change', async () => {
  const other = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([worker(), other])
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
  await reload(view, [worker(), other])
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
  const view = await mountWith([worker(), other])
  await openPage(view, 'add-data-worker')
  await reload(view, [other])
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body'])
  assert.equal(view.find({ testId: 'changes-row-add-data-worker' }), null, 'no row for it')
  assert.ok(view.find({ testId: 'changes-row-update-readme' }))
  await done(view)
})

// An archived change's page.

/** Shows the archived changes and opens the page of the one in the folder `name`. */
async function openArchived(view: TestPanel, name: string) {
  await view.press({ testId: 'tab-archived' })
  await openPage(view, `archive/${name}`)
}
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
    [worker()],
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
  assert.equal(text(view, `change-page-progress-archive/${name}`), '100%')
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

/** Opens the page of the change keyed `key`, reads its dashboard, the progress line's percentage last, and goes back to the list. */
async function readDashboard(view: TestPanel, key: string) {
  await openPage(view, key)
  const shown = text(view, 'change-page-dashboard')
  await view.press({ testId: 'change-page-back' })
  return shown
}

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

test("shows an archived change's date, number of tasks, status and progress in its dashboard", async () => {
  const year = new Date().getFullYear()
  const view = await mountWith(
    [],
    [
      archived(`${year}-12-17-show-actual-changes`, [
        group('1. Scan', task('1.1', true)),
        group('2. Panel', task('2.1', true)),
      ]),
      archived(`${year}-03-09-try-html-panel`, [
        group('1. Trial', task('1.1', true), task('1.2', false), task('1.3', false)),
      ]),
      archived('2019-01-01-note-panel-limits'),
      archived(`${year}-13-01-slip-of-the-pen`),
      archived('old-experiment', [group('1. Trial', task('1.1', false))]),
    ]
  )
  await view.press({ testId: 'tab-archived' })
  const dashboard = (name: string) => readDashboard(view, `archive/${name}`)
  // The date as Orca writes its own, without the year while it is the current one.
  assert.equal(await dashboard(`${year}-12-17-show-actual-changes`), 'Archived Dec 17 Tasks 2 Status Done 100%')
  // Archived with tasks left: the number says how many were done, as in the change's row in the list,
  // and the status that the work stopped part way, not that it goes on.
  assert.equal(await dashboard(`${year}-03-09-try-html-panel`), 'Archived Mar 9 Tasks 1/3 Status Partial 33%')
  assert.equal(await dashboard('2019-01-01-note-panel-limits'), 'Archived Jan 1, 2019 Tasks 0 Status No tasks')
  // A folder named by hand may have a date that isn't one, shown as it is, or none.
  assert.equal(await dashboard(`${year}-13-01-slip-of-the-pen`), `Archived ${year}-13-01 Tasks 0 Status No tasks`)
  assert.equal(await dashboard('old-experiment'), 'Archived Unknown Tasks 0/1 Status Partial 0%')
  await done(view)
})

test('draws the dashboard as a row of cells with lines between them, each a small muted heading over a larger value, then the progress line', async () => {
  const name = '2026-12-17-show-actual-changes'
  const active = worker()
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
  assert.equal(text(view, `change-page-group-${name}:1`), '1. Still to do 0/1')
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
