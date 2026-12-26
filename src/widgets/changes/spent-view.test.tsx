import type { MountOptions, TestPanel } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import type { ChangeMemory } from '../../entities/change'
import type {
  Change,
  TimingAmounts,
  TimingBreakdown,
  TimingItem,
} from '../../shared/openspec'
import {
  boxes,
  change,
  changeRequests,
  deferred,
  detailsShown,
  done,
  drawn,
  goBack,
  group,
  guide,
  landed,
  layoutSize,
  layoutWeight,
  mostChats,
  mountPage,
  mountPanel,
  nextRead,
  nodes,
  openBranches,
  openPage,
  pageRows,
  pressDetails,
  pressEntry,
  sizeOf,
  startOf,
  task,
  text,
  treeRows,
  weightOf,
  withHeartbeats,
} from '../../testing'
import { mostInLayout } from './room'
import { runName, spentNodes, useLabel } from './spent-view'

const minutes = (count: number) => count * 60_000
const seconds = (count: number) => count * 1000

/** A part of a breakdown: `ms`, and `cost` dollars when given. */
const part = (ms: number, cost?: number): TimingAmounts => ({
  ms,
  use: [],
  ...(cost === undefined ? {} : { cost }),
})
const taskItem = (
  id: string,
  ms: number,
  cost?: number,
  more: { with?: string } = {}
): TimingItem => ({
  kind: 'task',
  id,
  ...more,
  ...part(ms, cost),
})

/** A change with a log, its tasks 1.1 to 1.3 checked: "logged", unless named otherwise. */
const logged = (name = 'logged'): Change => ({
  ...change(name, [
    group(
      '1. Work',
      task('1.1', true, 'Add the rows of the Spent view'),
      task('1.2', true),
      task('1.3', true)
    ),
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
        {
          kind: 'artifact',
          file: 'proposal.md',
          op: 'created',
          ...part(minutes(3), 1.27),
        },
        {
          kind: 'artifact',
          file: 'design.md',
          op: 'edited',
          ...part(minutes(2), 1.01),
        },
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
function unpriced<T extends TimingAmounts>({
  cost: _cost,
  ...amounts
}: T): Omit<T, 'cost'> {
  return amounts
}

/** The views `mountTimed` mounted: a test that fails before unmounting its own leaves it to `withHeartbeats`. */
const mounted = new Set<TestPanel>()

/** Runs `use` between heartbeats (see `withHeartbeats`), then unmounts what it left mounted, so a failure doesn't spill into the tests after it. */
function withSpentViews(
  use: (beat: (count?: number) => void) => Promise<void>
): Promise<void> {
  return withHeartbeats(async (beat) => {
    try {
      await use(beat)
    } finally {
      for (const view of mounted) await view.unmount()
      mounted.clear()
    }
  })
}

/** What the worker answers for each change's time, by key: a breakdown, or a function giving one, or failing. */
type Timings = Record<
  string,
  TimingBreakdown | (() => Promise<TimingBreakdown>)
>

/** Focuses the worktree `name`, as Orca does. */
async function focus(view: TestPanel, name: string) {
  await view.emit('workspace.changed', {
    context: {
      workspaceId: `workspace-${name}`,
      branch: name,
      displayName: name,
      terminals: [],
    },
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
}): Promise<{
  view: TestPanel
  asked: string[]
  again: () => Promise<TestPanel>
}> {
  const host = mockHost({
    requests: {
      'openspec.changes': () => ({
        kind: 'changes',
        changes: typeof changes === 'function' ? changes() : changes,
      }),
      'openspec.timing': async (input: unknown) => {
        const { key } = input as { key: string }
        asked.push(key)
        const found = timings[key]
        const named = readFor ? { workspaceId: readFor() } : {}
        if (!found) return { kind: 'no-log', ...named }
        return {
          kind: 'timing',
          breakdown: typeof found === 'function' ? await found() : found,
          ...named,
        }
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
    return (
      await mountTimed({
        changes,
        timings,
        persisted: { plugin, workspace },
        asked,
        readFor,
      })
    ).view
  }
  return { view, asked, again }
}

/** Shows the Spent view of the change keyed `key` on its page, opened first, and lets its time land. */
async function showTime(view: TestPanel, key: string, beat: () => void) {
  if (!view.find({ testId: `change-page-artifacts-${key}` })) {
    if (view.find({ testId: 'change-page-back' })) await goBack(view)
    await openPage(view, key)
  }
  await pressEntry(view, key, 'spent')
  beat()
  await landed(
    view,
    () => !view.find({ testId: `change-page-time-reading-${key}` })
  )
}

/** The Spent view's rows of the change keyed `key`, by key with `change-page-` and the change taken off, in order. */
const timeRows = (view: TestPanel, key: string) =>
  nodes(view)
    .map((node) => node.key ?? '')
    .filter((nodeKey) =>
      new RegExp(`^change-page-(phase|time-item|wall)-${key}(:\\d|$)`).test(
        nodeKey
      )
    )
    .map((nodeKey) =>
      nodeKey.replace(`change-page-`, '').replace(`-${key}`, '')
    )

/**
 * Makes rows show their costs, and so the Spent views too: a press of the page's Spent cell's button,
 * from the times that `mountTimed` starts with.
 */
async function showCosts(view: TestPanel) {
  await view.press({ testId: 'change-page-spent-info' })
}

/** The amount of the second phase of the Spent view of the change keyed `key`. */
const applyAmount = (view: TestPanel, key: string) =>
  text(view, `change-page-phase-amount-${key}:2`)

/** An amount at a row's end, keyed `testId`, as [its text, its line as [name, fill] or null]; null for none. */
function amount(view: TestPanel, testId: string) {
  if (!view.find({ testId })) return null
  const inside = (type: 'Text' | 'Progress') =>
    view
      .findAll({ type })
      .find((item) => item.path.includes(`/${testId}/`) || item.key === testId)
  const line = inside('Progress')
  return [
    inside('Text')?.text,
    line ? [line.props.label, line.props.value] : null,
  ]
}

/** The text of the row keyed `key`, its no-break spaces as plain ones. */
const plain = (view: TestPanel, key: string) =>
  text(view, key)?.replaceAll('\u00a0', ' ')

/** The first `count` leaves of a footer's branch of the change "logged", as [its text, its line's name or null]. */
const leaves = (view: TestPanel, branch: string, count: number) =>
  Array.from({ length: count }, (_, i) => [
    plain(view, `change-page-${branch}-leaf-logged:${i + 1}`),
    amount(view, `change-page-${branch}-leaf-amount-logged:${i + 1}`)?.[1]?.[0]
      ?? null,
  ])

// change-page, "Spent view"

test('draws the phases in order, the latest open with its items beside a guide, then the wall time', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    assert.deepEqual(timeRows(view, 'logged'), [
      'phase:1',
      'phase:2',
      'phase:3',
      'time-item:3:1',
      'wall',
    ])
    assert.deepEqual(
      [1, 2, 3].map(
        (n) =>
          view.find({ testId: `change-page-phase-chevron-logged:${n}` })?.label
      ),
      ['Expand Explore', 'Expand Apply', 'Collapse Verify'],
      'the phase started last open, the others collapsed'
    )
    // "An open phase": its items under it, beside a guide, each mark where the phase's name starts.
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    assert.deepEqual(guide(view, 'change-page-phase', 'logged:2')?.[1], [
      'change-page-time-item-logged:2:1',
      'change-page-time-item-logged:2:2',
      'change-page-time-item-logged:2:3',
      'change-page-time-item-logged:2:4',
      'change-page-phase-end-logged:2',
    ])
    const name = startOf(view, 'change-page-phase-chevron-logged:2') + 24
    assert.deepEqual(
      [1, 2, 3, 4].map((i) =>
        startOf(view, `change-page-time-item-logged:2:${i}`)
      ),
      Array(4).fill(name - 1),
      "each mark's box 1px before the phase's name, as a task's under its group's title"
    )
    assert.equal(
      startOf(view, 'change-page-phase-chevron-logged:2'),
      startOf(view, 'change-page-phase-chevron-logged:1')
    )
  })
})

test('starts with the lines before the first phase, as "Before a phase", which has nothing to open', async () => {
  await withSpentViews(async (beat) => {
    const early = {
      ...breakdown(),
      phases: [
        { ...part(minutes(2)), wallMs: minutes(4), items: [] },
        ...breakdown().phases,
      ],
    }
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: early },
    })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'change-page-phase-logged:1'), 'Before a phase 2m')
    // Without items, it has nothing to open: its chevron is disabled, pointing right, whatever was chosen,
    // and the phases button leaves it out.
    const chevron = () => {
      const found = view.find({ testId: 'change-page-phase-chevron-logged:1' })
      return found && [found.props.icon, found.props.disabled]
    }
    assert.deepEqual(chevron(), ['next', true])
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(
      [chevron(), view.find({ testId: 'change-page-phases-logged' })?.label],
      [['next', true], 'Collapse all phases']
    )
    assert.equal(
      view.find({ testId: 'change-page-phase-children-logged:1' }),
      null,
      'no guide under it'
    )
  })
})

