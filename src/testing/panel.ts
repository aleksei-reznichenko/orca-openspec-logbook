import { read, set } from 'orca'
import type {
  MockHost,
  MountOptions,
  PanelModule,
  TestPanel,
  TreeSnapshot,
} from 'orca/testing'
import { assert, mockHost, mount } from 'orca/testing'
import { switchData } from '../app/navigation'
import type { ChangeMemory, RowAmount } from '../entities/change'
import {
  changeKey,
  hasTasksLeft,
  panelData,
  sampleChanges,
} from '../entities/change'
import type { FooterChoice } from '../entities/chat'
import type { KnownVersions } from '../entities/release'
import * as panel from '../panel'
import type {
  Change,
  ChatsAnswer,
  DocumentId,
  TimingBreakdown,
} from '../shared/openspec'
import { change, chatsAnswer, focus, group, task } from './fixtures'

// Mounting the whole panel with chosen changes, and reading what it draws.

/**
 * Mounts the panel as `pnpm run dev` loads it, with its developer tools (see `devTools`), as these
 * tests stand for it: they show from the start, and a worker that doesn't answer `openspec.mode` leaves
 * them so. Without a host of the test's own, the worker answers that request alone. It starts with a
 * check for a new release just made, which found nothing (see `knownVersions`), so no heartbeat makes one.
 * `persisted.plugin` may still say otherwise. Mount with `orca/testing`'s own `mount` for a panel that waits for the answer.
 */
export function mountPanel(options: MountOptions = {}): Promise<TestPanel> {
  return mountModule(panel, options)
}

/** Mounts `module`, the panel's or one that wraps it, as `mountPanel` says. */
function mountModule(
  module: PanelModule,
  options: MountOptions
): Promise<TestPanel> {
  const versions: KnownVersions = {
    askedAt: Date.now(),
    latest: '',
    failed: false,
    installed: null,
  }
  const plugin = { devTools: true, versions, ...options.persisted?.plugin }
  const host =
    options.host ?? mockHost({ requests: { 'openspec.mode': { dev: true } } })
  return mount(module, {
    ...options,
    host,
    persisted: { ...options.persisted, plugin },
  })
}

/**
 * Mounts the panel as `mountPanel` does, with its component wrapped to count its calls: `draws()` says
 * how many times the panel drew since it was last asked, or since it was mounted. The harness draws
 * what is due only while something waits for the panel: an act, or `view.settled()`.
 */
export async function mountCounting(
  options: MountOptions = {}
): Promise<{ view: TestPanel; draws: () => number }> {
  let count = 0
  const counted: PanelModule = {
    ...panel,
    default: () => {
      count += 1
      return panel.default()
    },
  }
  const view = await mountModule(counted, options)
  return {
    view,
    draws: () => {
      const since = count
      count = 0
      return since
    },
  }
}

/**
 * The requests for changes, their archive or their time that the panel sent the worker, in order: all but
 * `openspec.mode`, which each panel run sends (see `learnMode`), the About page's (see `aboutRequests`), the
 * footer's (see `chatRequests`), the documents' (see `documentRequests`) and the workspace's note's (see
 * `noteRequests`).
 */
export function changeRequests(
  host: MockHost
): { name: string; input?: unknown }[] {
  const others = [
    'openspec.mode',
    'openspec.versions',
    'openspec.install',
    'openspec.chats',
    'openspec.document',
    'openspec.note',
  ]
  return (
    host.callsOf('plugin.request') as { name: string; input?: unknown }[]
  ).filter((call) => ![...others, 'openspec.openDocument'].includes(call.name))
}

/**
 * The keys of the changes whose `document`, a proposal unless it says otherwise, the panel asked the worker for, in
 * order, or, with `open`, to open.
 */
export function documentRequests(
  host: MockHost,
  {
    document = 'proposal',
    open = false,
  }: { document?: DocumentId; open?: boolean } = {}
): string[] {
  return (host.callsOf('plugin.request') as { name: string; input?: unknown }[])
    .filter(
      (call) =>
        call.name === (open ? 'openspec.openDocument' : 'openspec.document')
    )
    .map((call) => call.input as { key: string; document: DocumentId })
    .filter((input) => input.document === document)
    .map((input) => input.key)
}

