import { set } from 'orca'
import { assert, mount, test } from 'orca/testing'
import type { TreeSnapshot } from 'orca/testing'
import * as panel from './panel'
import { refreshing } from './refresh'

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

const isTitle: Matcher = (element) => element.children?.includes('OpenSpec') === true
const isRefreshButton: Matcher = (element) =>
  element.type === 'IconButton' && element.props?.label === 'Refresh'
const isSpinner: Matcher = (element) => element.type === 'Spinner'

/** The innermost `Row` in a chain. */
const rowOf = (chain: TreeSnapshot[]) => [...chain].reverse().find((element) => element.type === 'Row')

/** Whether the element `matches` accepts sits in the title's row, in the row's last slot. */
function endsTitleRow(tree: Drawn, matches: Matcher): boolean {
  const titleChain = chainTo(tree, isTitle)
  const chain = chainTo(tree, matches)
  const row = titleChain && rowOf(titleChain)
  if (!chain || !row || rowOf(chain) !== row) return false
  return row.children?.at(-1) === chain[chain.indexOf(row) + 1]
}

test('pins the title above the scrolling body', async () => {
  const view = await mount(panel)
  const chain = chainTo(view.tree(), isTitle)
  assert.ok(chain, 'the title is drawn')

  // The root fills the panel, so the body, not Orca's container, is what scrolls.
  assert.equal(chain[0].props?.height, '100%')

  const title = chain[chain.length - 1]
  assert.equal(title.type, 'Text')
  assert.equal(title.props?.size, 'xs')
  assert.equal(title.props?.weight, 'semibold')

  // A title inside anything that scrolls would scroll out of view with it.
  const scrollingAncestors = chain.filter((element) => element.props?.scroll !== undefined)
  assert.deepEqual(scrollingAncestors.map((element) => element.key ?? element.type), [])
  assert.equal(view.find({ testId: 'body' })?.props.scroll, 'y')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})

test('puts a Refresh button at the end of the title row', async () => {
  const view = await mount(panel)
  const button = view.find({ role: 'button', label: 'Refresh' })
  assert.ok(button, 'a button labeled Refresh is drawn')
  assert.equal(button.props.size, 'xs')
  assert.ok(endsTitleRow(view.tree(), isRefreshButton), 'the button ends the title row')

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

test('shows the empty state on first display and after a refresh', async () => {
  const view = await mount(panel)
  const emptyState = () => view.find({ type: 'EmptyState', label: 'Nothing to show yet' })

  assert.ok(emptyState(), 'the empty state is drawn on first display')
  assert.equal(emptyState()?.props.description, 'OpenSpec changes will show up here.')
  // Below the header, in the scrolling body.
  assert.match(view.find({ testId: 'body' })?.text ?? '', /Nothing to show yet/)

  await view.press({ role: 'button', label: 'Refresh' })
  assert.ok(emptyState(), 'the empty state is drawn after a refresh')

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
  assert.ok(endsTitleRow(view.tree(), isSpinner), 'the spinner takes the button slot')

  set(refreshing, false)
  await view.settled()
  assert.ok(view.find({ role: 'button', label: 'Refresh' }), 'the button comes back')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
})