test('keeps the latest phase closed, its chevron disabled, until a read finds an item in it', async () => {
  await withSpentViews(async (beat) => {
    const [explore, apply, verify] = breakdown().phases
    assert.ok(explore && apply && verify)
    // "The latest phase without items".
    let current: TimingBreakdown = {
      ...breakdown(),
      phases: [explore, apply, { ...verify, items: [] }],
    }
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: () => Promise.resolve(current) },
    })
    await showTime(view, 'logged', beat)
    const chevron = () => {
      const found = view.find({ testId: 'change-page-phase-chevron-logged:3' })
      return found && [found.props.icon, found.props.disabled === true]
    }
    assert.deepEqual(chevron(), ['next', true])
    // "Items come later".
    current = breakdown()
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view, () => chevron()?.[1] === false)
    assert.deepEqual(chevron(), ['expand', false])
    assert.ok(
      view.find({ testId: 'change-page-time-item-logged:3:1' }),
      'showing the item'
    )
  })
})

// change-page, "Spent measure" and "Spent amounts"

test('ends with a footer under a divider across the view, its wall time split by phase', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    const node = (key: string) => nodes(view).find((item) => item.key === key)
    const last = (count: number) =>
      pageRows(view)
        .map((row) => row.key)
        .slice(-count)
    // The last phase is open, and ends with no divider of its own: the footer's ends it.
    assert.deepEqual(last(4), [
      'change-page-time-item-logged:3:1',
      'change-page-footer-divider-logged',
      'change-page-footer-space-logged',
      'change-page-wall-logged',
    ])
    assert.equal(node('change-page-phase-end-logged:3'), undefined)
    const divider = node('change-page-footer-divider-logged')
    assert.deepEqual(
      [
        divider?.props?.height,
        divider?.props?.justify,
        boxes(divider?.children).map((child) => child.type),
      ],
      [5, 'end', ['Separator']],
      '4px under the last phase, with nothing beside it'
    )
    // From the page's left edge, a box of no fixed width in a column, so as wide as the page.
    assert.equal(startOf(view, 'change-page-footer-divider-logged'), 0)
    assert.equal(divider?.props?.width, undefined)
    assert.equal(node('change-page-footer-space-logged')?.props?.height, 4)
    // Collapsed at first, its chevron in the phases' column, and how much of it was busy after its name.
    assert.equal(
      plain(view, 'change-page-wall-logged'),
      'Wall time · 54% busy 59m'
    )
    assert.equal(
      startOf(view, 'change-page-wall-chevron-logged'),
      startOf(view, 'change-page-phase-chevron-logged:1')
    )
    await view.press({ testId: 'change-page-wall-chevron-logged' })
    // Open, it ends with its own divider, and the space after it: nothing follows it on the page.
    assert.deepEqual(last(6), [
      'change-page-wall-logged',
      'change-page-wall-leaf-logged:1',
      'change-page-wall-leaf-logged:2',
      'change-page-wall-leaf-logged:3',
      'change-page-wall-end-logged',
      'change-page-wall-end-space-logged',
    ])
    assert.deepEqual(leaves(view, 'wall', 3), [
      ['• Explore · 5m busy 26m', '44% of the wall time'],
      ['• Apply · 24m busy 28m', '47% of the wall time'],
      ['• Verify · 3m busy 5m', '8% of the wall time'],
    ])
    // Once a later phase follows it, an open phase ends with its own divider again.
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    assert.ok(node('change-page-phase-end-logged:2'))
  })
})

test('keeps the wall time while rows show nothing, the phases under it ending with their shares alone', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'change-page-wall-chevron-logged' })
    // From times, two presses: costs, which leave it as it is, then nothing.
    await showCosts(view)
    assert.equal(
      plain(view, 'change-page-wall-leaf-logged:1'),
      '• Explore · 5m busy 26m'
    )
    await view.press({ testId: 'change-page-spent-info' })
    assert.equal(
      plain(view, 'change-page-wall-logged'),
      'Wall time · 54% busy 59m'
    )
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
    assert.equal(
      plain(view, 'change-page-wall-logged'),
      'Wall time · 150% busy 1h 00m'
    )
    await showTime(view, 'moment', beat)
    assert.equal(plain(view, 'change-page-wall-moment'), 'Wall time 0m')
  })
})

