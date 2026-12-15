import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { splitGroupTitle } from './change-list'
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

/**
 * A count's box as [type, background, border, shrink], then its texts as [text, size, tone], with
 * 'muted' for a muted text: the count, then its mark.
 */
function count(view: TestPanel, testId: string) {
  const box = view.find({ testId })
  return [
    box && [box.type, box.props.background, box.props.border, box.props.shrink],
    ...view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/${testId}/`))
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : '')])
  ]
}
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

test('shows each change as a row with its details button, name and task count', async () => {
  const view = await mountWith([
    change('add-data-worker', [group('1. Work', task('1.1', true), task('1.2', true), ...'3456789'.split('').map((n) => task(`1.${n}`, false)), task('1.10', false), task('1.11', false))]),
    change('add-openspec-panel', [group('1. Work', ...Array.from({ length: 16 }, (_, n) => task(`1.${n + 1}`, true)))]),
    change('add-view-switcher')
  ])
  assert.deepEqual(rowKeys(view), ['changes-row-add-data-worker', 'changes-row-add-openspec-panel', 'changes-row-add-view-switcher'], 'a row per change')
  assert.equal(text(view, 'changes-row-add-data-worker'), 'add-data-worker 2/11 ○', 'the count after the name')
  assert.equal(text(view, 'changes-row-add-openspec-panel'), 'add-openspec-panel 16 ●', 'one number when every task is checked')
  assert.equal(text(view, 'changes-row-add-view-switcher'), 'add-view-switcher', 'no count without tasks')

  // No mark before the name: the count's dot shows whether the change is done.
  const marks = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-row-') && !item.path.includes('/changes-count-') && ['●', '○'].includes(item.text))
  assert.deepEqual(marks, [], 'no leading mark')
  // Each count is muted 12px text with no border or fill, keeping its width, then a mark: a green
  // dot once every task is checked, otherwise a muted circle. A change without tasks has no count.
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    ['add-data-worker', 'add-openspec-panel'].map((name) => count(view, `changes-count-${name}`)),
    [
      [plain, ['2/11', 'xs', 'muted'], ['○', 'xs', 'muted']],
      [plain, ['16', 'xs', 'muted'], ['●', 'xs', 'success']]
    ]
  )
  assert.equal(view.find({ testId: 'changes-count-add-view-switcher' }), null)
  // Either dot is centred in the same 24px slot as a task's expander, so the counts end at the
  // same place and the dots sit over the expanders' chevrons.
  const slots = nodes(view)
    .filter((node) => node.key?.startsWith('changes-count-'))
    .map((node) => (node.children?.[1] as TreeSnapshot | undefined)?.props)
    .map((props) => [props?.width, props?.align, props?.justify, props?.shrink])
  assert.deepEqual(slots, Array(2).fill([24, 'center', 'center', false]))
  // Each name is a 12px link that shortens with an ellipsis; the count keeps its width (see above).
  const names = view.findAll({ type: 'Link' }).filter((link) => link.path.includes('/changes-list/'))
  assert.deepEqual(names.map((link) => link.text), ['add-data-worker', 'add-openspec-panel'])
  const nameTexts = nodes(view).filter((node) => node.type === 'Text' && node.children?.some((child) => typeof child === 'object' && child?.type === 'Link'))
  assert.deepEqual(nameTexts.map((node) => [node.props?.size, node.props?.truncate]), [['xs', true], ['xs', true]])
  // A change without tasks shows its name as muted text instead, since a link can't be muted.
  const plainName = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/changes-row-add-view-switcher/') && item.text === 'add-view-switcher')
  assert.deepEqual([plainName?.props.size, plainName?.props.truncate, plainName?.props.muted], ['xs', true, true])
  // The details button comes first, at the row's left edge.
  const rows = nodes(view).filter((node) => node.key?.startsWith('changes-row-'))
  assert.deepEqual(
    rows.map((row) => (row.children?.[0] as TreeSnapshot | undefined)?.key),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => `changes-details-${name}`),
    'the details button at the left edge'
  )
  // The only controls are the names and the details buttons.
  const buttons = view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/changes-list/'))
  assert.deepEqual(
    buttons.map((button) => [button.props.icon, button.label, button.props.size]),
    ['add-data-worker', 'add-openspec-panel', 'add-view-switcher'].map((name) => ['next', `Show details for ${name}`, 'xs'])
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

/** Each artifact of a change's strip, as its list row: [name, current, disabled]. */
function strip(view: TestPanel, name: string) {
  return view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.path.includes(`/changes-artifacts-${name}/`))
    .map((item) => [item.text, item.props.current, item.props.disabled ?? false])
}

test('starts the details with the artifacts in order, as list rows on one row', async () => {
  const view = await mountWith([change('add-data-worker', [group('1. Work', task('1.1', false))], artifacts('done', 'done', 'done', 'ready'))])
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(rowKeys(view).slice(0, 3), ['changes-row-add-data-worker', 'changes-artifacts-add-data-worker', 'changes-group-add-data-worker:1'])
  assert.deepEqual(
    strip(view, 'add-data-worker'),
    [['proposal', false, false], ['specs', false, false], ['design', false, false], ['tasks', true, false]],
    'tasks is the current row, since the groups below are its content'
  )
  assert.equal(text(view, 'changes-artifacts-add-data-worker'), 'proposal specs design tasks')

  // All on one row: each takes an equal share and shortens its name to fit. The strip starts a list
  // row's 8px padding before the change's name, which follows its 24px details button, so the rows'
  // content starts where the change's name does.
  const row = nodes(view).find((node) => node.key === 'changes-artifacts-add-data-worker')
  assert.equal((row?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 16, 'indented 16px')
  const line = row?.children?.[1] as TreeSnapshot | undefined
  assert.equal(line?.props?.wrap, undefined, 'no wrapping')
  assert.deepEqual(
    (line?.children ?? []).map((slot) => [(slot as TreeSnapshot).props?.grow, (slot as TreeSnapshot).props?.width]),
    Array(4).fill([true, 0]),
    'equal shares'
  )
  const names = view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-artifacts-'))
  assert.deepEqual(names.map((item) => [item.text, item.props.size, item.props.truncate, item.props.muted]), [
    ['proposal', 'xs', true, true], ['specs', 'xs', true, true], ['design', 'xs', true, true], ['tasks', 'xs', true, false]
  ], 'muted, except the current row\'s')
  // 24px tall, as other rows: 12px of content between the list row's 6px paddings. The name keeps
  // its 16px line in a box that can't shrink, centred in its row and no wider than it.
  const content = nodes(view)
    .filter((node) => node.type === 'ListItem' && node.key?.startsWith('changes-artifact-'))
    .map((node) => node.children?.[0] as TreeSnapshot | undefined)
  assert.deepEqual(
    content.map((box) => {
      const inner = box?.children?.[0] as TreeSnapshot | undefined
      return [box?.props?.height, box?.props?.minWidth, box?.props?.align, inner?.props?.height, inner?.props?.shrink, inner?.props?.maxWidth]
    }),
    Array(4).fill([12, 0, 'center', 16, false, '100%'])
  )

  // Pressing an artifact "opens" it, reported under the list for now.
  await view.press({ testId: 'changes-artifact-add-data-worker:design' })
  assert.equal(text(view, 'changes-opened'), 'Opened: add-data-worker/design')
  await done(view)
})

test('disables the rows of blocked and skipped artifacts', async () => {
  const view = await mountWith([change('update-readme', [], artifacts('done', 'skipped', 'ready', 'blocked'))])
  await pressDetails(view, 'update-readme')
  assert.deepEqual(strip(view, 'update-readme'), [
    ['proposal', false, false],
    ['specs', false, true],
    ['design', false, false],
    ['tasks', true, true]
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
  assert.equal(text(view, 'changes-group-add-data-worker:1'), '1. Worker entry 2 ●')
  assert.equal(text(view, 'changes-group-add-data-worker:2'), '2. Load changes 0/4 ○')
  // Each title's number is muted, as a task's is; the rest is 12px, shortened to fit, and not muted:
  // the same colour as a change's name.
  const titles = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-group-') && !item.path.includes('/changes-count-'))
  assert.deepEqual(
    titles.map((item) => [item.text, item.props.size, item.props.truncate ?? false, item.props.muted ?? false]),
    [
      ['1.', 'xs', false, true], ['Worker entry', 'xs', true, false],
      ['2.', 'xs', false, true], ['Load changes', 'xs', true, false]
    ]
  )
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    [1, 2].map((n) => count(view, `changes-count-add-data-worker:${n}`)),
    [
      [plain, ['2', 'xs', 'muted'], ['●', 'xs', 'success']],
      [plain, ['0/4', 'xs', 'muted'], ['○', 'xs', 'muted']]
    ],
    'each group count is plain text then a mark, a green dot once the group is done'
  )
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
  // 14px in: the chevron, drawn about 10px into its button, starts where the change's name does,
  // after the change's 24px details button.
  const groupIndents = nodes(view)
    .filter((node) => node.key?.startsWith('changes-group-'))
    .map((node) => (node.children?.[0] as TreeSnapshot | undefined)?.props?.width)
  assert.deepEqual(groupIndents, [14, 14, 14])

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
  // 12px further in than its group: the mark, centred in its 24px slot, sits under the start of the
  // group's title, which starts 38px in.
  const indents = nodes(view)
    .filter((node) => node.key?.startsWith('changes-task-'))
    .map((node) => (node.children?.[0] as TreeSnapshot | undefined)?.props?.width)
  assert.deepEqual(indents, [26, 26])
  await done(view)
})

test('keeps the checklist read-only: a task row\'s only control is its details expander', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  for (let n = 1; n <= 3; n++) {
    if (!openGroups(view, 'add-data-worker').includes(n)) await pressChevron(view, 'add-data-worker', n)
  }
  const taskRows = nodes(view).filter((node) => node.key?.startsWith('changes-task-'))
  assert.equal(taskRows.length, 6, 'every task shows')
  const controls = ['Button', 'IconButton', 'Link', 'Checkbox', 'Switch', 'ListItem']
  const inside = (node: TreeSnapshot): TreeSnapshot[] => (node.children ?? []).flatMap((child) => (typeof child === 'object' && child ? [child, ...inside(child)] : []))
  assert.deepEqual(
    taskRows.flatMap(inside).filter((node) => controls.includes(node.type)).map((node) => [node.type, node.key]),
    ['1:1', '1:2', '2:1', '2:2', '3:1', '3:2'].map((at) => ['IconButton', `changes-expander-add-data-worker:${at}`]),
    'no checkbox, only the expander'
  )
  assert.ok(taskRows.every((node) => node.props?.onPress === undefined), 'the row itself is not pressable')
  await done(view)
})

test('shows and hides a task\'s details from the expander at the end of its row', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  // Group 2 holds the first unchecked task, so it is open: its first task is 2.1.
  const expander = () => view.find({ testId: 'changes-expander-add-data-worker:2:1' })
  const row = nodes(view).find((node) => node.key === 'changes-task-add-data-worker:2:1')
  assert.equal((row?.children?.at(-1) as TreeSnapshot | undefined)?.key, 'changes-expander-add-data-worker:2:1', 'at the end of the row')
  assert.deepEqual([expander()?.label, expander()?.props.icon, expander()?.props.size], ['Show details for task 2.1', 'expand', 'xs'])
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), null)
  const before = text(view, 'changes-task-add-data-worker:2:1')

  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual([expander()?.label, expander()?.props.icon], ['Hide details for task 2.1', 'collapse'])
  const keys = rowKeys(view)
  const at = keys.indexOf('changes-task-add-data-worker:2:1')
  assert.equal(keys[at + 1], 'changes-task-details-add-data-worker:2:1', 'right under the task')
  assert.equal(text(view, 'changes-task-details-add-data-worker:2:1'), 'Details will show up here.')
  // Lined up with the task's number: after the task's 26px indent and its 24px mark slot.
  const details = nodes(view).find((node) => node.key === 'changes-task-details-add-data-worker:2:1')
  assert.equal((details?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 50)

  // A second task's details show too, without hiding the first's.
  await view.press({ testId: 'changes-expander-add-data-worker:2:2' })
  assert.ok(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), 'the first still shows')
  assert.ok(view.find({ testId: 'changes-task-details-add-data-worker:2:2' }), 'the second shows')

  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), null, 'hidden again')
  assert.equal(expander()?.label, 'Show details for task 2.1')
  assert.equal(text(view, 'changes-task-add-data-worker:2:1'), before, 'checked or unchecked as it was')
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
  const line = nodes(view).find((node) => node.key === 'changes-no-tasks-add-view-switcher')
  assert.equal((line?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 38, 'where group titles start')
  await done(view)
})

test('splits a group title into its number and the rest', () => {
  assert.deepEqual(splitGroupTitle('1. Worker entry'), { number: '1.', name: 'Worker entry' })
  assert.deepEqual(splitGroupTitle('2.3 Parse tasks'), { number: '2.3', name: 'Parse tasks' })
  assert.deepEqual(splitGroupTitle('README'), { name: 'README' }, 'no number')
  assert.deepEqual(splitGroupTitle('1.2. Nested'), { number: '1.2.', name: 'Nested' })
  assert.deepEqual(splitGroupTitle('2024 roadmap'), { name: '2024 roadmap' }, 'a number without a dot is part of the title')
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
  assert.deepEqual(
    strip(view, 'update-readme'),
    [['proposal', false, false], ['specs', false, true], ['design', false, false], ['tasks', true, false]],
    'specs skipped'
  )
  await done(view)
})
