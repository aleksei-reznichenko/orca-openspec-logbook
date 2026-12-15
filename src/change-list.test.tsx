import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import type { ArtifactStatus, Change, Task, TaskGroup } from './changes'
import * as panel from './panel'
import { panelData } from './panel'

// The Changes view's list (src/change-list.tsx), mounted in the panel with chosen changes.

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
function change(name: string, groups: TaskGroup[] = [], states = artifacts('done', 'done', 'done', 'done')): Change {
  const tasks = groups.flatMap((item) => item.tasks)
  const completedTasks = tasks.filter((item) => item.done).length
  const totalTasks = tasks.length
  const status = totalTasks === 0 ? 'no-tasks' : completedTasks === totalTasks ? 'complete' : 'in-progress'
  return { name, completedTasks, totalTasks, lastModified: new Date().toISOString(), status, artifacts: states, taskGroups: groups }
}

/** A change being applied: group 1 done, group 2 under way, group 3 not started. */
function worker(groupTwoDone = false): Change {
  return change('add-data-worker', [
    group('1. Worker entry', task('1.1', true), task('1.2', true)),
    group('2. Load changes', task('2.1', groupTwoDone), task('2.2', groupTwoDone)),
    group('3. Wire Refresh', task('3.1', false), task('3.2', false))
  ])
}

/** Mounts the panel and replaces its changes, as a reload would. */
async function mountWith(changes: Change[]): Promise<TestPanel> {
  const view = await mount(panel)
  await reload(view, changes)
  return view
}

async function reload(view: TestPanel, changes: Change[]): Promise<void> {
  set(panelData, { changes, archive: [], specs: [] })
  await view.settled()
}

/** Every drawn node, depth first. Unlike find and findAll, the drawn tree also holds layout boxes. */
function nodes(view: TestPanel): TreeSnapshot[] {
  const walk = (node: TreeSnapshot | string | null): TreeSnapshot[] =>
    node === null || typeof node === 'string' ? [] : [node, ...(node.children ?? []).flatMap(walk)]
  return walk(view.tree())
}

/** The keys, in drawing order, of the list's rows: changes, artifact strips, groups, tasks. */
function rowKeys(view: TestPanel): string[] {
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => /^changes-(row|artifacts|group|task|no-tasks)-/.test(key))
}

const text = (view: TestPanel, testId: string) => view.find({ testId })?.text
const pressDetails = (view: TestPanel, name: string) => view.press({ testId: `changes-details-${name}` })
const pressChevron = (view: TestPanel, name: string, n: number) => view.press({ testId: `changes-chevron-${name}:${n}` })

/** The open groups of a change, by their number among the shown groups (from 1). */
function openGroups(view: TestPanel, name: string): number[] {
  return view
    .findAll({ type: 'IconButton' })
    .filter((button) => button.key?.startsWith(`changes-chevron-${name}:`) && button.props.icon === 'expand')
    .map((button) => Number(button.key?.split(':')[1]))
}

async function done(view: TestPanel) {
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
}

// Task 3.1: change rows, their done marks and expanding a change.

test('opens on the sample changes, one row each, alone in the scrolling body', async () => {
  const view = await mount(panel)
  const drawn = nodes(view)
  const list = drawn.find((node) => node.key === 'changes-list')
  const body = drawn.find((node) => node.key === 'body')
  assert.ok(list && body?.children?.includes(list), 'the list is in the body')
  assert.equal(body?.children?.filter((child) => child !== null).length, 1, 'alone in the body')
  assert.deepEqual(rowKeys(view), [
    'changes-row-add-view-switcher',
    'changes-row-add-openspec-panel',
    'changes-row-add-data-worker',
    'changes-row-update-readme'
  ])
  await done(view)
})