test('shows busy times with lines filled to their share, and the wall time last, with no line of its own', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
    assert.deepEqual(amount(view, 'change-page-wall-amount-logged'), [
      '59m',
      null,
    ])
    assert.deepEqual(amount(view, 'change-page-phase-amount-logged:2'), [
      '24m',
      ['75% of the busy time', 75],
    ])
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:1'), [
      '2m',
      ['6% of the busy time', 6],
    ])
    // Nothing after the amounts: no `end` (see `treeNode`), so their lines end at the right edge, in the
    // column of the groups' count lines, whose rows have none either.
    const parts = (key: string) =>
      boxes(nodes(view).find((node) => node.key === key)?.children).length
    assert.deepEqual(
      [
        'change-page-phase-logged:1',
        'change-page-phase-logged:2',
        'change-page-time-item-logged:2:1',
        'change-page-time-item-logged:2:4',
      ].map(parts),
      [2, 2, 3, 3],
      'the lead and the label with its amount, after an indent for an item'
    )
    const buttons = view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/change-page-time-item-'))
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
    assert.equal(
      applyAmount(view, 'logged'),
      '24m',
      'busy times while rows show them'
    )
    await showCosts(view)
    assert.deepEqual(amount(view, 'change-page-phase-amount-logged:2'), [
      '$13',
      ['77% of the cost', 77],
    ])
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
    await showTime(view, 'second', beat)
    assert.equal(
      applyAmount(view, 'second'),
      '$13',
      "the other change's Spent view too"
    )
    await showTime(view, 'logged', beat)
    // While rows show nothing, the phases and items show only their shares of the busy time, with their
    // lines; a task ticked with the one before it still says so, and the wall time stays.
    await view.press({ testId: 'change-page-spent-info' })
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    assert.deepEqual(amount(view, 'change-page-phase-amount-logged:2'), [
      '75%',
      ['75% of the busy time', 75],
    ])
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:1'), [
      '6%',
      ['6% of the busy time', 6],
    ])
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:3'), [
      'with 1.2',
      null,
    ])
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
  })
})

test("fills a tiny share's line a little", async () => {
  await withSpentViews(async (beat) => {
    const long = {
      ...breakdown(),
      ...part(minutes(120), 50),
      phases: [
        {
          phase: 'apply',
          ...part(minutes(120) - seconds(4), 50),
          wallMs: minutes(130),
          items: [],
        },
        {
          phase: 'archive',
          ...part(seconds(4), 0),
          wallMs: seconds(4),
          items: [],
        },
      ],
      current: 'apply',
    }
    const { view } = await mountTimed({
      changes: [{ ...logged(), busyMs: minutes(120) }],
      timings: { logged: long },
    })
    await showTime(view, 'logged', beat)
    assert.deepEqual(amount(view, 'change-page-phase-amount-logged:2'), [
      '<1m',
      ['1% of the busy time', 1],
    ])
  })
})

// change-page, "Spent items"

test('shows a task item with its mark, number and first line, an artifact with a bullet and how it was written, the rest, and a tick with the one before it', async () => {
  await withSpentViews(async (beat) => {
    // A third artifact, written in a way the hook doesn't write today.
    const base = breakdown()
    const moved: TimingItem = {
      kind: 'artifact',
      file: 'notes.md',
      op: 'moved',
      ...part(0),
    }
    const timing = {
      ...base,
      phases: base.phases.map((phase) =>
        phase.phase === 'explore'
          ? { ...phase, items: [...phase.items, moved] }
          : phase
      ),
    }
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: timing },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'change-page-phase-chevron-logged:1' })
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    const texts = (key: string) =>
      view
        .findAll({ type: 'Text' })
        .filter(
          (item) =>
            item.path.includes(`/change-page-time-item-${key}/`)
            && !item.path.includes('-time-amount-')
        )
        .map((item) => [
          item.text,
          item.props.muted === true ? 'muted' : (item.props.tone ?? 'full'),
        ])
    assert.deepEqual(texts('logged:2:1').slice(0, 2), [
      ['●', 'success'],
      ['1.1', 'muted'],
    ])
    assert.equal(
      text(view, 'change-page-time-item-logged:2:1'),
      '● 1.1 Add the rows of the Spent view 2m'
    )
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
      ['1:1', '1:2', '1:3'].map((at) =>
        text(view, `change-page-time-item-logged:${at}`)
      ),
      [
        '• proposal.md · created 3m',
        '• design.md · edited 2m',
        '• notes.md · moved 0m',
      ]
    )
    assert.equal(
      text(view, 'change-page-time-item-logged:2:4'),
      'After the last of these 1m'
    )
    assert.deepEqual(
      texts('logged:2:4')[0],
      ['After the last of these', 'muted'],
      'muted, with no mark'
    )
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:4'), [
      '1m',
      ['4% of the busy time', 4],
    ])
    // Task 1.3, ticked with 1.2: "with 1.2", muted, and no line.
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:3'), [
      'with 1.2',
      null,
    ])
  })
})

// change-page, "Unpriced time"

test('shows no cost for a part the rates cannot price', async () => {
  await withSpentViews(async (beat) => {
    const partly: TimingBreakdown = {
      ...unpriced(breakdown()),
      pricedCost: 15.64,
      phases: breakdown().phases.map((phase) =>
        phase.phase === 'verify' ? unpriced(phase) : phase
      ),
    }
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: partly },
    })
    await showTime(view, 'logged', beat)
    await showCosts(view)
    assert.equal(
      amount(view, 'change-page-phase-amount-logged:3'),
      null,
      'verify: nothing'
    )
    assert.equal(text(view, 'change-page-phase-amount-logged:2'), '$13')
  })
})

test('shows busy times for a change with nothing priced while another shows costs', async () => {
  await withSpentViews(async (beat) => {
    const none: TimingBreakdown = {
      ...unpriced(breakdown()),
      pricedCost: 0,
      anyPriced: false,
      phases: breakdown().phases.map((phase) => ({
        ...unpriced(phase),
        items: [],
      })),
    }
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: none, second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await showCosts(view)
    assert.equal(
      text(view, 'change-page-phase-amount-logged:2'),
      '24m',
      'busy times'
    )
    await showTime(view, 'second', beat)
    assert.equal(
      text(view, 'change-page-phase-amount-second:2'),
      '$13',
      'the other change: costs'
    )
  })
})

// change-page, "Opening and closing phases", "Remembered Spent measure" and "Remembered phase choices"

test('keeps the phases the person opened or collapsed, and follows the latest phase for the others', async () => {
  await withSpentViews(async (beat) => {
    let current = breakdown()
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: () => Promise.resolve(current) },
    })
    await showTime(view, 'logged', beat)
    const open = () => openPhases(view, 'logged')
    assert.deepEqual(open(), [3])
    await view.press({ testId: 'change-page-phase-chevron-logged:1' })
    assert.deepEqual(open(), [1, 3])
    // "A new phase starts": apply again, started last; explore stays as the person left it.
    current = { ...breakdown(), current: 'apply' }
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view, () => open().includes(2))
    assert.deepEqual(open(), [1, 2])
  })
})

/** The phases open in the Spent view of the change keyed `key`, by number. */
const openPhases = (view: TestPanel, key: string) =>
  openBranches(view, `change-page-phase-chevron-${key}`)

