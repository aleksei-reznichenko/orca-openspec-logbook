import { read, set } from 'orca'
import type {
  MockRequests,
  MountOptions,
  TestPanel,
  TreeSnapshot,
} from 'orca/testing'
import { assert, hostError, mockHost, mount, test } from 'orca/testing'
import type { PanelMemory } from '../entities/change'
import {
  archiveDate,
  changeKey,
  panelData,
  sampleArchivedChanges,
  sampleChanges,
  shownPage,
  shownScope,
} from '../entities/change'
import * as panel from '../panel'
import { refreshing } from '../shared/lib'
import type {
  ArchiveAnswer,
  Change,
  ChangesAnswer,
  ForWorkspace,
  ListInput,
  TimingBreakdown,
  Unchanged,
} from '../shared/openspec'
import {
  boxes,
  change,
  changeRequests,
  closeGallery,
  deferred,
  detailsShown,
  documentRequests,
  done,
  drawn,
  goBack,
  mountCounting,
  mountPanel,
  openGallery,
  openGroups,
  openPage,
  pageTitle,
  pressAbout,
  pressArtifact,
  pressChevron,
  pressDataSwitch,
  pressDetails,
  pressEntry,
  rootKeys,
  sampleTodo,
  scopeMemory,
  text,
  withHeartbeats,
  worker,
} from '../testing'
import { openFromFooter } from './navigation'

/** A change with its counts only: no artifacts and no task groups. */
function summary(
  name: string,
  completedTasks: number,
  totalTasks: number
): Change {
  const status =
    totalTasks === 0
      ? 'no-tasks'
      : completedTasks === totalTasks
        ? 'complete'
        : 'in-progress'
  return {
    name,
    completedTasks,
    totalTasks,
    lastModified: new Date().toISOString(),
    status,
    artifacts: [],
    taskGroups: [],
  }
}

type Drawn = TreeSnapshot | string | null
type Matcher = (element: TreeSnapshot) => boolean

/** The elements from the root down to the first one `matches` accepts, or null if none does. */
function chainTo(
  node: Drawn,
  matches: Matcher,
  above: TreeSnapshot[] = []
): TreeSnapshot[] | null {
  if (node === null || typeof node === 'string') return null
  const chain = [...above, node]
  if (matches(node)) return chain
  for (const child of node.children ?? []) {
    const found = chainTo(child, matches, chain)
    if (found) return found
  }
  return null
}

/** The header's first row, which holds the title's line and the buttons. */
const isHeader: Matcher = (element) => element.key === 'header-line'
const isRefreshButton: Matcher = (element) =>
  element.type === 'IconButton' && element.props?.label === 'Refresh'
const isSpinner: Matcher = (element) => element.type === 'Spinner'

/** The innermost `Row` in a chain. */
const rowOf = (chain: TreeSnapshot[]) =>
  [...chain].reverse().find((element) => element.type === 'Row')

/** Whether the element `matches` accepts sits in the header row, in the row's last slot. */
function endsHeaderRow(tree: Drawn, matches: Matcher): boolean {
  const headerChain = chainTo(tree, isHeader)
  const chain = chainTo(tree, matches)
  const row = headerChain && rowOf(headerChain)
  if (!chain || !row || rowOf(chain) !== row) return false
  return row.children?.at(-1) === chain[chain.indexOf(row) + 1]
}

test('pins the header, with the title row in it, and the tabs and the dashboard under it above the scrolling body', async () => {
  const view = await mountPanel()
  const chain = chainTo(view.tree(), isHeader)
  assert.ok(chain, 'the header is drawn')
  const keys = (element: TreeSnapshot | undefined) =>
    element?.children?.map((child) =>
      typeof child === 'object' ? child?.key : child
    )

  // The root fills the panel, so the body, not Orca's container, is what scrolls. It holds the
  // header, the tabs, the dashboard and the body, then the Sessions footer (see sessions.test.tsx).
  assert.equal(chain[0].props?.height, '100%')
  assert.deepEqual(keys(chain[0]), [
    'header',
    'tabs',
    'changes-dashboard',
    'active-body',
    'sessions',
  ])
  // Any of those rows inside anything that scrolls would scroll out of view with it.
  const pinned = ['worktree-title', 'tabs', 'changes-dashboard'].flatMap(
    (key) => chainTo(view.tree(), (element) => element.key === key) ?? []
  )
  const scrollingAncestors = [...chain, ...pinned].filter(
    (element) => element.props?.scroll !== undefined
  )
  assert.deepEqual(
    scrollingAncestors.map((element) => element.key ?? element.type),
    []
  )
  assert.equal(view.find({ testId: 'active-body' })?.props.scroll, 'y')
  // The header's first row holds the sample changes' title, in the room its icon buttons leave, and the buttons,
  // which keep their size at the end of that line. 4px under it come the facts, with no indent, as the
  // title starts at the panel's left edge, up to the middle of the last button.
  const header = chain.at(-1)
  assert.deepEqual(
    [header?.type, header?.props?.align, header?.props?.gap],
    ['Row', 'start', 'sm']
  )
  assert.deepEqual(
    boxes(header?.children).map((box) => [
      box.key,
      box.props?.grow,
      box.props?.width,
      box.props?.shrink,
    ]),
    [
      ['header-title', true, 0, undefined],
      ['header-buttons', undefined, undefined, false],
    ]
  )
  assert.deepEqual(keys(boxes(header?.children)[0]), ['worktree-title'])
  const whole = chain.at(-2)
  assert.deepEqual(
    [whole?.key, whole?.props?.direction, whole?.props?.gap],
    ['header', 'column', 'xs']
  )
  assert.deepEqual(keys(whole), ['header-line', 'worktree-title-under'])
  const [facts, ...others] = boxes(boxes(whole?.children)[1]?.children)
  assert.deepEqual([facts?.props?.grow, facts?.props?.width], [true, 0])
  assert.deepEqual(
    others.map((box) => [box.props?.width, box.props?.shrink]),
    [[12, false]]
  )
  assert.equal(
    view
      .findAll({ type: 'Separator' })
      .filter((line) => line.path.includes('/header/')).length,
    0,
    'no divider'
  )

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('puts a Refresh button at the end of the header row, and right after it an About button', async () => {
  const view = await mountPanel()
  const button = view.find({ role: 'button', label: 'Refresh' })
  assert.ok(button, 'a button labeled Refresh is drawn')
  assert.equal(button.props.size, 'xs')
  assert.ok(
    endsHeaderRow(view.tree(), isRefreshButton),
    'the button is among the buttons that end the header row'
  )
  assert.deepEqual(headerButtons(view).slice(-2), [
    'refresh-slot',
    'about-slot',
  ])
  const about = view.find({ testId: 'about-button' })
  assert.deepEqual(
    [
      about?.type,
      about?.label,
      about?.props.icon,
      about?.props.size,
      about?.props.variant,
      about?.props.tone,
    ],
    ['IconButton', 'About', 'info', 'xs', 'ghost', undefined]
  )

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('pressing Refresh reloads without errors', async () => {
  const view = await mountPanel()
  await view.press({ role: 'button', label: 'Refresh' })

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  // The load resolves at once, so the button is back when the press settles.
  assert.ok(
    view.find({ role: 'button', label: 'Refresh' }),
    'the button is back'
  )
  await view.unmount()
})

test('shows the empty state without changes, the same after a refresh, until there is one', async () => {
  const view = await mountPanel()
  const emptyStates = () => view.findAll({ type: 'EmptyState' })
  const shown = () =>
    emptyStates().map((state) => [state.props.title, state.props.description])
  assert.deepEqual(shown(), [], 'not over the sample changes it opens on')
  set(panelData, { changes: [], archive: [] })
  await view.settled()
  const noChanges = [['No active changes', 'New changes will show up here.']]
  assert.deepEqual(shown(), noChanges)
  assert.ok(
    emptyStates().every((state) => state.path.includes('/active-body/')),
    'below the tabs, in the scrolling body'
  )

  // A reload that brings nothing leaves the same empty state.
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(shown(), noChanges, 'the same after a reload')

  set(panelData, { changes: [summary('add-change-list', 0, 13)], archive: [] })
  await view.settled()
  assert.deepEqual(shown(), [], 'gone once there is a change')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows a spinner in place of the button while refreshing', async () => {
  const view = await mountPanel()
  set(refreshing, true)
  await view.settled()

  assert.equal(view.find({ role: 'button', label: 'Refresh' }), null)
  assert.equal(view.find({ type: 'Spinner' })?.props.label, 'Refreshing')
  assert.ok(
    endsHeaderRow(view.tree(), isSpinner),
    'the spinner takes the button slot'
  )

  set(refreshing, false)
  await view.settled()
  assert.ok(
    view.find({ role: 'button', label: 'Refresh' }),
    'the button comes back'
  )

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows loaded changes as rows', async () => {
  const view = await mountPanel()
  set(panelData, { changes: [summary('write-notes', 2, 8)], archive: [] })
  await view.settled()
  assert.equal(
    view.find({ type: 'EmptyState' }),
    null,
    'no empty state once there are rows'
  )
  assert.equal(
    view.find({ testId: 'changes-row-write-notes' })?.text,
    'write-notes 2/8'
  )
  // The first incomplete change shows its details from the start; its details button hides them.
  assert.ok(
    view.find({ testId: 'changes-no-goal-write-notes' }),
    'its details show'
  )
  await view.press({ testId: 'changes-details-write-notes' })
  assert.equal(
    view.find({ testId: 'changes-no-goal-write-notes' }),
    null,
    'a pressed details button hides them'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows the component gallery from its switch on the About page, and leaves it through that page', async () => {
  const view = await mountPanel()
  const switchButton = () => view.find({ testId: 'gallery-switch' })
  const buttonLabels = () =>
    view
      .findAll({ type: 'IconButton' })
      .filter((button) => button.path.includes('/header-buttons/'))
      .map((button) => button.label)
  assert.ok(view.find({ testId: 'active-body' }), 'the changes show first')
  assert.deepEqual(
    [view.find({ testId: 'gallery' }), buttonLabels()],
    [null, ['Refresh', 'About']]
  )

  await pressAbout(view)
  assert.deepEqual(
    [
      switchButton()?.type,
      switchButton()?.props.icon,
      switchButton()?.props.size,
      switchButton()?.props.variant,
    ],
    ['IconButton', 'package', 'xs', 'ghost']
  )
  assert.deepEqual(
    buttonLabels(),
    [
      'Show component gallery',
      "Show this worktree's changes",
      'Refresh',
      'About',
    ],
    'the switches come before Refresh, and About ends the row'
  )

  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'gallery' }), 'the gallery shows')
  assert.deepEqual(
    [view.find({ testId: 'active-body' }), view.find({ testId: 'about-body' })],
    [null, null]
  )
  assert.equal(
    view.find({ testId: 'gallery-body' })?.props.scroll,
    'y',
    'it scrolls below the header'
  )
  assert.deepEqual(
    buttonLabels(),
    ['Refresh', 'About'],
    'the switches are on the About page alone'
  )

  // The About button leads back to the About page, and from there to the changes.
  await pressAbout(view)
  assert.deepEqual(
    [
      view.find({ testId: 'gallery' }),
      Boolean(view.find({ testId: 'about-body' })),
    ],
    [null, true]
  )
  await pressAbout(view)
  assert.ok(view.find({ testId: 'active-body' }), 'the changes come back')
  assert.equal(view.find({ testId: 'gallery' }), null)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("draws the component gallery over a change's page and back", async () => {
  const view = await mountPanel()
  set(panelData, { changes: [summary('add-view-switcher', 2, 8)], archive: [] })
  await view.settled()

  // Leaving the gallery returns to the page it was drawn over.
  await view.press({ testId: 'changes-open-add-view-switcher' })
  assert.ok(view.find({ testId: 'change-page-title' }), 'the page shows')
  await openGallery(view)
  assert.ok(view.find({ testId: 'gallery' }), 'the gallery shows')
  assert.equal(
    view.find({ testId: 'change-page-title' }),
    null,
    'over the page'
  )
  await closeGallery(view)
  assert.equal(view.find({ testId: 'gallery' }), null)
  assert.equal(pageTitle(view), 'add-view-switcher Active', 'back on the page')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

/** A focused workspace as Orca describes it, with an id of its own, from its branch. */
function workspace(
  displayName: string,
  branch = `aleksei/${displayName || 'unnamed'}`
) {
  return {
    context: {
      workspaceId: `workspace-${branch}`,
      branch,
      displayName,
      terminals: [],
    },
  }
}

test('names the focused worktree in the header while its changes show, above the tabs, and nothing while no worktree is known', async () => {
  const view = await mountOnWorktree({
    kind: 'changes',
    changes: [
      summary('add-view-switcher', 2, 8),
      summary('update-readme', 0, 2),
    ],
  })
  const title = () => view.find({ testId: 'worktree-title' })
  const name = () =>
    view
      .findAll({ type: 'Text' })
      .find((text) => text.path.includes('/worktree-title/'))
  const nameText = () => (title() ? name()?.text : null)
  // The panel's rows are the same with a title or without: the tabs come right under the header either way.
  const rows = ['header', 'tabs', 'changes-dashboard', 'active-body']

  // Until Orca names the focused workspace: no title row. The button that expands the changes ends the tabs
  // all the same.
  assert.deepEqual([title(), rootKeys(view)], [null, rows])
  assert.ok(view.find({ testId: 'changes-toggle' })?.path.includes('/tabs/'))

  // Then the worktree's name starts the header, as a change's name does on its page: pinned with it above
  // the tabs, the dashboard and the scrolling body.
  await view.emit('workspace.changed', workspace('open-change-view'))
  assert.deepEqual(
    [title()?.path.includes('/header/'), rootKeys(view)],
    [true, rows]
  )
  // 16px, medium, the full text colour and shortened to fit.
  assert.deepEqual(
    [
      name()?.text,
      name()?.props.size,
      name()?.props.weight,
      name()?.props.muted ?? false,
      name()?.props.truncate,
    ],
    ['open-change-view', 'md', 'medium', false, true]
  )
  const row = chainTo(
    view.tree(),
    (element) => element.key === 'worktree-title'
  )?.at(-1)
  // On one line: the name, then the page's kind in a badge that keeps its size; under them, 4px under that
  // line and the header's buttons, a muted 12px line of facts: the branch, as the title shows the worktree's own name, how many
  // changes are active, and when they were last synced. The archive isn't read yet: no count.
  const [line] = boxes(row?.children)
  const under = chainTo(
    view.tree(),
    (element) => element.key === 'worktree-title-under'
  )?.at(-1)
  const [description, end] = boxes(under?.children)
  assert.deepEqual(
    [end?.props?.width, end?.props?.shrink],
    [12, false],
    'up to the middle of the (i) button'
  )
  assert.deepEqual(
    [
      line?.props?.direction,
      line?.props?.gap,
      boxes(line?.children).map((child) => child.key ?? child.type),
    ],
    ['row', 'sm', ['Box', 'worktree-title-badge']]
  )
  const descriptionText = boxes(description?.children)[0]
  assert.deepEqual(
    [
      view.find({ testId: 'worktree-title-badge' })?.props.shrink,
      text(view, 'worktree-title-badge'),
      description?.key,
      descriptionText?.props?.size,
      descriptionText?.props?.muted,
    ],
    [false, 'Workspace', 'worktree-title-description', 'xs', true]
  )
  assert.match(
    text(view, 'worktree-title-description') ?? '',
    /^Branch aleksei\/open-change-view · 2 active · synced \d{2}:\d{2}$/
  )
  assert.ok(!title()?.path.includes('/active-body/'), 'not in what scrolls')
  assert.equal(view.find({ testId: 'active-body' })?.props.scroll, 'y')
  // The list of its changes follows, in the body.
  assert.ok(
    view
      .find({ testId: 'changes-row-add-view-switcher' })
      ?.path.includes('/active-body/')
  )

  // A workspace without a name of its own shows its branch, which the facts under it don't name
  // again; a newly focused one, its own name.
  await view.emit('workspace.changed', workspace('', 'aleksei/no-name'))
  assert.equal(nameText(), 'aleksei/no-name')
  assert.equal(
    text(view, 'worktree-title-description')?.includes('Branch'),
    false,
    'no branch under it'
  )
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(nameText(), 'main')

  // Not on a change's page, which has the change's name for its title, and not over the component
  // gallery, which has none.
  await view.press({ testId: 'changes-open-add-view-switcher' })
  assert.deepEqual(
    [title(), pageTitle(view)],
    [null, 'add-view-switcher Active']
  )
  await view.press({ testId: 'change-page-back' })
  assert.equal(nameText(), 'main')
  await openGallery(view)
  assert.equal(title(), null)
  await closeGallery(view)
  assert.equal(nameText(), 'main')

  // With no workspace focused, the title row goes.
  await view.emit('workspace.changed', { context: null })
  assert.deepEqual([title(), rootKeys(view)], [null, rows])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('remembers choices for the focused worktree by its id, following each context from the first', async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('add-view-switcher') },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  assert.equal(read(shownScope), '', 'no context yet: no scope')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(
    read(shownScope),
    'worktree:workspace-aleksei/main',
    'the first context'
  )
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.equal(
    read(shownScope),
    'worktree:workspace-aleksei/show-actual-changes'
  )
  // A context without an id, from an Orca older than its host API 1.7: the worktree by its branch.
  await view.emit('workspace.changed', {
    context: { branch: 'aleksei/old', displayName: 'old', terminals: [] },
  })
  assert.equal(read(shownScope), 'worktree-branch:aleksei/old')
  await view.emit('workspace.changed', { context: null })
  assert.equal(read(shownScope), '', 'no worktree focused')
  // The sample changes have a scope of their own, whatever worktree is focused.
  await view.emit('workspace.changed', workspace('main'))
  await pressDataSwitch(view)
  assert.equal(read(shownScope), 'sample')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

// The data switch, and the focused worktree's changes it shows (the panel-data capability).

/** The worker's answer listing changes of the given names, each with 1 of its 2 tasks checked. */
function changesAnswer(...names: string[]): ChangesAnswer {
  return { kind: 'changes', changes: names.map((name) => summary(name, 1, 2)) }
}

/** Mounts the panel as after the person chose the worktree's changes, the worker answering with `answer`. */
function mountOnWorktree(
  answer: MockRequests['openspec.changes'],
  options: MountOptions = {}
) {
  const host =
    options.host ?? mockHost({ requests: { 'openspec.changes': answer } })
  return mountPanel({
    ...options,
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
}

/**
 * Lets the panel draw an answer that landed while others are still pending: the acts under way wait
 * for those before drawing again, but a new wait draws first.
 */
async function redrawn(view: TestPanel): Promise<void> {
  void view.settled()
  await drawn()
}

/** The changes listed, by key, in order: each row starts with a button that shows its change's details. */
function listed(view: TestPanel): string[] {
  const details = 'changes-details-'
  return view
    .findAll({ type: 'IconButton' })
    .flatMap(({ key }) =>
      key?.startsWith(details) ? [key.slice(details.length)] : []
    )
}

/** The spinners drawn, by label: "Reading changes" in the body, "Refreshing" in the header. */
const spinners = (view: TestPanel) =>
  view.findAll({ type: 'Spinner' }).map((spinner) => spinner.props.label)

/** The names of the worker requests the panel made for changes (see `changeRequests`). */
const requests = (view: TestPanel) =>
  changeRequests(view.host).map((call) => call.name)

/** The names of all the worker requests the panel made, `openspec.mode` too. */
const allRequests = (view: TestPanel) =>
  view.host
    .callsOf('plugin.request')
    .map((params) => (params as { name: string }).name)

/** The data switch as [icon, size, variant, name, tooltip]; Orca shows the name as its tooltip. */
function dataSwitch(view: TestPanel) {
  const button = view.find({ testId: 'data-switch' })
  return [
    button?.props.icon,
    button?.props.size,
    button?.props.variant,
    button?.label,
    button?.props.tooltip,
  ]
}

const offersWorktree = [
  'database',
  'xs',
  'ghost',
  "Show this worktree's changes",
  undefined,
]
const offersSample = [
  'database',
  'xs',
  'solid',
  'Show sample changes',
  undefined,
]

test('puts the data switch on the About page alone, right before Refresh, or before the spinner that takes its place', async () => {
  const view = await mountPanel()
  assert.deepEqual(
    headerButtons(view),
    ['refresh-slot', 'about-slot'],
    'not over the tabs'
  )
  await pressAbout(view)
  const onAbout = [
    'gallery-switch',
    'data-switch',
    'refresh-slot',
    'about-slot',
  ]
  assert.deepEqual(headerButtons(view), onAbout)
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton))
  set(refreshing, true)
  await view.settled()
  assert.deepEqual(headerButtons(view), onAbout)
  assert.ok(endsHeaderRow(view.tree(), isSpinner))
  await pressAbout(view)
  assert.deepEqual(
    headerButtons(view),
    ['refresh-slot', 'about-slot'],
    'gone with the page'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("switches between the sample changes and the worktree's from the About page, which stays, filling the switch while the worktree's are the ones that show", async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })

  // First show: the sample changes, and a ghost switch offering the worktree's.
  assert.deepEqual([listed(view), requests(view)], [sampleTodo, []])
  await pressAbout(view)
  assert.deepEqual(dataSwitch(view), offersWorktree)
  await view.press({ testId: 'data-switch' })
  assert.deepEqual(
    [dataSwitch(view), requests(view)],
    [offersSample, ['openspec.changes']]
  )
  assert.ok(view.find({ testId: 'about-body' }), 'the page stays')
  assert.equal(
    view.persisted.plugin.dataSource,
    'worktree',
    'the choice is kept'
  )
  await pressAbout(view)
  assert.deepEqual(listed(view), ['show-actual-changes'], 'under the page')
  // Back: the sample changes again, without asking the worker.
  await pressAbout(view)
  await view.press({ testId: 'data-switch' })
  assert.deepEqual(
    [dataSwitch(view), requests(view)],
    [offersWorktree, ['openspec.changes']]
  )
  await pressAbout(view)
  assert.deepEqual(listed(view), sampleTodo)
  assert.equal(view.persisted.plugin.dataSource, 'sample')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('opens on the changes the person chose last, across panel runs', async () => {
  // After a restart, on the worktree's changes: they are read at once.
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  assert.deepEqual(
    [listed(view), requests(view)],
    [['show-actual-changes'], ['openspec.changes']]
  )
  // Switched back to the sample changes, the next run opens on them.
  await pressDataSwitch(view)
  const kept = view.persisted.plugin
  await view.unmount()
  const again = await mountPanel({
    host: mockHost(),
    persisted: { plugin: kept },
  })
  assert.deepEqual([listed(again), requests(again)], [sampleTodo, []])
  await again.unmount()
})

/** The header's buttons, by key. */
function headerButtons(view: TestPanel) {
  const box = chainTo(
    view.tree(),
    (element) => element.key === 'header-buttons'
  )?.at(-1)
  return (box?.children ?? []).map((child) =>
    typeof child === 'object' && child !== null ? child.key : child
  )
}

/** Whether the header has the developer tools: the switches it has on the About page, which it opens and leaves. */
async function toolsShown(view: TestPanel): Promise<unknown[]> {
  await pressAbout(view)
  const buttons = headerButtons(view)
  await pressAbout(view)
  return buttons.slice(0, buttons.indexOf('refresh-slot'))
}

const bothTools = ['gallery-switch', 'data-switch']

test('draws the gallery and data switches while the worker says `pnpm run dev` runs, asking on each run', async () => {
  const view = await mount(panel, {
    host: mockHost({ requests: { 'openspec.mode': { dev: true } } }),
  })
  await view.settled()
  assert.deepEqual(
    [listed(view), allRequests(view)],
    [sampleTodo, ['openspec.mode']],
    'on the sample changes'
  )
  assert.deepEqual(await toolsShown(view), bothTools)
  // The next run, once `pnpm run dev` ended: the switches go, and the worktree's changes show.
  const kept = view.persisted.plugin
  await view.unmount()
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: false },
      'openspec.changes': changesAnswer('show-actual-changes'),
    },
  })
  const again = await mount(panel, { host, persisted: { plugin: kept } })
  await again.settled()
  assert.deepEqual(
    [listed(again), allRequests(again)],
    [
      ['show-actual-changes'],
      ['openspec.mode', 'openspec.chats', 'openspec.note', 'openspec.changes'],
    ]
  )
  assert.deepEqual(await toolsShown(again), [])
  assert.deepEqual(
    [again.persisted.plugin.devTools, again.persisted.plugin.dataSource],
    [false, 'worktree']
  )
  await done(again)
})

test("without `pnpm run dev`, hides the switches and shows the worktree's changes in place of the sample ones", async () => {
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: false },
      'openspec.changes': changesAnswer('show-actual-changes'),
    },
  })
  const view = await mount(panel, { host })
  await view.settled()
  assert.deepEqual(
    [listed(view), allRequests(view)],
    [
      ['show-actual-changes'],
      ['openspec.mode', 'openspec.chats', 'openspec.note', 'openspec.changes'],
    ]
  )
  assert.deepEqual(await toolsShown(view), [])
  assert.equal(view.persisted.plugin.dataSource, 'worktree', 'kept')
  await done(view)
})

test('draws or hides the switches within five heartbeats of `pnpm run dev` starting or ending, while the panel shows', async () => {
  await withHeartbeats(async (beat) => {
    let dev = false
    const host = mockHost({ requests: { 'openspec.mode': () => ({ dev }) } })
    const view = await mount(panel, {
      host,
      persisted: { plugin: { dataSource: 'sample' } },
    })
    await view.settled()
    // The page that has them, open all along.
    await pressAbout(view)
    const without = ['refresh-slot', 'about-slot']
    const asked = () =>
      allRequests(view).filter((name) => name === 'openspec.mode').length
    assert.deepEqual([headerButtons(view), asked()], [without, 1])
    // Started: the switches show at the fifth heartbeat, not before.
    dev = true
    beat(4)
    await view.settled()
    assert.deepEqual([headerButtons(view), asked()], [without, 1])
    beat()
    await view.settled()
    assert.deepEqual(
      [headerButtons(view), asked()],
      [[...bothTools, ...without], 2]
    )
    // Hidden, the panel asks nothing; shown again, it goes on counting.
    await view.setVisible(false)
    beat(10)
    await view.settled()
    assert.equal(asked(), 2)
    await view.setVisible(true)
    dev = false
    beat(5)
    await view.settled()
    assert.deepEqual([headerButtons(view), asked()], [without, 3])
    await done(view)
  })
})

test("keeps the last answer's tools when the worker can't say", async () => {
  // Never answered: no switches, on the sample changes.
  const view = await mount(panel, { host: mockHost() })
  await view.settled()
  assert.deepEqual(
    [listed(view), allRequests(view)],
    [sampleTodo, ['openspec.mode']]
  )
  assert.deepEqual(await toolsShown(view), [])
  await view.unmount()
  // Answered on an earlier run: its switches.
  const again = await mount(panel, {
    host: mockHost(),
    persisted: { plugin: { devTools: true } },
  })
  await again.settled()
  assert.deepEqual(await toolsShown(again), bothTools)
  await done(again)
})

test("keeps each set of changes' page through the data switch, showing the other changes' own", async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })
  await view.emit('workspace.changed', workspace('main'))
  const title = () => pageTitle(view)
  const pressSwitch = async () => {
    await pressDataSwitch(view)
    await view.settled()
  }
  await view.press({ testId: 'changes-open-add-data-worker' })
  assert.equal(title(), 'add-data-worker Active')
  await pressSwitch()
  assert.equal(title(), null, 'no page left open for them')
  assert.deepEqual(
    listed(view),
    ['show-actual-changes'],
    "the worktree's changes show"
  )
  await view.press({ testId: 'changes-open-show-actual-changes' })
  await pressSwitch()
  assert.equal(
    title(),
    'add-data-worker Active',
    "the sample changes' page again"
  )
  await pressSwitch()
  assert.equal(
    title(),
    'show-actual-changes Active',
    "the worktree's page again"
  )
  await view.press({ testId: 'change-page-back' })
  await pressSwitch()
  await pressSwitch()
  assert.deepEqual(
    [title(), listed(view)],
    [null, ['show-actual-changes']],
    'closed by going back'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("shows the plugin's name only on the About page and as the sample project's: nowhere on the worktree's changes, a change's page or the component gallery", async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })
  await view.emit('workspace.changed', workspace('main'))
  /** How often the name is drawn, in any text, name or tooltip. */
  const names = () =>
    JSON.stringify(view.tree()).split('OpenSpec Logbook').length - 1
  assert.equal(names(), 1, 'over the sample changes, once')
  /** Checks that `shown`, which only one view draws, shows, and the name nowhere. */
  const nameless = (shown: string) => {
    assert.ok(view.find({ testId: shown }), shown)
    assert.equal(names(), 0, shown)
  }
  await pressDataSwitch(view)
  nameless('changes-row-show-actual-changes')
  await view.press({ testId: 'changes-open-show-actual-changes' })
  nameless('change-page-title')
  await openGallery(view)
  nameless('gallery')
  await pressAbout(view)
  assert.equal(names(), 1, 'on the About page, once')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("holds the header's buttons alone where there is no title, in the place they have beside one: until a worktree is named, and over the component gallery", async () => {
  const view = await mountOnWorktree(changesAnswer('add-view-switcher'))
  /** The header: the keys of what its title's box holds, how it and its two boxes are laid out, and its buttons. */
  const header = () => {
    const row = chainTo(view.tree(), isHeader)?.at(-1)
    const [title, buttons] = boxes(row?.children)
    return {
      title: boxes(title?.children).map((child) => child.key),
      layout: [row?.props, title?.props, buttons?.props],
      buttons: headerButtons(view),
    }
  }

  // Until Orca names the focused workspace.
  const alone = header()
  assert.deepEqual(
    [alone.title, alone.buttons],
    [[], ['refresh-slot', 'about-slot']]
  )
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton))
  assert.deepEqual(rootKeys(view), [
    'header',
    'tabs',
    'changes-dashboard',
    'active-body',
  ])

  // Beside a title, the same buttons in the same place.
  await view.emit('workspace.changed', workspace('main'))
  assert.deepEqual(header(), { ...alone, title: ['worktree-title'] })

  // The gallery has no title, and comes right under the header.
  await openGallery(view)
  assert.deepEqual(
    [header(), rootKeys(view)],
    [alone, ['header', 'gallery-body']]
  )
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('names the sample project over the sample changes, in the header above the tabs, focused worktree or not', async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })
  const titleRow = () =>
    view
      .findAll({ type: 'Text' })
      .find((text) => text.path.includes('/worktree-title/'))
  const marked = () => [
    titleRow()?.text,
    titleRow()?.props.size,
    titleRow()?.path.includes('/header/'),
    rootKeys(view),
  ]
  const rows = ['header', 'tabs', 'changes-dashboard', 'active-body']

  // The title row starts the header, with how many sample changes are active and archived under it, and
  // when they were loaded. No branch and no sync, as they are never read.
  assert.deepEqual(marked(), ['OpenSpec Logbook', 'md', true, rows])
  assert.equal(text(view, 'worktree-title-badge'), 'Workspace')
  assert.match(
    text(view, 'worktree-title-description') ?? '',
    new RegExp(
      `^${sampleChanges.length} active · ${sampleArchivedChanges.length} archived · loaded \\d{2}:\\d{2}$`
    )
  )
  // A focused worktree doesn't name the sample changes.
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.deepEqual(marked(), ['OpenSpec Logbook', 'md', true, rows])
  // Not on a change's page, which has the change's name for its title.
  await view.press({ testId: 'changes-open-add-data-worker' })
  assert.deepEqual(
    [titleRow(), pageTitle(view)],
    [undefined, 'add-data-worker Active']
  )
  await view.press({ testId: 'change-page-back' })

  // The worktree's changes: the worktree's name alone.
  await pressDataSwitch(view)
  assert.deepEqual(marked(), ['show-actual-changes', 'md', true, rows])
  assert.equal(view.find({ text: /OpenSpec Logbook/ }), null)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('notes when the sample changes were loaded under their title: as the panel shows, on Refresh and on a switch to them', async () => {
  await withHeartbeats(async (beat) => {
    const host = mockHost({
      requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
    })
    const view = await mountPanel({ host })
    await view.emit('workspace.changed', workspace('main'))
    const last = () =>
      text(view, 'worktree-title-description')?.split(' · ').at(-1)
    assert.equal(last(), 'loaded 12:00')
    // Time passing doesn't load them again: they never change.
    beat(90)
    await view.settled()
    assert.equal(last(), 'loaded 12:00')
    // Refresh does, though it reads nothing.
    await view.press({ role: 'button', label: 'Refresh' })
    await view.settled()
    assert.deepEqual(
      [last(), changeRequests(view.host).length],
      ['loaded 12:01', 0]
    )
    // The worktree's changes say when they were synced; switching back loads the sample ones again.
    beat(60)
    await pressDataSwitch(view)
    await view.settled()
    assert.equal(last(), 'synced 12:02')
    beat(60)
    await pressDataSwitch(view)
    await view.settled()
    assert.equal(last(), 'loaded 12:03')
    await done(view)
  })
})