/** How many times the panel asked the worker for the worktree's chats. */
export function chatRequests(host: MockHost): number {
  return (host.callsOf('plugin.request') as { name: string }[]).filter(
    (call) => call.name === 'openspec.chats'
  ).length
}

/** How many times the panel asked the worker for the focused workspace's note. */
export function noteRequests(host: MockHost): number {
  return (host.callsOf('plugin.request') as { name: string }[]).filter(
    (call) => call.name === 'openspec.note'
  ).length
}

/** The About page's requests that the panel sent the worker, in order: 'versions', or 'install hook' and the like. */
export function aboutRequests(host: MockHost): string[] {
  return (host.callsOf('plugin.request') as { name: string; input?: unknown }[])
    .filter((call) =>
      ['openspec.versions', 'openspec.install'].includes(call.name)
    )
    .map((call) =>
      [call.name.slice('openspec.'.length), call.input]
        .filter(Boolean)
        .join(' ')
    )
}

/** Mounts the panel (see `mountPanel`) and replaces its changes, and its archived ones, as a reload would. */
export async function mountWith(
  changes: Change[],
  archive: Change[] = [],
  options?: MountOptions
): Promise<TestPanel> {
  const view = await mountPanel(options)
  await reload(view, changes, archive)
  return view
}

/**
 * Mounts the panel on the worktree "workspace-main", on the page of its active change `item`, as the panel shows it
 * again after the person left it there: `left` is what they chose for the change, `amount` what rows show at their end,
 * and `sessions` what of the Sessions footer shows, all of it unless given. The worktree has two more changes, "second"
 * and "third", and its `chats`, none unless given. The worker answers with `breakdown` for the change's time, which the
 * panel asks for on a heartbeat (see `withHeartbeats`).
 */
export async function mountPage({
  item,
  left = {},
  amount = 'none',
  chats = chatsAnswer([]),
  sessions = { open: true, earlier: true },
  breakdown,
}: {
  item: Change
  left?: ChangeMemory
  amount?: RowAmount
  chats?: ChatsAnswer
  sessions?: FooterChoice
  breakdown?: TimingBreakdown
}): Promise<TestPanel> {
  const more = ['second', 'third'].map((name) => ({
    ...change(name, [group('1. Work', task('1.1', true), task('1.2', false))]),
    busyMs: 600_000,
  }))
  const host = mockHost({
    requests: {
      'openspec.mode': { dev: true },
      'openspec.changes': { kind: 'changes', changes: [item, ...more] },
      'openspec.chats': chats,
      'openspec.timing': breakdown
        ? { kind: 'timing', breakdown }
        : { kind: 'no-log' },
    },
  })
  const [key, scope] = [changeKey(item), 'worktree:workspace-main']
  const plugin = {
    dataSource: 'worktree',
    rowAmount: amount,
    sessions,
    memory: {
      scopes: { [scope]: { changes: { [key]: left }, page: key } },
      recent: [scope],
    },
  }
  const view = await mountPanel({ host, persisted: { plugin } })
  await view.emit('workspace.changed', focus('workspace-main'))
  await landed(view)
  return view
}

/**
 * What the panel persists once the person chose the tab `tab`, or left open the page of the change
 * keyed `page`, among the changes of each of `scopes` (see `shownScope`): `'sample'`, or
 * `worktree:<workspaceId>`. Spread it into `persisted.plugin`.
 */
export function scopeMemory(
  { tab, page }: { tab?: 'active' | 'archived' | 'specs'; page?: string },
  ...scopes: string[]
) {
  const scope = {
    changes: {},
    ...(tab ? { tab } : {}),
    ...(page ? { page } : {}),
  }
  return {
    memory: {
      scopes: Object.fromEntries(scopes.map((item) => [item, scope])),
      recent: scopes,
    },
  }
}

/**
 * Unmounts the panel and mounts it again with what it persisted, as Orca does when the panel is shown
 * again after being hidden, or after a restart, then replaces its changes as `mountWith` does: by
 * default with the ones it showed. Pass `options` to send other mount options, such as a host.
 */
