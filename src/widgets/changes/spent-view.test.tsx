import type { MountOptions, TestPanel } from 'orca/testing'
import { assert, hostError, mockHost, mount, test } from 'orca/testing'
import * as panel from '../../panel'
import type { Change, TimingAmounts, TimingBreakdown, TimingItem } from '../../shared/openspec'
import {
  boxes,
  change,
  deferred,
  goBack,
  group,
  guide,
  nodes,
  openPage,
  startOf,
  task,
  text,
  withHeartbeats,
} from '../../testing'
import { entriesWidth } from './spent-view'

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
 * them, then verify (3m, $1.63), started last.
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
    { phase: 'verify', ...part(minutes(3), 1.63), wallMs: minutes(5), items: [] },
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
 * it unmounts the panel and mounts it again with what it persisted.
 */
async function mountTimed({
  changes,
  timings,
  persisted = { plugin: { dataSource: 'worktree' } },
  asked = [],
}: {
  changes: Change[] | (() => Change[])
  timings: Timings
  persisted?: MountOptions['persisted']
  asked?: string[]
}): Promise<{ view: TestPanel; asked: string[]; again: () => Promise<TestPanel> }> {
  const host = mockHost({
    requests: {
      'openspec.changes': () => ({ kind: 'changes', changes: typeof changes === 'function' ? changes() : changes }),
      'openspec.timing': async (input: unknown) => {
        const { key } = input as { key: string }
        asked.push(key)
        const found = timings[key]
        if (!found) return { kind: 'no-log' }
        return { kind: 'timing', breakdown: typeof found === 'function' ? await found() : found }
      },
    },
  })
  const view = await mount(panel, { host, persisted })
  mounted.add(view)
  await focus(view, 'main')
  const again = async () => {
    const { plugin, workspace } = view.persisted
    await view.unmount()
    mounted.delete(view)
    return (await mountTimed({ changes, timings, persisted: { plugin, workspace }, asked })).view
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
    .filter((nodeKey) => new RegExp(`^changes-(measure|phase|time-item)-${key}(:\\d|$)`).test(nodeKey))
    .map((nodeKey) => nodeKey.replace(`changes-`, '').replace(`-${key}`, ''))

/** The measure row's entries, as [name, current, disabled], and its wall time. */
const measureRow = (view: TestPanel, key: string) => [
  view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.key?.startsWith(`changes-measure-${key}:`))
    .map((item) => [item.text, item.props.current, item.props.disabled === true]),
  text(view, `changes-wall-${key}`),
]

/** An amount at a row's end, keyed `testId`, as [its text, its line as [name, fill] or null]; null for none. */
function amount(view: TestPanel, testId: string) {
  if (!view.find({ testId })) return null
  const inside = (type: 'Text' | 'Progress') =>
    view.findAll({ type }).find((item) => item.path.includes(`/${testId}/`) || item.key === testId)
  const line = inside('Progress')
  return [inside('Text')?.text, line ? [line.props.label, line.props.value] : null]
}

// change-list, "Spent view"

test('draws the measure row, then the phases in order, the latest open with its items beside a guide', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    assert.deepEqual(timeRows(view, 'logged'), ['measure', 'phase:1', 'phase:2', 'phase:3'])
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

test('starts with the lines before the first phase, as "Before a phase"', async () => {
  await withSpentViews(async (beat) => {
    const early = {
      ...breakdown(),
      phases: [{ ...part(minutes(2)), wallMs: minutes(4), items: [] }, ...breakdown().phases],
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: early } })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'changes-phase-logged:1'), 'Before a phase 2m 00s')
  })
})

// change-list, "Spent measure" and "Spent amounts"

test('shows busy times with lines filled to their share, and the measure row with both totals and the wall time', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    assert.deepEqual(measureRow(view, 'logged'), [
      [
        ['Busy 32m', true, false],
        ['Cost ~$17.27', false, false],
      ],
      '59m wall',
    ])
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['24m', ['75% of the busy time', 75]])
    await view.press({ testId: 'changes-phase-chevron-logged:2' })
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:1'), ['1m 54s', ['6% of the busy time', 6]])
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

