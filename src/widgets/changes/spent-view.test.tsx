import type { MountOptions, TestPanel } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import type { Change, TimingAmounts, TimingBreakdown, TimingItem } from '../../shared/openspec'
import {
  boxes,
  change,
  changeRequests,
  deferred,
  goBack,
  group,
  guide,
  mountPanel,
  nodes,
  openPage,
  startOf,
  task,
  text,
  treeRows,
  withHeartbeats,
} from '../../testing'
import { runName, useLabel } from './spent-view'

const minutes = (count: number) => count * 60_000
const seconds = (count: number) => count * 1000

/** A part of a breakdown: `ms`, and `cost` dollars when given. */
const part = (ms: number, cost?: number): TimingAmounts => ({ ms, use: [], ...(cost === undefined ? {} : { cost }) })
const taskItem = (id: string, ms: number, cost?: number, more: { with?: string } = {}): TimingItem => ({
  kind: 'task',
  id,
  ...more,
  ...part(ms, cost),
})

/** A change with a log, its tasks 1.1 to 1.3 checked: "logged", unless named otherwise. */
const logged = (name = 'logged'): Change => ({
  ...change(name, [
    group('1. Work', task('1.1', true, 'Add the rows of the Spent view'), task('1.2', true), task('1.3', true)),
  ]),
  busyMs: minutes(32),
})

/**
 * Its time, as `pnpm run timing` would split it: 32m costing $17.27 over 59m, explore (5m, $2.28) with
 * two artifacts, apply (24m, $13.36) with three tasks, the third ticked with the second, and time after
 * them, then verify (3m, $1.63), started last, all of it after its last item.
 */
const breakdown = (): TimingBreakdown => ({
  ...part(minutes(32), 17.27),
  wallMs: minutes(59),
  pricedCost: 17.27,
  anyPriced: true,
  current: 'verify',
  phases: [
    {
      phase: 'explore',
      ...part(minutes(5), 2.28),
      wallMs: minutes(26),
      items: [
        { kind: 'artifact', file: 'proposal.md', op: 'created', ...part(minutes(3), 1.27) },
        { kind: 'artifact', file: 'design.md', op: 'edited', ...part(minutes(2), 1.01) },
      ],
    },
    {
      phase: 'apply',
      ...part(minutes(24), 13.36),
      wallMs: minutes(28),
      items: [
        taskItem('1.1', seconds(114), 1.39),
        taskItem('1.2', minutes(20) + seconds(55), 11.2),
        taskItem('1.3', 0, 0, { with: '1.2' }),
        { kind: 'rest', ...part(seconds(71), 0.77) },
      ],
    },
    {
      phase: 'verify',
      ...part(minutes(3), 1.63),
      wallMs: minutes(5),
      items: [{ kind: 'rest', ...part(minutes(3), 1.63) }],
    },
  ],
})

/** `amounts` without a cost, as a part the rates can't price comes: no `cost` key at all, as JSON drops one left undefined. */
function unpriced<T extends TimingAmounts>({ cost: _cost, ...amounts }: T): Omit<T, 'cost'> {
  return amounts
}

/** The views `mountTimed` mounted: a test that fails before unmounting its own leaves it to `withHeartbeats`. */
const mounted = new Set<TestPanel>()

/** Runs `use` between heartbeats (see `withHeartbeats`), then unmounts what it left mounted, so a failure doesn't spill into the tests after it. */
function withSpentViews(use: (beat: (count?: number) => void) => Promise<void>): Promise<void> {
  return withHeartbeats(async (beat) => {
    try {
      await use(beat)
    } finally {
      for (const view of mounted) await view.unmount()
      mounted.clear()
    }
  })
}

