import type { MockRequests, TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import {
  changeKey,
  sampleArchivedChanges,
  sampleChanges,
} from '../entities/change'
import { sampleChats } from '../entities/chat'
import type { Change, ChatsAnswer } from '../shared/openspec'
import {
  archived,
  boxes,
  change,
  changeRequests,
  chatRequests,
  chatsAnswer,
  deferred,
  done,
  drawn,
  earlierChat,
  footerRows,
  goBack,
  group,
  guide,
  listed,
  mostChats,
  mountPage,
  mountPanel,
  nodes,
  openChat,
  openGallery,
  openPage,
  pageTitle,
  pressAbout,
  pressDataSwitch,
  remount,
  showAll,
  showTab,
  sizeOf,
  startOf,
  tabs,
  task,
  text,
  weightOf,
  worker,
} from '../testing'
import { sessionsNodes } from '../widgets/changes/room'

// The Sessions footer, as the person sees it: what it lists and how, and what its buttons do. When its chats are
// read is in setup.test.ts, and how in src/entities/chat/data.test.ts.

/** Mounts the panel on a worktree's `changes` and `archive`, with `chats` for the worker's answer or a function giving it. */
async function mountFooter(
  chats: MockRequests['openspec.chats'],
  {
    changes = [],
    archive = [],
    plugin = {},
  }: {
    changes?: Change[]
    archive?: Change[]
    plugin?: Record<string, unknown>
  } = {}
): Promise<TestPanel> {
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': { kind: 'changes', changes },
      'openspec.archive': { kind: 'changes', changes: archive, older: 0 },
      'openspec.chats': chats,
    },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree', ...plugin } },
  })
  await view.settled()
  return view
}

const node = (view: TestPanel, key: string): TreeSnapshot | undefined =>
  nodes(view).find((item) => item.key === key)

/** The keys of the panel root's children, the footer's too. */
const parts = (view: TestPanel) =>
  boxes(nodes(view)[0]?.children).map((child) => child.key)

/** The heading's words, or null while there is no footer. */
const heading = (view: TestPanel) => text(view, 'sessions-heading') ?? null

/**
 * What the row keyed `key` draws, in its order: each run of text as [its words, its tone, or "muted", or "plain"], and
 * each image as [its file, "image"].
 */
const tones = (view: TestPanel, key: string) => {
  const walk = (item: TreeSnapshot): unknown[][] => {
    const inside = boxes(item.children).flatMap(walk)
    if (item.type === 'Image') return [[item.props?.src, 'image']]
    if (item.type !== 'Text') return inside
    const words = (item.children ?? [])
      .filter((child) => typeof child === 'string')
      .join('')
    return [
      [words, item.props?.tone ?? (item.props?.muted ? 'muted' : 'plain')],
      ...inside,
    ]
  }
  const row = node(view, key)
  return row ? walk(row) : []
}

/**
 * The marks of a chat that needs the person, of a working one and of an idle one, as `tones` has them. The first is an
 * image, so its row's words are without it.
 */
const pulsingDot = ['src/shared/ui/yellow-dot-dark.png', 'image']
const yellowDot = ['●', 'warning']
const grayDot = ['●', 'muted']

const twoOpen = chatsAnswer([
  openChat('a', { status: 'needs-you' }),
  openChat('b', { status: 'working' }),
])

test('shows the footer under the tabs and a change page, below what scrolls, and not on About or the gallery', async () => {
  const view = await mountFooter(twoOpen, { changes: [worker()] })
  const last = () => parts(view).at(-1)
  for (const tab of ['archived', 'specs', 'active'] as const) {
    await showTab(view, tab)
    assert.equal(last(), 'sessions', tab)
  }
  // It keeps its height, up to 40% of the panel. The body above it takes the rest, and scrolls on its own.
  assert.deepEqual(node(view, 'sessions')?.props, {
    shrink: false,
    maxHeight: '40%',
    gap: 'none',
  })
  assert.deepEqual(
    [
      node(view, 'active-body')?.props?.grow,
      node(view, 'active-body')?.props?.scroll,
    ],
    [true, 'y']
  )
  // Its heading stands above the box that scrolls, with a divider over both and some space under it.
  assert.deepEqual(
    boxes(node(view, 'sessions')?.children).map((child) => [
      child.key,
      child.props?.scroll,
    ]),
    [
      ['sessions-divider', undefined],
      ['sessions-space', undefined],
      ['sessions-heading', undefined],
      ['sessions-rows', 'y'],
    ]
  )
  const under = [heading(view), footerRows(view)]
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    [last(), heading(view), footerRows(view)],
    ['sessions', ...under]
  )
  // The space under its divider is that under the divider of a group of tasks.
  const groupSpace = nodes(view).find(({ key }) =>
    String(key).includes('-end-space-')
  )
  assert.equal(groupSpace?.props?.height, 4)
  assert.deepEqual(node(view, 'sessions-space')?.props, groupSpace?.props)
  await pressAbout(view)
  assert.equal(heading(view), null, 'the About page')
  await pressAbout(view)
  assert.deepEqual([heading(view), footerRows(view)], under)
  await openGallery(view)
  assert.equal(heading(view), null, 'the gallery')
  await done(view)
})