export async function remount(
  view: TestPanel,
  {
    changes,
    archive,
    options,
  }: { changes?: Change[]; archive?: Change[]; options?: MountOptions } = {}
): Promise<TestPanel> {
  const shown = read(panelData)
  const { plugin, workspace } = view.persisted
  await view.unmount()
  return mountWith(
    changes ?? [...shown.changes],
    archive ?? [...shown.archive],
    {
      ...options,
      persisted: { plugin, workspace },
    }
  )
}

export async function reload(
  view: TestPanel,
  changes: Change[],
  archive: Change[] = []
): Promise<void> {
  set(panelData, { changes, archive })
  await view.settled()
}

/**
 * Lets reads started by a heartbeat land and the panel draw them: until `ready` holds, for at most 20
 * turns. It waits for every read to finish, so not for one the test holds back (see `drawn`).
 */
export async function landed(
  view: TestPanel,
  ready: () => boolean = () => false
): Promise<void> {
  for (let i = 0; i < 20 && !ready(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await view.settled()
  }
}

/**
 * Lets the heartbeat read the changes again, and the panel draw them, then beats once more, as a
 * change's time or document is read on the beat after a read of the changes finds the change changed.
 */
export async function nextRead(
  view: TestPanel,
  beat: (count?: number) => void
): Promise<void> {
  beat(6)
  await landed(view)
  beat()
  await landed(view)
}

export async function done(view: TestPanel) {
  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.warnings, [])
  await view.unmount()
}

/** Every drawn node, depth first. Unlike find and findAll, the drawn tree also holds layout boxes. */
export function nodes(view: TestPanel): TreeSnapshot[] {
  const walk = (node: TreeSnapshot | string | null): TreeSnapshot[] =>
    node === null || typeof node === 'string'
      ? []
      : [node, ...(node.children ?? []).flatMap(walk)]
  return walk(view.tree())
}

/** How many elements and texts `node` and all it holds count for, as Orca counts a layout. */
export const sizeOf = (node: TreeSnapshot): number =>
  1
  + (node.children ?? []).filter((child) => typeof child === 'string').length
  + boxes(node.children).reduce((sum, child) => sum + sizeOf(child), 0)

/** How many elements and texts are drawn, as Orca counts them. */
export const layoutSize = (view: TestPanel) =>
  nodes(view).reduce(
    (sum, node) =>
      sum
      + 1
      + (node.children ?? []).filter((child) => typeof child === 'string')
        .length,
    0
  )

/** The most that Orca takes in a layout: elements and texts, characters in its check, and bytes in its message. */
const layoutLimits = { nodes: 5000, characters: 512 * 1024, bytes: 640 * 1024 }

/** A node as the panel sends it to Orca: each element with a key, and a handler by its id. */
type SentNode = {
  type: string
  key: string
  props: Record<string, unknown>
  children: (SentNode | string)[]
}

/** `node` as the panel sent it: a snapshot shows no key where an element's place gives it one, and no handler's id. */
const asSent = (node: TreeSnapshot | string, place = 0): SentNode | string =>
  typeof node === 'string'
    ? node
    : {
        type: node.type,
        key: node.key ?? `#${place}`,
        props: Object.fromEntries(
          Object.entries(node.props ?? {}).map(([name, value]) => [
            name,
            value === '[handler]' ? { $callback: 'c'.repeat(15) } : value,
          ])
        ),
        children: (node.children ?? []).flatMap((child, i) =>
          child === null ? [] : [asSent(child, i)]
        ),
      }

/** The characters of `node`, as Orca's check of a layout counts them. */
const charactersOf = (node: SentNode | string): number =>
  typeof node === 'string'
    ? 8 + node.length
    : 32
      + JSON.stringify(node.props).length
      + node.children.reduce((sum, child) => sum + charactersOf(child), 0)

/** The bytes of `value`, a node or a part of one, as Orca counts a message from the panel. */
function bytesOf(value: unknown): number {
  if (typeof value === 'string') return new TextEncoder().encode(value).length
  if (typeof value === 'number') return 8
  if (typeof value !== 'object' || value === null) return 1
  if (Array.isArray(value))
    return value.reduce((sum: number, item) => sum + 4 + bytesOf(item), 8)
  return Object.entries(value).reduce(
    (sum, [name, item]) => sum + 4 + name.length + bytesOf(item),
    0
  )
}