test('shows costs in every Spent view once Cost is chosen, and remembers it', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: breakdown(), second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await showTime(view, 'second', beat)
    await view.press({ testId: 'changes-measure-logged:cost' })
    assert.deepEqual(measureRow(view, 'logged')[0], [
      ['Busy 32m', false, false],
      ['Cost ~$17.27', true, false],
    ])
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['~$13.36', ['77% of the cost', 77]])
    assert.equal(text(view, 'changes-phase-amount-second:2'), '~$13.36', 'the other Spent view too')
    const memory = view.persisted.plugin.memory as { scopes: Record<string, { measure?: string }> }
    assert.equal(memory.scopes['worktree:workspace-main']?.measure, 'cost')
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
    assert.deepEqual(amount(view, 'changes-phase-amount-logged:2'), ['4s', ['1% of the busy time', 1]])
  })
})

// change-list, "Spent items"

test('shows a task item with its mark, number and first line, an artifact with how it was written, the rest, and a tick with the one before it', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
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
    assert.equal(text(view, 'changes-time-item-logged:2:1'), '● 1.1 Add the rows of the Spent view 1m 54s')
    assert.deepEqual(texts('logged:1:1')[0], ['◇', 'muted'], "an artifact's mark")
    assert.equal(
      text(view, 'changes-time-item-logged:1:1'),
      '◇ proposal.md · created 3m 00s',
      'how it was written, after a dot'
    )
    assert.equal(text(view, 'changes-time-item-logged:2:4'), 'After the last of these 1m 11s')
    assert.deepEqual(texts('logged:2:4')[0], ['After the last of these', 'muted'], 'muted, with no mark')
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:4'), ['1m 11s', ['4% of the busy time', 4]])
    // Task 1.3, ticked with 1.2: "with 1.2", muted, and no line.
    assert.deepEqual(amount(view, 'changes-time-amount-logged:2:3'), ['with 1.2', null])
  })
})

// change-list, "Unpriced time"

test('shows no cost for a part the rates cannot price, and "Cost" alone while some requests cannot be', async () => {
  await withSpentViews(async (beat) => {
    const partly: TimingBreakdown = {
      ...unpriced(breakdown()),
      pricedCost: 15.64,
      phases: breakdown().phases.map((phase) => (phase.phase === 'verify' ? unpriced(phase) : phase)),
    }
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: partly } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-measure-logged:cost' })
    assert.deepEqual(measureRow(view, 'logged')[0], [
      ['Busy 32m', false, false],
      ['Cost', true, false],
    ])
    assert.equal(amount(view, 'changes-phase-amount-logged:3'), null, 'verify: nothing')
    assert.equal(text(view, 'changes-phase-amount-logged:2'), '~$13.36')
  })
})

test('disables Cost for a change with nothing priced, which shows busy times while another shows costs', async () => {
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
    await view.press({ testId: 'changes-measure-second:cost' })
    assert.deepEqual(measureRow(view, 'logged')[0], [
      ['Busy 32m', true, false],
      ['Cost', false, true],
    ])
    assert.equal(text(view, 'changes-phase-amount-logged:2'), '24m', 'busy times')
    assert.equal(text(view, 'changes-phase-amount-second:2'), '~$13.36', 'the other change: costs')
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

/** The measure shown in the Spent view of the change keyed `key`: the current entry's name. */
const shownMeasure = (view: TestPanel, key: string, prefix = 'changes') =>
  view
    .findAll({ type: 'ListItem' })
    .find((item) => item.key?.startsWith(`${prefix}-measure-${key}:`) && item.props.current)?.text

test('remembers the measure and the phases opened when the panel shows again', async () => {
  await withSpentViews(async (beat) => {
    const timed = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(timed.view, 'logged', beat)
    await timed.view.press({ testId: 'changes-measure-logged:cost' })
    await timed.view.press({ testId: 'changes-phase-chevron-logged:1' })
    const view = await timed.again()
    beat()
    await landed(view, () => !view.find({ testId: 'changes-time-reading-logged' }))
    assert.deepEqual([shownMeasure(view, 'logged'), openPhases(view, 'logged')], ['Cost ~$17.27', [1, 3]])
  })
})

test("keeps each worktree's measure apart", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'changes-measure-logged:cost' })
    await focus(view, 'show-actual-changes')
    await showTime(view, 'logged', beat)
    assert.equal(shownMeasure(view, 'logged'), 'Busy 32m', 'a worktree where no measure was chosen')
    await focus(view, 'main')
    beat()
    await landed(view, () => !view.find({ testId: 'changes-time-reading-logged' }))
    assert.equal(shownMeasure(view, 'logged'), 'Cost ~$17.27')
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
    assert.equal(shownMeasure(view, 'logged'), 'Busy 32m')
    assert.equal(start, startOf(view, 'changes-phase-chevron-logged:1') + 24, "where a phase's name starts")
  })
})

