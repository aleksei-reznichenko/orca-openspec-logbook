import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import type { ArtifactStatus, Change, Task, TaskGroup } from './changes'
import * as panel from './panel'
import { panelData } from './panel'

// A change's page (src/change-page.tsx), opened from the Changes view of the mounted panel.

function task(id: string, done: boolean, text = `Task ${id}`): Task {
  return { id, done, text }
}

function group(title: string, ...tasks: Task[]): TaskGroup {
  return { title, tasks }
}

function artifacts(proposal: ArtifactStatus, specs: ArtifactStatus, design: ArtifactStatus, tasks: ArtifactStatus) {
  return [
    { id: 'proposal', status: proposal },
    { id: 'specs', status: specs },
    { id: 'design', status: design },
    { id: 'tasks', status: tasks }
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
    artifacts: artifacts('done', 'done', 'done', 'ready'),
    taskGroups: groups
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
    group('3. Wire Refresh', task('3.1', false), task('3.2', false))
  ])
}

/** Mounts the panel and replaces its changes, and its archived ones, as a reload would. */
async function mountWith(changes: Change[], archive: Change[] = []): Promise<TestPanel> {
  const view = await mount(panel)
  await reload(view, changes, archive)
  return view
}

async function reload(view: TestPanel, changes: Change[], archive: Change[] = []): Promise<void> {
  set(panelData, { changes, archive, specs: [] })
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
 * The keys of the panel root's children: the header, then the views row and the body, or the page's
 * title row, its artifacts and its body.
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
const openPage = (view: TestPanel, name: string) => view.press({ testId: `changes-link-${name}` })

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

test("opens a change's page from its name, in place of the views and the list", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // The sample changes' title row, then the views and the list.
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'top-views', 'body'])

  await openPage(view, 'add-data-worker')
  // The page in the place of the views row and the list, in the main layout's order: under the
  // header, the title row, then the artifacts, pinned as the views are, then the body, 4px apart.
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-artifacts-add-data-worker', 'change-page-body'])
  assert.equal(nodes(view)[0]?.props?.gap, 'sm')
  const body = nodes(view).find((node) => node.key === 'change-page-body')
  assert.deepEqual([body?.props?.grow, body?.props?.scroll], [true, 'y'], 'the body takes the rest of the height and scrolls')
  assert.equal(view.find({ testId: 'top-views' }), null, 'no views row')
  assert.equal(view.find({ testId: 'changes-list' }), null, 'no list')
  assert.ok(view.find({ testId: 'change-page-back' }), 'a back button')
  assert.equal(text(view, 'change-page-title'), 'add-data-worker', 'then the name alone: no "2/11" count')
  assert.equal(view.find({ testId: 'change-page-body' })?.props.scroll, 'y', 'the content scrolls')
  await done(view)
})

test("shows the change's details on its page as the list shows them, with the artifacts pinned and without a divider", async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  const inline = detailKeys(view, 'changes')
  const strip = text(view, 'changes-artifacts-add-data-worker')

  await openPage(view, 'add-data-worker')
  const page = detailKeys(view, 'change-page')
  // The list's rows, in the same order: the artifacts, the progress line, then the groups.
  assert.deepEqual(page, inline, 'the same rows, in the same order')
  assert.deepEqual(page.slice(0, 3), ['artifacts-add-data-worker', 'progress-add-data-worker', 'group-add-data-worker:1'])
  assert.equal(text(view, 'change-page-artifacts-add-data-worker'), strip)
  assert.equal(text(view, 'change-page-progress-add-data-worker'), '3/6 · 50%')
  assert.ok(page.includes('task-add-data-worker:2:1'), 'the current group open')
  assert.ok(!page.some((key) => key.startsWith('task-add-data-worker:1:') || key.startsWith('task-add-data-worker:3:')), 'the others collapsed')
  // The artifacts stay under the title, as the views do on the main layout; the rest scrolls, from
  // the progress line on.
  const inBody = (key: string) => view.find({ testId: `change-page-${key}` })?.path.includes('/change-page-body/')
  assert.deepEqual([inBody('artifacts-add-data-worker'), inBody('progress-add-data-worker')], [false, true])
  // The list ends a change's details with a divider; the page doesn't.
  assert.equal(view.findAll({ type: 'Separator' }).filter((item) => item.path.includes('/change-page-body/')).length, 0, 'no divider')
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
  assert.deepEqual([nameBox?.type, nameBox?.props?.grow, nameBox?.props?.width], ['Box', true, 0], 'it takes what room is left')
  const name = boxes(nameBox?.children)[0]
  assert.deepEqual([name?.type, name?.props?.size, name?.props?.truncate], ['Text', 'md', true], 'and ends in an ellipsis')
  await done(view)
})

