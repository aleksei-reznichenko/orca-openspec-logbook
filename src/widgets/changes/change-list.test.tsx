import { set } from 'orca'
import type { MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mount, test } from 'orca/testing'
import { panelData, sampleArchivedChanges, sampleChanges } from '../../entities/change'
import * as panel from '../../panel'
import type { ArtifactStatus, Change, Task, TaskGroup } from '../../shared/openspec'
import { artifactName, splitGroupTitle } from './details'
import { changeList } from './list'
import { changeListState } from './state'

// The Changes view's list (src/widgets/changes/list.tsx), mounted in the panel with chosen changes.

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
function change(
  name: string,
  groups: TaskGroup[] = [],
  states = artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'done' })
): Change {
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
    artifacts: states,
    taskGroups: groups,
  }
}

/** An archived change, named as its folder is: usually with its date first. */
function archived(name: string, groups: TaskGroup[] = []): Change {
  return { ...change(name, groups), archived: true }
}

/** A change being applied: group 1 done, group 2 under way, group 3 not started. */
function worker(groupTwoDone = false): Change {
  return change('add-data-worker', [
    group('1. Worker entry', task('1.1', true), task('1.2', true)),
    group('2. Load changes', task('2.1', groupTwoDone), task('2.2', groupTwoDone)),
    group('3. Wire Refresh', task('3.1', false), task('3.2', false)),
  ])
}

/** Mounts the panel and replaces its changes, and its archived ones, as a reload would. */
async function mountWith(changes: Change[], archive: Change[] = [], options?: MountOptions): Promise<TestPanel> {
  const view = await mount(panel, options)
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

/** The keys, in drawing order, of the list's rows: changes, artifact strips, progress bars, groups, tasks. */
function rowKeys(view: TestPanel): string[] {
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => /^changes-(row|artifacts|progress|group|task|no-tasks)-/.test(key))
}

const text = (view: TestPanel, testId: string) => view.find({ testId })?.text

/**
 * A count's box as [type, background, border, shrink], then its texts as [text, size, tone], with
 * 'muted' for a muted text and 'full' for one in the full text colour: only the count, as its
 * progress line holds no text.
 */
