import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TreeSnapshot } from 'orca/testing'
import * as panel from './panel'
import { panelData } from './panel'
import { refreshing } from './refresh'
import type { Change } from './changes'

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
  // header, the views under it and the body; there is no footer.
  assert.equal(chain[0].props?.height, '100%')
  assert.deepEqual(keys(chain[0]), ['header', 'top-views', 'body'])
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
    [['OpenSpec', 'xs', 'semibold', undefined]],
    'the 12px title alone, with no view name after it'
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
  assert.equal(title(), 'OpenSpec')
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
  assert.ok(view.find({ testId: 'changes-artifacts-add-view-switcher' }), 'its details show')
  await view.press({ testId: 'changes-details-add-view-switcher' })
  assert.equal(view.find({ testId: 'changes-artifacts-add-view-switcher' }), null, 'a pressed details button hides them')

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
  assert.deepEqual(headerButtons(), ['Show component gallery', 'Refresh'], 'the switch comes before Refresh')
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
  assert.equal(titleText(), 'OpenSpec')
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

test("names the focused worktree on the main layout: \"Worktree\" in the header, and its name in the title row above the views", async () => {
  const view = await mount(panel)
  set(panelData, { changes: [summary('add-view-switcher', 2, 8), summary('update-readme', 0, 2)], archive: [], specs: [] })
  await view.settled()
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
