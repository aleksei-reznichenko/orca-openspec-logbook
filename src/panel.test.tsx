import { mock } from 'node:test'
import { set } from 'orca'
import { assert, hostError, mockHost, mount, test } from 'orca/testing'
import type { MockRequests, MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import * as panel from './panel'
import { panelData } from './panel'
import type { ArchiveAnswer, ChangesAnswer } from './protocol'
import { refreshing } from './refresh'
import { changeKey } from './changes'
import type { Change } from './changes'
import { sampleArchivedChanges, sampleChanges } from './sample-changes'

/** A change with its counts only: no artifacts and no task groups. */
function summary(name: string, completedTasks: number, totalTasks: number): Change {
  const status = totalTasks === 0 ? 'no-tasks' : completedTasks === totalTasks ? 'complete' : 'in-progress'
  return { name, completedTasks, totalTasks, lastModified: new Date().toISOString(), status, artifacts: [], taskGroups: [] }
}

type Drawn = TreeSnapshot | string | null
type Matcher = (element: TreeSnapshot) => boolean

/** The elements from the root down to the first one `matches` accepts, or null if none does. */
function chainTo(node: Drawn, matches: Matcher, above: TreeSnapshot[] = []): TreeSnapshot[] | null {
  if (node === null || typeof node === 'string') return null
  const chain = [...above, node]
  if (matches(node)) return chain
  for (const child of node.children ?? []) {
    const found = chainTo(child, matches, chain)
    if (found) return found
  }
  return null
}

const isHeader: Matcher = (element) => element.key === 'header'
const isRefreshButton: Matcher = (element) =>
  element.type === 'IconButton' && element.props?.label === 'Refresh'
const isSpinner: Matcher = (element) => element.type === 'Spinner'

/** The innermost `Row` in a chain. */
const rowOf = (chain: TreeSnapshot[]) => [...chain].reverse().find((element) => element.type === 'Row')

/** Whether the element `matches` accepts sits in the header row, in the row's last slot. */
function endsHeaderRow(tree: Drawn, matches: Matcher): boolean {
  const headerChain = chainTo(tree, isHeader)
  const chain = chainTo(tree, matches)
  const row = headerChain && rowOf(headerChain)
  if (!chain || !row || rowOf(chain) !== row) return false
  return row.children?.at(-1) === chain[chain.indexOf(row) + 1]
}

test('pins the header, with its title, and the views under it above the scrolling body', async () => {
  const view = await mount(panel)
  const chain = chainTo(view.tree(), isHeader)
  assert.ok(chain, 'the header is drawn')
  const keys = (element: TreeSnapshot | undefined) =>
    element?.children?.map((child) => (typeof child === 'object' ? child?.key : child))

  // The root fills the panel, so the body, not Orca's container, is what scrolls. It holds the
  // header, the sample changes' title row, the views under it and the body; there is no footer.
  assert.equal(chain[0].props?.height, '100%')
  assert.deepEqual(keys(chain[0]), ['header', 'worktree-title', 'top-views', 'body'])
  assert.equal(view.find({ testId: 'footer' }), null, 'no footer')
  // A header or the views inside anything that scrolls would scroll out of view with it.
  const topChain = chainTo(view.tree(), (element) => element.key === 'top-views') ?? []
  const scrollingAncestors = [...chain, ...topChain].filter((element) => element.props?.scroll !== undefined)
  assert.deepEqual(scrollingAncestors.map((element) => element.key ?? element.type), [])
  assert.equal(view.find({ testId: 'body' })?.props.scroll, 'y')
  // The header holds the title and, at the other end, its icon buttons.
  assert.deepEqual(keys(chain.at(-1)), ['title', 'header-buttons'])
  assert.equal(chain.at(-1)?.props?.justify, 'between')
  const title = view.findAll({ type: 'Text' }).filter((text) => text.path.includes('/header/title/'))
  assert.deepEqual(
    title.map((text) => [text.text, text.props.size, text.props.weight, text.props.muted]),
    [
      ['OpenSpec', 'xs', 'semibold', undefined],
      ['·', 'xs', undefined, true],
      ['Sample', 'xs', undefined, true]
    ],
    'the 12px title, then the sample changes named, muted'
  )
  assert.equal(view.findAll({ type: 'Separator' }).filter((line) => line.path.includes('/header/')).length, 0, 'no divider')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('switches between Changes and Specs with list rows under the title', async () => {
  const view = await mount(panel)
  const items = () => view.findAll({ type: 'ListItem' }).filter((item) => item.key?.startsWith('top-view-'))
  const current = () => items().map((item) => item.props.current === true)
  const labels = () =>
    view
      .findAll({ type: 'Text' })
      .filter((text) => text.path.includes('/top-views/'))
      .map((text) => [text.text, text.props.size, text.props.weight, text.props.muted, text.props.truncate])
  const empty = () => view.find({ type: 'EmptyState' })?.props.description
  const title = () => view.find({ testId: 'title' })?.text

  assert.deepEqual(items().map((item) => item.text), ['Changes', 'Specs'])
  assert.deepEqual(view.findAll({ type: 'Button' }).map((button) => button.text), ['Archive'], 'no buttons for the views, only the Archive button')
  assert.ok(items().every((item) => !item.path.includes('/body/')), 'outside the scrolling body')
  // 12px labels, muted unless their view shows, that truncate when the row runs short of room.
  assert.deepEqual(labels(), [
    ['Changes', 'xs', 'medium', false, true],
    ['Specs', 'xs', 'medium', true, true]
  ])
  // Each row takes an equal share of the width; its content is 12px tall, so the row is 24px.
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.grow === true && node.props?.width === 0).length,
    2
  )
  assert.equal(nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 12).length, 2)
  // Labels sit in the middle of their rows, in boxes no wider than the row, so they still truncate.
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 12 && node.props?.align === 'center').length,
    2
  )
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 16 && node.props?.maxWidth === '100%').length,
    2
  )
  assert.deepEqual(current(), [true, false], 'Changes is shown first, its row current')
  assert.ok(view.find({ testId: 'changes-list' })?.path.includes('/body/'), 'its list in the scrolling body')

  // A press shows the view and makes its row current; the title stays as it is.
  await view.press({ testId: 'top-view-specs' })
  assert.deepEqual(current(), [false, true])
  assert.deepEqual(labels().map(([text, , , muted]) => [text, muted]), [['Changes', true], ['Specs', false]])
  assert.equal(empty(), 'Specs will show up here.')
  assert.equal(view.find({ testId: 'changes-list' }), null, "Specs' content replaces the Changes list")
  assert.ok(view.find({ testId: 'specs-tree-empty' })?.path.includes('/body/'), 'below the views, in the body')
  assert.equal(title(), 'OpenSpec · Sample')

  // They stay over the gallery, with none current, and a press leaves it.
  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'top-views' }), 'over the gallery too')
  assert.deepEqual(current(), [false, false])
  assert.equal(title(), 'OpenSpec')
  await view.press({ testId: 'top-view-changes' })
  assert.equal(view.find({ testId: 'gallery' }), null, 'the gallery closes')
  assert.ok(view.find({ testId: 'changes-list' }), 'and Changes shows')
  assert.deepEqual(current(), [true, false])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('puts a Refresh button at the end of the header row', async () => {
  const view = await mount(panel)
  const button = view.find({ role: 'button', label: 'Refresh' })
  assert.ok(button, 'a button labeled Refresh is drawn')
  assert.equal(button.props.size, 'xs')
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton), 'the button ends the header row')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('pressing Refresh reloads without errors', async () => {
  const view = await mount(panel)
  await view.press({ role: 'button', label: 'Refresh' })

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  // The load resolves at once, so the button is back when the press settles.
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'the button is back')
  await view.unmount()
})