test('shows no footer without a chat to list, before the first read, and where there are no changes to read', async () => {
  for (const [what, chats] of [
    ['no chat', chatsAnswer([])],
    ['no worktree', { kind: 'no-worktree' }],
    ['no openspec', { kind: 'no-openspec' }],
    ['remote', { kind: 'remote' }],
  ] as const) {
    const view = await mountFooter(chats as MockRequests['openspec.chats'], {
      changes: [worker()],
    })
    assert.deepEqual(parts(view).at(-1), 'active-body', what)
    await done(view)
  }
  // Not read yet: the changes show meanwhile, and the footer comes with the answer. The switch is awaited only
  // then, as the harness waits for every request on its way.
  const first = deferred<ChatsAnswer>()
  const requests = {
    'openspec.changes': { kind: 'changes' as const, changes: [worker()] },
    'openspec.chats': () => first.promise,
  }
  const waiting = await mountPanel({ host: mockHost({ requests }) })
  const switching = pressDataSwitch(waiting)
  await drawn()
  assert.deepEqual(
    [listed(waiting), heading(waiting)],
    [['add-data-worker'], null]
  )
  first.resolve(twoOpen)
  await switching
  assert.equal(heading(waiting), 'Sessions ●')
  await done(waiting)
  // The changes know first that there is nowhere to read from, whatever became of the chats' read.
  const failing = () => {
    throw hostError('action_failed', 'no list')
  }
  const host = mockHost({
    requests: {
      'openspec.changes': { kind: 'remote' },
      'openspec.chats': failing,
    },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await view.settled()
  assert.equal(heading(view), null)
  await done(view)
})

test('ends the heading with the marks of the open chats: the dot that pulses for those that need the person, yellow for those working, gray for the idle ones', async () => {
  const view = await mountFooter(twoOpen)
  assert.deepEqual(tones(view, 'sessions-heading'), [
    ['Sessions', 'plain'],
    pulsingDot,
    yellowDot,
  ])
  // The same marks as those of the rows, in their order, and the footer collapsed shows them too.
  const rows = () =>
    ['a', 'b'].map((id) => tones(view, `sessions-chat-${id}`)[0])
  const marks = () => tones(view, 'sessions-status').slice(-2)
  assert.deepEqual(marks(), rows())
  const shown = marks()
  await view.press({ testId: 'sessions-toggle' })
  assert.deepEqual(marks(), shown)
  await done(view)
  // It has room for six, and counts the rest.
  const chats = (count: number) =>
    Array.from({ length: count }, (_, n) =>
      openChat(`${n}`, { status: n < 3 ? 'needs-you' : 'idle' })
    )
  const six = await mountFooter(chatsAnswer(chats(6), [], { needYou: 3 }))
  const firstSix = [
    pulsingDot,
    pulsingDot,
    pulsingDot,
    grayDot,
    grayDot,
    grayDot,
  ]
  assert.deepEqual(tones(six, 'sessions-status'), firstSix)
  await done(six)
  const several = await mountFooter(
    chatsAnswer(chats(10), [], { openCount: 12, needYou: 3 })
  )
  assert.deepEqual(tones(several, 'sessions-status'), [
    ...firstSix,
    ['+6', 'muted'],
  ])
  await done(several)
  // One of each, evenly spaced: every mark stands in the middle of a box as wide as the others.
  const statuses = ['needs-you', 'working', 'idle'] as const
  const each = await mountFooter(
    chatsAnswer(statuses.map((status) => openChat(status, { status })))
  )
  assert.deepEqual(tones(each, 'sessions-status'), [
    pulsingDot,
    yellowDot,
    grayDot,
  ])
  for (const status of statuses) {
    const box = {
      direction: 'row',
      width: 12,
      justify: 'center',
      shrink: false,
    }
    assert.deepEqual(node(each, `sessions-mark-${status}`)?.props, box, status)
  }
  await done(each)
  const quiet = await mountFooter(
    chatsAnswer([openChat('b', { status: 'working' })])
  )
  assert.deepEqual(tones(quiet, 'sessions-status'), [yellowDot])
  await done(quiet)
  const closed = await mountFooter(
    chatsAnswer([], [earlierChat('c', 2, 'add-scan')])
  )
  assert.equal(heading(closed), 'Sessions')
  await done(closed)
})

test("puts the heading's last mark over the buttons of the rows under it, and a count of more at the edge", async () => {
  /** The widths of the boxes after the heading's marks and count. */
  const after = async (
    count: number,
    earlier: ChatsAnswer = chatsAnswer([])
  ) => {
    const open = Array.from({ length: Math.min(count, 10) }, (_, n) =>
      openChat(`${n}`)
    )
    const view = await mountFooter(
      count > 0 ? chatsAnswer(open, [], { openCount: count }) : earlier
    )
    const row = boxes(node(view, 'sessions-heading')?.children)
    await done(view)
    // The chevron, then the label with the marks at its end.
    return row.slice(2).map(({ props }) => [props?.width, props?.shrink])
  }
  // A mark's middle is 6px into its 12px box, and a button's 12px into its 24px.
  assert.deepEqual(
    [await after(1), await after(6)],
    [[[6, false]], [[6, false]]]
  )
  assert.deepEqual(
    [await after(7), await after(12)],
    [[], []],
    'the count ends the row'
  )
  assert.deepEqual(
    await after(0, chatsAnswer([], [earlierChat('c', 2, 'add-scan')])),
    [],
    'no mark'
  )
})

test('draws two branches from the left edge, the open chats under the heading and the earlier ones under Earlier', async () => {
  const answer = chatsAnswer(
    [openChat('a', { changes: ['add-data-worker'] })],
    [earlierChat('b', 3, 'gone')]
  )
  const view = await mountFooter(answer, { changes: [worker()] })
  await view.press({ testId: 'sessions-earlier-toggle' })
  // Each line is under the middle of its branch's 24px chevron, as a group's is, and ends in a divider.
  assert.deepEqual(guide(view, 'sessions', 'chats'), [
    12,
    [
      'sessions-chat-a',
      'sessions-change-a-add-data-worker',
      'sessions-end-chats',
    ],
  ])
  assert.deepEqual(guide(view, 'sessions', 'earlier'), [
    12,
    ['sessions-chat-b', 'sessions-change-b-gone', 'sessions-end-earlier'],
  ])
  // A chat's chevron is drawn under its branch's label, and "Earlier" starts where the heading does. A chat's own
  // changes start under its mark, after its 24px chevron.
  const starts = [
    'heading',
    'chat-a',
    'change-a-add-data-worker',
    'earlier',
    'chat-b',
  ].map((key) => startOf(view, `sessions-${key}`))
  assert.deepEqual(starts, [0, 14, 38, 0, 14])
  // All but the heading scrolls. The space after each divider is that of the trees above.
  const scrolled = () =>
    boxes(node(view, 'sessions-rows')?.children).map(({ key, props }) => [
      key,
      props?.height,
    ])
  const openRows = [
    ['sessions-children-chats', undefined],
    ['sessions-end-space-chats', 4],
  ]
  const earlierRows = [
    ['sessions-earlier', undefined],
    ['sessions-children-earlier', undefined],
    ['sessions-end-space-earlier', 4],
  ]
  assert.deepEqual(scrolled(), [...openRows, ...earlierRows])
  // Collapsing the heading hides both, and expanding it shows both as they were.
  await view.press({ testId: 'sessions-toggle' })
  assert.deepEqual(
    [guide(view, 'sessions', 'chats'), node(view, 'sessions-rows')],
    [null, undefined]
  )
  await view.press({ testId: 'sessions-toggle' })
  assert.deepEqual(scrolled(), [...openRows, ...earlierRows])
  // Collapsing "Earlier" leaves the open chats, and their divider.
  await view.press({ testId: 'sessions-earlier-toggle' })
  assert.deepEqual(scrolled(), [...openRows, ['sessions-earlier', undefined]])
  await done(view)
})

test('lists each open chat with its mark, its title, shortened to fit, and its status in words', async () => {
  const chats = [
    openChat('a', { status: 'needs-you' }),
    openChat('b', { status: 'working' }),
    openChat('c', { title: 'Question about Biome' }),
  ]
  const view = await mountFooter(chatsAnswer(chats))
  assert.deepEqual(
    ['a', 'b', 'c'].map((id) => tones(view, `sessions-chat-${id}`)),
    [
      [pulsingDot, ['Chat a', 'plain'], ['needs you', 'muted']],
      [yellowDot, ['Chat b', 'plain'], ['working', 'muted']],
      [grayDot, ['Question about Biome', 'plain'], ['idle', 'muted']],
    ]
  )
  assert.equal(footerRows(view).length, 3, 'nothing under them')
  const title = view
    .findAll({ type: 'Text' })
    .find((item) => item.text === 'Question about Biome')
  assert.equal(title?.props.truncate, true)
  await done(view)
})

test("takes the theme's yellow for the dot that pulses, as the working chat's has it by its tone", async () => {
  const view = await mountFooter(twoOpen)
  const lightDot = ['src/shared/ui/yellow-dot-light.png', 'image']
  for (const [colorScheme, dot] of [
    ['light', lightDot],
    ['dark', pulsingDot],
  ] as const) {
    await view.emit('theme', { colorScheme })
    assert.deepEqual(
      tones(view, 'sessions-status'),
      [dot, yellowDot],
      colorScheme
    )
    assert.deepEqual(
      ['a', 'b'].map((id) => tones(view, `sessions-chat-${id}`)[0]),
      [dot, yellowDot]
    )
  }
  await done(view)
})

test("shows a change's busy time or cost before its count, as its row in the list does, while rows show one", async () => {
  const timed = { ...worker(4), busyMs: 46 * 60_000, cost: 19 }
  const alone = { ...change('no-tasks'), busyMs: 5 * 60_000, cost: 2 }
  const keys = [
    'add-data-worker',
    'no-tasks',
    'update-readme',
    'archive/2026-12-24-add-about-page',
  ]
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: keys })]),
    {
      changes: [
        timed,
        alone,
        change('update-readme', [group('1. Write', task('1.1', true))]),
      ],
    }
  )
  // The list starts with the changes that have tasks left.
  await showAll(view)
  /** The words of a change's row under the chat, and in the list, where the mark of the chat on it follows its name. */
  const words = (key: string) =>
    [`sessions-change-a-${key}`, `changes-row-${key}`].map((row) =>
      text(view, row)?.replace(/^• | ●/g, '')
    )
  const untimed = ['• update-readme 1', '• add-about-page archived']
  assert.deepEqual(footerRows(view).slice(1), [
    '• add-data-worker 4/6',
    '• no-tasks',
    ...untimed,
  ])
  for (const [timedEnd, aloneEnd] of [
    ['46m · 4/6', '5m'],
    ['$19 · 4/6', '$2'],
  ]) {
    await view.press({ testId: 'changes-spent-info' })
    assert.deepEqual(footerRows(view).slice(1), [
      `• add-data-worker ${timedEnd}`,
      `• no-tasks ${aloneEnd}`,
      ...untimed,
    ])
    for (const key of keys.slice(0, 3))
      assert.equal(words(key)[0], words(key)[1], key)
  }
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual(footerRows(view).slice(1), [
    '• add-data-worker 4/6',
    '• no-tasks',
    ...untimed,
  ])
  await done(view)
})

