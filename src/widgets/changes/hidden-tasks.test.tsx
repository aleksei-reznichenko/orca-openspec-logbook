// The lists' rows and dashboards while the person has them hide their tasks: change-list's requirements about it.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mockHost, test } from 'orca/testing'
import type { Change } from '../../shared/openspec'
import {
  archived,
  boxes,
  change,
  changeRow,
  done,
  focus,
  goBack,
  group,
  mountPanel,
  mountWith,
  nodes,
  openPage,
  reload,
  remount,
  showAll,
  showTab,
  task,
  text,
  worker,
} from '../../testing'

const minute = 60_000

/** A group of `total` tasks, the first `checked` of them checked. */
const tasks = (checked: number, total: number) =>
  group(
    '1. Work',
    ...Array.from({ length: total }, (_, n) => task(`1.${n + 1}`, n < checked))
  )

/** What a panel persists once the person hid the tasks, and set rows to show `rowAmount`, if they did. */
const hidden = (rowAmount?: 'time' | 'cost') => ({
  persisted: {
    plugin: { rowTasks: false, ...(rowAmount ? { rowAmount } : {}) },
  },
})

/** Mounts `changes` on the Active tab's "Active", or on the Archived tab when they are archived, with the tasks hidden. */
async function mountHidden(
  changes: Change[],
  rowAmount?: 'time' | 'cost'
): Promise<TestPanel> {
  const inArchive = changes[0]?.archived === true
  const view = await mountWith(
    inArchive ? [] : changes,
    inArchive ? changes : [],
    hidden(rowAmount)
  )
  if (inArchive) await showTab(view, 'archived')
  else await showAll(view)
  return view
}

/**
 * What the row of the change keyed `key` ends with, after its name and before its open button: each text as [its words,
 * its tone, or "muted"], and its line as [its accessible name, its percentage, the tone of its fill].
 */
function rowEndOf(view: TestPanel, key: string): unknown[][] {
  const row = changeRow(view, key)
  const walk = (node: TreeSnapshot): unknown[][] => {
    if (node.type === 'Text') {
      const words = (node.children ?? [])
        .filter((child) => typeof child === 'string')
        .join('')
      return [
        [words, node.props?.tone ?? (node.props?.muted ? 'muted' : 'plain')],
      ]
    }
    if (node.type === 'IconButton') return []
    const parts = boxes(node.children)
    const line = parts.find((part) => part.type === 'Progress')
    if (line)
      return [
        [line.props?.label, line.props?.value, parts.at(-1)?.props?.border],
      ]
    return parts.flatMap(walk)
  }
  const parts = row ? walk(row) : []
  const name = key.replace(/^archive\/(\d{4}-\d\d-\d\d-)?/, '')
  return parts.slice(parts.findIndex(([words]) => words === name) + 1)
}

// "Rows while tasks are hidden"

test('ends a row with its muted count, a dot, its busy time and a bar, and no progress line of its tasks', async () => {
  const view = await mountHidden(
    [{ ...change('write-notes', [tasks(2, 11)]), busyMs: 185_000 }],
    'time'
  )
  assert.equal(text(view, 'changes-row-write-notes'), 'write-notes 2/11 · 3m')
  assert.deepEqual(rowEndOf(view, 'write-notes'), [
    ['2/11 ·', 'muted'],
    ['3m', 'warning'],
    ['100% of the longest time', 100, 'warning'],
  ])
  assert.ok(
    view.find({ testId: 'changes-open-write-notes' }),
    'the open button stays'
  )
  await done(view)
})

test("ends an archived change's row the same way over costs", async () => {
  const name = '2026-12-17-show-costs'
  const view = await mountHidden(
    [{ ...archived(name, [tasks(22, 22)]), busyMs: minute, cost: 12.35 }],
    'cost'
  )
  assert.equal(text(view, `changes-row-archive/${name}`), 'show-costs 22 · $12')
  assert.deepEqual(rowEndOf(view, `archive/${name}`), [
    ['22 ·', 'muted'],
    ['$12', 'success'],
    ['100% of the highest cost', 100, 'accent'],
  ])
  await done(view)
})