/**
 * How many of the 5,000 nodes that Orca takes in a layout `node` uses up, with all it holds: those it draws (see
 * `sizeOf`), or as many as have its characters or its bytes for their share, where that is more. Orca checks a layout
 * for all three and goes on showing the last one it took, but the test kit and `orca plugin check` don't count the
 * bytes, those of the message that brings Orca the layout.
 */
export function weightOf(node: TreeSnapshot): number {
  const sent = asSent(node)
  const { nodes: most, characters, bytes } = layoutLimits
  return Math.max(
    sizeOf(node),
    (most * charactersOf(sent)) / characters,
    (most * (4 + bytesOf(sent))) / bytes
  )
}

/**
 * How many of the 5,000 nodes that Orca takes the layout drawn uses up (see `weightOf`), 10 of them for what a snapshot
 * doesn't show of its message: what is around the layout, and what the runtime puts before the keys of a nested list.
 */
export const layoutWeight = (view: TestPanel) =>
  10 + weightOf(view.tree() as TreeSnapshot)

/** The boxes among `children`, leaving out strings and empty slots. */
export function boxes(children: TreeSnapshot['children']): TreeSnapshot[] {
  return ((children ?? []) as (TreeSnapshot | string | null)[]).filter(
    (child): child is TreeSnapshot =>
      typeof child === 'object' && child !== null
  )
}

/** What an element looks like, and all in it: its type and props, whatever its key and its words. */
export const look = (item: TreeSnapshot): unknown => {
  const { label, ...props } = item.props ?? {}
  return [item.type, props, boxes(item.children).map(look)]
}

export const text = (view: TestPanel, testId: string) =>
  view.find({ testId })?.text

/**
 * A change page's title line, its name and then its badge ("add-data-worker Active"), without the
 * line on that kind of change under them; `null` while no change's page shows.
 */
export const pageTitle = (view: TestPanel): string | null => {
  if (!view.find({ testId: 'change-page-title' })) return null
  const name = view
    .findAll({ type: 'Text' })
    .find(
      (item) =>
        item.path.includes('/change-page-title/') && item.props.size === 'md'
    )
  return [name?.text, text(view, 'change-page-badge')].join(' ')
}

/**
 * The keys of the panel root's children: the header, which holds the title row, then the tabs, the
 * dashboard and the body, or a page's dashboard, its artifacts and its body. The Sessions footer after them,
 * the same under every page, is left out: src/app/sessions.test.tsx covers it and its place.
 */
export const rootKeys = (view: TestPanel) =>
  boxes(nodes(view)[0]?.children)
    .map((child) => child.key)
    .filter((key) => key !== 'sessions')

/** The room kept at the right end of the strip keyed `key`, as [its width, whether it shrinks, what is in it, by key or type]. */
export const stripEnd = (view: TestPanel, key: string) => {
  const end = boxes(nodes(view).find((node) => node.key === key)?.children)[1]
  return [
    end?.props?.width,
    end?.props?.shrink,
    boxes(end?.children).map((child) => child.key ?? child.type),
  ]
}

// The tabs, and the pages that the tabs and the rows open.

export const showTab = (
  view: TestPanel,
  tab: 'active' | 'archived' | 'specs'
) => view.press({ testId: `tab-${tab}` })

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
export const tabsOn = (
  shown: 'active' | 'archived' | 'specs',
  active = 'Todo'
) =>
  [
    [active, 'active'],
    ['Archived', 'archived'],
    ['Specs', 'specs'],
  ].map(([name, tab]) => [name, tab === shown])

/** On the Active tab, lists every active change: steps the tab on to its "Active" state. */
export async function showAll(view: TestPanel) {
  const name = () => view.find({ testId: 'tab-active' })?.text
  assert.equal(
    view.find({ testId: 'tab-active' })?.props.current,
    true,
    'on the Active tab'
  )
  for (let presses = 0; presses < 2 && name() !== 'Active'; presses++)
    await view.press({ testId: 'tab-active' })
  assert.equal(name(), 'Active')
}

/** Opens a change's page, by the change's key, from the open button that ends its row. */
export const openPage = (view: TestPanel, key: string) =>
  view.press({ testId: `changes-open-${key}` })

/** Goes back from a change's page to the list. */
export const goBack = (view: TestPanel) =>
  view.press({ testId: 'change-page-back' })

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

// The About page, and the developer tools it alone has.

