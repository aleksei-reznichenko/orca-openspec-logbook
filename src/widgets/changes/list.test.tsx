// The Changes view's list (src/widgets/changes/list.tsx), mounted in the panel with chosen changes.

import type { TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mockHost, mount, test } from 'orca/testing'
import type {
  Change,
  ChangesAnswer,
  ChatsAnswer,
  ListInput,
  OpenChat,
  TimingBreakdown,
  TimingItem,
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
  chatsAnswer,
  count,
  countLine,
  deferred,
  detailsShown,
  done,
  drawn,
  earlierChat,
  emptyState,
  focus,
  goBack,
  group,
  guide,
  guideKeys,
  listed,
  localTime,
  look,
  mountCounting,
  mountPanel,
  mountWith,
  nodes,
  openChat,
  openGroups,
  openPage,
  pageTitle,
  pinTimeZone,
  pressChevron,
  pressDetails,
  reload,
  remount,
  rootKeys,
  rowKeys,
  showAll,
  showDetails,
  showTab,
  sixArchived,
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

/** The changes showing their details, by name, in the list's order. */
const shownDetails = (view: TestPanel) =>
  rowKeys(view)
    .filter((key) => key.startsWith('changes-artifacts-'))
    .map((key) => key.slice('changes-artifacts-'.length))

// Change rows, their done marks and expanding a change.

test("opens on the sample changes to do, one row each, alone in the scrolling body, with the first incomplete one's details", async () => {
  const view = await mountPanel()
  const drawn = nodes(view)
  const list = drawn.find((node) => node.key === 'changes-list')
  const body = drawn.find((node) => node.key === 'active-body')
  assert.ok(list && body?.children?.includes(list), 'the list is in the body')
  assert.equal(body?.children?.filter((child) => child !== null).length, 1, 'alone in the body')
  assert.deepEqual(
    rowKeys(view).filter((key) => key.startsWith('changes-row-')),
    ['changes-row-add-data-worker', 'changes-row-show-change-time', 'changes-row-update-readme'],
    'those with tasks left: not add-openspec-panel, whose tasks are all checked, nor add-view-switcher, without any'
  )
  // The first with an unchecked task shows its details.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await done(view)
})

test('shows each change as a row with its details button, name and task count, and no open button', async () => {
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
    change('add-openspec-panel', [group('1. Work', ...Array.from({ length: 16 }, (_, n) => task(`1.${n + 1}`, true)))]),
    change('plan-notes'),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  // With the current change's details hidden, as the person can leave them: the rows alone.
  await hideDetails(view, 'write-notes')
  assert.deepEqual(
    rowKeys(view),
    ['changes-row-write-notes', 'changes-row-add-openspec-panel', 'changes-row-plan-notes'],
    'a row per change'
  )
  assert.equal(text(view, 'changes-row-write-notes'), 'write-notes 2/11', 'the count after the name')
  assert.equal(
    text(view, 'changes-row-add-openspec-panel'),
    'add-openspec-panel 16',
    'one number when every task is checked'
  )
  assert.equal(text(view, 'changes-row-plan-notes'), 'plan-notes', 'no count without tasks')

  // No mark anywhere in the row: the count's progress line shows how far the change is.
  const marks = view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes('/changes-row-') && ['●', '○'].includes(item.text))
  assert.deepEqual(marks, [], 'no mark')
  // Each count is 12px text with no border or fill, keeping its width, yellow, Orca's warning tone,
  // while some tasks are checked and some left, and then green, then a 24px progress line, 8px tall. A
  // change without tasks has no count.
  const plain = ['Box', undefined, undefined, false]
  assert.deepEqual(
    ['write-notes', 'add-openspec-panel'].map((name) => count(view, `changes-count-${name}`)),
    [
      [plain, ['2/11', 'xs', 'warning']],
      [plain, ['16', 'xs', 'success']],
    ]
  )
  assert.deepEqual(countLine(view, 'changes-count-write-notes'), [24, bar(18, 2, 11)])
  assert.deepEqual(countLine(view, 'changes-count-add-openspec-panel'), [24, bar(100, 16, 16)], 'full, and white')
  assert.equal(view.find({ testId: 'changes-count-plan-notes' }), null)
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
    ['write-notes', 'add-openspec-panel', 'plan-notes'].map((name) => [name, 'xs', true, undefined]),
    'none muted'
  )
  assert.deepEqual(view.findAll({ type: 'Link' }), [], 'and none a link')
  // The details button comes first, at the row's left edge.
  const rows = nodes(view).filter((node) => node.key?.startsWith('changes-row-'))
  assert.deepEqual(
    rows.map((row) => (row.children?.[0] as TreeSnapshot | undefined)?.key),
    ['write-notes', 'add-openspec-panel', 'plan-notes'].map((name) => `changes-details-${name}`),
    'the details button at the left edge'
  )
  // Then the name and the count, in a box that takes the rest of the row, so a count ends at the right
  // edge; a change without tasks' too, with nothing at its end. The open button is in the details'
  // strip (see the strip's test).
  assert.deepEqual(
    rows.map((row) => boxes(row.children).map((child) => [child.type, child.props?.grow, child.props?.width])),
    Array(3).fill([
      ['IconButton', undefined, undefined],
      ['Box', true, 0],
    ]),
    'the name and the count up to the right edge'
  )
  // The only controls, with every change's details hidden, are the details buttons.
  const buttons = view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/changes-list/'))
  assert.deepEqual(
    buttons.map((button) => [button.props.icon, button.label, button.props.size]),
    ['write-notes', 'add-openspec-panel', 'plan-notes'].map((name) => ['next', `Show details for ${name}`, 'xs'])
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
    return mark.props?.tone === 'warning' ? 'yellow' : mark.props?.muted ? 'gray' : 'another'
  }
  const own = boxes(mark.children)[0]
  return boxes(own?.children)[0]?.type === 'Image' ? `pulse ${own?.props?.width}` : 'another'
}

/** The marks on the rows of the changes keyed `keys`, as `markIn` has them. */
const marksOn = (view: TestPanel, ...keys: string[]) => keys.map((key) => markIn(view, `changes-dot-${key}`))

/** A change named `name` with one task to do. */
const todo = (name: string) => change(name, [group('1. Work', task('1.1', false))])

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
  const mounted = await mountCounting({ host, persisted: { plugin: { dataSource: 'worktree' } } })
  await mounted.view.emit('workspace.changed', focus('workspace-main'))
  await mounted.view.settled()
  await showAll(mounted.view)
  return mounted
}

test("marks the change that an open chat is on with the footer's mark, in step with it, until the chat is closed", async () => {
  let open = [openChat('a', { status: 'working', changes: ['add-session-footer'] })]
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
    const become = async (status: 'working' | 'needs-you' | 'idle', state: 'working' | 'waiting' | 'done') => {
      open = [openChat('a', { status, changes: ['add-session-footer'] })]
      await view.emit('agent.status.changed', agentEvent('a', state))
      draws()
    }
    marks()
    for (let i = 0; i < 4; i++) {
      await beat()
      assert.deepEqual(marks(), ['yellow', null, 0], 'a working chat moves nothing')
    }
    await become('needs-you', 'waiting')
    for (const look of ['pulse 6', 'pulse 9', 'pulse 6', 'pulse 9']) {
      await beat()
      assert.deepEqual(marks(), [look, null, 1], 'one draw a second, as for the footer alone')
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
    assert.deepEqual(marks(), ['gray', null, 0], 'nothing moves, and the reads found nothing new')
    open = []
    await beat(5)
    assert.deepEqual(marks().slice(0, 2), [null, null], 'closed')
    await done(view)
  })
})

test('drops the marks as Orca focuses another worktree, until the chats there are read', async () => {
  const next = deferred<ChatsAnswer>()
  const mine = chatsAnswer([openChat('mine', { status: 'needs-you', changes: ['tidy-up'] })])
  let reads = 0
  const { view } = await mountChats(() => (reads++ === 0 ? mine : next.promise), { changes: [todo('tidy-up')] })
  assert.deepEqual(marksOn(view, 'tidy-up'), ['pulse 9'])
  const focusing = view.emit('workspace.changed', focus('workspace-other'))
  await drawn()
  // The other worktree has a change of that name too.
  assert.deepEqual([listed(view), marksOn(view, 'tidy-up')], [['tidy-up'], [null]])
  next.resolve(chatsAnswer([openChat('theirs', { changes: ['tidy-up'] })]))
  await focusing
  assert.deepEqual(marksOn(view, 'tidy-up'), ['gray'])
  await done(view)
})