test('shows the empty state in a view without data, also after a refresh', async () => {
  const view = await mount(panel)
  const emptyState = () => view.find({ type: 'EmptyState', label: 'Nothing to show yet' })

  // Changes opens on its sample changes; Specs has no data yet.
  assert.equal(emptyState(), null, 'Changes shows its list, not the empty state')
  await view.press({ testId: 'top-view-specs' })
  assert.ok(emptyState(), 'the empty state is drawn for Specs')
  assert.equal(emptyState()?.props.description, 'Specs will show up here.')
  // Below the header, in the scrolling body.
  assert.match(view.find({ testId: 'body' })?.text ?? '', /Nothing to show yet/)

  await view.press({ role: 'button', label: 'Refresh' })
  assert.ok(emptyState(), 'the empty state is drawn after a refresh')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows each view's own empty state, from the first show on", async () => {
  // Nothing in any view, set before any press while the panel still shows the view it opened on.
  // (Mounting starts every atom over, so setting it beforehand would not stick.)
  const view = await mount(panel)
  set(panelData, { changes: [], archive: [], specs: [] })
  await view.settled()
  const emptyStates = () => view.findAll({ type: 'EmptyState' })
  const shown = () => emptyStates().map((state) => [state.props.title, state.props.description])
  const inBody = () => emptyStates().every((state) => state.path.includes('/body/'))

  assert.deepEqual(shown(), [['Nothing to show yet', 'Active changes will show up here.']], 'Changes, on first show')
  assert.ok(inBody(), 'below the header and the views row')
  await view.press({ testId: 'top-view-specs' })
  assert.deepEqual(shown(), [['Nothing to show yet', 'Specs will show up here.']])
  assert.ok(inBody())

  // A reload that brings nothing leaves the same empty state.
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(shown(), [['Nothing to show yet', 'Specs will show up here.']], 'the same after a reload')

  // A view with something to show has no empty state.
  set(panelData, { changes: [summary('add-change-list', 0, 13)], archive: [], specs: [] })
  await view.settled()
  await view.press({ testId: 'top-view-changes' })
  assert.deepEqual(shown(), [], 'Changes, now with a change')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows a spinner in place of the button while refreshing', async () => {
  const view = await mount(panel)
  set(refreshing, true)
  await view.settled()

  assert.equal(view.find({ role: 'button', label: 'Refresh' }), null)
  assert.equal(view.find({ type: 'Spinner' })?.props.label, 'Refreshing')
  assert.ok(endsHeaderRow(view.tree(), isSpinner), 'the spinner takes the button slot')

  set(refreshing, false)
  await view.settled()
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'the button comes back')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows loaded changes as links and specs as a list-row tree', async () => {
  const view = await mount(panel)
  set(panelData, {
    changes: [summary('add-view-switcher', 2, 8)],
    archive: [],
    specs: [{ key: 'sidebar-panel', label: 'sidebar-panel', count: '6' }]
  })
  await view.settled()
  assert.equal(view.find({ type: 'EmptyState' }), null, 'no empty state once there are rows')
  assert.equal(view.find({ testId: 'changes-row-add-view-switcher' })?.text, 'add-view-switcher 2/8')
  // The first incomplete change shows its details from the start; its details button hides them.
  // Without artifacts, its details start with its progress row.
  assert.ok(view.find({ testId: 'changes-progress-add-view-switcher' }), 'its details show')
  await view.press({ testId: 'changes-details-add-view-switcher' })
  assert.equal(view.find({ testId: 'changes-progress-add-view-switcher' }), null, 'a pressed details button hides them')

  await view.press({ testId: 'top-view-specs' })
  assert.equal(view.find({ testId: 'specs-tree-item-sidebar-panel' })?.text, 'sidebar-panel 6')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('switches the pane between the views and the component gallery from the header', async () => {
  const view = await mount(panel)
  const switchButton = () => view.find({ testId: 'gallery-switch' })
  const headerButtons = () =>
    view.findAll({ type: 'IconButton' }).filter((button) => button.path.includes('/header-buttons/')).map((button) => button.label)
  assert.ok(view.find({ testId: 'body' }), 'the views show first')
  assert.equal(view.find({ testId: 'gallery' }), null, 'without the gallery')
  assert.deepEqual([switchButton()?.type, switchButton()?.props.icon, switchButton()?.props.size], ['IconButton', 'package', 'xs'])
  assert.deepEqual(
    headerButtons(),
    ['Show component gallery', "Show this worktree's changes", 'Refresh'],
    'the switches come before Refresh'
  )
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton), 'Refresh still ends the header row')

  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'gallery' }), 'the gallery shows')
  assert.equal(view.find({ testId: 'body' }), null, 'in place of the views')
  assert.equal(view.find({ testId: 'gallery-body' })?.props.scroll, 'y', 'it scrolls below the header')
  assert.equal(switchButton()?.label, 'Hide component gallery')
  assert.equal(switchButton()?.props.variant, 'solid', 'the switch is filled while the gallery shows')

  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'body' }), 'the views come back')
  assert.equal(view.find({ testId: 'gallery' }), null)
  assert.equal(switchButton()?.props.variant, 'ghost')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

/** The drawn nodes under the one keyed `key` (itself included) that pass `match`. Unlike find and
 *  findAll, the drawn tree also holds layout boxes. */
function nodesUnder(node: Drawn, key: string, match: Matcher, inside = false): TreeSnapshot[] {
  if (node === null || typeof node === 'string') return []
  const within = inside || node.key === key
  return [
    ...(within && match(node) ? [node] : []),
    ...(node.children ?? []).flatMap((child) => nodesUnder(child, key, match, within))
  ]
}