function count(view: TestPanel, testId: string) {
  const box = view.find({ testId })
  return [
    box && [box.type, box.props.background, box.props.border, box.props.shrink],
    ...view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/${testId}/`))
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : 'full')]),
  ]
}
const pressDetails = (view: TestPanel, name: string) => view.press({ testId: `changes-details-${name}` })
/** Whether a change's details show, as its details button says. */
const detailsShown = (view: TestPanel, name: string) =>
  view.find({ testId: `changes-details-${name}` })?.label === `Hide details for ${name}`
/** Shows a change's details, pressing its details button only while they are hidden: the current change's show from the start. */
async function showDetails(view: TestPanel, name: string) {
  if (!detailsShown(view, name)) await pressDetails(view, name)
}
/** Hides a change's details, pressing its details button only while they show. */
async function hideDetails(view: TestPanel, name: string) {
  if (detailsShown(view, name)) await pressDetails(view, name)
}
/** The changes showing their details, by name, in the list's order. */
const shownDetails = (view: TestPanel) =>
  rowKeys(view)
    .filter((key) => key.startsWith('changes-artifacts-'))
    .map((key) => key.slice('changes-artifacts-'.length))
const pressChevron = (view: TestPanel, name: string, n: number) =>
  view.press({ testId: `changes-chevron-${name}:${n}` })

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

test("opens on the sample changes, one row each, alone in the scrolling body, with the first incomplete one's details", async () => {
  const view = await mount(panel)
  const drawn = nodes(view)
  const list = drawn.find((node) => node.key === 'changes-list')
  const body = drawn.find((node) => node.key === 'active-body')
  assert.ok(list && body?.children?.includes(list), 'the list is in the body')
  assert.equal(body?.children?.filter((child) => child !== null).length, 1, 'alone in the body')
  assert.deepEqual(
    rowKeys(view).filter((key) => key.startsWith('changes-row-')),
    [
      'changes-row-add-view-switcher',
      'changes-row-add-openspec-panel',
      'changes-row-add-data-worker',
      'changes-row-update-readme',
    ]
  )
  // add-view-switcher has no tasks and add-openspec-panel's are all checked: add-data-worker is the
  // first with an unchecked task.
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

  // Passing over a change without tasks and a finished one, the first with an unchecked task shows
  // its details, and in them the group with that task, open with its tasks: the work to do next.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  assert.equal(view.find({ testId: 'changes-details-add-data-worker' })?.label, 'Hide details for add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }))

  // Untouched, both follow the work across reloads: the next group opens once one is done, and the
  // next incomplete change's details show once a change is done.
  await reload(view, [...others, worker(true), readme])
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
  // The list's rows, in order, each as [key, type, the type of its only child, its padding above
  // and below]; a row with more children than one shows its type alone.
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
  // A change without tasks ends with "No tasks yet.", and the last change's details end with it too.
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(rows().slice(-2), [['changes-no-tasks-add-view-switcher', 'Box'], end('add-view-switcher')])

  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(rows().filter(isEnd), [end('add-view-switcher')], 'gone with the details')
  await pressDetails(view, 'add-view-switcher')
  assert.ok(!rows().some(isEnd), 'none while every change is closed')
  await done(view)
})

test('shows the empty state in place of the list without changes', async () => {
  const view = await mountWith([])
  assert.equal(view.find({ testId: 'changes-empty' })?.props.description, 'New changes will show up here.')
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

test('starts the details with the artifacts, tasks first and capitalized, as list rows on one row', async () => {
  const states = artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'ready' })
  const view = await mountWith([change('add-data-worker', [group('1. Work', task('1.1', false))], states)])
  await showDetails(view, 'add-data-worker')
  assert.deepEqual(
    rowKeys(view).slice(0, 4),
    [
      'changes-row-add-data-worker',
      'changes-artifacts-add-data-worker',
      'changes-progress-add-data-worker',
      'changes-group-add-data-worker:1',
    ],
    'the artifacts, then the progress line, then the groups'
  )
  assert.deepEqual(
    strip(view, 'add-data-worker'),
    [
      ['Tasks', true, false],
      ['Proposal', false, false],
      ['Specs', false, false],
      ['Design', false, false],
    ],
    'tasks comes first and is the current row, since the groups below are its content'
  )
  assert.equal(text(view, 'changes-artifacts-add-data-worker'), 'Tasks Proposal Specs Design')
  // Each row's list is named as its row reads, while keys keep the artifact's id.
  assert.deepEqual(
    nodes(view)
      .filter((node) => node.key?.startsWith('changes-artifact-slot-add-data-worker:'))
      .map((slot) => [slot.key, (slot.children?.[0] as TreeSnapshot | undefined)?.props?.label]),
    [
      ['changes-artifact-slot-add-data-worker:tasks', 'Tasks'],
      ['changes-artifact-slot-add-data-worker:proposal', 'Proposal'],
      ['changes-artifact-slot-add-data-worker:specs', 'Specs'],
      ['changes-artifact-slot-add-data-worker:design', 'Design'],
    ]
  )

  // All on one row: each is as wide as its name needs plus an equal share of the room left. The strip
  // starts 24px in, where the change's name does after its 24px details button, so the rows' left
  // edges line up with the name.
  const row = nodes(view).find((node) => node.key === 'changes-artifacts-add-data-worker')
  assert.equal((row?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 24, 'indented 24px')
  const line = row?.children?.[1] as TreeSnapshot | undefined
  assert.equal(line?.props?.wrap, undefined, 'no wrapping')
  // Once the names don't fit, the longest, Proposal, is shortened first: the others keep their width,
  // until that is more than a quarter of the row.
  const keepsWidth = [true, undefined, 0, false, '25%']
  assert.deepEqual(
    boxes(line?.children).map(({ props }) => [
      props?.grow,
      props?.width,
      props?.minWidth,
      props?.shrink,
      props?.maxWidth,
    ]),
    [keepsWidth, [true, undefined, 0, undefined, undefined], keepsWidth, keepsWidth]
  )
  const names = view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-artifacts-'))
  assert.deepEqual(
    names.map((item) => [item.text, item.props.size, item.props.truncate, item.props.muted]),
    [
      ['Tasks', 'xs', true, false],
      ['Proposal', 'xs', true, true],
      ['Specs', 'xs', true, true],
      ['Design', 'xs', true, true],
    ],
    "muted, except the current row's"
  )
  // 24px tall, as other rows: 12px of content between the list row's 6px paddings. The name keeps
  // its 16px line in a box that can't shrink, centred in its row and no wider than it.
  const content = nodes(view)
    .filter((node) => node.type === 'ListItem' && node.key?.startsWith('changes-artifact-'))
    .map((node) => node.children?.[0] as TreeSnapshot | undefined)
  assert.deepEqual(
    content.map((box) => {
      const inner = box?.children?.[0] as TreeSnapshot | undefined
      return [
        box?.props?.height,
        box?.props?.minWidth,
        box?.props?.align,
        inner?.props?.height,
        inner?.props?.shrink,
        inner?.props?.maxWidth,
      ]
    }),
    Array(4).fill([12, 0, 'center', 16, false, '100%'])
  )

  // Pressing an artifact "opens" it, reported under the list for now.
  await view.press({ testId: 'changes-artifact-add-data-worker:design' })
  assert.equal(text(view, 'changes-opened'), 'Opened: add-data-worker/design')
  await done(view)
})

test('disables the rows of blocked and skipped artifacts', async () => {
  const states = artifacts({ proposal: 'done', specs: 'skipped', design: 'ready', tasks: 'blocked' })
  const view = await mountWith([change('update-readme', [], states)])
  await showDetails(view, 'update-readme')
  assert.deepEqual(strip(view, 'update-readme'), [
    ['Tasks', true, true],
    ['Proposal', false, false],
    ['Specs', false, true],
    ['Design', false, false],
  ])
  await done(view)
})

test('keeps the given order of artifacts other than tasks, and of artifacts without tasks', async () => {
  const view = await mountWith([
    change(
      'with-tasks',
      [],
      [
        { id: 'design', status: 'done' },
        { id: 'tasks', status: 'ready' },
        { id: 'proposal', status: 'done' },
      ]
    ),
    change(
      'without-tasks',
      [],
      [
        { id: 'specs', status: 'done' },
        { id: 'proposal', status: 'done' },
      ]
    ),
  ])
  await showDetails(view, 'with-tasks')
  await showDetails(view, 'without-tasks')
  assert.deepEqual(strip(view, 'with-tasks'), [
    ['Tasks', true, false],
    ['Design', false, false],
    ['Proposal', false, false],
  ])
  assert.deepEqual(strip(view, 'without-tasks'), [
    ['Specs', false, false],
    ['Proposal', false, false],
  ])
  await done(view)
})

test("writes an artifact's name as its id with a capital first letter", () => {
  assert.deepEqual(['tasks', 'proposal', 'specs', 'design', ''].map(artifactName), [
    'Tasks',
    'Proposal',
    'Specs',
    'Design',
    '',
  ])
})

/** The boxes among `children`, leaving out strings and empty slots. */
function boxes(children: TreeSnapshot['children']): TreeSnapshot[] {
  return ((children ?? []) as (TreeSnapshot | string | null)[]).filter(
    (child): child is TreeSnapshot => typeof child === 'object' && child !== null
  )
}

/**
 * A progress line as [width, what it draws]: Orca's Progress as ['Progress', label, labelHidden,
 * value] once any task is checked; before then the empty box itself as ['empty', height, radius,
 * background, border, children]; and anything else as null.
 */
function describeLine(line: TreeSnapshot | undefined) {
  if (!line) return null
  const inner = boxes(line.children)[0]
  if (inner?.type === 'Progress') {
    return [line.props?.width, ['Progress', inner.props?.label, inner.props?.labelHidden, inner.props?.value]]
  }
  if (line.props?.background !== undefined) {
    const { height, radius, background, border } = line.props
    return [line.props?.width, ['empty', height, radius, background, border, boxes(line.children).length]]
  }
  return [line.props?.width, null]
}

/**
 * A change's full-width progress row, in the details keyed under `prefix` (its page's by default, or
 * the list's with 'changes'), as [its line (see `describeLine`), its text]; null without one.
 */
function progress(view: TestPanel, name: string, prefix = 'change-page') {
  const row = nodes(view).find((node) => node.key === `${prefix}-progress-${name}`)
  if (!row) return null
  const line = boxes(boxes(row.children).at(-1)?.children)[0]
  return [describeLine(line), text(view, `${prefix}-progress-${name}`)]
}

/** Opens a change's page, by the change's key, from the button at its row's end. */
const openPage = (view: TestPanel, key: string) => view.press({ testId: `changes-open-${key}` })
/** Goes back from it to the list. */
const goBack = (view: TestPanel) => view.press({ testId: 'change-page-back' })

/** A count's progress line, after the count's text (see `describeLine`). */
function countLine(view: TestPanel, testId: string) {
  const badge = nodes(view).find((node) => node.key === testId)
  return describeLine(boxes(badge?.children)[1])
}

/** Before any task is checked: a plain 8px pill of muted background, with no border and no fill. */
const empty = ['empty', 8, 'full', 'muted', undefined, 0]
/** Orca's Progress for `checked` of `total` tasks, filled to `value` percent, its label hidden. */
const bar = (value: number, checked: number, total: number) => [
  'Progress',
  `${checked} of ${total} tasks done`,
  true,
  value,
]

test("shows the share of checked tasks as a line, under the artifacts in the list and in the dashboard on a change's page", async () => {
  const view = await mountWith(
    [worker(), worker(true), change('add-view-switcher')].map((item, i) => ({
      ...item,
      name: ['under-way', 'further-along', 'no-tasks'][i],
    }))
  )
  /** The progress row keyed `key` as [its indent, its padding above and below, its height, its alignment]. */
  const placement = (key: string) => {
    const row = nodes(view).find((node) => node.key === key)
    return [boxes(row?.children)[0]?.props?.width, row?.props?.paddingY, row?.props?.height, row?.props?.align]
  }

  // In the list: right under the artifacts, and so before the groups, 24px in like the strip and the
  // change's name, with no padding, so it sits tight between them.
  for (const name of ['under-way', 'further-along', 'no-tasks']) await showDetails(view, name)
  assert.deepEqual(
    rowKeys(view)
      .filter((key) => /^changes-(artifacts|progress|group)-under-way/.test(key))
      .slice(0, 3),
    ['changes-artifacts-under-way', 'changes-progress-under-way', 'changes-group-under-way:1']
  )
  assert.deepEqual(progress(view, 'under-way', 'changes'), [[0, bar(33, 2, 6)], '33%'])
  assert.deepEqual(progress(view, 'further-along', 'changes'), [[0, bar(67, 4, 6)], '67%'])
  assert.equal(progress(view, 'no-tasks', 'changes'), null, 'none for a change without tasks, as it has no count')
  assert.deepEqual(placement('changes-progress-under-way'), [24, 'none', undefined, 'center'])

  // On the page: in the dashboard, and so above the artifacts, pinned as they are above the page's
  // body, which the groups open.
  await openPage(view, 'under-way')
  const keys = nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => /^change-page-(artifacts|progress|group)-/.test(key))
  assert.deepEqual(keys.slice(0, 3), [
    'change-page-progress-under-way',
    'change-page-artifacts-under-way',
    'change-page-group-under-way:1',
  ])
  const path = (key: string) => view.find({ testId: key })?.path ?? ''
  assert.ok(path('change-page-progress-under-way').includes('/change-page-dashboard/'))
  assert.ok(path('change-page-group-under-way:1').includes('/change-page-body/'))
  // Orca's Progress, filled to the checked share rounded to a whole percent, and that percentage.
  assert.deepEqual(progress(view, 'under-way'), [[0, bar(33, 2, 6)], '33%'])
  // Indented like the artifact strip, at the page's edge, and taking the rest of the row, as it
  // does: the line grows, and 8px on, as in a count, the percentage, muted 12px text, keeps its width
  // at the right edge.
  const row = nodes(view).find((node) => node.key === 'change-page-progress-under-way')
  const [gap, rest] = boxes(row?.children)
  const [line, percentage] = boxes(rest?.children)
  assert.deepEqual([gap?.props?.width, boxes(row?.children).length], [0, 2], 'no button in the row')
  // No padding, as in the list (see the spacing test below).
  assert.deepEqual(placement('change-page-progress-under-way'), [0, 'none', undefined, 'center'])
  assert.deepEqual(
    [
      rest?.props?.grow,
      rest?.props?.width,
      rest?.props?.gap,
      line?.props?.grow,
      line?.props?.width,
      percentage?.props?.shrink,
    ],
    [true, 0, 'sm', true, 0, false]
  )
  const label = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/change-page-progress-under-way/'))
  assert.deepEqual([label?.props.size, label?.props.muted], ['xs', true])
  await goBack(view)
  await openPage(view, 'further-along')
  assert.deepEqual(progress(view, 'further-along'), [[0, bar(67, 4, 6)], '67%'])
  await goBack(view)
  await openPage(view, 'no-tasks')
  assert.equal(progress(view, 'no-tasks'), null, 'none for a change without tasks, as it has no count')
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
  const rows = childKeys('changes-rows')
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

test("steps a change's task groups from the end of its artifacts in the list too, and no other change's", async () => {
  const readme = change('update-readme', [group('1. Docs', task('1.1', false)), group('2. Links', task('2.1', false))])
  const tidied = archived('2026-12-17-tidy-up', [
    group('1. One', task('1.1', true)),
    group('2. Two', task('2.1', true)),
  ])
  const view = await mountWith([worker(), readme, change('add-view-switcher')], [tidied])
  for (const name of ['update-readme', 'add-view-switcher']) await showDetails(view, name)
  // After Design and a divider, as on the change's page; without groups, only their room.
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-data-worker'), [
    33,
    false,
    ['Separator', 'changes-groups-add-data-worker'],
  ])
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-view-switcher'), [33, false, []])

  /** The button's tooltip, then the open groups of its change and of the other. */
  const shown = () => [
    view.find({ testId: 'changes-groups-add-data-worker' })?.props.tooltip,
    openGroups(view, 'add-data-worker'),
    openGroups(view, 'update-readme'),
  ]
  const press = () => view.press({ testId: 'changes-groups-add-data-worker' })
  // Each change opens with its first incomplete group open. The presses step as the page's do.
  assert.deepEqual(shown(), ['Expand all', [2], [1]])
  await press()
  assert.deepEqual(shown(), ['Collapse all', [1, 2, 3], [1]])
  await press()
  assert.deepEqual(shown(), ['Expand first incomplete', [], [1]])
  await press()
  assert.deepEqual(shown(), ['Expand all', [2], [1]])
  // The page shows the groups as the list's button left them.
  await press()
  await openPage(view, 'add-data-worker')
  assert.equal(view.find({ testId: 'change-page-groups-add-data-worker' })?.props.tooltip, 'Collapse all')
  await goBack(view)

  // An archived change's too.
  await showTab(view, 'archived')
  await showDetails(view, 'archive/2026-12-17-tidy-up')
  assert.deepEqual(openGroups(view, 'archive/2026-12-17-tidy-up'), [])
  await view.press({ testId: 'changes-groups-archive/2026-12-17-tidy-up' })
  assert.deepEqual(openGroups(view, 'archive/2026-12-17-tidy-up'), [1, 2])
  await done(view)
})

test('gives every chevron and expander the same tooltip, Expand or Collapse, and keeps their names', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  // Each of them in drawing order as [what it is, its accessible name, its tooltip]: "Expand" on each
  // closed one and "Collapse" on each open one. The row's open button is neither, nor is the button
  // that steps all the groups.
  const buttons = () =>
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/changes-list/') && !/^changes-(open|groups)-/.test(button.key ?? ''))
      .map((button) => [button.key?.replace(/-add-data-worker.*$/, ''), button.label, button.props.tooltip])
  assert.deepEqual(buttons(), [
    ['changes-details', 'Hide details for add-data-worker', 'Collapse'],
    ['changes-chevron', 'Expand 1. Worker entry', 'Expand'],
    ['changes-chevron', 'Collapse 2. Load changes', 'Collapse'],
    ['changes-expander', 'Show details for task 2.1', 'Expand'],
    ['changes-expander', 'Show details for task 2.2', 'Expand'],
    ['changes-chevron', 'Expand 3. Wire Refresh', 'Expand'],
  ])
  // A press flips the tooltip with the state.
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(buttons()[3], ['changes-expander', 'Hide details for task 2.1', 'Collapse'])
  await done(view)
})

test('draws a full line as a full Progress with a green 100%, and an empty one as a plain muted pill with a muted 0%', async () => {
  const view = await mountWith([
    change('all-done', [group('1. Done', task('1.1', true), task('1.2', true))]),
    change('not-started', [group('1. To do', task('1.1', false), task('1.2', false))]),
  ])
  /** The texts of a page's progress row, each as [its words, its size, its tone], with 'muted' for a muted one. */
  const texts = (name: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/change-page-progress-${name}/`))
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : 'full')])
  await openPage(view, 'all-done')
  assert.deepEqual(progress(view, 'all-done'), [[0, bar(100, 2, 2)], '100%'], 'a full Progress')
  assert.deepEqual(
    texts('all-done'),
    [['100%', 'xs', 'success']],
    'the percentage alone, green once every task is checked, as a count is'
  )
  await goBack(view)
  await openPage(view, 'not-started')
  assert.deepEqual(
    progress(view, 'not-started'),
    [[0, empty], '0%'],
    'no Progress, whose empty track shows a white hairline'
  )
  assert.deepEqual(texts('not-started'), [['0%', 'xs', 'muted']])
  await done(view)
})