/** Opens the About page, or leaves it for what is under it. */
export const pressAbout = (view: TestPanel) =>
  view.press({ testId: 'about-button' })

/** Shows the component gallery, from the About page's switch, whatever shows. */
export async function openGallery(view: TestPanel) {
  await pressAbout(view)
  await view.press({ testId: 'gallery-switch' })
}

/** Leaves the component gallery through the About page, for what is under both. */
export async function closeGallery(view: TestPanel) {
  await pressAbout(view)
  await pressAbout(view)
}

/**
 * Switches between the sample changes and the worktree's as a press on the data switch does, without the
 * About page around it, so what is under that page shows while the switch's reads still run.
 */
export function pressDataSwitch(view: TestPanel): Promise<void> {
  switchData()
  return view.settled()
}

// The empty state in the list's place.

/** The empty state in the list's place, as [its icon, its title, its description, its button's text], or null. */
export function emptyState(view: TestPanel) {
  const empty = view.find({ type: 'EmptyState' })
  return (
    empty && [
      empty.props.icon,
      empty.props.title,
      empty.props.description,
      text(view, 'changes-empty-switch'),
    ]
  )
}

export const noActive = [
  'edit',
  'No active changes',
  'New changes will show up here.',
  'Archived changes',
]

export const noArchived = [
  'package',
  'No archived changes',
  'Changes you archive will show up here.',
  'Active changes',
]

export const pressEmptySwitch = (view: TestPanel) =>
  view.press({ testId: 'changes-empty-switch' })

// The rows of the list, and a change's details there and on its page.

/** The keys, in drawing order, of the list's rows: changes, and in their details their goals and days and what they lack. */
export function rowKeys(view: TestPanel): string[] {
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) =>
      /^changes-(row|about|no-goal|no-tasks)-.*(?<!-description)$/.test(key)
    )
}

/**
 * The row of the change keyed `key` in the list, with its buttons, its name and its count. Its keyed box holds it in
 * a box of its own where the change's goal or days come close under it (see `snug` of `treeNode`).
 */
export function changeRow(
  view: TestPanel,
  key: string
): TreeSnapshot | undefined {
  const box = nodes(view).find((node) => node.key === `changes-row-${key}`)
  return box?.props?.direction === 'row' ? box : boxes(box?.children)[0]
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
  const row = new RegExp(
    `^${prefix}-(artifacts|artifact-row|progress|group|task|no-tasks|view)-`
  )
  return nodes(view)
    .map((node) => node.key ?? '')
    .filter((key) => row.test(key))
    .map((key) => key.slice(prefix.length + 1))
}

/** Whether `node` is the box under an open branch's row: the first box in it is its guide (see `treeNode`). */
const isBranchBox = (node: TreeSnapshot) =>
  node.key?.includes('-children-') === true
  && boxes(node.children)[0]?.key === node.key.replace('-children-', '-guide-')

/**
 * The rows of the box keyed `key`, or, for the box under an open branch's row, the rows beside its
 * guide, in drawing order, as a flat list: the rows under an open branch come in place of the box
 * that holds them beside their guide (see `treeNode`).
 */
export function treeRows(view: TestPanel, key: string): TreeSnapshot[] {
  const box = nodes(view).find((node) => node.key === key)
  return rowsIn(box && isBranchBox(box) ? boxes(box.children)[1] : box)
}

/** The rows in `box`, in drawing order, those under an open branch in place of the box that holds them. */
function rowsIn(box: TreeSnapshot | undefined): TreeSnapshot[] {
  return boxes(box?.children).flatMap((child) =>
    isBranchBox(child) ? rowsIn(boxes(child.children)[1]) : [child]
  )
}

/**
 * The keys of the guides drawn, in drawing order: one for each open branch (see `treeNode`), but for those of the
 * Sessions footer, which stands under every list and page.
 */
export const guideKeys = (view: TestPanel) =>
  nodes(view)
    .filter(isBranchBox)
    .map((node) => boxes(node.children)[0]?.key)
    .filter((key) => !key?.startsWith('sessions-'))

/**
 * The words of each row under the Sessions footer's heading, in drawing order, those under "Earlier" too while they
 * show, and none while there is no footer or it is collapsed. Its dividers and the spaces after them are no rows.
 */