/**
 * What the row keyed `key` ends with, after its change's name and the mark of a chat on it: each text as [its words, its
 * tone or "muted"], and its line as [its accessible name, its percentage, the tone of its fill].
 */
const rowEnds = (view: TestPanel, key: string) => {
  const walk = (item: TreeSnapshot): unknown[][] => {
    if (item.type === 'IconButton') return []
    if (item.type === 'Text') {
      const words = (item.children ?? [])
        .filter((child) => typeof child === 'string')
        .join('')
      return [
        [words, item.props?.tone ?? (item.props?.muted ? 'muted' : 'plain')],
      ]
    }
    const inside = boxes(item.children)
    const line = inside.find(({ type }) => type === 'Progress')
    return line
      ? [[line.props?.label, line.props?.value, inside.at(-1)?.props?.border]]
      : inside.flatMap(walk)
  }
  const row = node(view, key)
  const ends = row ? walk(row) : []
  return ends
    .slice(ends.findIndex(([, tone]) => tone === 'plain') + 1)
    .filter(([words]) => words !== '●')
}

/** A group of `total` tasks, the first `checked` of them checked. */
const tasksOf = (checked: number, total: number) =>
  group(
    '1. Work',
    ...Array.from({ length: total }, (_, n) => task(`1.${n + 1}`, n < checked))
  )