// Task 3.3: groups, tasks, the read-only checklist and changes without tasks.

test('lists the task groups with their counts, leaving out groups without tasks', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group('1. Worker entry', task('1.1', true), task('1.2', true)),
      group('2. Load changes', task('2.1', false), task('2.2', false), task('2.3', false), task('2.4', false)),
      group('Workflow follow-up'),
    ]),
  ])
  await showDetails(view, 'add-data-worker')
  assert.equal(text(view, 'changes-group-add-data-worker:1'), '1. Worker entry 2')
  assert.equal(text(view, 'changes-group-add-data-worker:2'), '2. Load changes 0/4')
  // Each title's number is muted, as a task's is; the rest is 12px, shortened to fit, and not muted:
  // the same colour as a change's name.
  const titles = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-group-') && !item.path.includes('/changes-count-'))
  assert.deepEqual(
    titles.map((item) => [item.text, item.props.size, item.props.truncate ?? false, item.props.muted ?? false]),
    [
      ['1.', 'xs', false, true],
      ['Worker entry', 'xs', true, false],
      ['2.', 'xs', false, true],
      ['Load changes', 'xs', true, false],
    ]
  )
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    [1, 2].map((n) => count(view, `changes-count-add-data-worker:${n}`)),
    [
      [plain, ['2', 'xs', 'success']],
      [plain, ['0/4', 'xs', 'muted']],
    ],
    'each group count is plain text, green once the group is done'
  )
  assert.deepEqual(
    [1, 2].map((n) => countLine(view, `changes-count-add-data-worker:${n}`)),
    [
      [24, bar(100, 2, 2)],
      [24, empty],
    ],
    'then a progress line, full once the group is done'
  )
  assert.equal(view.find({ testId: 'changes-group-add-data-worker:3' }), null, 'no row for the notes-only group')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'))
  // Group 1 comes first, after the strip and the progress line; group 2 (open) then lists its tasks.
  assert.deepEqual(rowKeys(view).slice(1, 5), [
    'changes-artifacts-add-data-worker',
    'changes-progress-add-data-worker',
    'changes-group-add-data-worker:1',
    'changes-group-add-data-worker:2',
  ])
  await done(view)
})