test('ends a row without the time or the cost with its muted count alone, and one without tasks with no count', async () => {
  const changes = [
    { ...change('logged', [tasks(1, 2)]), busyMs: 60 * minute },
    change('no-log', [tasks(7, 7)]),
    // Under half a minute reads "<1m", but no time at all as none.
    { ...change('no-time', [tasks(0, 4)]), busyMs: 0 },
    { ...change('no-tasks'), busyMs: 6 * minute },
    change('nothing'),
  ]
  const view = await mountHidden(changes, 'time')
  assert.deepEqual(rowEndOf(view, 'no-log'), [['7', 'muted']])
  assert.deepEqual(rowEndOf(view, 'no-tasks'), [
    ['6m', 'warning'],
    ['10% of the longest time', 10, 'warning'],
  ])
  assert.deepEqual(rowEndOf(view, 'nothing'), [])
  assert.deepEqual(rowEndOf(view, 'no-time'), [['4', 'muted']])
  await done(view)
  // Over costs, a change with a time that can't be priced has none, next to one that has a cost.
  const costs = await mountHidden(
    [...changes, { ...change('priced'), busyMs: minute, cost: 2 }],
    'cost'
  )
  assert.deepEqual(rowEndOf(costs, 'logged'), [['1/2', 'muted']])
  await done(costs)
})

test("puts the bars in the progress lines' column, and ends every row's text before it, also without a bar", async () => {
  const changes = [
    { ...change('long', [tasks(3, 14)]), busyMs: 379 * minute },
    { ...change('short', [tasks(1, 1)]), busyMs: minute },
    change('no-log', [tasks(1, 9)]),
  ]
  /** The badge that ends the row of `name`: its gap, and the width of what comes after its text. */
  const badge = (view: TestPanel, name: string) => {
    const box = nodes(view).find(
      ({ key }) =>
        key === `changes-amount-${name}` || key === `changes-count-${name}`
    )
    const [words, line, ...rest] = boxes(box?.children)
    return [
      box?.props?.gap,
      box?.props?.shrink,
      words?.type,
      line?.props?.width,
      rest.length,
    ]
  }
  const view = await mountHidden(changes, 'time')
  const shown = await mountWith(changes)
  await showAll(shown)
  for (const { name } of changes) {
    assert.deepEqual(badge(view, name), ['sm', false, 'Text', 24, 0], name)
    assert.deepEqual(
      badge(view, name),
      badge(shown, name),
      `${name}, as with the tasks shown`
    )
  }
  await done(view)
  await done(shown)
})

// "Count colors": "While tasks are hidden"
test('writes the counts as with the tasks shown, but always muted', async () => {
  const changes = [
    change('under-way', [tasks(2, 11)]),
    change('not-started', [tasks(0, 4)]),
    change('done', [tasks(16, 16)]),
  ]
  const view = await mountHidden(
    changes.map((item) => ({ ...item, busyMs: minute })),
    'time'
  )
  assert.deepEqual(
    changes.map(({ name }) => rowEndOf(view, name)[0]),
    [
      ['2/11 ·', 'muted'],
      ['4 ·', 'muted'],
      ['16 ·', 'muted'],
    ]
  )
  await done(view)
})

// "Colors of a time or a cost while tasks are hidden"
test('shows the amount and its bar green for a finished change, and yellow for any other', async () => {
  const changes = [
    change('finished', [tasks(22, 22)]),
    change('under-way', [tasks(2, 11)]),
    change('not-started', [tasks(0, 4)]),
    change('no-tasks'),
  ]
  const view = await mountHidden(
    changes.map((item) => ({ ...item, busyMs: 58 * minute })),
    'time'
  )
  const colors = (name: string) =>
    rowEndOf(view, name)
      .slice(-2)
      .map((part) => part.at(-1))
  assert.deepEqual(colors('finished'), ['success', 'accent'])
  for (const name of ['under-way', 'not-started', 'no-tasks'])
    assert.deepEqual(colors(name), ['warning', 'warning'], name)
  await done(view)
})

// "Bar of a time or a cost"

const three = [
  { name: '2026-12-17-long', busyMs: 240 * minute, cost: 50 },
  { name: '2026-12-16-hour', busyMs: 60 * minute, cost: 40 },
  { name: '2026-12-15-quick', busyMs: 2 * minute, cost: 1 },
].map(({ name, ...amounts }) => ({
  ...archived(name, [tasks(1, 1)]),
  ...amounts,
}))