// Task 2.2: every name opens its page, a change without tasks' too.

test('opens the page of a change without tasks, with its artifact strip and "No tasks yet."', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await openPage(view, 'add-view-switcher')
  assert.equal(text(view, 'change-page-title'), 'add-view-switcher')
  assert.deepEqual(detailKeys(view, 'change-page'), ['artifacts-add-view-switcher', 'no-tasks-add-view-switcher'])
  assert.equal(text(view, 'change-page-no-tasks-add-view-switcher'), 'No tasks yet.')
  await done(view)
})

test('opens the page of a change without artifacts with no strip under the title row', async () => {
  const research = change('try-research', [group('Tasks', task('1', true), task('2', false), task('3', false))])
  const view = await mountWith([{ ...research, artifacts: [] }, { ...change('try-notes'), artifacts: [] }])
  await openPage(view, 'try-research')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page').slice(0, 2), ['progress-try-research', 'group-try-research:1'])
  assert.equal(text(view, 'change-page-progress-try-research'), '1/3 · 33%')
  await view.press({ testId: 'change-page-back' })
  await openPage(view, 'try-notes')
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-body'])
  assert.deepEqual(detailKeys(view, 'change-page'), ['no-tasks-try-notes'])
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

test('starts the title row with a 24px "×" back button, the name right after it in 16px text, lined up with the list\'s, and ends it with the groups button', async () => {
  const view = await mountWith([worker()])
  /** A row's start as [its gap, its children's types, its first child's size]. */
  const start = (row: TreeSnapshot | undefined) => {
    const children = boxes(row?.children)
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
  // 16px, in a box that grows from zero width too; then, 4px on and at the right end, the groups
  // button. No divider: no button sits next to another.
  assert.deepEqual(titleRow.map((child) => child.type), ['Box', 'IconButton'])
  assert.deepEqual([title?.props?.gap, titleRow[1]?.key], ['sm', 'change-page-groups-add-data-worker'], 'the groups button 4px from the name')
  const [backAndName] = titleRow
  assert.deepEqual([backAndName?.props?.grow, backAndName?.props?.width], [true, 0])
  const [backButton, nameBox] = boxes(backAndName?.children)
  assert.deepEqual([backAndName?.props?.gap, backButton?.key], ['none', 'change-page-back'], 'the name right after the back button')
  assert.deepEqual([nameBox?.props?.grow, nameBox?.props?.width], [true, 0])
  const name = boxes(nameBox?.children)[0]
  assert.deepEqual([name?.type, name?.props?.size, name?.props?.truncate], ['Text', 'md', true])
  // So the name starts 24px in, as the list's names do: in both rows an `xs` icon button comes
  // first, with no gap before the name's box, and no box on the way down pads them from the left edge.
  assert.deepEqual(start(backAndName), ['none', ['IconButton', 'Box'], 'xs'])
  assert.deepEqual(start(backAndName), listRow, "as in the change's row in the list")
  assert.deepEqual([padding('change-page-title'), listPadding], [[], []])
  assert.equal(view.findAll({ type: 'Separator' }).filter((item) => item.path.includes('/change-page-title/')).length, 0, 'no divider')
  const gallerySwitch = view.find({ testId: 'gallery-switch' })
  assert.deepEqual([back?.props.size, back?.props.variant], [gallerySwitch?.props.size, gallerySwitch?.props.variant], 'as the header\'s buttons')
  // The title row is no part of what scrolls: it stays put above the page's body.
  assert.deepEqual(ancestors(view, 'change-page-title').filter((node) => node.props?.scroll !== undefined), [])
  assert.ok(view.find({ testId: 'change-page-title' }) && !view.find({ testId: 'change-page-title' })?.path.includes('/change-page-body/'))
  await done(view)
})

test('steps the groups from the title row: collapsed, then the first incomplete one open, then all open, then collapsed', async () => {
  const view = await mountWith([
    worker(),
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true)), group('2. Two', task('2.1', true))]),
    change('one-group', [group('1. One', task('1.1', false))])
  ])
  const toggle = (name: string) => view.find({ testId: `change-page-groups-${name}` })
  /** The button as [its icon, its name, its tooltip]. */
  const describe = (name = 'add-data-worker') => [toggle(name)?.props.icon, toggle(name)?.label, toggle(name)?.props.tooltip]
  const press = (name = 'add-data-worker') => view.press({ testId: `change-page-groups-${name}` })
  /** The groups of `name` showing their tasks, by number. */
  const open = (prefix: string, name = 'add-data-worker') =>
    [...new Set(detailKeys(view, prefix).filter((key) => key.startsWith(`task-${name}:`)).map((key) => key.split(':')[1]))]
  const expandFirst = ['expand', 'Expand the first incomplete group', 'Expand first incomplete']
  const expandAll = ['expand', 'Expand all groups', 'Expand all']
  const collapseAll = ['collapse', 'Collapse all groups', 'Collapse all']

  // Group 1 is finished, 2 is the first incomplete one, and 3 is still to do too. The page opens
  // with only group 2 open: the middle mode.
  await openPage(view, 'add-data-worker')
  assert.deepEqual([open('change-page'), describe()], [['2'], expandAll])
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

  // A change without groups has no groups button: only the back button and the name.
  await openPage(view, 'add-view-switcher')
  const row = boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children)
  assert.deepEqual(row.map((child) => child.type), ['Box'])
  assert.deepEqual(boxes(row[0]?.children).map((child) => child.key ?? child.type), ['change-page-back', 'Box'])
  await done(view)
})