/** Lets the panel draw what landed, without waiting for reads still running: 3 turns of the event loop. */
async function drawn(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Lets reads started by a heartbeat land and the panel draw them: until `ready` holds, for at most 20
 * turns. It waits for every read to finish, so not for one the test holds back (see `drawn`).
 */
async function landed(view: TestPanel, ready: () => boolean = () => false): Promise<void> {
  for (let i = 0; i < 20 && !ready(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await view.settled()
  }
}

/** What the worker answers for each change's time, by key: a breakdown, or a function giving one, or failing. */
type Timings = Record<string, TimingBreakdown | (() => Promise<TimingBreakdown>)>

/** Focuses the worktree `name`, as Orca does. */
async function focus(view: TestPanel, name: string) {
  await view.emit('workspace.changed', {
    context: { workspaceId: `workspace-${name}`, branch: name, displayName: name, terminals: [] },
  })
  await view.settled()
}

/**
 * Mounts the panel on a worktree, "main", whose changes are `changes` (a function for changes that
 * change between reads) and whose times are `timings`, by key, and records in `asked` the keys whose
 * time was asked for. `again()` stands for the panel shown again after being hidden, or Orca restarted:
 * it unmounts the panel and mounts it again with what it persisted. `readFor`, when given, says which
 * workspace each time's answer names (see `ForWorkspace`).
 */
async function mountTimed({
  changes,
  timings,
  persisted = { plugin: { dataSource: 'worktree', rowAmount: 'time' } },
  asked = [],
  readFor,
}: {
  changes: Change[] | (() => Change[])
  timings: Timings
  persisted?: MountOptions['persisted']
  asked?: string[]
  readFor?: () => string
}): Promise<{ view: TestPanel; asked: string[]; again: () => Promise<TestPanel> }> {
  const host = mockHost({
    requests: {
      'openspec.changes': () => ({ kind: 'changes', changes: typeof changes === 'function' ? changes() : changes }),
      'openspec.timing': async (input: unknown) => {
        const { key } = input as { key: string }
        asked.push(key)
        const found = timings[key]
        const named = readFor ? { workspaceId: readFor() } : {}
        if (!found) return { kind: 'no-log', ...named }
        return { kind: 'timing', breakdown: typeof found === 'function' ? await found() : found, ...named }
      },
    },
  })
  const view = await mountPanel({ host, persisted })
  mounted.add(view)
  await focus(view, 'main')
  const again = async () => {
    const { plugin, workspace } = view.persisted
    await view.unmount()
    mounted.delete(view)
    return (await mountTimed({ changes, timings, persisted: { plugin, workspace }, asked, readFor })).view
  }
  return { view, asked, again }
}

/**
 * Lets the heartbeat read the changes again, and the panel draw them, then beats once more, as the time
 * is read on the beat after a read of the changes finds its busy time changed.
 */
async function nextRead(view: TestPanel, beat: (count?: number) => void): Promise<void> {
  beat(6)
  await landed(view)
  beat()
  await landed(view)
}

/** Shows the Spent view of the change keyed `key` in the list, its details shown first, and lets its time land. */
async function showTime(view: TestPanel, key: string, beat: () => void) {
  if (!view.find({ testId: `changes-artifact-${key}:spent` })) await view.press({ testId: `changes-details-${key}` })
  await view.press({ testId: `changes-artifact-${key}:spent` })
  beat()
  await landed(view, () => !view.find({ testId: `changes-time-reading-${key}` }))
}

/** The Spent view's rows of the change keyed `key`, by key with `changes-` and the change taken off, in order. */
const timeRows = (view: TestPanel, key: string) =>
  nodes(view)
    .map((node) => node.key ?? '')
    .filter((nodeKey) => new RegExp(`^changes-(phase|time-item|wall)-${key}(:\\d|$)`).test(nodeKey))
    .map((nodeKey) => nodeKey.replace(`changes-`, '').replace(`-${key}`, ''))

/**
 * Makes rows show their costs, and so the Spent views too: a press of the Active list's Spent cell's button,
 * from the times that `mountTimed` starts with.
 */
async function showCosts(view: TestPanel) {
  await view.press({ testId: 'changes-spent-info' })
}

/** The amount of the second phase of the Spent view of the change keyed `key`, in the list or on its page (`prefix`). */
const applyAmount = (view: TestPanel, key: string, prefix = 'changes') => text(view, `${prefix}-phase-amount-${key}:2`)

/** An amount at a row's end, keyed `testId`, as [its text, its line as [name, fill] or null]; null for none. */
function amount(view: TestPanel, testId: string) {
  if (!view.find({ testId })) return null
  const inside = (type: 'Text' | 'Progress') =>
    view.findAll({ type }).find((item) => item.path.includes(`/${testId}/`) || item.key === testId)
  const line = inside('Progress')
  return [inside('Text')?.text, line ? [line.props.label, line.props.value] : null]
}

/** The text of the row keyed `key`, its no-break spaces as plain ones. */
const plain = (view: TestPanel, key: string) => text(view, key)?.replaceAll('\u00a0', ' ')

/** The first `count` leaves of a footer's branch of the change "logged", as [its text, its line's name or null]. */
const leaves = (view: TestPanel, branch: string, count: number) =>
  Array.from({ length: count }, (_, i) => [
    plain(view, `changes-${branch}-leaf-logged:${i + 1}`),
    amount(view, `changes-${branch}-leaf-amount-logged:${i + 1}`)?.[1]?.[0] ?? null,
  ])

// change-list, "Spent view"

test('draws the phases in order, the latest open with its items beside a guide, then the wall time', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    assert.deepEqual(timeRows(view, 'logged'), ['phase:1', 'phase:2', 'phase:3', 'time-item:3:1', 'wall'])
    assert.deepEqual(
      [1, 2, 3].map((n) => view.find({ testId: `changes-phase-chevron-logged:${n}` })?.label),
      ['Expand Explore', 'Expand Apply', 'Collapse Verify'],
      'the phase started last open, the others collapsed'
    )
    // "An open phase": its items under it, beside a guide, each mark where the phase's name starts.
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    assert.deepEqual(guide(view, 'changes-phase', 'logged:2')?.[1], [
      'changes-time-item-logged:2:1',
      'changes-time-item-logged:2:2',
      'changes-time-item-logged:2:3',
      'changes-time-item-logged:2:4',
      'changes-phase-end-logged:2',
    ])
    const name = startOf(view, 'changes-phase-chevron-logged:2') + 24
    assert.deepEqual(
      [1, 2, 3, 4].map((i) => startOf(view, `changes-time-item-logged:2:${i}`)),
      Array(4).fill(name - 1),
      "each mark's box 1px before the phase's name, as a task's under its group's title"
    )
    assert.equal(startOf(view, 'changes-phase-chevron-logged:2'), startOf(view, 'changes-phase-chevron-logged:1'))
  })
})