// sessions, "A session's change while tasks are hidden": "Tasks hidden", "Under another view"
test("ends a chat's change as its row on the Active tab once the lists hide their tasks, under any view", async () => {
  const footer = {
    ...change('add-session-footer', [tasksOf(11, 15)]),
    busyMs: 31 * 60_000,
  }
  const longest = {
    ...change('longest', [tasksOf(3, 3)]),
    busyMs: 124 * 60_000,
  }
  const archivedKey = 'archive/2026-12-24-add-about-page'
  const view = await mountFooter(
    chatsAnswer([
      openChat('a', { changes: ['add-session-footer', archivedKey] }),
    ]),
    {
      changes: [footer, longest],
      archive: [
        {
          ...archived('2026-12-24-add-about-page', [tasksOf(1, 1)]),
          busyMs: 600 * 60_000,
        },
      ],
      plugin: { rowAmount: 'time' },
    }
  )
  const row = () => rowEnds(view, 'sessions-change-a-add-session-footer')
  assert.deepEqual(row(), [
    ['31m ·', 'muted'],
    ['11/15', 'warning'],
    ['11 of 15 tasks done', 73, 'warning'],
  ])
  await view.press({ testId: 'changes-tasks-info' })
  const hidden = [
    ['11/15 ·', 'muted'],
    ['31m', 'warning'],
    ['25% of the longest time', 25, 'warning'],
  ]
  assert.deepEqual(row(), hidden)
  assert.deepEqual(rowEnds(view, 'changes-row-add-session-footer'), hidden)
  // The Archived tab, with a longer time of its own, and a change's page.
  await showTab(view, 'archived')
  await view.settled()
  assert.deepEqual(row(), hidden, 'under the Archived tab')
  await openPage(view, archivedKey)
  assert.deepEqual(row(), hidden, "under a change's page")
  // An archived change ends as it does with the tasks shown.
  assert.deepEqual(rowEnds(view, `sessions-change-a-${archivedKey}`), [
    ['archived', 'muted'],
  ])
  await done(view)
})

// "No times on the Active tab"
test("keeps the count and the progress line of a chat's change while no active change has a busy time", async () => {
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: ['no-log'] })]),
    {
      changes: [change('no-log', [tasksOf(4, 12)])],
      plugin: { rowTasks: false },
    }
  )
  assert.deepEqual(rowEnds(view, 'sessions-change-a-no-log'), [
    ['4/12', 'warning'],
    ['4 of 12 tasks done', 33, 'warning'],
  ])
  await done(view)
})

// "No costs on the Active tab"
test("keeps the count and the progress line of a chat's change while rows show costs and no active change has one", async () => {
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: ['unpriced'] })]),
    {
      changes: [{ ...change('unpriced', [tasksOf(4, 12)]), busyMs: 60_000 }],
      plugin: { rowTasks: false, rowAmount: 'cost' },
    }
  )
  const kept = [
    ['4/12', 'warning'],
    ['4 of 12 tasks done', 33, 'warning'],
  ]
  assert.deepEqual(rowEnds(view, 'sessions-change-a-unpriced'), kept)
  assert.deepEqual(rowEnds(view, 'changes-row-unpriced'), kept)
  await done(view)
})

test("ends a change in one way in the footer and in the list on each of the Active tab's states, with the tasks hidden", async () => {
  // "Todo" lists no change with a busy time, so it keeps its tasks, while "Done" and "Active" hide theirs.
  const changes = [
    change('to-do', [tasksOf(1, 4)]),
    { ...change('finished', [tasksOf(5, 5)]), busyMs: 60 * 60_000 },
    change('finished-no-log', [tasksOf(2, 2)]),
    { ...change('no-tasks'), busyMs: 6 * 60_000 },
  ]
  const names = changes.map(({ name }) => name)
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: names })]),
    {
      changes,
      plugin: { rowTasks: false },
    }
  )
  const seen: Record<string, string[]> = {}
  for (const state of ['Todo', 'Done', 'Active']) {
    assert.equal(text(view, 'tab-active'), state)
    seen[state] = listed(view)
    for (const name of listed(view)) {
      assert.deepEqual(
        rowEnds(view, `sessions-change-a-${name}`),
        rowEnds(view, `changes-row-${name}`),
        name
      )
    }
    if (state === 'Todo')
      assert.deepEqual(rowEnds(view, 'sessions-change-a-to-do')[0], [
        '1/4',
        'warning',
      ])
    if (state === 'Active')
      assert.deepEqual(rowEnds(view, 'sessions-change-a-to-do'), [
        ['1/4', 'muted'],
      ])
    await showTab(view, 'active')
  }
  assert.deepEqual(seen, {
    Todo: ['to-do'],
    Done: ['finished', 'finished-no-log'],
    Active: names,
  })
  await done(view)
})