test("draws the component gallery over a change's page and back, or leaves for a pressed view", async () => {
  const view = await mount(panel)
  set(panelData, { changes: [summary('add-view-switcher', 2, 8)], archive: [], specs: [] })
  await view.settled()
  const titleText = () => view.find({ testId: 'title' })?.text

  // Hiding the gallery returns to the page it was drawn over.
  await view.press({ testId: 'changes-link-add-view-switcher' })
  assert.ok(view.find({ testId: 'change-page-title' }), 'the page shows')
  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'gallery' }), 'the gallery shows')
  assert.equal(view.find({ testId: 'change-page-title' }), null, 'over the page')
  assert.ok(view.find({ testId: 'top-views' }), 'under the views row, as anywhere')
  assert.equal(titleText(), 'OpenSpec', 'no " · Changes" while the gallery shows')
  await view.press({ testId: 'gallery-switch' })
  assert.equal(view.find({ testId: 'gallery' }), null)
  assert.equal(view.find({ testId: 'change-page-title' })?.text, 'add-view-switcher', 'back on the page')
  assert.equal(titleText(), 'OpenSpec · Changes')

  // Pressing a view from the gallery closes the page as well, landing on that view.
  await view.press({ testId: 'gallery-switch' })
  await view.press({ testId: 'top-view-specs' })
  assert.equal(view.find({ testId: 'gallery' }), null, 'the gallery closes')
  assert.equal(view.find({ testId: 'change-page-title' }), null, 'and the page with it')
  assert.ok(view.find({ testId: 'specs-tree-empty' }), 'Specs shows')
  assert.equal(titleText(), 'OpenSpec · Sample')
  await view.press({ testId: 'top-view-changes' })
  assert.ok(view.find({ testId: 'changes-list' }), 'Changes shows its list, not the page')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

/** A focused workspace as Orca describes it. */
function workspace(displayName: string, branch = `aleksei/${displayName || 'unnamed'}`) {
  return { context: { workspaceId: 'workspace-1', branch, displayName, terminals: [] } }
}

/** The keys of the panel root's children. */
function rootKeys(view: Awaited<ReturnType<typeof mount>>) {
  const root = view.tree()
  return root && typeof root === 'object' ? (root.children ?? []).map((child) => (child && typeof child === 'object' ? child.key : child)) : []
}