/** The bar of each of `changes`, as [its accessible name, its percentage]. */
const barsOf = (view: TestPanel, changes: readonly Change[]) =>
  changes.map((item) =>
    rowEndOf(view, `${item.archived ? 'archive/' : ''}${item.name}`)
      .at(-1)
      ?.slice(0, 2)
  )

test('fills each bar to its share of the longest time or the highest cost, and names it so', async () => {
  const times = await mountHidden(three, 'time')
  assert.deepEqual(barsOf(times, three), [
    ['100% of the longest time', 100],
    ['25% of the longest time', 25],
    ['1% of the longest time', 1],
  ])
  await done(times)
  const costs = await mountHidden(three, 'cost')
  assert.deepEqual(barsOf(costs, three), [
    ['100% of the highest cost', 100],
    ['80% of the highest cost', 80],
    ['2% of the highest cost', 2],
  ])
  await done(costs)
})

test("measures an active change's bar by all the active ones, whichever the tab lists, and never by the archive", async () => {
  const active = [
    { ...worker(6), name: 'finished', busyMs: 120 * minute },
    { ...worker(2), name: 'to-do', busyMs: 30 * minute },
  ]
  const view = await mountWith(active, three, hidden('time'))
  assert.equal(
    text(view, 'changes-row-finished'),
    undefined,
    'the tab starts on "Todo", which leaves it out'
  )
  assert.deepEqual(barsOf(view, active.slice(1)), [
    ['25% of the longest time', 25],
  ])
  await showAll(view)
  assert.deepEqual(barsOf(view, active.slice(1)), [
    ['25% of the longest time', 25],
  ])
  await done(view)
})

test('leaves a bar just under the largest not full', async () => {
  const two = [100, 99.9].map((cost, n) => ({ ...three[n], cost }) as Change)
  const view = await mountHidden(two, 'cost')
  assert.deepEqual(
    barsOf(view, two).map((part) => part?.[1]),
    [100, 99]
  )
  await done(view)
})

// The two buttons.

/** The Tasks or the Spent cell's button of the list, or of a page with `change-page`, as [its name, its tooltip, its variant]. */
const button = (view: TestPanel, cell: 'tasks' | 'spent', id = 'changes') => {
  const info = view.find({ testId: `${id}-${cell}-info` })
  return (
    info && [info.label, info.props.tooltip ?? info.label, info.props.variant]
  )
}
const hide = ['Hide tasks', 'Hide tasks', 'outline']
const show = ['Show tasks', 'Show tasks', 'ghost']
const press = (view: TestPanel, cell: 'tasks' | 'spent', id = 'changes') =>
  view.press({ testId: `${id}-${cell}-info` })
const cellText = (view: TestPanel, cell: string, id = 'changes') =>
  text(view, `${id}-dashboard-${cell}`)

/** A change named `name` that took 3 minutes and $4.20, with 2 of its 4 tasks checked. */
const paid = (name: string): Change => ({
  ...change(name, [tasks(2, 4)]),
  busyMs: 185_000,
  cost: 4.2,
})

// "Tasks button in a list's dashboard"
test('hides the tasks of the rows on both tabs, and shows them again, with the button after "Tasks"', async () => {
  const name = '2026-12-17-paid'
  const view = await mountWith(
    [paid('active-paid')],
    [{ ...paid(name), archived: true }]
  )
  await showTab(view, 'archived')
  const row = () => text(view, `changes-row-archive/${name}`)
  assert.deepEqual([button(view, 'tasks'), row()], [hide, 'paid 2/4'])
  assert.equal(cellText(view, 'tasks'), 'Tasks 2/4 +2')
  await press(view, 'tasks')
  assert.deepEqual(
    [button(view, 'tasks'), row(), view.errors],
    [show, 'paid 2/4 · 3m', []]
  )
  assert.equal(cellText(view, 'tasks'), 'Tasks 2/4 +2', 'the cell counts on')
  await showTab(view, 'active')
  await showAll(view)
  assert.deepEqual(
    [button(view, 'tasks'), text(view, 'changes-row-active-paid')],
    [show, 'active-paid 2/4 · 3m']
  )
  await press(view, 'tasks')
  assert.deepEqual(
    [button(view, 'tasks'), text(view, 'changes-row-active-paid')],
    [hide, 'active-paid 2/4']
  )
  await showTab(view, 'archived')
  assert.deepEqual([button(view, 'tasks'), row()], [hide, 'paid 2/4'])
  await done(view)
})

