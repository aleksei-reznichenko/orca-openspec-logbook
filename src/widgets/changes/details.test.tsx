// A change's details (src/widgets/changes/details.tsx), shown under its row in the list of the mounted panel.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, test } from 'orca/testing'
import type { Change } from '../../shared/openspec'
import {
  archived,
  artifacts,
  bar,
  boxes,
  change,
  count,
  countLine,
  done,
  goBack,
  group,
  localTime,
  mountPanel,
  mountWith,
  nodes,
  openGroups,
  openPage,
  pinTimeZone,
  pressChevron,
  pressDetails,
  progress,
  reload,
  remount,
  rowKeys,
  showAll,
  showDetails,
  showTab,
  startOf,
  stripEnd,
  task,
  text,
  treeRows,
  worker,
} from '../../testing'
import { artifactName, splitGroupTitle, taskLine, taskText } from './details'

// Archive times are read in a known zone (see `pinTimeZone`).
pinTimeZone()

/** Each entry of a change's strip, as its list row: [name, current, disabled]. */
function strip(view: TestPanel, name: string, prefix = 'changes') {
  return view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.path.includes(`/${prefix}-artifacts-${name}/`))
    .map((item) => [item.text, item.props.current, item.props.disabled ?? false])
}

/** Each entry of a change's Artifacts row, as its list row: [name, current, disabled]. */
function artifactRow(view: TestPanel, name: string, prefix = 'changes') {
  return view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.path.includes(`/${prefix}-artifact-row-${name}/`))
    .map((item) => [item.text, item.props.current, item.props.disabled ?? false])
}

/** The names of the current entries of a change's strip and of its Artifacts row, the strip's first. */
function currentEntries(view: TestPanel, name: string, prefix = 'changes') {
  const current = (entries: unknown[][]) => entries.flatMap(([entry, isCurrent]) => (isCurrent ? [entry] : []))
  return [...current(strip(view, name, prefix)), ...current(artifactRow(view, name, prefix))]
}

/** How the boxes around a strip's entries size them: [grow, width, minWidth, shrink, maxWidth]. */
function entryWidths(view: TestPanel, key: string) {
  const line = boxes(nodes(view).find((node) => node.key === key)?.children)[1]
  return boxes(line?.children).map(({ props }) => [
    props?.grow,
    props?.width,
    props?.minWidth,
    props?.shrink,
    props?.maxWidth,
  ])
}

/** An entry that keeps its width, in a strip of `count`, and one that is shortened first (see `tabStrip`). */
const keepsWidth = (count: number) => [true, undefined, 0, false, `${Math.floor(100 / count)}%`]
const shortens = [true, undefined, 0, undefined, undefined]

/**
 * The one line of text in the row keyed `key`, its prefix drawn inside it (see `inlineLine` in
 * src/shared/ui/tree.tsx), as [prefix, prefix muted, the rest, size, shortened, the rest muted]. The
 * harness's `findAll` leaves out a Text that holds another, so this reads the row's snapshot.
 */
function line(view: TestPanel, key: string) {
  const inside = (node: TreeSnapshot): TreeSnapshot[] =>
    (node.children ?? []).flatMap((child) => (typeof child === 'object' && child ? [child, ...inside(child)] : []))
  const row = nodes(view).find((node) => node.key === key)
  const isText = (child: unknown): child is TreeSnapshot =>
    typeof child === 'object' && child !== null && (child as TreeSnapshot).type === 'Text'
  const outer = (row ? inside(row) : []).find((node) => node.type === 'Text' && (node.children ?? []).some(isText))
  const [prefix, rest] = (outer?.children ?? []) as [TreeSnapshot | undefined, string | undefined]
  return [
    prefix?.children?.join(''),
    prefix?.props?.muted ?? false,
    rest,
    outer?.props?.size,
    outer?.props?.truncate ?? false,
    outer?.props?.muted ?? false,
  ]
}

// The artifact strip: change-list's "Artifact strip".

test('shows Tasks, Spent and Artifacts after the progress row, as list rows on one row, then the open and groups buttons', async () => {
  // "Artifacts in progress".
  const states = artifacts({ proposal: 'done', specs: 'done', design: 'done', tasks: 'ready' })
  // With a timing log, so Spent is enabled too.
  const view = await mountWith([
    { ...change('add-data-worker', [group('1. Work', task('1.1', false))], states), busyMs: 60_000 },
  ])
  await showDetails(view, 'add-data-worker')
  assert.deepEqual(
    rowKeys(view).slice(0, 4),
    [
      'changes-row-add-data-worker',
      'changes-progress-add-data-worker',
      'changes-artifacts-add-data-worker',
      'changes-group-add-data-worker:1',
    ],
    'the progress line, then the strip, then the groups'
  )
  assert.deepEqual(
    strip(view, 'add-data-worker'),
    [
      ['Tasks', true, false],
      ['Spent', false, false],
      ['Artifacts', false, false],
    ],
    'Tasks comes first and is the current entry, as nobody chose a view'
  )
  assert.equal(text(view, 'changes-artifacts-add-data-worker'), 'Tasks Spent Artifacts')
  // After the divider, the open and groups buttons, and no zap button any more.
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-data-worker'), [
    61,
    false,
    ['Separator', 'changes-open-add-data-worker', 'changes-groups-add-data-worker'],
  ])
  assert.equal(
    view.findAll({ type: 'IconButton' }).some((button) => button.props.icon === 'zap'),
    false,
    'no zap button'
  )
  // Each row's list is named as its row reads, while keys keep the entry's id.
  assert.deepEqual(
    nodes(view)
      .filter((node) => node.key?.startsWith('changes-artifact-slot-add-data-worker:'))
      .map((slot) => [slot.key, (slot.children?.[0] as TreeSnapshot | undefined)?.props?.label]),
    [
      ['changes-artifact-slot-add-data-worker:tasks', 'Tasks'],
      ['changes-artifact-slot-add-data-worker:spent', 'Spent'],
      ['changes-artifact-slot-add-data-worker:artifacts', 'Artifacts'],
    ]
  )

  // All on one row: each is as wide as its name needs plus an equal share of the room left. The strip
  // starts 24px in, where the change's name does after its 24px details button, so the rows' left
  // edges line up with the name.
  const row = nodes(view).find((node) => node.key === 'changes-artifacts-add-data-worker')
  assert.equal(startOf(view, 'changes-artifacts-add-data-worker'), 24, 'indented 24px')
  const entries = row?.children?.[1] as TreeSnapshot | undefined
  assert.equal(entries?.props?.wrap, undefined, 'no wrapping')
  // "A narrow panel": once the names don't fit, the longest, Artifacts, is shortened first: the others
  // keep their width, until that is more than a third of the row.
  assert.deepEqual(entryWidths(view, 'changes-artifacts-add-data-worker'), [keepsWidth(3), keepsWidth(3), shortens])
  const names = view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-artifacts-'))
  assert.deepEqual(
    names.map((item) => [item.text, item.props.size, item.props.truncate, item.props.muted, item.props.weight]),
    [
      ['Tasks', 'xs', true, false, 'semibold'],
      ['Spent', 'xs', true, true, undefined],
      ['Artifacts', 'xs', true, true, undefined],
    ],
    "muted, except the current entry's, which is semibold"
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
    Array(3).fill([12, 0, 'center', 16, false, '100%'])
  )
  await done(view)
})

test('disables Tasks while its artifact is blocked or skipped, and Artifacts while all of its own are', async () => {
  const view = await mountWith([
    // "Blocked and skipped artifacts".
    change('update-readme', [], artifacts({ proposal: 'done', specs: 'skipped', design: 'ready', tasks: 'blocked' })),
    // "Every planning artifact blocked", on another schema.
    change(
      'all-blocked',
      [],
      [
        { id: 'tasks', status: 'ready' },
        { id: 'brief', status: 'blocked' },
        { id: 'plan', status: 'skipped' },
      ]
    ),
    // "Tasks as the only artifact".
    { ...change('only-tasks', [], [{ id: 'tasks', status: 'ready' }]), busyMs: 60_000 },
  ])
  for (const name of ['update-readme', 'all-blocked', 'only-tasks']) await showDetails(view, name)
  assert.deepEqual(strip(view, 'update-readme'), [
    ['Tasks', true, true],
    ['Spent', false, true],
    ['Artifacts', false, false],
  ])
  assert.deepEqual(strip(view, 'all-blocked'), [
    ['Tasks', true, false],
    ['Spent', false, true],
    ['Artifacts', false, true],
  ])
  assert.deepEqual(strip(view, 'only-tasks'), [
    ['Tasks', true, false],
    ['Spent', false, false],
  ])
  await done(view)
})