test('shows each change as a row with its mark, name, task count and details button', async () => {
  const view = await mountWith([
    change('add-data-worker', [group('1. Work', task('1.1', true), task('1.2', true), ...'3456789'.split('').map((n) => task(`1.${n}`, false)), task('1.10', false), task('1.11', false))]),
    change('add-openspec-panel', [group('1. Work', ...Array.from({ length: 16 }, (_, n) => task(`1.${n + 1}`, true)))]),
    change('add-view-switcher')
  ])
  assert.deepEqual(rowKeys(view), ['changes-row-add-data-worker', 'changes-row-add-openspec-panel', 'changes-row-add-view-switcher'], 'a row per change')
  assert.equal(text(view, 'changes-row-add-data-worker'), '○ add-data-worker 2/11', 'the count after the name')
  assert.equal(text(view, 'changes-row-add-openspec-panel'), '● add-openspec-panel 16/16')
  assert.equal(text(view, 'changes-row-add-view-switcher'), '○ add-view-switcher 0/0')

  // The mark: green once every task is checked; muted with tasks left or with no tasks at all.
  const marks = view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-row-') && ['●', '○'].includes(item.text))
  assert.deepEqual(
    marks.map((mark) => [mark.text, mark.props.size, mark.props.tone ?? (mark.props.muted ? 'muted' : '')]),
    [['○', 'xs', 'muted'], ['●', 'xs', 'success'], ['○', 'xs', 'muted']]
  )
  // Each name is a 12px link that shortens with an ellipsis; the count and the button keep their width.
  const names = view.findAll({ type: 'Link' }).filter((link) => link.path.includes('/changes-list/'))
  assert.deepEqual(names.map((link) => link.text), ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'])
  const nameTexts = nodes(view).filter((node) => node.type === 'Text' && node.children?.some((child) => typeof child === 'object' && child?.type === 'Link'))
  assert.deepEqual(nameTexts.map((node) => [node.props?.size, node.props?.truncate]), [['xs', true], ['xs', true], ['xs', true]])
  const ends = nodes(view).filter((node) => node.children?.some((child) => typeof child === 'object' && child?.key?.startsWith('changes-details-')))
  assert.deepEqual(ends.map((node) => node.props?.shrink), [false, false, false], 'count and button keep their width')
  // The only controls are the names and the details buttons.
  const buttons = view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/changes-list/'))
  assert.deepEqual(
    buttons.map((button) => [button.props.icon, button.label, button.props.size]),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => ['expand', `Show details for ${name}`, 'xs'])
  )

  // A name "opens" its change, reported under the list for now.
  await view.press({ testId: 'changes-link-add-openspec-panel' })
  assert.equal(text(view, 'changes-opened'), 'Opened: add-openspec-panel')
  await done(view)
})

test('shows and hides a change\'s details under its row, for several changes at once', async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  const details = (name: string) => view.find({ testId: `changes-details-${name}` })

  await pressDetails(view, 'add-data-worker')
  assert.equal(details('add-data-worker')?.label, 'Hide details for add-data-worker')
  assert.equal(details('add-data-worker')?.props.icon, 'collapse')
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
  assert.equal(details('add-data-worker')?.props.icon, 'expand')
  assert.ok(!rowKeys(view).some((key) => key.includes('-add-data-worker') && !key.startsWith('changes-row-')), 'its details are gone')
  assert.ok(rowKeys(view).includes('changes-artifacts-add-view-switcher'), 'the other change stays open')
  await done(view)
})

test('shows the empty state in place of the list without changes', async () => {
  const view = await mountWith([])
  assert.equal(view.find({ testId: 'changes-empty' })?.props.description, 'Active changes will show up here.')
  assert.equal(view.find({ testId: 'changes-list' }), null, 'in place of the list')
  await done(view)
})

// Task 3.2: the artifact strip.

/** Each artifact of a change's strip: its name, its mark, and how both are drawn. */
function strip(view: TestPanel, name: string) {
  return view.findAll({ type: 'Text' })
    .filter((item) => item.path.includes(`/changes-artifacts-${name}/`))
    .map((item) => [item.text, item.props.tone ?? (item.props.muted ? 'muted' : '')])
}