test('marks for a chat only the change it logged on last, and none once that one is archived', async () => {
  const changes = ['add-session-footer', 'add-about-page', 'tidy-up'].map(todo)
  const archive = [archived('2026-12-24-add-notes', [group('1. Work', task('1.1', true))])]
  const chats = chatsAnswer(
    [
      openChat('moved-on', { status: 'working', changes: ['add-session-footer', 'add-about-page'] }),
      openChat('archived-it', { changes: ['archive/2026-12-24-add-notes', 'tidy-up'] }),
      openChat('explores'),
    ],
    [earlierChat('closed', 1, 'tidy-up')]
  )
  const { view } = await mountChats(() => chats, { changes, archive })
  assert.deepEqual(marksOn(view, 'add-session-footer', 'add-about-page', 'tidy-up'), ['yellow', null, null])
  await showTab(view, 'archived')
  assert.deepEqual(listed(view), ['archive/2026-12-24-add-notes'])
  const marked = () => nodes(view).filter(({ key }) => key?.startsWith('changes-dot-'))
  assert.deepEqual(marked(), [], 'no archived row has one')
  await done(view)
})

test('marks a change with several chats on it once, by the most urgent one', async () => {
  const [asks, works, rests] = (['needs-you', 'working', 'idle'] as const).map((status) =>
    openChat(status, { status, changes: ['tidy-up'] })
  ) as [OpenChat, OpenChat, OpenChat]
  // As the worker sorts them: those that need the person, then the working ones, then the idle ones.
  for (const [open, look] of [
    [[asks, works, rests], 'pulse 9'],
    [[works, rests], 'yellow'],
    [[rests, { ...rests, id: 'another' }], 'gray'],
  ] as const) {
    const { view } = await mountChats(() => chatsAnswer([...open]), { changes: [todo('tidy-up')] })
    assert.deepEqual(marksOn(view, 'tidy-up'), [look])
    assert.equal(nodes(view).filter(({ key }) => key?.startsWith('changes-dot-')).length, 1)
    await done(view)
  }
})