export const footerRows = (view: TestPanel) =>
  treeRows(view, 'sessions-rows')
    .filter(({ key }) => !key?.startsWith('sessions-end-'))
    .map((row) => text(view, row.key ?? ''))

/**
 * The guide under the open branch whose boxes are keyed `<prefix>-children-<at>` and
 * `<prefix>-guide-<at>` (see `treeNode`), as [where its line starts, in px (see `startOf`), the keys
 * of the rows beside it, in drawing order (see `treeRows`)], or null while there is none. Fails
 * unless it is drawn as a guide: a box first in a row box that stretches what it holds to the
 * rows' height, with a vertical line, Orca's Separator, alone at its right end, and the rows' box
 * taking the rest of the width.
 */
export function guide(
  view: TestPanel,
  prefix: string,
  at: string
): [number, string[]] | null {
  const box = nodes(view).find(
    (node) => node.key === `${prefix}-children-${at}`
  )
  if (!box) return null
  const [line, rows] = boxes(box.children)
  assert.deepEqual(
    [
      [box.props?.direction, box.props?.align],
      [line?.key, line?.props?.justify, line?.props?.shrink],
      boxes(line?.children).map((item) => [item.type, item.props?.orientation]),
      [rows?.props?.grow, rows?.props?.width],
    ],
    [
      ['row', 'stretch'],
      [`${prefix}-guide-${at}`, 'end', false],
      [['Separator', 'vertical']],
      [true, 0],
    ],
    `the guide of ${at}`
  )
  const width = line?.props?.width
  if (typeof width !== 'number')
    throw new Error(`the guide of ${at} has no fixed width`)
  return [
    startOf(view, `${prefix}-guide-${at}`) + width - 1,
    treeRows(view, box.key ?? '').map((row) => row.key ?? ''),
  ]
}

/** The keys of the boxes right before and right after the one keyed `key`, among its parent's: null for none. */
export function around(
  view: TestPanel,
  key: string
): [string | null, string | null] {
  const siblings = boxes(
    nodes(view).find((node) =>
      boxes(node.children).some((child) => child.key === key)
    )?.children
  )
  const at = siblings.findIndex((child) => child.key === key)
  return [siblings[at - 1]?.key ?? null, siblings[at + 1]?.key ?? null]
}

/**
 * Where what the node keyed `key` draws starts, in px from the left edge of what holds the list or the
 * page: the widths of the boxes before it in each row box around it, and then, for a row box that
 * starts with an indent, an empty box of fixed width, that indent. A change's details and a group's
 * tasks sit beside their guide, in a box of their own (see `treeNode`), so a row's own indent no longer
 * says where it starts. Throws when nothing has that key, when a box before it has no fixed width, and
 * when room it doesn't count could move it: padding or a margin around it, or a gap before it in a row.
 */
export function startOf(view: TestPanel, key: string): number {
  const path: TreeSnapshot[] = []
  const find = (node: TreeSnapshot): boolean => {
    path.push(node)
    if (node.key === key || boxes(node.children).some(find)) return true
    path.pop()
    return false
  }
  const root = view.tree()
  if (!(typeof root === 'object' && root !== null && find(root)))
    throw new Error(`nothing is keyed ${key}`)
  const widthOf = (node: TreeSnapshot) => {
    const width = node.props?.width
    if (typeof width !== 'number')
      throw new Error(
        `${node.key ?? node.type}, before ${key}, has no fixed width`
      )
    return width
  }
  let start = 0
  for (const [index, node] of path.entries()) {
    const { padding, paddingX, margin, gap } = node.props ?? {}
    for (const [name, room] of Object.entries({ padding, paddingX, margin })) {
      if (room !== undefined && room !== 'none')
        throw new Error(`${node.key ?? node.type}, around ${key}, has ${name}`)
    }
    const next = path[index + 1]
    if (next === undefined || node.props?.direction !== 'row') continue
    const before = boxes(node.children).slice(
      0,
      boxes(node.children).indexOf(next)
    )
    if (before.length > 0 && gap !== 'none')
      throw new Error(`${node.key ?? node.type}, before ${key}, has a gap`)
    for (const box of before) start += widthOf(box)
  }
  const own = path.at(-1)
  const first = boxes(own?.children)[0]
  const indent =
    first?.type === 'Box'
    && (first.children ?? []).every((child) => child === null)
  return own?.props?.direction === 'row' && first && indent
    ? start + widthOf(first)
    : start
}