test('remembers the measure and the phases opened when the panel shows again', async () => {
  await withSpentViews(async (beat) => {
    const timed = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(timed.view, 'logged', beat)
    await showCosts(timed.view)
    await timed.view.press({ testId: 'change-page-phase-chevron-logged:1' })
    const view = await timed.again()
    beat()
    await landed(
      view,
      () => !view.find({ testId: 'change-page-time-reading-logged' })
    )
    assert.deepEqual(
      [applyAmount(view, 'logged'), openPhases(view, 'logged')],
      ['$13', [1, 3]]
    )
  })
})

test('shows the same measure in every worktree, as the Spent cells choose it for the whole panel', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await showCosts(view)
    await focus(view, 'show-actual-changes')
    await showTime(view, 'logged', beat)
    assert.equal(applyAmount(view, 'logged'), '$13')
  })
})

test("expands every phase from the strip's last button, then collapses them all", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    const button = () => {
      const found = view.find({ testId: 'change-page-phases-logged' })
      return found && [found.props.icon, found.label, found.props.tooltip]
    }
    // While the Tasks view shows, the groups button; no phases button until the time is read.
    await openPage(view, 'logged')
    assert.deepEqual(
      [button(), Boolean(view.find({ testId: 'change-page-groups-logged' }))],
      [null, true]
    )
    await showTime(view, 'logged', beat)
    assert.equal(
      view.find({ testId: 'change-page-groups-logged' }),
      null,
      'the groups button gives way'
    )
    // The latest phase open: next, all of them; then none; then all again.
    const expand = ['expand', 'Expand all phases', 'Expand all']
    assert.deepEqual([openPhases(view, 'logged'), button()], [[3], expand])
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(
      [openPhases(view, 'logged'), button()],
      [
        [1, 2, 3],
        ['collapse', 'Collapse all phases', 'Collapse all'],
      ]
    )
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual([openPhases(view, 'logged'), button()], [[], expand])
    // It follows the chevrons: with some open, it still opens them all.
    await view.press({ testId: 'change-page-phase-chevron-logged:1' })
    assert.deepEqual(button(), expand)
    // "Page closed and opened".
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(openPhases(view, 'logged'), [1, 2, 3])
    await goBack(view)
    await openPage(view, 'logged')
    assert.deepEqual(openPhases(view, 'logged'), [1, 2, 3])
  })
})

test('names what a part ran on: the model family and effort with the most output, then "+" and how many others', () => {
  assert.equal(useLabel([]), undefined, 'no rows recorded')
  assert.equal(
    useLabel([{ model: 'claude-opus-5-5', effort: 'high', req: 3, out: 900 }]),
    'Opus high'
  )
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
    [
      'Opus 5.5 high',
      'Fable 5.2 max fast',
      'Haiku 4.5',
      'Sonnet 5',
      'local-model low',
    ]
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
    {
      model: 'claude-opus-5-5',
      effort: 'high',
      fast: true,
      req: 1,
      out: 100_000,
    },
    { model: 'claude-opus-5-5', effort: 'high', req: 40, out: 100_000 },
    { model: 'claude-fable-5-2', effort: 'max', req: 223, out: 300_000 },
  ],
})

test('lists the models under "Models" in the footer, each with its requests, amount and share', async () => {
  await withSpentViews(async (beat) => {
    const { view, again } = await mountTimed({
      changes: [logged()],
      timings: { logged: onThreeRuns() },
    })
    await showTime(view, 'logged', beat)
    // Between the footer's divider and the wall time, collapsed at first, its chevron in the phases' column.
    const last = (count: number) =>
      pageRows(view)
        .map((row) => row.key)
        .slice(-count)
    assert.deepEqual(last(5), [
      'change-page-footer-divider-logged',
      'change-page-footer-space-logged',
      'change-page-models-logged',
      'change-page-tokens-logged',
      'change-page-wall-logged',
    ])
    assert.equal(
      startOf(view, 'change-page-models-chevron-logged'),
      startOf(view, 'change-page-phase-chevron-logged:1'),
      "in the phases' chevrons' column"
    )
    // No time by model is recorded, so the output tokens stand in for it, and the row says so.
    assert.match(
      text(view, 'change-page-models-logged') ?? '',
      /^Models.·.output.tokens 500k$/
    )
    assert.equal(
      view.find({ testId: 'change-page-models-chevron-logged' })?.label,
      'Expand Models'
    )
    await view.press({ testId: 'change-page-models-chevron-logged' })
    assert.equal(
      view.find({ testId: 'change-page-models-chevron-logged' })?.label,
      'Collapse Models'
    )
    assert.deepEqual(guide(view, 'change-page-models', 'logged')?.[1], [
      'change-page-models-leaf-logged:1',
      'change-page-models-leaf-logged:2',
      'change-page-models-leaf-logged:3',
      'change-page-models-end-logged',
    ])
    // The most output first, then the most requests.
    const names = [1, 2, 3].map((n) =>
      text(view, `change-page-models-leaf-logged:${n}`)?.replaceAll(
        '\u00a0',
        ' '
      )
    )
    assert.deepEqual(names, [
      '• Fable 5.2 max · 223 requests 300k',
      '• Opus 5.5 high · 40 requests 100k',
      '• Opus 5.5 high fast · 1 request 100k',
    ])
    const amounts = (at: TestPanel = view) =>
      [1, 2, 3].map((n) =>
        amount(at, `change-page-models-leaf-amount-logged:${n}`)
      )
    assert.deepEqual(amounts(), [
      ['300k', ['60% of the output tokens', 60]],
      ['100k', ['20% of the output tokens', 20]],
      ['100k', ['20% of the output tokens', 20]],
    ])
    // By cost: each one's price and its share of what can be priced, and nothing for one that can't.
    await showCosts(view)
    assert.equal(text(view, 'change-page-models-logged'), 'Models $14')
    assert.deepEqual(amounts(), [
      ['$12', ['86% of the cost', 86]],
      ['$2', ['14% of the cost', 14]],
      null,
    ])
    // While rows show nothing, the shares alone, and what ran most on "Models".
    await view.press({ testId: 'change-page-spent-info' })
    assert.match(
      text(view, 'change-page-models-logged') ?? '',
      /^Models.·.output.tokens Fable max \+1$/
    )
    assert.deepEqual(
      amounts().map((shown) => shown?.[0]),
      ['60%', '20%', '20%']
    )
    // Opened, it stays so once the panel shows again.
    const shownAgain = await again()
    beat()
    await landed(shownAgain, () =>
      Boolean(shownAgain.find({ testId: 'change-page-models-logged' }))
    )
    assert.equal(
      shownAgain.find({ testId: 'change-page-models-chevron-logged' })?.label,
      'Collapse Models'
    )
  })
})

/** A usage row on Opus at high effort: 1M tokens read from the cache, 50k written to it, 30k output, 20k of it thinking. */
const opusTokens = {
  model: 'claude-opus-5-5',
  effort: 'high',
  req: 9,
  in: 400,
  out: 30_000,
  think: 20_000,
}
const withTokens = (more: Partial<TimingBreakdown> = {}): TimingBreakdown => ({
  ...breakdown(),
  pricedCost: 1.2016,
  use: [{ ...opusTokens, read: 1_000_000, w1h: 50_000 }],
  ...more,
})