test('opens and collapses a group from its chevron, named after the group', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  const chevron = () => view.find({ testId: 'changes-chevron-add-data-worker:1' })
  assert.deepEqual(
    [chevron()?.label, chevron()?.props.icon, chevron()?.props.size],
    ['Expand 1. Worker entry', 'next', 'xs']
  )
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
  assert.deepEqual(
    keys.slice(at + 1, at + 3),
    ['changes-task-add-data-worker:1:1', 'changes-task-add-data-worker:1:2'],
    'its tasks under it'
  )

  await pressChevron(view, 'add-data-worker', 1)
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:1:1' }), null, 'collapsed again')
  await done(view)
})

test('shows each task with its mark, its number and the first line of its text', async () => {
  const long =
    "Parse each change's `tasks.md` into task groups, keeping `## ` headings as titles and every `- [ ] X.Y` line as a task.\n- nested bullet\n\nVerify with fixtures."
  const view = await mountWith([
    change('add-data-worker', [group('2. Load changes', task('2.1', true), task('2.2', false, long))]),
  ])
  // Its only group holds the first unchecked task, so it is open already.
  await showDetails(view, 'add-data-worker')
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
    texts.map((item) => [
      item.text.slice(0, 5),
      item.props.size,
      item.props.tone ?? (item.props.muted ? 'muted' : ''),
      item.props.truncate ?? false,
    ]),
    [
      ['●', 'xs', 'success', false],
      ['2.1', 'xs', 'muted', false],
      ['Task ', 'xs', '', true],
      ['○', 'xs', 'muted', false],
      ['2.2', 'xs', 'muted', false],
      ['Parse', 'xs', '', true],
    ],
    'the mark, the number, then the text on one line, shortened to fit'
  )
  // The mark's left edge sits 1px before where the group's title starts, 37px in: it is drawn from
  // the left of a 16px box, so the number starts 4px after the 12px mark.
  const taskRows = nodes(view).filter((node) => node.key?.startsWith('changes-task-'))
  const indents = taskRows.map((node) => (node.children?.[0] as TreeSnapshot | undefined)?.props?.width)
  assert.deepEqual(indents, [37, 37])
  const markBoxes = taskRows.map((node) => {
    const props = (node.children?.[1] as TreeSnapshot | undefined)?.props
    return [props?.width, props?.align, props?.shrink]
  })
  assert.deepEqual(markBoxes, Array(2).fill([16, 'start', false]))
  await done(view)
})