export const pressDetails = (view: TestPanel, name: string) =>
  view.press({ testId: `changes-details-${name}` })

/** Whether the details of the change keyed `name` show, as its details button says. */
export const detailsShown = (view: TestPanel, name: string) =>
  view
    .find({ testId: `changes-details-${name}` })
    ?.label?.startsWith('Hide details for ') === true

/** Shows a change's details, pressing its details button only while they are hidden: the current change's show from the start. */
export async function showDetails(view: TestPanel, name: string) {
  if (!detailsShown(view, name)) await pressDetails(view, name)
}

/** Presses the chevron of the nth group (from 1) of the change keyed `name`, on its page. */
export const pressChevron = (view: TestPanel, name: string, n: number) =>
  view.press({ testId: `change-page-chevron-${name}:${n}` })

/** The open groups of a change, on its page, by their number among the shown groups (from 1). */
export const openGroups = (view: TestPanel, name: string) =>
  openBranches(view, `change-page-chevron-${name}`)

/** The numbers (from 1) of the open branches whose chevrons are keyed `<prefix>:<n>`, such as a change's phases. */
export function openBranches(view: TestPanel, prefix: string): number[] {
  return view
    .findAll({ type: 'IconButton' })
    .filter(
      (button) =>
        button.key?.startsWith(`${prefix}:`) && button.props.icon === 'expand'
    )
    .map((button) => Number(button.key?.slice(prefix.length + 1)))
}

/** Presses the entry `entry` of the strip of the change whose page shows: `tasks`, `spent` or `artifacts`. */
export const pressEntry = (
  view: TestPanel,
  key: string,
  entry: 'tasks' | 'spent' | 'artifacts'
) => view.press({ testId: `change-page-artifact-${key}:${entry}` })

/** Presses the artifact `artifact` in the Artifacts row of the change whose page shows. */
export const pressArtifact = (view: TestPanel, key: string, artifact: string) =>
  view.press({ testId: `change-page-artifact-choice-${key}:${artifact}` })

/** Opens the page of each change keyed `keys` in turn, calls `check` with the key while it shows, and goes back. */
export async function onPages(
  view: TestPanel,
  keys: readonly string[],
  check: (key: string) => unknown
) {
  for (const key of keys) {
    await openPage(view, key)
    await check(key)
    await goBack(view)
  }
}

/** The rows of the change's page that shows, those of the view under its strip, in drawing order (see `treeRows`). */
export const pageRows = (view: TestPanel): TreeSnapshot[] => {
  const content = nodes(view).find((node) => node.key === 'change-page-content')
  return rowsIn(boxes(content?.children)[0])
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
      .map((item) => [
        item.text,
        item.props.size,
        item.props.tone ?? (item.props.muted ? 'muted' : 'full'),
      ]),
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
    return [
      line.props?.width,
      [
        'Progress',
        inner.props?.label,
        inner.props?.labelHidden,
        inner.props?.value,
      ],
    ]
  }
  if (line.props?.background !== undefined) {
    const { height, radius, background, border } = line.props
    return [
      line.props?.width,
      [
        'empty',
        height,
        radius,
        background,
        border,
        boxes(line.children).length,
      ],
    ]
  }
  return [line.props?.width, null]
}

/** A count's progress line, after the count's text (see `describeLine`). */
export function countLine(view: TestPanel, testId: string) {
  const badge = nodes(view).find((node) => node.key === testId)
  return describeLine(boxes(badge?.children)[1])
}

/** The full-width progress row of a change's page, as [its line (see `describeLine`), its text]; null without one. */
export function progress(view: TestPanel, name: string) {
  const row = nodes(view).find(
    (node) => node.key === `change-page-progress-${name}`
  )
  if (!row) return null
  const line = boxes(boxes(row.children).at(-1)?.children)[0]
  return [describeLine(line), text(view, `change-page-progress-${name}`)]
}

/** Orca's Progress for `checked` of `total` tasks, filled to `value` percent, its label hidden. */
export const bar = (value: number, checked: number, total: number) => [
  'Progress',
  `${checked} of ${total} tasks done`,
  true,
  value,
]
