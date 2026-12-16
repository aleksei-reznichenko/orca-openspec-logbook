import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { progressPercent, splitGroupTitle } from './change-list'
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
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : 'full')])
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
  assert.equal(text(view, 'changes-row-add-data-worker'), 'add-data-worker 2/11', 'the count after the name')
  assert.equal(text(view, 'changes-row-add-openspec-panel'), 'add-openspec-panel 16', 'one number when every task is checked')
  assert.equal(text(view, 'changes-row-add-view-switcher'), 'add-view-switcher', 'no count without tasks')

  // No mark anywhere in the row: the count's progress line shows how far the change is.
  const marks = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-row-') && ['●', '○'].includes(item.text))
  assert.deepEqual(marks, [], 'no mark')
  // Each count is 12px text with no border or fill, keeping its width, muted until every task is
  // checked and then bright white, then a 24px progress line, 8px tall. A change without tasks has
  // no count.
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    ['add-data-worker', 'add-openspec-panel'].map((name) => count(view, `changes-count-${name}`)),
    [[plain, ['2/11', 'xs', 'muted']], [plain, ['16', 'xs', 'full']]]
  )
  assert.deepEqual(countLine(view, 'changes-count-add-data-worker'), [24, bar(18, 2, 11)])
  assert.deepEqual(countLine(view, 'changes-count-add-openspec-panel'), [24, bar(100, 16, 16)], 'full, and white')
  assert.equal(view.find({ testId: 'changes-count-add-view-switcher' }), null)
  // Either line is as wide as a task's expander, keeps its width and comes last, 8px after the
  // count, so it ends at the right edge as the expanders do and the counts end at the same place.
  const badges = nodes(view).filter((node) => node.key?.startsWith('changes-count-'))
  assert.deepEqual(
    badges.map((node) => {
      const [, line, ...rest] = boxes(node.children)
      return [node.props?.gap, line?.props?.width, line?.props?.shrink, rest.length]
    }),
    Array(2).fill(['sm', 24, false, 0])
  )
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

  // A name shows or hides its change's details, as the details button does, and opens nothing.
  await view.press({ testId: 'changes-link-add-openspec-panel' })
  assert.equal(view.find({ testId: 'changes-details-add-openspec-panel' })?.label, 'Hide details for add-openspec-panel')
  assert.ok(rowKeys(view).includes('changes-artifacts-add-openspec-panel'), 'its details show')
  assert.equal(view.find({ testId: 'changes-opened' }), null, 'nothing opens')
  await view.press({ testId: 'changes-link-add-openspec-panel' })
  assert.ok(!rowKeys(view).includes('changes-artifacts-add-openspec-panel'), 'and hide again')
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