test("keeps the checklist read-only: a task row's only control is its details expander", async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  for (let n = 1; n <= 3; n++) {
    if (!openGroups(view, 'add-data-worker').includes(n)) await pressChevron(view, 'add-data-worker', n)
  }
  const taskRows = nodes(view).filter((node) => node.key?.startsWith('changes-task-'))
  assert.equal(taskRows.length, 6, 'every task shows')
  const controls = ['Button', 'IconButton', 'Link', 'Checkbox', 'Switch', 'ListItem']
  const inside = (node: TreeSnapshot): TreeSnapshot[] =>
    (node.children ?? []).flatMap((child) => (typeof child === 'object' && child ? [child, ...inside(child)] : []))
  assert.deepEqual(
    taskRows
      .flatMap(inside)
      .filter((node) => controls.includes(node.type))
      .map((node) => [node.type, node.key]),
    ['1:1', '1:2', '2:1', '2:2', '3:1', '3:2'].map((at) => ['IconButton', `changes-expander-add-data-worker:${at}`]),
    'no checkbox, only the expander'
  )
  assert.ok(
    taskRows.every((node) => node.props?.onPress === undefined),
    'the row itself is not pressable'
  )
  await done(view)
})

test("shows and hides a task's details from the expander at the end of its row", async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  // Group 2 holds the first unchecked task, so it is open: its first task is 2.1.
  const expander = () => view.find({ testId: 'changes-expander-add-data-worker:2:1' })
  const row = nodes(view).find((node) => node.key === 'changes-task-add-data-worker:2:1')
  assert.equal(
    (row?.children?.at(-1) as TreeSnapshot | undefined)?.key,
    'changes-expander-add-data-worker:2:1',
    'at the end of the row'
  )
  assert.deepEqual(
    [expander()?.label, expander()?.props.icon, expander()?.props.size],
    ['Show details for task 2.1', 'expand', 'xs']
  )
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), null)
  const before = text(view, 'changes-task-add-data-worker:2:1')

  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual([expander()?.label, expander()?.props.icon], ['Hide details for task 2.1', 'collapse'])
  const keys = rowKeys(view)
  const at = keys.indexOf('changes-task-add-data-worker:2:1')
  assert.equal(keys[at + 1], 'changes-task-details-add-data-worker:2:1', 'right under the task')
  assert.equal(text(view, 'changes-task-details-add-data-worker:2:1'), 'Details will show up here.')
  // Lined up with the task's number: after the task's 37px indent and its 16px mark box.
  const details = nodes(view).find((node) => node.key === 'changes-task-details-add-data-worker:2:1')
  assert.equal((details?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 53)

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
      group('2. Load changes', task('1.1', false, 'Third')),
    ]),
  ])
  await showDetails(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(
    ['1:1', '1:2', '2:1'].map((at) => text(view, `changes-task-add-data-worker:${at}`)),
    ['○ 1.1 First', '○ 1.1 Second', '○ 1.1 Third'],
    'every task shows, each under its own key'
  )
  await done(view)
})