test('starts with the lines before the first phase, as "Before a phase", which has nothing to open', async () => {
  await withSpentViews(async (beat) => {
    const early = {
      ...breakdown(),
      phases: [{ ...part(minutes(2)), wallMs: minutes(4), items: [] }, ...breakdown().phases],
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: early } })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'changes-phase-logged:1'), 'Before a phase 2m')
    // Without items, it has nothing to open: its chevron is disabled, pointing right, whatever was chosen,
    // and the phases button leaves it out.
    const chevron = () => {
      const found = view.find({ testId: 'changes-phase-chevron-logged:1' })
      return found && [found.props.icon, found.props.disabled]
    }
    assert.deepEqual(chevron(), ['next', true])
    await view.press({ testId: 'changes-phases-logged' })
    assert.deepEqual(
      [chevron(), view.find({ testId: 'changes-phases-logged' })?.label],
      [['next', true], 'Collapse all phases']
    )
    assert.equal(view.find({ testId: 'changes-phase-children-logged:1' }), null, 'no guide under it')
  })
})

// change-list, "Spent measure" and "Spent amounts"

test('ends with a footer under a divider across the view, its wall time split by phase', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    const node = (key: string) => nodes(view).find((item) => item.key === key)
    const last = (count: number) =>
      treeRows(view, 'changes-children-logged')
        .map((row) => row.key)
        .slice(-count)
    // The last phase is open, and ends with no divider of its own: the footer's ends it.
    assert.deepEqual(last(5), [
      'changes-time-item-logged:3:1',
      'changes-footer-divider-logged',
      'changes-footer-space-logged',
      'changes-wall-logged',
      'changes-end-logged',
    ])
    assert.equal(node('changes-phase-end-logged:3'), undefined)
    const divider = node('changes-footer-divider-logged')
    assert.deepEqual(
      [divider?.props?.height, divider?.props?.justify, boxes(divider?.children).map((child) => child.type)],
      [5, 'end', ['Separator']],
      '4px under the last phase, with nothing beside it'
    )
    assert.equal(
      startOf(view, 'changes-footer-divider-logged'),
      startOf(view, 'changes-end-logged'),
      'from the guide on'
    )
    assert.equal(node('changes-footer-space-logged')?.props?.height, 4)
    // Collapsed at first, its chevron in the phases' column, and how much of it was busy after its name.
    assert.equal(plain(view, 'changes-wall-logged'), 'Wall time · 54% busy 59m')
    assert.equal(startOf(view, 'changes-wall-chevron-logged'), startOf(view, 'changes-phase-chevron-logged:1'))
    await view.press({ testId: 'changes-wall-chevron-logged' })
    // Open, it draws no divider: the one that ends the change's details follows it.
    assert.deepEqual(last(5), [
      'changes-wall-logged',
      'changes-wall-leaf-logged:1',
      'changes-wall-leaf-logged:2',
      'changes-wall-leaf-logged:3',
      'changes-end-logged',
    ])
    assert.deepEqual(leaves(view, 'wall', 3), [
      ['• Explore · 5m busy 26m', '44% of the wall time'],
      ['• Apply · 24m busy 28m', '47% of the wall time'],
      ['• Verify · 3m busy 5m', '8% of the wall time'],
    ])
    // Once a later phase follows it, an open phase ends with its own divider again.
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    assert.ok(node('changes-phase-end-logged:2'))
    // On its page, which ends with no divider, the wall time's branch draws its own.
    await openPage(view, 'logged')
    assert.ok(node('change-page-wall-end-logged'))
  })
})

test('keeps the wall time while rows show nothing, the phases under it ending with their shares alone', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-wall-chevron-logged' })
    // From times, two presses: costs, which leave it as it is, then nothing.
    await showCosts(view)
    assert.equal(plain(view, 'changes-wall-leaf-logged:1'), '• Explore · 5m busy 26m')
    await view.press({ testId: 'changes-spent-info' })
    assert.equal(plain(view, 'changes-wall-logged'), 'Wall time · 54% busy 59m')
    assert.deepEqual(leaves(view, 'wall', 3), [
      ['• Explore · 5m busy 44%', '44% of the wall time'],
      ['• Apply · 24m busy 47%', '47% of the wall time'],
      ['• Verify · 3m busy 8%', '8% of the wall time'],
    ])
  })
})

test('says more than 100% busy when sessions worked at once, and nothing for a log of one moment', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged(), logged('moment')],
      timings: {
        logged: { ...breakdown(), ms: minutes(90), wallMs: minutes(60) },
        moment: { ...breakdown(), ms: 0, wallMs: 0 },
      },
    })
    await showTime(view, 'logged', beat)
    await showTime(view, 'moment', beat)
    assert.equal(plain(view, 'changes-wall-logged'), 'Wall time · 150% busy 1h 00m')
    assert.equal(plain(view, 'changes-wall-moment'), 'Wall time 0m')
  })
})

test('shows busy times with lines filled to their share, and the wall time last, with no line of its own', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
    assert.deepEqual(amount(view, 'changes-wall-amount-logged'), ['59m', null])
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['24m', ['75% of the busy time', 75]])
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:1'), ['2m', ['6% of the busy time', 6]])
    // Nothing after the amounts: no `end` (see `treeNode`), so their lines end at the right edge, in the
    // column of the groups' count lines, whose rows have none either.
    const parts = (key: string) => boxes(nodes(view).find((node) => node.key === key)?.children).length
    assert.deepEqual(
      [
        'changes-phase-logged:1',
        'changes-phase-logged:2',
        'changes-time-item-logged:2:1',
        'changes-time-item-logged:2:4',
      ].map(parts),
      [3, 3, 3, 3],
      'the indent, the lead and the label with its amount'
    )
    const buttons = view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/changes-time-item-'))
    assert.deepEqual(buttons, [], 'no button in an item row')
  })
})

