// The Changes view's list (src/widgets/changes/list.tsx), mounted in the panel with chosen changes.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mockHost, mount, test } from 'orca/testing'
import type {
  Change,
  ChangesAnswer,
  ChatsAnswer,
  ListInput,
  OpenChat,
  Unchanged,
} from '../../shared/openspec'
import { openBranchNodes } from '../../shared/ui'
import {
  agentEvent,
  archived,
  around,
  bar,
  boxes,
  change,
  changeRequests,
  changeRow,
  chatsAnswer,
  count,
  countLine,
  deferred,
  detailsShown,
  documentRequests,
  done,
  drawn,
  earlierChat,
  emptyState,
  focus,
  goBack,
  group,
  guide,
  guideKeys,
  layoutSize,
  listed,
  localTime,
  look,
  mostChats,
  mountCounting,
  mountPanel,
  mountWith,
  nodes,
  onPages,
  openChat,
  openGroups,
  openPage,
  pageTitle,
  pinTimeZone,
  pressChevron,
  pressDetails,
  pressEntry,
  reload,
  remount,
  rootKeys,
  rowKeys,
  showAll,
  showDetails,
  showTab,
  sixArchived,
  sizeOf,
  startOf,
  stripEnd,
  tabs,
  task,
  text,
  treeRows,
  withHeartbeats,
  worker,
} from '../../testing'
import { changeList } from './list'
import { changeListState } from './state'

// Archive times are read in a known zone (see `pinTimeZone`).
pinTimeZone()

/** Hides a change's details, pressing its details button only while they show. */
async function hideDetails(view: TestPanel, name: string) {
  if (detailsShown(view, name)) await pressDetails(view, name)
}

/** The changes showing their details, by key, in the list's order. */
const shownDetails = (view: TestPanel) =>
  // One pass over the panel, as some of these lists hold hundreds of changes.
  view
    .findAll({ type: 'IconButton' })
    .filter(
      ({ key, label }) =>
        key?.startsWith('changes-details-')
        && label?.startsWith('Hide details for ')
    )
    .map(({ key }) => key?.slice('changes-details-'.length))

/** The rows of the details of the change keyed `key`, with the divider that ends them, by key: 'about' for its goal and days. */
const detailRows = (view: TestPanel, key: string) =>
  treeRows(view, `changes-children-${key}`).map(
    (row) => row.key?.replace(/^changes-/, '').split(`-${key}`)[0]
  )

// Change rows, their done marks and expanding a change.

test("opens on the sample changes to do, one row each, alone in the scrolling body, with the first incomplete one's details", async () => {
  const view = await mountPanel()
  const drawn = nodes(view)
  const list = drawn.find((node) => node.key === 'changes-list')
  const body = drawn.find((node) => node.key === 'active-body')
  assert.ok(list && body?.children?.includes(list), 'the list is in the body')
  assert.equal(
    body?.children?.filter((child) => child !== null).length,
    1,
    'alone in the body'
  )
  assert.deepEqual(
    rowKeys(view).filter((key) => key.startsWith('changes-row-')),
    [
      'changes-row-add-data-worker',
      'changes-row-show-change-time',
      'changes-row-update-readme',
    ],
    'those with tasks left: not add-openspec-panel, whose tasks are all checked, nor add-view-switcher, without any'
  )
  // The first with an unchecked task shows its details.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await done(view)
})