test('ends an open change\'s details with a divider, 4px from either side, before the next change', async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // The list's rows, in order, each as [key, type, the type of its only child, its padding above
  // and below]; a row with more children than one shows its type alone.
  const rows = () => {
    const list = nodes(view).find((node) => node.key === 'changes-list')
    return boxes(boxes(list?.children)[0]?.children).map((row) => {
      const inner = boxes(row.children)
      return inner.length === 1 ? [row.key, row.type, inner[0]?.type, row.props?.paddingY] : [row.key, row.type]
    })
  }
  const end = (name: string) => [`changes-end-${name}`, 'Box', 'Separator', 'xs']
  const isEnd = (row: unknown[]) => row[2] === 'Separator'
  assert.ok(!rows().some(isEnd), 'none while every change is closed')

  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(rows().slice(-2), [end('add-data-worker'), ['changes-row-add-view-switcher', 'Box']], 'after the last task')
  // A change without tasks ends with "No tasks yet.", and the last change's details end with it too.
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(rows().slice(-2), [['changes-no-tasks-add-view-switcher', 'Box'], end('add-view-switcher')])

  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(rows().filter(isEnd), [end('add-view-switcher')], 'gone with the details')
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
  assert.deepEqual(rowKeys(view).slice(0, 4), [
    'changes-row-add-data-worker',
    'changes-artifacts-add-data-worker',
    'changes-progress-add-data-worker',
    'changes-group-add-data-worker:1'
  ], 'the progress line between the artifacts and the groups')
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

/** A change's full-width progress row as [its line (see `describeLine`), its text]; null without one. */
function progress(view: TestPanel, name: string) {
  const row = nodes(view).find((node) => node.key === `changes-progress-${name}`)
  if (!row) return null
  const line = boxes(boxes(row.children).at(-1)?.children)[0]
  return [describeLine(line), text(view, `changes-progress-${name}`)]
}

/** A count's progress line, after the count's text (see `describeLine`). */
function countLine(view: TestPanel, testId: string) {
  const badge = nodes(view).find((node) => node.key === testId)
  return describeLine(boxes(badge?.children)[1])
}

/** Before any task is checked: a plain 8px pill of muted background, with no border and no fill. */
const empty = ['empty', 8, 'full', 'muted', undefined, 0]
/** Orca's Progress for `checked` of `total` tasks, filled to `value` percent, its label hidden. */
const bar = (value: number, checked: number, total: number) => ['Progress', `${checked} of ${total} tasks done`, true, value]

test('shows the share of checked tasks as a line under the artifacts, then its numbers', async () => {
  const view = await mountWith([worker(), worker(true), change('add-view-switcher')].map((item, i) => ({ ...item, name: ['under-way', 'further-along', 'no-tasks'][i] })))
  for (const name of ['under-way', 'further-along', 'no-tasks']) await pressDetails(view, name)
  const keys = rowKeys(view)
  assert.equal(keys[keys.indexOf('changes-artifacts-under-way') + 1], 'changes-progress-under-way', 'right under the artifacts')
  assert.equal(keys[keys.indexOf('changes-progress-under-way') + 1], 'changes-group-under-way:1', 'and before the groups')
  // Orca's Progress, filled to the checked share rounded to a whole percent; the numbers follow it.
  assert.deepEqual(progress(view, 'under-way'), [[0, bar(33, 2, 6)], '2/6 · 33%'])
  assert.deepEqual(progress(view, 'further-along'), [[0, bar(67, 4, 6)], '4/6 · 67%'])
  assert.equal(progress(view, 'no-tasks'), null, 'none for a change without tasks, as it has no count')
  // Indented like the artifact strip and taking the rest of the row, as it does: the line grows,
  // and 8px on, as in a count, the numbers, muted 12px text, keep their width at the right edge.
  const row = nodes(view).find((node) => node.key === 'changes-progress-under-way')
  const [gap, rest] = boxes(row?.children)
  const [line, numbers] = boxes(rest?.children)
  assert.deepEqual([gap?.props?.width, row?.props?.paddingY, boxes(row?.children).length], [16, 'xs', 2], 'no button in the row')
  assert.deepEqual(
    [rest?.props?.grow, rest?.props?.width, rest?.props?.gap, line?.props?.grow, line?.props?.width, numbers?.props?.shrink],
    [true, 0, 'sm', true, 0, false]
  )
  const label = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/changes-progress-under-way/'))
  assert.deepEqual([label?.props.size, label?.props.muted], ['xs', true])
  await done(view)
})

test('gives every chevron and expander the same tooltip, Expand or Collapse, and keeps their names', async () => {
  const view = await mountWith([worker()])
  await pressDetails(view, 'add-data-worker')
  // Every button in drawing order as [what it is, its accessible name, its tooltip]: "Expand" on
  // each closed chevron and expander and "Collapse" on each open one.
  const buttons = () =>
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/changes-list/'))
      .map((button) => [button.key?.replace(/-add-data-worker.*$/, ''), button.label, button.props.tooltip])
  assert.deepEqual(buttons(), [
    ['changes-details', 'Hide details for add-data-worker', 'Collapse'],
    ['changes-chevron', 'Expand 1. Worker entry', 'Expand'],
    ['changes-chevron', 'Collapse 2. Load changes', 'Collapse'],
    ['changes-expander', 'Show details for task 2.1', 'Expand'],
    ['changes-expander', 'Show details for task 2.2', 'Expand'],
    ['changes-chevron', 'Expand 3. Wire Refresh', 'Expand']
  ])
  // A press flips the tooltip with the state.
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(buttons()[3], ['changes-expander', 'Hide details for task 2.1', 'Collapse'])
  await done(view)
})

test('draws a full line as a full Progress with bright numbers, and an empty one as a plain muted pill', async () => {
  const view = await mountWith([
    change('all-done', [group('1. Done', task('1.1', true), task('1.2', true))]),
    change('not-started', [group('1. To do', task('1.1', false), task('1.2', false))])
  ])
  await pressDetails(view, 'all-done')
  await pressDetails(view, 'not-started')
  assert.deepEqual(progress(view, 'all-done'), [[0, bar(100, 2, 2)], '2/2 · 100%'], 'a full Progress')
  // The numbers' text and, inside it, the dot's, each as [its children, with '<Text>' for the dot's
  // text, size, muted].
  const numbers = (name: string) => {
    const row = nodes(view).find((node) => node.key === `changes-progress-${name}`)
    const under = (node: TreeSnapshot): TreeSnapshot[] => boxes(node.children).flatMap((child) => [child, ...under(child)])
    return (row ? under(row) : [])
      .filter((node) => node.type === 'Text')
      .map((node) => [
        (node.children ?? []).map((child) => (typeof child === 'string' ? child : '<Text>')),
        node.props?.size,
        node.props?.muted ?? false
      ])
  }
  assert.deepEqual(
    numbers('all-done'),
    [[['2/2', '<Text>', '100%'], 'xs', false], [[' · '], 'xs', true]],
    'numbers bright white once every task is checked, as a count is, and the dot between them muted'
  )
  assert.deepEqual(numbers('not-started'), [[['0/2', '<Text>', '0%'], 'xs', true], [[' · '], 'xs', true]], 'all muted until then')
  assert.deepEqual(progress(view, 'not-started'), [[0, empty], '0/2 · 0%'], 'no Progress, whose empty track shows a white hairline')
  await done(view)
})

test('fills a progress line to the rounded share, but only an empty count shows none and only a full one all', () => {
  assert.deepEqual([progressPercent(2, 6), progressPercent(4, 6), progressPercent(2, 11)], [33, 67, 18])
  assert.deepEqual([progressPercent(0, 4), progressPercent(4, 4)], [0, 100])
  assert.equal(progressPercent(1, 300), 1, 'a checked task always shows')
  assert.equal(progressPercent(299, 300), 99, 'an unchecked task always shows')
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
      ['1.', 'xs', false, true], ['Worker entry', 'xs', true, false],
      ['2.', 'xs', false, true], ['Load changes', 'xs', true, false]
    ]
  )
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    [1, 2].map((n) => count(view, `changes-count-add-data-worker:${n}`)),
    [[plain, ['2', 'xs', 'full']], [plain, ['0/4', 'xs', 'muted']]],
    'each group count is plain text, bright white once the group is done'
  )
  assert.deepEqual(
    [1, 2].map((n) => countLine(view, `changes-count-add-data-worker:${n}`)),
    [[24, bar(100, 2, 2)], [24, empty]],
    'then a progress line, full once the group is done'
  )
  assert.equal(view.find({ testId: 'changes-group-add-data-worker:3' }), null, 'no row for the notes-only group')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'))
  // Group 1 comes first, after the strip and the progress line; group 2 (open) then lists its tasks.
  assert.deepEqual(rowKeys(view).slice(1, 5), [
    'changes-artifacts-add-data-worker',
    'changes-progress-add-data-worker',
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