test('says "No tasks yet." under the artifacts of a change without task groups', async () => {
  const states = artifacts({ proposal: 'done', specs: 'ready', design: 'ready', tasks: 'blocked' })
  const view = await mountWith([change('add-view-switcher', [], states)])
  await showDetails(view, 'add-view-switcher')
  assert.deepEqual(rowKeys(view), [
    'changes-row-add-view-switcher',
    'changes-artifacts-add-view-switcher',
    'changes-no-tasks-add-view-switcher',
  ])
  assert.equal(text(view, 'changes-no-tasks-add-view-switcher'), 'No tasks yet.')
  const line = nodes(view).find((node) => node.key === 'changes-no-tasks-add-view-switcher')
  assert.equal((line?.children?.[0] as TreeSnapshot | undefined)?.props?.width, 38, 'where group titles start')
  await done(view)
})

// Changes without artifacts, such as those on a schema other than spec-driven.

test('starts the details of a change without artifacts with its progress row, or with "No tasks yet."', async () => {
  const view = await mountWith([
    change('try-research', [group('Tasks', task('1', true), task('2', false), task('3', false))], []),
    change('try-notes', [], []),
  ])
  await showDetails(view, 'try-research')
  await showDetails(view, 'try-notes')
  // No strip: the progress row comes right under the change's row, with 4px under it; a change
  // without tasks either shows only "No tasks yet.".
  const rows = nodes(view).find((node) => node.key === 'changes-rows')
  assert.deepEqual(
    boxes(rows?.children).map((row) => row.key),
    [
      'changes-row-try-research',
      'changes-progress-try-research',
      'changes-space-try-research',
      'changes-group-try-research:1',
      'changes-task-try-research:1:1',
      'changes-task-try-research:1:2',
      'changes-task-try-research:1:3',
      'changes-end-try-research',
      'changes-row-try-notes',
      'changes-no-tasks-try-notes',
      'changes-end-try-notes',
    ]
  )
  const space = boxes(rows?.children)[2]
  assert.deepEqual([space?.props?.height, space?.props?.shrink, boxes(space?.children).length], [4, false, 0])
  assert.deepEqual([strip(view, 'try-research'), strip(view, 'try-notes')], [[], []])
  assert.deepEqual(progress(view, 'try-research', 'changes'), [[0, bar(33, 1, 3)], '33%'])
  assert.equal(text(view, 'changes-no-tasks-try-notes'), 'No tasks yet.')
  await done(view)
})

test('splits a group title into its number and the rest', () => {
  assert.deepEqual(splitGroupTitle('1. Worker entry'), { number: '1.', name: 'Worker entry' })
  assert.deepEqual(splitGroupTitle('2.3 Parse tasks'), { number: '2.3', name: 'Parse tasks' })
  assert.deepEqual(splitGroupTitle('README'), { name: 'README' }, 'no number')
  assert.deepEqual(splitGroupTitle('1.2. Nested'), { number: '1.2.', name: 'Nested' })
  assert.deepEqual(
    splitGroupTitle('2024 roadmap'),
    { name: '2024 roadmap' },
    'a number without a dot is part of the title'
  )
})

// Task 3.4: the current group and the person's own choices.

test('opens the group with the first unchecked task and collapses the rest', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }), 'and lists its tasks')
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:1:1' }), null)
  assert.equal(view.find({ testId: 'changes-task-add-data-worker:3:1' }), null)
  await done(view)
})

test('collapses every group once every task is checked', async () => {
  const view = await mountWith([
    change('add-openspec-panel', [group('1. One', task('1.1', true)), group('2. Two', task('2.1', true))]),
  ])
  await showDetails(view, 'add-openspec-panel')
  assert.deepEqual(openGroups(view, 'add-openspec-panel'), [])
  assert.equal(rowKeys(view).filter((key) => key.startsWith('changes-task-')).length, 0)
  await done(view)
})

test('moves the open group with the work after a reload', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  await reload(view, [worker(true)])
  assert.deepEqual(openGroups(view, 'add-data-worker'), [3], 'group 2 is done: it closes and group 3 opens')
  await done(view)
})

test('keeps a group the person opened open across a reload', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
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
  await showDetails(view, 'add-data-worker')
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
      group('Docs', task('3.1', false)),
    ])
  const view = await mountWith([twins()])
  await showDetails(view, 'add-data-worker')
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
  for (const name of ['add-view-switcher', 'add-openspec-panel', 'add-data-worker', 'update-readme'])
    await showDetails(view, name)
  assert.equal(text(view, 'changes-no-tasks-add-view-switcher'), 'No tasks yet.')
  assert.deepEqual(openGroups(view, 'add-openspec-panel'), [], 'complete: every group collapsed')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'), 'its notes-only section hidden')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.deepEqual(openGroups(view, 'update-readme'), [1])
  assert.deepEqual(
    strip(view, 'update-readme'),
    [
      ['Tasks', true, false],
      ['Proposal', false, false],
      ['Specs', false, true],
      ['Design', false, false],
    ],
    'specs skipped'
  )
  await done(view)
})