test("marks a chat's changes with a muted bullet, whatever the chat's own mark says", async () => {
  const statuses = ['needs-you', 'working', 'idle'] as const
  const changes = ['add-data-worker', 'archive/2026-12-24-add-about-page']
  const view = await mountFooter(
    chatsAnswer(
      statuses.map((status) => openChat(status, { status, changes })),
      [earlierChat('closed', 3, ...changes)]
    )
  )
  await view.press({ testId: 'sessions-earlier-toggle' })
  const mark = (key: string) => tones(view, `sessions-${key}`)[0]
  const chats = [...statuses, 'closed']
  assert.deepEqual(
    chats.map((id) => mark(`chat-${id}`)),
    [pulsingDot, yellowDot, grayDot, ['•', 'muted']]
  )
  for (const id of chats)
    for (const key of changes)
      assert.deepEqual(mark(`change-${id}-${key}`), ['•', 'muted'])
  await done(view)
})

test("lists a chat's changes under it, with the counts the list shows, or archived", async () => {
  const [half, whole] = [
    worker(4),
    change('update-readme', [group('1. Write', task('1.1', true))]),
  ]
  const keys = [
    'add-data-worker',
    'update-readme',
    'no-tasks',
    'archive/2026-12-24-add-about-page',
    'gone',
  ]
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: keys, moreChanges: 2 })]),
    {
      changes: [half, whole, change('no-tasks')],
    }
  )
  assert.deepEqual(footerRows(view), [
    '● Chat a idle',
    '• add-data-worker 4/6',
    '• update-readme 1',
    '• no-tasks',
    '• add-about-page archived',
    '• gone',
    '2 more',
  ])
  // The count and its line are drawn as the list draws them.
  const badge = (key: string) =>
    boxes(node(view, key)?.children).map((child) => [child.type, child.props])
  assert.deepEqual(
    badge('sessions-count-a-add-data-worker'),
    badge('changes-count-add-data-worker')
  )
  assert.deepEqual(
    tones(view, 'sessions-change-a-archive/2026-12-24-add-about-page').at(-1),
    ['archived', 'muted']
  )
  // Each ends with its button, named after the change's whole folder.
  const buttons = keys.map(
    (key) => view.find({ testId: `sessions-open-a-${key}` })?.props
  )
  assert.deepEqual(
    buttons.map((props) => [
      props?.label,
      props?.tooltip,
      props?.icon,
      props?.disabled ?? false,
    ]),
    keys.map((key) => [
      `Open ${key.replace('archive/', '')}`,
      'Open',
      'open-external',
      false,
    ])
  )
  await done(view)
})

test('opens an active change from the footer, over the tab that shows, and disables its button there', async () => {
  const view = await mountFooter(
    chatsAnswer([
      openChat('a', { changes: ['add-data-worker', 'update-readme'] }),
    ]),
    {
      changes: [worker(), change('update-readme')],
    }
  )
  await showTab(view, 'archived')
  await view.press({ testId: 'sessions-open-a-add-data-worker' })
  assert.equal(pageTitle(view), 'add-data-worker Active')
  const disabled = (key: string) =>
    view.find({ testId: `sessions-open-a-${key}` })?.props.disabled ?? false
  assert.deepEqual(
    [disabled('add-data-worker'), disabled('update-readme')],
    [true, false]
  )
  // From one change's page to another's.
  await view.press({ testId: 'sessions-open-a-update-readme' })
  assert.equal(pageTitle(view), 'update-readme Active')
  assert.deepEqual(
    [disabled('add-data-worker'), disabled('update-readme')],
    [false, true]
  )
  await goBack(view)
  assert.deepEqual(tabs(view).at(1), ['Archived', true])
  await done(view)
})

test('opens an archived change from the footer over the Archived tab, whose changes it reads', async () => {
  const old = archived('2026-12-24-add-about-page', [
    group('1. Page', task('1.1', true)),
  ])
  const view = await mountFooter(
    chatsAnswer([openChat('a', { changes: [changeKey(old)] })]),
    {
      changes: [worker()],
      archive: [old],
    }
  )
  const asked = () =>
    changeRequests(view.host).filter(({ name }) => name === 'openspec.archive')
      .length
  assert.equal(asked(), 0)
  await view.press({ testId: `sessions-open-a-${changeKey(old)}` })
  await view.settled()
  assert.deepEqual([asked(), pageTitle(view)], [1, 'add-about-page Archived'])
  await goBack(view)
  assert.deepEqual(tabs(view).at(1), ['Archived', true])
  await done(view)
})