test('shows each change as a row with its details button, name and task count, and an open button at its end', async () => {
  // No sample chat is on one of these, so no row has a chat's mark either.
  const view = await mountWith([
    change('write-notes', [
      group(
        '1. Work',
        task('1.1', true),
        task('1.2', true),
        ...'3456789'.split('').map((n) => task(`1.${n}`, false)),
        task('1.10', false),
        task('1.11', false)
      ),
    ]),
    change('add-openspec-panel', [
      group(
        '1. Work',
        ...Array.from({ length: 16 }, (_, n) => task(`1.${n + 1}`, true))
      ),
    ]),
    change('plan-notes'),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // With the current change's details hidden, as the person can leave them: the rows alone.
  await hideDetails(view, 'write-notes')
  assert.deepEqual(
    rowKeys(view),
    [
      'changes-row-write-notes',
      'changes-row-add-openspec-panel',
      'changes-row-plan-notes',
    ],
    'a row per change'
  )
  assert.equal(
    text(view, 'changes-row-write-notes'),
    'write-notes 2/11',
    'the count after the name'
  )
  assert.equal(
    text(view, 'changes-row-add-openspec-panel'),
    'add-openspec-panel 16',
    'one number when every task is checked'
  )
  assert.equal(
    text(view, 'changes-row-plan-notes'),
    'plan-notes',
    'no count without tasks'
  )

  // No mark anywhere in the row: the count's progress line shows how far the change is.
  const marks = view
    .findAll({ type: 'Text' })
    .filter(
      (item) =>
        item.path.includes('/changes-row-') && ['●', '○'].includes(item.text)
    )
  assert.deepEqual(marks, [], 'no mark')
  // Each count is 12px text with no border or fill, keeping its width, yellow, Orca's warning tone,
  // while some tasks are checked and some left, and then green, then a 24px progress line, 8px tall. A
  // change without tasks has no count.
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    ['write-notes', 'add-openspec-panel'].map((name) =>
      count(view, `changes-count-${name}`)
    ),
    [
      [plain, ['2/11', 'xs', 'warning']],
      [plain, ['16', 'xs', 'success']],
    ]
  )
  assert.deepEqual(countLine(view, 'changes-count-write-notes'), [
    24,
    bar(18, 2, 11),
  ])
  assert.deepEqual(
    countLine(view, 'changes-count-add-openspec-panel'),
    [24, bar(100, 16, 16)],
    'full, and white'
  )
  assert.equal(view.find({ testId: 'changes-count-plan-notes' }), null)
  // Either line is as wide as a task's expander, keeps its width and comes last in its box, 8px after
  // the count, so the counts end at the same place.
  const badges = nodes(view).filter((node) =>
    node.key?.startsWith('changes-count-')
  )
  assert.deepEqual(
    badges.map((node) => {
      const [, line, ...rest] = boxes(node.children)
      return [
        node.props?.gap,
        line?.props?.width,
        line?.props?.shrink,
        rest.length,
      ]
    }),
    Array(2).fill(['sm', 24, false, 0])
  )
  // Each name is plain 12px text that ends in an ellipsis when its room runs out, a change without
  // tasks' too; the count keeps its width (see above).
  const names = view
    .findAll({ type: 'Text' })
    .filter(
      (item) =>
        item.path.includes('/changes-row-')
        && !item.path.includes('/changes-count-')
    )
  assert.deepEqual(
    names.map((name) => [
      name.text,
      name.props.size,
      name.props.truncate,
      name.props.muted,
    ]),
    ['write-notes', 'add-openspec-panel', 'plan-notes'].map((name) => [
      name,
      'xs',
      true,
      undefined,
    ]),
    'none muted'
  )
  assert.deepEqual(view.findAll({ type: 'Link' }), [], 'and none a link')
  // The details button comes first, at the row's left edge.
  const rows = listed(view).map((key) => changeRow(view, key))
  assert.deepEqual(
    rows.map((row) => boxes(row?.children)[0]?.key),
    ['write-notes', 'add-openspec-panel', 'plan-notes'].map(
      (name) => `changes-details-${name}`
    ),
    'the details button at the left edge'
  )
  // Then the name and the count, in a box that takes the room up to the open button, which ends each row at the
  // right edge, with or without tasks: so the counts' lines sit in one column, and the buttons in the next.
  assert.deepEqual(
    rows.map((row) =>
      boxes(row?.children).map((child) => [
        child.type,
        child.props?.grow,
        child.props?.width,
      ])
    ),
    Array(3).fill([
      ['IconButton', undefined, undefined],
      ['Box', true, 0],
      ['IconButton', undefined, undefined],
    ]),
    'the name and the count up to the open button'
  )
  // The only controls, with every change's details hidden, are the details and the open buttons.
  const buttons = view
    .findAll({ type: 'IconButton' })
    .filter((button) => button.path.includes('/changes-list/'))
  assert.deepEqual(
    buttons.map((button) => [
      button.props.icon,
      button.label,
      button.props.size,
    ]),
    ['write-notes', 'add-openspec-panel', 'plan-notes'].flatMap((name) => [
      ['next', `Show details for ${name}`, 'xs'],
      ['open-external', `Open ${name}`, 'xs'],
    ])
  )
  await done(view)
})

// The mark of the chat on a change (see `statusOn`).

/**
 * The mark in the box keyed `key`, on a change's row or in the footer's heading: 'yellow' or 'gray', for a dot of text,
 * or 'pulse' and the width of the one that pulses, an image, such as 'pulse 9'; null without a box.
 */
function markIn(view: TestPanel, key: string): string | null {
  const box = nodes(view).find((node) => node.key === key)
  if (!box) return null
  const [mark] = boxes(box.children)
  if (!mark) return 'none'
  if (mark.type === 'Text') {
    if (mark.children?.[0] !== '●') return 'another'
    return mark.props?.tone === 'warning'
      ? 'yellow'
      : mark.props?.muted
        ? 'gray'
        : 'another'
  }
  const own = boxes(mark.children)[0]
  return boxes(own?.children)[0]?.type === 'Image'
    ? `pulse ${own?.props?.width}`
    : 'another'
}

/** The marks on the rows of the changes keyed `keys`, as `markIn` has them. */
const marksOn = (view: TestPanel, ...keys: string[]) =>
  keys.map((key) => markIn(view, `changes-dot-${key}`))

/** A change named `name` with one task to do. */
const todo = (name: string) =>
  change(name, [group('1. Work', task('1.1', false))])

/**
 * Mounts the counting panel on a worktree's `changes` and `archive`, whose chats are what `chats` gives, and shows all
 * the active changes.
 */
async function mountChats(
  chats: () => ChatsAnswer | Promise<ChatsAnswer>,
  { changes, archive = [] }: { changes: Change[]; archive?: Change[] }
) {
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': (input: unknown): ChangesAnswer | Unchanged =>
        (input as ListInput | undefined)?.have === 'v1'
          ? { kind: 'unchanged' }
          : { kind: 'changes', changes, version: 'v1' },
      'openspec.archive': { kind: 'changes', changes: archive, older: 0 },
      'openspec.chats': chats,
    },
  })
  const mounted = await mountCounting({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await mounted.view.emit('workspace.changed', focus('workspace-main'))
  await mounted.view.settled()
  await showAll(mounted.view)
  return mounted
}

test("marks the change that an open chat is on with the footer's mark, in step with it, until the chat is closed", async () => {
  let open = [
    openChat('a', { status: 'working', changes: ['add-session-footer'] }),
  ]
  await withHeartbeats(async (step) => {
    const { view, draws } = await mountChats(() => chatsAnswer(open), {
      changes: [todo('add-session-footer'), todo('tidy-up')],
    })
    // One at a time, so a read that a beat starts lands before the next.
    const beat = async (seconds = 1) => {
      for (let i = 0; i < seconds; i++) {
        step()
        await view.settled()
      }
    }
    /** The marks on both rows, and how often the panel was drawn since. The first is always the footer's own. */
    const marks = () => {
      const [first, second] = marksOn(view, 'add-session-footer', 'tidy-up')
      assert.equal(first, markIn(view, 'sessions-mark-a'), "the footer's")
      return [first, second, draws()]
    }
    const become = async (
      status: 'working' | 'needs-you' | 'idle',
      state: 'working' | 'waiting' | 'done'
    ) => {
      open = [openChat('a', { status, changes: ['add-session-footer'] })]
      await view.emit('agent.status.changed', agentEvent('a', state))
      draws()
    }
    marks()
    for (let i = 0; i < 4; i++) {
      await beat()
      assert.deepEqual(
        marks(),
        ['yellow', null, 0],
        'a working chat moves nothing'
      )
    }
    await become('needs-you', 'waiting')
    for (const look of ['pulse 6', 'pulse 9', 'pulse 6', 'pulse 9']) {
      await beat()
      assert.deepEqual(
        marks(),
        [look, null, 1],
        'one draw a second, as for the footer alone'
      )
    }
    // Answered, as the dot is small: a still one from then on.
    await beat()
    await become('working', 'working')
    await beat()
    assert.deepEqual(marks().slice(0, 2), ['yellow', null])
    await beat(3)
    assert.deepEqual(marks(), ['yellow', null, 0])
    await become('needs-you', 'waiting')
    // Collapsed, the footer still says how its chats are doing, and so does the list.
    await view.press({ testId: 'sessions-toggle' })
    assert.deepEqual(marks().slice(0, 2), ['pulse 9', null])
    await become('idle', 'done')
    assert.deepEqual(marks(), ['gray', null, 0])
    await beat(10)
    assert.deepEqual(
      marks(),
      ['gray', null, 0],
      'nothing moves, and the reads found nothing new'
    )
    open = []
    await beat(5)
    assert.deepEqual(marks().slice(0, 2), [null, null], 'closed')
    await done(view)
  })
})

test('drops the marks as Orca focuses another worktree, until the chats there are read', async () => {
  const next = deferred<ChatsAnswer>()
  const mine = chatsAnswer([
    openChat('mine', { status: 'needs-you', changes: ['tidy-up'] }),
  ])
  let reads = 0
  const { view } = await mountChats(
    () => (reads++ === 0 ? mine : next.promise),
    { changes: [todo('tidy-up')] }
  )
  assert.deepEqual(marksOn(view, 'tidy-up'), ['pulse 9'])
  const focusing = view.emit('workspace.changed', focus('workspace-other'))
  await drawn()
  // The other worktree has a change of that name too.
  assert.deepEqual(
    [listed(view), marksOn(view, 'tidy-up')],
    [['tidy-up'], [null]]
  )
  next.resolve(chatsAnswer([openChat('theirs', { changes: ['tidy-up'] })]))
  await focusing
  assert.deepEqual(marksOn(view, 'tidy-up'), ['gray'])
  await done(view)
})

test('marks for a chat only the change it logged on last, and none once that one is archived', async () => {
  const changes = ['add-session-footer', 'add-about-page', 'tidy-up'].map(todo)
  const archive = [
    archived('2026-12-24-add-notes', [group('1. Work', task('1.1', true))]),
  ]
  const chats = chatsAnswer(
    [
      openChat('moved-on', {
        status: 'working',
        changes: ['add-session-footer', 'add-about-page'],
      }),
      openChat('archived-it', {
        changes: ['archive/2026-12-24-add-notes', 'tidy-up'],
      }),
      openChat('explores'),
    ],
    [earlierChat('closed', 1, 'tidy-up')]
  )
  const { view } = await mountChats(() => chats, { changes, archive })
  assert.deepEqual(
    marksOn(view, 'add-session-footer', 'add-about-page', 'tidy-up'),
    ['yellow', null, null]
  )
  await showTab(view, 'archived')
  assert.deepEqual(listed(view), ['archive/2026-12-24-add-notes'])
  const marked = () =>
    nodes(view).filter(({ key }) => key?.startsWith('changes-dot-'))
  assert.deepEqual(marked(), [], 'no archived row has one')
  await done(view)
})

test('marks a change with several chats on it once, by the most urgent one', async () => {
  const [asks, works, rests] = (['needs-you', 'working', 'idle'] as const).map(
    (status) => openChat(status, { status, changes: ['tidy-up'] })
  ) as [OpenChat, OpenChat, OpenChat]
  // As the worker sorts them: those that need the person, then the working ones, then the idle ones.
  for (const [open, look] of [
    [[asks, works, rests], 'pulse 9'],
    [[works, rests], 'yellow'],
    [[rests, { ...rests, id: 'another' }], 'gray'],
  ] as const) {
    const { view } = await mountChats(() => chatsAnswer([...open]), {
      changes: [todo('tidy-up')],
    })
    assert.deepEqual(marksOn(view, 'tidy-up'), [look])
    assert.equal(
      nodes(view).filter(({ key }) => key?.startsWith('changes-dot-')).length,
      1
    )
    await done(view)
  }
})

test('marks the sample changes that the sample chats are on, and no archived one', async () => {
  const view = await mountPanel()
  await showAll(view)
  const keys = listed(view)
  assert.deepEqual(
    Object.fromEntries(
      keys
        .map((key) => [key, marksOn(view, key)[0]])
        .filter(([, mark]) => mark !== null)
    ),
    { 'add-view-switcher': 'pulse 9', 'add-data-worker': 'yellow' }
  )
  await showTab(view, 'archived')
  const archivedKeys = listed(view)
  assert.ok(archivedKeys.length > 0)
  assert.deepEqual(
    marksOn(view, ...archivedKeys),
    archivedKeys.map(() => null)
  )
  await done(view)
})

test("keeps every row's name and count in place whatever the mark after the name does", async () => {
  const name =
    'a-change-whose-name-is-far-too-long-for-its-row-in-a-narrow-panel'
  let open: OpenChat[] = []
  await withHeartbeats(async (step) => {
    const { view } = await mountChats(() => chatsAnswer(open), {
      changes: [todo(name), todo('tidy-up')],
    })
    const row = (key: string) => changeRow(view, key)
    /** The row's button and its rest, and in the rest the name's room and the count. */
    const partsOf = (key: string) => {
      const [button, rest] = boxes(row(key)?.children)
      const [label, end] = boxes(boxes(rest?.children)[0]?.children)
      return { button, rest, label, end }
    }
    const places = (key: string) => {
      const { button, rest, label, end } = partsOf(key)
      return [
        button?.type,
        rest?.props,
        label?.props?.grow,
        label?.props?.width,
        end && look(end),
      ]
    }
    const bare = places(name)
    assert.deepEqual(bare, places('tidy-up'), 'two rows alike')
    const looks: unknown[] = []
    for (const status of ['working', 'needs-you', 'idle'] as const) {
      open = [openChat('a', { status, changes: [name] })]
      await view.emit(
        'agent.status.changed',
        agentEvent(
          'a',
          status === 'idle'
            ? 'done'
            : status === 'working'
              ? 'working'
              : 'waiting'
        )
      )
      for (let beats = 0; beats < 2; beats++) {
        const { label } = partsOf(name)
        const [text, mark, ...rest] = boxes(label?.children)
        assert.deepEqual(
          [mark?.key, rest],
          [`changes-dot-${name}`, []],
          'the mark right after the name, and nothing else'
        )
        // All of the row but what is in the mark's box.
        looks.push([
          places(name),
          label?.props,
          text && look(text),
          mark?.props,
        ])
        step()
        await view.settled()
      }
    }
    for (const now of looks) assert.deepEqual(now, looks[0])
    assert.deepEqual(
      places(name),
      bare,
      'the name starts, and the count ends, where they do without a mark'
    )
    assert.deepEqual(
      boxes(partsOf('tidy-up').label?.children).map(({ type }) => type),
      ['Text'],
      'no room kept for one'
    )
    await done(view)
  })
})

test("shows and hides a change's details under its row, for several changes at once", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const details = (name: string) =>
    view.find({ testId: `changes-details-${name}` })

  // The first incomplete change's details show from the start (see the next test).
  assert.equal(
    details('add-data-worker')?.label,
    'Hide details for add-data-worker'
  )
  assert.equal(
    details('add-data-worker')?.props.icon,
    'expand',
    'points down while open, like a group'
  )
  const keys = rowKeys(view)
  assert.equal(keys[0], 'changes-row-add-data-worker')
  assert.equal(
    keys[1],
    'changes-no-goal-add-data-worker',
    'the details come directly under the row'
  )
  assert.equal(
    keys.at(-1),
    'changes-row-add-view-switcher',
    'and before the next change'
  )

  // A second change opens too, without closing the first.
  await pressDetails(view, 'add-view-switcher')
  assert.ok(rowKeys(view).includes('changes-no-goal-add-data-worker'))
  assert.ok(rowKeys(view).includes('changes-no-tasks-add-view-switcher'))

  await pressDetails(view, 'add-data-worker')
  assert.equal(
    details('add-data-worker')?.label,
    'Show details for add-data-worker'
  )
  assert.equal(
    details('add-data-worker')?.props.icon,
    'next',
    'points right while closed'
  )
  assert.ok(
    !rowKeys(view).some(
      (key) =>
        key.includes('-add-data-worker') && !key.startsWith('changes-row-')
    ),
    'its details are gone'
  )
  assert.ok(
    rowKeys(view).includes('changes-no-tasks-add-view-switcher'),
    'the other change stays open'
  )
  await done(view)
})