test('splits the cost by kind of token under "Tokens", whatever rows show', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: withTokens() },
    })
    await showTime(view, 'logged', beat)
    assert.equal(plain(view, 'change-page-tokens-logged'), 'Tokens $1')
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    // The most costly first; the input, 0.1% of the cost, is left out.
    const byCost = [
      ['• Cache writes · 50k $0.40', '33% of the cost'],
      ['• Thinking · 20k $0.40', '33% of the cost'],
      ['• Cache reads · 1M $0.20', '17% of the cost'],
      ['• Answers · 10k $0.20', '17% of the cost'],
    ]
    assert.deepEqual(leaves(view, 'tokens', 4), byCost)
    assert.equal(
      view.find({ testId: 'change-page-tokens-leaf-logged:5' }),
      null
    )
    await showCosts(view)
    assert.deepEqual(
      leaves(view, 'tokens', 4),
      byCost,
      'the same while rows show costs'
    )
    // While rows show nothing, the shares alone.
    await view.press({ testId: 'change-page-spent-info' })
    assert.equal(plain(view, 'change-page-tokens-logged'), 'Tokens')
    assert.equal(leaves(view, 'tokens', 1)[0]?.[0], '• Cache writes · 50k 33%')
  })
})

test('counts the tokens by kind when none of the requests can be priced', async () => {
  await withSpentViews(async (beat) => {
    const use = [
      { ...opusTokens, fast: true as const, read: 60_000, w1h: 9_600 },
    ]
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: withTokens({ anyPriced: false, pricedCost: 0, use }) },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    assert.equal(plain(view, 'change-page-tokens-logged'), 'Tokens 100k')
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
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: withTokens() },
    })
    await showTime(view, 'logged', beat)
    const openBranches = () =>
      ['models', 'tokens', 'wall'].filter((branch) =>
        view.find({ testId: `change-page-${branch}-leaf-logged:1` })
      )
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(
      [openPhases(view, 'logged'), openBranches()],
      [[1, 2, 3], []],
      'still collapsed'
    )
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    await view.press({ testId: 'change-page-phases-logged' })
    assert.deepEqual(
      [openPhases(view, 'logged'), openBranches()],
      [[], ['tokens']],
      'the one opened still open'
    )
  })
})

test('leaves "Models" and "Tokens" out for a change whose log records no requests', async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    assert.equal(view.find({ testId: 'change-page-models-logged' }), null)
    assert.equal(view.find({ testId: 'change-page-tokens-logged' }), null)
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
  })
})

test('shows what each phase and item ran on before its share while rows show nothing', async () => {
  await withSpentViews(async (beat) => {
    const ran = (model: string, effort: string, out: number) => [
      { model, effort, req: 1, out },
    ]
    const base = breakdown()
    const used: TimingBreakdown = {
      ...base,
      phases: base.phases.map((phase) =>
        phase.phase === 'apply'
          ? {
              ...phase,
              use: [
                ...ran('claude-opus-5-5', 'max', 500),
                ...ran('claude-fable-5-2', 'max', 100),
              ],
              items: phase.items.map((item, i) =>
                i === 0
                  ? { ...item, use: ran('claude-opus-5-5', 'high', 50) }
                  : item
              ),
            }
          : phase
      ),
    }
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: used },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'change-page-phase-chevron-logged:2' })
    // From times, two presses: costs, then nothing.
    await view.press({ testId: 'change-page-spent-info' })
    await view.press({ testId: 'change-page-spent-info' })
    assert.deepEqual(amount(view, 'change-page-phase-amount-logged:2'), [
      'Opus max +1 · 75%',
      ['75% of the busy time', 75],
    ])
    assert.deepEqual(amount(view, 'change-page-time-amount-logged:2:1'), [
      'Opus high · 6%',
      ['6% of the busy time', 6],
    ])
    assert.deepEqual(
      amount(view, 'change-page-time-amount-logged:2:2')?.[0],
      '65%',
      'nothing recorded: the share alone'
    )
    // While rows show times, the amounts alone.
    await view.press({ testId: 'change-page-spent-info' })
    assert.equal(applyAmount(view, 'logged'), '24m')
  })
})

test('forgets the phases opened of a change a read no longer finds', async () => {
  await withSpentViews(async (beat) => {
    let found = true
    const { view } = await mountTimed({
      changes: () => (found ? [logged()] : []),
      timings: { logged: breakdown() },
    })
    await showTime(view, 'logged', beat)
    await view.press({ testId: 'change-page-phase-chevron-logged:1' })
    // The open page keeps its change's choices: the person goes back first.
    await goBack(view)
    found = false
    beat(6)
    await landed(view, () => !view.find({ testId: 'changes-details-logged' }))
    found = true
    beat(6)
    await landed(view, () =>
      Boolean(view.find({ testId: 'changes-details-logged' }))
    )
    await showTime(view, 'logged', beat)
    assert.deepEqual(openPhases(view, 'logged'), [3], 'the latest phase alone')
  })
})

// change-page, "Reading a change's time"

test('reads a change\'s time only once its Spent view shows, with "Reading the time…" until it lands', async () => {
  await withSpentViews(async (beat) => {
    const later = deferred<TimingBreakdown>()
    const { view, asked } = await mountTimed({
      changes: [logged()],
      timings: { logged: () => later.promise },
    })
    await openPage(view, 'logged')
    beat(2)
    await landed(view)
    assert.deepEqual(asked, [], 'not while its Tasks view shows')
    await pressEntry(view, 'logged', 'spent')
    beat()
    await drawn()
    const reading = view
      .findAll({ type: 'Text' })
      .find(
        (item) =>
          item.path.includes('/change-page-time-reading-logged/')
          || item.key === 'change-page-time-reading-logged'
      )
    assert.deepEqual(
      [asked, reading?.text, reading?.props.muted],
      [['logged'], 'Reading the time…', true]
    )
    const start = startOf(view, 'change-page-time-reading-logged')
    later.resolve(breakdown())
    await landed(
      view,
      () => !view.find({ testId: 'change-page-time-reading-logged' })
    )
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
    assert.equal(
      start,
      startOf(view, 'change-page-phase-chevron-logged:1') + 24,
      "where a phase's name starts"
    )
  })
})