// The tabs under the title row, and the archived changes, which Archived lists.

/** The panel's tabs, in order, as [name, whether it is the one that shows]. */
const tabs = (view: TestPanel) =>
  view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.path.includes('/tabs/'))
    .map((item) => [item.text, item.props.current])
/** The same, as they are while `shown` shows. */
const tabsOn = (shown: string) => ['Active', 'Archived', 'Specs'].map((name) => [name, name === shown])
const showTab = (view: TestPanel, tab: 'active' | 'archived' | 'specs') => view.press({ testId: `tab-${tab}` })
/** The changes listed, by key, in order. */
const listed = (view: TestPanel) =>
  rowKeys(view)
    .filter((key) => key.startsWith('changes-row-'))
    .map((key) => key.slice('changes-row-'.length))
/** The room kept at the right end of the strip keyed `key`, as [its width, whether it shrinks, what is in it, by key or type]. */
const stripEnd = (view: TestPanel, key: string) => {
  const end = boxes(nodes(view).find((node) => node.key === key)?.children)[2]
  return [end?.props?.width, end?.props?.shrink, boxes(end?.children).map((child) => child.key ?? child.type)]
}

/** Six archived changes, newest first. */
const sixArchived = () =>
  ['2026-12-17-f', '2026-12-16-d', '2026-12-16-e', '2026-12-15-b', '2026-12-15-c', '2026-12-14-a'].map((name) =>
    archived(name, [group('1. Work', task('1.1', true))])
  )

test('shows the active changes, the archived ones or the specs, one at a time, from the tabs under the title', async () => {
  const view = await mountWith([worker(), change('update-readme')], sixArchived().slice(0, 2))
  const active = ['add-data-worker', 'update-readme']
  assert.deepEqual([listed(view), tabs(view)], [active, tabsOn('Active')], 'the active ones until a press')
  await showTab(view, 'archived')
  assert.deepEqual([listed(view), tabs(view)], [['archive/2026-12-17-f', 'archive/2026-12-16-d'], tabsOn('Archived')])
  // Nothing reads the specs yet: a placeholder says so, without a button to another tab.
  await showTab(view, 'specs')
  assert.deepEqual([listed(view), tabs(view)], [[], tabsOn('Specs')])
  assert.deepEqual(emptyState(view), ['file-text', 'Nothing to show yet', 'Specs will show up here.', undefined])
  await showTab(view, 'active')
  assert.deepEqual([listed(view), emptyState(view), tabs(view)], [active, null, tabsOn('Active')])
  await done(view)
})

/** What an element looks like, and all in it: its type and props, whatever its key and its words. */
const look = (item: TreeSnapshot): unknown => {
  const { label, ...props } = item.props ?? {}
  return [item.type, props, boxes(item.children).map(look)]
}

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

test("draws the tabs as it draws a change's artifacts, right under the title row", async () => {
  const view = await mountWith([worker()])
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  assert.deepEqual(
    boxes(nodes(view)[0]?.children).map((child) => child.key),
    ['header', 'worktree-title', 'tabs', 'changes-dashboard', 'active-body']
  )
  /** A tab's look, but for its largest width, its share of the row, which depends on how many tabs there are. */
  const tabLook = (tab: TreeSnapshot) => {
    const { maxWidth, ...props } = tab.props ?? {}
    return look({ ...tab, props })
  }
  /** A strip of tabs: its layout and that of what it holds, its indent, its row and its button's box, then each tab's look. */
  const strip = (key: string) => {
    const [indent, row, end] = boxes(node(key)?.children)
    return {
      layout: [node(key)?.props, indent?.props, row?.props, end?.props],
      tabs: boxes(row?.children).map(tabLook),
    }
  }
  const own = strip('tabs')
  // The longest name, Archived, is shortened first, until the others take more than a third of the row.
  assert.deepEqual(
    boxes(boxes(node('tabs')?.children)[1]?.children).map((tab) => [tab.props?.shrink, tab.props?.maxWidth]),
    [
      [false, '33%'],
      [undefined, undefined],
      [false, '33%'],
    ]
  )
  await openPage(view, 'add-data-worker')
  // Its artifacts: Tasks, the current one, as Active is the tab that shows, then three to press.
  const artifacts = strip('change-page-artifacts-add-data-worker')
  assert.deepEqual([own.tabs.length, artifacts.tabs.length], [3, 4])
  assert.deepEqual(own.layout, artifacts.layout, 'in the same row, with the same gaps and room for a button')
  assert.deepEqual(own.tabs, artifacts.tabs.slice(0, 3), 'the first filled, and the names of the others muted')
  assert.notDeepEqual(own.tabs[0], own.tabs[1])
  // Between the last tab and the button, a vertical divider as tall as the tabs, 4px from each.
  // Orca's vertical Separator needs its row to have a height.
  const end = boxes(node('change-page-artifacts-add-data-worker')?.children)[2]
  assert.deepEqual(
    [end?.props?.direction, end?.props?.justify, end?.props?.gap, end?.props?.height],
    ['row', 'end', 'xs', 24]
  )
  assert.deepEqual(
    boxes(end?.children).map((child) => [child.type, child.props?.orientation]),
    [
      ['Separator', 'vertical'],
      ['IconButton', undefined],
    ]
  )
  await done(view)
})