test("opens on the first incomplete change's details, and follows the work until the person chooses", async () => {
  const others = [
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true))]),
  ]
  const readme = change('update-readme', [group('1. Docs', task('1.1', false))])
  const finished = change('add-data-worker', [
    group('1. Worker entry', task('1.1', true), task('1.2', true)),
  ])
  const view = await mountWith([...others, worker(), readme])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)

  // Passing over a change without tasks and a finished one, the first with an unchecked task shows
  // its details: the work to do next.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  assert.equal(
    view.find({ testId: 'changes-details-add-data-worker' })?.label,
    'Hide details for add-data-worker'
  )

  // Untouched, they follow the work across reloads: the next incomplete change's show once a change is done.
  await reload(view, [...others, worker(4), readme])
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await reload(view, [...others, finished, readme])
  assert.deepEqual(shownDetails(view), ['update-readme'])

  // Details the person shows or hides stay that way across reloads, the current change's too.
  await pressDetails(view, 'all-done')
  await pressDetails(view, 'update-readme')
  assert.deepEqual(shownDetails(view), ['all-done'])
  await reload(view, [...others, finished, readme])
  assert.deepEqual(shownDetails(view), ['all-done'])
  await done(view)
})

test('asks for no time and no proposal while changes left on those views are expanded in the list, until a page opens', async () => {
  await withHeartbeats(async (beat) => {
    const work = [group('1. Work', task('1.1', false))]
    // One was left on its page's Spent view and one on its Proposal view, and the list shows both changes' details.
    const left = {
      'on-spent': { details: true, view: 'spent' },
      'on-proposal': { details: true, view: 'artifacts', artifact: 'proposal' },
    }
    const host = mockHost({
      requests: {
        'openspec.changes': {
          kind: 'changes',
          changes: [
            { ...change('on-spent', work), busyMs: 60_000 },
            change('on-proposal', work),
          ],
        },
        'openspec.timing': { kind: 'no-log' },
        'openspec.document': { kind: 'no-document' },
      },
    })
    const scopes = { 'worktree:workspace-main': { changes: left } }
    const view = await mountPanel({
      host,
      persisted: {
        plugin: {
          dataSource: 'worktree',
          memory: { scopes, recent: ['worktree:workspace-main'] },
        },
      },
    })
    await view.emit('workspace.changed', focus('workspace-main'))
    /** What the panel asked for but the lists: the times and the proposals, by their changes' keys. */
    const asked = () => [
      changeRequests(host).flatMap(({ name, input }) =>
        name === 'openspec.timing' ? [(input as { key: string }).key] : []
      ),
      documentRequests(host),
    ]
    // Past two reads of the changes, one every 5 beats.
    for (let second = 0; second < 12; second++) {
      beat()
      await view.settled()
    }
    assert.deepEqual(
      [shownDetails(view), asked()],
      [
        ['on-spent', 'on-proposal'],
        [[], []],
      ]
    )
    for (const [key, requests] of [
      ['on-spent', [['on-spent'], []]],
      ['on-proposal', [['on-spent'], ['on-proposal']]],
    ] as const) {
      await openPage(view, key)
      beat()
      await view.settled()
      assert.deepEqual(asked(), requests, `once the page of ${key} shows`)
      await goBack(view)
    }
    await done(view)
  })
})

test("shows a change's goal and days alone in its details, as its page's header starts", async () => {
  const year = new Date().getFullYear()
  const goal = 'Read changes in the worker'
  const { taskGroups } = worker(6)
  const view = await mountWith(
    [
      {
        ...worker(),
        busyMs: 73 * 60_000,
        cost: 12.345,
        created: `${year}-12-14`,
        goal,
      },
      {
        ...change('no-goal', [...worker().taskGroups]),
        created: `${year}-12-14`,
      },
    ],
    [
      {
        ...archived(`${year}-12-17-tidy-up`, [...taskGroups]),
        created: `${year}-12-14`,
        busyMs: 60_000,
        goal: 'Tidy up',
      },
    ]
  )
  /** What shows under the change keyed `key`: its details' rows, their texts, and how many buttons and lines of progress. */
  const under = (key: string) => {
    const inside = (type: 'Text' | 'IconButton' | 'Progress') =>
      view
        .findAll({ type })
        .filter(({ path }) => path.includes(`/changes-children-${key}/`))
    return [
      detailRows(view, key),
      inside('Text').map(({ text }) => text),
      inside('IconButton').length,
      inside('Progress').length,
    ]
  }
  const alone = (words: string) => [['about', 'end'], [words], 0, 0]
  // "A change under way": no progress, time, strip, group or task, and nothing to press.
  const details = alone(`${goal} · created Dec 14`)
  assert.deepEqual(under('add-data-worker'), details)
  // "A change without a goal": its days alone, starting with a capital.
  await showDetails(view, 'no-goal')
  assert.deepEqual(under('no-goal'), alone('Created Dec 14'))

  // "Not when it was synced": the page's header goes on with its artifacts and when the changes were loaded.
  await openPage(view, 'add-data-worker')
  const inHeader = text(view, 'change-page-under') ?? ''
  assert.match(
    inHeader,
    new RegExp(
      `^${goal} · created Dec 14 · 4/4 artifacts · loaded \\d{2}:\\d{2}$`
    )
  )
  // "A view chosen on the page": the details stay as they were.
  await pressChevron(view, 'add-data-worker', 1)
  await pressEntry(view, 'add-data-worker', 'spent')
  await goBack(view)
  assert.deepEqual(under('add-data-worker'), details)

  // "An archived change".
  await showTab(view, 'archived')
  const key = `archive/${year}-12-17-tidy-up`
  await pressDetails(view, key)
  assert.deepEqual(
    under(key),
    alone('Tidy up · created Dec 14 · archived after 3 days')
  )
  await done(view)
})

test('says in the details of a change without tasks, or with nothing else to say, what it lacks', async () => {
  const oneTask = [group('1. Work', task('1.1', false))]
  const view = await mountWith(
    [
      { ...change('try-notes'), goal: 'Look into it' },
      change('no-tasks-yet'),
      change('nothing', oneTask),
    ],
    [archived('2026-12-17-nothing', oneTask)]
  )
  await showAll(view)
  for (const name of ['try-notes', 'no-tasks-yet', 'nothing'])
    await showDetails(view, name)
  /** The rows in the details of `key`, and their texts, as [their words, their size, whether they are muted]. */
  const under = (key: string) => [
    detailRows(view, key),
    view
      .findAll({ type: 'Text' })
      .filter(({ path }) => path.includes(`/changes-children-${key}/`))
      .map((item) => [item.text, item.props.size, item.props.muted]),
  ]
  // "A change with only a proposal": after its goal and days, if it has any.
  const noTasks = ['No tasks yet.', 'xs', true]
  assert.deepEqual(under('no-tasks-yet'), [['no-tasks', 'end'], [noTasks]])
  assert.deepEqual(under('try-notes'), [
    ['about', 'no-tasks', 'end'],
    [['Look into it', 'xs', true], noTasks],
  ])
  // "Nothing to say", active or archived.
  const nothing = [['no-goal', 'end'], [['No goal recorded.', 'xs', true]]]
  assert.deepEqual(under('nothing'), nothing)
  assert.deepEqual(
    ['no-tasks-no-tasks-yet', 'no-goal-nothing', 'about-try-notes-under'].map(
      (key) => startOf(view, `changes-${key}`)
    ),
    [24, 24, 24],
    "where the changes' names start"
  )
  await showTab(view, 'archived')
  await pressDetails(view, 'archive/2026-12-17-nothing')
  assert.deepEqual(under('archive/2026-12-17-nothing'), nothing)
  await done(view)
})