test('reads the time again only when a read of the changes finds the busy time changed, and not while hidden', async () => {
  await withSpentViews(async (beat) => {
    let busy = minutes(32)
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: {
        logged: () =>
          Promise.resolve({
            ...breakdown(),
            ms: busy,
            wallMs: busy + minutes(27),
          }),
      },
    })
    await showTime(view, 'logged', beat)
    // "Nothing new": the changes are read again, as they are, and the time isn't.
    await nextRead(view, beat)
    await nextRead(view, beat)
    assert.deepEqual(asked, ['logged'])
    // "Work goes on".
    busy = minutes(40)
    await nextRead(view, beat)
    assert.deepEqual(
      [asked.length, text(view, 'change-page-wall-amount-logged')],
      [2, '1h 07m']
    )
    // Nor while its page is closed, its Spent view still chosen: a collapsed row draws none.
    await goBack(view)
    if (detailsShown(view, 'logged')) await pressDetails(view, 'logged')
    busy = minutes(42)
    await nextRead(view, beat)
    assert.deepEqual(
      [asked.length, view.find({ testId: 'change-page-wall-logged' })],
      [2, null]
    )
    // "A hidden view".
    await openPage(view, 'logged')
    await pressEntry(view, 'logged', 'tasks')
    busy = minutes(45)
    await nextRead(view, beat)
    assert.equal(asked.length, 2)
  })
})

test('says why a read of the time failed, or keeps what an earlier read found', async () => {
  await withSpentViews(async (beat) => {
    const denied =
      "EACCES: permission denied, open '/repo/openspec/changes/logged/timing.jsonl'"
    let fails = true
    let busy = minutes(32)
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: {
        logged: () =>
          fails
            ? Promise.reject(hostError('action_failed', denied))
            : Promise.resolve(breakdown()),
      },
    })
    await openPage(view, 'logged')
    await pressEntry(view, 'logged', 'spent')
    beat()
    await landed(view, () =>
      Boolean(view.find({ testId: 'change-page-time-error-logged' }))
    )
    const line = view
      .findAll({ type: 'Text' })
      .find(
        (item) =>
          item.path.includes('/change-page-time-error-logged/')
          || item.key === 'change-page-time-error-logged'
      )
    assert.deepEqual(
      [line?.text, line?.props.muted],
      [`Couldn't read the time: ${denied}`, true]
    )
    // A read that works, then one that fails: the rows stay.
    fails = false
    await view.press({ type: 'IconButton', label: 'Refresh' })
    beat()
    await landed(view, () =>
      Boolean(view.find({ testId: 'change-page-wall-logged' }))
    )
    fails = true
    busy = minutes(33)
    await nextRead(view, beat)
    assert.equal(asked.length, 3, 'read again, and failed')
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
    assert.equal(view.find({ testId: 'change-page-time-error-logged' }), null)
  })
})

// panel-data, "Answers for another worktree"

test('keeps the time that shows over an answer for another worktree, and reads it again on the next heartbeat', async () => {
  await withSpentViews(async (beat) => {
    let busy = minutes(32)
    let readFor = 'workspace-main'
    const { view, asked } = await mountTimed({
      changes: () => [{ ...logged(), busyMs: busy }],
      timings: {
        logged: () =>
          Promise.resolve({
            ...breakdown(),
            ms: busy,
            wallMs: busy + minutes(27),
          }),
      },
      readFor: () => readFor,
    })
    await showTime(view, 'logged', beat)
    assert.equal(text(view, 'change-page-wall-amount-logged'), '59m')
    // Orca focused another worktree, and the worker answers for it before the panel learns of the focus.
    readFor = 'workspace-other'
    busy = minutes(40)
    await nextRead(view, beat)
    assert.deepEqual(
      [asked.length, text(view, 'change-page-wall-amount-logged')],
      [2, '59m'],
      'kept'
    )
    assert.equal(
      view.find({ testId: 'change-page-time-reading-logged' }),
      null,
      'no longer reading'
    )
    // Read again on the next heartbeat, though the busy time is the same: the answer for "main" lands.
    readFor = 'workspace-main'
    beat()
    await landed(
      view,
      () => text(view, 'change-page-wall-amount-logged') === '1h 07m'
    )
    assert.equal(asked.length, 3)
  })
})

// change-page, "Spent view on a change's page"

test("starts a change's Spent view at its page's left edge, and keeps the measure on another change's page", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged(), logged('second')],
      timings: { logged: breakdown(), second: breakdown() },
    })
    await showTime(view, 'logged', beat)
    assert.equal(startOf(view, 'change-page-phase-chevron-logged:1'), 0)
    assert.equal(applyAmount(view, 'logged'), '24m')
    // "Page closed and opened", in "Remembered phase choices".
    await view.press({ testId: 'change-page-phase-chevron-logged:3' })
    await goBack(view)
    await openPage(view, 'logged')
    assert.deepEqual(openPhases(view, 'logged'), [], '"Verify" still collapsed')
    // "The measure carries over".
    await showCosts(view)
    await showTime(view, 'second', beat)
    assert.equal(applyAmount(view, 'second'), '$13')
  })
})

test("keeps the footer's open branches when the page closes and opens again", async () => {
  await withSpentViews(async (beat) => {
    const { view } = await mountTimed({
      changes: [logged()],
      timings: { logged: withTokens() },
    })
    await showTime(view, 'logged', beat)
    const labels = () =>
      ['models', 'tokens', 'wall'].map(
        (branch) =>
          view.find({ testId: `change-page-${branch}-chevron-logged` })?.label
      )
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    await goBack(view)
    await openPage(view, 'logged')
    assert.deepEqual(labels(), [
      'Expand Models',
      'Collapse Tokens',
      'Expand Wall time',
    ])
    await view.press({ testId: 'change-page-tokens-chevron-logged' })
    await goBack(view)
    await openPage(view, 'logged')
    assert.deepEqual(labels(), [
      'Expand Models',
      'Expand Tokens',
      'Expand Wall time',
    ])
  })
})

test("shows a sample change's own breakdown, asking the worker for nothing", async () => {
  await withSpentViews(async (beat) => {
    const host = mockHost({ requests: {} })
    const view = await mountPanel({ host })
    mounted.add(view)
    await showTime(view, 'show-change-time', beat)
    assert.ok(
      text(view, 'change-page-wall-show-change-time')?.startsWith('Wall time ')
    )
    assert.deepEqual(
      openPhases(view, 'show-change-time'),
      [4],
      'apply, its latest'
    )
    assert.deepEqual(changeRequests(view.host), [])
  })
})

// change-page, "Spent items that don't fit", "A Spent view of any length" and "Phases that don't fit"

/**
 * The time of the change "long", costs and all: for each phase of `items`, in order, that many tasks of a minute each,
 * the last phase started last, and as many rows of "Models" as `models`: one model the rates price, at that many
 * efforts.
 */
function longBreakdown(
  items: Record<string, number>,
  models = 1
): TimingBreakdown {
  const use = Array.from({ length: models }, (_, n) => ({
    model: 'claude-opus-5-6',
    effort: `${n + 1}`,
    req: 1,
    out: 1000 * (models - n),
  }))
  const phases = Object.entries(items).map(([phase, count]) => ({
    phase,
    ...part(minutes(count), count),
    use,
    wallMs: minutes(count),
    items: Array.from({ length: count }, (_, i) =>
      taskItem(`1.${i + 1}`, minutes(1), 1)
    ),
  }))
  const whole = phases.reduce((sum, { items: { length } }) => sum + length, 0)
  const last = phases.at(-1)?.phase
  return {
    ...part(minutes(whole), whole),
    use,
    wallMs: minutes(whole),
    pricedCost: whole,
    anyPriced: true,
    current: last,
    phases,
  }
}