test('shows costs in every Spent view while the Spent cells show them, and the wall time still', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: breakdown(), second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await showTime(view, 'second', beat)
    assert.equal(applyAmount(view, 'logged'), '24m', 'busy times while rows show them')
    await showCosts(view)
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['$13', ['77% of the cost', 77]])
    assert.equal(applyAmount(view, 'second'), '$13', 'the other Spent view too')
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
    // While rows show nothing, the phases and items show only their shares of the busy time, with their
    // lines; a task ticked with the one before it still says so, and the wall time stays.
    await view.press({ testId: 'changes-spent-info' })
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['75%', ['75% of the busy time', 75]])
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:1'), ['6%', ['6% of the busy time', 6]])
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:3'), ['with 1.2', null])
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
  })
})

test("fills a tiny share's line a little", async () => {
  await withSpentViews(async (beat) => {
    const long = {
      ...breakdown(),
      ...part(minutes(120), 50),
      phases: [
        { phase: 'apply', ...part(minutes(120) - seconds(4), 50), wallMs: minutes(130), items: [] },
        { phase: 'archive', ...part(seconds(4), 0), wallMs: seconds(4), items: [] },
      ],
      current: 'apply',
    }
    const { view } = await mountTimed({ changes: [{ ...logged(), busyMs: minutes(120) }], timings: { logged: long } })
    await showTime(view, 'logged', beat)
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['<1m', ['1% of the busy time', 1]])
  })
})

// change-list, "Spent items"

test('shows a task item with its mark, number and first line, an artifact with a bullet and how it was written, the rest, and a tick with the one before it', async () => {
  await withSpentViews(async (beat) => {
    // A third artifact, written in a way the hook doesn't write today.
    const base = breakdown()
    const moved: TimingItem = { kind: 'artifact', file: 'notes.md', op: 'moved', ...part(0) }
    const timing = {
      ...base,
      phases: base.phases.map((phase) =>
        phase.phase === 'explore' ? { ...phase, items: [...phase.items, moved] } : phase
      ),
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: timing } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-phase-chevron-logged:1' })
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    const texts = (key: string) =>
      view
        .findAll({ type: 'Text' })
        .filter((item) => item.path.includes(`/changes-time-item-${key}/`) && !item.path.includes('-time-amount-'))
        .map((item) => [item.text, item.props.muted === true ? 'muted' : (item.props.tone ?? 'full')])
    assert.deepEqual(texts('logged:2:1').slice(0, 2), [
      ['●', 'success'],
      ['1.1', 'muted'],
    ])
    assert.equal(text(view, 'changes-time-item-logged:2:1'), '● 1.1 Add the rows of the Spent view 2m')
    // One mark however it was written: the text after a dot says how.
    assert.deepEqual(
      ['1:1', '1:2', '1:3'].map((at) => texts(`logged:${at}`)[0]),
      [
        ['•', 'muted'],
        ['•', 'muted'],
        ['•', 'muted'],
      ]
    )
    assert.deepEqual(
      ['1:1', '1:2', '1:3'].map((at) => text(view, `changes-time-item-logged:${at}`)),
      ['• proposal.md · created 3m', '• design.md · edited 2m', '• notes.md · moved 0m']
    )
    assert.equal(text(view, 'changes-time-item-logged:2:4'), 'After the last of these 1m')
    assert.deepEqual(texts('logged:2:4')[0], ['After the last of these', 'muted'], 'muted, with no mark')
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:4'), ['1m', ['4% of the busy time', 4]])
    // Task 1.3, ticked with 1.2: "with 1.2", muted, and no line.
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:3'), ['with 1.2', null])
  })
})

// change-list, "Unpriced time"

test('shows no cost for a part the rates cannot price', async () => {
  await withSpentViews(async (beat) => {
    const partly: TimingBreakdown = {
      ...unpriced(breakdown()),
      pricedCost: 15.64,
      phases: breakdown().phases.map((phase) => (phase.phase === 'verify' ? unpriced(phase) : phase)),
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: partly } })
    await showTime(view, 'logged', beat)
    await showCosts(view)
    assert.equal(amount(view, 'changes-phase-amount-logged:3'), null, 'verify: nothing')
    assert.equal(text(view, 'changes-phase-amount-logged:2'), '$13')
  })
})

test('shows busy times for a change with nothing priced while another shows costs', async () => {
  await withSpentViews(async (beat) => {
    const none: TimingBreakdown = {
      ...unpriced(breakdown()),
      pricedCost: 0,
      anyPriced: false,
      phases: breakdown().phases.map((phase) => ({ ...unpriced(phase), items: [] })),
    }
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: none, second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await showTime(view, 'second', beat)
    await showCosts(view)
    assert.equal(text(view, 'changes-phase-amount-logged:2'), '24m', 'busy times')
    assert.equal(text(view, 'changes-phase-amount-second:2'), '$13', 'the other change: costs')
  })
})

// change-list, "Opening and closing phases", "Remembered Spent measure" and "Remembered phase choices"

