import { set } from 'orca'
import type { MountOptions, TestPanel, TreeSnapshot } from 'orca/testing'
import { assert, mount } from 'orca/testing'
import { changeKey, hasTasksLeft, panelData, sampleChanges } from '../entities/change'
import * as panel from '../panel'
import type { Change } from '../shared/openspec'

// Mounting the whole panel with chosen changes, and reading what it draws.

/** Mounts the panel and replaces its changes, and its archived ones, as a reload would. */
export async function mountWith(changes: Change[], archive: Change[] = [], options?: MountOptions): Promise<TestPanel> {
  const view = await mount(panel, options)
  await reload(view, changes, archive)
  return view
}

export async function reload(view: TestPanel, changes: Change[], archive: Change[] = []): Promise<void> {
  set(panelData, { changes, archive })
  await view.settled()
}

export async function done(view: TestPanel) {
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
}

/** Every drawn node, depth first. Unlike find and findAll, the drawn tree also holds layout boxes. */
export function nodes(view: TestPanel): TreeSnapshot[] {
  const walk = (node: TreeSnapshot | string | null): TreeSnapshot[] =>
    node === null || typeof node === 'string' ? [] : [node, ...(node.children ?? []).flatMap(walk)]
  return walk(view.tree())
}

/** The boxes among `children`, leaving out strings and empty slots. */
export function boxes(children: TreeSnapshot['children']): TreeSnapshot[] {
  return ((children ?? []) as (TreeSnapshot | string | null)[]).filter(
    (child): child is TreeSnapshot => typeof child === 'object' && child !== null
  )
}

/** What an element looks like, and all in it: its type and props, whatever its key and its words. */
export const look = (item: TreeSnapshot): unknown => {
  const { label, ...props } = item.props ?? {}
  return [item.type, props, boxes(item.children).map(look)]
}

export const text = (view: TestPanel, testId: string) => view.find({ testId })?.text

/**
 * The keys of the panel root's children: the header, then the title row, the tabs and the body, or the
 * page's title row, its artifacts and its body.
 */
export const rootKeys = (view: TestPanel) => boxes(nodes(view)[0]?.children).map((child) => child.key)

/** The room kept at the right end of the strip keyed `key`, as [its width, whether it shrinks, what is in it, by key or type]. */
export const stripEnd = (view: TestPanel, key: string) => {
  const end = boxes(nodes(view).find((node) => node.key === key)?.children)[2]
  return [end?.props?.width, end?.props?.shrink, boxes(end?.children).map((child) => child.key ?? child.type)]
}

// The tabs, and the pages that the tabs and the rows open.

export const showTab = (view: TestPanel, tab: 'active' | 'archived' | 'specs') => view.press({ testId: `tab-${tab}` })

/** The panel's tabs, in order, as [name, whether it is the one that shows]. */
export const tabs = (view: TestPanel) =>
  view
    .findAll({ type: 'ListItem' })
    .filter((item) => item.path.includes('/tabs/'))
    .map((item) => [item.text, item.props.current])

/**
 * The same, as they are while the tab `shown` shows, with the Active tab named `active`: "Todo" while
 * any active change has tasks left, and otherwise "Active" (see `activeView`).
 */
export const tabsOn = (shown: 'active' | 'archived' | 'specs', active = 'Todo') =>
  [
    [active, 'active'],
    ['Archived', 'archived'],
    ['Specs', 'specs'],
  ].map(([name, tab]) => [name, tab === shown])

/** On the Active tab, lists every active change: steps the tab on to its "Active" state. */
export async function showAll(view: TestPanel) {
  const name = () => view.find({ testId: 'tab-active' })?.text
  assert.equal(view.find({ testId: 'tab-active' })?.props.current, true, 'on the Active tab')
  for (let presses = 0; presses < 2 && name() !== 'Active'; presses++) await view.press({ testId: 'tab-active' })
  assert.equal(name(), 'Active')
}

/** Opens a change's page, by the change's key, from the button at its row's end. */
export const openPage = (view: TestPanel, key: string) => view.press({ testId: `changes-open-${key}` })

/** Goes back from a change's page to the list. */
export const goBack = (view: TestPanel) => view.press({ testId: 'change-page-back' })

/** Shows the archived changes and opens the page of the one in the folder `name`. */
export async function openArchived(view: TestPanel, name: string) {
  await view.press({ testId: 'tab-archived' })
  await openPage(view, `archive/${name}`)
}

/** Opens the page of the change keyed `key`, reads its dashboard, the progress line's percentage last, and goes back to the list. */
export async function readDashboard(view: TestPanel, key: string) {
  await openPage(view, key)
  const shown = text(view, 'change-page-dashboard')
  await view.press({ testId: 'change-page-back' })
  return shown
}

// The empty state in the list's place.