/**
 * Shows the Spent view of the change "long", or `name`, whose time is `time`, with its `phases` and the branches of its
 * `footer` open. Each of its tasks says `words`.
 */
async function showLong(
  beat: () => void,
  time: TimingBreakdown,
  {
    name = 'long',
    words = 'x'.repeat(2000),
    phases = {},
    footer = {},
    ...more
  }: { name?: string; words?: string } & Pick<
    ChangeMemory,
    'phases' | 'footer'
  > &
    Pick<Parameters<typeof mountPage>[0], 'amount' | 'chats'> = {}
): Promise<TestPanel> {
  const tasks = Array.from({ length: 1000 }, (_, i) =>
    task(`1.${i + 1}`, true, words)
  )
  const item = {
    ...change(name, [group('1. Long', ...tasks)]),
    busyMs: time.ms,
    cost: time.pricedCost,
  }
  const view = await mountPage({
    item,
    left: { view: 'spent', phases, footer },
    breakdown: time,
    amount: 'time',
    ...more,
  })
  mounted.add(view)
  beat()
  await landed(view)
  assert.deepEqual(view.errors, [])
  return view
}

/**
 * What stands under each open phase of the change "long", as [the phase's number, how many of its items, the line that
 * counts the others]. Fails unless the items are its first ones, in order, and that line comes right after them.
 */
function underPhases(view: TestPanel): [number, number, string?][] {
  return openBranches(view, 'change-page-phase-chevron-long').map((n) => {
    const keys = treeRows(view, `change-page-phase-children-long:${n}`).map(
      ({ key }) => key ?? ''
    )
    const shown = keys.filter((key) =>
      key.startsWith('change-page-time-item-')
    ).length
    const left = `change-page-items-left-long:${n}`
    const items = Array.from(
      { length: shown },
      (_, i) => `change-page-time-item-long:${n}:${i + 1}`
    )
    const line = keys.includes(left)
    const rows = keys.filter((key) => !key.startsWith('change-page-phase-end-'))
    assert.deepEqual(rows, [...items, ...(line ? [left] : [])])
    return line ? [n, shown, text(view, left)] : [n, shown]
  })
}

test('shows as many items of a long phase as fit, then a line that counts the others, and the footer', async () => {
  await withSpentViews(async (beat) => {
    // "A long apply phase"
    const view = await showLong(beat, longBreakdown({ explore: 5, apply: 400 }))
    const [[n, shown, line], ...others] = underPhases(view)
    assert.deepEqual([n, others], [2, []])
    assert.ok(shown > 190 && shown < 230, `${shown} shown`)
    assert.equal(line, `${400 - shown} items aren't shown.`)
    assert.ok(layoutSize(view) > 4800, `${layoutSize(view)} of 5,000`)
    // It starts where the items' text does.
    const left = 'change-page-items-left-long:2'
    assert.equal(
      startOf(view, left),
      startOf(view, 'change-page-time-item-long:2:1') + 16
    )
    // "The footer under a long phase"
    assert.deepEqual(
      pageRows(view)
        .map(({ key }) => key)
        .slice(-6),
      [
        left,
        ...['footer-divider', 'footer-space', 'models', 'tokens', 'wall'].map(
          (part) => `change-page-${part}-long`
        ),
      ]
    )
  })
})

test("shows the latest phase's items before those of the others from the top", async () => {
  await withSpentViews(async (beat) => {
    // "The latest phase"
    const phases = { explore: true, apply: true, verify: true }
    const view = await showLong(
      beat,
      longBreakdown({ explore: 3, apply: 400, verify: 3 }),
      { phases }
    )
    const [explore, [n, shown, line], verify] = underPhases(view)
    assert.deepEqual([explore, n, verify], [[1, 3], 2, [3, 3]])
    assert.equal(
      line,
      `${400 - shown} items aren't shown. Collapse other phases to make room.`
    )
    // So does a latest phase that is long itself, with nothing left for the others.
    const long = await showLong(
      beat,
      longBreakdown({ explore: 3, apply: 400 }),
      { phases }
    )
    const [first, [, most]] = underPhases(long)
    assert.deepEqual(first, [
      1,
      0,
      "3 items aren't shown. Collapse other phases to make room.",
    ])
    assert.ok(most > shown - 10, `${most} shown`)
  })
})

test("shows every row of the footer's open branches before any item", async () => {
  await withSpentViews(async (beat) => {
    // "Opening a branch of the footer"
    const view = await showLong(beat, longBreakdown({ apply: 400 }, 12))
    const [[, before]] = underPhases(view)
    await view.press({ testId: 'change-page-models-chevron-long' })
    assert.deepEqual(
      treeRows(view, 'change-page-models-children-long').map(({ key }) => key),
      [
        ...Array.from(
          { length: 12 },
          (_, i) => `change-page-models-leaf-long:${i + 1}`
        ),
        'change-page-models-end-long',
      ]
    )
    const [[, shown, line]] = underPhases(view)
    assert.ok(shown < before - 10, `${shown} of ${before} shown`)
    assert.equal(line, `${400 - shown} items aren't shown.`)
    // It goes on updating.
    await view.press({ testId: 'change-page-models-chevron-long' })
    assert.deepEqual(underPhases(view), [
      [1, before, `${400 - before} items aren't shown.`],
    ])
    assert.deepEqual(view.errors, [])
  })
})

/** The numbers of the phases of the change "long" whose rows its Spent view draws, in the order it draws them. */
const drawnPhases = (view: TestPanel) =>
  nodes(view)
    .flatMap(
      ({ key }) => /^change-page-phase-long:(\d+)$/.exec(key ?? '')?.[1] ?? []
    )
    .map(Number)