test('keeps the phases the person opened or collapsed, and follows the latest phase for the others', async () => {
  await withSpentViews(async (beat) => {
    let current = breakdown()
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: () => Promise.resolve(current) } })
    await showTime(view, 'logged', beat)
    const open = () =>
      [1, 2, 3].filter((n) => view.find({ testId: `changes-phase-chevron-logged:${n}` })?.props.icon === 'expand')
    assert.deepEqual(open(), [3])
    await view.press({ testId: 'changes-phase-chevron-logged:1' })
    assert.deepEqual(open(), [1, 3])
    // "A new phase starts": apply again, started last; explore stays as the person left it.
    current = { ...breakdown(), current: 'apply' }
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view, () => open().includes(2))
    assert.deepEqual(open(), [1, 2])
  })
})

/** The phases open in the Spent view of the change keyed `key`, by number, in the list or on its page (`prefix`). */
const openPhases = (view: TestPanel, key: string, prefix = 'changes') =>
  view
    .findAll({ type: 'IconButton' })
    .filter((button) => button.key?.startsWith(`${prefix}-phase-chevron-${key}:`) && button.props.icon === 'expand')
    .map((button) => Number(button.key?.split(':')[1]))

test('remembers the measure and the phases opened when the panel shows again', async () => {
  await withSpentViews(async (beat) => {
    const timed = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(timed.view, 'logged', beat)
    await showCosts(timed.view)
    await timed.view.press({ testId: 'changes-phase-chevron-logged:1' })
    const view = await timed.again()
    beat()
    await landed(view, () => !view.find({ testId: 'changes-time-reading-logged' }))
    assert.deepEqual([applyAmount(view, 'logged'), openPhases(view, 'logged')], ['$13', [1, 3]])
  })
})

test('shows the same measure in every worktree, as the Spent cells choose it for the whole panel', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    await showCosts(view)
    await focus(view, 'show-actual-changes')
    await showTime(view, 'logged', beat)
    assert.equal(applyAmount(view, 'logged'), '$13')
  })
})

test("expands every phase from the strip's last button, then collapses them all, in the list and on the page", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    const button = (prefix = 'changes') => {
      const found = view.find({ testId: `${prefix}-phases-logged` })
      return found && [found.props.icon, found.label, found.props.tooltip]
    }
    // While the Tasks view shows, the groups button; no phases button until the time is read.
    await view.press({ testId: 'changes-details-logged' })
    assert.deepEqual([button(), Boolean(view.find({ testId: 'changes-groups-logged' }))], [null, true])
    await showTime(view, 'logged', beat)
    assert.equal(view.find({ testId: 'changes-groups-logged' }), null, 'the groups button gives way')
    // The latest phase open: next, all of them; then none; then all again.
    const expand = ['expand', 'Expand all phases', 'Expand all']
    assert.deepEqual([openPhases(view, 'logged'), button()], [[3], expand])
    await view.press({ testId: 'changes-phases-logged' })
    assert.deepEqual(
      [openPhases(view, 'logged'), button()],
      [
        [1, 2, 3],
        ['collapse', 'Collapse all phases', 'Collapse all'],
      ]
    )
    await view.press({ testId: 'changes-phases-logged' })
    assert.deepEqual([openPhases(view, 'logged'), button()], [[], expand])
    // It follows the chevrons: with some open, it still opens them all.
    await view.press({ testId: 'changes-phase-chevron-logged:1' })
    assert.deepEqual(button(), expand)
    // The page shares the choice.
    await openPage(view, 'logged')
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(openPhases(view, 'logged', 'change-page'), [1, 2, 3])
    await goBack(view)
    assert.deepEqual(openPhases(view, 'logged'), [1, 2, 3])
  })
})

test('names what a part ran on: the model family and effort with the most output, then "+" and how many others', () => {
  assert.equal(useLabel([]), undefined, 'no rows recorded')
  assert.equal(useLabel([{ model: 'claude-opus-5-5', effort: 'high', req: 3, out: 900 }]), 'Opus high')
  // The versions of a family count as one; the most output wins over the most requests.
  assert.equal(
    useLabel([
      { model: 'claude-opus-5-5', effort: 'high', req: 9, out: 100 },
      { model: 'claude-opus-5-4', effort: 'high', req: 1, out: 100 },
      { model: 'claude-fable-5-2', effort: 'max', req: 2, out: 300 },
    ]),
    'Fable max +1'
  )
  // Even output: the most requests; a row without an effort or of another form, as recorded.
  assert.equal(
    useLabel([
      { model: 'claude-haiku-5-5', req: 1, out: 50 },
      { model: 'local-model', req: 4, out: 50 },
    ]),
    'local-model +1'
  )
})

test('names a run by its model, version, effort and speed', () => {
  assert.deepEqual(
    [
      { model: 'claude-opus-5-5', effort: 'high' },
      { model: 'claude-fable-5-2', effort: 'max', fast: true as const },
      { model: 'claude-haiku-4-5-20251001' },
      { model: 'claude-sonnet-5' },
      { model: 'local-model', effort: 'low' },
    ].map(runName),
    ['Opus 5.5 high', 'Fable 5.2 max fast', 'Haiku 4.5', 'Sonnet 5', 'local-model low']
  )
})

/**
 * `breakdown()` whose requests ran on Fable at max effort, 300k output tokens costing $12, on Opus at high
 * effort, 100k costing $2, and on Opus in fast mode, 100k the rates can't price, listed in another order.
 */