test("names the focused worktree on the main layout while its changes show: \"Worktree\" in the header, and its name in the title row above the views", async () => {
  const view = await mountOnWorktree({ kind: 'changes', changes: [summary('add-view-switcher', 2, 8), summary('update-readme', 0, 2)] })
  const title = () => view.find({ testId: 'worktree-title' })
  const name = () => view.findAll({ type: 'Text' }).find((text) => text.path.includes('/worktree-title/'))
  const nameText = () => (title() ? name()?.text : null)
  const header = () => view.find({ testId: 'title' })?.text
  const withTitle = ['header', 'worktree-title', 'top-views', 'body']
  const withoutTitle = ['header', 'top-views', 'body']

  // Until Orca names the focused workspace: no title row, and "OpenSpec" alone in the header.
  assert.deepEqual([title(), header(), rootKeys(view)], [null, 'OpenSpec', withoutTitle])

  // Then the header names the page, "Worktree", as a change's page's names "Changes"; and the
  // worktree's name takes the title row between the header and the views, as a change's name does
  // between the header and its artifacts: pinned with them, 4px apart, above the scrolling body.
  await view.emit('workspace.changed', workspace('open-change-view'))
  assert.deepEqual([header(), rootKeys(view)], ['OpenSpec · Worktree', withTitle])
  // 16px, the full text colour and shortened to fit, in a box that grows from zero width, so it
  // starts at the left edge and leaves the row's button its room.
  assert.deepEqual(
    [name()?.text, name()?.props.size, name()?.props.weight, name()?.props.muted ?? false, name()?.props.truncate],
    ['open-change-view', 'md', undefined, false, true]
  )
  const row = (view.tree() as TreeSnapshot).children?.find((child) => typeof child === 'object' && child?.key === 'worktree-title') as
    | TreeSnapshot
    | undefined
  const nameBox = row?.children?.find((child) => typeof child === 'object' && child?.type === 'Box') as TreeSnapshot | undefined
  assert.deepEqual([row?.props?.direction, row?.props?.align, nameBox?.props?.grow, nameBox?.props?.width], ['row', 'center', true, 0])
  assert.ok(!title()?.path.includes('/body/'), 'not in what scrolls')
  assert.equal(view.find({ testId: 'body' })?.props.scroll, 'y')
  // The list of its changes follows, in the body.
  assert.ok(view.find({ testId: 'changes-row-add-view-switcher' })?.path.includes('/body/'))

  // A workspace without a name of its own shows its branch; a newly focused one, its own name.
  await view.emit('workspace.changed', workspace('', 'aleksei/no-name'))
  assert.equal(nameText(), 'aleksei/no-name')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(nameText(), 'main')

  // In every view: Specs as well as Changes.
  for (const other of ['specs', 'changes']) {
    await view.press({ testId: `top-view-${other}` })
    assert.deepEqual([nameText(), header(), rootKeys(view)], ['main', 'OpenSpec · Worktree', withTitle], other)
  }
  // Not on a change's page, which has the change's name for its title and "Changes" in the header,
  // and not under the component gallery, which names no page.
  await view.press({ testId: 'changes-link-add-view-switcher' })
  assert.deepEqual([title(), header()], [null, 'OpenSpec · Changes'])
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual([nameText(), header()], ['main', 'OpenSpec · Worktree'])
  await view.press({ testId: 'gallery-switch' })
  assert.deepEqual([title(), header()], [null, 'OpenSpec'])
  await view.press({ testId: 'gallery-switch' })
  assert.deepEqual([nameText(), header()], ['main', 'OpenSpec · Worktree'])

  // With no workspace focused, the title row goes, and "Worktree" with it.
  await view.emit('workspace.changed', { context: null })
  assert.deepEqual([title(), header(), rootKeys(view)], [null, 'OpenSpec', withoutTitle])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

// The data switch, and the focused worktree's changes it shows (the panel-data capability).

/** The worker's answer listing changes of the given names, each with 1 of its 2 tasks checked. */
function changesAnswer(...names: string[]): ChangesAnswer {
  return { kind: 'changes', changes: names.map((name) => summary(name, 1, 2)) }
}

/** Mounts the panel as after the person chose the worktree's changes, the worker answering with `answer`. */
function mountOnWorktree(answer: MockRequests['openspec.changes'], options: MountOptions = {}) {
  const host = options.host ?? mockHost({ requests: { 'openspec.changes': answer } })
  return mount(panel, { ...options, host, persisted: { plugin: { dataSource: 'worktree' } } })
}

/** An answer the test lets land, or fail, when it chooses. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<T>((settle, refuse) => {
    resolve = settle
    reject = refuse
  })
  return { promise, resolve, reject }
}

/**
 * Lets the panel draw while an answer is still pending. An awaited act (a press, an event) waits for
 * every pending answer, so the test starts the act, looks with this, and only then lets the answer land.
 */
async function drawn(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Lets the panel draw an answer that landed while others are still pending: the acts under way wait
 * for those before drawing again, but a new wait draws first.
 */
async function redrawn(view: TestPanel): Promise<void> {
  void view.settled()
  await drawn()
}

/** The names of the changes the Changes view lists, in order. */
function listed(view: TestPanel): string[] {
  return view
    .findAll({ type: 'Link' })
    .filter((link) => link.key?.startsWith('changes-link-'))
    .map((link) => link.text)
}

/** The spinners drawn, by label: "Reading changes" in the body, "Refreshing" in the header. */
const spinners = (view: TestPanel) => view.findAll({ type: 'Spinner' }).map((spinner) => spinner.props.label)

/** The names of the worker requests the panel made. */
const requests = (view: TestPanel) => view.host.callsOf('plugin.request').map((params) => (params as { name: string }).name)

/** The data switch as [icon, size, variant, name, tooltip]; Orca shows the name as its tooltip. */
function dataSwitch(view: TestPanel) {
  const button = view.find({ testId: 'data-switch' })
  return [button?.props.icon, button?.props.size, button?.props.variant, button?.label, button?.props.tooltip]
}

const offersWorktree = ['database', 'xs', 'ghost', "Show this worktree's changes", undefined]
const offersSample = ['database', 'xs', 'solid', 'Show sample changes', undefined]

/** The header title's texts, as [text, muted]. */
const headerTitle = (view: TestPanel) =>
  view
    .findAll({ type: 'Text' })
    .filter((text) => text.path.includes('/header/title/'))
    .map((text) => [text.text, text.props.muted ?? false])

test('puts the data switch right before Refresh, or before the spinner that takes its place', async () => {
  const view = await mount(panel)
  const headerButtons = () => {
    const box = chainTo(view.tree(), (element) => element.key === 'header-buttons')?.at(-1)
    return (box?.children ?? []).map((child) => (typeof child === 'object' && child !== null ? child.key : child))
  }
  assert.deepEqual(headerButtons(), ['gallery-switch', 'data-switch', 'refresh-slot'])
  assert.ok(endsHeaderRow(view.tree(), isRefreshButton))
  set(refreshing, true)
  await view.settled()
  assert.deepEqual(headerButtons(), ['gallery-switch', 'data-switch', 'refresh-slot'])
  assert.ok(endsHeaderRow(view.tree(), isSpinner))
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("switches the Changes view between the sample changes and the worktree's, filling the switch while the worktree's show", async () => {
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host })
  const samples = sampleChanges.map((change) => change.name)

  // First show: the sample changes, and a ghost switch offering the worktree's.
  assert.deepEqual([listed(view), dataSwitch(view), requests(view)], [samples, offersWorktree, []])
  await view.press({ testId: 'data-switch' })
  assert.deepEqual([listed(view), dataSwitch(view), requests(view)], [['show-actual-changes'], offersSample, ['openspec.changes']])
  assert.equal(view.persisted.plugin.dataSource, 'worktree', 'the choice is kept')
  // Back: the sample changes again, without asking the worker.
  await view.press({ testId: 'data-switch' })
  assert.deepEqual([listed(view), dataSwitch(view), requests(view)], [samples, offersWorktree, ['openspec.changes']])
  assert.equal(view.persisted.plugin.dataSource, 'sample')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('opens on the changes the person chose last, across panel runs', async () => {
  // After a restart, on the worktree's changes: they are read at once.
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host, persisted: { plugin: { dataSource: 'worktree' } } })
  assert.deepEqual([listed(view), dataSwitch(view), requests(view)], [['show-actual-changes'], offersSample, ['openspec.changes']])
  // Switched back to the sample changes, the next run opens on them.
  await view.press({ testId: 'data-switch' })
  const kept = view.persisted.plugin
  await view.unmount()
  const again = await mount(panel, { host: mockHost(), persisted: { plugin: kept } })
  assert.deepEqual([listed(again), dataSwitch(again), requests(again)], [sampleChanges.map((change) => change.name), offersWorktree, []])
  await again.unmount()
})

test("closes a change's page when the data switch is pressed, showing the other changes", async () => {
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host })
  await view.press({ testId: 'changes-link-add-data-worker' })
  assert.equal(view.find({ testId: 'change-page-title' })?.text, 'add-data-worker')
  await view.press({ testId: 'data-switch' })
  assert.equal(view.find({ testId: 'change-page-title' }), null, 'the page closes')
  assert.deepEqual(listed(view), ['show-actual-changes'], "the worktree's changes show")
  await view.press({ testId: 'changes-link-show-actual-changes' })
  await view.press({ testId: 'data-switch' })
  assert.equal(view.find({ testId: 'change-page-title' }), null)
  assert.deepEqual(listed(view), sampleChanges.map((change) => change.name))
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('marks the sample changes: "OpenSpec · Sample" in the header and "Sample changes" above the views, focused worktree or not', async () => {
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host })
  const titleRow = () => view.findAll({ type: 'Text' }).find((text) => text.path.includes('/worktree-title/'))
  const sample = [['OpenSpec', false], ['·', true], ['Sample', true]]
  const marked = () => [headerTitle(view), titleRow()?.text, titleRow()?.props.size, rootKeys(view)]
  const withTitle = ['header', 'worktree-title', 'top-views', 'body']

  // The title row comes right under the header, and the views row right under it, with the
  // changes' expand button at its end in the Changes view.
  assert.deepEqual(marked(), [sample, 'Sample changes', 'md', withTitle])
  assert.ok(view.find({ testId: 'changes-toggle' })?.path.includes('/worktree-title/'))
  // A focused worktree doesn't name the sample changes.
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.deepEqual(marked(), [sample, 'Sample changes', 'md', withTitle])
  await view.press({ testId: 'top-view-specs' })
  assert.deepEqual(marked(), [sample, 'Sample changes', 'md', withTitle], 'in every view')
  await view.press({ testId: 'top-view-changes' })
  // Not on a change's page, which names the page "Changes".
  await view.press({ testId: 'changes-link-add-data-worker' })
  assert.deepEqual([headerTitle(view), titleRow()], [[['OpenSpec', false], ['·', true], ['Changes', true]], undefined])
  await view.press({ testId: 'change-page-back' })

  // The worktree's changes: neither mark, but "Worktree" and the worktree's name.
  await view.press({ testId: 'data-switch' })
  assert.deepEqual(marked(), [[['OpenSpec', false], ['·', true], ['Worktree', true]], 'show-actual-changes', 'md', withTitle])
  assert.equal(view.find({ text: /Sample/ }), null)
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('reads the worktree\'s changes at once on a switch, with "Reading changes" in their place and no empty state until the answer', async () => {
  const answer = deferred<ChangesAnswer>()
  const host = mockHost({ requests: { 'openspec.changes': () => answer.promise } })
  const view = await mount(panel, { host })
  const pressing = view.press({ testId: 'data-switch' })
  await drawn()
  assert.deepEqual([spinners(view), requests(view)], [['Reading changes'], ['openspec.changes']])
  assert.ok(view.find({ type: 'Spinner' })?.path.includes('/body/'), 'in the body, in place of the list')
  assert.deepEqual([listed(view), view.find({ type: 'EmptyState' })], [[], null])
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'Refresh stays')
  // "Empty state on first show": a worktree without active changes.
  answer.resolve({ kind: 'changes', changes: [] })
  await pressing
  assert.deepEqual(spinners(view), [])
  assert.deepEqual(
    [view.find({ type: 'EmptyState' })?.props.title, view.find({ type: 'EmptyState' })?.props.description],
    ['Nothing to show yet', 'Active changes will show up here.']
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
    [{ kind: 'changes', changes: [] }, 'Active changes will show up here.']
  ]
  for (const [answer, reason] of cases) {
    const view = await mountOnWorktree(answer)
    assert.deepEqual([view.find({ type: 'EmptyState' })?.props.description, spinners(view)], [reason, []], answer.kind)
    // The other view keeps its own.
    await view.press({ testId: 'top-view-specs' })
    assert.equal(view.find({ type: 'EmptyState' })?.props.description, 'Specs will show up here.')
    assert.deepEqual(view.errors, [])
    await view.unmount()
    if (answer.kind === 'changes') continue
    // The same with the Archive button on.
    const host = mockHost({ requests: { 'openspec.changes': answer, 'openspec.archive': answer } })
    const on = await mount(panel, { host, persisted: { plugin: { dataSource: 'worktree', showArchive: true } } })
    assert.deepEqual([on.find({ type: 'EmptyState' })?.props.description, spinners(on)], [reason, []], `${answer.kind}, with the archive`)
    assert.deepEqual(on.errors, [])
    await on.unmount()
  }
})

test("reads the worktree's changes again from Refresh, with Refresh's spinner and the list in place", async () => {
  const answers = [changesAnswer('add-data-worker'), deferred<ChangesAnswer>()] as const
  let asked = 0
  const view = await mountOnWorktree(() => (asked++ === 0 ? answers[0] : answers[1].promise))
  assert.deepEqual(listed(view), ['add-data-worker'])
  const pressing = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  assert.deepEqual([spinners(view), listed(view)], [['Refreshing'], ['add-data-worker']])
  answers[1].resolve(changesAnswer('add-data-worker', 'update-readme'))
  await pressing
  assert.deepEqual([spinners(view), listed(view), requests(view).length], [[], ['add-data-worker', 'update-readme'], 2])
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'the button is back')
  await view.unmount()
})

test('refreshes the sample changes without asking the worker', async () => {
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host })
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual([requests(view), listed(view)], [[], sampleChanges.map((change) => change.name)])
  await view.unmount()
})