test("starts a change's details with its goal, whole and muted, where its name starts, whatever view its page shows", async () => {
  // "Showing a change's details" and "A goal longer than a line": 80 characters.
  const goal =
    'Read the changes of the focused worktree in the worker, and keep them up to date'
  assert.equal(goal.length, 80)
  const view = await mountWith(
    [
      { ...worker(), busyMs: 60_000, goal },
      change('no-goal', [group('1. Work', task('1.1', false))]),
    ],
    [
      {
        ...archived('2026-12-17-tidy-up', [
          group('1. Work', task('1.1', true)),
        ]),
        goal: 'Tidy up',
      },
    ]
  )
  const under = (key: string) => {
    const keys = treeRows(view, 'changes-rows').map((item) => item.key)
    return keys.slice(keys.indexOf(`changes-row-${key}`) + 1)
  }
  const line = () =>
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/changes-about-'))
  assert.deepEqual(under('add-data-worker').slice(0, 2), [
    'changes-about-add-data-worker-under',
    'changes-end-add-data-worker',
  ])
  assert.deepEqual(
    line().map((item) => [
      item.text,
      item.props.size,
      item.props.muted,
      item.props.truncate ?? false,
    ]),
    [[goal, 'xs', true, false]]
  )
  // It starts where the change's name does, and its row has no padding.
  const row = (key: string) => nodes(view).find((node) => node.key === key)
  assert.equal(startOf(view, 'changes-about-add-data-worker-under'), 24)
  const goalProps = row('changes-about-add-data-worker-under')?.props
  assert.deepEqual(
    [goalProps?.paddingY, goalProps?.padding, goalProps?.height],
    [undefined, undefined, undefined]
  )
  // It ends under the middle of the row's open button, as in the header.
  const endSpace = boxes(
    row('changes-about-add-data-worker-under')?.children
  ).at(-1)?.props
  assert.deepEqual([endSpace?.width, endSpace?.shrink], [12, false])
  // The row over it is 20px high, not the 24px of its button, so the goal starts right under the name's 16px line.
  const nameRow = (key: string) => {
    const box = row(`changes-row-${key}`)
    const [inner, ...others] = boxes(box?.children)
    return [
      box?.props?.height,
      box?.props?.shrink,
      inner?.props?.align,
      inner?.props?.shrink,
      others.length,
    ]
  }
  assert.deepEqual(nameRow('add-data-worker'), [20, false, 'center', false, 0])
  assert.equal(
    row('changes-row-no-goal')?.props?.height,
    undefined,
    'a row without a goal or its days under it keeps its height'
  )

  // "Whichever view shows".
  for (const entry of ['spent', 'artifacts', 'tasks'] as const) {
    await openPage(view, 'add-data-worker')
    await pressEntry(view, 'add-data-worker', entry)
    await goBack(view)
    assert.equal(
      under('add-data-worker')[0],
      'changes-about-add-data-worker-under',
      entry
    )
  }

  // "Details hidden": the row alone, 24px high as any other. Its button is where it was, so Orca keeps the element,
  // and with it the keyboard's focus.
  const button = () =>
    view.find({ testId: 'changes-details-add-data-worker' })?.path
  const shownAt = button()
  await hideDetails(view, 'add-data-worker')
  assert.deepEqual(nameRow('add-data-worker'), [24, false, 'center', false, 0])
  assert.ok(shownAt)
  assert.equal(button(), shownAt)
  assert.deepEqual(line(), [])
  assert.equal(under('add-data-worker')[0], 'changes-row-no-goal')

  // With neither a goal nor its days, a line that says so comes under its row.
  await showDetails(view, 'no-goal')
  assert.deepEqual(line(), [])
  assert.deepEqual(detailRows(view, 'no-goal'), ['no-goal', 'end'])

  // "An archived change".
  await showTab(view, 'archived')
  assert.deepEqual(line(), [], 'its details start hidden')
  await pressDetails(view, 'archive/2026-12-17-tidy-up')
  assert.equal(
    under('archive/2026-12-17-tidy-up')[0],
    'changes-about-archive/2026-12-17-tidy-up-under'
  )
  assert.deepEqual(
    line().map((item) => item.text),
    ['Tidy up']
  )
  await done(view)
})

test("ends an open change's details with a divider, 4px from either side, that meets their guide", async () => {
  const view = await mountWith([worker(), change('add-view-switcher')])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  // The divider's box, the last row beside the guide, as [its height, how it places the line, whether
  // it keeps its size, what it holds]: 4px of space, then the 1px line at its bottom.
  const divider = (name: string) => {
    const box = node(`changes-end-${name}`)
    return [
      box?.props?.height,
      box?.props?.justify,
      box?.props?.shrink,
      boxes(box?.children).map((item) => [item.type, item.props?.orientation]),
    ]
  }
  const line = [5, 'end', false, [['Separator', undefined]]]
  // The space after the divider, out of the guide's box: 4px, empty.
  const space = (name: string) => {
    const box = node(`changes-end-space-${name}`)
    return [box?.props?.height, box?.props?.shrink, boxes(box?.children).length]
  }
  const ends = () =>
    nodes(view).filter((item) => item.key?.startsWith('changes-end-'))

  // The first incomplete change's details, shown from the start, end with one, after its last line.
  // It starts right after the guide's line, at the guide's foot, and runs to the right edge.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker')?.[1].slice(-2), [
    'changes-no-goal-add-data-worker',
    'changes-end-add-data-worker',
  ])
  assert.deepEqual(
    [divider('add-data-worker'), space('add-data-worker')],
    [line, [4, false, 0]]
  )
  assert.equal(
    startOf(view, 'changes-end-add-data-worker'),
    (guide(view, 'changes', 'add-data-worker')?.[0] ?? 0) + 1
  )
  assert.deepEqual(around(view, 'changes-end-space-add-data-worker'), [
    'changes-children-add-data-worker',
    'changes-row-add-view-switcher',
  ])
  // A change without tasks ends with "No tasks yet.", and the last change's details end with it too.
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(guide(view, 'changes', 'add-view-switcher')?.[1].slice(-2), [
    'changes-no-tasks-add-view-switcher',
    'changes-end-add-view-switcher',
  ])
  assert.deepEqual(
    [divider('add-view-switcher'), space('add-view-switcher')],
    [line, [4, false, 0]]
  )
  assert.deepEqual(around(view, 'changes-end-space-add-view-switcher'), [
    'changes-children-add-view-switcher',
    null,
  ])

  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(
    ends().map((item) => item.key),
    ['changes-end-add-view-switcher', 'changes-end-space-add-view-switcher'],
    'gone with the details'
  )
  await pressDetails(view, 'add-view-switcher')
  assert.deepEqual(ends(), [], 'none while every change is closed')
  await done(view)
})

test("starts the list right under the dashboard, and a page's groups right under its artifacts", async () => {
  const view = await mountWith([worker()])
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  const childKeys = (key: string) =>
    boxes(node(key)?.children).map((child) => child.key)
  /** The panel root's children, by key, and its gap. */
  const root = () => [rootKeys(view), nodes(view)[0]?.props?.gap]

  // The main layout: the panel's 8px gap between the header, the tabs, the dashboard and the body,
  // which the first change's row starts, with no padding or row above it.
  assert.deepEqual(root(), [
    ['header', 'tabs', 'changes-dashboard', 'active-body'],
    'sm',
  ])
  assert.deepEqual(
    [
      childKeys('active-body'),
      childKeys('changes-list')[0],
      node('active-body')?.props?.paddingY,
    ],
    [['changes-list'], 'changes-rows', undefined]
  )
  assert.deepEqual(
    [
      node('changes-rows')?.props?.gap,
      node('changes-rows')?.props?.paddingY,
      childKeys('changes-rows')[0],
    ],
    ['none', undefined, 'changes-row-add-data-worker']
  )

  // A change's page: the same gap, between its artifacts and its body, which the first group starts,
  // with no padding or row above it.
  await openPage(view, 'add-data-worker')
  assert.deepEqual(root(), [
    [
      'header',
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
    [
      details?.props?.gap,
      details?.props?.paddingY,
      boxes(details?.children)[0]?.key,
    ],
    ['none', undefined, 'change-page-group-add-data-worker:1']
  )
  await done(view)
})

test("shows every change's details from the end of the tabs, then hides them all, and leaves the page's groups alone", async () => {
  const view = await mountWith([
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true))]),
    worker(),
    change('update-readme', [group('1. Docs', task('1.1', false))]),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  await view.emit('workspace.changed', {
    context: {
      workspaceId: 'workspace-1',
      branch: 'aleksei/main',
      displayName: 'main',
      terminals: [],
    },
  })
  const toggle = () => view.find({ testId: 'changes-toggle' })
  /** The button as [its icon, its name, its tooltip]. */
  const describe = () => [
    toggle()?.props.icon,
    toggle()?.label,
    toggle()?.props.tooltip,
  ]
  const press = () => view.press({ testId: 'changes-toggle' })
  const shown = () => shownDetails(view)
  const expandAll = ['expand', 'Expand all changes', 'Expand all']
  const collapseAll = ['collapse', 'Collapse all changes', 'Collapse all']

  // At the right end of the tabs' row, after Specs and a divider: an `xs` ghost icon button, 24px, as
  // the page's groups button is at the end of the artifacts.
  assert.deepEqual(stripEnd(view, 'tabs'), [
    33,
    false,
    ['Separator', 'changes-toggle'],
  ])
  assert.deepEqual(
    [toggle()?.type, toggle()?.props.size, toggle()?.props.variant],
    ['IconButton', 'xs', 'ghost']
  )

  // The list opens with the first incomplete change's details alone, passing over a change without tasks and a
  // finished one. "Stepping through the changes": the next press shows every one's, and the one after hides them all.
  assert.deepEqual([shown(), describe()], [['add-data-worker'], expandAll])
  // (On its page, the person collapses its first incomplete group and opens another.)
  const all = [
    'add-view-switcher',
    'all-done',
    'add-data-worker',
    'update-readme',
  ]
  await openPage(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  await pressChevron(view, 'add-data-worker', 1)
  await goBack(view)
  for (const step of ['first', 'second']) {
    await press()
    assert.deepEqual([shown(), describe()], [all, collapseAll], `${step} time`)
    await press()
    assert.deepEqual([shown(), describe()], [[], expandAll], `${step} time`)
  }
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [1],
    'the groups stay as they were'
  )
  await goBack(view)

  // "Following the changes' own buttons": as long as any change's details are hidden, it shows them all.
  for (const item of all) {
    assert.deepEqual(describe(), expandAll, `before ${item}`)
    await pressDetails(view, item)
  }
  assert.deepEqual(
    [shown(), describe()],
    [all, collapseAll],
    "every change's shown by hand"
  )
  await press()

  // "Every task checked": the same without an incomplete change.
  await reload(view, [
    change('all-done', [group('1. One', task('1.1', true))]),
    change('add-view-switcher'),
  ])
  assert.deepEqual([shown(), describe()], [[], expandAll])
  await press()
  assert.deepEqual(
    [shown(), describe()],
    [['all-done', 'add-view-switcher'], collapseAll]
  )
  await press()
  assert.deepEqual(shown(), [])

  // "A single change": the same names. Its details stay hidden, as the last press left them.
  await reload(view, [worker()])
  assert.deepEqual([shown(), describe()], [[], expandAll])
  await press()
  assert.deepEqual([shown(), describe()], [['add-data-worker'], collapseAll])

  // Only with changes to show.
  await reload(view, [])
  assert.equal(toggle(), null)
  await done(view)
})