const onThreeRuns = (): TimingBreakdown => ({
  ...unpriced(breakdown()),
  pricedCost: 14,
  use: [
    { model: 'claude-opus-5-5', effort: 'high', fast: true, req: 1, out: 100_000 },
    { model: 'claude-opus-5-5', effort: 'high', req: 40, out: 100_000 },
    { model: 'claude-fable-5-2', effort: 'max', req: 223, out: 300_000 },
  ],
})

test('lists the models under "Models" in the footer, each with its requests, amount and share', async () => {
  await withSpentViews(async (beat) => {
    const { view, again } = await mountTimed({ changes: [logged()], timings: { logged: onThreeRuns() } })
    await showTime(view, 'logged', beat)
    // Between the footer's divider and the wall time, collapsed at first, its chevron in the phases' column.
    const last = (count: number) =>
      treeRows(view, 'changes-children-logged')
        .map((row) => row.key)
        .slice(-count)
    assert.deepEqual(last(6), [
      'changes-footer-divider-logged',
      'changes-footer-space-logged',
      'changes-models-logged',
      'changes-tokens-logged',
      'changes-wall-logged',
      'changes-end-logged',
    ])
    assert.equal(
      startOf(view, 'changes-models-chevron-logged'),
      startOf(view, 'changes-phase-chevron-logged:1'),
      "in the phases' chevrons' column"
    )
    // No time by model is recorded, so the output tokens stand in for it, and the row says so.
    assert.match(text(view, 'changes-models-logged') ?? '', /^Models.·.output.tokens 500k$/)
    assert.equal(view.find({ testId: 'changes-models-chevron-logged' })?.label, 'Expand Models')
    await view.press({ testId: 'changes-models-chevron-logged' })
    assert.equal(view.find({ testId: 'changes-models-chevron-logged' })?.label, 'Collapse Models')
    assert.deepEqual(guide(view, 'changes-models', 'logged')?.[1], [
      'changes-models-leaf-logged:1',
      'changes-models-leaf-logged:2',
      'changes-models-leaf-logged:3',
      'changes-models-end-logged',
    ])
    // The most output first, then the most requests.
    const names = [1, 2, 3].map((n) => text(view, `changes-models-leaf-logged:${n}`)?.replaceAll('\u00a0', ' '))
    assert.deepEqual(names, [
      '• Fable 5.2 max · 223 requests 300k',
      '• Opus 5.5 high · 40 requests 100k',
      '• Opus 5.5 high fast · 1 request 100k',
    ])
    const amounts = (at: TestPanel = view) => [1, 2, 3].map((n) => amount(at, `changes-models-leaf-amount-logged:${n}`))
    assert.deepEqual(amounts(), [
      ['300k', ['60% of the output tokens', 60]],
      ['100k', ['20% of the output tokens', 20]],
      ['100k', ['20% of the output tokens', 20]],
    ])
    // By cost: each one's price and its share of what can be priced, and nothing for one that can't.
    await showCosts(view)
    assert.equal(text(view, 'changes-models-logged'), 'Models $14')
    assert.deepEqual(amounts(), [['$12', ['86% of the cost', 86]], ['$2', ['14% of the cost', 14]], null])
    // While rows show nothing, the shares alone, and what ran most on "Models".
    await view.press({ testId: 'changes-spent-info' })
    assert.match(text(view, 'changes-models-logged') ?? '', /^Models.·.output.tokens Fable max \+1$/)
    assert.deepEqual(
      amounts().map((shown) => shown?.[0]),
      ['60%', '20%', '20%']
    )
    // Opened, it stays so once the panel shows again.
    const shownAgain = await again()
    beat()
    await landed(shownAgain, () => Boolean(shownAgain.find({ testId: 'changes-models-logged' })))
    assert.equal(shownAgain.find({ testId: 'changes-models-chevron-logged' })?.label, 'Collapse Models')
  })
})

/** A usage row on Opus at high effort: 1M tokens read from the cache, 50k written to it, 30k output, 20k of it thinking. */
const opusTokens = { model: 'claude-opus-5-5', effort: 'high', req: 9, in: 400, out: 30_000, think: 20_000 }
const withTokens = (more: Partial<TimingBreakdown> = {}): TimingBreakdown => ({
  ...breakdown(),
  pricedCost: 1.2016,
  use: [{ ...opusTokens, read: 1_000_000, w1h: 50_000 }],
  ...more,
})

test('splits the cost by kind of token under "Tokens", whatever rows show', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: withTokens() } })
    await showTime(view, 'logged', beat)
    assert.equal(plain(view, 'changes-tokens-logged'), 'Tokens $1')
    await view.press({ testId: 'changes-tokens-chevron-logged' })
    // The most costly first; the input, 0.1% of the cost, is left out.
    const byCost = [
      ['• Cache writes · 50k $0.40', '33% of the cost'],
      ['• Thinking · 20k $0.40', '33% of the cost'],
      ['• Cache reads · 1M $0.20', '17% of the cost'],
      ['• Answers · 10k $0.20', '17% of the cost'],
    ]
    assert.deepEqual(leaves(view, 'tokens', 4), byCost)
    assert.equal(view.find({ testId: 'changes-tokens-leaf-logged:5' }), null)
    await showCosts(view)
    assert.deepEqual(leaves(view, 'tokens', 4), byCost, 'the same while rows show costs')
    // While rows show nothing, the shares alone.
    await view.press({ testId: 'changes-spent-info' })
    assert.equal(plain(view, 'changes-tokens-logged'), 'Tokens')
    assert.equal(leaves(view, 'tokens', 1)[0]?.[0], '• Cache writes · 50k 33%')
  })
})