// change-list's "Spent entry".

test('enables Spent only for a change with a timing log', async () => {
  // "A change with a timing log", "A rough span only" and "No time at all".
  const work = [group('1. Work', task('1.1', false))]
  const view = await mountWith([
    { ...change('logged', work), busyMs: 13 * 60_000 },
    { ...change('span-only', work), created: '2026-12-17' },
    change('no-time', work),
  ])
  for (const name of ['logged', 'span-only', 'no-time']) await showDetails(view, name)
  assert.deepEqual(
    ['logged', 'span-only', 'no-time'].map((name) => strip(view, name)[1]),
    [
      ['Spent', false, false],
      ['Spent', false, true],
      ['Spent', false, true],
    ]
  )
  await done(view)
})

test('keeps the task groups and Tasks current when a disabled entry is pressed', async () => {
  // "A disabled entry", in "Change views".
  const work = [group('1. Plan', task('1.1', true)), group('2. Build', task('2.1', false))]
  const view = await mountWith([change('no-log', work)])
  await showDetails(view, 'no-log')
  const shown = () => [
    currentEntries(view, 'no-log'),
    rowKeys(view).filter((key) => /^changes-(group|task|view|time)-no-log/.test(key)),
  ]
  const before = shown()
  assert.deepEqual(before, [['Tasks'], ['changes-group-no-log:1', 'changes-group-no-log:2', 'changes-task-no-log:2:1']])
  await assert.rejects(view.press({ testId: 'changes-artifact-no-log:spent' }), /disabled/)
  assert.deepEqual(shown(), before)
  await done(view)
})

test('marks the chosen entry, keeps Spent on a second press, and shows Tasks while the chosen one is disabled', async () => {
  // "Showing the time" and "Back to Tasks from the time", and "An entry disabled since" in "Remembered view".
  const work = [group('1. Work', task('1.1', false))]
  const logged = { ...change('logged', work), busyMs: 13 * 60_000 }
  const view = await mountWith([logged])
  await showDetails(view, 'logged')
  assert.deepEqual(currentEntries(view, 'logged'), ['Tasks'])
  await view.press({ testId: 'changes-artifact-logged:spent' })
  assert.deepEqual(currentEntries(view, 'logged'), ['Spent'])
  // Its Spent view: no sample breakdown is kept for this change (see `sampleTimings`).
  assert.equal(text(view, 'changes-time-none-logged'), 'No timing log.')
  // A second press changes nothing, as for any tab.
  await view.press({ testId: 'changes-artifact-logged:spent' })
  assert.deepEqual(currentEntries(view, 'logged'), ['Spent'])
  assert.equal(text(view, 'changes-time-none-logged'), 'No timing log.')
  // Its timing log goes: Spent is disabled, so Tasks shows; once the log is back, Spent shows again.
  await reload(view, [{ ...logged, busyMs: undefined }])
  assert.deepEqual(currentEntries(view, 'logged'), ['Tasks'])
  await reload(view, [logged])
  assert.deepEqual(currentEntries(view, 'logged'), ['Spent'])
  // Tasks goes back to the groups.
  await view.press({ testId: 'changes-artifact-logged:tasks' })
  assert.deepEqual(currentEntries(view, 'logged'), ['Tasks'])
  assert.deepEqual(openGroups(view, 'logged'), [1], 'the groups again')
  await done(view)
})

// change-list's "Change views" and "Artifacts row".

test("shows the view of the entry pressed in a change's strip, and of the artifact pressed in its row, for that change alone", async () => {
  const work = () => [group('1. Plan', task('1.1', true)), group('2. Build', task('2.1', false))]
  const view = await mountWith([change('first', work()), change('second', work()), change('empty', [])])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  for (const name of ['first', 'second', 'empty']) await showDetails(view, name)
  /** The keys of the rows under a change's strip and progress row: its view's. */
  const under = (name: string) =>
    rowKeys(view).filter(
      (key) =>
        /^changes-(group|task|no-tasks|view|artifact-row)-/.test(key)
        && (key.endsWith(`-${name}`) || key.includes(`-${name}:`))
    )
  assert.deepEqual(under('first'), ['changes-group-first:1', 'changes-group-first:2', 'changes-task-first:2:1'])
  await pressChevron(view, 'first', 1)

  // "Choosing Proposal": Artifacts shows its row, then the proposal, here none, in place of the groups (what a
  // proposal shows is in proposal-view.test.tsx).
  await view.press({ testId: 'changes-artifact-first:artifacts' })
  assert.deepEqual(under('first'), ['changes-artifact-row-first', 'changes-view-first'])
  assert.deepEqual(artifactRow(view, 'first'), [
    ['Proposal', true, false],
    ['Specs', false, false],
    ['Design', false, false],
  ])
  assert.equal(text(view, 'changes-view-first'), 'No proposal yet.')
  // The row starts where the strip does, and spans the row's width, keeping only the place at its end of the
  // button that opens a proposal's file.
  assert.equal(startOf(view, 'changes-artifact-row-first'), 24)
  assert.deepEqual(stripEnd(view, 'changes-artifact-row-first'), [33, false, []])
  // "A narrow row": Proposal, the longest name, is shortened first.
  assert.deepEqual(entryWidths(view, 'changes-artifact-row-first'), [shortens, keepsWidth(3), keepsWidth(3)])

  // "Choosing Design": its muted line, and Design current in the row while Artifacts is in the strip.
  await view.press({ testId: 'changes-artifact-choice-first:design' })
  const placeholder = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/changes-view-first/'))
  assert.deepEqual(
    [placeholder?.text, placeholder?.props.size, placeholder?.props.muted],
    ['Design will show here.', 'xs', true]
  )
  assert.deepEqual(currentEntries(view, 'first'), ['Artifacts', 'Design'])
  assert.equal(
    startOf(view, 'changes-view-first'),
    startOf(view, 'changes-no-tasks-empty'),
    'where "No tasks yet." starts'
  )
  // "One change's view": the other change still shows its groups, and no row.
  assert.deepEqual(under('second'), ['changes-group-second:1', 'changes-group-second:2', 'changes-task-second:2:1'])

  // Specs: its own line.
  await view.press({ testId: 'changes-artifact-choice-first:specs' })
  assert.equal(text(view, 'changes-view-first'), 'Specs will show here.')

  // "Back to Tasks": the groups as the person left them, the first open too, and no row.
  await view.press({ testId: 'changes-artifact-first:tasks' })
  assert.deepEqual(openGroups(view, 'first'), [1, 2])
  assert.equal(view.find({ testId: 'changes-artifact-row-first' }), null)
  // "The last choice comes back": Artifacts shows Specs again.
  await view.press({ testId: 'changes-artifact-first:artifacts' })
  assert.deepEqual(currentEntries(view, 'first'), ['Artifacts', 'Specs'])
  await done(view)
})

test('disables blocked and skipped artifacts in the row, and shows the first enabled one once the chosen one is', async () => {
  // "Blocked and skipped artifacts in the row" and "A choice disabled since".
  const work = [group('1. Work', task('1.1', false))]
  const view = await mountWith([
    change('blocked', work, artifacts({ proposal: 'done', specs: 'skipped', design: 'blocked', tasks: 'ready' })),
    change('later', work),
  ])
  await showDetails(view, 'blocked')
  await view.press({ testId: 'changes-artifact-blocked:artifacts' })
  assert.deepEqual(artifactRow(view, 'blocked'), [
    ['Proposal', true, false],
    ['Specs', false, true],
    ['Design', false, true],
  ])
  await assert.rejects(view.press({ testId: 'changes-artifact-choice-blocked:specs' }), /disabled/)
  await assert.rejects(view.press({ testId: 'changes-artifact-choice-blocked:design' }), /disabled/)
  assert.equal(text(view, 'changes-view-blocked'), 'No proposal yet.')

  await showDetails(view, 'later')
  await view.press({ testId: 'changes-artifact-later:artifacts' })
  await view.press({ testId: 'changes-artifact-choice-later:specs' })
  const skipsSpecs = artifacts({ proposal: 'done', specs: 'skipped', design: 'done', tasks: 'ready' })
  await reload(view, [change('blocked', work), change('later', work, skipsSpecs)])
  assert.deepEqual(currentEntries(view, 'later'), ['Artifacts', 'Proposal'])
  assert.equal(text(view, 'changes-view-later'), 'No proposal yet.')
  // Once Specs is back, the remembered choice shows again.
  await reload(view, [change('blocked', work), change('later', work)])
  assert.deepEqual(currentEntries(view, 'later'), ['Artifacts', 'Specs'])
  await done(view)
})