// "Lists that keep their tasks"
test('keeps the tasks of a list without a busy time, with no button, and hides those of the next list', async () => {
  const name = '2026-12-17-paid'
  const view = await mountWith(
    [change('no-log', [tasks(1, 3)])],
    [{ ...paid(name), archived: true }],
    hidden()
  )
  assert.deepEqual(rowEndOf(view, 'no-log'), [
    ['1/3', 'warning'],
    ['1 of 3 tasks done', 33, 'warning'],
  ])
  assert.deepEqual(
    [cellText(view, 'spent'), cellText(view, 'tasks')],
    ['Spent –', 'Tasks 1/3 +2']
  )
  assert.deepEqual([button(view, 'tasks'), button(view, 'spent')], [null, null])
  await showTab(view, 'archived')
  assert.deepEqual(
    [button(view, 'tasks'), text(view, `changes-row-archive/${name}`)],
    [show, 'paid 2/4 · 3m']
  )
  await done(view)
})

// "Lists that keep their tasks": "A log without time yet"
test('keeps the tasks of a list whose log holds no time yet, and hides them once it does', async () => {
  const started = (busyMs: number): Change => ({
    ...change('started', [tasks(1, 2)]),
    busyMs,
  })
  const view = await mountWith([started(0)], [], hidden())
  assert.deepEqual(rowEndOf(view, 'started'), [
    ['1/2', 'warning'],
    ['1 of 2 tasks done', 50, 'warning'],
  ])
  assert.deepEqual(
    [cellText(view, 'spent'), button(view, 'tasks')],
    ['Spent 0m', null]
  )
  await reload(view, [started(40_000)])
  assert.deepEqual(rowEndOf(view, 'started'), [
    ['1/2 ·', 'muted'],
    ['1m', 'warning'],
    ['100% of the longest time', 100, 'warning'],
  ])
  assert.deepEqual(
    [cellText(view, 'spent'), button(view, 'tasks')],
    ['Busy 1m', show]
  )
  await done(view)
})

// "Lists that keep their tasks": "No cost in a list"
test('keeps the tasks of a list without a cost while rows show costs, and hides them again over times', async () => {
  const unpriced = { ...change('unpriced', [tasks(1, 2)]), busyMs: 185_000 }
  const finished = { ...change('finished', [tasks(3, 3)]), busyMs: 60_000 }
  const view = await mountWith([unpriced, finished], [], {
    persisted: { plugin: { rowTasks: false, rowAmount: 'cost' } },
  })
  const kept = [
    ['1/2', 'warning'],
    ['1 of 2 tasks done', 50, 'warning'],
  ]
  await showAll(view)
  assert.deepEqual(rowEndOf(view, 'unpriced'), kept)
  assert.deepEqual(rowEndOf(view, 'finished')[0], ['3', 'success'])
  assert.deepEqual(
    [cellText(view, 'spent'), button(view, 'tasks')],
    ['Cost –', null]
  )
  assert.equal(button(view, 'spent')?.[0], 'Show times')
  await press(view, 'spent')
  assert.deepEqual(
    [cellText(view, 'spent'), text(view, 'changes-row-unpriced')],
    ['Busy 4m', 'unpriced 1/2 · 3m']
  )
  assert.deepEqual(
    [button(view, 'tasks'), button(view, 'spent')?.[0]],
    [show, 'Show costs']
  )
  // And back: the button is named for what its press shows, though no change has a cost.
  await press(view, 'spent')
  assert.deepEqual(rowEndOf(view, 'unpriced'), kept)
  await done(view)
})