test('goes back to the Changes view with its views row, Changes selected and its details as they were', async () => {
  const view = await mountWith([worker(), change('update-readme', [group('1. Docs', task('1.1', false))])])
  // The first incomplete change's details show from the start: the person hides them and shows the
  // other change's.
  await view.press({ testId: 'changes-details-add-data-worker' })
  await view.press({ testId: 'changes-details-update-readme' })
  await openPage(view, 'add-data-worker')

  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'top-views', 'body'], 'the views row and the list are back')
  const current = view.findAll({ type: 'ListItem' }).filter((item) => item.key?.startsWith('top-view-')).map((item) => item.props.current === true)
  assert.deepEqual(current, [true, false], 'with Changes selected')
  assert.ok(view.find({ testId: 'changes-artifacts-update-readme' }), 'a change whose details showed still shows them')
  assert.equal(view.find({ testId: 'changes-artifacts-add-data-worker' }), null, 'and the opened one is as it was, hidden')
  await done(view)
})

test('shares opened and collapsed groups between the page and the list, both ways', async () => {
  const view = await mountWith([worker()])
  const open = (prefix: string) => detailKeys(view, prefix).filter((key) => key.startsWith('task-add-data-worker:')).map((key) => key.split(':')[1])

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
    view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/header-buttons/')).map((button) => button.label)
  // The list of the sample changes reads "OpenSpec · Sample".
  const sample = [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Sample', 'xs', undefined, true]
  ]
  assert.deepEqual(title(), sample, 'the list: "OpenSpec · Sample"')

  await openPage(view, 'add-data-worker')
  // "·" and "Changes" are texts of their own, muted and in the regular weight, 4px apart.
  assert.deepEqual(title(), [
    ['OpenSpec', 'xs', 'semibold', false],
    ['·', 'xs', undefined, true],
    ['Changes', 'xs', undefined, true]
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
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-body'], 'the page stays, without artifacts')
  assert.equal(text(view, 'change-page-title'), 'add-data-worker', 'with its name in the title row')
  assert.equal(view.find({ testId: 'change-page-groups-add-data-worker' }), null, 'and no groups button, as it shows no groups')
  const warning = view.find({ testId: 'change-page-gone' })
  assert.deepEqual(
    [warning?.type, warning?.props.tone, warning?.props.icon, warning?.props.title],
    ['Callout', 'warning', 'warning', 'No longer active']
  )
  assert.ok(warning?.path.includes('/change-page-body/'), 'in the page\'s body')
  const message = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/change-page-gone/'))
  assert.deepEqual(
    [message?.text, message?.props.size],
    ["This change wasn't found in the last reload. It may have been archived or removed.", 'xs']
  )
  assert.deepEqual(detailKeys(view, 'change-page'), [], 'in place of the details')

  // Back again on a later reload: the details return and the warning goes.
  await reload(view, [worker(), other])
  assert.equal(view.find({ testId: 'change-page-gone' }), null)
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-artifacts-add-data-worker', 'change-page-body'])
  assert.equal(detailKeys(view, 'change-page')[0], 'artifacts-add-data-worker')
  await done(view)
})

test('goes back from the warning to a list without the change', async () => {
  const other = change('update-readme', [group('1. Docs', task('1.1', false))])
  const view = await mountWith([worker(), other])
  await openPage(view, 'add-data-worker')
  await reload(view, [other])
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(rootKeys(view), ['header', 'worktree-title', 'top-views', 'body'])
  assert.equal(view.find({ testId: 'changes-row-add-data-worker' }), null, 'no row for it')
  assert.ok(view.find({ testId: 'changes-row-update-readme' }))
  await done(view)
})

// An archived change's page.

/** Shows the archived changes and opens the page of the one in the folder `name`. */
async function openArchived(view: TestPanel, name: string) {
  await view.press({ testId: 'archive-switch' })
  await openPage(view, `archive/${name}`)
}
/** The title row's texts, as [text, size, muted, whether it shortens to fit]. */
const titleTexts = (view: TestPanel) =>
  view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/change-page-title/'))
    .map((item) => [item.text, item.props.size, item.props.muted ?? false, item.props.truncate ?? false])
/** The title row's back button and the box after it, with the name, and an archived change's date before it. */
const backAndTitle = (view: TestPanel) =>
  boxes(boxes(nodes(view).find((node) => node.key === 'change-page-title')?.children)[0]?.children)

test("opens an archived change's page from its name, with its date muted before the name and its groups collapsed", async () => {
  const name = '2026-12-17-show-actual-changes'
  const view = await mountWith([worker()], [
    archived(name, [group('1. Scan', task('1.1', true), task('1.2', true)), group('2. Panel', task('2.1', true))]),
    archived('old-experiment')
  ])
  await openArchived(view, name)
  // "The archive date": after the back button, 12px and muted as in the list, then the name in 16px.
  assert.deepEqual(titleTexts(view), [['2026-12-17', 'xs', true, false], ['show-actual-changes', 'md', false, true]])
  assert.deepEqual(backAndTitle(view).map((child) => child.key ?? child.type), ['change-page-back', 'Box'])
  // "Details on the page": as an active change's, every group collapsed as every task is checked.
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', `change-page-artifacts-archive/${name}`, 'change-page-body'])
  assert.deepEqual(
    detailKeys(view, 'change-page'),
    [`artifacts-archive/${name}`, `progress-archive/${name}`, `group-archive/${name}:1`, `group-archive/${name}:2`]
  )
  assert.equal(text(view, `change-page-progress-archive/${name}`), '3')
  assert.ok(view.find({ testId: `change-page-groups-archive/${name}` }), 'its groups button')
  assert.equal(view.find({ testId: 'title' })?.text, 'OpenSpec · Changes')
  // Back to the list, with the archived changes still there.
  await view.press({ testId: 'change-page-back' })
  assert.ok(view.find({ testId: `changes-row-archive/${name}` }))
  // A folder without a date shows its name alone.
  await openPage(view, 'archive/old-experiment')
  assert.deepEqual(titleTexts(view), [['old-experiment', 'md', false, true]])
  await done(view)
})

test("shortens a long archived name in the title row, while its date keeps its width", async () => {
  const name = '2026-12-17-add-a-change-whose-name-is-far-too-long-for-the-sidebar-to-show-in-full'
  const view = await mountWith([], [archived(name)])
  await openArchived(view, name)
  const title = backAndTitle(view)[1]
  const [date, rest] = boxes(title?.children)
  assert.deepEqual([title?.props?.grow, title?.props?.width], [true, 0], 'the room the groups button leaves')
  assert.deepEqual([date?.props?.shrink, boxes(date?.children)[0]?.children], [false, ['2026-12-17']])
  assert.deepEqual([rest?.props?.grow, rest?.props?.width, boxes(rest?.children)[0]?.props?.truncate], [true, 0, true], 'the name ends in an ellipsis')
  await done(view)
})

test('opens the archived change, not the active one in a folder of the same name', async () => {
  const name = '2026-12-17-tidy-up'
  const view = await mountWith([change(name, [group('1. Still to do', task('1.1', false))])], [archived(name, [group('1. Done then', task('1.1', true))])])
  await openArchived(view, name)
  assert.equal(text(view, `change-page-group-archive/${name}:1`), '1. Done then 1')
  assert.deepEqual(titleTexts(view).map(([words]) => words), ['2026-12-17', 'tidy-up'])
  await view.press({ testId: 'change-page-back' })
  // The active one's name is shown whole: the date in it is no archive date.
  await openPage(view, name)
  assert.equal(text(view, `change-page-group-${name}:1`), '1. Still to do 0/1')
  assert.deepEqual(titleTexts(view).map(([words]) => words), [name])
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
  assert.deepEqual(rootKeys(view), ['header', 'change-page-title', 'change-page-body'], 'the page stays, without artifacts')
  assert.deepEqual(titleTexts(view).map(([words]) => words), ['2026-12-17', 'show-actual-changes'], 'with its date and name')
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
  assert.equal(detailKeys(view, 'change-page')[0], `artifacts-archive/${name}`)
  await done(view)
})