test('reads the worktree\'s changes at once on a switch, with "Reading changes" in their place and no empty state until the answer', async () => {
  const answer = deferred<ChangesAnswer>()
  const host = mockHost({
    requests: { 'openspec.changes': () => answer.promise },
  })
  const view = await mountPanel({ host })
  const pressing = pressDataSwitch(view)
  await drawn()
  assert.deepEqual(
    [spinners(view), requests(view)],
    [['Reading changes'], ['openspec.changes']]
  )
  assert.ok(
    view.find({ type: 'Spinner' })?.path.includes('/active-body/'),
    'in the body, in place of the list'
  )
  assert.deepEqual(
    [listed(view), view.find({ type: 'EmptyState' })],
    [[], null]
  )
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'Refresh stays')
  // "Empty state on first show": a worktree without active changes.
  answer.resolve({ kind: 'changes', changes: [] })
  await pressing
  assert.deepEqual(spinners(view), [])
  assert.deepEqual(
    [
      view.find({ type: 'EmptyState' })?.props.title,
      view.find({ type: 'EmptyState' })?.props.description,
    ],
    ['No active changes', 'New changes will show up here.']
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('says in the empty state why there is nothing to read', async () => {
  const cases: [ChangesAnswer, string][] = [
    [{ kind: 'no-worktree' }, 'Open a worktree to see its changes.'],
    [{ kind: 'no-openspec' }, 'This worktree has no openspec folder.'],
    [{ kind: 'remote' }, "Changes in remote worktrees can't be read yet."],
    [{ kind: 'changes', changes: [] }, 'New changes will show up here.'],
  ]
  for (const [answer, reason] of cases) {
    const view = await mountOnWorktree(answer)
    assert.deepEqual(
      [view.find({ type: 'EmptyState' })?.props.description, spinners(view)],
      [reason, []],
      answer.kind
    )
    // There is an archive to go to only where the changes can be read.
    assert.equal(
      view.find({ testId: 'changes-empty-switch' }) !== null,
      answer.kind === 'changes',
      answer.kind
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
    if (answer.kind === 'changes') continue
    // The same on the Archived tab.
    const host = mockHost({
      requests: { 'openspec.changes': answer, 'openspec.archive': answer },
    })
    const on = await mountPanel({
      host,
      persisted: { plugin: { dataSource: 'worktree', shownTab: 'archived' } },
    })
    assert.deepEqual(
      [on.find({ type: 'EmptyState' })?.props.description, spinners(on)],
      [reason, []],
      `${answer.kind}, with the archive`
    )
    assert.equal(
      on.find({ testId: 'changes-empty-switch' }),
      null,
      `${answer.kind}, with the archive`
    )
    assert.deepEqual(on.errors, [])
    await on.unmount()
  }
})

test("reads the worktree's changes again from Refresh, with Refresh's spinner and the list in place", async () => {
  const answers = [
    changesAnswer('add-data-worker'),
    deferred<ChangesAnswer>(),
  ] as const
  let asked = 0
  const view = await mountOnWorktree(() =>
    asked++ === 0 ? answers[0] : answers[1].promise
  )
  assert.deepEqual(listed(view), ['add-data-worker'])
  const pressing = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  assert.deepEqual(
    [spinners(view), listed(view)],
    [['Refreshing'], ['add-data-worker']]
  )
  answers[1].resolve(changesAnswer('add-data-worker', 'update-readme'))
  await pressing
  assert.deepEqual(
    [spinners(view), listed(view), requests(view).length],
    [[], ['add-data-worker', 'update-readme'], 2]
  )
  assert.ok(
    view.find({ role: 'button', label: 'Refresh' }),
    'the button is back'
  )
  await view.unmount()
})

test('refreshes the sample changes without asking the worker', async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual([requests(view), listed(view)], [[], sampleTodo])
  await view.unmount()
})

// Read failures.

/** The warning that a read of the list shown failed, as [tone, title, the reason under the title], or null. */
function failure(view: TestPanel) {
  const callout = view.find({ testId: 'changes-error' })
  const reason = view
    .findAll({ type: 'Text' })
    .find((text) => text.path.includes('/changes-error/'))
  return callout
    ? [callout.props.tone, callout.props.title, reason?.text]
    : null
}

const denied = "EACCES: permission denied, scandir '/repo/openspec/changes'"

test('keeps the time of the last sync that worked while reads fail, and moves it with the next that works', async () => {
  await withHeartbeats(async (beat) => {
    let fail = false
    const view = await mountOnWorktree(() => {
      if (fail) throw hostError('action_failed', denied)
      return changesAnswer('add-data-worker')
    })
    await view.emit('workspace.changed', workspace('main'))
    const synced = () =>
      text(view, 'worktree-title-description')?.split(' · ').at(-1)
    assert.equal(synced(), 'synced 12:00')
    // A minute of heartbeats, every read failing.
    fail = true
    beat(60)
    await view.settled()
    assert.deepEqual(
      [synced(), failure(view)?.[1]],
      ['synced 12:00', "Couldn't read changes"]
    )
    fail = false
    await view.press({ role: 'button', label: 'Refresh' })
    assert.deepEqual([synced(), failure(view)], ['synced 12:01', null])
    await done(view)
  })
})

test('warns "Couldn\'t read changes" with the reason above the last changes when a read fails, until one works', async () => {
  let fail = false
  const view = await mountOnWorktree(() => {
    if (fail) throw hostError('action_failed', denied)
    return changesAnswer('add-data-worker')
  })
  assert.equal(failure(view), null)
  fail = true
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(failure(view), ['warning', "Couldn't read changes", denied])
  assert.deepEqual(
    listed(view),
    ['add-data-worker'],
    'the last changes still show'
  )
  const failed = chainTo(
    view.tree(),
    (element) => element.key === 'changes-failed'
  )?.at(-1)
  assert.deepEqual(
    (failed?.children ?? []).map((child) =>
      typeof child === 'object' && child !== null ? child.key : child
    ),
    ['changes-error', 'changes-list'],
    'above the list'
  )
  assert.ok(
    view.find({ testId: 'changes-error' })?.path.includes('/active-body/')
  )
  fail = false
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    [failure(view), listed(view)],
    [null, ['add-data-worker']],
    'the warning goes once a read works'
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows the warning alone when the first read fails', async () => {
  const view = await mountOnWorktree(() => {
    throw hostError('action_failed', denied)
  })
  assert.deepEqual(failure(view), ['warning', "Couldn't read changes", denied])
  assert.deepEqual(
    [listed(view), spinners(view), view.find({ type: 'EmptyState' })],
    [[], [], null]
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

// Following the focused worktree.

/** A worker whose answers to one request the test lets land one by one, in the order the panel asks. */
function answersInTurn<T = ChangesAnswer>() {
  const pending: ReturnType<typeof deferred<T>>[] = []
  return {
    answer: () => {
      const next = deferred<T>()
      pending.push(next)
      return next.promise
    },
    /** Lets the nth answer (from 0) land. */
    land: (n: number, answer: T) => pending[n]?.resolve(answer),
    /** Fails the nth request (from 0) for the reason given. */
    fail: (n: number, reason: string) =>
      pending[n]?.reject(hostError('action_failed', reason)),
  }
}

test('reads the newly focused worktree\'s changes at once, in place of the last one\'s page, with "Reading changes" until they land', async () => {
  const worker = answersInTurn()
  const mounting = mountOnWorktree(worker.answer)
  await drawn()
  worker.land(0, changesAnswer('show-actual-changes'))
  const view = await mounting
  // Orca first sends the context the panel opened on, already read.
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.deepEqual(requests(view).length, 1)
  await view.press({ testId: 'changes-open-show-actual-changes' })
  assert.ok(view.find({ testId: 'change-page-title' }))

  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  assert.equal(
    view.find({ testId: 'change-page-title' }),
    null,
    'no page left open in "main"'
  )
  assert.deepEqual(
    [spinners(view), listed(view), requests(view).length],
    [['Reading changes'], [], 2]
  )
  worker.land(1, changesAnswer('add-main-only'))
  await focusing
  assert.deepEqual(
    [spinners(view), listed(view)],
    [[], ['add-main-only']],
    'the changes of "main" only'
  )
  assert.equal(
    view
      .findAll({ type: 'Text' })
      .find((text) => text.path.includes('/worktree-title/'))?.text,
    'main'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('drops a read that lands after another worktree is focused', async () => {
  const worker = answersInTurn()
  const mounting = mountOnWorktree(worker.answer)
  await drawn()
  worker.land(0, changesAnswer('show-actual-changes'))
  const view = await mounting
  await view.emit('workspace.changed', workspace('show-actual-changes'))

  // A read of "show-actual-changes" is still running when Orca focuses "main".
  const refreshing = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  worker.land(2, changesAnswer('add-main-only'))
  await redrawn(view)
  assert.deepEqual(listed(view), ['add-main-only'])
  worker.land(1, changesAnswer('show-actual-changes', 'late-change'))
  await Promise.all([refreshing, focusing])
  assert.deepEqual(
    [listed(view), requests(view).length],
    [['add-main-only'], 3],
    'the late read changes nothing'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

/** The id Orca gives the worktree of `workspace(displayName)`, which the worker names in its answers. */
const idOf = (displayName: string) => workspace(displayName).context.workspaceId

test('drops an answer for the worktree Orca focused before the panel learned of it, keeping the choices', async () => {
  // "A read answered for the newly focused worktree": Orca posts the focus to the panel from a debounce,
  // so the worker can answer for "main" while the panel still follows "show-actual-changes".
  let answer: ChangesAnswer & ForWorkspace = {
    kind: 'changes',
    changes: [worker()],
    workspaceId: idOf('show-actual-changes'),
  }
  const view = await mountOnWorktree(() => answer)
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [],
    'collapsed in "show-actual-changes"'
  )
  await goBack(view)

  const theirs = answer
  answer = { ...changesAnswer('add-main-only'), workspaceId: idOf('main') }
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    listed(view),
    ['add-data-worker'],
    'the answer for "main" shows nothing'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.deepEqual(
    listed(view),
    ['add-main-only'],
    'read once the panel learns of the focus'
  )

  answer = theirs
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [], 'still collapsed')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('drops an archive answered for the worktree Orca focused before the panel learned of it', async () => {
  // "The archive answered for the newly focused worktree".
  let readFor = 'show-actual-changes'
  const theirs = () => readFor === 'show-actual-changes'
  const view = await mountWithArchive(
    () => ({
      ...changesAnswer(theirs() ? 'show-actual-changes' : 'add-main-only'),
      workspaceId: idOf(readFor),
    }),
    () => ({
      ...archiveAnswer([
        theirs() ? '2026-12-16-add-notes' : '2026-12-15-main-archived',
      ]),
      workspaceId: idOf(readFor),
    })
  )
  await view.settled()
  assert.deepEqual(bodyLines(view), ['archive/2026-12-16-add-notes'])
  readFor = 'main'
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    bodyLines(view),
    ['archive/2026-12-16-add-notes'],
    'the archive of "main" shows nothing'
  )
  await showTab(view, 'active')
  assert.deepEqual(
    listed(view),
    ['show-actual-changes'],
    'nor do its active changes'
  )
  await showTab(view, 'archived')
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.deepEqual(
    bodyLines(view),
    ['archive/2026-12-15-main-archived'],
    'read once the panel learns of the focus'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('keeps the changes over an answer that no worktree is focused, until the panel learns of it', async () => {
  // "No worktree focused any more".
  let focused: string | null = 'show-actual-changes'
  const view = await mountOnWorktree(() =>
    focused
      ? { ...changesAnswer(focused), workspaceId: idOf(focused) }
      : { kind: 'no-worktree' as const, workspaceId: null }
  )
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  focused = null
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    [listed(view), view.find({ type: 'EmptyState' })],
    [['show-actual-changes'], null]
  )
  await view.emit('workspace.changed', { context: null })
  assert.deepEqual(
    [listed(view), view.find({ type: 'EmptyState' })?.props.description],
    [[], 'Open a worktree to see its changes.']
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps a read's warning over an answer for another worktree, and the next read five heartbeats after it", async () => {
  await withHeartbeats(async (beat) => {
    let readFor: string | 'fail' = 'show-actual-changes'
    const view = await mountOnWorktree(() => {
      if (readFor === 'fail') throw hostError('action_failed', denied)
      return {
        ...changesAnswer('show-actual-changes'),
        workspaceId: idOf(readFor),
      }
    })
    await view.emit('workspace.changed', workspace('show-actual-changes'))
    readFor = 'fail'
    await view.press({ role: 'button', label: 'Refresh' })
    assert.deepEqual(failure(view), [
      'warning',
      "Couldn't read changes",
      denied,
    ])
    readFor = 'main'
    beat(5)
    await view.settled()
    assert.equal(requests(view).length, 3, 'the heartbeat read')
    assert.deepEqual(
      failure(view),
      ['warning', "Couldn't read changes", denied],
      'the warning stays'
    )
    assert.deepEqual(listed(view), ['show-actual-changes'])
    beat(4)
    await view.settled()
    assert.equal(
      requests(view).length,
      3,
      'counted as finished: no read four heartbeats after it'
    )
    readFor = 'show-actual-changes'
    beat()
    await view.settled()
    assert.deepEqual(
      [requests(view).length, failure(view)],
      [4, null],
      'the fifth reads, and its answer lands'
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test("keeps answers that name a workspace while it can't tell which one it follows", async () => {
  let names = 'add-data-worker'
  const view = await mountOnWorktree(() => ({
    ...changesAnswer(names),
    workspaceId: idOf('elsewhere'),
  }))
  assert.deepEqual(
    listed(view),
    ['add-data-worker'],
    "before Orca's first context"
  )
  await view.emit('workspace.changed', {
    context: { branch: 'aleksei/old', displayName: 'old', terminals: [] },
  })
  await view.settled()
  names = 'update-readme'
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    listed(view),
    ['update-readme'],
    'for a context without an id'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps each worktree's choices apart, by its id, and the sample changes' apart from them", async () => {
  // Both worktrees hold "add-data-worker", whose current group is the second.
  const view = await mountOnWorktree({ kind: 'changes', changes: [worker()] })
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [],
    'collapsed in "main"'
  )

  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [2],
    'open in the other, as the current group'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [],
    'collapsed again in "main", whose page shows again'
  )
  await goBack(view)

  // The sample changes' choices are their own: hiding the sample "add-data-worker"'s details leaves the
  // worktree's change of that name, its current change, showing them.
  await pressDataSwitch(view)
  assert.equal(detailsShown(view, 'add-data-worker'), true)
  await pressDetails(view, 'add-data-worker')
  assert.equal(detailsShown(view, 'add-data-worker'), false)
  await pressDataSwitch(view)
  await view.settled()
  assert.equal(detailsShown(view, 'add-data-worker'), true, "the worktree's")
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [],
    'with its group as the person left it'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps each worktree's view of a change apart", async () => {
  // "Two worktrees", in "Remembered view": both hold "add-data-worker".
  const view = await mountOnWorktree({ kind: 'changes', changes: [worker()] })
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  await pressEntry(view, 'add-data-worker', 'artifacts')
  await pressArtifact(view, 'add-data-worker', 'design')
  assert.equal(
    text(view, 'change-page-view-add-data-worker'),
    'Reading the design…'
  )
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    [
      text(view, 'change-page-view-add-data-worker'),
      openGroups(view, 'add-data-worker'),
    ],
    [undefined, [2]],
    'Tasks in the other'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.equal(
    text(view, 'change-page-view-add-data-worker'),
    'Reading the design…',
    'Design again in "main"'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

/** A host whose worker answers with the active change "show-actual-changes" and one archived change. */
const withArchive = () =>
  mockHost({
    requests: {
      'openspec.changes': changesAnswer('show-actual-changes'),
      'openspec.archive': archiveAnswer(['2026-12-17-load-changes']),
    },
  })

/** Unmounts the panel and mounts it again with what it persisted, on a new host, as after a restart. */
async function restart(view: TestPanel): Promise<TestPanel> {
  const { plugin } = view.persisted
  await view.unmount()
  return mountPanel({ host: withArchive(), persisted: { plugin } })
}

test("reopens a worktree's change page after a restart, with that worktree focused or once it is", async () => {
  const key = 'archive/2026-12-17-load-changes'
  let view = await mountOnWorktree(changesAnswer(), { host: withArchive() })
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  await showTab(view, 'archived')
  await view.settled()
  await openPage(view, key)
  assert.equal(pageTitle(view), 'load-changes Archived')

  // The same worktree focused: the page shows again once Orca names it.
  view = await restart(view)
  assert.equal(
    view.find({ testId: 'change-page-title' }),
    null,
    'no worktree known yet'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.equal(pageTitle(view), 'load-changes Archived')

  // Another worktree focused: its Changes view, and focusing "main" later brings the page back.
  view = await restart(view)
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  assert.equal(view.find({ testId: 'change-page-title' }), null)
  assert.equal(
    view.find({ testId: 'tab-active' })?.props.current,
    true,
    'the Changes view, on Active: no tab chosen there'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.equal(
    pageTitle(view),
    'load-changes Archived',
    'the page left open there'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps each worktree's page through focus changes, until the person goes back", async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
  const title = () => pageTitle(view)
  const focus = async (name: string) => {
    await view.emit('workspace.changed', workspace(name))
    await view.settled()
  }
  await focus('main')
  await openPage(view, 'show-actual-changes')
  await focus('show-actual-changes')
  assert.deepEqual(
    [title(), listed(view)],
    [null, ['show-actual-changes']],
    'its Changes view: no page left open there'
  )
  await focus('main')
  assert.equal(
    title(),
    'show-actual-changes Active',
    'the page left open in "main"'
  )
  await view.press({ testId: 'change-page-back' })
  await focus('show-actual-changes')
  await focus('main')
  assert.equal(title(), null, 'closed by going back')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('keeps a page opened before Orca named the worktree once it does', async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
  await view.settled()
  await openPage(view, 'show-actual-changes')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(pageTitle(view), 'show-actual-changes Active')
  const { memory } = view.persisted.plugin as { memory: PanelMemory }
  assert.equal(
    memory.scopes['worktree:workspace-aleksei/main']?.page,
    'show-actual-changes'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('ignores a context whose terminals alone changed', async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.press({ testId: 'changes-open-show-actual-changes' })
  const { context } = workspace('show-actual-changes')
  await view.emit('workspace.changed', {
    context: { ...context, terminals: [{ id: 'terminal-1', title: 'zsh' }] },
  })
  assert.deepEqual(
    [requests(view).length, pageTitle(view)],
    [1, 'show-actual-changes Active']
  )
  await view.unmount()
})

test('leaves the sample changes and their open page as they are when another worktree is focused', async () => {
  const host = mockHost({
    requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
  })
  const view = await mountPanel({ host })
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.press({ testId: 'changes-open-add-data-worker' })
  await view.emit('workspace.changed', workspace('main'))
  assert.deepEqual(
    [pageTitle(view), requests(view)],
    ['add-data-worker Active', []]
  )
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(listed(view), sampleTodo)
  await view.unmount()
})

test("reads the worktree's changes when Orca no longer focuses any, and says to open one", async () => {
  let focused: string | null = 'show-actual-changes'
  const view = await mountOnWorktree(() =>
    focused ? changesAnswer(focused) : { kind: 'no-worktree' }
  )
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  focused = null
  await view.emit('workspace.changed', { context: null })
  assert.deepEqual(
    [
      listed(view),
      view.find({ type: 'EmptyState' })?.props.description,
      view.find({ testId: 'worktree-title' }),
    ],
    [[], 'Open a worktree to see its changes.', null]
  )
  await view.unmount()
})

// The worktree's archived changes, read while the Archived tab shows.

/** The worker's answer listing archived changes in folders of the given names, with `older` left out. */
function archiveAnswer(names: string[], older = 0): ArchiveAnswer {
  return {
    kind: 'changes',
    changes: names.map((name) => ({ ...summary(name, 2, 2), archived: true })),
    older,
  }
}

type Tab = 'active' | 'archived' | 'specs'
const showTab = (view: TestPanel, tab: Tab) =>
  view.press({ testId: `tab-${tab}` })

/**
 * Mounts the panel as `mountOnWorktree` does, on the Archived tab or the one given, with the worker's
 * answer for the archive. Orca then names the focused worktree, "show-actual-changes", so that naming
 * another one later switches to it.
 */
async function mountWithArchive(
  changes: MockRequests['openspec.changes'],
  archive: MockRequests['openspec.archive'],
  { tab = 'archived', ...options }: MountOptions & { tab?: Tab } = {}
): Promise<TestPanel> {
  const host = mockHost({
    requests: { 'openspec.changes': changes, 'openspec.archive': archive },
  })
  const view = await mountPanel({
    ...options,
    host,
    persisted: {
      plugin: {
        dataSource: 'worktree',
        shownTab: tab,
        ...scopeMemory(
          { tab },
          'worktree:workspace-aleksei/show-actual-changes',
          'worktree:workspace-aleksei/main'
        ),
      },
    },
  })
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  return view
}

/**
 * What the tab that shows has in its body, from top to bottom: each change by its key, and a spinner,
 * a warning, an empty state or the line about older archived changes by its words.
 */
function bodyLines(view: TestPanel): string[] {
  const lines = (node: Drawn): string[] => {
    if (node === null || typeof node === 'string') return []
    const { key = '', type, props, children = [] } = node
    if (key.startsWith('changes-row-'))
      return [key.slice('changes-row-'.length)]
    if (key === 'changes-older') return [view.find({ testId: key })?.text ?? '']
    if (type === 'Spinner') return [String(props?.label)]
    if (type === 'Callout') return [String(props?.title)]
    if (type === 'EmptyState') return [String(props?.description)]
    return children.flatMap(lines)
  }
  const isBody: Matcher = ({ key = '' }) =>
    ['active-body', 'archived-body', 'specs-body'].includes(key)
  return lines(chainTo(view.tree(), isBody)?.at(-1) ?? null)
}

test('counts the archived changes under the title once the archive is read, with the older ones the worker left out', async () => {
  const view = await mountWithArchive(
    changesAnswer('add-data-worker'),
    archiveAnswer(['2026-12-17-tidy-up', '2026-12-16-add-notes'], 23),
    { tab: 'active' }
  )
  const facts = () => text(view, 'worktree-title-description') ?? ''
  assert.match(
    facts(),
    /^Branch aleksei\/show-actual-changes · 1 active · synced \d{2}:\d{2}$/,
    'no archive count yet'
  )
  await showTab(view, 'archived')
  await view.settled()
  assert.match(
    facts(),
    /^Branch aleksei\/show-actual-changes · 1 active · 25 archived · synced \d{2}:\d{2}$/
  )
  await done(view)
})

test('reads the archived changes at once from a press on "Archived", with "Reading archived changes" in place of the active ones until the answer', async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const active = ['add-data-worker', 'update-readme']
  const view = await mountWithArchive(
    changesAnswer(...active),
    archive.answer,
    { tab: 'active' }
  )
  assert.deepEqual(
    [bodyLines(view), requests(view)],
    [active, ['openspec.changes']],
    'not read while the active ones show'
  )
  const pressing = showTab(view, 'archived')
  await drawn()
  assert.deepEqual(bodyLines(view), ['Reading archived changes'])
  assert.deepEqual(
    requests(view),
    ['openspec.changes', 'openspec.archive'],
    'the active ones are not read again'
  )
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up', '2026-12-16-add-notes']))
  await pressing
  const archived = [
    'archive/2026-12-17-tidy-up',
    'archive/2026-12-16-add-notes',
  ]
  assert.deepEqual(bodyLines(view), archived)
  await showTab(view, 'archived')
  assert.equal(
    requests(view).length,
    2,
    'a press on the tab that shows does nothing'
  )

  // Back to it from another tab: those of the last read show at once, while they are read again.
  await showTab(view, 'active')
  assert.deepEqual(
    [bodyLines(view), requests(view).length],
    [active, 2],
    'switching back reads nothing'
  )
  const again = showTab(view, 'archived')
  await drawn()
  assert.deepEqual(
    [bodyLines(view), requests(view).slice(2)],
    [archived, ['openspec.archive']]
  )
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up']))
  await again
  assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows the archive's busy indicator in the empty state's place, but not where there is nothing to read", async () => {
  const cases: [ChangesAnswer, string, string][] = [
    [
      changesAnswer(),
      'New changes will show up here.',
      'Reading archived changes',
    ],
    [
      { kind: 'no-openspec' },
      'This worktree has no openspec folder.',
      'This worktree has no openspec folder.',
    ],
  ]
  for (const [answer, before, meanwhile] of cases) {
    const archive = answersInTurn<ArchiveAnswer>()
    const view = await mountWithArchive(answer, archive.answer, {
      tab: 'active',
    })
    assert.deepEqual(bodyLines(view), [before])
    const pressing = showTab(view, 'archived')
    await drawn()
    assert.deepEqual(bodyLines(view), [meanwhile])
    archive.land(0, answer.kind === 'changes' ? archiveAnswer([]) : answer)
    await pressing
    assert.deepEqual(bodyLines(view), [
      answer.kind === 'changes'
        ? 'Changes you archive will show up here.'
        : before,
    ])
    assert.deepEqual(view.errors, [])
    await view.unmount()
  }
})

/** The dashboard under the tabs, from its number of changes on, or null without one. */
const dashboard = (view: TestPanel) =>
  view
    .find({ testId: 'changes-dashboard' })
    ?.text.replace(/^.*?(?=Changes)/, '') ?? null

test("sums up a worktree's list under the tabs once a read of it works", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({
    requests: {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    },
  })
  const view = await mountPanel({ host })
  /** Presses what asks the worker, then lets it answer, and gives the dashboard before and after the answer. */
  const around = async (press: () => Promise<unknown>, answer: () => void) => {
    const pressing = press()
    await drawn()
    const before = dashboard(view)
    answer()
    await pressing
    return [before, dashboard(view)]
  }
  const refreshPanel = () => view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    await around(
      () => pressDataSwitch(view),
      () => changes.fail(0, denied)
    ),
    [null, null],
    'a first read that fails'
  )
  const two = 'Changes 0/2 +2 Tasks 2/4 +2'
  assert.deepEqual(
    await around(refreshPanel, () =>
      changes.land(1, changesAnswer('add-data-worker', 'update-readme'))
    ),
    [null, two]
  )
  // The last numbers stay while a read runs, and when it fails, as the list under them does.
  assert.deepEqual(await around(refreshPanel, () => changes.fail(2, denied)), [
    two,
    two,
  ])
  // The archive goes by its own read. Its dashboard counts the listed changes only: the worker doesn't read
  // those it leaves out, so whether they are done is unknown.
  const three = archiveAnswer(
    ['2026-12-17-tidy-up', '2026-12-16-add-notes', '2026-12-15-try-it'],
    12
  )
  assert.deepEqual(
    await around(
      () => showTab(view, 'archived'),
      () => archive.land(0, three)
    ),
    [null, 'Changes 3 Tasks 6']
  )
  await showTab(view, 'specs')
  assert.equal(dashboard(view), null, 'nothing reads the specs')
  await showTab(view, 'active')
  assert.equal(dashboard(view), two)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows no dashboard on any tab where there is nothing to read changes from', async () => {
  for (const kind of ['no-worktree', 'no-openspec', 'remote'] as const) {
    const archive = answersInTurn<ArchiveAnswer>()
    const view = await mountWithArchive({ kind }, archive.answer, {
      tab: 'active',
    })
    const shown = [dashboard(view)]
    const pressing = showTab(view, 'archived')
    await drawn()
    shown.push(dashboard(view))
    archive.land(0, { kind })
    await pressing
    shown.push(dashboard(view))
    await showTab(view, 'specs')
    shown.push(dashboard(view))
    assert.deepEqual(
      shown,
      [null, null, null, null],
      `${kind}: active, archived before and after its answer, specs`
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
  }
})

test("goes from the empty state to the worktree's archive, read at once, and back from an empty one, keeping the choice", async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const view = await mountWithArchive(changesAnswer(), archive.answer, {
    tab: 'active',
  })
  const go = () => view.press({ testId: 'changes-empty-switch' })
  const going = go()
  await drawn()
  assert.deepEqual(
    [bodyLines(view), requests(view)],
    [['Reading archived changes'], ['openspec.changes', 'openspec.archive']]
  )
  archive.land(0, archiveAnswer([]))
  await going
  assert.deepEqual(
    [bodyLines(view), view.persisted.plugin.shownTab],
    [['Changes you archive will show up here.'], 'archived']
  )
  await go()
  assert.deepEqual(
    [bodyLines(view), view.persisted.plugin.shownTab],
    [['New changes will show up here.'], 'active']
  )
  assert.equal(requests(view).length, 2, 'going back reads nothing')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('reads both at once when the panel opens on the archived changes, and counts the older changes the worker left out', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({
    requests: {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    },
  })
  // Mounting waits for both answers. The next test looks at the panel between them.
  const mounting = mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree', shownTab: 'archived' } },
  })
  await drawn()
  assert.equal(changeRequests(host).length, 2)
  changes.land(0, changesAnswer('add-data-worker'))
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up'], 12))
  const view = await mounting
  assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive'])
  assert.deepEqual(bodyLines(view), [
    'archive/2026-12-17-tidy-up',
    "12 older archived changes aren't shown.",
  ])
  // The active ones were read too, so they show at once. The tabs don't wait for the worktree's name.
  await showTab(view, 'active')
  assert.deepEqual(
    [bodyLines(view), requests(view).length],
    [['add-data-worker'], 2]
  )
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows the worktree's archived changes in place of the sample ones after a switch, as soon as they are read themselves", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({
    requests: {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    },
  })
  const view = await mountPanel({
    host,
    persisted: {
      plugin: {
        shownTab: 'archived',
        ...scopeMemory({ tab: 'archived' }, 'sample'),
      },
    },
  })
  const samples = sampleArchivedChanges.map(changeKey)
  assert.deepEqual(
    [bodyLines(view), requests(view)],
    [samples, []],
    'nothing read for the sample changes'
  )

  // The archive's answer first: its changes don't wait for the active ones.
  const switching = pressDataSwitch(view)
  await drawn()
  assert.deepEqual(
    [bodyLines(view), requests(view)],
    [['Reading archived changes'], ['openspec.changes', 'openspec.archive']]
  )
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])
  changes.land(0, changesAnswer('add-data-worker'))
  await switching
  assert.deepEqual(
    bodyLines(view),
    ['archive/2026-12-17-tidy-up'],
    'nor do those join them'
  )

  // The sample changes again, then the worktree's with the active changes' answer first: it says
  // nothing about the archive, which starts over too.
  await pressDataSwitch(view)
  assert.deepEqual([bodyLines(view), requests(view).length], [samples, 2])
  const back = pressDataSwitch(view)
  await drawn()
  changes.land(1, changesAnswer('add-data-worker'))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['Reading archived changes'])
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up']))
  await back
  assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows the newly focused worktree's archived changes, dropping a read of the last one's that lands late", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const mounting = mountWithArchive(changes.answer, archive.answer)
  await drawn()
  changes.land(0, changesAnswer('show-actual-changes'))
  archive.land(0, archiveAnswer(['2026-12-16-add-notes']))
  const view = await mounting
  assert.deepEqual(bodyLines(view), ['archive/2026-12-16-add-notes'])

  // A read of its archive is still running when Orca focuses "main".
  await showTab(view, 'active')
  const pressing = showTab(view, 'archived')
  await drawn()
  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  assert.deepEqual(requests(view).slice(3), [
    'openspec.changes',
    'openspec.archive',
  ])
  assert.deepEqual(
    bodyLines(view),
    ['Reading archived changes'],
    'nothing left of the last archive'
  )
  changes.land(1, changesAnswer('add-main-only'))
  archive.land(1, archiveAnswer(['2026-12-17-late', '2026-12-16-add-notes']))
  await redrawn(view)
  assert.deepEqual(
    bodyLines(view),
    ['Reading archived changes'],
    'the late read changes nothing'
  )
  archive.land(2, archiveAnswer(['2026-12-15-main-archived']))
  await Promise.all([pressing, focusing])
  assert.deepEqual(bodyLines(view), ['archive/2026-12-15-main-archived'])
  await showTab(view, 'active')
  assert.deepEqual(
    bodyLines(view),
    ['add-main-only'],
    'its active ones, read with them'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('drops late reads also when no new ones follow them', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const mounting = mountWithArchive(changes.answer, archive.answer, {
    tab: 'active',
  })
  await drawn()
  changes.land(0, changesAnswer('show-actual-changes'))
  const view = await mounting
  // The archive is being read, but the active changes show again when Orca focuses "main", so that
  // one's archive isn't read yet.
  const pressing = showTab(view, 'archived')
  await drawn()
  const hiding = showTab(view, 'active')
  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  changes.land(1, changesAnswer('add-main-only'))
  archive.land(0, archiveAnswer(['2026-12-17-late']))
  await Promise.all([pressing, hiding, focusing])
  const again = showTab(view, 'archived')
  await drawn()
  assert.deepEqual(
    bodyLines(view),
    ['Reading archived changes'],
    'nothing of the last archive'
  )
  archive.land(1, archiveAnswer(['2026-12-15-main-archived']))
  await again

  // Both lists are being read again when the person switches to the sample changes.
  const reloading = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  const switching = pressDataSwitch(view)
  await drawn()
  changes.land(2, changesAnswer('late-change'))
  archive.land(2, archiveAnswer(['2026-12-17-late']))
  await Promise.all([reloading, switching])
  // On Active, as no tab was chosen for them.
  assert.deepEqual(bodyLines(view), sampleTodo)
  await showTab(view, 'archived')
  assert.deepEqual(bodyLines(view), sampleArchivedChanges.map(changeKey))
  assert.equal(requests(view).length, 6, 'and nothing was read for them')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('reads the archived changes again from Refresh too, whose spinner stays until both reads finish', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const mounting = mountWithArchive(changes.answer, archive.answer)
  await drawn()
  changes.land(0, changesAnswer('add-data-worker'))
  archive.land(0, archiveAnswer(['2026-12-16-add-notes']))
  const view = await mounting
  const rows = ['archive/2026-12-16-add-notes']
  // On the first press the active changes' read finishes first, on the second the archive's.
  for (const n of [1, 2]) {
    const pressing = view.press({ role: 'button', label: 'Refresh' })
    await drawn()
    assert.deepEqual(requests(view).slice(2 * n), [
      'openspec.changes',
      'openspec.archive',
    ])
    assert.deepEqual(
      [bodyLines(view), spinners(view)],
      [rows, ['Refreshing']],
      'the rows stay in place'
    )
    const finish = [
      () => changes.land(n, changesAnswer('add-data-worker')),
      () => archive.land(n, archiveAnswer(['2026-12-16-add-notes'])),
    ]
    const [first, last] = n === 1 ? finish : finish.reverse()
    first()
    await redrawn(view)
    assert.deepEqual(spinners(view), ['Refreshing'], 'one read still runs')
    last()
    await pressing
    assert.deepEqual([bodyLines(view), spinners(view)], [rows, []])
    assert.ok(
      view.find({ role: 'button', label: 'Refresh' }),
      'the button is back'
    )
  }
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

const archiveDenied =
  "EACCES: permission denied, scandir '/repo/openspec/changes/archive'"

test('warns "Couldn\'t read archived changes" with the reason over the archived changes alone when a read of them fails, until one works', async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const view = await mountWithArchive(
    changesAnswer('add-data-worker'),
    archive.answer,
    { tab: 'active' }
  )
  // "A failed first read": the warning takes the busy indicator's place.
  const first = showTab(view, 'archived')
  await drawn()
  assert.deepEqual(bodyLines(view), ['Reading archived changes'])
  archive.fail(0, archiveDenied)
  await first
  assert.deepEqual(bodyLines(view), ["Couldn't read archived changes"])
  assert.deepEqual(failure(view), [
    'warning',
    "Couldn't read archived changes",
    archiveDenied,
  ])

  // The active changes show without it.
  await showTab(view, 'active')
  assert.deepEqual(
    [bodyLines(view), failure(view)],
    [['add-data-worker'], null]
  )

  // "A read that works again": the warning stays until then.
  const second = showTab(view, 'archived')
  await drawn()
  assert.deepEqual(bodyLines(view), ["Couldn't read archived changes"])
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up'], 3))
  await second
  const archived = [
    'archive/2026-12-17-tidy-up',
    "3 older archived changes aren't shown.",
  ]
  assert.deepEqual(bodyLines(view), archived)

  // "A failed read": above what the last read that worked found.
  await showTab(view, 'active')
  const third = showTab(view, 'archived')
  await drawn()
  archive.fail(2, archiveDenied)
  await third
  assert.deepEqual(bodyLines(view), [
    "Couldn't read archived changes",
    ...archived,
  ])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('warns "Couldn\'t read changes" over the active changes alone, not over the archived ones', async () => {
  let fail = false
  const view = await mountWithArchive(
    () => {
      if (fail) throw hostError('action_failed', denied)
      return changesAnswer('add-data-worker')
    },
    archiveAnswer(['2026-12-17-tidy-up'])
  )
  fail = true
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(
    [bodyLines(view), failure(view)],
    [['archive/2026-12-17-tidy-up'], null]
  )
  await showTab(view, 'active')
  assert.deepEqual(bodyLines(view), [
    "Couldn't read changes",
    'add-data-worker',
  ])
  assert.deepEqual(failure(view), ['warning', "Couldn't read changes", denied])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('shows what it knows of the archive alone when the first read of the active changes fails', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({
    requests: {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    },
  })
  const view = await mountPanel({
    host,
    persisted: {
      plugin: {
        shownTab: 'archived',
        ...scopeMemory({ tab: 'archived' }, 'sample'),
      },
    },
  })
  // Each case switches to the worktree's changes, whose first reads start over, and back.
  const cases: [(n: number) => void, string][] = [
    [(n) => archive.fail(n, archiveDenied), "Couldn't read archived changes"],
    [
      (n) => archive.land(n, archiveAnswer(['2026-12-17-tidy-up'])),
      'archive/2026-12-17-tidy-up',
    ],
    [
      (n) => archive.land(n, archiveAnswer([])),
      'Changes you archive will show up here.',
    ],
  ]
  for (const [n, [answer, shown]] of cases.entries()) {
    const switching = pressDataSwitch(view)
    await drawn()
    changes.fail(n, denied)
    await redrawn(view)
    assert.deepEqual(bodyLines(view), ['Reading archived changes'])
    answer(n)
    await switching
    assert.deepEqual(bodyLines(view), [shown])
    await pressDataSwitch(view)
  }
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

// The heartbeat: Node's fake timers stand in for the panel's `setInterval`.

test("reads the worktree's changes again five heartbeats after the last read, with no busy indicator", async () => {
  await withHeartbeats(async (beat) => {
    const later = deferred<ChangesAnswer>()
    let asked = 0
    const view = await mountOnWorktree(() =>
      asked++ === 0
        ? { kind: 'changes', changes: [summary('add-data-worker', 2, 11)] }
        : later.promise
    )
    const row = () => view.find({ testId: 'changes-row-add-data-worker' })?.text
    assert.deepEqual(
      [row(), requests(view).length],
      ['add-data-worker 2/11', 1]
    )
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 1, 'not before five heartbeats')
    // An agent checks a task, and the fifth heartbeat reads the change again.
    beat()
    await drawn()
    assert.equal(requests(view).length, 2)
    assert.deepEqual(
      [spinners(view), row()],
      [[], 'add-data-worker 2/11'],
      'no spinner, and the list stays'
    )
    assert.ok(view.find({ role: 'button', label: 'Refresh' }))
    beat(10)
    assert.equal(requests(view).length, 2, 'never while a read runs')
    later.resolve({
      kind: 'changes',
      changes: [summary('add-data-worker', 3, 11)],
    })
    await view.settled()
    assert.equal(row(), 'add-data-worker 3/11')
    // Counted from when that read finished.
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 2)
    beat()
    await view.settled()
    assert.equal(requests(view).length, 3)
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test("draws nothing as a heartbeat's read starts, and once when its answer lands", async () => {
  await withHeartbeats(async (beat) => {
    const later = deferred<ChangesAnswer>()
    let asked = 0
    const host = mockHost({
      requests: {
        'openspec.changes': () =>
          asked++ === 0 ? changesAnswer('add-data-worker') : later.promise,
      },
    })
    const { view, draws } = await mountCounting({
      host,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    assert.deepEqual(
      [listed(view), requests(view).length],
      [['add-data-worker'], 1]
    )
    assert.ok(draws() > 0, 'it drew as it opened')
    // The harness draws what is due only while something waits for the panel, as `redrawn` does.
    beat(4)
    await redrawn(view)
    assert.deepEqual(
      [requests(view).length, draws()],
      [1, 0],
      'nothing between the reads'
    )
    beat()
    await redrawn(view)
    assert.deepEqual(
      [requests(view).length, draws()],
      [2, 0],
      'the read runs, and nothing drew'
    )
    beat(10)
    await redrawn(view)
    assert.deepEqual(
      [requests(view).length, draws()],
      [2, 0],
      'nor while it runs'
    )
    later.resolve(changesAnswer('add-data-worker', 'update-readme'))
    await view.settled()
    assert.deepEqual(
      [listed(view), draws()],
      [['add-data-worker', 'update-readme'], 1],
      'its answer draws once'
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('counts the five heartbeats from the last read to finish, one that Refresh started too', async () => {
  await withHeartbeats(async (beat) => {
    const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
    beat(3)
    await view.settled()
    await view.press({ role: 'button', label: 'Refresh' })
    assert.equal(requests(view).length, 2)
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 2, 'not two heartbeats after the press')
    beat()
    await view.settled()
    assert.equal(requests(view).length, 3)
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('reads nothing while the panel is hidden, and within a heartbeat of it showing again', async () => {
  await withHeartbeats(async (beat) => {
    const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
    assert.equal(requests(view).length, 1)
    await view.setVisible(false)
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 1, 'nothing while hidden')
    await view.setVisible(true)
    assert.equal(requests(view).length, 1)
    beat()
    await view.settled()
    assert.equal(
      requests(view).length,
      2,
      'on the first heartbeat after it shows'
    )
    await view.unmount()
  })
})

test('opens hidden on the worktree\'s changes with "Reading changes", and reads them once it shows', async () => {
  await withHeartbeats(async (beat) => {
    const view = await mountOnWorktree(changesAnswer('show-actual-changes'), {
      visible: false,
    })
    assert.deepEqual(
      [spinners(view), requests(view)],
      [['Reading changes'], []]
    )
    beat(3)
    await view.settled()
    assert.deepEqual(requests(view), [])
    await view.setVisible(true)
    beat()
    await view.settled()
    assert.deepEqual(
      [spinners(view), listed(view), requests(view).length],
      [[], ['show-actual-changes'], 1]
    )
    await view.unmount()
  })
})

test('reads nothing from the worktree while the sample changes show', async () => {
  await withHeartbeats(async (beat) => {
    const host = mockHost({
      requests: { 'openspec.changes': changesAnswer('show-actual-changes') },
    })
    const view = await mountPanel({ host })
    beat(12)
    await view.settled()
    assert.deepEqual(requests(view), [])
    // Nor after a switch to the worktree's changes and back.
    await pressDataSwitch(view)
    await pressDataSwitch(view)
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 1)
    // Nor with the archived ones showing, on Refresh either.
    await showTab(view, 'archived')
    await view.press({ role: 'button', label: 'Refresh' })
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 1)
    assert.deepEqual(bodyLines(view), sampleArchivedChanges.map(changeKey))
    await view.unmount()
  })
})

test('reads the archived changes with the active ones every five heartbeats while they show, with no busy indicator', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const mounting = mountWithArchive(changes.answer, archive.answer)
    await drawn()
    changes.land(0, changesAnswer('tidy-up', 'update-readme'))
    archive.land(0, archiveAnswer(['2026-12-17-add-notes']))
    const view = await mounting
    const before = ['archive/2026-12-17-add-notes']
    assert.deepEqual([bodyLines(view), requests(view).length], [before, 2])
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 2, 'not before five heartbeats')
    // "A change archived while the panel shows": the fifth heartbeat reads both, with the rows in place.
    beat()
    await drawn()
    assert.deepEqual(requests(view).slice(2), [
      'openspec.changes',
      'openspec.archive',
    ])
    assert.deepEqual([bodyLines(view), spinners(view)], [before, []])
    changes.land(1, changesAnswer('update-readme'))
    archive.land(
      1,
      archiveAnswer(['2026-12-18-tidy-up', '2026-12-17-add-notes'])
    )
    await view.settled()
    assert.deepEqual(bodyLines(view), [
      'archive/2026-12-18-tidy-up',
      'archive/2026-12-17-add-notes',
    ])

    // It is gone from the active ones, which were read too. While those show, it reads them only.
    await showTab(view, 'active')
    assert.deepEqual(
      [bodyLines(view), requests(view).length],
      [['update-readme'], 4]
    )
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(4), ['openspec.changes'])
    changes.land(2, changesAnswer('update-readme'))
    await view.settled()
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('reads the active changes alone while the specs show, which no read changes, so either list is current on a press', async () => {
  await withHeartbeats(async (beat) => {
    let checked = 0
    const view = await mountWithArchive(
      () => ({
        kind: 'changes',
        changes: [summary('add-data-worker', checked++, 11)],
      }),
      archiveAnswer(['2026-12-17-tidy-up']),
      { tab: 'specs' }
    )
    const placeholder = ['Specs will show up here.']
    assert.deepEqual(
      [bodyLines(view), requests(view)],
      [placeholder, ['openspec.changes']],
      'as the panel opens'
    )
    await view.press({ role: 'button', label: 'Refresh' })
    beat(5)
    await view.settled()
    assert.deepEqual(
      [bodyLines(view), requests(view).slice(1)],
      [placeholder, ['openspec.changes', 'openspec.changes']]
    )
    await showTab(view, 'active')
    assert.equal(
      view.find({ testId: 'changes-row-add-data-worker' })?.text,
      'add-data-worker 2/11'
    )
    assert.equal(requests(view).length, 3, 'from the last read')
    await showTab(view, 'specs')
    await showTab(view, 'archived')
    assert.deepEqual(
      [bodyLines(view), requests(view).slice(3)],
      [['archive/2026-12-17-tidy-up'], ['openspec.archive']]
    )
    assert.deepEqual(view.errors, [])
    assert.deepEqual(view.warnings, [])
    await view.unmount()
  })
})

test("doesn't hold back the active changes' reads for a slow archive, or ask for it again meanwhile", async () => {
  await withHeartbeats(async (beat) => {
    const archive = answersInTurn<ArchiveAnswer>()
    let checked = 0
    const view = await mountWithArchive(
      () => ({
        kind: 'changes',
        changes: [summary('add-data-worker', checked++, 11)],
      }),
      archive.answer,
      { tab: 'active' }
    )
    const pressing = showTab(view, 'archived')
    for (let i = 0; i < 2; i++) {
      beat(5)
      await drawn()
      // The answer just read starts the count to the next read; the press still waits for the archive.
      await redrawn(view)
    }
    assert.deepEqual(requests(view), [
      'openspec.changes',
      'openspec.archive',
      'openspec.changes',
      'openspec.changes',
    ])
    assert.deepEqual(bodyLines(view), ['Reading archived changes'])
    // Its answer still lands, and the next read asks for both again.
    archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
    await pressing
    assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(4), [
      'openspec.changes',
      'openspec.archive',
    ])
    // A failed read counts as finished too.
    archive.fail(1, archiveDenied)
    await view.settled()
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(6), [
      'openspec.changes',
      'openspec.archive',
    ])
    archive.land(2, archiveAnswer(['2026-12-17-tidy-up']))
    await view.settled()
    assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])
    // Back among the active changes, the last of their five reads shows at once.
    await showTab(view, 'active')
    assert.deepEqual(
      [
        view.find({ testId: 'changes-row-add-data-worker' })?.text,
        requests(view).length,
      ],
      ['add-data-worker 4/11', 8]
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('reads the archive no more than the active changes while the panel is hidden, and both within a heartbeat of it showing', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const view = await mountWithArchive(changes.answer, archive.answer, {
      visible: false,
    })
    beat(12)
    await view.settled()
    assert.deepEqual(
      [bodyLines(view), requests(view)],
      [['Reading archived changes'], []],
      'opened hidden'
    )
    await view.setVisible(true)
    beat()
    await drawn()
    assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive'])
    changes.land(0, changesAnswer('show-actual-changes'))
    archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
    await view.settled()
    assert.deepEqual(bodyLines(view), ['archive/2026-12-17-tidy-up'])

    // Hidden again, then shown.
    await view.setVisible(false)
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 2)
    await view.setVisible(true)
    beat()
    await drawn()
    assert.deepEqual(requests(view).slice(2), [
      'openspec.changes',
      'openspec.archive',
    ])

    // Hidden while both reads run, and another worktree focused meanwhile: they don't keep its own
    // from being read once the panel shows.
    const hiding = view.setVisible(false)
    const focusing = view.emit('workspace.changed', workspace('main'))
    await drawn()
    assert.equal(requests(view).length, 4)
    const showing = view.setVisible(true)
    await drawn()
    beat()
    await drawn()
    assert.deepEqual(requests(view).slice(4), [
      'openspec.changes',
      'openspec.archive',
    ])
    for (const n of [1, 2]) {
      changes.land(
        n,
        changesAnswer(n === 1 ? 'show-actual-changes' : 'add-main-only')
      )
      archive.land(
        n,
        archiveAnswer([
          n === 1 ? '2026-12-17-tidy-up' : '2026-12-15-main-archived',
        ])
      )
    }
    await Promise.all([hiding, focusing, showing])
    assert.deepEqual(bodyLines(view), ['archive/2026-12-15-main-archived'])
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('stops the heartbeat when the panel closes', async () => {
  await withHeartbeats(async (beat) => {
    const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
    await view.unmount()
    beat(12)
    assert.equal(requests(view).length, 1)
  })
})

// Reads that learn nothing: the worker names each list it answers with a version (see src/worker.ts),
// and tells a read that holds that list that nothing changed.

let versionsGiven = 0

/**
 * One list of a worker that names its lists with versions, as the plugin's worker does: `answer`, the
 * request's handler, answers `unchanged` to a read that names the version of the list it would send,
 * and gives a read that asks for it afresh the list under a new version. `give` hands it another
 * answer, a list under a new version; `fail` makes its reads fail with a reason, or work again with
 * '', the list and its version as they were.
 */
function versioned<T extends ChangesAnswer | ArchiveAnswer>(first: T) {
  let given = first
  let version = `v${++versionsGiven}`
  let failure = ''
  return {
    answer: (input: unknown): T | Unchanged => {
      if (failure) throw hostError('action_failed', failure)
      if (given.kind !== 'changes') return given
      const said = (input ?? {}) as ListInput
      if (said.fresh) version = `v${++versionsGiven}`
      return said.have === version
        ? { kind: 'unchanged' }
        : { ...given, version }
    },
    give: (next: T) => {
      given = next
      version = `v${++versionsGiven}`
    },
    fail: (reason: string) => {
      failure = reason
    },
    /** The version of the list it gives now. */
    version: () => version,
  }
}

/**
 * Mounts the counting panel (see `mountCounting`) on the worktree's changes, on the tab `tab`, with
 * `requests` for its worker's answers. The worker also says that `pnpm run dev` runs, each time the
 * heartbeat asks, as it does live: an answer that changes nothing. Orca then names the focused
 * worktree, "show-actual-changes", as `mountWithArchive` has it.
 */
async function mountCountingOn(tab: Tab, requests: MockRequests) {
  const scopes = [
    'worktree:workspace-aleksei/show-actual-changes',
    'worktree:workspace-aleksei/main',
  ]
  const counting = await mountCounting({
    host: mockHost({
      requests: { 'openspec.mode': { dev: true }, ...requests },
    }),
    persisted: {
      plugin: {
        dataSource: 'worktree',
        shownTab: tab,
        ...scopeMemory({ tab }, ...scopes),
      },
    },
  })
  await counting.view.emit(
    'workspace.changed',
    workspace('show-actual-changes')
  )
  return counting
}

test('names the list it holds in every read after the first, and none after a focus change or a data switch', async () => {
  await withHeartbeats(async (beat) => {
    const changes = versioned(changesAnswer('add-data-worker'))
    const archive = versioned(archiveAnswer(['2026-12-16-add-notes']))
    const { view } = await mountCountingOn('archived', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    })
    let seen = 0
    /** The requests since the last look, as [name, what it said]. */
    const asked = () => {
      const calls = changeRequests(view.host).slice(seen)
      seen += calls.length
      return calls.map(({ name, input }) => [name, input])
    }
    const none = [
      ['openspec.changes', undefined],
      ['openspec.archive', undefined],
    ]
    const held = () => [
      ['openspec.changes', { have: changes.version() }],
      ['openspec.archive', { have: archive.version() }],
    ]
    assert.deepEqual(asked(), none, 'the first reads hold no list')
    for (const read of [2, 3]) {
      beat(5)
      await view.settled()
      assert.deepEqual(asked(), held(), `read ${read}`)
    }
    // A list that changed is held under its new version.
    const old = archive.version()
    archive.give(archiveAnswer(['2026-12-18-tidy-up', '2026-12-16-add-notes']))
    beat(5)
    await view.settled()
    assert.deepEqual(
      asked(),
      [
        ['openspec.changes', { have: changes.version() }],
        ['openspec.archive', { have: old }],
      ],
      'the read that finds it names the old one'
    )
    beat(5)
    await view.settled()
    assert.deepEqual(asked(), held())
    // Another worktree's lists are others: its first reads name none.
    await view.emit('workspace.changed', workspace('main'))
    await view.settled()
    assert.deepEqual(asked(), none, 'after a focus change')
    beat(5)
    await view.settled()
    assert.deepEqual(asked(), held())
    // The sample changes take the lists' place, so the reads after them start over too.
    await pressDataSwitch(view)
    await pressDataSwitch(view)
    await view.settled()
    assert.deepEqual(asked(), none, 'after a data switch')
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('asks the worker to read afresh from Refresh alone, for each list Refresh reads, naming none', async () => {
  await withHeartbeats(async (beat) => {
    const changes = versioned(changesAnswer('add-data-worker'))
    const archive = versioned(archiveAnswer(['2026-12-16-add-notes']))
    const { view } = await mountCountingOn('archived', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    })
    let seen = 0
    /** The requests since the last look, as [name, what it said]. */
    const asked = () => {
      const calls = changeRequests(view.host).slice(seen)
      seen += calls.length
      return calls.map(({ name, input }) => [name, input])
    }
    const none = [
      ['openspec.changes', undefined],
      ['openspec.archive', undefined],
    ]
    assert.deepEqual(asked(), none)
    const before = [changes.version(), archive.version()]
    await view.press({ role: 'button', label: 'Refresh' })
    assert.deepEqual(
      asked(),
      [
        ['openspec.changes', { fresh: true }],
        ['openspec.archive', { fresh: true }],
      ],
      'both lists that show, afresh'
    )
    assert.deepEqual(bodyLines(view), ['archive/2026-12-16-add-notes'])
    // The heartbeat's reads name the lists those reads gave: new ones, though nothing changed.
    beat(5)
    await view.settled()
    const [active, archived] = [changes.version(), archive.version()]
    assert.notDeepEqual([active, archived], before)
    assert.deepEqual(asked(), [
      ['openspec.changes', { have: active }],
      ['openspec.archive', { have: archived }],
    ])
    // On the Active tab Refresh reads the active changes alone.
    await showTab(view, 'active')
    assert.deepEqual(asked(), [])
    await view.press({ role: 'button', label: 'Refresh' })
    assert.deepEqual(asked(), [['openspec.changes', { fresh: true }]])
    // A tab's press, a focus change and a data switch read as the heartbeat does.
    await showTab(view, 'archived')
    assert.deepEqual(
      asked(),
      [['openspec.archive', { have: archived }]],
      "a tab's press"
    )
    await view.emit('workspace.changed', workspace('main'))
    await view.settled()
    assert.deepEqual(asked(), none, 'a focus change')
    await pressDataSwitch(view)
    await pressDataSwitch(view)
    await view.settled()
    assert.deepEqual(asked(), none, 'a data switch')
    const afresh = changeRequests(view.host).filter(
      ({ input }) => (input as ListInput | undefined)?.fresh
    )
    assert.equal(afresh.length, 3, "Refresh's three reads alone")
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('draws nothing over reads that find nothing new, with the rows in place, and reads again five heartbeats after each', async () => {
  await withHeartbeats(async (beat) => {
    const changes = versioned(changesAnswer('add-data-worker'))
    const archive = versioned(archiveAnswer(['2026-12-16-add-notes']))
    const { view, draws } = await mountCountingOn('archived', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
    })
    const rows = ['archive/2026-12-16-add-notes']
    assert.deepEqual([bodyLines(view), requests(view).length], [rows, 2])
    assert.ok(draws() > 0, 'it drew as it opened')
    const modeAsked = () =>
      allRequests(view).filter((name) => name === 'openspec.mode').length
    assert.equal(modeAsked(), 1, 'as the panel opened')
    for (const read of [1, 2, 3]) {
      beat(4)
      await view.settled()
      assert.equal(
        requests(view).length,
        2 * read,
        `read ${read}: not before five heartbeats`
      )
      beat()
      await view.settled()
      assert.deepEqual(
        [requests(view).length, draws(), bodyLines(view), spinners(view)],
        [2 * read + 2, 0, rows, []],
        `read ${read}`
      )
      // The worker said again that the developer tools show, which draws nothing either.
      assert.equal(modeAsked(), 1 + read)
    }
    // What a read does find is drawn as ever, once: an archived change, then a change on the Active tab.
    archive.give(archiveAnswer(['2026-12-18-tidy-up', '2026-12-16-add-notes']))
    beat(5)
    await view.settled()
    assert.deepEqual(
      [draws(), bodyLines(view)],
      [1, ['archive/2026-12-18-tidy-up', ...rows]]
    )
    await showTab(view, 'active')
    assert.deepEqual(
      [bodyLines(view), draws() > 0],
      [['add-data-worker'], true]
    )
    for (const read of [1, 2]) {
      beat(5)
      await view.settled()
      assert.deepEqual(
        [draws(), bodyLines(view)],
        [0, ['add-data-worker']],
        `on the Active tab, read ${read}`
      )
    }
    changes.give(changesAnswer('add-data-worker', 'update-readme'))
    beat(5)
    await view.settled()
    assert.deepEqual(
      [draws(), bodyLines(view)],
      [1, ['add-data-worker', 'update-readme']]
    )
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test("takes a failed read's warning away on a read that finds nothing new, and draws a failure that already shows only once", async () => {
  await withHeartbeats(async (beat) => {
    for (const tab of ['active', 'archived'] as const) {
      const changes = versioned(changesAnswer('add-data-worker'))
      const archive = versioned(archiveAnswer(['2026-12-16-add-notes']))
      const list = tab === 'active' ? changes : archive
      const { view, draws } = await mountCountingOn(tab, {
        'openspec.changes': changes.answer,
        'openspec.archive': archive.answer,
      })
      const rows = bodyLines(view)
      const read = async () => {
        beat(5)
        await view.settled()
      }
      draws()
      list.fail(denied)
      await read()
      assert.deepEqual(
        [failure(view)?.[2], bodyLines(view).slice(1), draws()],
        [denied, rows, 1],
        tab
      )
      await read()
      assert.deepEqual(
        [failure(view)?.[2], draws()],
        [denied, 0],
        `${tab}: the same failure again`
      )
      list.fail(archiveDenied)
      await read()
      assert.deepEqual(
        [failure(view)?.[2], draws()],
        [archiveDenied, 1],
        `${tab}: another reason`
      )
      // The list is as the panel holds it, so the read that works again says only that.
      list.fail('')
      await read()
      const request = tab === 'active' ? 'openspec.changes' : 'openspec.archive'
      const last = changeRequests(view.host)
        .filter(({ name }) => name === request)
        .at(-1)
      assert.deepEqual(
        last?.input,
        { have: list.version() },
        `${tab}: the read names the list held`
      )
      assert.deepEqual(
        [failure(view), bodyLines(view), draws()],
        [null, rows, 1],
        `${tab}: the warning goes`
      )
      await read()
      assert.equal(draws(), 0, `${tab}: and nothing after it`)
      assert.deepEqual(view.errors, [])
      await view.unmount()
    }
  })
})

test('draws a worktree with nothing to read from once, however often it is read', async () => {
  await withHeartbeats(async (beat) => {
    for (const tab of ['active', 'archived'] as const) {
      const changes = versioned<ChangesAnswer>(changesAnswer('add-data-worker'))
      const archive = versioned<ArchiveAnswer>(
        archiveAnswer(['2026-12-16-add-notes'])
      )
      const { view, draws } = await mountCountingOn(tab, {
        'openspec.changes': changes.answer,
        'openspec.archive': archive.answer,
      })
      const rows = bodyLines(view)
      const read = async () => {
        beat(5)
        await view.settled()
      }
      const give = (answer: Exclude<ChangesAnswer, { kind: 'changes' }>) => {
        changes.give(answer)
        archive.give(answer)
      }
      draws()
      give({ kind: 'no-openspec' })
      await read()
      assert.deepEqual(
        [bodyLines(view), draws()],
        [['This worktree has no openspec folder.'], 1],
        tab
      )
      for (const again of [2, 3]) {
        await read()
        assert.deepEqual(
          [bodyLines(view), draws()],
          [['This worktree has no openspec folder.'], 0],
          `${tab}: answer ${again}`
        )
      }
      // Another reason is something new, and so are the changes once there are some to read.
      give({ kind: 'no-worktree' })
      await read()
      assert.deepEqual(
        [bodyLines(view), draws()],
        [['Open a worktree to see its changes.'], 1],
        tab
      )
      changes.give(changesAnswer('add-data-worker'))
      archive.give(archiveAnswer(['2026-12-16-add-notes']))
      await read()
      assert.deepEqual([bodyLines(view), draws()], [rows, 1], tab)
      assert.deepEqual(view.errors, [])
      await view.unmount()
    }
  })
})

test('forgets the choices about a change that went away while its page showed on the first read after the page closes, though it finds nothing new', async () => {
  await withHeartbeats(async (beat) => {
    const changes = versioned<ChangesAnswer>({
      kind: 'changes',
      changes: [worker()],
    })
    const archive = versioned<ArchiveAnswer>(
      archiveAnswer(['2026-12-17-tidy-up'])
    )
    const host = mockHost({
      requests: {
        'openspec.changes': changes.answer,
        'openspec.archive': archive.answer,
      },
    })
    const view = await mountPanel({
      host,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    await view.emit('workspace.changed', workspace('main'))
    await view.settled()
    /** The changes the panel remembers choices about, in "main". */
    const remembered = () => {
      const { memory } = view.persisted.plugin as { memory: PanelMemory }
      return Object.keys(
        memory.scopes['worktree:workspace-aleksei/main']?.changes ?? {}
      )
    }
    const read = async () => {
      beat(5)
      await view.settled()
    }
    await openPage(view, 'add-data-worker')
    await view.press({ testId: 'change-page-chevron-add-data-worker:2' })
    assert.deepEqual(remembered(), ['add-data-worker'])
    // The change goes away while its page shows: the read that finds so keeps its choices, and so
    // does the next, which finds nothing new.
    changes.give(changesAnswer('show-actual-changes'))
    await read()
    assert.equal(
      view.find({ testId: 'change-page-gone' })?.props.title,
      'No longer active'
    )
    await read()
    assert.deepEqual(
      remembered(),
      ['add-data-worker'],
      'kept while its page shows'
    )
    await view.press({ testId: 'change-page-back' })
    assert.deepEqual(
      [listed(view), remembered()],
      [['show-actual-changes'], ['add-data-worker']],
      'and until a read'
    )
    await read()
    assert.deepEqual(
      changeRequests(view.host).at(-1)?.input,
      { have: changes.version() },
      'a read that learns nothing'
    )
    assert.deepEqual(remembered(), [], 'forgotten')
    // So it follows the current group when it comes back.
    changes.give({ kind: 'changes', changes: [worker()] })
    await read()
    await openPage(view, 'add-data-worker')
    assert.deepEqual(openGroups(view, 'add-data-worker'), [2])
    await goBack(view)

    // The same for an archived change, by the reads of the archive.
    const key = 'archive/2026-12-17-tidy-up'
    await showTab(view, 'archived')
    await view.settled()
    await pressDetails(view, key)
    await openPage(view, key)
    assert.deepEqual(remembered(), [key])
    archive.give(archiveAnswer(['2026-12-16-other']))
    await read()
    assert.ok(
      view.find({ testId: 'change-page-gone' }),
      'its page says it is gone'
    )
    await read()
    assert.deepEqual(remembered(), [key], 'kept while its page shows')
    await view.press({ testId: 'change-page-back' })
    assert.deepEqual(
      [bodyLines(view), remembered()],
      [['archive/2026-12-16-other'], [key]],
      'and until a read'
    )
    await read()
    const asked = changeRequests(view.host).filter(
      ({ name }) => name === 'openspec.archive'
    )
    assert.deepEqual(
      asked.at(-1)?.input,
      { have: archive.version() },
      'a read that learns nothing'
    )
    assert.deepEqual(remembered(), [], 'forgotten')
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('lands an answer that names no version every time, and names none in its reads', async () => {
  await withHeartbeats(async (beat) => {
    const host = mockHost({
      requests: { 'openspec.changes': () => changesAnswer('add-data-worker') },
    })
    const { view, draws } = await mountCounting({
      host,
      persisted: { plugin: { dataSource: 'worktree' } },
    })
    draws()
    for (const read of [2, 3]) {
      beat(5)
      await view.settled()
      assert.deepEqual(
        [
          changeRequests(view.host).at(-1),
          requests(view).length,
          draws(),
          listed(view),
        ],
        [{ name: 'openspec.changes' }, read, 1, ['add-data-worker']],
        `read ${read}`
      )
    }
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

// A reopened change's page waits for the first read of the worktree's changes.

test('shows "Reading changes" on a reopened page until the first read lands, then its details or the warning', async () => {
  await withHeartbeats(async (beat) => {
    const scope = 'worktree:workspace-aleksei/main'
    for (const [found, shows] of [
      [true, 'details'],
      [false, 'warning'],
    ] as const) {
      const worker = answersInTurn()
      const host = mockHost({ requests: { 'openspec.changes': worker.answer } })
      // As after a restart with the page of "show-actual-changes" of "main" open, the panel hidden.
      const view = await mountPanel({
        host,
        visible: false,
        persisted: {
          plugin: {
            dataSource: 'worktree',
            ...scopeMemory({ page: 'show-actual-changes' }, scope),
          },
        },
      })
      await view.emit('workspace.changed', workspace('main'))
      assert.equal(pageTitle(view), 'show-actual-changes Active')
      assert.deepEqual(
        spinners(view),
        ['Reading changes'],
        'no warning before the first read'
      )
      assert.equal(view.find({ testId: 'change-page-gone' }), null)
      await view.setVisible(true)
      beat()
      await drawn()
      assert.deepEqual(
        [spinners(view), requests(view)],
        [['Reading changes'], ['openspec.changes']],
        'while it reads'
      )
      worker.land(
        0,
        found
          ? changesAnswer('show-actual-changes')
          : changesAnswer('add-main-only')
      )
      await view.settled()
      assert.deepEqual(spinners(view), [])
      if (shows === 'details')
        assert.ok(
          view.find({ testId: 'change-page-dashboard' }),
          'its dashboard and details'
        )
      else
        assert.equal(
          view.find({ testId: 'change-page-gone' })?.props.title,
          'No longer active'
        )
      assert.deepEqual(view.errors, [])
      await view.unmount()
    }
  })
})

test('shows "Reading changes" on a reopened archived page until the archive is first read', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const host = mockHost({
      requests: {
        'openspec.changes': changes.answer,
        'openspec.archive': archive.answer,
      },
    })
    const key = 'archive/2026-12-17-tidy-up'
    const view = await mountPanel({
      host,
      visible: false,
      persisted: {
        plugin: {
          dataSource: 'worktree',
          shownTab: 'archived',
          ...scopeMemory(
            { tab: 'archived', page: key },
            'worktree:workspace-aleksei/main'
          ),
        },
      },
    })
    await view.emit('workspace.changed', workspace('main'))
    assert.equal(pageTitle(view), 'tidy-up Archived')
    assert.deepEqual(spinners(view), ['Reading changes'])
    await view.setVisible(true)
    beat()
    await drawn()
    changes.land(0, changesAnswer('show-actual-changes'))
    await drawn()
    assert.deepEqual(
      spinners(view),
      ['Reading changes'],
      'the active changes alone: still reading the archive'
    )
    archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
    await view.settled()
    assert.deepEqual(spinners(view), [])
    assert.ok(view.find({ testId: 'change-page-dashboard' }))
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

// Forgetting the choices about changes a read no longer finds.

/**
 * Mounts the panel on the focused worktree "main", its worker answering each read with what `answers`
 * holds then, or failing with its message, for the test to change between reads (see `refresh`).
 */
async function mountOnMain(answers: {
  changes: ChangesAnswer | string
  archive?: ArchiveAnswer
}) {
  const host = mockHost({
    requests: {
      'openspec.changes': () => {
        if (typeof answers.changes === 'string')
          throw hostError('action_failed', answers.changes)
        return answers.changes
      },
      'openspec.archive': () => answers.archive ?? archiveAnswer([]),
    },
  })
  const view = await mountPanel({
    host,
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  return view
}

/** Reads the worktree's changes again, as a press on Refresh does. */
const refresh = (view: TestPanel) =>
  view.press({ role: 'button', label: 'Refresh' })

test('forgets the choices about a change a read no longer finds, so it follows the current group when it comes back', async () => {
  const answers: { changes: ChangesAnswer | string } = {
    changes: { kind: 'changes', changes: [worker()] },
  }
  const view = await mountOnMain(answers)
  await openPage(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  assert.deepEqual(openGroups(view, 'add-data-worker'), [])
  // The open page keeps its change's choices: the person goes back first.
  await goBack(view)
  answers.changes = changesAnswer('show-actual-changes')
  await refresh(view)
  answers.changes = { kind: 'changes', changes: [worker()] }
  await refresh(view)
  await openPage(view, 'add-data-worker')
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [2],
    'the current group, open'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("forgets a change's view with its other choices, so it shows Tasks when it comes back", async () => {
  // "A change removed and added again", in "Remembered view".
  const answers: { changes: ChangesAnswer | string } = {
    changes: { kind: 'changes', changes: [worker()] },
  }
  const view = await mountOnMain(answers)
  await openPage(view, 'add-data-worker')
  await pressEntry(view, 'add-data-worker', 'artifacts')
  await pressArtifact(view, 'add-data-worker', 'design')
  assert.equal(
    text(view, 'change-page-view-add-data-worker'),
    'Reading the design…'
  )
  await goBack(view)
  answers.changes = changesAnswer('show-actual-changes')
  await refresh(view)
  answers.changes = { kind: 'changes', changes: [worker()] }
  await refresh(view)
  await openPage(view, 'add-data-worker')
  assert.equal(text(view, 'change-page-view-add-data-worker'), undefined)
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [2],
    'its groups, as Tasks shows them'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('forgets nothing on a failed read, or on one that finds nowhere to read from', async () => {
  const answers: { changes: ChangesAnswer | string } = {
    changes: { kind: 'changes', changes: [worker()] },
  }
  const view = await mountOnMain(answers)
  await openPage(view, 'add-data-worker')
  await pressChevron(view, 'add-data-worker', 2)
  await goBack(view)
  for (const missing of [
    "Couldn't read openspec/changes",
    { kind: 'no-openspec' } as const,
  ]) {
    answers.changes = missing
    await refresh(view)
    answers.changes = { kind: 'changes', changes: [worker()] }
    await refresh(view)
    await openPage(view, 'add-data-worker')
    assert.deepEqual(openGroups(view, 'add-data-worker'), [], 'still collapsed')
    await goBack(view)
  }
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("forgets an archived change's choices by the archive's reads alone", async () => {
  const key = 'archive/2026-12-17-tidy-up'
  const answers = {
    changes: changesAnswer('show-actual-changes'),
    archive: archiveAnswer(['2026-12-17-tidy-up']),
  }
  const view = await mountOnMain(answers)
  /** Whether the archived change's details show under its row. */
  const shown = () => detailsShown(view, key)
  await showTab(view, 'archived')
  await view.settled()
  await pressDetails(view, key)
  assert.equal(shown(), true)
  await showTab(view, 'active')
  // Reads of the active changes alone, which never list an archived change.
  await refresh(view)
  await refresh(view)
  await showTab(view, 'archived')
  await view.settled()
  assert.equal(shown(), true, 'still shown')
  // The archive read without it forgets it.
  answers.archive = archiveAnswer(['2026-12-16-other'])
  await refresh(view)
  answers.archive = archiveAnswer(['2026-12-17-tidy-up'])
  await refresh(view)
  assert.equal(shown(), false, 'hidden, as an archived change starts')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps the choices about the change whose page shows, through a read that doesn't find it", async () => {
  const answers: { changes: ChangesAnswer | string } = {
    changes: { kind: 'changes', changes: [worker()] },
  }
  const view = await mountOnMain(answers)
  await openPage(view, 'add-data-worker')
  await view.press({ testId: 'change-page-chevron-add-data-worker:2' })
  answers.changes = changesAnswer('show-actual-changes')
  await refresh(view)
  assert.equal(
    view.find({ testId: 'change-page-gone' })?.props.title,
    'No longer active'
  )
  answers.changes = { kind: 'changes', changes: [worker()] }
  await refresh(view)
  assert.equal(view.find({ testId: 'change-page-gone' }), null, 'back')
  assert.deepEqual(
    openGroups(view, 'add-data-worker'),
    [],
    'its group as the person left it'
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

// The tab for each set of changes.

/** The tab that shows. */
const currentTab = (view: TestPanel) =>
  (['active', 'archived', 'specs'] as const).find(
    (tab) => view.find({ testId: `tab-${tab}` })?.props.current
  )

/** How many times the panel asked for the archive. */
const archiveReads = (view: TestPanel) =>
  requests(view).filter((method) => method === 'openspec.archive').length

test('keeps the tab chosen last for each worktree, Active where none was chosen, and reads its archive on focus', async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'), {
    host: withArchive(),
  })
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  await showTab(view, 'archived')
  await view.settled()
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  assert.equal(currentTab(view), 'active', 'no tab chosen there yet')
  await showTab(view, 'specs')
  const reads = archiveReads(view)
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.deepEqual(
    [currentTab(view), archiveReads(view)],
    ['archived', reads + 1],
    'its archive read at once'
  )
  assert.deepEqual(bodyLines(view), ['archive/2026-12-17-load-changes'])
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.settled()
  assert.equal(currentTab(view), 'specs')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("keeps the sample changes' tab apart from the worktree's", async () => {
  const view = await mountPanel({ host: withArchive() })
  await view.emit('workspace.changed', workspace('main'))
  await showTab(view, 'archived')
  await pressDataSwitch(view)
  await view.settled()
  assert.equal(
    currentTab(view),
    'active',
    "no tab chosen for the worktree's changes"
  )
  await pressDataSwitch(view)
  assert.deepEqual(
    [currentTab(view), bodyLines(view)],
    ['archived', sampleArchivedChanges.map(changeKey)]
  )
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("opens on the tab chosen last anywhere until Orca names the worktree, then on the worktree's own", async () => {
  // The tab chosen last was Active, in another worktree; this one's is Archived.
  const host = withArchive()
  const view = await mountPanel({
    host,
    persisted: {
      plugin: {
        dataSource: 'worktree',
        shownTab: 'active',
        ...scopeMemory({ tab: 'archived' }, 'worktree:workspace-aleksei/main'),
      },
    },
  })
  assert.deepEqual(
    [currentTab(view), requests(view)],
    ['active', ['openspec.changes']]
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.deepEqual(
    [currentTab(view), archiveReads(view)],
    ['archived', 1],
    'its archive read at once'
  )
  assert.deepEqual(bodyLines(view), ['archive/2026-12-17-load-changes'])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('remembers a tab pressed before Orca names the worktree for that worktree', async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'), {
    host: withArchive(),
  })
  await showTab(view, 'specs')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(currentTab(view), 'specs')
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.equal(currentTab(view), 'active')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(currentTab(view), 'specs')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

// A change's page follows its change into the archive, and back.

/** The key of "add-data-worker" once it is archived. */
const archivedKey = 'archive/2026-12-24-add-data-worker'

test('shows the archived page of a change archived while its page shows, with no warning before it', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const mounting = mountWithArchive(changes.answer, archive.answer, {
      tab: 'active',
    })
    await drawn()
    changes.land(0, {
      kind: 'changes',
      changes: [worker(6), change('update-readme')],
    })
    const view = await mounting
    await openPage(view, 'add-data-worker')
    assert.equal(pageTitle(view), 'add-data-worker Active')
    beat(5)
    await drawn()
    changes.land(1, { kind: 'changes', changes: [change('update-readme')] })
    await redrawn(view)
    assert.equal(
      view.find({ testId: 'change-page-gone' }),
      null,
      'no warning while the archive is read'
    )
    archive.land(0, {
      kind: 'changes',
      changes: [
        { ...worker(6), name: '2026-12-24-add-data-worker', archived: true },
      ],
      older: 0,
    })
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    assert.equal(view.find({ testId: 'change-page-gone' }), null)
    assert.ok(
      text(view, 'change-page-dashboard')?.includes(
        `Archived ${archiveDate('2026-12-24')}`
      ),
      'and its day'
    )
    assert.deepEqual(requests(view), [
      'openspec.changes',
      'openspec.changes',
      'openspec.archive',
    ])
    await done(view)
  })
})

const activeOf = (...changes: Change[]): ChangesAnswer => ({
  kind: 'changes',
  changes,
})
const archiveOf = (...changes: Change[]): ArchiveAnswer => ({
  kind: 'changes',
  changes,
  older: 0,
})

/** `item` as it is once archived in the folder `folder`, by default the one of Dec 24. */
const archivedAs = (
  item: Change,
  folder = `2026-12-24-${item.name}`
): Change => ({
  ...item,
  name: folder,
  archived: true,
})

/** Whether the open page warns that its change is gone. */
const warns = (view: TestPanel) =>
  view.find({ testId: 'change-page-gone' }) !== null

/**
 * Mounts the panel on a worktree with the page of `open` open from the Active tab, next to a change
 * "update-readme", and nothing archived. `archive()` moves the change into the archive, as OpenSpec does, `next()`
 * lets the heartbeat reload, and `asked()` gives the requests since it was last called.
 */
async function mountOnPage(
  beat: (seconds?: number) => void,
  open: Change = worker(6)
) {
  const changes = versioned(activeOf(open, change('update-readme')))
  const archive = versioned(archiveOf())
  const { view, draws } = await mountCountingOn('active', {
    'openspec.changes': changes.answer,
    'openspec.archive': archive.answer,
  })
  await openPage(view, open.name)
  let seen = requests(view).length
  return {
    view,
    draws,
    changes,
    archive,
    move: (folder?: string) => {
      changes.give(activeOf(change('update-readme')))
      archive.give(archiveOf(archivedAs(open, folder)))
    },
    next: async () => {
      beat(5)
      await view.settled()
    },
    asked: () => {
      const names = requests(view).slice(seen)
      seen += names.length
      return names
    },
  }
}

test("reads the archive only once the open page's change is missing, and again on each reload that misses it", async () => {
  await withHeartbeats(async (beat) => {
    const { view, draws, changes, next, asked } = await mountOnPage(beat)
    await next()
    assert.deepEqual(asked(), ['openspec.changes'], 'its change is there')
    // Removed, not archived.
    changes.give(activeOf(change('update-readme')))
    await next()
    assert.deepEqual(
      [asked(), warns(view)],
      [['openspec.changes', 'openspec.archive'], true]
    )
    assert.equal(pageTitle(view), 'add-data-worker Active')
    // The warning stays in place: looks that find nothing draw nothing.
    draws()
    for (const again of [2, 3]) {
      await next()
      assert.deepEqual(
        [asked(), draws()],
        [['openspec.changes', 'openspec.archive'], 0],
        `look ${again}`
      )
    }
    assert.ok(warns(view))
    // Back among the active changes: the details show, and the archive is left alone again.
    changes.give(activeOf(worker(6)))
    await next()
    assert.deepEqual([asked(), warns(view)], [['openspec.changes'], false])
    assert.ok(view.find({ testId: 'change-page-dashboard' }))
    await done(view)
  })
})

test('shows the archived page of a change a later look finds in the archive', async () => {
  await withHeartbeats(async (beat) => {
    const { view, changes, move, next } = await mountOnPage(beat)
    changes.give(activeOf(change('update-readme')))
    await next()
    assert.ok(warns(view))
    move()
    await next()
    assert.deepEqual(
      [pageTitle(view), warns(view)],
      ['add-data-worker Archived', false]
    )
    await done(view)
  })
})

test("follows a change into the folder OpenSpec gives it, the newest of its name, and into no other's", async () => {
  await withHeartbeats(async (beat) => {
    for (const [name, folders, shown] of [
      // A name that starts with a date is archived as it is.
      [
        '2026-12-17-tidy-up',
        ['2026-12-17-tidy-up'],
        'archive/2026-12-17-tidy-up',
      ],
      [
        'tidy-up',
        ['2026-12-24-tidy-up', '2026-12-01-tidy-up'],
        'archive/2026-12-24-tidy-up',
      ],
      ['tidy-up', ['2026-12-24-re-tidy-up', '2026-12-24-tidy-up-2'], 'tidy-up'],
    ] as const) {
      const { view, changes, archive, next } = await mountOnPage(
        beat,
        change(name)
      )
      changes.give(activeOf(change('update-readme')))
      archive.give(archiveAnswer([...folders]))
      await next()
      assert.deepEqual(
        [read(shownPage), warns(view)],
        [shown, shown === name],
        folders.join()
      )
      await done(view)
    }
  })
})

/**
 * Mounts the panel with the page of the active change "tidy-up" over the Archived tab, whose list holds an older
 * change of its name, so each reload reads both lists at once. The test lets the answers land from then on:
 * `changes` and `archive` have given one each.
 */
async function mountOverArchive() {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const memory = scopeMemory(
    { tab: 'archived', page: 'tidy-up' },
    'worktree:workspace-aleksei/main'
  )
  const mounting = mountPanel({
    host: mockHost({
      requests: {
        'openspec.changes': changes.answer,
        'openspec.archive': archive.answer,
      },
    }),
    persisted: {
      plugin: { dataSource: 'worktree', shownTab: 'archived', ...memory },
    },
  })
  await drawn()
  changes.land(0, activeOf(change('tidy-up')))
  archive.land(0, archiveOf(olderTidyUp))
  const view = await mounting
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(pageTitle(view), 'tidy-up Active')
  return { view, changes, archive }
}

/** A change "tidy-up" archived on Dec 1, and another of that name archived on Dec 24. */
const olderTidyUp = archivedAs(change('tidy-up'), '2026-12-01-tidy-up')
const newerTidyUp = archivedAs(change('tidy-up'))

test('goes by a read of the archive that began after the change went missing, not by an older change of its name', async () => {
  await withHeartbeats(async (beat) => {
    const { view, changes, archive } = await mountOverArchive()
    beat(5)
    await drawn()
    changes.land(1, activeOf())
    await redrawn(view)
    assert.deepEqual(
      [read(shownPage), spinners(view)],
      ['tidy-up', ['Reading changes']],
      'not the one held'
    )
    // The read that ran alongside was answered before the change was moved, and lands late.
    archive.land(1, archiveOf(olderTidyUp))
    await redrawn(view)
    assert.deepEqual(
      [read(shownPage), spinners(view)],
      ['tidy-up', ['Reading changes']],
      'nor the one just read'
    )
    archive.land(2, archiveOf(newerTidyUp, olderTidyUp))
    await view.settled()
    assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
    await done(view)
  })
})

test('ends a look by a later read of the archive that overtakes its own, such as the one Refresh starts', async () => {
  await withHeartbeats(async (beat) => {
    const { view, changes, archive } = await mountOverArchive()
    beat(5)
    await drawn()
    changes.land(1, activeOf())
    await redrawn(view)
    assert.equal(archiveReads(view), 3, 'with the look')
    const pressing = view.press({ role: 'button', label: 'Refresh' })
    await redrawn(view)
    changes.land(2, activeOf())
    await redrawn(view)
    assert.equal(archiveReads(view), 4, "Refresh's own, and no other look")
    archive.land(3, archiveOf(newerTidyUp, olderTidyUp))
    await redrawn(view)
    assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
    // Those it overtook change nothing.
    archive.land(1, archiveOf(olderTidyUp))
    archive.land(2, archiveOf(olderTidyUp))
    await pressing
    assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
    await done(view)
  })
})

test('waits for a slow archive with "Reading changes" and asks it once, and a page left meanwhile stays closed', async () => {
  await withHeartbeats(async (beat) => {
    const archive = answersInTurn<ArchiveAnswer>()
    const changes = versioned(activeOf(worker(6)))
    const view = await mountWithArchive(changes.answer, archive.answer, {
      tab: 'active',
    })
    await openPage(view, 'add-data-worker')
    changes.give(activeOf(change('update-readme')))
    for (let i = 0; i < 3; i++) {
      beat(5)
      await redrawn(view)
      assert.deepEqual(
        [spinners(view), warns(view)],
        [['Reading changes'], false],
        `reload ${i + 1}`
      )
      assert.equal(pageTitle(view), 'add-data-worker Active')
    }
    assert.equal(archiveReads(view), 1, 'one look, still running')
    const leaving = view.press({ testId: 'change-page-back' })
    await redrawn(view)
    archive.land(0, archiveOf(archivedAs(worker(6))))
    await leaving
    assert.deepEqual(
      [read(shownPage), currentTab(view), bodyLines(view)],
      ['', 'active', ['update-readme']]
    )
    await done(view)
  })
})

test('looks again before it warns when a change that came back goes missing once more', async () => {
  await withHeartbeats(async (beat) => {
    const archive = answersInTurn<ArchiveAnswer>()
    const changes = versioned(activeOf(worker(6)))
    const view = await mountWithArchive(changes.answer, archive.answer, {
      tab: 'active',
    })
    await openPage(view, 'add-data-worker')
    for (const n of [0, 1]) {
      changes.give(activeOf())
      beat(5)
      await redrawn(view)
      assert.deepEqual(
        [spinners(view), warns(view)],
        [['Reading changes'], false],
        `missing, time ${n + 1}`
      )
      archive.land(n, archiveOf())
      await view.settled()
      assert.deepEqual([spinners(view), warns(view)], [[], true])
      changes.give(activeOf(worker(6)))
      beat(5)
      await view.settled()
      assert.equal(warns(view), false, 'back')
    }
    await done(view)
  })
})

test("keeps Refresh's spinner until the look for the open page's change has ended, which reads the archive afresh", async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const changes = versioned(activeOf(worker(6)))
  const view = await mountWithArchive(changes.answer, archive.answer, {
    tab: 'active',
  })
  await openPage(view, 'add-data-worker')
  changes.give(activeOf())
  const pressing = view.press({ role: 'button', label: 'Refresh' })
  await redrawn(view)
  assert.deepEqual(changeRequests(view.host).at(-1), {
    name: 'openspec.archive',
    input: { fresh: true },
  })
  assert.deepEqual(spinners(view), ['Refreshing', 'Reading changes'])
  archive.land(0, archiveOf(archivedAs(worker(6))))
  await pressing
  assert.deepEqual(
    [spinners(view), pageTitle(view)],
    [[], 'add-data-worker Archived']
  )
  await done(view)
})

test("warns when the archive can't be read, whatever it held before, and looks again on the next reload", async () => {
  await withHeartbeats(async (beat) => {
    const { view, archive, move, next } = await mountOnPage(beat)
    // The Archived tab showed an older change of the same name.
    await view.press({ testId: 'change-page-back' })
    archive.give(archiveOf(archivedAs(worker(6), '2026-12-01-add-data-worker')))
    await showTab(view, 'archived')
    await showTab(view, 'active')
    await openPage(view, 'add-data-worker')
    move()
    archive.fail(archiveDenied)
    await next()
    assert.deepEqual(
      [pageTitle(view), warns(view)],
      ['add-data-worker Active', true]
    )
    archive.fail('')
    await next()
    assert.deepEqual([read(shownPage), warns(view)], [archivedKey, false])
    await done(view)
  })
})

test('moves no page by an archive answered for another worktree, and looks again on the next reload', async () => {
  await withHeartbeats(async (beat) => {
    let missing = false
    let readFor = 'main'
    const here = { workspaceId: idOf('show-actual-changes') }
    const view = await mountWithArchive(
      () => ({ ...(missing ? activeOf() : activeOf(worker(6))), ...here }),
      () => ({
        ...archiveOf(archivedAs(worker(6))),
        workspaceId: idOf(readFor),
      }),
      { tab: 'active' }
    )
    await openPage(view, 'add-data-worker')
    missing = true
    beat(5)
    await view.settled()
    assert.deepEqual(
      [read(shownPage), spinners(view), warns(view)],
      ['add-data-worker', ['Reading changes'], false]
    )
    readFor = 'show-actual-changes'
    beat(5)
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    await done(view)
  })
})

test('follows a change archived while the panel was hidden, once it shows again, with no warning before it', async () => {
  await withHeartbeats(async (beat) => {
    const archive = answersInTurn<ArchiveAnswer>()
    const host = mockHost({
      requests: {
        'openspec.changes': activeOf(),
        'openspec.archive': archive.answer,
      },
    })
    const view = await mountPanel({
      host,
      visible: false,
      persisted: {
        plugin: {
          dataSource: 'worktree',
          ...scopeMemory(
            { page: 'add-data-worker' },
            'worktree:workspace-aleksei/main'
          ),
        },
      },
    })
    await view.emit('workspace.changed', workspace('main'))
    beat(5)
    await view.settled()
    assert.deepEqual(requests(view), [], 'nothing is read while hidden')
    await view.setVisible(true)
    beat()
    await redrawn(view)
    assert.deepEqual(
      [requests(view), spinners(view)],
      [['openspec.changes', 'openspec.archive'], ['Reading changes']]
    )
    assert.equal(warns(view), false)
    archive.land(0, archiveOf(archivedAs(worker(6))))
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    await done(view)
  })
})

test('follows a change archived while another worktree was focused, once Orca focuses its own again', async () => {
  let focused = 'main'
  let moved = false
  const view = await mountPanel({
    host: mockHost({
      requests: {
        'openspec.changes': () =>
          focused === 'main' && !moved ? activeOf(worker(6)) : activeOf(),
        'openspec.archive': () =>
          focused === 'main' ? archiveOf(archivedAs(worker(6))) : archiveOf(),
      },
    }),
    persisted: { plugin: { dataSource: 'worktree' } },
  })
  const focus = async (name: string) => {
    focused = name
    await view.emit('workspace.changed', workspace(name))
    await view.settled()
  }
  await focus('main')
  await openPage(view, 'add-data-worker')
  await focus('show-actual-changes')
  assert.equal(pageTitle(view), null)
  moved = true
  await focus('main')
  assert.equal(pageTitle(view), 'add-data-worker Archived')
  await done(view)
})

test('follows a change under the About page, which stays, and shows its archived page once that closes', async () => {
  await withHeartbeats(async (beat) => {
    const { view, move, next } = await mountOnPage(beat)
    await pressAbout(view)
    move()
    await next()
    assert.ok(
      view.find({ testId: 'about-title' }),
      'the About page still shows'
    )
    await pressAbout(view)
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('takes the choices made about a change along into the archive, and follows the change where none were made', async () => {
  await withHeartbeats(async (beat) => {
    for (const chosen of [true, false]) {
      const { view, move, next } = await mountOnPage(beat)
      if (chosen)
        await view.press({ testId: 'change-page-chevron-add-data-worker:1' })
      const open = (key: string) =>
        [1, 2, 3].filter((n) =>
          view
            .find({ testId: `change-page-chevron-${key}:${n}` })
            ?.label?.startsWith('Collapse')
        )
      const before = chosen ? [1] : []
      assert.deepEqual(open('add-data-worker'), before)
      move()
      await next()
      assert.deepEqual(
        [pageTitle(view), open(archivedKey)],
        ['add-data-worker Archived', before]
      )
      await done(view)
    }
  })
})

test("keeps a followed change's Spent view and its time in sight, and reads the time again under its new key", async () => {
  await withHeartbeats(async (beat) => {
    const logged = { ...worker(6), busyMs: 60_000 }
    const breakdown: TimingBreakdown = {
      ms: 60_000,
      use: [],
      wallMs: 60_000,
      pricedCost: 0,
      anyPriced: false,
      phases: [
        { phase: 'apply', ms: 60_000, use: [], wallMs: 60_000, items: [] },
      ],
    }
    const changes = versioned(activeOf(logged))
    const archive = versioned(archiveOf(archivedAs(logged)))
    const times: string[] = []
    const { view } = await mountCountingOn('active', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
      'openspec.timing': (input: unknown) => {
        times.push((input as { key: string }).key)
        return { kind: 'timing', breakdown }
      },
    })
    await openPage(view, 'add-data-worker')
    await view.press({ testId: 'change-page-artifact-add-data-worker:spent' })
    beat()
    await view.settled()
    assert.ok(
      view.find({ testId: 'change-page-phase-chevron-add-data-worker:1' }),
      'its time is read'
    )
    changes.give(activeOf())
    beat(5)
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    assert.ok(
      view.find({ testId: `change-page-phase-chevron-${archivedKey}:1` }),
      'still in sight'
    )
    assert.deepEqual(times, ['add-data-worker'])
    beat()
    await view.settled()
    assert.deepEqual(times, ['add-data-worker', archivedKey], 'then read again')
    await done(view)
  })
})

test("keeps a followed change's Proposal view, its proposal and its collapsed sections, and reads it under its new key", async () => {
  // change-page's "Choices that follow a change", scenario "The Proposal view".
  await withHeartbeats(async (beat) => {
    const changes = versioned(activeOf(worker(6)))
    const archive = versioned(archiveOf(archivedAs(worker(6))))
    const { view } = await mountCountingOn('active', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
      'openspec.document': {
        kind: 'document',
        text: '## Why\n\nText.\n\n## Impact\n\n- `a`\n',
      },
    })
    await openPage(view, 'add-data-worker')
    await view.press({
      testId: 'change-page-artifact-add-data-worker:artifacts',
    })
    beat()
    await view.settled()
    await view.press({
      testId: 'change-page-section-chevron-add-data-worker:2',
    })
    const sections = (key: string) =>
      [1, 2].map(
        (n) =>
          view.find({ testId: `change-page-section-chevron-${key}:${n}` })
            ?.label
      )
    assert.deepEqual(sections('add-data-worker'), [
      'Collapse Why',
      'Expand Impact',
    ])
    changes.give(activeOf())
    beat(5)
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    assert.deepEqual(
      sections(archivedKey),
      ['Collapse Why', 'Expand Impact'],
      'still in sight'
    )
    assert.deepEqual(documentRequests(view.host), ['add-data-worker'])
    beat()
    await view.settled()
    assert.deepEqual(
      documentRequests(view.host),
      ['add-data-worker', archivedKey],
      'then read again'
    )
    await done(view)
  })
})

test("keeps a followed change's Design view, its design and its open decision, and reads it under its new key", async () => {
  // change-page's "Choices that follow a change", scenario "The Design view".
  await withHeartbeats(async (beat) => {
    const changes = versioned(activeOf(worker(6)))
    const archive = versioned(archiveOf(archivedAs(worker(6))))
    const { view } = await mountCountingOn('active', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
      'openspec.document': (input: unknown) => {
        const { document } = input as { document: string }
        const text =
          document === 'design'
            ? '## Context\n\nText.\n\n## Decisions\n\n### One\n\nWhy.\n'
            : '## Why\n\nText.\n'
        return { kind: 'document', text }
      },
    })
    const asked = () => [
      documentRequests(view.host),
      documentRequests(view.host, { document: 'design' }),
    ]
    await openPage(view, 'add-data-worker')
    // Its proposal shows first, and is read: what was found of both goes along.
    await view.press({
      testId: 'change-page-artifact-add-data-worker:artifacts',
    })
    beat()
    await view.settled()
    await view.press({
      testId: 'change-page-artifact-choice-add-data-worker:design',
    })
    beat()
    await view.settled()
    await view.press({
      testId: 'change-page-decision-chevron-add-data-worker:2:1',
    })
    await view.press({
      testId: 'change-page-design-section-chevron-add-data-worker:1',
    })
    const rows = (key: string) =>
      [
        `design-section-chevron-${key}:1`,
        `design-section-chevron-${key}:2`,
        `decision-chevron-${key}:2:1`,
      ].map((id) => view.find({ testId: `change-page-${id}` })?.label)
    assert.deepEqual(rows('add-data-worker'), [
      'Expand Context',
      'Collapse Decisions',
      'Collapse One',
    ])
    changes.give(activeOf())
    beat(5)
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    assert.deepEqual(
      rows(archivedKey),
      ['Expand Context', 'Collapse Decisions', 'Collapse One'],
      'still in sight'
    )
    assert.deepEqual(asked(), [['add-data-worker'], ['add-data-worker']])
    beat()
    await view.settled()
    assert.deepEqual(
      asked(),
      [['add-data-worker'], ['add-data-worker', archivedKey]],
      'then read again, it alone'
    )
    await view.press({
      testId: `change-page-artifact-choice-${archivedKey}:proposal`,
    })
    assert.equal(
      view.find({ testId: `change-page-section-chevron-${archivedKey}:1` })
        ?.label,
      'Collapse Why'
    )
    await done(view)
  })
})

test("shows an archived change's own proposal once a page follows its change there, also where it was read before", async () => {
  await withHeartbeats(async (beat) => {
    const changes = versioned(activeOf(worker(6)))
    const archive = versioned(archiveOf(archivedAs(worker(6))))
    const { view } = await mountCountingOn('archived', {
      'openspec.changes': changes.answer,
      'openspec.archive': archive.answer,
      'openspec.document': (input: unknown) => {
        const { key } = input as { key: string }
        return {
          kind: 'document',
          text:
            key === archivedKey
              ? '## Archived\n\nText.\n'
              : '## Active\n\nText.\n',
        }
      },
    })
    await view.settled()
    const title = (key: string) =>
      view.find({ testId: `change-page-section-chevron-${key}:1` })?.label
    await openPage(view, archivedKey)
    await view.press({
      testId: `change-page-artifact-${archivedKey}:artifacts`,
    })
    beat()
    await view.settled()
    assert.equal(title(archivedKey), 'Collapse Archived')
    await view.press({ testId: 'change-page-back' })
    await showTab(view, 'active')
    await openPage(view, 'add-data-worker')
    await view.press({
      testId: 'change-page-artifact-add-data-worker:artifacts',
    })
    beat()
    await view.settled()
    assert.equal(title('add-data-worker'), 'Collapse Active')
    changes.give(activeOf())
    beat(5)
    await view.settled()
    assert.equal(pageTitle(view), 'add-data-worker Archived')
    beat()
    await view.settled()
    assert.equal(title(archivedKey), 'Collapse Archived')
    assert.deepEqual(documentRequests(view.host), [
      archivedKey,
      'add-data-worker',
      archivedKey,
    ])
    await done(view)
  })
})

test('goes back from a page that followed its change to the Active tab as it was, and reads the archive only while the page shows', async () => {
  await withHeartbeats(async (beat) => {
    const { view, archive, move, next, asked } = await mountOnPage(beat)
    await view.press({ testId: 'change-page-back' })
    // From "Active", the tab's state while no change has tasks left, through "Todo" to "Done".
    await showTab(view, 'active')
    await showTab(view, 'active')
    assert.deepEqual(
      [text(view, 'tab-active'), listed(view)],
      ['Done', ['add-data-worker']]
    )
    await openPage(view, 'add-data-worker')
    move()
    await next()
    assert.deepEqual(
      [pageTitle(view), asked()],
      ['add-data-worker Archived', ['openspec.changes', 'openspec.archive']]
    )
    // The page stays current, though the Active tab is the one selected.
    archive.give(archiveOf(archivedAs(worker(5))))
    await next()
    assert.deepEqual(asked(), ['openspec.changes', 'openspec.archive'])
    assert.ok(
      text(view, 'change-page-dashboard')?.includes('Tasks 5/6 +1'),
      'with a task unchecked since'
    )
    await view.press({ role: 'button', label: 'Refresh' })
    assert.deepEqual(
      asked(),
      ['openspec.changes', 'openspec.archive'],
      'Refresh reads both too'
    )

    await view.press({ testId: 'change-page-back' })
    assert.deepEqual(
      [currentTab(view), text(view, 'tab-active'), listed(view)],
      ['active', 'Done', []]
    )
    await next()
    assert.deepEqual(asked(), ['openspec.changes'], 'the active changes alone')
    await done(view)
  })
})

test('reads the archive for an archived page over the Active tab as the panel opens on it, and as Orca focuses its worktree', async () => {
  await withHeartbeats(async (beat) => {
    const { view, move, next } = await mountOnPage(beat)
    move()
    await next()
    const { plugin, workspace: workspaceState } = view.persisted
    await view.unmount()
    const archive = answersInTurn<ArchiveAnswer>()
    const again = await mountPanel({
      host: mockHost({
        requests: {
          'openspec.changes': activeOf(),
          'openspec.archive': archive.answer,
        },
      }),
      persisted: { plugin, workspace: workspaceState },
    })
    assert.deepEqual(
      requests(again),
      ['openspec.changes'],
      'no worktree is known yet'
    )
    const naming = again.emit(
      'workspace.changed',
      workspace('show-actual-changes')
    )
    await redrawn(again)
    assert.deepEqual(
      [currentTab(again), requests(again)],
      [undefined, ['openspec.changes', 'openspec.archive']]
    )
    assert.deepEqual(
      [pageTitle(again), spinners(again)],
      ['add-data-worker Archived', ['Reading changes']]
    )
    archive.land(0, archiveOf(archivedAs(worker(6))))
    await naming
    assert.ok(again.find({ testId: 'change-page-dashboard' }))

    await again.emit('workspace.changed', workspace('main'))
    await again.settled()
    assert.deepEqual(
      [currentTab(again), archiveReads(again)],
      ['active', 1],
      'nothing archived shows in "main"'
    )
    const focusing = again.emit(
      'workspace.changed',
      workspace('show-actual-changes')
    )
    await redrawn(again)
    assert.equal(archiveReads(again), 2)
    archive.land(1, archiveOf(archivedAs(worker(6))))
    await focusing
    assert.ok(again.find({ testId: 'change-page-dashboard' }))
    await again.press({ testId: 'change-page-back' })
    assert.equal(currentTab(again), 'active')
    await done(again)
  })
})

test('looks for the change of a page left open when Orca names its worktree only after the changes were read', async () => {
  const requested = {
    'openspec.changes': activeOf(),
    'openspec.archive': archiveOf(archivedAs(worker(6))),
  }
  const view = await mountPanel({
    host: mockHost({ requests: requested }),
    persisted: {
      plugin: {
        dataSource: 'worktree',
        ...scopeMemory(
          { page: 'add-data-worker' },
          'worktree:workspace-aleksei/main'
        ),
      },
    },
  })
  assert.deepEqual(
    [requests(view), pageTitle(view)],
    [['openspec.changes'], null],
    'no page is known yet'
  )
  await view.emit('workspace.changed', workspace('main'))
  await view.settled()
  assert.equal(pageTitle(view), 'add-data-worker Archived')
  assert.deepEqual(requests(view).slice(1), [
    'openspec.changes',
    'openspec.archive',
  ])
  await done(view)
})

test('follows a change back once its archive is undone, whichever list lands first, with no warning between', async () => {
  await withHeartbeats(async (beat) => {
    for (const first of ['changes', 'archive'] as const) {
      const { view, changes, archive } = await mountOverArchive()
      // It is archived, and the page follows.
      beat(5)
      await drawn()
      changes.land(1, activeOf())
      await redrawn(view)
      archive.land(1, archiveOf(olderTidyUp))
      archive.land(2, archiveOf(newerTidyUp, olderTidyUp))
      await view.settled()
      assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
      await view.press({
        testId: 'change-page-artifact-archive/2026-12-24-tidy-up:artifacts',
      })
      // Then its folder is moved back, and the next reload reads both lists.
      beat(5)
      await drawn()
      const land = {
        changes: () => changes.land(2, activeOf(change('tidy-up'))),
        archive: () => archive.land(3, archiveOf(olderTidyUp)),
      }
      land[first]()
      await redrawn(view)
      assert.deepEqual(
        [read(shownPage), warns(view)],
        ['archive/2026-12-24-tidy-up', false],
        `${first} first`
      )
      land[first === 'changes' ? 'archive' : 'changes']()
      await view.settled()
      assert.deepEqual(
        [pageTitle(view), warns(view)],
        ['tidy-up Active', false],
        `${first} first, then the other`
      )
      // With the choice made on the archived page.
      assert.equal(
        view.find({ testId: 'change-page-artifact-tidy-up:artifacts' })?.props
          .current,
        true
      )
      await view.press({ testId: 'change-page-back' })
      assert.equal(currentTab(view), 'archived', 'the tab it was opened over')
      await done(view)
    }
  })
})

test('keeps either page of an active and an archived change of one name over reloads that find both', async () => {
  await withHeartbeats(async (beat) => {
    for (const page of ['tidy-up', 'archive/2026-12-01-tidy-up']) {
      const { view, changes, archive, next, asked } = await mountOnPage(
        beat,
        change('tidy-up')
      )
      archive.give(archiveOf(olderTidyUp))
      if (page.startsWith('archive/')) {
        await view.press({ testId: 'change-page-back' })
        await showTab(view, 'archived')
        await openPage(view, page)
      }
      for (let reload = 0; reload < 3; reload++) {
        await next()
        assert.deepEqual(
          [read(shownPage), warns(view)],
          [page, false],
          `${page}, reload ${reload + 1}`
        )
      }
      // Nor does a new version of either list move it.
      changes.give(activeOf(change('tidy-up'), change('update-readme')))
      archive.give(archiveOf(olderTidyUp))
      await next()
      assert.deepEqual([read(shownPage), warns(view)], [page, false])
      asked()
      await done(view)
    }
  })
})

test("warns on an archived page once neither list has its change, stays so, and follows a later reload's find", async () => {
  await withHeartbeats(async (beat) => {
    for (const [found, shown] of [
      ['archive', 'add-data-worker Archived'],
      ['active', 'add-data-worker Active'],
    ]) {
      const { view, draws, changes, archive, move, next } =
        await mountOnPage(beat)
      move()
      await next()
      assert.equal(read(shownPage), archivedKey)
      archive.give(archiveOf())
      await next()
      assert.deepEqual(
        [pageTitle(view), warns(view)],
        ['add-data-worker Archived', true]
      )
      assert.equal(
        view.find({ testId: 'change-page-gone' })?.props.title,
        'No longer in the archive'
      )
      draws()
      await next()
      assert.deepEqual(
        [warns(view), draws()],
        [true, 0],
        'in place, and drawn no more'
      )
      if (found === 'archive') move()
      else changes.give(activeOf(worker(6)))
      await next()
      assert.deepEqual([pageTitle(view), warns(view)], [shown, false])
      await done(view)
    }
  })
})

test('follows back to the active change with the whole name of its folder before one with the name after its date', async () => {
  await withHeartbeats(async (beat) => {
    const name = '2026-12-17-tidy-up'
    const { view, changes, archive, move, next } = await mountOnPage(
      beat,
      change(name)
    )
    move(name)
    await next()
    assert.equal(read(shownPage), `archive/${name}`)
    archive.give(archiveOf())
    changes.give(activeOf(change('tidy-up'), change(name)))
    await next()
    assert.equal(read(shownPage), name)
    await done(view)
  })
})

test("warns on a reopened archived page when the archive's first read fails, and shows the change once one works", async () => {
  await withHeartbeats(async (beat) => {
    const archive = versioned(archiveOf(archivedAs(worker(6))))
    archive.fail(archiveDenied)
    const view = await mountPanel({
      host: mockHost({
        requests: {
          'openspec.changes': activeOf(),
          'openspec.archive': archive.answer,
        },
      }),
      persisted: {
        plugin: {
          dataSource: 'worktree',
          ...scopeMemory(
            { page: archivedKey },
            'worktree:workspace-aleksei/main'
          ),
        },
      },
    })
    await view.emit('workspace.changed', workspace('main'))
    await view.settled()
    assert.deepEqual(
      [pageTitle(view), warns(view), spinners(view)],
      ['add-data-worker Archived', true, []]
    )
    archive.fail('')
    beat(5)
    await view.settled()
    assert.equal(warns(view), false)
    assert.ok(view.find({ testId: 'change-page-dashboard' }))
    await done(view)
  })
})

test('drops a look whose change came back, or whose page was opened anew, before the archive answered', async () => {
  await withHeartbeats(async (beat) => {
    for (const reopened of [false, true]) {
      const archive = answersInTurn<ArchiveAnswer>()
      const changes = versioned(activeOf(worker(6)))
      const view = await mountWithArchive(changes.answer, archive.answer, {
        tab: 'active',
      })
      await openPage(view, 'add-data-worker')
      changes.give(activeOf())
      beat(5)
      await redrawn(view)
      assert.deepEqual(
        [archiveReads(view), spinners(view)],
        [1, ['Reading changes']]
      )
      const leaving = reopened
        ? view.press({ testId: 'change-page-back' })
        : null
      await drawn()
      changes.give(activeOf(worker(6)))
      beat(5)
      await redrawn(view)
      const opening = reopened
        ? view.press({ testId: 'changes-open-add-data-worker' })
        : null
      await redrawn(view)
      assert.equal(pageTitle(view), 'add-data-worker Active')
      // The archive as it was meanwhile, before the change was moved back.
      archive.land(0, archiveOf(archivedAs(worker(6))))
      await Promise.all([leaving, opening])
      await view.settled()
      assert.deepEqual(
        [pageTitle(view), warns(view)],
        ['add-data-worker Active', false],
        `reopened: ${reopened}`
      )
      assert.ok(view.find({ testId: 'change-page-dashboard' }))
      await done(view)
    }
  })
})

/** An archive whose list leaves out its `older` oldest changes. */
const cutArchive = (older: number, ...changes: Change[]): ArchiveAnswer => ({
  kind: 'changes',
  changes,
  older,
})

test('keeps the page of a change too old for the archive list, though an active change has its name', async () => {
  await withHeartbeats(async (beat) => {
    // The list ends within the day of the change, or after it: either way the change may be among those left out.
    for (const last of ['2026-02-01-newer', '2026-01-10-other']) {
      const { view, changes, archive, next } = await mountOnPage(
        beat,
        change('tidy-up')
      )
      archive.give(
        cutArchive(
          1,
          archivedAs(change('newest')),
          archivedAs(change('last'), last)
        )
      )
      await view.press({ testId: 'change-page-back' })
      openFromFooter('archive/2026-01-10-tidy-up')
      await view.settled()
      for (let reload = 0; reload < 2; reload++) {
        assert.deepEqual(
          [read(shownPage), warns(view)],
          ['archive/2026-01-10-tidy-up', true],
          `last: ${last}`
        )
        await next()
      }
      // Nor does a new version of either list move it.
      changes.give(activeOf(change('tidy-up'), change('update-readme')))
      await next()
      assert.equal(read(shownPage), 'archive/2026-01-10-tidy-up')
      await done(view)
    }
  })
})

test('follows a change back from an archive too long to list whole, where the list would still have it', async () => {
  await withHeartbeats(async (beat) => {
    const { view, changes, archive, move, next } = await mountOnPage(
      beat,
      change('tidy-up')
    )
    move()
    await next()
    assert.equal(read(shownPage), 'archive/2026-12-24-tidy-up')
    changes.give(activeOf(change('tidy-up')))
    archive.give(cutArchive(7, archivedAs(change('last'), '2026-12-23-last')))
    await next()
    assert.deepEqual([pageTitle(view), warns(view)], ['tidy-up Active', false])
    await done(view)
  })
})