test('starts the details with the artifacts in order, each marked with its state', async () => {
  const view = await mountWith([change('add-data-worker', [group('1. Work', task('1.1', false))], artifacts('done', 'done', 'done', 'ready'))])
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(strip(view, 'add-data-worker'), [
    ['proposal', ''], ['●', 'success'],
    ['specs', ''], ['●', 'success'],
    ['design', ''], ['●', 'success'],
    ['tasks', ''], ['○', '']
  ])
  // One row, one level in, that wraps when the panel is narrow.
  const row = nodes(view).find((node) => node.key === 'changes-artifacts-add-data-worker')
  const wrapping = row?.children?.find((child) => typeof child === 'object' && child?.props?.wrap === true)
  assert.ok(wrapping, 'the artifacts wrap')
  assert.equal((row?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 24, 'indented one 24px slot')
  assert.equal(text(view, 'changes-artifacts-add-data-worker'), 'proposal ● specs ● design ● tasks ○')
  await done(view)
})

test('marks blocked and skipped artifacts, muting them', async () => {
  const view = await mountWith([change('update-readme', [], artifacts('done', 'skipped', 'ready', 'blocked'))])
  await pressDetails(view, 'update-readme')
  assert.deepEqual(strip(view, 'update-readme'), [
    ['proposal', ''], ['●', 'success'],
    ['specs', 'muted'], ['–', 'muted'],
    ['design', ''], ['○', ''],
    ['tasks', 'muted'], ['·', 'muted']
  ])
  await done(view)
})

// Task 3.3: groups, tasks, the read-only checklist and changes without tasks.

test('lists the task groups with their counts, leaving out groups without tasks', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group('1. Worker entry', task('1.1', true), task('1.2', true)),
      group('2. Load changes', task('2.1', false), task('2.2', false), task('2.3', false), task('2.4', false)),
      group('Workflow follow-up')
    ])
  ])
  await pressDetails(view, 'add-data-worker')
  assert.equal(text(view, 'changes-group-add-data-worker:1'), '1. Worker entry 2/2')
  assert.equal(text(view, 'changes-group-add-data-worker:2'), '2. Load changes 0/4')
  assert.equal(view.find({ testId: 'changes-group-add-data-worker:3' }), null, 'no row for the notes-only group')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'))
  // Group 1 comes first, after the strip; group 2 (open) then lists its tasks.
  assert.deepEqual(rowKeys(view).slice(1, 4), [
    'changes-artifacts-add-data-worker',
    'changes-group-add-data-worker:1',
    'changes-group-add-data-worker:2'
  ])
  await done(view)
})

test('opens and collapses a group from its chevron, named after the group', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  const chevron = () => view.find({ testId: 'changes-chevron-add-data-worker:1' })
  assert.deepEqual([chevron()?.label, chevron()?.props.icon, chevron()?.props.size], ['Expand 1. Worker entry', 'next', 'xs'])
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:1:1' }), null, 'collapsed: no tasks')

  await pressChevron(view, 'add-data-worker', 1)
  assert.deepEqual([chevron()?.label, chevron()?.props.icon], ['Collapse 1. Worker entry', 'expand'])
  const keys = rowKeys(view)
  const at = keys.indexOf('changes-group-add-data-worker:1')
  assert.deepEqual(keys.slice(at + 1, at + 3), ['changes-task-add-data-worker:1:1', 'changes-task-add-data-worker:1:2'], 'its tasks under it')

  await pressChevron(view, 'add-data-worker', 1)
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:1:1' }), null, 'collapsed again')
  await done(view)
})

test('shows each task with its mark, its number and the first line of its text', async () => {
  const long =
    'Parse each change\'s `tasks.md` into task groups, keeping `## ` headings as titles and every `- [ ] X.Y` line as a task.\n- nested bullet\n\nVerify with fixtures.'
  const view = await mountWith([change('add-data-worker', [group('2. Load changes', task('2.1', true), task('2.2', false, long))])])
  // Its only group holds the first unchecked task, so it is open already.
  await pressDetails(view, 'add-data-worker')
  // Keyed by position: the first group's first and second tasks.
  assert.equal(text(view, 'changes-task-add-data-worker:1:1'), '● 2.1 Task 2.1')
  const row = view.find({ testId: 'changes-task-add-data-worker:1:2' })
  assert.equal(
    row?.text,
    // `text` collapses runs of spaces, such as the one a removed "`## `" leaves.
    "○ 2.2 Parse each change's tasks.md into task groups, keeping ## headings as titles and every - [ ] X.Y line as a task.",
    'the first line only, without backticks'
  )
  const texts = view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-task-add-data-worker:'))
  assert.deepEqual(
    texts.map((item) => [item.text.slice(0, 5), item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : ''), item.props.truncate ?? false]),
    [
      ['●', 'xs', 'success', false],
      ['2.1', 'xs', 'muted', false],
      ['Task ', 'xs', '', true],
      ['○', 'xs', 'muted', false],
      ['2.2', 'xs', 'muted', false],
      ['Parse', 'xs', '', true]
    ],
    'the mark, the number, then the text on one line, shortened to fit'
  )
  // Two levels in: the mark sits under the group's title.
  const indents = nodes(view)
    .filter((node) => node.key?.startsWith('changes-task-'))
    .map((node) => (node.children?.[0] as TreeSnapshot | undefined)?.props?.width)
  assert.deepEqual(indents, [48, 48])
  await done(view)
})