// "Remembered choice of tasks"
test('remembers that the tasks are hidden, one choice for every worktree, and shows them until the button is pressed', async () => {
  let view = await mountWith([paid('one')])
  assert.equal(button(view, 'tasks')?.[0], 'Hide tasks')
  await press(view, 'tasks')
  view = await remount(view)
  assert.deepEqual(
    [button(view, 'tasks'), text(view, 'changes-row-one')],
    [show, 'one 2/4 · 3m']
  )
  assert.equal(view.persisted.plugin?.rowTasks, false)
  await done(view)
  // In a worktree, and then in another that nobody pressed anything in.
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': { kind: 'changes', changes: [paid('two')] },
    },
  })
  const worktree = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await worktree.emit('workspace.changed', focus('main'))
  await worktree.settled()
  await press(worktree, 'tasks')
  await worktree.emit('workspace.changed', focus('show-actual-changes'))
  await worktree.settled()
  assert.deepEqual(
    [button(worktree, 'tasks'), text(worktree, 'changes-row-two')],
    [show, 'two 2/4 · 3m']
  )
  await done(worktree)
})

// "Times or costs while tasks are hidden"
test('shows busy times in place of nothing while the tasks are hidden, and steps between times and costs alone', async () => {
  const view = await mountWith([paid('one')])
  const row = () => text(view, 'changes-row-one')
  assert.deepEqual([cellText(view, 'spent'), row()], ['Spent 3m $4', 'one 2/4'])
  // "Hiding tasks while rows show neither"
  await press(view, 'tasks')
  assert.deepEqual(
    [cellText(view, 'spent'), row()],
    ['Busy 3m', 'one 2/4 · 3m']
  )
  assert.deepEqual(button(view, 'spent'), [
    'Show costs',
    'Show costs',
    'outline',
  ])
  // "Back to neither"
  await press(view, 'tasks')
  assert.deepEqual([cellText(view, 'spent'), row()], ['Spent 3m $4', 'one 2/4'])
  assert.deepEqual(button(view, 'spent'), ['Show times', 'Show times', 'ghost'])
  // "Stepping while tasks are hidden"
  await press(view, 'tasks')
  await press(view, 'spent')
  assert.deepEqual(
    [cellText(view, 'spent'), row()],
    ['Cost $4', 'one 2/4 · $4']
  )
  assert.deepEqual(button(view, 'spent'), [
    'Show times',
    'Show times',
    'outline',
  ])
  await press(view, 'spent')
  assert.deepEqual(
    [cellText(view, 'spent'), row()],
    ['Busy 3m', 'one 2/4 · 3m']
  )
  // "A choice made meanwhile"
  await press(view, 'spent')
  await press(view, 'tasks')
  assert.deepEqual(
    [cellText(view, 'spent'), row()],
    ['Cost $4', 'one $4 · 2/4']
  )
  assert.deepEqual(button(view, 'spent'), [
    'Hide costs',
    'Hide costs',
    'outline',
  ])
  await done(view)
})

// "Pages while tasks are hidden"
test("changes nothing on a change's page, whose button still steps through nothing, times and costs", async () => {
  const view = await mountWith(
    [paid('one')],
    [{ ...paid('2026-12-17-two'), archived: true }],
    hidden()
  )
  const group = (key: string) => text(view, `change-page-group-${key}:1`)
  for (const [tab, key] of [
    ['archived', 'archive/2026-12-17-two'],
    ['active', 'one'],
  ] as const) {
    await showTab(view, tab)
    await openPage(view, key)
    assert.deepEqual(
      [cellText(view, 'spent', 'change-page'), group(key)],
      ['Spent 3m $4', '1. Work 2/4'],
      key
    )
    assert.deepEqual(
      [
        button(view, 'spent', 'change-page')?.[0],
        button(view, 'tasks', 'change-page'),
      ],
      ['Show times', null]
    )
    const steps: unknown[] = []
    for (let presses = 0; presses < 3; presses++) {
      await press(view, 'spent', 'change-page')
      steps.push([
        cellText(view, 'spent', 'change-page'),
        button(view, 'spent', 'change-page')?.[0],
      ])
    }
    assert.deepEqual(steps, [
      ['Busy 3m', 'Show costs'],
      ['Cost $4', 'Hide costs'],
      ['Spent 3m $4', 'Show times'],
    ])
    await goBack(view)
    assert.equal(
      cellText(view, 'spent'),
      'Busy 3m',
      'the list still has its tasks hidden'
    )
  }
  await done(view)
})