/** A row's texts, the count's left out, as [text, size, muted, whether it shortens to fit]. */
const rowTexts = (view: TestPanel, key: string) =>
  view
    .findAll({ type: 'Text' })
    .filter(
      (item) =>
        item.path.includes(`/changes-row-${key}/`)
        && !item.path.includes('/changes-count-')
    )
    .map((item) => [
      item.text,
      item.props.size,
      item.props.muted ?? false,
      item.props.truncate ?? false,
    ])

// The archived changes, which Archived lists.

test("draws an archived change's row as an active one's, with its name alone, without its date", async () => {
  const fifteen = group(
    '1. Work',
    ...Array.from({ length: 15 }, (_, n) => task(`1.${n + 1}`, true))
  )
  const view = await mountWith(
    [change('tidy-up', [fifteen])],
    [
      archived('2026-12-17-show-actual-changes', [fifteen]),
      archived('old-experiment'),
    ]
  )
  /**
   * Checks what is the same in either list: a row's count and its line, then the details button that starts it,
   * the name and count's box after it, growing from zero width, and the open button at the right edge.
   */
  const checkForm = (item: string) => {
    assert.deepEqual(count(view, `changes-count-${item}`), [
      ['Box', undefined, undefined, false],
      ['15', 'xs', 'success'],
    ])
    assert.deepEqual(countLine(view, `changes-count-${item}`), [
      24,
      bar(100, 15, 15),
    ])
    const row = changeRow(view, item)
    assert.deepEqual(
      boxes(row?.children).map(
        (child) => child.key ?? [child.type, child.props?.width]
      ),
      [`changes-details-${item}`, ['Box', 0], `changes-open-${item}`]
    )
  }
  assert.deepEqual(rowTexts(view, 'tidy-up'), [['tidy-up', 'xs', false, true]])
  checkForm('tidy-up')

  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-show-actual-changes'
  assert.equal(text(view, `changes-row-${key}`), 'show-actual-changes 15')
  assert.deepEqual(rowTexts(view, key), [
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
  assert.equal(
    text(view, 'changes-row-archive/old-experiment'),
    'old-experiment'
  )
  assert.deepEqual(rowTexts(view, 'archive/old-experiment'), [
    ['old-experiment', 'xs', false, true],
  ])
  await done(view)
})

test("opens a change's page from the button at the end of its row, active or archived, and leaves its details as they were", async () => {
  const view = await mountWith(
    [worker(), change('add-view-switcher')],
    [
      archived('2026-12-17-tidy-up', [group('1. Work', task('1.1', true))]),
      archived('old-experiment'),
    ]
  )
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /**
   * Checks the open button of the change keyed `key`, opens its page, titled `title` (its name and its badge), with it
   * alone, and goes back to the details as they were: once as its details are, and once with them shown or hidden.
   */
  const checkOpen = async (key: string, title: string) => {
    await checkOnce(key, title)
    await pressDetails(view, key)
    await checkOnce(key, title)
    await pressDetails(view, key)
  }
  const checkOnce = async (key: string, title: string) => {
    const before = [tabs(view), shownDetails(view)]
    const button = view.find({ testId: `changes-open-${key}` })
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
      [
        'IconButton',
        `Open ${key.replace('archive/', '')}`,
        'Open',
        'open-external',
        'xs',
        'ghost',
      ]
    )
    assert.ok(button?.path.includes(`/changes-row-${key}/`), 'in the row')
    await openPage(view, key)
    assert.equal(pageTitle(view), title)
    await goBack(view)
    assert.deepEqual([tabs(view), shownDetails(view)], before)
  }
  // With or without tasks, and whether a change's details show or not.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await checkOpen('add-data-worker', 'add-data-worker Active')
  await checkOpen('add-view-switcher', 'add-view-switcher Active')
  await showTab(view, 'archived')
  await checkOpen('archive/2026-12-17-tidy-up', 'tidy-up Archived')
  await checkOpen('archive/old-experiment', 'old-experiment Archived')
  await done(view)
})

test("lines up the changes' counts before their open buttons, and a page's groups' at the right edge, over the expanders", async () => {
  const { taskGroups } = worker()
  const view = await mountWith(
    [worker()],
    [archived('2026-12-17-load-changes', [...taskGroups])]
  )
  /** What follows the count in a row, up to the right edge: a button by its key, and an empty box by its width. */
  const afterCount = (box: TreeSnapshot | undefined) => {
    const row = boxes(box?.children)
    const holdsCount = (node: TreeSnapshot): boolean =>
      (node.key ?? '').includes('-count-')
      || boxes(node.children).some(holdsCount)
    return row
      .slice(row.findIndex(holdsCount) + 1)
      .map(
        (node) =>
          node.key ?? [
            node.props?.width,
            node.props?.shrink,
            boxes(node.children).length,
          ]
      )
  }
  const checkCounts = async (key: string) => {
    // In the list, the open button alone, whether the change's details show or not.
    for (let presses = 0; presses < 2; presses++) {
      assert.deepEqual(afterCount(changeRow(view, key)), [
        `changes-open-${key}`,
      ])
      await pressDetails(view, key)
    }
    // On its page, nothing after a group's: its line ends at the edge, in the column of the expanders that end the
    // tasks' rows, 24px wide as it is.
    await openPage(view, key)
    if (!openGroups(view, key).includes(2)) await pressChevron(view, key, 2)
    for (const n of [1, 2, 3])
      assert.deepEqual(
        afterCount(
          nodes(view).find(
            (node) => node.key === `change-page-group-${key}:${n}`
          )
        ),
        []
      )
    assert.equal(countLine(view, `change-page-count-${key}:2`)?.[0], 24)
    const row = nodes(view).find(
      (node) => node.key === `change-page-task-${key}:2:1`
    )
    assert.equal(
      boxes(row?.children).at(-1)?.key,
      `change-page-expander-${key}:2:1`
    )
    await goBack(view)
  }
  await checkCounts('add-data-worker')
  await showTab(view, 'archived')
  await checkCounts('archive/2026-12-17-load-changes')
  await done(view)
})

test('shortens a long archived name with an ellipsis, while its count and its open button keep their width', async () => {
  const name =
    '2026-12-17-add-a-change-whose-name-is-far-too-long-for-the-sidebar-to-show-in-full'
  const view = await mountWith(
    [],
    [archived(name, [group('1. Work', task('1.1', true), task('1.2', false))])]
  )
  await showTab(view, 'archived')
  const row = changeRow(view, `archive/${name}`)
  const [beforeCount, count] = boxes(
    boxes(boxes(row?.children)[1]?.children)[0]?.children
  )
  // Orca ends a Text's own words in an ellipsis, but only cuts a Link in it off.
  const words = boxes(beforeCount?.children)[0]
  assert.deepEqual(
    [
      beforeCount?.props?.grow,
      beforeCount?.props?.width,
      words?.type,
      words?.props?.truncate,
    ],
    [true, 0, 'Text', true],
    'the name gives way, in the room the count leaves'
  )
  assert.deepEqual(words?.children, [name.slice('2026-12-17-'.length)])
  assert.deepEqual(
    [count?.key, count?.props?.shrink],
    [`changes-count-archive/${name}`, false]
  )
  // The open button after it is no wider for a long name: Orca draws an icon button at its size.
  assert.deepEqual(
    boxes(row?.children).map((node) => node.key ?? node.type),
    [`changes-details-archive/${name}`, 'Box', `changes-open-archive/${name}`]
  )
  await done(view)
})

test("colours every count yellow, a change's in the list and a group's on its page, while it has tasks both checked and left", async () => {
  const tasks = () => [
    group('1. Work', task('1.1', true), task('1.2', true), task('1.3', false)),
  ]
  const view = await mountWith(
    [
      change('add-notes', tasks()),
      change('not-started', [
        group('1. Work', task('1.1', false), task('1.2', false)),
      ]),
    ],
    [
      archived('2026-12-09-try-html-panel', tasks()),
      archived('2026-12-08-finished', [group('1. Work', task('1.1', true))]),
    ]
  )
  // Under way: yellow.
  assert.deepEqual(count(view, 'changes-count-add-notes')[1], [
    '2/3',
    'xs',
    'warning',
  ])
  // None checked: the total alone, muted.
  assert.deepEqual(count(view, 'changes-count-not-started')[1], [
    '2',
    'xs',
    'muted',
  ])
  await showTab(view, 'archived')
  // Orca's warning tone: the work stopped part way.
  assert.deepEqual(
    count(view, 'changes-count-archive/2026-12-09-try-html-panel')[1],
    ['2/3', 'xs', 'warning']
  )
  // Finished: the total alone, green, its group's too.
  assert.deepEqual(
    count(view, 'changes-count-archive/2026-12-08-finished')[1],
    ['1', 'xs', 'success']
  )
  const groupCount = (key: string) =>
    count(view, `change-page-count-${key}:1`)[1]
  await onPages(view, ['archive/2026-12-08-finished'], (key) =>
    assert.deepEqual(groupCount(key), ['1', 'xs', 'success'])
  )
  await onPages(view, ['archive/2026-12-09-try-html-panel'], (key) =>
    assert.deepEqual(groupCount(key), ['2/3', 'xs', 'warning'])
  )
  // An active change's groups too.
  await showTab(view, 'active')
  await onPages(view, ['add-notes'], (key) =>
    assert.deepEqual(groupCount(key), ['2/3', 'xs', 'warning'])
  )
  // A group not started, as a change's row: the total alone, muted.
  await onPages(view, ['not-started'], (key) =>
    assert.deepEqual(groupCount(key), ['2', 'xs', 'muted'])
  )
  await done(view)
})

test("shows an archived change's details under its row, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith(
    [worker()],
    [archived('2026-12-17-load-changes', [...taskGroups])]
  )
  const key = 'archive/2026-12-17-load-changes'
  assert.deepEqual(detailRows(view, 'add-data-worker'), ['no-goal', 'end'])
  await showTab(view, 'archived')
  assert.deepEqual([listed(view), shownDetails(view)], [[key], []])
  await pressDetails(view, key)
  assert.deepEqual(detailRows(view, key), ['no-goal', 'end'])
  assert.deepEqual(around(view, `changes-children-${key}`), [
    `changes-row-${key}`,
    `changes-end-space-${key}`,
  ])

  // Nothing of the active change's moved. Back among the archived ones, its details are as the person left them.
  await showTab(view, 'active')
  assert.deepEqual(detailRows(view, 'add-data-worker'), ['no-goal', 'end'])
  await showTab(view, 'archived')
  assert.deepEqual(shownDetails(view), [key])
  await pressDetails(view, key)
  assert.deepEqual(
    [shownDetails(view), rowKeys(view)],
    [[], [`changes-row-${key}`]],
    'hidden again'
  )
  await done(view)
})