test('reads the time again only when a read of the changes finds the busy time changed, and not while hidden', async () => {
  await withSpentViews(async (beat) => {
    let busy = minutes(32)
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: { logged: () => Promise.resolve({ ...breakdown(), ms: busy }) },
    })
    await showTime(view, 'logged', beat)
    // "Nothing new": the changes are read again, as they are, and the time isn't.
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.deepEqual(asked, ['logged'])
    // "Work goes on".
    busy = minutes(40)
    await nextRead(view, beat)
    assert.deepEqual([asked.length, shownMeasure(view, 'logged')], [2, 'Busy 40m'])
    // "A hidden view".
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
    await landed(view, () => Boolean(shownMeasure(view, 'logged')))
    fails = true
    busy = minutes(33)
    await nextRead(view, beat)
    assert.equal(asked.length, 3, 'read again, and failed')
    assert.equal(shownMeasure(view, 'logged'), 'Busy 32m')
    assert.equal(view.find({ testId: 'changes-time-error-logged' }), null)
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
    assert.deepEqual(
      [startOf(view, 'change-page-measure-tabs-logged'), startOf(view, 'change-page-phase-chevron-logged:1')],
      [0, 0]
    )
    await view.press({ testId: 'change-page-measure-logged:cost' })
    await goBack(view)
    await showTime(view, 'second', beat)
    assert.equal(shownMeasure(view, 'second'), 'Cost ~$17.27')
  })
})

test("shows a sample change's own breakdown, asking the worker for nothing", async () => {
  await withSpentViews(async (beat) => {
    const host = mockHost({ requests: {} })
    const view = await mount(panel, { host })
    mounted.add(view)
    await showTime(view, 'show-change-time', beat)
    assert.equal(shownMeasure(view, 'show-change-time'), 'Busy 13m')
    assert.deepEqual(openPhases(view, 'show-change-time'), [4], 'apply, its latest')
    assert.deepEqual(view.host.callsOf('plugin.request'), [])
  })
})

// change-list, "Narrow measure row"

test('keeps the entries as wide as their names need, and lets the wall time take the room left, shortened first', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({ changes: [logged()], timings: { logged: breakdown() } })
    await showTime(view, 'logged', beat)
    const row = nodes(view).find((node) => node.key === 'changes-measure-logged')
    const [entries, wall] = (row?.children ?? []).filter((child) => typeof child === 'object' && child !== null) as {
      props: Record<string, unknown>
    }[]
    // The strip starts with its indent, the room before the change's details (see `tabStrip`).
    const strip = nodes(view).find((node) => node.key === 'changes-measure-tabs-logged')
    const inset = boxes(strip?.children)[0]?.props?.width as number
    assert.ok(inset > 0, 'indented in the list')
    assert.deepEqual(
      [entries?.props.width, entries?.props.minWidth, entries?.props.grow],
      [entriesWidth(inset, [{ name: 'Busy 32m' }, { name: 'Cost ~$17.27' }]), 0, undefined],
      'a basis that shrinks only in a narrower row'
    )
    assert.deepEqual([wall?.props.grow, wall?.props.width, wall?.props.justify], [true, 0, 'end'])
    const text = view.findAll({ type: 'Text' }).find((item) => item.path.includes('/changes-wall-logged/'))
    assert.deepEqual([text?.text, text?.props.muted, text?.props.truncate], ['59m wall', true, true])
  })
})

test("measures each name in the panel's font, with 9px on each side, 4px between the entries and 9px at the end", () => {
  // "Busy 32m" draws 8.3 + 7.1 + 6.4 + 6.6 + 3.2 + 7.5 + 7.6 + 10.7 = 57.4px, and "Cost" 26.9px.
  assert.equal(entriesWidth(0, [{ name: 'Busy 32m' }, { name: 'Cost' }]), 58 + 18 + (27 + 18) + 4 + 9)
  assert.equal(entriesWidth(38, [{ name: 'Busy 32m' }]), 38 + 58 + 18 + 9)
  // The narrow digits make a longer name no wider: what an average per character got wrong.
  assert.ok(entriesWidth(0, [{ name: 'Cost ~$11.11' }]) < entriesWidth(0, [{ name: 'Cost ~$9.99' }]) + 2)
  assert.equal(entriesWidth(0, [{ name: 'Ä' }]), 8 + 18 + 9, 'any other character counts as 8px')
})