test('gives each tab a scrolling body of its own, so that a press opens another one at its top', async () => {
  const view = await mountWith([worker()], sixArchived())
  /** What scrolls, as [its key, whether it fills the height left]. Orca keeps a box's scroll position by its key. */
  const scrolling = () =>
    nodes(view)
      .filter((node) => node.props?.scroll === 'y')
      .map((node) => [node.key, node.props?.grow])
  for (const tab of ['active', 'archived', 'specs', 'active'] as const) {
    await showTab(view, tab)
    assert.deepEqual(scrolling(), [[`${tab}-body`, true]])
  }
  await done(view)
})

test('ends the tabs with the changes button while the tab lists changes, active or archived, and keeps its room otherwise', async () => {
  const view = await mountWith([worker()], sixArchived())
  const button = ['Separator', 'changes-toggle']
  // The divider goes with it, but not their 33px, so that a press on a tab doesn't move the tabs.
  for (const [tab, shown] of [
    ['archived', button],
    ['specs', []],
    ['active', button],
  ] as const) {
    await showTab(view, tab)
    assert.deepEqual(stripEnd(view, 'tabs'), [33, false, shown], tab)
  }
  // Each tab goes by its own list.
  await reload(view, [], sixArchived())
  assert.deepEqual([stripEnd(view, 'tabs'), listed(view)], [[33, false, []], []])
  await showTab(view, 'archived')
  assert.deepEqual(stripEnd(view, 'tabs'), [33, false, button])
  await reload(view, [worker()])
  assert.deepEqual([stripEnd(view, 'tabs'), listed(view)], [[33, false, []], []])
  await done(view)
})

test("shows the tabs neither on a change's page nor under the component gallery", async () => {
  const view = await mountWith([worker()], sixArchived())
  await showTab(view, 'archived')
  await openPage(view, 'archive/2026-12-17-f')
  assert.deepEqual(tabs(view), [], "not on a change's page")
  await goBack(view)
  assert.deepEqual(tabs(view), tabsOn('Archived'), 'and back as they were left')
  await view.press({ testId: 'gallery-switch' })
  assert.deepEqual(tabs(view), [], 'nor under the component gallery')
  await done(view)
})

test('opens on the tab the person left showing, and on the active changes until the first press', async () => {
  const view = await mount(panel)
  const samples = sampleChanges.map((item) => item.name)
  const archivedSamples = sampleArchivedChanges.map((item) => `archive/${item.name}`)
  assert.deepEqual([listed(view), tabs(view)], [samples, tabsOn('Active')], '"First show"')
  await showTab(view, 'archived')
  // The archived sample changes alone, each with its date, and nothing read for them.
  assert.deepEqual([listed(view), view.host.callsOf('plugin.request')], [archivedSamples, []])
  assert.deepEqual(
    archivedSamples.map((key) => text(view, `changes-row-${key}`)),
    ['2026-12-11 pin-header-and-scroll-body 5', '2026-12-09 try-html-panel 2/3', '2026-12-08 note-panel-limits']
  )
  let kept = view.persisted.plugin
  assert.equal(kept.shownTab, 'archived', 'the choice is kept')
  await done(view)

  // "After a restart": the next run of the panel opens on it, until the person chooses another.
  const next = [
    ['specs', 'Archived', archivedSamples],
    ['active', 'Specs', []],
    ['archived', 'Active', samples],
  ] as const
  for (const [tab, opensOn, changes] of next) {
    const again = await mount(panel, { persisted: { plugin: kept } })
    assert.deepEqual([tabs(again), listed(again)], [tabsOn(opensOn), changes])
    await showTab(again, tab)
    kept = again.persisted.plugin
    assert.equal(kept.shownTab, tab)
    await done(again)
  }
})

/** A row's texts, the count's left out, as [text, size, muted, whether it shortens to fit]. */
const rowTexts = (view: TestPanel, key: string) =>
  view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes(`/changes-row-${key}/`) && !item.path.includes('/changes-count-'))
    .map((item) => [item.text, item.props.size, item.props.muted ?? false, item.props.truncate ?? false])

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
    boxes(nodes(view).find((node) => node.key === 'changes-rows')?.children)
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

/** The empty state in the list's place, as [its icon, its title, its description, its button's text], or null. */
function emptyState(view: TestPanel) {
  const empty = view.find({ type: 'EmptyState' })
  return empty && [empty.props.icon, empty.props.title, empty.props.description, text(view, 'changes-empty-switch')]
}
const noActive = ['edit', 'No active changes', 'New changes will show up here.', 'Archived changes']
const noArchived = ['package', 'No archived changes', 'Changes you archive will show up here.', 'Active changes']
const pressEmptySwitch = (view: TestPanel) => view.press({ testId: 'changes-empty-switch' })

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

test('shows an empty state without archived changes, whose button goes back to the active ones', async () => {
  const active = [change('add-view-switcher'), change('update-readme')]
  const view = await mountWith(active, [])
  assert.equal(emptyState(view), null, 'not while the active ones show')
  await showTab(view, 'archived')
  assert.deepEqual([emptyState(view), tabs(view)], [noArchived, tabsOn('Archived')])
  assert.deepEqual([view.find({ testId: 'changes-list' }), listed(view)], [null, []], 'without the active ones')
  await reload(view, active, sixArchived())
  assert.equal(emptyState(view), null, 'gone once there is one')
  await reload(view, active, [])
  await pressEmptySwitch(view)
  assert.deepEqual(
    [listed(view), emptyState(view), tabs(view)],
    [['add-view-switcher', 'update-readme'], null, tabsOn('Active')]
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
    await showTab(view, item.archived ? 'archived' : 'active')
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

test("steps the listed changes' details alone from the changes button, and on Archived goes from all to none", async () => {
  const oneTask = (done: boolean) => [group('1. Work', task('1.1', done))]
  const active = [change('all-done', oneTask(true)), change('next-up', oneTask(false)), change('later', oneTask(false))]
  const archive = [...sixArchived(), archived('2026-12-13-given-up', oneTask(false))]
  const view = await mountWith(active, archive)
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