test('keeps an active and an archived change in folders of the same name apart', async () => {
  const name = '2026-12-17-tidy-up'
  const twoGroups = () => [
    group('1. One', task('1.1', false)),
    group('2. Two', task('2.1', false)),
  ]
  const view = await mountWith(
    [change(name, twoGroups())],
    [archived(name, twoGroups())]
  )
  await hideDetails(view, name)
  await showTab(view, 'archived')
  assert.deepEqual(
    [listed(view), shownDetails(view)],
    [[`archive/${name}`], []]
  )
  await pressDetails(view, `archive/${name}`)
  assert.deepEqual(shownDetails(view), [`archive/${name}`])
  await openPage(view, `archive/${name}`)
  await pressChevron(view, `archive/${name}`, 1)
  assert.deepEqual(openGroups(view, `archive/${name}`), [])
  await goBack(view)
  await showTab(view, 'active')
  assert.deepEqual(
    [listed(view), shownDetails(view)],
    [[name], []],
    "the active one's stay hidden"
  )
  // Nor do they share their groups.
  await openPage(view, name)
  assert.deepEqual(openGroups(view, name), [1])
  await done(view)
})

test("keeps archived changes' details hidden until the person shows them, unchecked tasks or not", async () => {
  const tried = () =>
    archived('2026-12-09-try-html-panel', [
      group(
        '1. Trial',
        task('1.1', true),
        task('1.2', true),
        task('1.3', false)
      ),
    ])
  const finished = change('all-done', [group('1. One', task('1.1', true))])
  const view = await mountWith([finished], [tried()])
  await showTab(view, 'archived')
  assert.equal(
    text(view, 'changes-row-archive/2026-12-09-try-html-panel'),
    'try-html-panel 2/3'
  )
  assert.deepEqual(
    shownDetails(view),
    [],
    'no active change has an unchecked task, and the archived one stays closed'
  )
  await reload(view, [], [tried()])
  assert.deepEqual(shownDetails(view), [], 'nor as the only change listed')
  await pressDetails(view, 'archive/2026-12-09-try-html-panel')
  await reload(view, [finished], [tried()])
  assert.deepEqual(
    shownDetails(view),
    ['archive/2026-12-09-try-html-panel'],
    'shown, they stay shown across a reload'
  )
  await done(view)
})