test("shows a change's view on its page too, and the view chosen on one on the other", async () => {
  const work = [group('1. Plan', task('1.1', true)), group('2. Build', task('2.1', false))]
  const view = await mountWith([{ ...change('logged', work), busyMs: 13 * 60_000 }])
  await openPage(view, 'logged')
  await view.press({ testId: 'change-page-artifact-logged:artifacts' })
  await view.press({ testId: 'change-page-artifact-choice-logged:specs' })
  assert.equal(text(view, 'change-page-view-logged'), 'Specs will show here.')
  assert.equal(view.find({ testId: 'change-page-group-logged:1' }), null, 'in place of the groups')
  assert.ok(view.find({ testId: 'change-page-progress-logged' }), 'the dashboard keeps its progress row')
  await view.press({ testId: 'change-page-artifact-logged:spent' })
  assert.equal(text(view, 'change-page-time-none-logged'), 'No timing log.', 'its Spent view')
  assert.deepEqual(currentEntries(view, 'logged', 'change-page'), ['Spent'])
  await goBack(view)
  await showDetails(view, 'logged')
  assert.equal(text(view, 'changes-time-none-logged'), 'No timing log.', 'the same view in the list')
  // "The chosen view carries over": the artifact chosen on the page shows in the list's Artifacts row.
  await view.press({ testId: 'changes-artifact-logged:artifacts' })
  assert.deepEqual(currentEntries(view, 'logged'), ['Artifacts', 'Specs'])
  assert.equal(text(view, 'changes-view-logged'), 'Specs will show here.')
  await done(view)
})

test('shows the groups button only with the Tasks view, and its empty place on Specs, keeping the tabs in place', async () => {
  const view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  const before = entryWidths(view, 'changes-artifacts-add-data-worker')
  await view.press({ testId: 'changes-artifact-add-data-worker:artifacts' })
  // The proposal's sections have a button of their own there.
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-data-worker'), [
    61,
    false,
    ['Separator', 'changes-open-add-data-worker', 'changes-sections-add-data-worker'],
  ])
  await view.press({ testId: 'changes-artifact-choice-add-data-worker:specs' })
  // The open button keeps its place, and the divider before it, while the groups button's room stays empty.
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-data-worker'), [
    61,
    false,
    ['Separator', 'changes-open-add-data-worker', 'Box'],
  ])
  assert.deepEqual(entryWidths(view, 'changes-artifacts-add-data-worker'), before, 'the tabs keep their places')
  // On the page, the groups button's room stays empty, with no divider while it holds nothing.
  await openPage(view, 'add-data-worker')
  assert.deepEqual(stripEnd(view, 'change-page-artifacts-add-data-worker'), [33, false, []])
  await view.press({ testId: 'change-page-artifact-add-data-worker:tasks' })
  assert.deepEqual(stripEnd(view, 'change-page-artifacts-add-data-worker'), [
    33,
    false,
    ['Separator', 'change-page-groups-add-data-worker'],
  ])
  await done(view)
})

// change-list's "Remembered view".

test("shows a change's chosen view again when its details show again and when the panel shows again", async () => {
  // "Hidden and shown again" and "Details hidden and shown".
  let view = await mountWith([worker()])
  await showDetails(view, 'add-data-worker')
  await view.press({ testId: 'changes-artifact-add-data-worker:artifacts' })
  await view.press({ testId: 'changes-artifact-choice-add-data-worker:specs' })
  await pressDetails(view, 'add-data-worker')
  await showDetails(view, 'add-data-worker')
  assert.equal(text(view, 'changes-view-add-data-worker'), 'Specs will show here.')
  await view.press({ testId: 'changes-artifact-choice-add-data-worker:design' })
  view = await remount(view)
  await showDetails(view, 'add-data-worker')
  assert.deepEqual(currentEntries(view, 'add-data-worker'), ['Artifacts', 'Design'])
  assert.equal(text(view, 'changes-view-add-data-worker'), 'Design will show here.')
  // The artifact stays through Tasks and another panel run.
  await view.press({ testId: 'changes-artifact-add-data-worker:tasks' })
  view = await remount(view)
  await showDetails(view, 'add-data-worker')
  await view.press({ testId: 'changes-artifact-add-data-worker:artifacts' })
  assert.deepEqual(currentEntries(view, 'add-data-worker'), ['Artifacts', 'Design'])
  await done(view)
})

test('shows a view saved before the Artifacts entry as Artifacts with that artifact, and a saved Time view as Spent', async () => {
  // "A view saved before the Artifacts entry".
  const memory = { 'add-data-worker': { details: true, view: 'design' }, logged: { details: true, view: 'time' } }
  const view = await mountWith(
    [worker(), { ...change('logged', [group('1. Work', task('1.1', false))]), busyMs: 60_000 }],
    [],
    { persisted: { plugin: { memory: { scopes: { sample: { changes: memory } }, recent: ['sample'] } } } }
  )
  assert.deepEqual(currentEntries(view, 'add-data-worker'), ['Artifacts', 'Design'])
  assert.equal(text(view, 'changes-view-add-data-worker'), 'Design will show here.')
  assert.deepEqual(currentEntries(view, 'logged'), ['Spent'])
  await done(view)
})