test('lists the earlier chats under a branch that starts collapsed, with how long ago each was active', async () => {
  const answer = chatsAnswer(
    [openChat('a')],
    [earlierChat('b', 3, 'add-data-worker'), earlierChat('c', 50, 'gone')]
  )
  const view = await mountFooter(answer, { changes: [worker(3)] })
  assert.deepEqual(footerRows(view), ['● Chat a idle', 'Earlier 2'])
  await view.press({ testId: 'sessions-earlier-toggle' })
  const shown = footerRows(view)
  assert.deepEqual(
    [shown.length, shown[1], shown[3], shown[5]],
    [6, 'Earlier 2', '• add-data-worker 3/6', '• gone']
  )
  assert.match(shown[2] ?? '', /^• Chat b 3h/)
  assert.match(shown[4] ?? '', /^• Chat c 2d/)
  const time = view
    .findAll({ type: 'RelativeTime' })
    .filter((item) => item.path.includes('/sessions/'))
  assert.deepEqual(
    time.map((item) => [item.props.at, item.props.format, item.props.muted]),
    answer.earlier.map((chat) => [chat.activeAt, 'short', true])
  )
  // In 12px text, as the other rows' ends: it takes no size itself, but has that of the text around it.
  const around = nodes(view).filter((item) =>
    boxes(item.children).some(({ type }) => type === 'RelativeTime')
  )
  assert.deepEqual(
    around.map((item) => [item.type, item.props?.size]),
    answer.earlier.map(() => ['Text', 'xs'])
  )
  // Beside the guide of a branch, as the lists' rows are.
  assert.deepEqual(guide(view, 'sessions', 'earlier')?.[1], [
    'sessions-chat-b',
    'sessions-change-b-add-data-worker',
    'sessions-end-b',
    'sessions-end-space-b',
    'sessions-chat-c',
    'sessions-change-c-gone',
    'sessions-end-earlier',
  ])
  await done(view)
  // Without one, no branch, and no divider under the open chats, nor the space after it: nothing comes next.
  const none = await mountFooter(
    chatsAnswer([openChat('a'), openChat('b', { changes: ['gone'] })])
  )
  assert.equal(none.find({ testId: 'sessions-earlier' }), null)
  assert.deepEqual(guide(none, 'sessions', 'chats'), [
    12,
    ['sessions-chat-a', 'sessions-chat-b', 'sessions-change-b-gone'],
  ])
  assert.deepEqual(
    boxes(node(none, 'sessions-rows')?.children).map(({ key }) => key),
    ['sessions-children-chats']
  )
  await done(none)
  // Without an open one, the heading stands over Earlier alone, with no line and no divider, and hides it.
  const alone = await mountFooter(chatsAnswer([], [earlierChat('b', 3)]))
  assert.deepEqual(
    [heading(alone), footerRows(alone)],
    ['Sessions', ['Earlier 1']]
  )
  assert.equal(guide(alone, 'sessions', 'chats'), null)
  assert.equal(node(alone, 'sessions-end-chats'), undefined)
  assert.equal(
    alone.find({ testId: 'sessions-toggle' })?.props.disabled ?? false,
    false
  )
  await alone.press({ testId: 'sessions-toggle' })
  assert.deepEqual([heading(alone), footerRows(alone)], ['Sessions', []])
  await done(alone)
})

test('counts the chats left out in a muted line in their place', async () => {
  const ten = Array.from({ length: 10 }, (_, n) => n)
  const answer = chatsAnswer(
    ten.map((n) => openChat(`open-${n}`)),
    ten.map((n) => earlierChat(`earlier-${n}`, n + 1)),
    { openCount: 12, needYou: 1, earlierCount: 14 }
  )
  const view = await mountFooter(answer, {
    plugin: { sessions: { open: true, earlier: true } },
  })
  const shown = footerRows(view)
  assert.equal(heading(view), 'Sessions ● ● ● ● ● ● +6')
  assert.deepEqual(
    [shown[9], shown[10], shown[11]],
    ['● Chat open-9 idle', '2 more', 'Earlier 14']
  )
  assert.deepEqual([shown.length, shown.at(-1)], [23, '4 more'])
  await done(view)
})

test("hides a chat's changes and shows them again, one chat at a time, also once it is closed", async () => {
  const [a, b] = [
    openChat('a', { changes: ['one', 'two'], moreChanges: 1 }),
    openChat('b', { changes: ['three'] }),
  ]
  const view = await mountFooter(chatsAnswer([a, b, openChat('c')]))
  const toggle = (id: string) => {
    const props = view.find({ testId: `sessions-toggle-${id}` })?.props
    return [props?.icon, props?.label, props?.tooltip, props?.disabled ?? false]
  }
  const all = [
    '● Chat a idle',
    '• one',
    '• two',
    '1 more',
    '● Chat b idle',
    '• three',
    '● Chat c idle',
  ]
  assert.deepEqual(footerRows(view), all)
  // Beside a line of its own, down to a divider, but for the last chat, whose branch ends with one.
  assert.deepEqual(guide(view, 'sessions', 'a'), [
    26,
    [
      'sessions-change-a-one',
      'sessions-change-a-two',
      'sessions-more-a',
      'sessions-end-a',
    ],
  ])
  assert.deepEqual(toggle('a'), [
    'expand',
    'Hide the changes of Chat a',
    'Collapse',
    false,
  ])
  assert.deepEqual(
    toggle('c'),
    ['next', 'Hide the changes of Chat c', 'Expand', true],
    'nothing under it'
  )
  await view.press({ testId: 'sessions-toggle-a' })
  assert.deepEqual(footerRows(view), ['● Chat a idle', ...all.slice(4)])
  assert.deepEqual(
    [guide(view, 'sessions', 'a'), node(view, 'sessions-end-a')],
    [null, undefined]
  )
  assert.deepEqual(toggle('a'), [
    'next',
    'Show the changes of Chat a',
    'Expand',
    false,
  ])
  // Closed since, and after a restart.
  const closed = chatsAnswer([b], [earlierChat('a', 1, 'one')])
  const host = mockHost({
    requests: {
      'openspec.changes': { kind: 'changes', changes: [] },
      'openspec.chats': closed,
    },
  })
  const again = await remount(view, { options: { host } })
  await again.settled()
  await again.press({ testId: 'sessions-earlier-toggle' })
  assert.equal(
    footerRows(again).length,
    4,
    'chat b with its change, Earlier, and chat a without its own'
  )
  await again.press({ testId: 'sessions-toggle-a' })
  assert.deepEqual(footerRows(again).at(-1), '• one')
  await done(again)
})

