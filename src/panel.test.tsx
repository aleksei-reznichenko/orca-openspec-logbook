import { mock } from 'node:test'
import { set } from 'orca'
import { assert, hostError, mockHost, mount, test } from 'orca/testing'
import type { MockRequests, MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import * as panel from './panel'
import { panelData } from './panel'
import type { ChangesAnswer } from './protocol'
import { refreshing } from './refresh'
import type { Change } from './changes'
import { sampleChanges } from './sample-changes'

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

test('switches between Changes, Archive and Specs with list rows under the title', async () => {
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

  assert.deepEqual(items().map((item) => item.text), ['Changes', 'Archive', 'Specs'])
  assert.equal(view.findAll({ type: 'Button' }).length, 0, 'no buttons for the views, here or anywhere else')
  assert.ok(items().every((item) => !item.path.includes('/body/')), 'outside the scrolling body')
  // 12px labels, muted unless their view shows, that truncate when the row runs short of room.
  assert.deepEqual(labels(), [
    ['Changes', 'xs', 'medium', false, true],
    ['Archive', 'xs', 'medium', true, true],
    ['Specs', 'xs', 'medium', true, true]
  ])
  // Each row takes an equal share of the width; its content is 12px tall, so the row is 24px.
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.grow === true && node.props?.width === 0).length,
    3
  )
  assert.equal(nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 12).length, 3)
  // Labels sit in the middle of their rows, in boxes no wider than the row, so they still truncate.
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 12 && node.props?.align === 'center').length,
    3
  )
  assert.equal(
    nodesUnder(view.tree(), 'top-views', (node) => node.props?.height === 16 && node.props?.maxWidth === '100%').length,
    3
  )
  assert.deepEqual(current(), [true, false, false], 'Changes is shown first, its row current')
  assert.ok(view.find({ testId: 'changes-list' })?.path.includes('/body/'), 'its list in the scrolling body')

  // A press shows the view and makes its row current; the title stays as it is.
  await view.press({ testId: 'top-view-archive' })
  assert.deepEqual(current(), [false, true, false])
  assert.deepEqual(labels().map(([text, , , muted]) => [text, muted]), [['Changes', true], ['Archive', false], ['Specs', true]])
  assert.equal(empty(), 'Archived changes will show up here.')
  assert.equal(view.find({ testId: 'changes-list' }), null, "Archive's content replaces the Changes list")
  assert.ok(view.find({ testId: 'archive-table-empty' })?.path.includes('/body/'), 'below the views, in the body')
  assert.equal(title(), 'OpenSpec · Sample')
  await view.press({ testId: 'top-view-specs' })
  assert.deepEqual(current(), [false, false, true])
  assert.equal(empty(), 'Specs will show up here.')

  // They stay over the gallery, with none current, and a press leaves it.
  await view.press({ testId: 'gallery-switch' })
  assert.ok(view.find({ testId: 'top-views' }), 'over the gallery too')
  assert.deepEqual(current(), [false, false, false])
  assert.equal(title(), 'OpenSpec')
  await view.press({ testId: 'top-view-changes' })
  assert.equal(view.find({ testId: 'gallery' }), null, 'the gallery closes')
  assert.ok(view.find({ testId: 'changes-list' }), 'and Changes shows')
  assert.deepEqual(current(), [true, false, false])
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

  // Changes opens on its sample changes; Archive has no data yet.
  assert.equal(emptyState(), null, 'Changes shows its table, not the empty state')
  await view.press({ testId: 'top-view-archive' })
  assert.ok(emptyState(), 'the empty state is drawn for Archive')
  assert.equal(emptyState()?.props.description, 'Archived changes will show up here.')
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
  await view.press({ testId: 'top-view-archive' })
  assert.deepEqual(shown(), [['Nothing to show yet', 'Archived changes will show up here.']])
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

test('shows loaded changes as links, archived ones as list rows and specs as a list-row tree', async () => {
  const view = await mount(panel)
  set(panelData, {
    changes: [summary('add-view-switcher', 2, 8)],
    archive: [summary('add-openspec-panel', 16, 16)],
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

  await view.press({ testId: 'top-view-archive' })
  assert.equal(view.find({ testId: 'archive-table-add-openspec-panel' })?.text, 'add-openspec-panel 16/16 ●')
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
  await view.press({ testId: 'top-view-archive' })
  assert.equal(view.find({ testId: 'gallery' }), null, 'the gallery closes')
  assert.equal(view.find({ testId: 'change-page-title' }), null, 'and the page with it')
  assert.ok(view.find({ testId: 'archive-table-empty' }), 'Archive shows')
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
  // The cumulative progress follows, first in the body.
  assert.equal(view.find({ testId: 'changes-overall' })?.text, '2/10 · 20%')
  assert.ok(view.find({ testId: 'changes-overall' })?.path.includes('/body/'))

  // A workspace without a name of its own shows its branch; a newly focused one, its own name.
  await view.emit('workspace.changed', workspace('', 'aleksei/no-name'))
  assert.equal(nameText(), 'aleksei/no-name')
  await view.emit('workspace.changed', workspace('main'))
  assert.equal(nameText(), 'main')

  // In every view: Archive and Specs as well as Changes.
  for (const other of ['archive', 'specs', 'changes']) {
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

/** An answer the test lets land when it chooses. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((settle) => (resolve = settle))
  return { promise, resolve }
}

/**
 * Lets the panel draw while an answer is still pending. An awaited act (a press, an event) waits for
 * every pending answer, so the test starts the act, looks with this, and only then lets the answer land.
 */
async function drawn(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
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
  await view.press({ testId: 'top-view-archive' })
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
    // The other views keep their own.
    await view.press({ testId: 'top-view-archive' })
    assert.equal(view.find({ type: 'EmptyState' })?.props.description, 'Archived changes will show up here.')
    assert.deepEqual(view.errors, [])
    await view.unmount()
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

/** The read-failure warning as [tone, title, the reason under the title], or null. */
function failure(view: TestPanel) {
  const callout = view.find({ testId: 'changes-error' })
  const reason = view.findAll({ type: 'Text' }).find((text) => text.path.includes('/changes-error/'))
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

/** A worker whose answers the test lets land one by one, in the order the panel asks. */
function answersInTurn() {
  const pending: ReturnType<typeof deferred<ChangesAnswer>>[] = []
  return {
    answer: () => {
      const next = deferred<ChangesAnswer>()
      pending.push(next)
      return next.promise
    },
    /** Lets the nth answer (from 0) land. */
    land: (n: number, answer: ChangesAnswer) => pending[n]?.resolve(answer)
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
  assert.equal(view.find({ testId: 'worktree-title' })?.text, 'main')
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
  // The acts above wait for the late answer before drawing again; a new wait draws first.
  void view.settled()
  await drawn()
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