test('keeps the given order of artifacts other than tasks in the row, and a strip without Tasks for a change without it', async () => {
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
    ['Spent', false, true],
    ['Artifacts', false, false],
  ])
  assert.deepEqual(strip(view, 'without-tasks'), [
    ['Spent', false, true],
    ['Artifacts', false, false],
  ])
  await view.press({ testId: 'changes-artifact-with-tasks:artifacts' })
  await view.press({ testId: 'changes-artifact-without-tasks:artifacts' })
  assert.deepEqual(artifactRow(view, 'with-tasks'), [
    ['Design', true, false],
    ['Proposal', false, false],
  ])
  assert.deepEqual(artifactRow(view, 'without-tasks'), [
    ['Specs', true, false],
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

/** Before any task is checked: a plain 5px pill of muted background, with no border and no fill. */
const empty = ['empty', 5, 'full', 'muted', undefined, 0]

/** The tone that fills the progress line in the row keyed `key`, or null for an empty line. */
function fillOf(view: TestPanel, key: string): unknown {
  const all = (node: TreeSnapshot): TreeSnapshot[] => [node, ...boxes(node.children).flatMap(all)]
  const row = nodes(view).find((node) => node.key === key)
  const line = row && all(row).find((node) => boxes(node.children)[0]?.type === 'Progress')
  return boxes(line?.children)[1]?.props?.border ?? null
}

test('fills the lines of changes and groups in yellow while tasks are left, and in the accent once all are checked', async () => {
  const [ticked, left] = [task('1.1', true), task('1.2', false)]
  const groups = [group('1. All', ticked, ticked), group('2. Some', ticked, left), group('3. None', left)]
  const view = await mountWith(
    [change('active-part', groups), change('active-done', [group('1. All', ticked)])],
    [archived('part', groups), archived('done', [group('1. All', ticked)])]
  )
  /** The fills of a change's lines: its row's, its progress row's and its groups'. */
  const fills = (key: string, count: number) => [
    fillOf(view, `changes-count-${key}`),
    fillOf(view, `changes-progress-${key}`),
    ...Array.from({ length: count }, (_, n) => fillOf(view, `changes-count-${key}:${n + 1}`)),
  ]
  await showAll(view)
  for (const name of ['active-part', 'active-done']) await showDetails(view, name)
  assert.deepEqual(fills('active-part', 3), ['warning', 'warning', 'accent', 'warning', null])
  assert.deepEqual(fills('active-done', 1), ['accent', 'accent', 'accent'])

  await showTab(view, 'archived')
  for (const name of ['archive/part', 'archive/done']) await showDetails(view, name)
  assert.deepEqual(fills('archive/part', 3), ['warning', 'warning', 'accent', 'warning', null])
  assert.deepEqual(fills('archive/done', 1), ['accent', 'accent', 'accent'])

  // On their pages too, whose dashboards draw the progress row.
  await openPage(view, 'archive/part')
  assert.deepEqual(
    ['change-page-progress-archive/part', 'change-page-count-archive/part:1'].map((key) => fillOf(view, key)),
    ['warning', 'accent']
  )
  await goBack(view)
  await openPage(view, 'archive/done')
  assert.equal(fillOf(view, 'change-page-progress-archive/done'), 'accent')
  await done(view)
})

test("shows the share of checked tasks as a line, above the artifacts in the list and in the dashboard on a change's page", async () => {
  const view = await mountWith(
    [worker(), worker(4), change('add-view-switcher')].map((item, i) => ({
      ...item,
      name: ['under-way', 'further-along', 'no-tasks'][i],
    }))
  )
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /** The progress row keyed `key` as [where it starts, its padding above and below, its height, its alignment]. */
  const placement = (key: string) => {
    const row = nodes(view).find((node) => node.key === key)
    return [startOf(view, key), row?.props?.paddingY, row?.props?.height, row?.props?.align]
  }

  // In the list: above the artifacts, as on the page, so the strip sits right on the groups, 24px in
  // like the strip and the change's name, with no padding of its own.
  for (const name of ['under-way', 'further-along', 'no-tasks']) await showDetails(view, name)
  assert.deepEqual(
    rowKeys(view)
      .filter((key) => /^changes-(artifacts|progress|group)-under-way/.test(key))
      .slice(0, 3),
    ['changes-progress-under-way', 'changes-artifacts-under-way', 'changes-group-under-way:1']
  )
  assert.deepEqual(progress(view, 'under-way', 'changes'), [['100%', bar(33, 2, 6)], '2/6 · 33%'])
  assert.deepEqual(progress(view, 'further-along', 'changes'), [['100%', bar(67, 4, 6)], '4/6 · 67%'])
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
  assert.deepEqual(progress(view, 'under-way'), [['100%', bar(33, 2, 6)], '2/6 · 33%'])
  // Indented like the artifact strip, at the page's edge, and taking the rest of the row: the line
  // across it, and 4px under it the tasks and the percentage, muted 12px text, at the right edge.
  const row = nodes(view).find((node) => node.key === 'change-page-progress-under-way')
  const [gap, rest] = boxes(row?.children)
  const [line, under] = boxes(rest?.children)
  assert.deepEqual([gap?.props?.width, boxes(row?.children).length], [0, 2], 'no button in the row')
  // No padding, as in the list (see the spacing test below).
  assert.deepEqual(placement('change-page-progress-under-way'), [0, 'none', undefined, 'center'])
  assert.deepEqual(
    [
      rest?.props?.grow,
      rest?.props?.width,
      rest?.props?.direction,
      rest?.props?.gap,
      line?.props?.width,
      under?.props?.direction,
      under?.props?.justify,
    ],
    [true, 0, undefined, 'xs', '100%', 'row', 'end']
  )
  const label = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/change-page-progress-under-way/'))
  assert.deepEqual([label?.props.size, label?.props.muted], ['xs', true])
  await goBack(view)
  await openPage(view, 'further-along')
  assert.deepEqual(progress(view, 'further-along'), [['100%', bar(67, 4, 6)], '4/6 · 67%'])
  await goBack(view)
  await openPage(view, 'no-tasks')
  assert.equal(progress(view, 'no-tasks'), null, 'none for a change without tasks, as it has no count')
  await done(view)
})

test("steps a change's task groups from the end of its artifacts in the list too, and no other change's", async () => {
  const readme = change('update-readme', [group('1. Docs', task('1.1', false)), group('2. Links', task('2.1', false))])
  const tidied = archived('2026-12-17-tidy-up', [
    group('1. One', task('1.1', true)),
    group('2. Two', task('2.1', true)),
  ])
  const view = await mountWith([worker(), readme, change('add-view-switcher')], [tidied])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  for (const name of ['update-readme', 'add-view-switcher']) await showDetails(view, name)
  // After Spent and a divider, as on the change's page, but after the open button: the divider, 4px on
  // each side, then two 24px buttons 4px apart. Without groups, the open button keeps its place before
  // their empty room.
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-data-worker'), [
    61,
    false,
    ['Separator', 'changes-open-add-data-worker', 'changes-groups-add-data-worker'],
  ])
  assert.deepEqual(stripEnd(view, 'changes-artifacts-add-view-switcher'), [
    61,
    false,
    ['Separator', 'changes-open-add-view-switcher', 'Box'],
  ])
  const room = nodes(view).find((node) => node.key === 'changes-artifacts-add-view-switcher')
  const empty = boxes(boxes(room?.children)[2]?.children)[2]
  assert.deepEqual([empty?.props?.width, empty?.props?.shrink, boxes(empty?.children).length], [24, false, 0])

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

test('draws a full line as a full Progress with a muted 100%, and an empty one as a plain muted pill with a muted 0%', async () => {
  const view = await mountWith([
    change('all-done', [group('1. Done', task('1.1', true), task('1.2', true))]),
    change('not-started', [group('1. To do', task('1.1', false), task('1.2', false))]),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /** The texts of a page's progress row, each as [its words, its size, its tone], with 'muted' for a muted one. */
  const texts = (name: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/change-page-progress-${name}/`))
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : 'full')])
  await openPage(view, 'all-done')
  assert.deepEqual(progress(view, 'all-done'), [['100%', bar(100, 2, 2)], '2 · 100%'], 'a full Progress')
  assert.deepEqual(
    texts('all-done'),
    [['2 · 100%', 'xs', 'muted']],
    'the percentage alone, muted even once every task is checked, unlike a count'
  )
  await goBack(view)
  await openPage(view, 'not-started')
  assert.deepEqual(
    progress(view, 'not-started'),
    [['100%', empty], '0/2 · 0%'],
    'no Progress, whose empty track shows a white hairline'
  )
  assert.deepEqual(texts('not-started'), [['0/2 · 0%', 'xs', 'muted']])
  await done(view)
})

/** The local date `days` before today, as `YYYY-MM-DD`, as the CLI writes `created:`. */
function daysAgo(days: number): string {
  const day = new Date()
  day.setDate(day.getDate() - days)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

/** The texts under a change's progress line in the list, each as [its words, its tone], 'muted' for a muted one. */
function underLine(view: TestPanel, key: string): [string | undefined, string][] {
  return view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes(`/changes-progress-${key}/`))
    .map((item) => [item.text, String(item.props.tone ?? (item.props.muted ? 'muted' : 'full'))])
}

test("starts a change's progress row with its busy time, all muted, and the count and percentage at the end", async () => {
  const minutes = (count: number) => count * 60_000
  const eleven = [group('1. Work', ...Array.from({ length: 11 }, (_, i) => task(`1.${i + 1}`, i < 2)))]
  const sixteen = [group('1. Work', ...Array.from({ length: 16 }, (_, i) => task(`1.${i + 1}`, true)))]
  const view = await mountWith([
    // "Logged work".
    { ...change('logged', eleven), busyMs: minutes(73), created: daysAgo(10) },
    // "Short spans of work".
    { ...change('seconds', eleven), busyMs: 37_000 },
    { ...change('minutes-and-seconds', eleven), busyMs: 125_000 },
    { ...change('minutes', eleven), busyMs: minutes(13) },
    // "No log".
    { ...change('no-log', eleven), created: daysAgo(3) },
    // "Every task checked".
    { ...change('all-done', sixteen), busyMs: 125_000 },
    // "No time at all".
    change('no-time', eleven),
  ])
  await showAll(view)
  for (const key of ['logged', 'seconds', 'minutes-and-seconds', 'minutes', 'no-log', 'all-done', 'no-time']) {
    await showDetails(view, key)
  }
  assert.deepEqual(underLine(view, 'logged'), [
    ['1h 13m', 'muted'],
    ['2/11 · 18%', 'muted'],
  ])
  assert.deepEqual(
    ['seconds', 'minutes-and-seconds', 'minutes', 'no-log'].map((key) => underLine(view, key)[0]?.[0]),
    ['1m', '2m', '13m', '~3d']
  )
  assert.deepEqual(underLine(view, 'all-done'), [
    ['2m', 'muted'],
    ['16 · 100%', 'muted'],
  ])
  assert.deepEqual(underLine(view, 'no-time'), [['2/11 · 18%', 'muted']], 'the count alone')
  // The time at the left end and the count at the right one, 8px apart at the least; the count alone
  // at the right end.
  const under = (key: string) => {
    const row = nodes(view).find((node) => node.key === `changes-progress-${key}`)
    return boxes(boxes(row?.children).at(-1)?.children).at(-1)?.props
  }
  assert.deepEqual(
    [under('logged')?.justify, under('logged')?.gap, under('no-time')?.justify],
    ['between', 'sm', 'end']
  )
  await done(view)
})

test("shows the changes', groups' and tasks' busy times, then their costs, as a Spent cell's info button steps", async () => {
  const timed = () => [
    group(
      '1. Work',
      { ...task('1.1', true), busyMs: 60_000, cost: 0.5 },
      { ...task('1.2', true), busyMs: 125_000, cost: 1.25 },
      task('1.3', false)
    ),
    group('2. Later', task('2.1', false)),
  ]
  const name = '2026-12-17-logged'
  const key = `archive/${name}`
  const view = await mountWith(
    [{ ...change('active-logged', timed()), busyMs: 185_000, cost: 1.75 }],
    [
      { ...archived(name, timed()), busyMs: 185_000, cost: 1.75 },
      archived('2026-12-16-no-log', [group('1. Work', task('1.1', true), task('1.2', false))]),
    ]
  )
  await showTab(view, 'archived')
  await showDetails(view, key)
  /** The Spent cell's button, as [its icon, its name, its variant]. */
  const spentInfo = () => {
    const button = view.find({ testId: 'changes-spent-info' })
    return button && [button.props.icon, button.label, button.props.variant]
  }
  const times = () =>
    nodes(view)
      .filter((node) => /-time-(?!info|view)/.test(node.key ?? ''))
      .map((node) => node.key)
  assert.deepEqual(spentInfo(), ['info', 'Show times', 'ghost'])
  assert.deepEqual(times(), [], 'no times until it is pressed')

  // Its first press shows the times, and its name says the next one shows the costs.
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual([spentInfo(), view.errors], [['info', 'Show costs', 'outline'], []])
  // The change's time, its group's, its tasks' added up, then a dot, before their counts; each ticked
  // task's time at the end of its row, before its expander. Rows without one show none.
  assert.deepEqual(times(), [
    `changes-time-${key}`,
    `changes-group-time-${key}:1`,
    `changes-task-time-${key}:1:1`,
    `changes-task-time-${key}:1:2`,
  ])
  assert.equal(text(view, `changes-row-${key}`), 'logged 3m · 2/4')
  assert.equal(text(view, 'changes-row-archive/2026-12-16-no-log'), 'no-log 1/2', 'none without a log')
  assert.equal(text(view, `changes-group-${key}:1`), '1. Work 3m · 2/3')
  assert.deepEqual(
    ['1:1', '1:2', '1:3'].map((n) => text(view, `changes-task-${key}:${n}`)),
    ['● 1.1 Task 1.1 1m', '● 1.2 Task 1.2 2m', '○ 1.3 Task 1.3']
  )
  const words = (item: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((text) => text.path.includes(`/${item}/`))
      .map((text) => [text.text, text.props.size, text.props.muted])
  assert.deepEqual(words(`changes-group-time-${key}:1`)[0], ['3m ·', 'xs', true])
  assert.deepEqual(words(`changes-task-time-${key}:1:1`), [['1m', 'xs', true]])
  // With a task's details open, its time ends its full text instead, muted, after a dot.
  await view.press({ testId: `changes-expander-${key}:1:1` })
  assert.ok(!times().includes(`changes-task-time-${key}:1:1`), 'not at the end of the row too')
  assert.equal(text(view, `changes-task-${key}:1:1`), '● 1.1 Task 1.1 · 1m')
  assert.deepEqual(words(`changes-task-details-${key}:1:1`).at(-1), ['· 1m', 'xs', true])
  // No-break spaces keep the dot and the time with the text's last word when it wraps.
  const details = nodes(view).find((node) => node.key === `changes-task-details-${key}:1:1`)
  const raw = (node: TreeSnapshot | undefined): string[] =>
    (node?.children ?? []).flatMap((child) => (typeof child === 'string' ? [child] : raw(child)))
  assert.equal(raw(details).at(-1), '\u00a0·\u00a01m')
  await view.press({ testId: `changes-expander-${key}:1:1` })
  /** A page's Spent cell's button, as [its icon, its name, its variant], or undefined without one. */
  const pageInfo = () => {
    const button = view.find({ testId: 'change-page-spent-info' })
    return button && [button.props.icon, button.label, button.props.variant]
  }
  // An archived change's page shows them too, as the list does, and its Spent cell has the same button.
  await openPage(view, key)
  assert.equal(text(view, `change-page-group-${key}:1`), '1. Work 3m · 2/3')
  assert.deepEqual(pageInfo(), ['info', 'Show costs', 'outline'])
  await goBack(view)
  // The active list shows them too, with the same button in its Spent cell.
  await showTab(view, 'active')
  await showDetails(view, 'active-logged')
  assert.deepEqual(spentInfo(), ['info', 'Show costs', 'outline'])
  assert.equal(text(view, 'changes-row-active-logged'), 'active-logged 3m · 2/4')
  assert.deepEqual(times(), [
    'changes-time-active-logged',
    'changes-group-time-active-logged:1',
    'changes-task-time-active-logged:1:1',
    'changes-task-time-active-logged:1:2',
  ])
  // The second press shows the costs in the same places, as the Spent views write them; a row without one
  // shows none.
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual(spentInfo(), ['info', 'Hide costs', 'outline'])
  assert.equal(text(view, 'changes-row-active-logged'), 'active-logged $2 · 2/4')
  assert.equal(text(view, 'changes-group-active-logged:1'), '1. Work $2 · 2/3')
  assert.deepEqual(
    ['1:1', '1:2', '1:3'].map((n) => text(view, `changes-task-active-logged:${n}`)),
    ['● 1.1 Task 1.1 $0.50', '● 1.2 Task 1.2 $1', '○ 1.3 Task 1.3']
  )
  // The third hides them all.
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual([spentInfo(), times()], [['info', 'Show times', 'ghost'], []])
  // And on an active change's page, whose button steps them too, everywhere.
  await openPage(view, 'active-logged')
  await view.press({ testId: 'change-page-spent-info' })
  assert.deepEqual(pageInfo(), ['info', 'Show costs', 'outline'])
  assert.equal(text(view, 'change-page-group-active-logged:1'), '1. Work 3m · 2/3')
  await view.press({ testId: 'change-page-spent-info' })
  assert.deepEqual(pageInfo(), ['info', 'Hide costs', 'outline'])
  assert.equal(text(view, 'change-page-group-active-logged:1'), '1. Work $2 · 2/3')
  await view.press({ testId: 'change-page-spent-info' })
  assert.deepEqual([pageInfo(), times()], [['info', 'Show times', 'ghost'], []])
  await goBack(view)
  // The archived list's button reads the same choice.
  await showTab(view, 'archived')
  assert.deepEqual([spentInfo(), times()], [['info', 'Show times', 'ghost'], []])
  // A page without a busy time has no button: the change without a log.
  await openPage(view, 'archive/2026-12-16-no-log')
  assert.equal(pageInfo() ?? undefined, undefined)
  await done(view)
})

test("shows the Spent cell's button on the page of a change whose log ticked no task", async () => {
  const name = '2026-12-15-no-ticks'
  const view = await mountWith(
    [],
    [{ ...archived(name, [group('1. Work', task('1.1', true))]), busyMs: 60_000, cost: 0.5 }]
  )
  await showTab(view, 'archived')
  await openPage(view, `archive/${name}`)
  // Without task times, it still steps the cell and the Spent view, as everywhere.
  const button = view.find({ testId: 'change-page-spent-info' })
  assert.equal(button?.label, 'Show times')
  await view.press({ testId: 'change-page-spent-info' })
  assert.equal(text(view, 'change-page-dashboard-spent'), 'Busy 1m')
  await view.press({ testId: 'change-page-spent-info' })
  assert.equal(text(view, 'change-page-dashboard-spent'), 'Cost $0.50')
  await done(view)
})

test('names a Spent cell for what rows show, and shows that alone in it: Busy, the time; Cost, the cost', async () => {
  const work = () => [group('1. Work', { ...task('1.1', true), busyMs: 60_000, cost: 0.5 }, task('1.2', false))]
  const view = await mountWith(
    [{ ...change('active-logged', work()), busyMs: 60_000, cost: 0.5 }],
    [{ ...archived('2026-12-17-logged', work()), busyMs: 125_000, cost: 1.25 }]
  )
  await showAll(view)
  const cell = (id: string) => text(view, `${id}-dashboard-spent`)
  // Nothing at the rows' ends: the time, and the cost small at the cell's end.
  assert.equal(cell('changes'), 'Spent 1m $0.50')
  await view.press({ testId: 'changes-spent-info' })
  assert.equal(cell('changes'), 'Busy 1m')
  await openPage(view, 'active-logged')
  assert.equal(cell('change-page'), 'Busy 1m')
  await view.press({ testId: 'change-page-spent-info' })
  assert.equal(cell('change-page'), 'Cost $0.50')
  await goBack(view)
  assert.equal(cell('changes'), 'Cost $0.50')
  // The archived changes' dashboard and an archived change's page follow the same choice.
  await showTab(view, 'archived')
  assert.equal(cell('changes'), 'Cost $1')
  await openPage(view, 'archive/2026-12-17-logged')
  assert.equal(cell('change-page'), 'Cost $1')
  await view.press({ testId: 'change-page-spent-info' })
  assert.equal(cell('change-page'), 'Spent 2m $1')
  await goBack(view)
  assert.equal(cell('changes'), 'Spent 2m $1')
  await done(view)
  // With neither a time nor a cost, "Spent" and a dash, whatever rows show.
  const empty = await mountWith([], [], { persisted: { plugin: { rowAmount: 'cost' } } })
  assert.equal(text(empty, 'changes-dashboard-spent'), 'Spent –')
  await done(empty)
  // A change page without a log has no button to step them, and its rough span is no busy time: "Spent"
  // over the span, whatever rows show.
  for (const rowAmount of ['time', 'cost']) {
    const spanOnly = await mountWith([{ ...change('span-only', work()), created: '2026-12-17' }], [], {
      persisted: { plugin: { rowAmount } },
    })
    await showAll(spanOnly)
    await openPage(spanOnly, 'span-only')
    assert.deepEqual(
      [
        text(spanOnly, 'change-page-dashboard-spent')?.startsWith('Spent ~'),
        spanOnly.find({ testId: 'change-page-spent-info' }),
      ],
      [true, null],
      rowAmount
    )
    await done(spanOnly)
  }
})

test('rounds a busy time of 10h or more to whole hours under "Spent", after a small muted "≈", and keeps its minutes under "Busy"', async () => {
  const work = () => [group('1. Work', task('1.1', true))]
  const hours = (h: number, m: number) => (h * 60 + m) * 60_000
  const view = await mountWith(
    [
      { ...change('long-one', work()), busyMs: hours(10, 40), cost: 300 },
      { ...change('short-one', work()), busyMs: hours(3, 15), cost: 74 },
    ],
    [{ ...archived('2026-12-17-under-ten', work()), busyMs: hours(9, 59), cost: 5 }]
  )
  await showAll(view)
  const cell = (id: string) => text(view, `${id}-dashboard-spent`)
  /** The Spent cell's "≈", as [its words, its size, whether muted], or undefined without one. */
  const mark = (id: string) =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/${id}-dashboard-spent/`) && item.text === '≈')
      .map((item) => [item.text, item.props.size, item.props.muted])
      .at(0)
  /** The least share of its row the Spent cell takes: a wide one's a third (see `DashboardCell.wide`). */
  const share = (id: string) => view.find({ testId: `${id}-dashboard-spent` })?.props.minWidth
  // 13h 55m in all: "≈14h", the cost still beside it (the test's text puts a space between the two Texts),
  // in a wide cell.
  assert.equal(cell('changes'), 'Spent ≈ 14h $374')
  assert.deepEqual(mark('changes'), ['≈', 'xs', true])
  assert.equal(share('changes'), '33%')
  // A change's page rounds its own time; a change under 10h keeps its minutes.
  await openPage(view, 'long-one')
  assert.equal(cell('change-page'), 'Spent ≈ 11h $300')
  await goBack(view)
  await openPage(view, 'short-one')
  assert.equal(cell('change-page'), 'Spent 3h 15m $74')
  await goBack(view)
  await showTab(view, 'archived')
  assert.equal(cell('changes'), 'Spent 9h 59m $5')
  assert.equal(mark('changes'), undefined)
  // Under "Busy", the time is alone and exact, in an equal share.
  await showTab(view, 'active')
  await view.press({ testId: 'changes-spent-info' })
  assert.equal(cell('changes'), 'Busy 13h 55m')
  assert.equal(mark('changes'), undefined)
  assert.equal(share('changes'), 0)
  await done(view)
  // Under an hour, a time and a cost fit an equal share, and without a cost the time alone does.
  const short = await mountWith([
    { ...change('quick-one', work()), busyMs: 13 * 60_000, cost: 6 },
    { ...change('long-unpriced', work()), busyMs: hours(2, 0) },
  ])
  await showAll(short)
  await openPage(short, 'quick-one')
  assert.deepEqual(
    [text(short, 'change-page-dashboard-spent'), short.find({ testId: 'change-page-dashboard-spent' })?.props.minWidth],
    ['Spent 13m $6', 0]
  )
  await goBack(short)
  await openPage(short, 'long-unpriced')
  assert.deepEqual(
    [text(short, 'change-page-dashboard-spent'), short.find({ testId: 'change-page-dashboard-spent' })?.props.minWidth],
    ['Spent 2h 00m', 0]
  )
  await done(short)
})

test('remembers what rows show across a hidden panel, one choice for the whole panel, and reads the old choice of a scope until then', async () => {
  const timed = [group('1. Work', { ...task('1.1', true), busyMs: 60_000 }, task('1.2', false))]
  const logged = { ...archived('2026-12-17-logged', timed), busyMs: 60_000 }
  const shownTimes = (view: TestPanel) =>
    nodes(view).some((node) => node.key === 'changes-time-archive/2026-12-17-logged')
  // Times shown among the sample changes before it was one choice: shown still.
  let view = await mountWith([], [logged], {
    persisted: { plugin: { memory: { scopes: { sample: { changes: {}, rowTimes: true } }, recent: ['sample'] } } },
  })
  await showTab(view, 'archived')
  assert.deepEqual([shownTimes(view), view.find({ testId: 'changes-spent-info' })?.label], [true, 'Show costs'])
  await done(view)
  // Among another scope's changes only: hidden among the sample changes.
  view = await mountWith([], [logged], {
    persisted: {
      plugin: {
        memory: {
          scopes: { 'worktree:workspace-1': { changes: {}, rowTimes: true } },
          recent: ['worktree:workspace-1'],
        },
      },
    },
  })
  await showTab(view, 'archived')
  assert.equal(shownTimes(view), false, 'hidden among the sample changes, where nobody showed them')
  // "Hidden and shown again": a press chooses for the whole panel, kept as one value.
  await view.press({ testId: 'changes-spent-info' })
  assert.equal(shownTimes(view), true)
  view = await remount(view)
  await showTab(view, 'archived')
  assert.deepEqual([shownTimes(view), view.find({ testId: 'changes-spent-info' })?.label], [true, 'Show costs'])
  assert.equal(view.persisted.plugin?.rowAmount, 'time')
  await done(view)
})

test('rounds the percentage in the progress row to a whole number, but never to an end it has not reached', async () => {
  // "A share that rounds to an end".
  const tasks = (checked: number) => [
    group('1. Many', ...Array.from({ length: 300 }, (_, i) => task(`1.${i + 1}`, i < checked))),
  ]
  // One change to a panel, as two open groups of 300 tasks would pass the 5,000 nodes Orca accepts.
  for (const [checked, shown] of [
    [1, '1/300 · 1%'],
    [299, '299/300 · 99%'],
  ] as const) {
    const view = await mountWith([change('many', tasks(checked))])
    await showDetails(view, 'many')
    assert.deepEqual(underLine(view, 'many'), [[shown, 'muted']])
    await done(view)
  }
})

test('starts an archived change\'s progress row with "<1d" when it was archived the day it was created, and its archive date in the middle', async () => {
  // "Less than a day". The date as Orca writes its own, without the year while it is the current one.
  const year = new Date().getFullYear()
  const name = `${year}-12-17-quick-fix`
  const view = await mountWith(
    [],
    [{ ...archived(name, [group('1. Fix', task('1.1', true))]), created: `${year}-12-17` }]
  )
  await showTab(view, 'archived')
  await showDetails(view, `archive/${name}`)
  assert.deepEqual(underLine(view, `archive/${name}`), [
    ['<1d', 'muted'],
    ['Dec 17', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  await done(view)
})

test("adds the day an archived change was archived to its progress row only when it is not its folder's date", async () => {
  const year = new Date().getFullYear()
  const logged = (name: string, local: string): Change => ({
    ...archived(name, [group('1. Tidy', task('1.1', true))]),
    archivedAt: localTime(local),
    busyMs: 73 * 60_000,
  })
  const view = await mountWith(
    [],
    [
      // "Archived the same day": no time and no second day.
      logged(`${year}-12-19-show-spent-times`, `${year}-12-19T13:57`),
      // "Archived on another day": that day after an arrow, still without the time.
      logged(`${year}-12-19-tidy-up`, `${year}-12-20T00:03`),
      // A name without a date starts as an active change's does, whatever its archive time.
      logged('old-logged', `${year}-12-12T16:40`),
    ]
  )
  await showTab(view, 'archived')
  for (const name of [`${year}-12-19-show-spent-times`, `${year}-12-19-tidy-up`, 'old-logged']) {
    await showDetails(view, `archive/${name}`)
  }
  const start = (key: string) => underLine(view, key).slice(0, 2)
  assert.deepEqual(start(`archive/${year}-12-19-show-spent-times`), [
    ['1h 13m', 'muted'],
    ['Dec 19', 'muted'],
  ])
  assert.deepEqual(start(`archive/${year}-12-19-tidy-up`), [
    ['1h 13m', 'muted'],
    ['Dec 19 → Dec 20', 'muted'],
  ])
  assert.deepEqual(start('archive/old-logged'), [
    ['1h 13m', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  await done(view)
})

test("starts a change's progress row with its time and cost, a dot apart, and an archived change's with its days in the middle", async () => {
  const year = new Date().getFullYear()
  const name = `${year}-12-19-show-spent-times`
  const tidy = [group('1. Tidy', task('1.1', true))]
  const view = await mountWith(
    // An active change's row shows its cost too.
    [{ ...change('add-notes', tidy), busyMs: 73 * 60_000, cost: 2 }],
    [
      { ...archived(name, tidy), busyMs: 73 * 60_000, cost: 12.345 },
      // Without a cost, as when the rates can't price a request, its time alone.
      { ...archived(`${year}-12-18-unpriced`, tidy), busyMs: 60_000 },
    ]
  )
  await showDetails(view, 'add-notes')
  assert.deepEqual(underLine(view, 'add-notes'), [
    ['1h 13m · $2', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  await showTab(view, 'archived')
  await showDetails(view, `archive/${name}`)
  await showDetails(view, `archive/${year}-12-18-unpriced`)
  // Its time and cost at the start, its days in the middle, and its count at the end, all muted.
  assert.deepEqual(underLine(view, `archive/${name}`), [
    ['1h 13m · $12', 'muted'],
    ['Dec 19', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  // The two ends take equal shares of the row and the middle its own width, so it stands in the middle.
  assert.deepEqual(
    view
      .findAll({ type: 'Box' })
      .filter((item) => item.path.includes(`/changes-progress-archive/${name}/`))
      .map(({ props }) => [props.grow, props.width, props.shrink, props.justify])
      .slice(-3),
    [
      [true, 0, undefined, undefined],
      [undefined, undefined, false, undefined],
      [true, 0, undefined, 'end'],
    ]
  )
  assert.deepEqual(underLine(view, `archive/${year}-12-18-unpriced`).slice(0, 2), [
    ['1m', 'muted'],
    ['Dec 18', 'muted'],
  ])
  await done(view)
})

test("starts an archived change's progress row with its archive date alone without a time", async () => {
  const view = await mountWith(
    [],
    [
      archived('2019-01-01-no-created', [group('1. Fix', task('1.1', true))]),
      archived('old-experiment', [group('1. Fix', task('1.1', true))]),
      { ...archived('old-logged', [group('1. Fix', task('1.1', true))]), busyMs: 13 * 60_000 },
    ]
  )
  await showTab(view, 'archived')
  await showDetails(view, 'archive/2019-01-01-no-created')
  await showDetails(view, 'archive/old-experiment')
  await showDetails(view, 'archive/old-logged')
  // With the year, as it isn't the current one.
  assert.deepEqual(underLine(view, 'archive/2019-01-01-no-created'), [
    ['Jan 1, 2019', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  // A name without a date: the count alone.
  assert.deepEqual(underLine(view, 'archive/old-experiment'), [['1 · 100%', 'muted']])
  // A name without a date, but a time: the time alone.
  assert.deepEqual(underLine(view, 'archive/old-logged'), [
    ['13m', 'muted'],
    ['1 · 100%', 'muted'],
  ])
  await done(view)
})

// Groups, tasks, the read-only checklist and changes without tasks.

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
  // None checked: the total alone.
  assert.equal(text(view, 'changes-group-add-data-worker:2'), '2. Load changes 4')
  // Each title is one line of 12px text, shortened to fit: its number, muted, as a task's is, a
  // space, then the rest, not muted: the same colour as a change's name.
  assert.deepEqual(
    [1, 2].map((n) => line(view, `changes-group-add-data-worker:${n}`)),
    [
      ['1.', true, ' Worker entry', 'xs', true, false],
      ['2.', true, ' Load changes', 'xs', true, false],
    ]
  )
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    [1, 2].map((n) => count(view, `changes-count-add-data-worker:${n}`)),
    [
      [plain, ['2', 'xs', 'success']],
      [plain, ['4', 'xs', 'muted']],
    ],
    'each group count is plain text, muted with none checked, green once the group is done'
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
  // Group 1 comes first, after the progress line and the strip; group 2 (open) then lists its tasks.
  assert.deepEqual(rowKeys(view).slice(1, 5), [
    'changes-progress-add-data-worker',
    'changes-artifacts-add-data-worker',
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
    .map((node) => startOf(view, node.key ?? ''))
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
  const marks = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-task-add-data-worker:') && ['●', '○'].includes(item.text))
    .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : '')])
  assert.deepEqual(marks, [
    ['●', 'xs', 'success'],
    ['○', 'xs', 'muted'],
  ])
  assert.deepEqual(
    [1, 2].map((i) => line(view, `changes-task-add-data-worker:1:${i}`)),
    [
      ['2.1', true, ' Task 2.1', 'xs', true, false],
      [
        '2.2',
        true,
        " Parse each change's tasks.md into task groups, keeping ##  headings as titles and every - [ ] X.Y line as a task.",
        'xs',
        true,
        false,
      ],
    ],
    'after the mark, one line: the number, muted, a space, then the text, shortened to fit'
  )
  // The mark's left edge sits 1px before where the group's title starts, 37px in: it is drawn from
  // the left of a 16px box, so the number starts 4px after the 12px mark.
  const taskRows = nodes(view).filter((node) => node.key?.startsWith('changes-task-'))
  const indents = taskRows.map((node) => startOf(view, node.key ?? ''))
  assert.deepEqual(indents, [37, 37])
  const markBoxes = taskRows.map((node) => {
    const props = (node.children?.[1] as TreeSnapshot | undefined)?.props
    return [props?.width, props?.align, props?.shrink]
  })
  assert.deepEqual(markBoxes, Array(2).fill([16, 'start', false]))
  await done(view)
})

test("shows a task's full text in its row while its details show, each line on its own", async () => {
  const long =
    "Parse each change's `tasks.md` into task groups, keeping every `- [ ] X.Y` line as a task.\nVerify with `fixtures`.\n\nThen a last line."
  const view = await mountWith([change('add-data-worker', [group('2. Load changes', task('2.1', false, long))])])
  await showDetails(view, 'add-data-worker')
  const row = () => nodes(view).find((node) => node.key === 'changes-task-add-data-worker:1:1')
  const label = () => row()?.children?.[2] as TreeSnapshot | undefined
  const first = "Parse each change's tasks.md into task groups, keeping every - [ ] X.Y line as a task."
  const shortened = ['2.1', true, ` ${first}`, 'xs', true, false]
  assert.deepEqual(line(view, 'changes-task-add-data-worker:1:1'), shortened, 'the first line alone, shortened')

  await view.press({ testId: 'changes-expander-add-data-worker:1:1' })
  // The label is now one block, the column of lines itself, in place of the number's cell and the
  // text's: the row holds the indent, the mark, the column and the expander.
  assert.deepEqual(
    (row()?.children ?? []).map((child) => (child as TreeSnapshot).key ?? (child as TreeSnapshot).type),
    ['Box', 'Box', 'changes-task-details-add-data-worker:1:1', 'changes-expander-add-data-worker:1:1'],
    'the indent, the mark, the full text and the expander'
  )
  // Each line is an untruncated Text of its own, whole and without backticks, the blank line left
  // out. The first starts with the number, a muted Text inside it, which Orca draws inline, so what
  // wraps starts under the number.
  const lines = (label()?.children ?? []) as TreeSnapshot[]
  assert.deepEqual(
    lines.map((line) => [line.type, line.props?.size, line.props?.truncate ?? false]),
    Array(3).fill(['Text', 'xs', false])
  )
  const number = lines[0]?.children?.[0] as TreeSnapshot | undefined
  assert.deepEqual([number?.type, number?.props?.muted, number?.children], ['Text', true, ['2.1']], 'the number, muted')
  assert.equal(
    text(view, 'changes-task-details-add-data-worker:1:1'),
    `2.1 ${first} Verify with fixtures. Then a last line.`,
    'the number, a space, then the lines'
  )
  // The row aligns its parts to the top, and the column pads 4px above and below, so the mark,
  // centered in its 24px box, and the 24px expander sit level with the first line.
  assert.deepEqual([row()?.props?.align, label()?.props?.paddingY], ['start', 'xs'], 'level with the first line')

  await view.press({ testId: 'changes-expander-add-data-worker:1:1' })
  assert.deepEqual(line(view, 'changes-task-add-data-worker:1:1'), shortened, 'the first line alone again')
  assert.deepEqual([row()?.props?.align, label()?.props?.paddingY], ['center', undefined])
  await done(view)
})

test("keeps a task's number when its details show and it has no text", async () => {
  const view = await mountWith([change('add-data-worker', [group('2. Load changes', task('2.1', false, '``'))])])
  await showDetails(view, 'add-data-worker')
  await view.press({ testId: 'changes-expander-add-data-worker:1:1' })
  assert.equal(text(view, 'changes-task-details-add-data-worker:1:1'), '2.1')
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
    ['Show details for task 2.1', 'add', 'xs']
  )
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:1' }), null)
  const before = text(view, 'changes-task-add-data-worker:2:1')

  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual([expander()?.label, expander()?.props.icon], ['Hide details for task 2.1', 'remove'])
  // The task's own row shows its full text, in place of its first line: nothing comes under it.
  const keys = rowKeys(view)
  const at = keys.indexOf('changes-task-add-data-worker:2:1')
  assert.deepEqual(
    keys.slice(at + 1, at + 3),
    ['changes-task-details-add-data-worker:2:1', 'changes-task-add-data-worker:2:2'],
    'its full text, then the next task: no line under it'
  )
  assert.ok(
    view
      .find({ testId: 'changes-task-details-add-data-worker:2:1' })
      ?.path.includes('/changes-task-add-data-worker:2:1/'),
    'in its row'
  )
  assert.equal(text(view, 'changes-task-details-add-data-worker:2:1'), '2.1 Task 2.1')
  assert.ok(!view.findAll({ type: 'Text' }).some((item) => item.text.includes('Details will show up here')))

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
  assert.equal(startOf(view, 'changes-no-tasks-add-view-switcher'), 38, 'where group titles start')
  await done(view)
})

// Changes without artifacts, such as those on a schema other than spec-driven.

test('shows a change without artifacts a strip of its buttons alone, after its progress row, then "No tasks yet." without tasks', async () => {
  const view = await mountWith([
    change('try-research', [group('Tasks', task('1', true), task('2', false), task('3', false))], []),
    change('try-notes', [], []),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  await showDetails(view, 'try-research')
  await showDetails(view, 'try-notes')
  // A strip without tabs, so the open button shows: the progress row comes over it, 4px under the
  // change's row, as over a strip with tabs; a change without tasks shows only "No tasks yet." under it.
  const rows = treeRows(view, 'changes-rows')
  assert.deepEqual(
    rows.map((row) => row.key),
    [
      'changes-row-try-research',
      'changes-space-try-research',
      'changes-progress-try-research',
      'changes-artifacts-try-research',
      'changes-gap-try-research',
      'changes-group-try-research:1',
      'changes-task-try-research:1:1',
      'changes-task-try-research:1:2',
      'changes-task-try-research:1:3',
      'changes-end-try-research',
      'changes-end-space-try-research',
      'changes-row-try-notes',
      'changes-artifacts-try-notes',
      'changes-gap-try-notes',
      'changes-no-tasks-try-notes',
      'changes-end-try-notes',
      'changes-end-space-try-notes',
    ]
  )
  // Its buttons alone, with no divider before them: the open button, then the groups button or its room.
  assert.deepEqual([strip(view, 'try-research'), strip(view, 'try-notes')], [[], []])
  assert.deepEqual(
    [stripEnd(view, 'changes-artifacts-try-research'), stripEnd(view, 'changes-artifacts-try-notes')],
    [
      [61, false, ['changes-open-try-research', 'changes-groups-try-research']],
      [61, false, ['changes-open-try-notes', 'Box']],
    ]
  )
  assert.deepEqual(progress(view, 'try-research', 'changes'), [['100%', bar(33, 1, 3)], '1/3 · 33%'])
  assert.equal(text(view, 'changes-no-tasks-try-notes'), 'No tasks yet.')
  await done(view)
})

test("gives a task's full text and its first line, without code marks", () => {
  const three = { id: '2.1', done: false, text: 'Read `tasks.md`\nkeep `## ` headings\nand the `last` line' }
  assert.equal(taskText(three), 'Read tasks.md\nkeep ##  headings\nand the last line', 'every line kept, no backticks')
  assert.equal(taskLine(three), 'Read tasks.md', 'the first line alone')
  assert.equal(taskLine({ id: '1', done: false, text: '' }), '', 'an empty text')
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

// The current group and the person's own choices.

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
  await reload(view, [worker(4)])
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
  await reload(view, [worker(4)])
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
  const view = await mountPanel()
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  for (const name of ['add-view-switcher', 'add-openspec-panel', 'add-data-worker', 'update-readme'])
    await showDetails(view, name)
  assert.equal(text(view, 'changes-no-tasks-add-view-switcher'), 'No tasks yet.')
  assert.deepEqual(openGroups(view, 'add-openspec-panel'), [], 'complete: every group collapsed')
  assert.ok(!(text(view, 'changes-list') ?? '').includes('Workflow follow-up'), 'its notes-only section hidden')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.deepEqual(openGroups(view, 'update-readme'), [1])
  assert.deepEqual(strip(view, 'update-readme'), [
    ['Tasks', true, false],
    ['Spent', false, true],
    ['Artifacts', false, false],
  ])
  await view.press({ testId: 'changes-artifact-update-readme:artifacts' })
  assert.deepEqual(
    artifactRow(view, 'update-readme'),
    [
      ['Proposal', true, false],
      ['Specs', false, true],
      ['Design', false, false],
    ],
    'specs skipped'
  )
  await done(view)
})