test("goes to an open chat's terminal with the button at the end of its row, and says why where Orca can't", async () => {
  const chats = chatsAnswer(
    [openChat('a', { terminalId: 'terminal-a' }), openChat('b')],
    [earlierChat('c', 1, 'add-data-worker')]
  )
  let gone = false
  const asked: unknown[] = []
  const host = mockHost({
    requests: {
      'openspec.changes': { kind: 'changes', changes: [worker()] },
      'openspec.chats': () => (gone ? chatsAnswer([openChat('b')]) : chats),
      'openspec.focusChat': (input: unknown) => {
        asked.push(input)
        if (gone) throw hostError('action_failed', 'no such terminal')
        return { focused: true }
      },
    },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await view.settled()
  await view.press({ testId: 'sessions-earlier-toggle' })
  const button = (id: string) =>
    view.find({ testId: `sessions-go-${id}` })?.props
  assert.deepEqual(
    [
      button('a')?.label,
      button('a')?.tooltip,
      button('a')?.icon,
      button('a')?.disabled ?? false,
    ],
    ['Open the session Chat a', 'Open session', 'open-external', false]
  )
  assert.equal(
    button('b')?.disabled,
    true,
    "a chat whose terminal Orca doesn't know"
  )
  assert.equal(button('c'), undefined, 'a closed chat has none')
  await view.press({ testId: 'sessions-go-a' })
  assert.deepEqual(
    [asked, footerRows(view)[0]],
    [[{ terminalId: 'terminal-a' }], '● Chat a idle']
  )
  // Closed since the last read: the chats are read again, and the reason shows until they change.
  gone = true
  await view.press({ testId: 'sessions-go-a' })
  assert.deepEqual(footerRows(view), [
    "Couldn't open the session: no such terminal",
    '● Chat b idle',
  ])
  gone = false
  await view.press({ label: 'Refresh' })
  assert.equal(footerRows(view)[0], '● Chat a idle')
  await done(view)
})

test('hides the open chats and Earlier with the heading, and keeps what was chosen for each for the next run', async () => {
  const answer = chatsAnswer(twoOpen.open, [earlierChat('c', 2, 'gone')])
  const view = await mountFooter(answer)
  const toggle = () => view.find({ testId: 'sessions-toggle' })?.props
  assert.deepEqual(
    [toggle()?.icon, toggle()?.label, toggle()?.tooltip],
    ['expand', 'Hide sessions', 'Collapse']
  )
  await view.press({ testId: 'sessions-earlier-toggle' })
  assert.equal(
    footerRows(view).length,
    5,
    'the open chats, then Earlier, its chat and the change'
  )
  await view.press({ testId: 'sessions-toggle' })
  assert.deepEqual([heading(view), footerRows(view)], ['Sessions ●', []])
  assert.deepEqual(
    [toggle()?.icon, toggle()?.label, toggle()?.tooltip],
    ['next', 'Show sessions', 'Expand']
  )
  // Hidden and shown again, or after a restart.
  const again = await remount(view, { options: { host: view.host } })
  await again.settled()
  assert.deepEqual([heading(again), footerRows(again)], ['Sessions ●', []])
  await again.press({ testId: 'sessions-toggle' })
  assert.deepEqual(
    [footerRows(again).length, footerRows(again)[2]],
    [5, 'Earlier 1']
  )
  await done(again)
})

test('draws no more nodes than a page counts for it as it shows, and a list as if all of it were open', async () => {
  const item = { ...worker(3), name: 'long', busyMs: 600_000 }
  const names = ['long', 'second', 'third']
  const counts: number[] = []
  for (const [chats, closedChats] of [
    [twoOpen, ['a']],
    [chatsAnswer([], [earlierChat('c', 1, 'long')]), ['c']],
    [mostChats(names), ['open-0', 'open-3', 'earlier-9']],
  ] as const) {
    for (const sessions of [
      { open: false, earlier: true },
      { open: true, earlier: false },
      { open: true, earlier: true, closedChats },
      { open: true, earlier: true },
    ]) {
      const view = await mountPage({ item, amount: 'time', chats, sessions })
      const footer = node(view, 'sessions')
      const drawn = footer ? sizeOf(footer) : 0
      const [shown, all] = [false, true].map((allOpen) =>
        sessionsNodes({ allOpen })
      )
      assert.ok(
        drawn > 0 && drawn <= shown && shown <= all,
        `${drawn} drawn, ${shown} and ${all} counted`
      )
      counts.push(shown)
      await done(view)
    }
  }
  // The longest one: its heading alone, with its open chats, with some chats' changes hidden, and whole.
  const [heading, open, some, whole] = counts.slice(-4)
  assert.ok(
    heading < 100 && open > 1000 && some > open + 500 && whole > some + 200,
    counts.join()
  )
  assert.equal(whole, 2061)
})

test('counts for more with long titles and names, and for as much at least as they use up of a layout', async () => {
  const names = (letter: string, length: number) =>
    ['a', 'b', 'c'].map((end) => letter.repeat(length) + end)
  const usual =
    'Fix the login bug in the settings page, then write a test for it'
  const ten = Array.from({ length: 10 }, (_, n) => n)
  for (const [chats, most] of [
    [mostChats(names('n', 59), usual), 2061],
    // The longest names, then the longest titles, over no changes: in letters of 1 byte, and of 3.
    ...['n', '任'].map(
      (letter) => [mostChats(names(letter, 254), usual)] as const
    ),
    ...['x', '任'].map((letter) => {
      const title = letter.repeat(512)
      return [
        chatsAnswer(ten.map((n) => openChat(`open-${n}`, { title }))),
      ] as const
    }),
    [mostChats(names('任', 254), '任'.repeat(512))],
  ] as const) {
    const item = {
      ...worker(3),
      name: chats.kind === 'chats' ? (chats.open[0].changes[0] ?? 'long') : '',
      busyMs: 600_000,
    }
    const view = await mountPage({ item, amount: 'time', chats })
    const footer = node(view, 'sessions')
    const [counted, uses] = [
      sessionsNodes({ allOpen: false }),
      footer ? weightOf(footer) : 0,
    ]
    assert.ok(
      uses > 0 && counted >= uses,
      `${counted} counted, ${uses} used up`
    )
    // As many nodes as ever for a title and names of a usual length.
    if (most !== undefined) assert.equal(counted, most)
    await done(view)
  }
})

test('keeps the chats when a read fails, under a line that says why, and the changes without a warning', async () => {
  let fails = false
  const view = await mountFooter(
    () => {
      if (fails) throw hostError('action_failed', 'the history is locked')
      return twoOpen
    },
    { changes: [worker()] }
  )
  const listed = footerRows(view)
  fails = true
  await view.press({ label: 'Refresh' })
  await view.settled()
  const failed = "Couldn't read sessions: the history is locked"
  assert.deepEqual(
    [heading(view), footerRows(view)],
    ['Sessions ●', [failed, ...listed]]
  )
  assert.deepEqual(tones(view, 'sessions-failed'), [[failed, 'muted']])
  assert.equal(view.find({ type: 'Callout' }), null)
  fails = false
  await view.press({ label: 'Refresh' })
  await view.settled()
  assert.deepEqual(footerRows(view), listed)
  await done(view)
  // The first read: no chats, and no count of them.
  const first = await mountFooter(
    () => {
      throw hostError('action_failed', 'the history is locked')
    },
    { changes: [worker()] }
  )
  assert.deepEqual([heading(first), footerRows(first)], ['Sessions', [failed]])
  await done(first)
})

test('lists the sample chats with the sample changes, of which each names one, and reads none', async () => {
  const view = await mountFooter(chatsAnswer([openChat('mine')]))
  assert.deepEqual(footerRows(view), ['● Chat mine idle'])
  const asked = chatRequests(view.host)
  await pressDataSwitch(view)
  assert.deepEqual(tones(view, 'sessions-status'), [
    pulsingDot,
    yellowDot,
    grayDot,
  ])
  assert.deepEqual(footerRows(view), [
    'Plan a view switcher needs you',
    '• add-view-switcher',
    "● Load the worktree's changes in a worker working",
    `• add-data-worker ${sampleCount('add-data-worker')}`,
    '• pin-header-and-scroll-body archived',
    '● Question about Biome idle',
    'Earlier 1',
  ])
  assert.equal(chatRequests(view.host), asked)
  const known = [...sampleChanges, ...sampleArchivedChanges].map(changeKey)
  for (const key of [...sampleChats.open, ...sampleChats.earlier].flatMap(
    ({ changes }) => changes
  )) {
    assert.ok(known.includes(key), key)
  }
  await pressDataSwitch(view)
  assert.deepEqual(footerRows(view), ['● Chat mine idle'])
  await done(view)
})

/** The count of the sample change `name`, as a row shows it. */
function sampleCount(name: string): string {
  const { completedTasks, totalTasks } = sampleChanges.find(
    (item) => item.name === name
  ) as Change
  return completedTasks === totalTasks
    ? `${totalTasks}`
    : `${completedTasks}/${totalTasks}`
}

test('reads the changes at once for a page opened on one they lack, and shows it, or where it went', async () => {
  for (const [where, shown] of [
    ['created since the last read', 'add-data-worker Active'],
    ['archived since', 'add-data-worker Archived'],
    ['removed since', 'add-data-worker Active'],
  ] as const) {
    const old = archived('2026-12-01-add-data-worker')
    const inTime = { changes: [change('update-readme')], archive: [old] }
    const host = mockHost({
      requests: {
        'openspec.mode': { dev: true },
        'openspec.changes': () => ({
          kind: 'changes',
          changes: inTime.changes,
        }),
        'openspec.archive': () => ({
          kind: 'changes',
          changes: inTime.archive,
          older: 0,
        }),
        'openspec.chats': chatsAnswer([
          openChat('a', { changes: ['add-data-worker'] }),
        ]),
      },
    })
    const view = await mountPanel({
      host,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    await view.settled()
    const asked = () => changeRequests(view.host).map(({ name }) => name)
    assert.deepEqual(asked(), ['openspec.changes'])
    if (where === 'created since the last read')
      inTime.changes = [worker(), ...inTime.changes]
    else if (where === 'archived since')
      inTime.archive = [archived('2026-12-24-add-data-worker'), old]
    else inTime.archive = []
    await view.press({ testId: 'sessions-open-a-add-data-worker' })
    await view.settled()
    assert.equal(pageTitle(view), shown, where)
    const created = where === 'created since the last read'
    assert.deepEqual(
      asked().slice(1),
      created ? ['openspec.changes'] : ['openspec.changes', 'openspec.archive'],
      where
    )
    assert.equal(
      view.find({ testId: 'change-page-gone' }) !== null,
      where === 'removed since',
      where
    )
    await done(view)
  }
})

test('starts no second read for a page opened on a change its list lacks while one runs', async () => {
  const pending: ReturnType<
    typeof deferred<{ kind: 'changes'; changes: Change[] }>
  >[] = []
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': () => {
        const next = deferred<{ kind: 'changes'; changes: Change[] }>()
        pending.push(next)
        return next.promise
      },
      'openspec.archive': { kind: 'changes', changes: [], older: 0 },
      'openspec.chats': chatsAnswer([
        openChat('a', { changes: ['add-data-worker'] }),
      ]),
    },
  })
  const mounting = mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await drawn()
  pending[0].resolve({ kind: 'changes', changes: [] })
  const view = await mounting
  const refreshing = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  const opening = view.press({ testId: 'sessions-open-a-add-data-worker' })
  await drawn()
  assert.equal(pending.length, 2, "Refresh's read alone")
  pending[1].resolve({ kind: 'changes', changes: [worker()] })
  await Promise.all([refreshing, opening])
  assert.deepEqual(
    [pageTitle(view), pending.length],
    ['add-data-worker Active', 2]
  )
  assert.ok(view.find({ testId: 'change-page-dashboard' }))
  await done(view)
})