// Read failures.

/** The warning that a read failed, of the active changes or of the archive, as [tone, title, the reason under the title], or null. */
function failure(view: TestPanel, key: 'changes-error' | 'archive-error' = 'changes-error') {
  const callout = view.find({ testId: key })
  const reason = view.findAll({ type: 'Text' }).find((text) => text.path.includes(`/${key}/`))
  return callout ? [callout.props.tone, callout.props.title, reason?.text] : null
}

const denied = "EACCES: permission denied, scandir '/repo/openspec/changes'"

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
  assert.deepEqual(listed(view), ['add-data-worker'], 'the last changes still show')
  const failed = chainTo(view.tree(), (element) => element.key === 'changes-failed')?.at(-1)
  assert.deepEqual(
    (failed?.children ?? []).map((child) => (typeof child === 'object' && child !== null ? child.key : child)),
    ['changes-error', 'changes-list'],
    'above the list'
  )
  assert.ok(view.find({ testId: 'changes-error' })?.path.includes('/body/'))
  fail = false
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual([failure(view), listed(view)], [null, ['add-data-worker']], 'the warning goes once a read works')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows the warning alone when the first read fails', async () => {
  const view = await mountOnWorktree(() => {
    throw hostError('action_failed', denied)
  })
  assert.deepEqual(failure(view), ['warning', "Couldn't read changes", denied])
  assert.deepEqual([listed(view), spinners(view), view.find({ type: 'EmptyState' })], [[], [], null])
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
    fail: (n: number, reason: string) => pending[n]?.reject(hostError('action_failed', reason))
  }
}