test('counts the tokens by kind when none of the requests can be priced', async () => {
  await withSpentViews(async (beat) => {
    const use = [{ ...opusTokens, fast: true as const, read: 60_000, w1h: 9_600 }]
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: withTokens({ anyPriced: false, pricedCost: 0, use }) },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-tokens-chevron-logged' })
    assert.equal(plain(view, 'changes-tokens-logged'), 'Tokens 100k')
    assert.deepEqual(leaves(view, 'tokens', 4), [
      ['• Cache reads 60k', '60% of the tokens'],
      ['• Thinking 20k', '20% of the tokens'],
      ['• Answers 10k', '10% of the tokens'],
      ['• Cache writes 10k', '10% of the tokens'],
    ])
  })
})

test('leaves the footer as it is when the phases button opens and collapses every phase', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: withTokens() } })
    await showTime(view, 'logged', beat)
    const openBranches = () =>
      ['models', 'tokens', 'wall'].filter((branch) => view.find({ testId: `changes-${branch}-leaf-logged:1` }))
    await view.press({ testId: 'changes-phases-logged' })
    assert.deepEqual([openPhases(view, 'logged'), openBranches()], [[1, 2, 3], []], 'still collapsed')
    await view.press({ testId: 'changes-tokens-chevron-logged' })
    await view.press({ testId: 'changes-phases-logged' })
    assert.deepEqual([openPhases(view, 'logged'), openBranches()], [[], ['tokens']], 'the one opened still open')
  })
})

test('leaves "Models" and "Tokens" out for a change whose log records no requests', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    assert.equal(view.find({ testId: 'changes-models-logged' }), null)
    assert.equal(view.find({ testId: 'changes-tokens-logged' }), null)
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
  })
})

test('shows what each phase and item ran on before its share while rows show nothing', async () => {
  await withSpentViews(async (beat) => {
    const ran = (model: string, effort: string, out: number) => [{ model, effort, req: 1, out }]
    const base = breakdown()
    const used: TimingBreakdown = {
      ...base,
      phases: base.phases.map((phase) =>
        phase.phase === 'apply'
          ? {
              ...phase,
              use: [...ran('claude-opus-5-5', 'max', 500), ...ran('claude-fable-5-2', 'max', 100)],
              items: phase.items.map((item, i) =>
                i === 0 ? { ...item, use: ran('claude-opus-5-5', 'high', 50) } : item
              ),
            }
          : phase
      ),
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: used } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    // From times, two presses: costs, then nothing.
    await view.press({ testId: 'changes-spent-info' })
    await view.press({ testId: 'changes-spent-info' })
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['Opus max +1 · 75%', ['75% of the busy time', 75]])
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:1'), ['Opus high · 6%', ['6% of the busy time', 6]])
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:2')?.[0], '65%', 'nothing recorded: the share alone')
    // While rows show times, the amounts alone.
    await view.press({ testId: 'changes-spent-info' })
    assert.equal(applyAmount(view, 'logged'), '24m')
  })
})

test('forgets the phases opened of a change a read no longer finds', async () => {
  await withSpentViews(async (beat) => {
    let found = true
    const { view } = await mountTimed({ changes: () => (found ? [logged()] : []), timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-phase-chevron-logged:1' })
    found = false
    beat(6)
    await landed(view, () => !view.find({ testId: 'changes-details-logged' }))
    found = true
    beat(6)
    await landed(view, () => Boolean(view.find({ testId: 'changes-details-logged' })))
    await showTime(view, 'logged', beat)
    assert.deepEqual(openPhases(view, 'logged'), [3], 'the latest phase alone')
  })
})

// change-list, "Reading a change's time"

test('reads a change\'s time only once its Spent view shows, with "Reading the time…" until it lands', async () => {
  await withSpentViews(async (beat) => {
    const later = deferred<TimingBreakdown>()
    const { view, asked } = await mountTimed({ changes: [logged()], timings: { logged: () => later.promise } })
    await view.press({ testId: 'changes-details-logged' })
    beat(2)
    await landed(view)
    assert.deepEqual(asked, [], 'not while its Tasks view shows')
    await view.press({ testId: 'changes-artifact-logged:spent' })
    beat()
    await drawn()
    const reading = view
      .findAll({ type: 'Text' })
      .find((item) => item.path.includes('/changes-time-reading-logged/') || item.key === 'changes-time-reading-logged')
    assert.deepEqual([asked, reading?.text, reading?.props.muted], [['logged'], 'Reading the time…', true])
    const start = startOf(view, 'changes-time-reading-logged')
    later.resolve(breakdown())
    await landed(view, () => !view.find({ testId: 'changes-time-reading-logged' }))
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
    assert.equal(start, startOf(view, 'changes-phase-chevron-logged:1') + 24, "where a phase's name starts")
  })
})

test('reads the time again only when a read of the changes finds the busy time changed, and not while hidden', async () => {
  await withSpentViews(async (beat) => {
    let busy = minutes(32)
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: { logged: () => Promise.resolve({ ...breakdown(), ms: busy, wallMs: busy + minutes(27) }) },
    })
    await showTime(view, 'logged', beat)
    // "Nothing new": the changes are read again, as they are, and the time isn't.
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.deepEqual(asked, ['logged'])
    // "Work goes on".
    busy = minutes(40)
    await nextRead(view, beat)
    assert.deepEqual([asked.length, text(view, 'changes-wall-amount-logged')], [2, '1h 07m'])
    // Nor while the change's details are hidden, its Spent view still chosen: a collapsed row draws none.
    await view.press({ testId: 'changes-details-logged' })
    busy = minutes(42)
    await nextRead(view, beat)
    assert.deepEqual([asked.length, view.find({ testId: 'changes-wall-logged' })], [2, null])
    // "A hidden view".
    await view.press({ testId: 'changes-details-logged' })
    await view.press({ testId: 'changes-artifact-logged:tasks' })
    busy = minutes(45)
    await nextRead(view, beat)
    assert.equal(asked.length, 2)
  })
})