test('keeps the checklist read-only: task rows hold no controls', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  for (let n = 1; n <= 3; n++) {
    if (!openGroups(view, 'add-data-worker').includes(n)) await pressChevron(view, 'add-data-worker', n)
  }
  const taskRows = nodes(view).filter((node) => node.key?.startsWith('changes-task-'))
  assert.equal(taskRows.length, 6, 'every task shows')
  const controls = ['Button', 'IconButton', 'Link', 'Checkbox', 'Switch', 'ListItem']
  const inside = (node: TreeSnapshot): TreeSnapshot[] => (node.children ?? []).flatMap((child) => (typeof child === 'object' && child ? [child, ...inside(child)] : []))
  assert.deepEqual(taskRows.flatMap(inside).filter((node) => controls.includes(node.type)).map((node) => node.type), [])
  assert.ok(taskRows.every((node) => node.props?.onPress === undefined), 'nothing to press')
  await done(view)
})

test('shows tasks that repeat a number, as a mistyped tasks.md can', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group('1. Worker entry', task('1.1', false, 'First'), task('1.1', false, 'Second')),
      group('2. Load changes', task('1.1', false, 'Third'))
    ])
  ])
  await pressDetails(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(
    ['1:1', '1:2', '2:1'].map((at) => text(view, `changes-task-add-data-worker:${at}`)),
    ['○ 1.1 First', '○ 1.1 Second', '○ 1.1 Third'],
    'every task shows, each under its own key'
  )
  await done(view)
})

test('says "No tasks yet." under the artifacts of a change without task groups', async () => {
  const view = await mountWith([change('add-view-switcher', [], artifacts('done', 'ready', 'ready', 'blocked'))])
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(rowKeys(view), [
    'changes-row-add-view-switcher',
    'changes-artifacts-add-view-switcher',
    'changes-no-tasks-add-view-switcher'
  ])
  assert.equal(text(view, 'changes-no-tasks-add-view-switcher'), 'No tasks yet.')
  await done(view)
})

// Task 3.4: the current group and the person's own choices.

test('opens the group with the first unchecked task and collapses the rest', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }), 'and lists its tasks')
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:1:1' }), null)
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:3:1' }), null)
  await done(view)
})

test('collapses every group once every task is checked', async () => {
  const view = await mountWith([change('add-openspec-panel', [group('1. One', task('1.1', true)), group('2. Two', task('2.1', true))])])
  await pressDetails(view, 'add-openspec-panel')
  assert.deepEqual(openGroups(view, 'add-openspec-panel'), [])
  assert.equal(rowKeys(view).filter((key) => key.startsWith('changes-task-')).length, 0)
  await done(view)
})

test('moves the open group with the work after a reload', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  await reload(view, [worker(true)])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [3], 'group 2 is done: it closes and group 3 opens')
  await done(view)
})

test("keeps a group the person opened open across a reload", async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 1)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1, 2])
  await reload(view, [worker()])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1, 2], 'group 1 stays open')
  // Untouched groups still follow the work.
  await reload(view, [worker(true)])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1, 3])
  await done(view)
})

test('keeps a group the person collapsed collapsed when the details close and open again', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [])
  await pressDetails(view, 'add-data-worker')
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [], 'still collapsed')
  await reload(view, [worker()])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [], 'and after a reload')
  await done(view)
})

test('keeps a separate choice for each of two groups with the same title', async () => {
  const twins = () =>
    change('add-data-worker', [
      group('Tests', task('1.1', false)),
      group('Tests', task('2.1', false)),
      group('Docs', task('3.1', false))
    ])
  const view = await mountWith([twins()])
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1], 'the first "Tests" is current')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1, 2], 'opening the second leaves the first as it was')
  await pressChevron(view, 'add-data-worker', 1)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2], 'collapsing the first leaves the second open')
  await reload(view, [twins()])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2], 'both choices survive a reload')
  await done(view)
})

test("shows the sample changes' details as the spec's cases", async () => {
  const view = await mount(panel)
  for (const name of ['add-view-switcher', 'add-openspec-panel', 'add-data-worker', 'update-readme']) await pressDetails(view, name)
  assert.equal(text(view, 'changes-no-tasks-add-view-switcher'), 'No tasks yet.')
  assert.deepEqual(openGroups(view, 'add-openspec-panel'), [], 'complete: every group collapsed')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'), 'its notes-only section hidden')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.deepEqual(openGroups(view, 'update-readme'), [1])
  assert.equal(text(view, 'changes-artifacts-update-readme'), 'proposal ● specs – design ● tasks ●')
  await done(view)
})