test('marks the sample changes that the sample chats are on, and no archived one', async () => {
  const view = await mountPanel()
  await showAll(view)
  const keys = listed(view)
  assert.deepEqual(
    Object.fromEntries(keys.map((key) => [key, marksOn(view, key)[0]]).filter(([, mark]) => mark !== null)),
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
  const name = 'a-change-whose-name-is-far-too-long-for-its-row-in-a-narrow-panel'
  let open: OpenChat[] = []
  await withHeartbeats(async (step) => {
    const { view } = await mountChats(() => chatsAnswer(open), { changes: [todo(name), todo('tidy-up')] })
    const row = (key: string) => nodes(view).find((node) => node.key === `changes-row-${key}`)
    /** The row's button and its rest, and in the rest the name's room and the count. */
    const partsOf = (key: string) => {
      const [button, rest] = boxes(row(key)?.children)
      const [label, end] = boxes(boxes(rest?.children)[0]?.children)
      return { button, rest, label, end }
    }
    const places = (key: string) => {
      const { button, rest, label, end } = partsOf(key)
      return [button?.type, rest?.props, label?.props?.grow, label?.props?.width, end && look(end)]
    }
    const bare = places(name)
    assert.deepEqual(bare, places('tidy-up'), 'two rows alike')
    const looks: unknown[] = []
    for (const status of ['working', 'needs-you', 'idle'] as const) {
      open = [openChat('a', { status, changes: [name] })]
      await view.emit(
        'agent.status.changed',
        agentEvent('a', status === 'idle' ? 'done' : status === 'working' ? 'working' : 'waiting')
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
        looks.push([places(name), label?.props, text && look(text), mark?.props])
        step()
        await view.settled()
      }
    }
    for (const now of looks) assert.deepEqual(now, looks[0])
    assert.deepEqual(places(name), bare, 'the name starts, and the count ends, where they do without a mark')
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
  const details = (name: string) => view.find({ testId: `changes-details-${name}` })

  // The first incomplete change's details show from the start (see the next test).
  assert.equal(details('add-data-worker')?.label, 'Hide details for add-data-worker')
  assert.equal(details('add-data-worker')?.props.icon, 'expand', 'points down while open, like a group')
  const keys = rowKeys(view)
  assert.equal(keys[0], 'changes-row-add-data-worker')
  assert.equal(keys[1], 'changes-progress-add-data-worker', 'the details come directly under the row')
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
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)

  // Passing over a change without tasks and a finished one, the first with an unchecked task shows
  // its details, and in them the group with that task, open with its tasks: the work to do next.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  assert.equal(view.find({ testId: 'changes-details-add-data-worker' })?.label, 'Hide details for add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  assert.ok(view.find({ testId: 'changes-task-add-data-worker:2:1' }))

  // Untouched, both follow the work across reloads: the next group opens once one is done, and the
  // next incomplete change's details show once a change is done.
  await reload(view, [...others, worker(4), readme])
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

test("starts a change's details with its goal, whole and muted, where its name starts, whatever view shows", async () => {
  // "Showing a change's details" and "A goal longer than a line": 80 characters.
  const goal = 'Read the changes of the focused worktree in the worker, and keep them up to date'
  assert.equal(goal.length, 80)
  const view = await mountWith(
    [{ ...worker(), busyMs: 60_000, goal }, change('no-goal', [group('1. Work', task('1.1', false))])],
    [{ ...archived('2026-12-17-tidy-up', [group('1. Work', task('1.1', true))]), goal: 'Tidy up' }]
  )
  const under = (key: string) => {
    const keys = treeRows(view, 'changes-rows').map((item) => item.key)
    return keys.slice(keys.indexOf(`changes-row-${key}`) + 1)
  }
  const line = () => view.findAll({ type: 'Text' }).filter((item) => item.path.includes('/changes-goal-'))
  assert.deepEqual(under('add-data-worker').slice(0, 6), [
    'changes-goal-add-data-worker',
    'changes-space-add-data-worker',
    'changes-progress-add-data-worker',
    'changes-artifacts-add-data-worker',
    'changes-gap-add-data-worker',
    'changes-group-add-data-worker:1',
  ])
  assert.deepEqual(
    line().map((item) => [item.text, item.props.size, item.props.muted, item.props.truncate ?? false]),
    [[goal, 'xs', true, false]]
  )
  // It starts where the progress row under it does, and its row has no padding.
  const row = (key: string) => nodes(view).find((node) => node.key === key)
  const indentOf = (key: string) => boxes(row(key)?.children)[0]?.props?.width
  assert.equal(indentOf('changes-goal-add-data-worker'), indentOf('changes-progress-add-data-worker'))
  assert.ok(Number(indentOf('changes-goal-add-data-worker')) > 0)
  const goalProps = row('changes-goal-add-data-worker')?.props
  assert.deepEqual([goalProps?.paddingY, goalProps?.padding, goalProps?.height], [undefined, undefined, undefined])
  // The row over it is 22px high, not the 24px of its button, so the goal starts 2px under the name's 16px line.
  const nameRow = (key: string) => {
    const box = row(`changes-row-${key}`)
    const [inner, ...others] = boxes(box?.children)
    return [box?.props?.height, box?.props?.shrink, inner?.props?.align, inner?.props?.shrink, others.length]
  }
  assert.deepEqual(nameRow('add-data-worker'), [22, false, 'center', false, 0])
  assert.equal(row('changes-row-no-goal')?.props?.height, undefined, 'a row without a goal under it keeps its height')
  assert.equal(row('changes-space-add-data-worker')?.props?.height, 6, 'and 6px over the progress line')

  // "Whichever view shows".
  for (const entry of ['Spent', 'Artifacts', 'Tasks']) {
    await view.press({ testId: `changes-artifact-add-data-worker:${entry.toLowerCase()}` })
    assert.equal(under('add-data-worker')[0], 'changes-goal-add-data-worker', entry)
  }

  // "Details hidden": the row alone, 24px high as any other. Its button is where it was, so Orca keeps the element,
  // and with it the keyboard's focus.
  const button = () => view.find({ testId: 'changes-details-add-data-worker' })?.path
  const shownAt = button()
  await hideDetails(view, 'add-data-worker')
  assert.deepEqual(nameRow('add-data-worker'), [24, false, 'center', false, 0])
  assert.ok(shownAt)
  assert.equal(button(), shownAt)
  assert.deepEqual(line(), [])
  assert.equal(under('add-data-worker')[0], 'changes-row-no-goal')

  // "A change without a goal": its details start as they did, the space and then the progress row.
  await showDetails(view, 'no-goal')
  assert.deepEqual(line(), [])
  const rows = treeRows(view, 'changes-children-no-goal').map((item) => item.key)
  assert.deepEqual(rows.slice(0, 3), ['changes-space-no-goal', 'changes-progress-no-goal', 'changes-artifacts-no-goal'])
  assert.equal(row('changes-space-no-goal')?.props?.height, 4)

  // "An archived change".
  await showTab(view, 'archived')
  assert.deepEqual(line(), [], 'its details start hidden')
  await pressDetails(view, 'archive/2026-12-17-tidy-up')
  assert.equal(under('archive/2026-12-17-tidy-up')[0], 'changes-goal-archive/2026-12-17-tidy-up')
  assert.deepEqual(
    line().map((item) => item.text),
    ['Tidy up']
  )
  await done(view)
})

test('starts the details of a change without artifacts or tasks with its goal too', async () => {
  const goal = 'Look into it'
  const view = await mountWith([
    { ...change('try-research', [group('Tasks', task('1', true), task('2', false))], []), goal },
    { ...change('try-notes', [], []), goal },
    change('try-nothing', [], []),
  ])
  await showAll(view)
  for (const name of ['try-research', 'try-notes', 'try-nothing']) await showDetails(view, name)
  const rows = (name: string) =>
    treeRows(view, `changes-children-${name}`)
      .map((item) => item.key?.replace(`-${name}`, '').replace('changes-', ''))
      .slice(0, 3)
  assert.deepEqual(rows('try-research'), ['goal', 'space', 'progress'])
  assert.deepEqual(rows('try-notes'), ['goal', 'artifacts', 'gap'])
  assert.deepEqual(rows('try-nothing'), ['artifacts', 'gap', 'no-tasks'])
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
  const ends = () => nodes(view).filter((item) => item.key?.startsWith('changes-end-'))

  // The first incomplete change's details, shown from the start, end with one, after the last group,
  // collapsed. It starts right after the guide's line, at the guide's foot, and runs to the right edge.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker')?.[1].slice(-2), [
    'changes-group-add-data-worker:3',
    'changes-end-add-data-worker',
  ])
  assert.deepEqual([divider('add-data-worker'), space('add-data-worker')], [line, [4, false, 0]])
  assert.equal(startOf(view, 'changes-end-add-data-worker'), (guide(view, 'changes', 'add-data-worker')?.[0] ?? 0) + 1)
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
  assert.deepEqual([divider('add-view-switcher'), space('add-view-switcher')], [line, [4, false, 0]])
  assert.deepEqual(around(view, 'changes-end-space-add-view-switcher'), ['changes-children-add-view-switcher', null])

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
  const childKeys = (key: string) => boxes(node(key)?.children).map((child) => child.key)
  /** The panel root's children, by key, and its gap. */
  const root = () => [rootKeys(view), nodes(view)[0]?.props?.gap]

  // The main layout: the panel's 8px gap between the header, the tabs, the dashboard and the body,
  // which the first change's row starts, with no padding or row above it.
  assert.deepEqual(root(), [['header', 'tabs', 'changes-dashboard', 'active-body'], 'sm'])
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
    ['header', 'change-page-dashboard', 'change-page-artifacts-add-data-worker', 'change-page-body'],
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

  // In the tree, a change's line keeps 4px under the change's row, and the strip's own 4px padding
  // under it, and the strip 8px over the first group: its padding and a space.
  await goBack(view)
  await showDetails(view, 'add-data-worker')
  const rows = treeRows(view, 'changes-rows').map((row) => row.key)
  const at = rows.indexOf('changes-progress-add-data-worker')
  assert.deepEqual(
    [
      node('changes-artifacts-add-data-worker')?.props?.paddingY,
      node('changes-progress-add-data-worker')?.props?.paddingY,
    ],
    ['xs', 'none']
  )
  assert.deepEqual(rows.slice(at - 2, at + 4), [
    'changes-row-add-data-worker',
    'changes-space-add-data-worker',
    'changes-progress-add-data-worker',
    'changes-artifacts-add-data-worker',
    'changes-gap-add-data-worker',
    'changes-group-add-data-worker:1',
  ])
  assert.equal(node('changes-space-add-data-worker')?.props?.height, 4)
  await done(view)
})

test('starts each view 8px under the last row of tabs, in the list and on the page', async () => {
  const view = await mountWith([{ ...worker(), busyMs: 60_000 }])
  const node = (key: string) => nodes(view).find((item) => item.key === key)
  /** The row of tabs over the view with its padding, the space after it, and whether anything else is between. */
  const over = (id: string, rows: TreeSnapshot[]) => {
    const at = rows.findIndex(({ key }) => key === `${id}-gap-add-data-worker`)
    const tabs = rows[at - 1]
    return [tabs?.key, tabs?.props?.paddingY, rows[at]?.props?.height, rows[at]?.props?.shrink, at < rows.length - 1]
  }
  const inList = () => over('changes', treeRows(view, 'changes-children-add-data-worker'))
  await showDetails(view, 'add-data-worker')
  // The strip's 4px of padding and 4px more, or 8px under the Artifacts row, which has none.
  const strip = ['changes-artifacts-add-data-worker', 'xs', 4, false, true]
  assert.deepEqual(inList(), strip)
  await view.press({ testId: 'changes-artifact-add-data-worker:spent' })
  assert.deepEqual(inList(), strip)
  await view.press({ testId: 'changes-artifact-add-data-worker:artifacts' })
  for (const artifact of ['proposal', 'specs', 'design']) {
    await view.press({ testId: `changes-artifact-choice-add-data-worker:${artifact}` })
    assert.deepEqual(inList(), ['changes-artifact-row-add-data-worker', 'none', 8, false, true], artifact)
  }

  // On the page, the layout's own 8px is under the pinned strip, so only the Artifacts row has a space after it.
  await openPage(view, 'add-data-worker')
  const onPage = () => over('change-page', boxes(boxes(node('change-page-content')?.children)[0]?.children))
  assert.deepEqual(onPage(), ['change-page-artifact-row-add-data-worker', 'none', 8, false, true])
  for (const entry of ['tasks', 'spent']) {
    await view.press({ testId: `change-page-artifact-add-data-worker:${entry}` })
    assert.equal(node('change-page-gap-add-data-worker'), undefined, entry)
  }
  assert.deepEqual(
    [nodes(view)[0]?.props?.gap, node('change-page-artifacts-add-data-worker')?.props?.paddingY],
    ['sm', 'none']
  )
  await done(view)
})

test("steps the changes' details from the end of the tabs: the first incomplete change's, then all, then none, then the first again", async () => {
  const view = await mountWith([
    change('add-view-switcher'),
    change('all-done', [group('1. One', task('1.1', true))]),
    worker(),
    change('update-readme', [group('1. Docs', task('1.1', false))]),
  ])
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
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

/** A row's texts, the count's left out, as [text, size, muted, whether it shortens to fit]. */
const rowTexts = (view: TestPanel, key: string) =>
  view
    .findAll({ type: 'Text' })
    .filter((item) => item.path.includes(`/changes-row-${key}/`) && !item.path.includes('/changes-count-'))
    .map((item) => [item.text, item.props.size, item.props.muted ?? false, item.props.truncate ?? false])

// The archived changes, which Archived lists.

test("draws an archived change's row as an active one's, with its name alone, without its date", async () => {
  const fifteen = group('1. Work', ...Array.from({ length: 15 }, (_, n) => task(`1.${n + 1}`, true)))
  const view = await mountWith(
    [change('tidy-up', [fifteen])],
    [archived('2026-12-17-show-actual-changes', [fifteen]), archived('old-experiment')]
  )
  /**
   * Checks what is the same in either list: a row's count and its line, then the details button that
   * starts it and the name and count's box after it, growing from zero width, up to the right edge.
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
      [`changes-details-${item}`, ['Box', 0]]
    )
  }
  assert.deepEqual(rowTexts(view, 'tidy-up'), [['tidy-up', 'xs', false, true]])
  checkForm('tidy-up')

  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-show-actual-changes'
  assert.equal(text(view, `changes-row-${key}`), 'show-actual-changes 15')
  assert.deepEqual(rowTexts(view, key), [['show-actual-changes', 'xs', false, true]])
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

test("opens a change's page from the button in its details' strip, active or archived, and leaves its details as they were", async () => {
  const view = await mountWith(
    [worker(), change('add-view-switcher')],
    [archived('2026-12-17-tidy-up', [group('1. Work', task('1.1', true))]), archived('old-experiment')]
  )
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
  /** The open button of the change keyed `key`, if drawn. */
  const openButton = (key: string) => view.find({ testId: `changes-open-${key}` })
  /**
   * Checks the open button of the change keyed `key`, drawn only while its details show, then shows
   * them, opens its page, titled `title` (its name and its badge), with it alone, and goes back to the details as they were.
   */
  const checkOpen = async (key: string, title: string) => {
    if (!detailsShown(view, key)) {
      assert.equal(openButton(key), null, 'none while the details are hidden')
      await showDetails(view, key)
    }
    const [before, button] = [[tabs(view), shownDetails(view)], openButton(key)]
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
    assert.ok(button?.path.includes(`/changes-artifacts-${key}/`), 'in the strip')
    await openPage(view, key)
    assert.equal(pageTitle(view), title)
    await goBack(view)
    assert.deepEqual([tabs(view), shownDetails(view)], before)
  }
  // With or without tasks, and whether a change's details showed first or not.
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  await checkOpen('add-data-worker', 'add-data-worker Active')
  await checkOpen('add-view-switcher', 'add-view-switcher Active')
  await showTab(view, 'archived')
  await checkOpen('archive/2026-12-17-tidy-up', 'tidy-up Archived')
  await checkOpen('archive/old-experiment', 'old-experiment Archived')
  await done(view)
})

test("keeps a change's groups' counts under its own, at the right edge", async () => {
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
    // Nothing after the change's count or a group's: they all end at the edge, as on its page.
    assert.deepEqual(afterCount(`changes-row-${key}`), [])
    for (const n of [1, 2, 3]) assert.deepEqual(afterCount(`changes-group-${key}:${n}`), [])
    await openPage(view, key)
    assert.deepEqual(afterCount(`change-page-group-${key}:1`), [])
    await goBack(view)
  }
  await checkCounts('add-data-worker')
  await showTab(view, 'archived')
  await checkCounts('archive/2026-12-17-load-changes')
  await done(view)
})

test('shortens a long archived name with an ellipsis, while its count keeps its width', async () => {
  const name = '2026-12-17-add-a-change-whose-name-is-far-too-long-for-the-sidebar-to-show-in-full'
  const view = await mountWith([], [archived(name, [group('1. Work', task('1.1', true), task('1.2', false))])])
  await showTab(view, 'archived')
  const row = nodes(view).find((node) => node.key === `changes-row-archive/${name}`)
  const [beforeCount, count] = boxes(boxes(boxes(row?.children)[1]?.children)[0]?.children)
  // Orca ends a Text's own words in an ellipsis, but only cuts a Link in it off.
  const words = boxes(beforeCount?.children)[0]
  assert.deepEqual(
    [beforeCount?.props?.grow, beforeCount?.props?.width, words?.type, words?.props?.truncate],
    [true, 0, 'Text', true],
    'the name gives way, in the room the count leaves'
  )
  assert.deepEqual(words?.children, [name.slice('2026-12-17-'.length)])
  assert.deepEqual([count?.key, count?.props?.shrink], [`changes-count-archive/${name}`, false])
  assert.equal(boxes(row?.children).length, 2, 'nothing after the count')
  await done(view)
})

test('colours every count in the tree yellow while it has tasks both checked and left', async () => {
  const tasks = () => [group('1. Work', task('1.1', true), task('1.2', true), task('1.3', false))]
  const view = await mountWith(
    [change('add-notes', tasks()), change('not-started', [group('1. Work', task('1.1', false), task('1.2', false))])],
    [
      archived('2026-12-09-try-html-panel', tasks()),
      archived('2026-12-08-finished', [group('1. Work', task('1.1', true))]),
    ]
  )
  // Under way: yellow.
  assert.deepEqual(count(view, 'changes-count-add-notes')[1], ['2/3', 'xs', 'warning'])
  // None checked: the total alone, muted.
  assert.deepEqual(count(view, 'changes-count-not-started')[1], ['2', 'xs', 'muted'])
  await showTab(view, 'archived')
  // Orca's warning tone: the work stopped part way.
  assert.deepEqual(count(view, 'changes-count-archive/2026-12-09-try-html-panel')[1], ['2/3', 'xs', 'warning'])
  // Its groups' counts too, but not the count under its progress line.
  // Finished: the total alone, green, its group's too.
  assert.deepEqual(count(view, 'changes-count-archive/2026-12-08-finished')[1], ['1', 'xs', 'success'])
  await showDetails(view, 'archive/2026-12-08-finished')
  assert.deepEqual(count(view, 'changes-count-archive/2026-12-08-finished:1')[1], ['1', 'xs', 'success'])
  await showDetails(view, 'archive/2026-12-09-try-html-panel')
  assert.deepEqual(count(view, 'changes-count-archive/2026-12-09-try-html-panel:1')[1], ['2/3', 'xs', 'warning'])
  assert.deepEqual(
    view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes('/changes-progress-archive/2026-12-09-try-html-panel/'))
      .map((item) => [item.text, item.props.tone ?? (item.props.muted ? 'muted' : 'full')])
      .at(-1),
    ['2/3 · 67%', 'muted']
  )
  // An active change's groups too.
  await showTab(view, 'active')
  await showDetails(view, 'add-notes')
  assert.deepEqual(count(view, 'changes-count-add-notes:1')[1], ['2/3', 'xs', 'warning'])
  // A group not started, as a change's row: the total alone, muted.
  await showDetails(view, 'not-started')
  assert.deepEqual(count(view, 'changes-count-not-started:1')[1], ['2', 'xs', 'muted'])
  await done(view)
})

test("shows an archived change's details under its row, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith([worker()], [archived('2026-12-17-load-changes', [...taskGroups])])
  /** The keys of a change's rows in the list, the divider and the space after it too, with its own key taken out of them. */
  const rowsOf = (item: string) =>
    treeRows(view, 'changes-rows')
      .map((row) => row.key ?? '')
      .filter((rowKey) => rowKey.endsWith(`-${item}`) || rowKey.includes(`-${item}:`))
      .map((rowKey) => rowKey.replace(item, '*'))
  const activeRows = rowsOf('add-data-worker')
  assert.deepEqual(activeRows.slice(0, 6), [
    'changes-row-*',
    'changes-space-*',
    'changes-progress-*',
    'changes-artifacts-*',
    'changes-gap-*',
    'changes-group-*:1',
  ])

  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-load-changes'
  assert.deepEqual(listed(view), [key])
  await pressDetails(view, key)
  assert.deepEqual(rowsOf(key), activeRows, 'the same rows, in the same order')
  assert.deepEqual([rowsOf(key).at(-1), openGroups(view, key)], ['changes-end-space-*', [2]])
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

test("keeps archived changes' details hidden until the person shows them, unchecked tasks or not", async () => {
  const tried = () =>
    archived('2026-12-09-try-html-panel', [group('1. Trial', task('1.1', true), task('1.2', true), task('1.3', false))])
  const finished = change('all-done', [group('1. One', task('1.1', true))])
  const view = await mountWith([finished], [tried()])
  await showTab(view, 'archived')
  assert.equal(text(view, 'changes-row-archive/2026-12-09-try-html-panel'), 'try-html-panel 2/3')
  assert.deepEqual(shownDetails(view), [], 'no active change has an unchecked task, and the archived one stays closed')
  await reload(view, [], [tried()])
  assert.deepEqual(shownDetails(view), [], 'nor as the only change listed')
  await pressDetails(view, 'archive/2026-12-09-try-html-panel')
  await reload(view, [finished], [tried()])
  assert.deepEqual(shownDetails(view), ['archive/2026-12-09-try-html-panel'], 'shown, they stay shown across a reload')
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

test("puts an archived change under its folder's month, whatever month its archive time falls in", async () => {
  // "Archived in the next month".
  const view = await mountArchive(
    [
      archived('2026-12-02-next'),
      { ...archived('2026-11-30-tidy-up'), archivedAt: localTime('2026-12-01T00:03') },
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
        ...archived('2026-12-17-f', [group('1. Work', task('1.1', true), task('1.2', true))]),
        busyMs: 125_000,
        cost: 0.5,
      },
      { ...archived('2026-12-01-e', [group('1. Work', task('1.1', true))]), busyMs: 60 * 60_000, cost: 12.25 },
      // A logged change without a cost, as when the rates can't price a request: its time alone.
      {
        ...archived('2026-01-31-d', [group('1. Work', task('1.1', true), task('1.2', false))]),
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
    ['2026-12', '2026-01', '2025-12', '2025-13', 'none'].map((month) => text(view, `changes-month-${month}`)),
    ['Dec 2026 · 1h 02m · $13', 'Jan 2026 · 1m', 'Dec 2025', '2025-13', 'No date']
  )
  // A row's height: muted 12px words between two lines that grow to fill the rest of it.
  const divider = nodes(view).find((node) => node.key === 'changes-month-2026-12')
  assert.deepEqual(
    [divider?.props?.direction, divider?.props?.align, divider?.props?.height, divider?.props?.shrink],
    ['row', 'center', 24, false]
  )
  assert.deepEqual(
    boxes(divider?.children).map((child) =>
      child.type === 'Text'
        ? [child.props?.size, child.props?.muted]
        : [child.props?.grow, child.props?.width, boxes(child.children)[0]?.type]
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
  const rows = ['changes-month-2026-12', ...two.map((item) => `changes-row-archive/${item.name}`)]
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

/** How many elements and texts `node` and all it holds count for, as `layoutSize` counts them. */
const sizeOf = (node: TreeSnapshot): number =>
  1
  + (node.children ?? []).filter((child) => typeof child === 'string').length
  + boxes(node.children).reduce((sum, child) => sum + sizeOf(child), 0)

test('expands only the first changes that fit in what Orca accepts, and says how many', async () => {
  /** `count` groups of `tasks` tasks, all checked or, with `open`, all but the first, so its group starts open. */
  const groups = (count: number, tasks: number, open = false) =>
    Array.from({ length: count }, (_, n) =>
      group(
        `${n + 1}. Group`,
        ...Array.from({ length: tasks }, (_, i) => task(`${n + 1}.${i + 1}`, !open || n + i > 0))
      )
    )
  /** 100 changes like `item`, archived or active, on their tab, each showing the view `shows`, if given. */
  const mountHundred = async (item: Change, shows?: string) => {
    const hundred = Array.from({ length: 100 }, (_, i) => ({
      ...item,
      name: `2026-12-17-change-${String(i).padStart(3, '0')}`,
    }))
    const keys = hundred.map(({ name }) => (item.archived ? `archive/${name}` : name))
    const changes = shows ? Object.fromEntries(keys.map((key) => [key, { view: shows }])) : {}
    const options = { persisted: { plugin: { memory: { scopes: { sample: { changes } }, recent: ['sample'] } } } }
    const view = await (item.archived ? mountWith([], hundred, options) : mountWith(hundred, [], options))
    // The Active tab shows already: a press on it would step it to its next state.
    if (item.archived) await showTab(view, 'archived')
    return { view, keys }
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

  // On Artifacts, with Design chosen (here saved as the view before the strip had two levels), a change
  // draws its Artifacts row and no groups, so more of the same changes fit than on Tasks with 8 groups.
  const onTasks = await mountHundred(many)
  const onTasksCount = await expandFirst(onTasks.view, onTasks.keys)
  await done(onTasks.view)
  const onDesign = await mountHundred(many, 'design')
  const onDesignCount = await expandFirst(onDesign.view, onDesign.keys)
  assert.equal(text(onDesign.view, `changes-view-${onDesign.keys[0]}`), 'Design will show here.')
  assert.ok(onDesignCount > onTasksCount, `${onDesignCount} on Design, ${onTasksCount} on Tasks`)
  await done(onDesign.view)
  // Without groups to show, the row costs more than Tasks' "No tasks yet.", so fewer fit on Artifacts.
  const bare = archived('')
  const bareOnTasks = await mountHundred(bare)
  const bareOnTasksCount = await expandFirst(bareOnTasks.view, bareOnTasks.keys)
  await done(bareOnTasks.view)
  const bareOnArtifacts = await mountHundred(bare, 'artifacts')
  const bareOnArtifactsCount = await expandFirst(bareOnArtifacts.view, bareOnArtifacts.keys)
  assert.equal(text(bareOnArtifacts.view, `changes-view-${bareOnArtifacts.keys[0]}`), 'No proposal yet.')
  assert.ok(
    bareOnArtifactsCount < bareOnTasksCount,
    `${bareOnArtifactsCount} on Artifacts, ${bareOnTasksCount} on Tasks`
  )
  await done(bareOnArtifacts.view)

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

test('counts the Sessions footer, all of it open, so expanding the first changes still fits above the longest one', async () => {
  const hundred = Array.from({ length: 100 }, (_, i) =>
    archived(`2026-12-17-change-${String(i).padStart(3, '0')}`, [
      group('1. Work', ...Array.from({ length: 3 }, (_, t) => task(`1.${t + 1}`, true))),
    ])
  )
  const ten = Array.from({ length: 10 }, (_, n) => n)
  // Active changes with a busy time and a count, whose rows draw the most while rows show the times.
  const active = ['one', 'two', 'three'].map((name) => ({ ...worker(3), name, busyMs: 600_000 }))
  const changes = active.map(({ name }) => name)
  const longest = chatsAnswer(
    ten.map((n) => openChat(`open-${n}`, { changes, moreChanges: 1, status: 'needs-you' })),
    ten.map((n) => ({ ...earlierChat(`earlier-${n}`, n + 1, ...changes), moreChanges: 1 })),
    { openCount: 11, earlierCount: 11 }
  )
  /** Expands the first archived changes over a worktree whose chats are `chats`: how many, and the footer's size. */
  const expandOver = async (chats: ChatsAnswer) => {
    const host = mockHost({
      requests: {
        'openspec.changes': { kind: 'changes', changes: active },
        'openspec.archive': { kind: 'changes', changes: hundred, older: 0 },
        'openspec.chats': chats,
      },
    })
    const view = await mountPanel({ host, persisted: { plugin: { dataSource: 'worktree', rowAmount: 'time' } } })
    // Without a focused worktree, a press on the changes' button is remembered nowhere.
    const context = { workspaceId: 'workspace-main', branch: 'main', displayName: 'main', terminals: [] }
    await view.emit('workspace.changed', { context })
    await showTab(view, 'archived')
    const count = Number(
      /^Expand first (\d+)$/.exec(String(view.find({ testId: 'changes-toggle' })?.props.tooltip))?.[1]
    )
    await view.press({ testId: 'changes-toggle' })
    // The footer starts open, and one press shows its earlier chats.
    if (view.find({ testId: 'sessions-earlier-toggle' })) await view.press({ testId: 'sessions-earlier-toggle' })
    assert.deepEqual(view.errors, [])
    assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 3500, `${layoutSize(view)} for ${count} changes`)
    const footer = nodes(view).find((node) => node.key === 'sessions')
    await done(view)
    return { count, footer: footer ? sizeOf(footer) : 0 }
  }
  const none = await expandOver(chatsAnswer([]))
  const most = await expandOver(longest)
  assert.deepEqual([none.footer, most.footer], [0, 2030], 'the most it can draw but for a failed read')
  assert.ok(most.count < none.count, `${most.count} changes with the footer, ${none.count} without`)
})

test('counts the marks of the chats on changes, so expanding the first changes still fits with ten of them', async () => {
  const names = Array.from({ length: 100 }, (_, n) => `change-${String(n).padStart(3, '0')}`)
  // Without artifacts, so that the details of one take less than the ten marks do.
  const changes = names.map((name) => ({ ...change(name, [group('1. Work', task('1.1', true))]), artifacts: [] }))
  /** Expands the first of them with a chat on each change of `keys`: how many, and the size of the first row. */
  const expandWith = async (keys: string[]) => {
    const chats = keys.map((key) => openChat(key, { status: 'needs-you', changes: [key] }))
    const { view } = await mountChats(() => chatsAnswer(chats), { changes })
    const tooltip = () => String(view.find({ testId: 'changes-toggle' })?.props.tooltip)
    const expands = Number(/^Expand first (\d+)$/.exec(tooltip())?.[1])
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual([tooltip(), view.errors], ['Collapse all', []])
    assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 3500, `${layoutSize(view)} for ${expands} changes`)
    const row = nodes(view).find(({ key }) => key === 'changes-row-change-000')
    await done(view)
    return { expands, row: row ? sizeOf(row) : 0 }
  }
  // The same footer either way, but no mark in the list for a chat on an archived change.
  const ten = names.slice(0, 10)
  const [marked, bare] = [await expandWith(ten), await expandWith(ten.map((name) => `archive/${name}`))]
  assert.equal(marked.row - bare.row, 5, 'what a mark adds to its row')
  assert.ok(marked.expands < bare.expands, `${marked.expands} with ten marks, ${bare.expands} without`)
})

test('counts the goals of changes, so expanding the first changes still fits with one on each', async () => {
  const names = Array.from({ length: 100 }, (_, n) => `2026-12-17-change-${String(n).padStart(3, '0')}`)
  /** Expands the first of a hundred archived changes, each with `goal`: how many, and the size of the first one's details. */
  const expandWith = async (goal?: string) => {
    const hundred = names.map((name) => ({
      ...archived(name, [group('1. Work', task('1.1', true))]),
      ...(goal === undefined ? {} : { goal }),
    }))
    const view = await mountWith([], hundred)
    await showTab(view, 'archived')
    const tooltip = () => String(view.find({ testId: 'changes-toggle' })?.props.tooltip)
    const expands = Number(/^Expand first (\d+)$/.exec(tooltip())?.[1])
    await view.press({ testId: 'changes-toggle' })
    assert.deepEqual([tooltip(), view.errors], ['Collapse all', []])
    assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 3500, `${layoutSize(view)} for ${expands} changes`)
    const details = nodes(view).find(({ key }) => key === `changes-children-archive/${names[0]}`)
    const line = nodes(view).find(({ key }) => key === `changes-goal-archive/${names[0]}`)
    const row = nodes(view).find(({ key }) => key === `changes-row-archive/${names[0]}`)
    await done(view)
    return {
      expands,
      details: details ? sizeOf(details) : 0,
      line: line ? sizeOf(line) : 0,
      row: row ? sizeOf(row) : 0,
    }
  }
  const [bare, withGoal] = [await expandWith(), await expandWith('Tidy up')]
  assert.deepEqual([bare.line, withGoal.line], [0, 4], 'what the line draws')
  assert.equal(withGoal.details - bare.details, 4, 'and nothing else in the details changes')
  assert.equal(withGoal.row - bare.row, 1, 'the box around the row, counted for every change with a goal')
  assert.ok(withGoal.expands < bare.expands, `${withGoal.expands} with goals, ${bare.expands} without`)
})

test("counts the lines of open tasks' full text, so expanding the first changes still fits", async () => {
  const long = Array.from({ length: 40 }, (_, i) => `Line ${i + 1}`).join('\n')
  // 100 active changes, each with one open group of 12 unchecked tasks 40 lines long.
  const hundred = Array.from({ length: 100 }, (_, i) =>
    change(`change-${String(i).padStart(3, '0')}`, [
      group('1. Work', ...Array.from({ length: 12 }, (_, t) => task(`1.${t + 1}`, false, long))),
    ])
  )
  const view = await mountWith(hundred)
  const fitting = () =>
    Number(/^Expand first (\d+)$/.exec(String(view.find({ testId: 'changes-toggle' })?.props.tooltip))?.[1])
  const before = fitting()
  // The first change shows its details already: open its tasks' full text, 39 lines more each.
  for (let t = 1; t <= 12; t++) await view.press({ testId: `changes-expander-change-000:1:${t}` })
  assert.ok(fitting() < before, `${fitting()} changes fit with the tasks open, ${before} without`)
  await view.press({ testId: 'changes-toggle' })
  assert.deepEqual(view.errors, [])
  assert.ok(layoutSize(view) <= 4500, `${layoutSize(view)} for ${fitting()} changes`)
  await done(view)
})

test('counts the busy times of rows whether or not they show, so showing them after expanding still fits', async () => {
  // 100 archived changes, each with a busy time and one group of 12 tasks, the first ticked and all with
  // a busy time.
  const hundred = Array.from({ length: 100 }, (_, i) => ({
    ...archived(`2026-12-17-change-${String(i).padStart(3, '0')}`, [
      group('1. Work', ...Array.from({ length: 12 }, (_, t) => ({ ...task(`1.${t + 1}`, t === 0), busyMs: 60_000 }))),
    ]),
    busyMs: 12 * 60_000,
  }))
  const timeKeys = () => nodes(view).filter((node) => /^changes-(task-)?time-(?!info|view)/.test(node.key ?? '')).length
  const view = await mountWith([], hundred)
  await showTab(view, 'archived')
  // Expanded with the times hidden, then shown across every expanded change with one press.
  await view.press({ testId: 'changes-toggle' })
  assert.equal(timeKeys(), 0)
  await view.press({ testId: 'changes-spent-info' })
  assert.deepEqual(view.errors, [])
  assert.ok(
    nodes(view).some((node) => node.key === 'changes-task-time-archive/2026-12-17-change-000:1:1'),
    "the tasks' times show"
  )
  assert.ok(layoutSize(view) <= 4500 && layoutSize(view) > 3500, `${layoutSize(view)} with the times`)
  // The same changes fit with the times shown first.
  const shownFirst = await remount(view)
  await showTab(shownFirst, 'archived')
  await shownFirst.press({ testId: 'changes-toggle' })
  await shownFirst.press({ testId: 'changes-toggle' })
  assert.ok(layoutSize(shownFirst) <= 4500, `${layoutSize(shownFirst)} expanded with the times shown`)
  await done(shownFirst)
})

test('counts the Spent views of changes whose time is not read yet as large as they could draw, so expanding them still fits once it lands', async () => {
  // 100 changes, each with 24 checked tasks and a busy time, all on their Spent view in worktree "main".
  const groups = Array.from({ length: 8 }, (_, n) =>
    group(`${n + 1}. Group`, ...[1, 2, 3].map((i) => task(`${n + 1}.${i}`, true)))
  )
  const hundred = Array.from({ length: 100 }, (_, i) => ({
    ...change(`change-${String(i).padStart(3, '0')}`, groups),
    busyMs: 60 * 60_000,
  }))
  // Their time: 12 artifacts written in explore, then every task in apply, the phase started last.
  const amounts = { ms: 60_000, use: [] }
  const item = (n: number): TimingItem => ({ kind: 'task', id: `${Math.floor(n / 3) + 1}.${(n % 3) + 1}`, ...amounts })
  const artifact = (n: number): TimingItem => ({ kind: 'artifact', file: `file-${n}.md`, op: 'created', ...amounts })
  const run = { model: 'claude-opus-5-5', req: 9, in: 90_000, out: 90_000, think: 50_000, read: 900_000, w1h: 90_000 }
  const breakdown: TimingBreakdown = {
    ms: 36 * 60_000,
    use: ['low', 'medium', 'high'].map((effort) => ({ ...run, effort })),
    wallMs: 90 * 60_000,
    pricedCost: 0,
    anyPriced: false,
    current: 'apply',
    phases: [
      { phase: 'explore', ...amounts, wallMs: 60_000, items: Array.from({ length: 12 }, (_, n) => artifact(n)) },
      { phase: 'apply', ...amounts, wallMs: 60_000, items: Array.from({ length: 24 }, (_, n) => item(n)) },
    ],
  }
  const scope = 'worktree:workspace-main'
  // Every branch of their footers open.
  const footer = { models: true, tokens: true, wall: true }
  const views = Object.fromEntries(hundred.map(({ name }) => [name, { view: 'spent', footer }]))
  const host = mockHost({
    requests: {
      'openspec.changes': { kind: 'changes', changes: hundred },
      'openspec.timing': { kind: 'timing', breakdown },
    },
  })
  await withHeartbeats(async (beat) => {
    const view = await mountPanel({
      host,
      persisted: {
        plugin: { dataSource: 'worktree', memory: { scopes: { [scope]: { changes: views } }, recent: [scope] } },
      },
    })
    try {
      await view.emit('workspace.changed', {
        context: { workspaceId: 'workspace-main', branch: 'main', displayName: 'main', terminals: [] },
      })
      await view.settled()
      const tooltip = () => String(view.find({ testId: 'changes-toggle' })?.props.tooltip)
      // Collapse them all first, the current one's details shown at first.
      while (tooltip() !== 'Expand all' && !/^Expand first \d+$/.test(tooltip())) {
        await view.press({ testId: 'changes-toggle' })
      }
      const unread = Number(/^Expand first (\d+)$/.exec(tooltip())?.[1])
      await view.press({ testId: 'changes-toggle' })
      // Their times are read on the next heartbeat and land: the layout still fits.
      beat()
      for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve, 0))
      await view.settled()
      assert.ok(view.find({ testId: 'changes-phase-chevron-change-000:2' }), 'the times landed')
      for (const leaf of ['models-leaf-change-000:3', 'tokens-leaf-change-000:5', 'wall-leaf-change-000:2']) {
        assert.ok(view.find({ testId: `changes-${leaf}` }), `${leaf} shows`)
      }
      assert.deepEqual(view.errors, [])
      assert.ok(layoutSize(view) <= 4500, `${layoutSize(view)} for ${unread} changes`)
      // Now that their times are known, more of them fit: the button offers to expand those.
      const read = Number(/^Expand first (\d+)$/.exec(tooltip())?.[1])
      assert.ok(read > unread, `${read} changes fit once read, ${unread} before`)
      await view.press({ testId: 'changes-toggle' })
      assert.deepEqual(view.errors, [])
      // Those beyond the first, still unread, count as large as they could draw: few others go further.
      assert.ok(layoutSize(view) <= 4500, `${layoutSize(view)} for ${read} changes`)
    } finally {
      await view.unmount()
    }
  })
})

test('draws `openBranchNodes` layout nodes for each open change or group beyond its rows, as the changes button counts them', async () => {
  // The current change shows its details, and in them its current group, the second, its tasks.
  const view = await mountWith([worker()])
  const key = 'changes-children-add-data-worker'
  const box = nodes(view).find((node) => node.key === key)
  if (!box) throw new Error(`nothing is keyed ${key}`)
  const rows = treeRows(view, key)
  assert.equal(
    rows.length,
    12,
    "the space, the progress row, the strip, the space under it, the three groups, the open group's two tasks, its divider's box and the space after it, and the change's divider's box"
  )
  // All else under the change's row: the boxes and the lines of two guides, the change's and its group's,
  // and the dividers that end them with the spaces after them, the change's after its box.
  const space = nodes(view).find((node) => node.key === 'changes-end-space-add-data-worker')
  const content = rows.filter((row) => !row.key?.startsWith('changes-end-'))
  assert.equal(
    sizeOf(box) + (space ? sizeOf(space) : 0) - content.reduce((sum, row) => sum + sizeOf(row), 0),
    2 * openBranchNodes
  )
  await done(view)
})

test("steps the listed changes' details alone from the changes button, and on Archived goes from all to none", async () => {
  const oneTask = (done: boolean) => [group('1. Work', task('1.1', done))]
  const active = [change('all-done', oneTask(true)), change('next-up', oneTask(false)), change('later', oneTask(false))]
  const archive = [...sixArchived(), archived('2026-12-13-given-up', oneTask(false))]
  const view = await mountWith(active, archive)
  // "Active", as "Todo" lists only the changes with tasks left.
  await showAll(view)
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

// The guides under open chevrons (see `treeNode`), one test for each scenario of the change-list
// spec's "Guides under open chevrons" and "Guides take no room". Tests see props, not layout: each
// reads the boxes that place a line and the rows beside it, and shots check the drawing.

test('guides, an open change: a line under its details button runs along its details down to the divider', async () => {
  const view = await mountWith([
    change('add-data-worker', [
      group('1. Worker entry', task('1.1', true), task('1.2', true)),
      group('2. Load changes', task('2.1', false), task('2.2', false)),
    ]),
  ])
  // The current change shows its details, and in them its current group, the second, is open. Its
  // line is 12px in, under the middle of the 24px details button, along all its details and the
  // divider's box that ends them, so it meets the divider.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker'), [
    12,
    [
      'changes-space-add-data-worker',
      'changes-progress-add-data-worker',
      'changes-artifacts-add-data-worker',
      'changes-gap-add-data-worker',
      'changes-group-add-data-worker:1',
      'changes-group-add-data-worker:2',
      'changes-task-add-data-worker:2:1',
      'changes-task-add-data-worker:2:2',
      // The last group, open, has no divider of its own: the change's ends both.
      'changes-end-add-data-worker',
    ],
  ])
  // Its box comes right under the change's row, and the space under the divider right after it.
  assert.deepEqual(around(view, 'changes-children-add-data-worker'), [
    'changes-row-add-data-worker',
    'changes-end-space-add-data-worker',
  ])
  await done(view)
})

test("guides, an open group: a second line runs under the group's chevron along its tasks", async () => {
  const view = await mountWith([worker()])
  // Group 2 holds the first unchecked task, so it is open. Its chevron's button starts 14px in, so
  // its line is 26px in, under the middle of it.
  // Its line runs down to the divider that ends its tasks, as the change's to its own.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker:2'), [
    26,
    ['changes-task-add-data-worker:2:1', 'changes-task-add-data-worker:2:2', 'changes-end-add-data-worker:2'],
  ])
  assert.deepEqual(around(view, 'changes-children-add-data-worker:2'), [
    'changes-group-add-data-worker:2',
    'changes-end-space-add-data-worker:2',
  ])
  assert.deepEqual(guideKeys(view), ['changes-guide-add-data-worker', 'changes-guide-add-data-worker:2'])
  await done(view)
})

test("guides, a task's details: the group's line runs past them, and none runs under the task's expander", async () => {
  const view = await mountWith([worker()])
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  assert.deepEqual(guide(view, 'changes', 'add-data-worker:2')?.[1], [
    'changes-task-add-data-worker:2:1',
    'changes-task-add-data-worker:2:2',
    'changes-end-add-data-worker:2',
  ])
  assert.ok(
    view
      .find({ testId: 'changes-task-details-add-data-worker:2:1' })
      ?.path.includes('/changes-children-add-data-worker:2/'),
    "the first task's full text is in its row, beside the group's line"
  )
  assert.deepEqual(
    guideKeys(view),
    ['changes-guide-add-data-worker', 'changes-guide-add-data-worker:2'],
    "the change's and the group's alone"
  )
  await done(view)
})

test("guides, nothing open: no line under a hidden change's button or a collapsed group's chevron", async () => {
  const view = await mountWith([worker(), { ...worker(), name: 'add-sample-data' }])
  // The current change's details show, the next change's don't; its open group is collapsed.
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual([detailsShown(view, 'add-sample-data'), openGroups(view, 'add-data-worker')], [false, []])
  assert.equal(guide(view, 'changes', 'add-sample-data'), null)
  assert.equal(guide(view, 'changes', 'add-data-worker:2'), null)
  assert.deepEqual(guideKeys(view), ['changes-guide-add-data-worker'], "the open change's alone")
  await done(view)
})

test("guides, several changes open: each change's line runs along its own details down to its own divider", async () => {
  const view = await mountWith([worker(), { ...worker(4), name: 'add-sample-data' }])
  await showDetails(view, 'add-sample-data')
  const details = (name: string, open: number) => [
    `changes-space-${name}`,
    `changes-progress-${name}`,
    `changes-artifacts-${name}`,
    `changes-gap-${name}`,
    ...[1, 2, 3].flatMap((n) => [
      `changes-group-${name}:${n}`,
      ...(n === open ? [1, 2].map((i) => `changes-task-${name}:${n}:${i}`) : []),
      // A divider of its own but for the last group, which the change's ends.
      ...(n === open && n < 3 ? [`changes-end-${name}:${n}`, `changes-end-space-${name}:${n}`] : []),
    ]),
    `changes-end-${name}`,
  ]
  // Each opens on its current group: the second of the first, the third of the other.
  assert.deepEqual(guide(view, 'changes', 'add-data-worker'), [12, details('add-data-worker', 2)])
  assert.deepEqual(guide(view, 'changes', 'add-sample-data'), [12, details('add-sample-data', 3)])
  for (const name of ['add-data-worker', 'add-sample-data']) {
    assert.deepEqual(around(view, `changes-children-${name}`), [`changes-row-${name}`, `changes-end-space-${name}`])
  }
  await done(view)
})

test('guides, a change without tasks: its line runs past its artifact strip and "No tasks yet." down to the divider', async () => {
  const view = await mountWith([change('add-view-switcher')])
  await showDetails(view, 'add-view-switcher')
  assert.deepEqual(guide(view, 'changes', 'add-view-switcher'), [
    12,
    [
      'changes-artifacts-add-view-switcher',
      'changes-gap-add-view-switcher',
      'changes-no-tasks-add-view-switcher',
      'changes-end-add-view-switcher',
    ],
  ])
  assert.deepEqual(around(view, 'changes-children-add-view-switcher'), [
    'changes-row-add-view-switcher',
    'changes-end-space-add-view-switcher',
  ])
  await done(view)
})

test("guides, an archived change: a line runs under its details button along its details, as an active change's", async () => {
  const { taskGroups } = worker()
  const view = await mountWith([worker()], [archived('2026-12-17-load-changes', [...taskGroups])])
  /** The guide under a change's details button, the change's key in its rows' keys taken out. */
  const guideOf = (key: string) => {
    const [line, rows] = guide(view, 'changes', key) ?? [null, []]
    return [line, rows.map((row) => row.replace(key, '*'))]
  }
  const active = guideOf('add-data-worker')
  await showTab(view, 'archived')
  const key = 'archive/2026-12-17-load-changes'
  await pressDetails(view, key)
  assert.deepEqual(guideOf(key), active)
  assert.deepEqual(around(view, `changes-children-${key}`), [`changes-row-${key}`, `changes-end-space-${key}`])
  await done(view)
})

test("guides, under the dashboard's first line: the change's line is in that line's column", async () => {
  const view = await mountWith([worker()])
  const first = nodes(view).find((node) => node.key?.startsWith('changes-dashboard-line-'))?.key ?? ''
  assert.equal(startOf(view, first), 12, "the dashboard's first line, half a slot in")
  assert.equal(guide(view, 'changes', 'add-data-worker')?.[0], startOf(view, first))
  await done(view)
})

test('guides, beside the rows: every row keeps its place, right of the lines, each mark under its title', async () => {
  const view = await mountWith([worker()])
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  const [changeLine = 0] = guide(view, 'changes', 'add-data-worker') ?? []
  const [groupLine = 0] = guide(view, 'changes', 'add-data-worker:2') ?? []
  const starts = (keys: string[]) => keys.map((key) => startOf(view, `changes-${key}`))
  // Where they start without the guides, past the change's 1px line: the strip and the progress row
  // under the change's name, the chevrons 10px before it, and the marks.
  const besideChange = [
    'artifacts-add-data-worker',
    'progress-add-data-worker',
    ...[1, 2, 3].map((n) => `group-add-data-worker:${n}`),
    'task-add-data-worker:2:1',
    'task-add-data-worker:2:2',
  ]
  assert.deepEqual(starts(besideChange), [24, 24, 14, 14, 14, 37, 37])
  assert.ok(Math.min(...starts(besideChange)) >= changeLine + 1, "right of the change's line")
  // Past the group's line: its tasks' marks, and the first task's full text, which sits in its row,
  // after its mark.
  const besideGroup = ['task-add-data-worker:2:1', 'task-add-data-worker:2:2']
  assert.deepEqual(starts(besideGroup), [37, 37])
  assert.ok(Math.min(...starts(besideGroup)) >= groupLine + 1, "right of the group's line")
  assert.ok(
    view
      .find({ testId: 'changes-task-details-add-data-worker:2:1' })
      ?.path.includes('/changes-task-add-data-worker:2:1/')
  )
  // Each mark's box starts 1px before the group's title, after the 24px chevron, so the circle's
  // left edge lines up with the title's first letter.
  const title = startOf(view, 'changes-chevron-add-data-worker:2') + 24
  assert.deepEqual(starts(['task-add-data-worker:2:1', 'task-add-data-worker:2:2']), [title - 1, title - 1])
  await done(view)
})

// Remembered choices: a second mount with what the first persisted stands for the panel shown again
// after being hidden, which Orca unloads, and for Orca restarted (see `remount`).

test('keeps the groups the person opened or collapsed when the panel shows again, as after a restart', async () => {
  let view = await mountWith([worker()])
  // The current group is the second: the person opens the first and collapses it.
  await pressChevron(view, 'add-data-worker', 1)
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1])
  view = await remount(view)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [1], 'the first open, the current one collapsed')
  // Only the person's own choices are stored, by change and by title, under the sample changes' scope.
  assert.deepEqual(view.persisted.plugin.memory, {
    scopes: {
      sample: {
        changes: { 'add-data-worker': { groups: { '1. Worker entry\n0': true, '2. Load changes\n0': false } } },
      },
    },
    recent: ['sample'],
  })
  await done(view)
})

test('keeps the details the person showed or hid when the panel shows again', async () => {
  let view = await mountWith([worker(), { ...worker(), name: 'add-sample-data' }])
  assert.deepEqual(shownDetails(view), ['add-data-worker'], 'the current change')
  await hideDetails(view, 'add-data-worker')
  await showDetails(view, 'add-sample-data')
  view = await remount(view)
  assert.deepEqual(shownDetails(view), ['add-sample-data'])
  await done(view)
})

test("keeps an archived change's details shown when the panel opens on the Archived tab again", async () => {
  const key = 'archive/2026-12-17-load-changes'
  let view = await mountWith([worker()], [archived('2026-12-17-load-changes', [group('1. Work', task('1.1', true))])])
  await showTab(view, 'archived')
  await pressDetails(view, key)
  view = await remount(view)
  assert.equal(view.find({ testId: 'tab-archived' })?.props.current, true)
  assert.deepEqual(shownDetails(view), [key])
  await done(view)
})

test("keeps a task's details shown when the panel shows again", async () => {
  let view = await mountWith([worker()])
  await view.press({ testId: 'changes-expander-add-data-worker:2:1' })
  view = await remount(view)
  assert.equal(text(view, 'changes-task-details-add-data-worker:2:1'), '2.1 Task 2.1', 'its full text')
  assert.equal(view.find({ testId: 'changes-task-details-add-data-worker:2:2' }), null, 'that task alone')
  await done(view)
})

test('lets a change the person never touched follow the current change when the panel shows again', async () => {
  const next = { ...worker(), name: 'add-sample-data' }
  let view = await mountWith([worker(), next])
  // The person opens a group, but neither shows nor hides a change's details.
  await pressChevron(view, 'add-data-worker', 1)
  assert.deepEqual(shownDetails(view), ['add-data-worker'])
  // Meanwhile an agent checks the last task of the current change.
  view = await remount(view, { changes: [worker(6), next] })
  assert.deepEqual(shownDetails(view), ['add-sample-data'], 'the next change with an unchecked task')
  await done(view)
})