test('says why a read of the time failed, or keeps what an earlier read found', async () => {
  await withSpentViews(async (beat) => {
    const denied = "EACCES: permission denied, open '/repo/openspec/changes/logged/timing.jsonl'"
    let fails = true
    let busy = minutes(32)
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: {
        logged: () => (fails ? Promise.reject(hostError('action_failed', denied)) : Promise.resolve(breakdown())),
      },
    })
    await view.press({ testId: 'changes-details-logged' })
    await view.press({ testId: 'changes-artifact-logged:spent' })
    beat()
    await landed(view, () => Boolean(view.find({ testId: 'changes-time-error-logged' })))
    const line = view
      .findAll({ type: 'Text' })
      .find((item) => item.path.includes('/changes-time-error-logged/') || item.key === 'changes-time-error-logged')
    assert.deepEqual([line?.text, line?.props.muted], [`Couldn't read the time: ${denied}`, true])
    // A read that works, then one that fails: the rows stay.
    fails = false
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view, () => Boolean(view.find({ testId: 'changes-wall-logged' })))
    fails = true
    busy = minutes(33)
    await nextRead(view, beat)
    assert.equal(asked.length, 3, 'read again, and failed')
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
    assert.equal(view.find({ testId: 'changes-time-error-logged' }), null)
  })
})

// panel-data, "Answers for another worktree"

test('keeps the time that shows over an answer for another worktree, and reads it again on the next heartbeat', async () => {
  await withSpentViews(async (beat) => {
    let busy = minutes(32)
    let readFor = 'workspace-main'
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: { logged: () => Promise.resolve({ ...breakdown(), ms: busy, wallMs: busy + minutes(27) }) },
      readFor: () => readFor,
    })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'changes-wall-amount-logged'), '59m')
    // Orca focused another worktree, and the worker answers for it before the panel learns of the focus.
    readFor = 'workspace-other'
    busy = minutes(40)
    await nextRead(view, beat)
    assert.deepEqual([asked.length, text(view, 'changes-wall-amount-logged')], [2, '59m'], 'kept')
    assert.equal(view.find({ testId: 'changes-time-reading-logged' }), null, 'no longer reading')
    // Read again on the next heartbeat, though the busy time is the same: the answer for "main" lands.
    readFor = 'workspace-main'
    beat()
    await landed(view, () => text(view, 'changes-wall-amount-logged') === '1h 07m')
    assert.equal(asked.length, 3)
  })
})

// change-page, "Spent view on a change's page"

test("shows the Spent view on a change's page from its left edge, sharing the measure and the phases with the list", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: breakdown(), second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-phase-chevron-logged:3' })
    await openPage(view, 'logged')
    assert.deepEqual(openPhases(view, 'logged', 'change-page'), [], '"Verify" collapsed there too')
    assert.equal(startOf(view, 'change-page-phase-chevron-logged:1'), 0)
    assert.equal(applyAmount(view, 'logged', 'change-page'), '24m')
    await goBack(view)
    await showCosts(view)
    await openPage(view, 'logged')
    assert.equal(applyAmount(view, 'logged', 'change-page'), '$13')
  })
})

test("shares the footer's open branches between the list and the page, its divider from edge to edge there", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: withTokens() } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-tokens-chevron-logged' })
    await openPage(view, 'logged')
    const label = (at: string) => view.find({ testId: at })?.label
    assert.deepEqual(
      ['models', 'tokens', 'wall'].map((branch) => label(`change-page-${branch}-chevron-logged`)),
      ['Expand Models', 'Collapse Tokens', 'Expand Wall time']
    )
    // The divider: from the page's left edge, a box of no fixed width in a column, so as wide as the page.
    assert.equal(startOf(view, 'change-page-footer-divider-logged'), 0)
    const divider = nodes(view).find((node) => node.key === 'change-page-footer-divider-logged')
    assert.equal(divider?.props?.width, undefined)
    // Collapsed on the page, collapsed in the list.
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    await goBack(view)
    assert.equal(label('changes-tokens-chevron-logged'), 'Expand Tokens')
  })
})

test("shows a sample change's own breakdown, asking the worker for nothing", async () => {
  await withSpentViews(async (beat) => {
    const host = mockHost({ requests: {} })
    const view = await mountPanel({ host })
    mounted.add(view)
    await showTime(view, 'show-change-time', beat)
    assert.ok(text(view, 'changes-wall-show-change-time')?.startsWith('Wall time '))
    assert.deepEqual(openPhases(view, 'show-change-time'), [4], 'apply, its latest')
    assert.deepEqual(changeRequests(view.host), [])
  })
})