/** The empty state in the list's place, as [its icon, its title, its description, its button's text], or null. */
export function emptyState(view: TestPanel) {
  const empty = view.find({ type: 'EmptyState' })
  return empty && [empty.props.icon, empty.props.title, empty.props.description, text(view, 'changes-empty-switch')]
}

export const noActive = ['edit', 'No active changes', 'New changes will show up here.', 'Archived changes']

export const noArchived = ['package', 'No archived changes', 'Changes you archive will show up here.', 'Active changes']

export const pressEmptySwitch = (view: TestPanel) => view.press({ testId: 'changes-empty-switch' })

// The rows of the list, and a change's details there and on its page.

/** The keys, in drawing order, of the list's rows: changes, artifact strips, progress bars, groups, tasks. */
export function rowKeys(view: TestPanel): string[] {
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => /^changes-(row|artifacts|progress|group|task|no-tasks)-/.test(key))
}

/** The changes listed, by key, in order. */
/** The keys of the sample changes that "Todo" lists, those with tasks left, as the panel opens on them. */
export const sampleTodo = sampleChanges.filter(hasTasksLeft).map(changeKey)

export const listed = (view: TestPanel) =>
  rowKeys(view)
    .filter((key) => key.startsWith('changes-row-'))
    .map((key) => key.slice('changes-row-'.length))

/** The keys, in drawing order, of the detail rows keyed under `prefix`, with `prefix` taken off. */
export function detailKeys(view: TestPanel, prefix: string): string[] {
  const row = new RegExp(`^${prefix}-(artifacts|progress|group|task|no-tasks)-`)
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => row.test(key))
    .map((key) => key.slice(prefix.length + 1))
}

export const pressDetails = (view: TestPanel, name: string) => view.press({ testId: `changes-details-${name}` })

/** Whether a change's details show, as its details button says. */
export const detailsShown = (view: TestPanel, name: string) =>
  view.find({ testId: `changes-details-${name}` })?.label === `Hide details for ${name}`

/** Shows a change's details, pressing its details button only while they are hidden: the current change's show from the start. */
export async function showDetails(view: TestPanel, name: string) {
  if (!detailsShown(view, name)) await pressDetails(view, name)
}

export const pressChevron = (view: TestPanel, name: string, n: number) =>
  view.press({ testId: `changes-chevron-${name}:${n}` })

/** The open groups of a change, by their number among the shown groups (from 1). */
export function openGroups(view: TestPanel, name: string): number[] {
  return view
    .findAll({ type: 'IconButton' })
    .filter((button) => button.key?.startsWith(`changes-chevron-${name}:`) && button.props.icon === 'expand')
    .map((button) => Number(button.key?.split(':')[1]))
}

/**
 * A count's box as [type, background, border, shrink], then its texts as [text, size, tone], with
 * 'muted' for a muted text and 'full' for one in the full text colour: only the count, as its
 * progress line holds no text.
 */
export function count(view: TestPanel, testId: string) {
  const box = view.find({ testId })
  return [
    box && [box.type, box.props.background, box.props.border, box.props.shrink],
    ...view
      .findAll({ type: 'Text' })
      .filter((item) => item.path.includes(`/${testId}/`))
      .map((item) => [item.text, item.props.size, item.props.tone ?? (item.props.muted ? 'muted' : 'full')]),
  ]
}

/**
 * A progress line as [width, what it draws]: Orca's Progress as ['Progress', label, labelHidden,
 * value] once any task is checked; before then the empty box itself as ['empty', height, radius,
 * background, border, children]; and anything else as null.
 */
export function describeLine(line: TreeSnapshot | undefined) {
  if (!line) return null
  const inner = boxes(line.children)[0]
  if (inner?.type === 'Progress') {
    return [line.props?.width, ['Progress', inner.props?.label, inner.props?.labelHidden, inner.props?.value]]
  }
  if (line.props?.background !== undefined) {
    const { height, radius, background, border } = line.props
    return [line.props?.width, ['empty', height, radius, background, border, boxes(line.children).length]]
  }
  return [line.props?.width, null]
}

/** A count's progress line, after the count's text (see `describeLine`). */
export function countLine(view: TestPanel, testId: string) {
  const badge = nodes(view).find((node) => node.key === testId)
  return describeLine(boxes(badge?.children)[1])
}

/**
 * A change's full-width progress row, in the details keyed under `prefix` (its page's by default, or
 * the list's with 'changes'), as [its line (see `describeLine`), its text]; null without one.
 */
export function progress(view: TestPanel, name: string, prefix = 'change-page') {
  const row = nodes(view).find((node) => node.key === `${prefix}-progress-${name}`)
  if (!row) return null
  const line = boxes(boxes(row.children).at(-1)?.children)[0]
  return [describeLine(line), text(view, `${prefix}-progress-${name}`)]
}

/** Orca's Progress for `checked` of `total` tasks, filled to `value` percent, its label hidden. */
export const bar = (value: number, checked: number, total: number) => [
  'Progress',
  `${checked} of ${total} tasks done`,
  true,
  value,
]