test("reads the newly focused worktree's changes at once, closing an open page, with \"Reading changes\" until they land", async () => {
  const worker = answersInTurn()
  const mounting = mountOnWorktree(worker.answer)
  await drawn()
  worker.land(0, changesAnswer('show-actual-changes'))
  const view = await mounting
  // Orca first sends the context the panel opened on, already read.
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  assert.deepEqual(requests(view).length, 1)
  await view.press({ testId: 'changes-link-show-actual-changes' })
  assert.ok(view.find({ testId: 'change-page-title' }))

  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  assert.equal(view.find({ testId: 'change-page-title' }), null, 'the page closes')
  assert.deepEqual([spinners(view), listed(view), requests(view).length], [['Reading changes'], [], 2])
  worker.land(1, changesAnswer('add-main-only'))
  await focusing
  assert.deepEqual([spinners(view), listed(view)], [[], ['add-main-only']], 'the changes of "main" only')
  assert.equal(view.findAll({ type: 'Text' }).find((text) => text.path.includes('/worktree-title/'))?.text, 'main')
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
  assert.deepEqual([listed(view), requests(view).length], [['add-main-only'], 3], 'the late read changes nothing')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('ignores a context whose terminals alone changed', async () => {
  const view = await mountOnWorktree(changesAnswer('show-actual-changes'))
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.press({ testId: 'changes-link-show-actual-changes' })
  const { context } = workspace('show-actual-changes')
  await view.emit('workspace.changed', { context: { ...context, terminals: [{ id: 'terminal-1', title: 'zsh' }] } })
  assert.deepEqual([requests(view).length, view.find({ testId: 'change-page-title' })?.text], [1, 'show-actual-changes'])
  await view.unmount()
})

test('leaves the sample changes and their open page as they are when another worktree is focused', async () => {
  const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
  const view = await mount(panel, { host })
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  await view.press({ testId: 'changes-link-add-data-worker' })
  await view.emit('workspace.changed', workspace('main'))
  assert.deepEqual([view.find({ testId: 'change-page-title' })?.text, requests(view)], ['add-data-worker', []])
  await view.press({ testId: 'change-page-back' })
  assert.deepEqual(listed(view), sampleChanges.map((change) => change.name))
  await view.unmount()
})

test("reads the worktree's changes when Orca no longer focuses any, and says to open one", async () => {
  let focused: string | null = 'show-actual-changes'
  const view = await mountOnWorktree(() => (focused ? changesAnswer(focused) : { kind: 'no-worktree' }))
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  focused = null
  await view.emit('workspace.changed', { context: null })
  assert.deepEqual(
    [listed(view), view.find({ type: 'EmptyState' })?.props.description, view.find({ testId: 'worktree-title' })],
    [[], 'Open a worktree to see its changes.', null]
  )
  await view.unmount()
})

// The worktree's archived changes, read while the Archive button is on.

/** The worker's answer listing archived changes in folders of the given names, with `older` left out. */
function archiveAnswer(names: string[], older = 0): ArchiveAnswer {
  return { kind: 'changes', changes: names.map((name) => ({ ...summary(name, 2, 2), archived: true })), older }
}

/**
 * Mounts the panel as `mountOnWorktree` does, with the Archive button on, or off, and the worker's
 * answer for the archive. Orca then names the focused worktree, "show-actual-changes": the title row,
 * which holds the button, shows from then on.
 */
async function mountWithArchive(
  changes: MockRequests['openspec.changes'],
  archive: MockRequests['openspec.archive'],
  { showArchive = true, ...options }: MountOptions & { showArchive?: boolean } = {}
): Promise<TestPanel> {
  const host = mockHost({ requests: { 'openspec.changes': changes, 'openspec.archive': archive } })
  const view = await mount(panel, { ...options, host, persisted: { plugin: { dataSource: 'worktree', showArchive } } })
  await view.emit('workspace.changed', workspace('show-actual-changes'))
  return view
}

const pressArchive = (view: TestPanel) => view.press({ testId: 'archive-switch' })

/**
 * What the Changes view shows in the body, from top to bottom: each change by its key, and a spinner,
 * a warning, an empty state or a line about the archive by its words.
 */
function bodyLines(view: TestPanel): string[] {
  const lines = (node: Drawn): string[] => {
    if (node === null || typeof node === 'string') return []
    const { key = '', type, props, children = [] } = node
    if (key.startsWith('changes-row-')) return [key.slice('changes-row-'.length)]
    if (key === 'changes-older' || key === 'changes-no-archived') return [view.find({ testId: key })?.text ?? '']
    if (type === 'Spinner') return [String(props?.label)]
    if (type === 'Callout') return [String(props?.title)]
    if (type === 'EmptyState') return [String(props?.description)]
    return children.flatMap(lines)
  }
  return lines(chainTo(view.tree(), (element) => element.key === 'body')?.at(-1) ?? null)
}

test('reads the archived changes at once from a press on "Archive", with "Reading archived changes" below the active ones until the answer', async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const active = ['add-data-worker', 'update-readme']
  const view = await mountWithArchive(changesAnswer(...active), archive.answer, { showArchive: false })
  assert.deepEqual([bodyLines(view), requests(view)], [active, ['openspec.changes']], 'not read while the button is off')
  const pressing = pressArchive(view)
  await drawn()
  assert.deepEqual(bodyLines(view), [...active, 'Reading archived changes'])
  assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive'], 'the active ones are not read again')
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up', '2026-12-16-add-notes']))
  await pressing
  const both = [...active, 'archive/2026-12-17-tidy-up', 'archive/2026-12-16-add-notes']
  assert.deepEqual(bodyLines(view), both)

  // "Pressing it again": those of the last read show at once, while they are read again.
  await pressArchive(view)
  assert.deepEqual([bodyLines(view), requests(view).length], [active, 2], 'hiding them reads nothing')
  const again = pressArchive(view)
  await drawn()
  assert.deepEqual([bodyLines(view), requests(view).slice(2)], [both, ['openspec.archive']])
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up']))
  await again
  assert.deepEqual(bodyLines(view), [...active, 'archive/2026-12-17-tidy-up'])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('shows the archive\'s busy indicator in the empty state\'s place, but not where there is nothing to read', async () => {
  const cases: [ChangesAnswer, string, string][] = [
    [changesAnswer(), 'Active changes will show up here.', 'Reading archived changes'],
    [{ kind: 'no-openspec' }, 'This worktree has no openspec folder.', 'This worktree has no openspec folder.']
  ]
  for (const [answer, before, meanwhile] of cases) {
    const archive = answersInTurn<ArchiveAnswer>()
    const view = await mountWithArchive(answer, archive.answer, { showArchive: false })
    assert.deepEqual(bodyLines(view), [before])
    const pressing = pressArchive(view)
    await drawn()
    assert.deepEqual(bodyLines(view), [meanwhile])
    archive.land(0, answer.kind === 'changes' ? archiveAnswer([]) : answer)
    await pressing
    assert.deepEqual(bodyLines(view), [answer.kind === 'changes' ? 'Active and archived changes will show up here.' : before])
    assert.deepEqual(view.errors, [])
    await view.unmount()
  }
})

test("reads both at once when the panel opens with the Archive button on, and counts the older changes the worker left out", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({ requests: { 'openspec.changes': changes.answer, 'openspec.archive': archive.answer } })
  // Mounting waits for both answers. The next test looks at the panel between them.
  const mounting = mount(panel, { host, persisted: { plugin: { dataSource: 'worktree', showArchive: true } } })
  await drawn()
  assert.equal(host.callsOf('plugin.request').length, 2)
  changes.land(0, changesAnswer('add-data-worker'))
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up'], 12))
  const view = await mounting
  assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive'])
  assert.deepEqual(bodyLines(view), ['add-data-worker', 'archive/2026-12-17-tidy-up', "12 older archived changes aren't shown."])
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("shows the worktree's archived changes in place of the sample ones after a switch, below its active ones, whichever are read first", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({ requests: { 'openspec.changes': changes.answer, 'openspec.archive': archive.answer } })
  const view = await mount(panel, { host, persisted: { plugin: { showArchive: true } } })
  const samples = [...sampleChanges, ...sampleArchivedChanges].map(changeKey)
  assert.deepEqual([bodyLines(view), requests(view)], [samples, []], 'nothing read for the sample changes')

  // The archive's answer first: "Reading changes" stays alone until the active ones are there.
  const switching = view.press({ testId: 'data-switch' })
  await drawn()
  assert.deepEqual([bodyLines(view), requests(view)], [['Reading changes'], ['openspec.changes', 'openspec.archive']])
  archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['Reading changes'])
  changes.land(0, changesAnswer('add-data-worker'))
  await switching
  assert.deepEqual(bodyLines(view), ['add-data-worker', 'archive/2026-12-17-tidy-up'])

  // The sample changes again, then the worktree's with the active changes' answer first: they show
  // without waiting for the archive, which starts over too.
  await view.press({ testId: 'data-switch' })
  assert.deepEqual([bodyLines(view), requests(view).length], [samples, 2])
  const back = view.press({ testId: 'data-switch' })
  await drawn()
  changes.land(1, changesAnswer('add-data-worker'))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['add-data-worker', 'Reading archived changes'])
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up']))
  await back
  assert.deepEqual(bodyLines(view), ['add-data-worker', 'archive/2026-12-17-tidy-up'])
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
  assert.deepEqual(bodyLines(view), ['show-actual-changes', 'archive/2026-12-16-add-notes'])

  // A read of its archive is still running when Orca focuses "main".
  await pressArchive(view)
  const pressing = pressArchive(view)
  await drawn()
  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  assert.deepEqual([bodyLines(view), requests(view).slice(3)], [['Reading changes'], ['openspec.changes', 'openspec.archive']])
  changes.land(1, changesAnswer('add-main-only'))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['add-main-only', 'Reading archived changes'], 'nothing left of the last archive')
  archive.land(1, archiveAnswer(['2026-12-17-late', '2026-12-16-add-notes']))
  await redrawn(view)
  assert.deepEqual(bodyLines(view), ['add-main-only', 'Reading archived changes'], 'the late read changes nothing')
  archive.land(2, archiveAnswer(['2026-12-15-main-archived']))
  await Promise.all([pressing, focusing])
  assert.deepEqual(bodyLines(view), ['add-main-only', 'archive/2026-12-15-main-archived'])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('drops late reads also when no new ones follow them', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const mounting = mountWithArchive(changes.answer, archive.answer, { showArchive: false })
  await drawn()
  changes.land(0, changesAnswer('show-actual-changes'))
  const view = await mounting
  // The archive is being read, but the button is off again when Orca focuses "main", so that one's
  // archive isn't read yet.
  const pressing = pressArchive(view)
  await drawn()
  const hiding = pressArchive(view)
  const focusing = view.emit('workspace.changed', workspace('main'))
  await drawn()
  changes.land(1, changesAnswer('add-main-only'))
  archive.land(0, archiveAnswer(['2026-12-17-late']))
  await Promise.all([pressing, hiding, focusing])
  const again = pressArchive(view)
  await drawn()
  assert.deepEqual(bodyLines(view), ['add-main-only', 'Reading archived changes'], 'nothing of the last archive')
  archive.land(1, archiveAnswer(['2026-12-15-main-archived']))
  await again

  // Both lists are being read again when the person switches to the sample changes.
  const reloading = view.press({ role: 'button', label: 'Refresh' })
  await drawn()
  const switching = view.press({ testId: 'data-switch' })
  await drawn()
  changes.land(2, changesAnswer('late-change'))
  archive.land(2, archiveAnswer(['2026-12-17-late']))
  await Promise.all([reloading, switching])
  assert.deepEqual(bodyLines(view), [...sampleChanges, ...sampleArchivedChanges].map(changeKey))
  assert.equal(requests(view).length, 6, 'and nothing was read for them')
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test("reads the archived changes again from Refresh too, whose spinner stays until both reads finish", async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const mounting = mountWithArchive(changes.answer, archive.answer)
  await drawn()
  changes.land(0, changesAnswer('add-data-worker'))
  archive.land(0, archiveAnswer(['2026-12-16-add-notes']))
  const view = await mounting
  const rows = ['add-data-worker', 'archive/2026-12-16-add-notes']
  // On the first press the active changes' read finishes first, on the second the archive's.
  for (const n of [1, 2]) {
    const pressing = view.press({ role: 'button', label: 'Refresh' })
    await drawn()
    assert.deepEqual(requests(view).slice(2 * n), ['openspec.changes', 'openspec.archive'])
    assert.deepEqual([bodyLines(view), spinners(view)], [rows, ['Refreshing']], 'the rows stay in place')
    const finish = [
      () => changes.land(n, changesAnswer('add-data-worker')),
      () => archive.land(n, archiveAnswer(['2026-12-16-add-notes']))
    ]
    const [first, last] = n === 1 ? finish : finish.reverse()
    first()
    await redrawn(view)
    assert.deepEqual(spinners(view), ['Refreshing'], 'one read still runs')
    last()
    await pressing
    assert.deepEqual([bodyLines(view), spinners(view)], [rows, []])
    assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'the button is back')
  }
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

const archiveDenied = "EACCES: permission denied, scandir '/repo/openspec/changes/archive'"

test('warns "Couldn\'t read archived changes" with the reason below the active changes when a read of the archive fails, until one works', async () => {
  const archive = answersInTurn<ArchiveAnswer>()
  const view = await mountWithArchive(changesAnswer('add-data-worker'), archive.answer, { showArchive: false })
  // "A failed first read": the warning takes the busy indicator's place.
  const first = pressArchive(view)
  await drawn()
  assert.deepEqual(bodyLines(view), ['add-data-worker', 'Reading archived changes'])
  archive.fail(0, archiveDenied)
  await first
  assert.deepEqual(bodyLines(view), ['add-data-worker', "Couldn't read archived changes"])
  assert.deepEqual(failure(view, 'archive-error'), ['warning', "Couldn't read archived changes", archiveDenied])

  // "A read that works again": the warning stays until then.
  await pressArchive(view)
  const second = pressArchive(view)
  await drawn()
  assert.deepEqual(bodyLines(view), ['add-data-worker', "Couldn't read archived changes"])
  archive.land(1, archiveAnswer(['2026-12-17-tidy-up'], 3))
  await second
  const archived = ['archive/2026-12-17-tidy-up', "3 older archived changes aren't shown."]
  assert.deepEqual(bodyLines(view), ['add-data-worker', ...archived])

  // "A failed read": above what the last read that worked found.
  await pressArchive(view)
  const third = pressArchive(view)
  await drawn()
  archive.fail(2, archiveDenied)
  await third
  assert.deepEqual(bodyLines(view), ['add-data-worker', "Couldn't read archived changes", ...archived])
  assert.equal(failure(view), null, 'no warning about the active changes')
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test("still shows the archived changes, under the warning, when the active ones can't be read", async () => {
  let fail = false
  const view = await mountWithArchive(() => {
    if (fail) throw hostError('action_failed', denied)
    return changesAnswer('add-data-worker')
  }, archiveAnswer(['2026-12-17-tidy-up']))
  fail = true
  await view.press({ role: 'button', label: 'Refresh' })
  assert.deepEqual(bodyLines(view), ["Couldn't read changes", 'add-data-worker', 'archive/2026-12-17-tidy-up'])
  assert.deepEqual([failure(view), failure(view, 'archive-error')], [['warning', "Couldn't read changes", denied], null])
  assert.deepEqual(view.errors, [])
  await view.unmount()
})

test('shows what it knows of the archive under "Couldn\'t read changes" when the first read of the active ones fails', async () => {
  const changes = answersInTurn()
  const archive = answersInTurn<ArchiveAnswer>()
  const host = mockHost({ requests: { 'openspec.changes': changes.answer, 'openspec.archive': archive.answer } })
  const view = await mount(panel, { host, persisted: { plugin: { showArchive: true } } })
  // Each case switches to the worktree's changes, whose first reads start over, and back.
  const cases: [(n: number) => void, string][] = [
    [(n) => archive.fail(n, archiveDenied), "Couldn't read archived changes"],
    [(n) => archive.land(n, archiveAnswer(['2026-12-17-tidy-up'])), 'archive/2026-12-17-tidy-up'],
    [(n) => archive.land(n, archiveAnswer([])), 'Active and archived changes will show up here.']
  ]
  for (const [n, [answer, below]] of cases.entries()) {
    const switching = view.press({ testId: 'data-switch' })
    await drawn()
    changes.fail(n, denied)
    await redrawn(view)
    assert.deepEqual(bodyLines(view), ["Couldn't read changes", 'Reading archived changes'])
    answer(n)
    await switching
    assert.deepEqual(bodyLines(view), ["Couldn't read changes", below])
    await view.press({ testId: 'data-switch' })
  }
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

// The heartbeat: Node's fake timers stand in for the panel's `setInterval`.

/** Runs `use` with `setInterval` faked: `beat(n)` passes n seconds, a heartbeat each. */
async function withHeartbeats(use: (beat: (seconds?: number) => void) => Promise<void>): Promise<void> {
  mock.timers.enable({ apis: ['setInterval'] })
  try {
    await use((seconds = 1) => {
      for (let i = 0; i < seconds; i++) mock.timers.tick(1000)
    })
  } finally {
    mock.timers.reset()
  }
}

test("reads the worktree's changes again five heartbeats after the last read, with no busy indicator", async () => {
  await withHeartbeats(async (beat) => {
    const later = deferred<ChangesAnswer>()
    let asked = 0
    const view = await mountOnWorktree(() =>
      asked++ === 0 ? { kind: 'changes', changes: [summary('add-data-worker', 2, 11)] } : later.promise
    )
    const row = () => view.find({ testId: 'changes-row-add-data-worker' })?.text
    assert.deepEqual([row(), requests(view).length], ['add-data-worker 2/11', 1])
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 1, 'not before five heartbeats')
    // An agent checks a task, and the fifth heartbeat reads the change again.
    beat()
    await drawn()
    assert.equal(requests(view).length, 2)
    assert.deepEqual([spinners(view), row()], [[], 'add-data-worker 2/11'], 'no spinner, and the list stays')
    assert.ok(view.find({ role: 'button', label: 'Refresh' }))
    beat(10)
    assert.equal(requests(view).length, 2, 'never while a read runs')
    later.resolve({ kind: 'changes', changes: [summary('add-data-worker', 3, 11)] })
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
    assert.equal(requests(view).length, 2, 'on the first heartbeat after it shows')
    await view.unmount()
  })
})

test('opens hidden on the worktree\'s changes with "Reading changes", and reads them once it shows', async () => {
  await withHeartbeats(async (beat) => {
    const view = await mountOnWorktree(changesAnswer('show-actual-changes'), { visible: false })
    assert.deepEqual([spinners(view), requests(view)], [['Reading changes'], []])
    beat(3)
    await view.settled()
    assert.deepEqual(requests(view), [])
    await view.setVisible(true)
    beat()
    await view.settled()
    assert.deepEqual([spinners(view), listed(view), requests(view).length], [[], ['show-actual-changes'], 1])
    await view.unmount()
  })
})

test('reads nothing from the worktree while the sample changes show', async () => {
  await withHeartbeats(async (beat) => {
    const host = mockHost({ requests: { 'openspec.changes': changesAnswer('show-actual-changes') } })
    const view = await mount(panel, { host })
    beat(12)
    await view.settled()
    assert.deepEqual(requests(view), [])
    // Nor after a switch to the worktree's changes and back.
    await view.press({ testId: 'data-switch' })
    await view.press({ testId: 'data-switch' })
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 1)
    // Nor with the archived ones showing, on Refresh either.
    await pressArchive(view)
    await view.press({ role: 'button', label: 'Refresh' })
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 1)
    assert.deepEqual(bodyLines(view), [...sampleChanges, ...sampleArchivedChanges].map(changeKey))
    await view.unmount()
  })
})

test('reads the archived changes with the active ones every five heartbeats while the Archive button is on, with no busy indicator', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const mounting = mountWithArchive(changes.answer, archive.answer)
    await drawn()
    changes.land(0, changesAnswer('tidy-up', 'update-readme'))
    archive.land(0, archiveAnswer(['2026-12-17-add-notes']))
    const view = await mounting
    const before = ['tidy-up', 'update-readme', 'archive/2026-12-17-add-notes']
    assert.deepEqual([bodyLines(view), requests(view).length], [before, 2])
    beat(4)
    await view.settled()
    assert.equal(requests(view).length, 2, 'not before five heartbeats')
    // "A change archived while the panel shows": the fifth heartbeat reads both, with the rows in place.
    beat()
    await drawn()
    assert.deepEqual(requests(view).slice(2), ['openspec.changes', 'openspec.archive'])
    assert.deepEqual([bodyLines(view), spinners(view)], [before, []])
    changes.land(1, changesAnswer('update-readme'))
    archive.land(1, archiveAnswer(['2026-12-18-tidy-up', '2026-12-17-add-notes']))
    await view.settled()
    assert.deepEqual(bodyLines(view), ['update-readme', 'archive/2026-12-18-tidy-up', 'archive/2026-12-17-add-notes'])

    // "Archive button off": the active changes only.
    await pressArchive(view)
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(4), ['openspec.changes'])
    changes.land(2, changesAnswer('update-readme'))
    await view.settled()
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test("doesn't hold back the active changes' reads for a slow archive, or ask for it again meanwhile", async () => {
  await withHeartbeats(async (beat) => {
    const archive = answersInTurn<ArchiveAnswer>()
    let checked = 0
    const view = await mountWithArchive(
      () => ({ kind: 'changes', changes: [summary('add-data-worker', checked++, 11)] }),
      archive.answer,
      { showArchive: false }
    )
    const row = () => view.find({ testId: 'changes-row-add-data-worker' })?.text
    const pressing = pressArchive(view)
    for (const count of ['1/11', '2/11']) {
      beat(5)
      await drawn()
      // The answer just read starts the count to the next read; the press still waits for the archive.
      await redrawn(view)
      assert.equal(row(), `add-data-worker ${count}`)
    }
    assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive', 'openspec.changes', 'openspec.changes'])
    assert.deepEqual(bodyLines(view), ['add-data-worker', 'Reading archived changes'])
    // Its answer still lands, and the next read asks for both again.
    archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
    await pressing
    assert.deepEqual(bodyLines(view), ['add-data-worker', 'archive/2026-12-17-tidy-up'])
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(4), ['openspec.changes', 'openspec.archive'])
    // A failed read counts as finished too.
    archive.fail(1, archiveDenied)
    await view.settled()
    beat(5)
    await drawn()
    assert.deepEqual(requests(view).slice(6), ['openspec.changes', 'openspec.archive'])
    archive.land(2, archiveAnswer(['2026-12-17-tidy-up']))
    await view.settled()
    assert.deepEqual(bodyLines(view), ['add-data-worker', 'archive/2026-12-17-tidy-up'])
    assert.deepEqual(view.errors, [])
    await view.unmount()
  })
})

test('reads the archive no more than the active changes while the panel is hidden, and both within a heartbeat of it showing', async () => {
  await withHeartbeats(async (beat) => {
    const changes = answersInTurn()
    const archive = answersInTurn<ArchiveAnswer>()
    const view = await mountWithArchive(changes.answer, archive.answer, { visible: false })
    beat(12)
    await view.settled()
    assert.deepEqual([bodyLines(view), requests(view)], [['Reading changes'], []], 'opened hidden')
    await view.setVisible(true)
    beat()
    await drawn()
    assert.deepEqual(requests(view), ['openspec.changes', 'openspec.archive'])
    // "Opening with the button on": the active changes don't wait for the archive.
    changes.land(0, changesAnswer('show-actual-changes'))
    await redrawn(view)
    assert.deepEqual(bodyLines(view), ['show-actual-changes', 'Reading archived changes'])
    archive.land(0, archiveAnswer(['2026-12-17-tidy-up']))
    await view.settled()
    assert.deepEqual(bodyLines(view), ['show-actual-changes', 'archive/2026-12-17-tidy-up'])

    // Hidden again, then shown.
    await view.setVisible(false)
    beat(12)
    await view.settled()
    assert.equal(requests(view).length, 2)
    await view.setVisible(true)
    beat()
    await drawn()
    assert.deepEqual(requests(view).slice(2), ['openspec.changes', 'openspec.archive'])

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
    assert.deepEqual(requests(view).slice(4), ['openspec.changes', 'openspec.archive'])
    for (const n of [1, 2]) {
      changes.land(n, changesAnswer(n === 1 ? 'show-actual-changes' : 'add-main-only'))
      archive.land(n, archiveAnswer([n === 1 ? '2026-12-17-tidy-up' : '2026-12-15-main-archived']))
    }
    await Promise.all([hiding, focusing, showing])
    assert.deepEqual(bodyLines(view), ['add-main-only', 'archive/2026-12-15-main-archived'])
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