/** Mounts a list of archived changes by itself, as the panel draws it once it reads a worktree's archive. */
function mountArchive(changes: Change[], older: number): Promise<TestPanel> {
  const state = changeListState()
  return mount(() =>
    changeList({
      id: 'changes',
      changes,
      older,
      state,
      end: { tasks: true, amount: 'none' },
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
  boxes(nodes(view).find((node) => node.key === 'changes-rows')?.children).map(
    (row) => row.key
  )

test("puts an archived change under its folder's month, whatever month its archive time falls in", async () => {
  // "Archived in the next month".
  const view = await mountArchive(
    [
      archived('2026-12-02-next'),
      {
        ...archived('2026-11-30-tidy-up'),
        archivedAt: localTime('2026-12-01T00:03'),
      },
      archived('2026-11-29-before'),
    ],
    0
  )
  assert.deepEqual(listRows(view), [
    'changes-month-2026-12',
    'changes-row-archive/2026-12-02-next',
    'changes-month-2026-11',
    'changes-row-archive/2026-11-30-tidy-up',
    'changes-row-archive/2026-11-29-before',
  ])
  await done(view)
})

test('groups archived changes by month, each run under a divider with its month and year', async () => {
  const view = await mountArchive(
    [
      {
        ...archived('2026-12-17-f', [
          group('1. Work', task('1.1', true), task('1.2', true)),
        ]),
        busyMs: 125_000,
        cost: 0.5,
      },
      {
        ...archived('2026-12-01-e', [group('1. Work', task('1.1', true))]),
        busyMs: 60 * 60_000,
        cost: 12.25,
      },
      // A logged change without a cost, as when the rates can't price a request: its time alone.
      {
        ...archived('2026-01-31-d', [
          group('1. Work', task('1.1', true), task('1.2', false)),
        ]),
        busyMs: 60_000,
      },
      archived('2025-12-31-c'),
      archived('2025-13-01-b'),
      archived('old-experiment'),
    ],
    0
  )
  assert.deepEqual(listRows(view), [
    'changes-month-2026-12',
    'changes-row-archive/2026-12-17-f',
    'changes-row-archive/2026-12-01-e',
    'changes-month-2026-01',
    'changes-row-archive/2026-01-31-d',
    'changes-month-2025-12',
    'changes-row-archive/2025-12-31-c',
    // A date that isn't a real one: its year and month as they are.
    'changes-month-2025-13',
    'changes-row-archive/2025-13-01-b',
    // Names without a date come last, under their own divider.
    'changes-month-none',
    'changes-row-archive/old-experiment',
  ])
  // Each month, then the busy times of its changes with a log added up, after a dot, and their costs added
  // up after another; the month alone without a logged change.
  assert.deepEqual(
    ['2026-12', '2026-01', '2025-12', '2025-13', 'none'].map((month) =>
      text(view, `changes-month-${month}`)
    ),
    [
      'Dec 2026 · 1h 02m · $13',
      'Jan 2026 · 1m',
      'Dec 2025',
      '2025-13',
      'No date',
    ]
  )
  // A row's height: muted 12px words between two lines that grow to fill the rest of it.
  const divider = nodes(view).find(
    (node) => node.key === 'changes-month-2026-12'
  )
  assert.deepEqual(
    [
      divider?.props?.direction,
      divider?.props?.align,
      divider?.props?.height,
      divider?.props?.shrink,
    ],
    ['row', 'center', 24, false]
  )
  assert.deepEqual(
    boxes(divider?.children).map((child) =>
      child.type === 'Text'
        ? [child.props?.size, child.props?.muted]
        : [
            child.props?.grow,
            child.props?.width,
            boxes(child.children)[0]?.type,
          ]
    ),
    [
      [true, 0, 'Separator'],
      ['xs', true],
      [true, 0, 'Separator'],
    ]
  )
  await done(view)
  // Active changes have no months.
  const active = await mountWith([change('tidy-up'), change('add-data-worker')])
  assert.deepEqual(
    nodes(active).filter((node) => node.key?.startsWith('changes-month-')),
    []
  )
  await done(active)
})

test('counts the older archived changes it leaves out in a line under the others', async () => {
  const two = sixArchived().slice(0, 2)
  const rows = [
    'changes-month-2026-12',
    ...two.map((item) => `changes-row-archive/${item.name}`),
  ]
  const many = await mountArchive(two, 12)
  assert.deepEqual(listRows(many), [...rows, 'changes-older'])
  assert.equal(
    text(many, 'changes-older'),
    "12 older archived changes aren't shown."
  )
  const words = many
    .findAll({ type: 'Text' })
    .find((item) => item.path.includes('/changes-older/'))
  assert.deepEqual([words?.props.size, words?.props.muted], ['xs', true])
  await done(many)
  const one = await mountArchive(two, 1)
  assert.equal(
    text(one, 'changes-older'),
    "1 older archived change isn't shown."
  )
  await done(one)
  const none = await mountArchive(two, 0)
  assert.deepEqual(listRows(none), rows)
  await done(none)
  // Even the newest may be too large to read: there are archived changes, only none to show.
  const tooLarge = await mountArchive([], 3)
  assert.deepEqual(
    [listRows(tooLarge), emptyState(tooLarge)],
    [['changes-older'], null]
  )
  await done(tooLarge)
})

test("expands 100 archived changes the size of this repository's at once, without Orca refusing the layout", async () => {
  const groups = ['1. One', '2. Two', '3. Three', '4. Four'].map((title, n) =>
    group(title, ...[1, 2, 3].map((i) => task(`${n + 1}.${i}`, true)))
  )
  // As many as the worker answers with, each with all that a row and its details can draw.
  const full = {
    goal: 'Read changes in the worker',
    created: '2026-12-14',
    busyMs: 60_000,
    cost: 1,
  }
  const view = await mountArchived(alike(100, full, groups))
  assert.equal(
    view.find({ testId: 'changes-toggle' })?.props.tooltip,
    'Expand all'
  )
  await view.press({ testId: 'changes-toggle' })
  // Then the times and the costs at the end of every row, with one press each.
  for (let presses = 0; presses < 2; presses++) {
    // Orca refuses a layout past 5,000 elements, which `view.errors` would report, and keeps the last.
    assert.deepEqual(
      [listed(view).length, shownDetails(view).length, view.errors],
      [100, 100, []]
    )
    assert.ok(layoutSize(view) <= 4500, `${layoutSize(view)} for 100 changes`)
    await view.press({ testId: 'changes-spent-info' })
  }
  await done(view)
  // And with their tasks hidden, a bar for each time or cost in place of the count's line.
  for (const rowAmount of ['time', 'cost']) {
    const hidden = await mountArchived(alike(100, full, groups), {
      persisted: { plugin: { rowTasks: false, rowAmount } },
    })
    await hidden.press({ testId: 'changes-toggle' })
    assert.deepEqual(
      [listed(hidden).length, shownDetails(hidden).length, hidden.errors],
      [100, 100, []]
    )
    assert.ok(
      nodes(hidden).some(({ key }) => key?.startsWith('changes-amount-')),
      'the bars show'
    )
    assert.ok(
      layoutSize(hidden) <= 4500,
      `${layoutSize(hidden)} for 100 changes with their tasks hidden`
    )
    await done(hidden)
  }
})

/** How many changes the changes button says it expands next, of `all` listed. */
const fitting = (view: TestPanel, all: number) => {
  const tooltip = String(view.find({ testId: 'changes-toggle' })?.props.tooltip)
  return tooltip === 'Expand all'
    ? all
    : Number(/^Expand first (\d+)$/.exec(tooltip)?.[1])
}

/** `count` archived changes as `item` has them, all archived on one day, whose list fits only in part once there are many. */
const alike = (
  count: number,
  item: Partial<Change> = {},
  groups = [group('1. Work', task('1.1', true))]
) =>
  Array.from({ length: count }, (_, i) => ({
    ...archived(`2026-12-17-change-${String(i).padStart(3, '0')}`, groups),
    ...item,
  }))

/** Mounts `changes` on the Archived tab. */
async function mountArchived(
  changes: Change[],
  options?: Parameters<typeof mountWith>[2]
) {
  const view = await mountWith([], changes, options)
  await showTab(view, 'archived')
  return view
}

test('expands only the first changes that fit in what Orca accepts, and says how many', async () => {
  const button = (view: TestPanel) => view.find({ testId: 'changes-toggle' })
  const press = (view: TestPanel) => view.press({ testId: 'changes-toggle' })
  const goal = 'Read changes in the worker'
  // More changes than the worker answers with, archived or active: with a goal and days, with neither, and without tasks.
  for (const changes of [
    alike(160, { goal, created: '2026-12-14' }),
    alike(160),
    alike(180, { goal }, []),
    alike(160, { goal, archived: undefined }),
  ]) {
    const view = await mountWith(
      changes[0].archived ? [] : changes,
      changes[0].archived ? changes : []
    )
    if (changes[0].archived) await showTab(view, 'archived')
    else await showAll(view)
    const count = fitting(view, changes.length)
    assert.ok(
      count > 0 && count < changes.length,
      `${count} of ${changes.length}`
    )
    assert.equal(button(view)?.label, `Expand the first ${count} changes`)
    await press(view)
    assert.deepEqual(
      [shownDetails(view), view.errors],
      [listed(view).slice(0, count), []]
    )
    assert.equal(button(view)?.props.tooltip, 'Collapse all')
    // Orca accepts 5,000: 500 are left for what comes next, and few of the others go unused, save the room for the
    // counts that changes without tasks don't show.
    const least = changes[0].totalTasks > 0 ? 4000 : 3000
    assert.ok(
      layoutSize(view) <= 4500 && layoutSize(view) > least,
      `${layoutSize(view)} for ${count} changes`
    )
    await press(view)
    assert.deepEqual(shownDetails(view), [], 'then none')
    await done(view)
  }

  // With their tasks hidden, changes with a time and no task checked draw a filled bar that no count would have. As many
  // fit as with their tasks shown, since the person can show and hide them with one press.
  const unchecked = [group('1. Work', task('1.1', false))]
  const counts: number[] = []
  for (const rowTasks of [false, true]) {
    const persisted = { plugin: { rowTasks, rowAmount: 'time' } }
    const view = await mountArchived(
      alike(160, { goal, created: '2026-12-14', busyMs: 60_000 }, unchecked),
      {
        persisted,
      }
    )
    counts.push(fitting(view, 160))
    await press(view)
    assert.deepEqual([shownDetails(view).length, view.errors], [counts[0], []])
    assert.ok(
      layoutSize(view) <= 4500,
      `${layoutSize(view)} for ${counts[0]} changes, tasks shown: ${rowTasks}`
    )
    if (!rowTasks)
      assert.ok(
        layoutSize(view) > 4000,
        `${layoutSize(view)} leaves little unused`
      )
    await done(view)
  }
  assert.equal(counts[0], counts[1])

  // What a change's page has open costs nothing in the list: as many fit.
  const many = alike(160, { goal, busyMs: 60_000 })
  const key = `archive/${many[0].name}`
  const chosen = {
    [key]: { view: 'artifacts', groups: { '1. Work': true }, tasks: ['1:1'] },
  }
  const options = {
    persisted: {
      plugin: {
        memory: { scopes: { sample: { changes: chosen } }, recent: ['sample'] },
      },
    },
  }
  const [untouched, open] = [
    await mountArchived(many),
    await mountArchived(many, options),
  ]
  assert.equal(fitting(open, 160), fitting(untouched, 160))
  await done(untouched)
  await done(open)

  // At least one, even where the rows alone take all the room, short of what Orca refuses.
  const crowded = await mountArchived(alike(250))
  assert.equal(button(crowded)?.props.tooltip, 'Expand first 1')
  await done(crowded)
})

test('counts the Sessions footer, all of it open, so expanding the first changes still fits above the longest one', async () => {
  const hundred = alike(100, {
    goal: 'Read changes in the worker',
    busyMs: 60_000,
  })
  // Active changes with a busy time and a count, whose rows draw the most while rows show the times.
  const active = ['one', 'two', 'three'].map((name) => ({
    ...worker(3),
    name,
    busyMs: 600_000,
  }))
  const changes = active.map(({ name }) => name)
  const longest = mostChats(changes)
  /** Expands the first archived changes over a worktree whose chats are `chats`: how many, and the footer's size. */
  const expandOver = async (chats: ChatsAnswer, rowTasks = true) => {
    const host = mockHost({
      requests: {
        'openspec.changes': { kind: 'changes', changes: active },
        'openspec.archive': { kind: 'changes', changes: hundred, older: 0 },
        'openspec.chats': chats,
      },
    })
    const plugin = { dataSource: 'worktree', rowAmount: 'time', rowTasks }
    const view = await mountPanel({ host, persisted: { plugin } })
    // Without a focused worktree, a press on the changes' button is remembered nowhere.
    const context = {
      workspaceId: 'workspace-main',
      branch: 'main',
      displayName: 'main',
      terminals: [],
    }
    await view.emit('workspace.changed', { context })
    await showTab(view, 'archived')
    const count = fitting(view, 100)
    await view.press({ testId: 'changes-toggle' })
    // The footer starts open, and one press shows its earlier chats.
    if (view.find({ testId: 'sessions-earlier-toggle' }))
      await view.press({ testId: 'sessions-earlier-toggle' })
    assert.deepEqual(view.errors, [])
    assert.ok(
      layoutSize(view) <= 4500,
      `${layoutSize(view)} for ${count} changes`
    )
    const footer = nodes(view).find((node) => node.key === 'sessions')
    await done(view)
    return { count, footer: footer ? sizeOf(footer) : 0 }
  }
  const none = await expandOver(chatsAnswer([]))
  const most = await expandOver(longest)
  assert.deepEqual(
    [none.footer, most.footer],
    [0, 2030],
    'the most it can draw but for a failed read'
  )
  assert.equal(none.count, 100, 'all of them without a footer')
  assert.ok(
    most.count > 0 && most.count < 100,
    `${most.count} changes with the footer`
  )
  // With the lists' tasks hidden, the footer's rows draw no more, so as many changes fit above it.
  const hidden = await expandOver(longest, false)
  assert.ok(
    hidden.footer <= most.footer,
    `${hidden.footer} for the footer with the tasks hidden`
  )
  assert.equal(hidden.count, most.count)
})

test('counts the marks of the chats on changes, so expanding the first changes still fits with ten of them', async () => {
  const names = Array.from(
    { length: 160 },
    (_, n) => `change-${String(n).padStart(3, '0')}`
  )
  const changes = names.map((name) =>
    change(name, [group('1. Work', task('1.1', true))])
  )
  /** Expands the first of them with a chat on each change of `keys`: how many, and the size of the first row. */
  const expandWith = async (keys: string[]) => {
    const chats = keys.map((key) =>
      openChat(key, { status: 'needs-you', changes: [key] })
    )
    const { view } = await mountChats(() => chatsAnswer(chats), { changes })
    const expands = fitting(view, names.length)
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual([shownDetails(view).length, view.errors], [expands, []])
    assert.ok(
      layoutSize(view) <= 4500 && layoutSize(view) > 3500,
      `${layoutSize(view)} for ${expands} changes`
    )
    const row = nodes(view).find(({ key }) => key === 'changes-row-change-000')
    await done(view)
    return { expands, row: row ? sizeOf(row) : 0 }
  }
  // The same footer either way, but no mark in the list for a chat on an archived change.
  const ten = names.slice(0, 10)
  const [marked, bare] = [
    await expandWith(ten),
    await expandWith(ten.map((name) => `archive/${name}`)),
  ]
  assert.equal(marked.row - bare.row, 5, 'what a mark adds to its row')
  assert.ok(
    marked.expands < bare.expands,
    `${marked.expands} with ten marks, ${bare.expands} without`
  )
})

test('counts the goals and days of changes, so expanding the first changes still fits with some on each', async () => {
  /** Expands the first of many archived changes as `item` has them: how many, and the size of the first one's row and details. */
  const expandWith = async (item: Partial<Change>) => {
    const changes = alike(160, item)
    const view = await mountArchived(changes)
    const expands = fitting(view, changes.length)
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual([shownDetails(view).length, view.errors], [expands, []])
    assert.ok(
      layoutSize(view) <= 4500 && layoutSize(view) > 4000,
      `${layoutSize(view)} for ${expands} changes`
    )
    const key = `archive/${changes[0].name}`
    const sizes = [`changes-row-${key}`, `changes-children-${key}`].map(
      (of) => {
        const node = nodes(view).find((item) => item.key === of)
        return node ? sizeOf(node) : 0
      }
    )
    await done(view)
    return { expands, sizes }
  }
  const [bare, days, both] = [
    await expandWith({}),
    await expandWith({ created: '2026-12-14' }),
    await expandWith({ goal: 'Tidy up', created: '2026-12-14' }),
  ]
  assert.deepEqual(days, both, 'one paragraph holds them')
  // The box around the row, counted for every change with either, and two more than "No goal recorded." takes.
  assert.deepEqual(
    [days.sizes[0] - bare.sizes[0], days.sizes[1] - bare.sizes[1]],
    [1, 2]
  )
  assert.ok(
    days.expands < bare.expands,
    `${days.expands} with days, ${bare.expands} without`
  )
})

test('counts the busy times of rows whether or not they show, so showing them after expanding still fits', async () => {
  const changes = alike(140, { busyMs: 60_000 })
  const times = (view: TestPanel) =>
    nodes(view).filter((node) => node.key?.startsWith('changes-time-archive/'))
      .length
  const view = await mountArchived(changes)
  // Expanded with the times hidden, then shown at the end of every row with one press.
  await view.press({ testId: 'changes-toggle' })
  const expanded = shownDetails(view)
  assert.ok(expanded.length < changes.length, `${expanded.length} fit`)
  assert.equal(times(view), 0)
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual(
    [times(view), shownDetails(view), view.errors],
    [changes.length, expanded, []]
  )
  assert.ok(
    layoutSize(view) <= 4500 && layoutSize(view) > 4000,
    `${layoutSize(view)} with the times`
  )
  // As many fit with the times shown first.
  await view.press({ testId: 'changes-toggle' })
  assert.equal(fitting(view, changes.length), expanded.length)
  await done(view)
})

test('draws `openBranchNodes` layout nodes for each open change beyond its rows, as the changes button counts them', async () => {
  // The current change shows its details.
  const view = await mountWith([worker()])
  const box = nodes(view).find(
    (node) => node.key === 'changes-children-add-data-worker'
  )
  const space = nodes(view).find(
    (node) => node.key === 'changes-end-space-add-data-worker'
  )
  assert.ok(box && space)
  // All else under the change's row: the boxes and the line of its guide, and the divider that ends it with the
  // space after it.
  const rows = treeRows(view, 'changes-children-add-data-worker').filter(
    ({ key }) => !key?.startsWith('changes-end-')
  )
  assert.equal(rows.length, 1, 'its facts')
  assert.equal(
    sizeOf(box)
      + sizeOf(space)
      - rows.reduce((sum, row) => sum + sizeOf(row), 0),
    openBranchNodes
  )
  await done(view)
})

test("shows and hides the listed changes' details alone from the changes button, on Active and on Archived", async () => {
  const oneTask = (done: boolean) => [group('1. Work', task('1.1', done))]
  const active = [
    change('all-done', oneTask(true)),
    change('next-up', oneTask(false)),
    change('later', oneTask(false)),
  ]
  const archive = [
    ...sixArchived(),
    archived('2026-12-13-given-up', oneTask(false)),
  ]
  const view = await mountWith(active, archive)
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  const newest = 'archive/2026-12-17-f'
  await showTab(view, 'archived')
  await pressDetails(view, newest)
  await showTab(view, 'active')
  // "The other tab's changes": the active changes open on the first incomplete one's details, and each press shows
  // or hides theirs alone, while the archived ones stay as the person left them.
  assert.deepEqual(shownDetails(view), ['next-up'])
  for (const shown of [
    ['all-done', 'next-up', 'later'],
    [],
    ['all-done', 'next-up', 'later'],
  ]) {
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual(shownDetails(view), shown)
    await showTab(view, 'archived')
    assert.deepEqual(shownDetails(view), [newest])
    await showTab(view, 'active')
  }
  // "Stepping through the archived changes": on Archived it shows and hides those, one with an unchecked task too.
  await showTab(view, 'archived')
  const all = archive.map(({ name }) => `archive/${name}`)
  for (const [tooltip, shown] of [
    ['Expand all', all],
    ['Collapse all', []],
    ['Expand all', all],
  ] as const) {
    assert.equal(
      view.find({ testId: 'changes-toggle' })?.props.tooltip,
      tooltip
    )
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual(shownDetails(view), shown)
  }
  await showTab(view, 'active')
  assert.deepEqual(
    shownDetails(view),
    ['all-done', 'next-up', 'later'],
    "the active ones' are as they were"
  )
  await done(view)
})

// The guide under an open change (see `treeNode`), one test for each scenario of the change-list spec's
// "Guide under an open change" and "Guides take no room". Tests see props, not layout: each reads the
// boxes that place a line and the rows beside it, and shots check the drawing.

/** The guide under the details button of the change keyed `key`, as [where its line is, the rows beside it (see `detailRows`)]. */
const guideOf = (view: TestPanel, key: string) => {
  const [line, rows] = guide(view, 'changes', key) ?? [null, []]
  return [
    line,
    rows.map((row) => row.replace(/^changes-/, '').split(`-${key}`)[0]),
  ]
}

test('guide, an open change: a line under its details button runs along its details down to the divider', async () => {
  const view = await mountWith([
    { ...worker(), goal: 'Read changes in the worker' },
  ])
  // The current change shows its details. Its line is 12px in, under the middle of the 24px details button,
  // along all its details and the divider's box that ends them, so it meets the divider.
  assert.deepEqual(guideOf(view, 'add-data-worker'), [12, ['about', 'end']])
  // Its box comes right under the change's row, and the space under the divider right after it.
  assert.deepEqual(around(view, 'changes-children-add-data-worker'), [
    'changes-row-add-data-worker',
    'changes-end-space-add-data-worker',
  ])
  assert.deepEqual(
    guideKeys(view),
    ['changes-guide-add-data-worker'],
    'the only line'
  )
  await done(view)
})

test("guide, nothing open: no line under a hidden change's button", async () => {
  const view = await mountWith([
    worker(),
    { ...worker(), name: 'add-sample-data' },
  ])
  // The current change's details show, the next change's don't.
  assert.equal(guide(view, 'changes', 'add-sample-data'), null)
  assert.deepEqual(
    guideKeys(view),
    ['changes-guide-add-data-worker'],
    "the open change's alone"
  )
  await pressDetails(view, 'add-data-worker')
  assert.deepEqual(guideKeys(view), [])
  await done(view)
})

test("guide, several changes open: each change's line runs along its own details down to its own divider", async () => {
  const view = await mountWith([
    worker(),
    { ...worker(4), name: 'add-sample-data' },
  ])
  await showDetails(view, 'add-sample-data')
  for (const name of ['add-data-worker', 'add-sample-data']) {
    assert.deepEqual(guideOf(view, name), [12, ['no-goal', 'end']])
    assert.deepEqual(around(view, `changes-children-${name}`), [
      `changes-row-${name}`,
      `changes-end-space-${name}`,
    ])
  }
  await done(view)
})

test('guide, a change without tasks: its line runs past "No tasks yet." down to the divider', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await showDetails(view, 'add-view-switcher')
  assert.deepEqual(guideOf(view, 'add-view-switcher'), [
    12,
    ['no-tasks', 'end'],
  ])
  await done(view)
})

test("guide, an archived change: a line runs under its details button along its details, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith(
    [worker()],
    [archived('2026-12-17-load-changes', [...taskGroups])]
  )
  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-load-changes'
  await pressDetails(view, key)
  assert.deepEqual(guideOf(view, key), [12, ['no-goal', 'end']])
  assert.deepEqual(around(view, `changes-children-${key}`), [
    `changes-row-${key}`,
    `changes-end-space-${key}`,
  ])
  await done(view)
})

test("guide, under the dashboard's first line: the change's line is in that line's column", async () => {
  const view = await mountWith([worker()])
  const first =
    nodes(view).find((node) => node.key?.startsWith('changes-dashboard-line-'))
      ?.key ?? ''
  assert.equal(
    startOf(view, first),
    12,
    "the dashboard's first line, half a slot in"
  )
  assert.equal(
    guide(view, 'changes', 'add-data-worker')?.[0],
    startOf(view, first)
  )
  await done(view)
})

test("guide, beside the rows: every row starts right of the line, where the change's name does", async () => {
  const view = await mountWith([
    { ...change('try-notes'), goal: 'Look into it' },
  ])
  await showDetails(view, 'try-notes')
  const [line = 0] = guide(view, 'changes', 'try-notes') ?? []
  const starts = ['about-try-notes-under', 'no-tasks-try-notes'].map((row) =>
    startOf(view, `changes-${row}`)
  )
  // The name comes right after the 24px details button, and so does each row, past the change's 1px line.
  assert.deepEqual(starts, [24, 24])
  assert.ok(24 >= line + 1)
  await done(view)
})

// Remembered choices: a second mount with what the first persisted stands for the panel shown again
// after being hidden, which Orca unloads, and for Orca restarted (see `remount`).

test('keeps the details the person showed or hid when the panel shows again', async () => {
  let view = await mountWith([
    worker(),
    { ...worker(), name: 'add-sample-data' },
  ])
  assert.deepEqual(
    shownDetails(view),
    ['add-data-worker'],
    'the current change'
  )
  await hideDetails(view, 'add-data-worker')
  await showDetails(view, 'add-sample-data')
  view = await remount(view)
  assert.deepEqual(shownDetails(view), ['add-sample-data'])
  await done(view)
})

test("keeps an archived change's details shown when the panel opens on the Archived tab again", async () => {
  const key = 'archive/2026-12-17-load-changes'
  let view = await mountWith(
    [worker()],
    [archived('2026-12-17-load-changes', [group('1. Work', task('1.1', true))])]
  )
  await showTab(view, 'archived')
  await pressDetails(view, key)
  view = await remount(view)
  assert.equal(view.find({ testId: 'tab-archived' })?.props.current, true)
  assert.deepEqual(shownDetails(view), [key])
  await done(view)
})

test('lets a change the person never touched follow the current change when the panel shows again', async () => {
  const next = { ...worker(), name: 'add-sample-data' }
  let view = await mountWith([worker(), next])
  // The person opens a group on its page, but neither shows nor hides a change's details.
  await openPage(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 1)
  await goBack(view)
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  // Meanwhile an agent checks the last task of the current change.
  view = await remount(view, { changes: [worker(6), next] })
  assert.deepEqual(
    shownDetails(view),
    ['add-sample-data'],
    'the next change with an unchecked task'
  )
  await done(view)
})