test('counts the phases, and the rows of the footer, of a log that names more than fit', async () => {
  await withSpentViews(async (beat) => {
    // "More phases than fit", with long names in a script that takes 3 bytes for each letter
    const items = Object.fromEntries(
      Array.from({ length: 1000 }, (_, n) => [
        `${n + 1} ${'任'.repeat(2000)}`,
        2,
      ])
    )
    const view = await showLong(beat, longBreakdown(items, 1000))
    /**
     * The first phases and the latest, its items right after its row, then the line about the others, then the footer.
     */
    const holds = (latestItems: [number, string?]) => {
      assert.ok(
        layoutWeight(view) <= mostInLayout,
        `${layoutSize(view)} that use ${layoutWeight(view)}`
      )
      const drawn = drawnPhases(view)
      const first = Array.from({ length: drawn.length - 1 }, (_, i) => i + 1)
      assert.deepEqual(drawn, [...first, 1000])
      assert.deepEqual(underPhases(view), [[1000, ...latestItems]])
      const left = `${1000 - drawn.length} phases aren't shown. Collapse other phases to make room.`
      assert.equal(text(view, 'change-page-phases-left-long'), left)
      const keys = pageRows(view).map(({ key }) => key ?? '')
      const [latest, line] = [
        'change-page-phase-long:1000',
        'change-page-phases-left-long',
      ].map((key) => keys.indexOf(key))
      assert.equal(
        line - latest,
        latestItems[1] === undefined ? latestItems[0] + 1 : latestItems[0] + 2
      )
      assert.equal(keys[line + 1], 'change-page-footer-divider-long')
      return drawn.length
    }
    const shown = holds([2])
    assert.ok(shown > 200, `${shown} phases`)
    // The rows of the footer take their room first, which leaves the latest phase none for its items.
    for (const branch of ['models', 'wall']) {
      await view.press({ testId: `change-page-${branch}-chevron-long` })
      const rows = treeRows(view, `change-page-${branch}-children-long`)
      const leaves = rows.filter(({ key }) =>
        key?.startsWith(`change-page-${branch}-leaf-`)
      ).length
      assert.equal(
        text(view, `change-page-${branch}-rows-left-long`),
        `${1000 - leaves} rows aren't shown.`
      )
      assert.deepEqual(view.errors, [], branch)
      assert.ok(holds([0, "2 items aren't shown."]) < shown)
    }
  })
})

// What the rows count for as the view works out how many fit (see src/widgets/changes/room.ts), held to what they draw.

test('counts for each row of the Spent view the nodes that it draws at most, whose size is within their share', async () => {
  await withSpentViews(async (beat) => {
    const long = breakdown()
    const use = [
      {
        model: 'claude-opus-5-6',
        effort: 'max',
        req: 20,
        out: 9000,
        think: 4000,
        read: 900_000,
        w1h: 40_000,
        in: 9000,
      },
      { model: 'claude-haiku-5-5', req: 2, out: 300 },
    ]
    // Requests in each part, so that a share comes after what ran it, and a phase that started without a time.
    const time: TimingBreakdown = {
      ...long,
      use,
      phases: [
        ...long.phases.map((phase) => ({
          ...phase,
          use,
          items: phase.items.map((item) => ({ ...item, use })),
        })),
        { phase: 'archive', ...part(0), wallMs: 0, items: [] },
      ],
    }
    const open = {
      phases: { explore: true, apply: true, verify: true },
      footer: { models: true, tokens: true, wall: true },
    }
    for (const amount of ['time', 'cost', 'none'] as const) {
      for (const footer of [open.footer, undefined]) {
        const view = await showLong(beat, time, {
          phases: open.phases,
          footer,
          amount,
        })
        /** Holds `count` to the largest of the rows whose keys match `keys`. */
        const holds = (keys: RegExp, count: number) => {
          const sizes = nodes(view).flatMap((node) =>
            keys.test(node.key ?? '') ? [weightOf(node)] : []
          )
          assert.equal(
            Math.max(...sizes),
            count,
            `${keys}, ${amount}: ${sizes}`
          )
        }
        holds(/^change-page-phase-long:\d+$/, spentNodes.phase)
        holds(/^change-page-time-item-long:\d+:\d+$/, spentNodes.item)
        holds(/^change-page-time-item-long:2:3$/, spentNodes.tickedWith)
        holds(/^change-page-(models|tokens|wall)-long$/, spentNodes.branch)
        const edge = nodes(view).filter(({ key }) =>
          /^change-page-footer-(divider|space)-long$/.test(key ?? '')
        )
        assert.equal(
          edge.map(sizeOf).reduce((sum, size) => sum + size, 0),
          spentNodes.divider
        )
        if (footer)
          holds(
            /^change-page-(models|tokens|wall)-leaf-long:\d+$/,
            spentNodes.leaf
          )
      }
    }
  })
})

test('keeps 1,000 items within what Orca draws, over no sessions and the most there can be', async () => {
  await withSpentViews(async (beat) => {
    const time = longBreakdown({ explore: 400, propose: 300, apply: 300 }, 20)
    const phases = { explore: true, propose: true, apply: true }
    const footers: Record<string, boolean>[] = [
      {},
      { models: true, tokens: true, wall: true },
    ]
    for (const footer of footers) {
      for (const amount of ['time', 'cost', 'none'] as const) {
        for (const chats of [
          undefined,
          mostChats(['long', 'second', 'third']),
        ]) {
          const view = await showLong(beat, time, {
            phases,
            footer,
            amount,
            ...(chats ? { chats } : {}),
          })
          const size = layoutSize(view)
          // Full, but for what the page and the sessions count over what they draw.
          assert.ok(
            size <= mostInLayout && size > mostInLayout - 300,
            `${size} with ${amount}, ${chats ? 'most' : 'no'} sessions`
          )
          await done(view)
          mounted.delete(view)
        }
      }
    }
  })
})

test('keeps items with long texts within what Orca takes, over no sessions and the most there can be', async () => {
  // A script that takes 3 bytes for each letter, in all that a row can say. The names of models aren't cut.
  const [words, model] = ['任'.repeat(300), '任'.repeat(2000)]
  const use = Array.from({ length: 20 }, (_, i) => ({
    model: `${model}${i}`,
    req: 1,
    out: 1000,
  }))
  const amounts = { ...part(minutes(1), 1), use: use.slice(0, 2) }
  /** The time of 1,000 items like `item` in three open phases. */
  const timeOf = (item: TimingItem): TimingBreakdown => {
    const time = longBreakdown({ [words]: 400, propose: 300, apply: 300 })
    const phases = time.phases.map((phase) => ({
      ...phase,
      use: amounts.use,
      items: phase.items.map(() => item),
    }))
    return { ...time, use, phases }
  }
  await withSpentViews(async (beat) => {
    for (const item of [
      { kind: 'artifact', file: words, op: words, ...amounts },
      { kind: 'task', id: '1.1', ...amounts },
      { kind: 'task', id: '1.1', with: words, ...amounts },
    ] satisfies TimingItem[]) {
      for (const amount of ['cost', 'none'] as const) {
        for (const [name, footer, chats] of [
          ['long', {}, undefined],
          [
            'n'.repeat(255),
            { models: true, tokens: true, wall: true },
            undefined,
          ],
          [
            'long',
            { models: true },
            mostChats(['long', 'second', 'third'], '任'.repeat(512)),
          ],
        ] as const) {
          const phases = { [words]: true, propose: true, apply: true }
          const more = {
            name,
            words,
            phases,
            footer: { ...footer },
            amount,
            ...(chats ? { chats } : {}),
          }
          const view = await showLong(beat, timeOf(item), more)
          const shown = nodes(view).filter(({ key }) =>
            key?.startsWith('change-page-time-item-')
          ).length
          const of = `${shown} of ${Object.keys(item)}, ${amount}, ${chats ? 'most' : 'no'} sessions`
          assert.ok(
            shown > 0 && layoutWeight(view) <= mostInLayout,
            `${of}: ${layoutWeight(view)}`
          )
          await done(view)
          mounted.delete(view)
        }
      }
    }
  })
})
