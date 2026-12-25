import type { IconName, OrcaNode } from 'orca'
import { Box, Button, Callout, EmptyState, IconButton, read, Separator, Spinner, Text } from 'orca'
import type { ListState, RowAmount } from '../../entities/change'
import {
  archiveMonth,
  changeKey,
  costTotal,
  currentChange,
  dataSource,
  isDone,
  isUnread,
  largestAmounts,
  readChangeKey,
  spentTotal,
} from '../../entities/change'
import { footerRowCounts, isMarkFull, statusOn } from '../../entities/chat'
import type { Change, ChangesAnswer, ChatStatus } from '../../shared/openspec'
import type { LeafMark } from '../../shared/ui'
import {
  countBadge,
  countWords,
  mutedLine,
  openBranchNodes,
  progressPercent,
  shareBadge,
  slot,
  treeNode,
} from '../../shared/ui'
import { rowAmountText } from './details'
import type { ChangeListState, RowEnd } from './state'
import { chooseDetails } from './state'
import { changeSummary, hasGoalOrDays } from './summary'

/** A row's height: 24px, as tall as a change's row. */
const rowHeight = 24

/**
 * What a month's divider costs in Orca's count of a layout (see `countThatFit`): its box, the two
 * lines' boxes and lines, and its text with its words.
 */
const monthDividerNodes = 7

/** A run of archived changes from one month (see `archiveMonth`): its key, its label and its changes. */
type MonthRun = { key: string; label: string; changes: Change[] }

/**
 * The months of `changes` that start a run of them, by the index of its first change, each with the
 * changes of its run: an archived change starts one when its month (see `archiveMonth`) isn't the one of
 * the change before it. The archive comes newest first by date, so each month starts once. Active
 * changes have none.
 */
function monthStarts(changes: readonly Change[]): Map<number, MonthRun> {
  const starts = new Map<number, MonthRun>()
  let run: MonthRun | undefined
  for (const [index, change] of changes.entries()) {
    const month = archiveMonth(change)
    if (month === undefined) run = undefined
    else if (month.key === run?.key) run.changes.push(change)
    else {
      run = { ...month, changes: [change] }
      starts.set(index, run)
    }
  }
  return starts
}

/**
 * A month's divider keyed `key`, as tall as a row: the month of `run` in muted 12px text, then, after a
 * dot, the busy times of its changes with a timing log added up (see `spentTotal`), and after another their
 * costs added up when some have one (see `costTotal`), between two lines that fill the rest of the row, from
 * edge to edge, as in "── Dec 2026 · 2h 05m · $13 ──". Without a logged change, the month alone. In a narrow panel the lines give way first, then the text ends in an ellipsis.
 */
function monthDivider(key: string, run: MonthRun): OrcaNode {
  const spent = spentTotal(run.changes)
  const cost = costTotal(run.changes)
  const time = `${spent === '–' ? '' : ` · ${spent}`}${cost === undefined ? '' : ` · ${cost}`}`
  return (
    <Box key={key} direction="row" align="center" gap="sm" height={rowHeight} shrink={false}>
      <Box grow width={0}>
        <Separator />
      </Box>
      <Text size="xs" muted truncate>
        {`${run.label}${time}`}
      </Text>
      <Box grow width={0}>
        <Separator />
      </Box>
    </Box>
  )
}

/**
 * Whether a change shows its details: as the person last left them, otherwise only while it is the
 * current change, so the list opens on the work to do next and follows it across reloads.
 */
function showsDetails(choices: Readonly<Record<string, boolean>>, changes: readonly Change[], change: Change): boolean {
  const key = changeKey(change)
  return Object.hasOwn(choices, key) ? choices[key] : change === currentChange(changes)
}

/**
 * How much of the largest busy time or cost of its list `change` has, as a fraction of 1 (see `largestAmounts`). None
 * while the largest is nothing.
 */
function shareOfLargest(change: Change, amount: 'time' | 'cost'): number {
  const largest = read(largestAmounts)[change.archived ? 'archive' : 'active'][amount] ?? 0
  const own = (amount === 'time' ? change.busyMs : change.cost) ?? 0
  return largest > 0 ? own / largest : 0
}

/**
 * What a change's row ends with while the lists hide their tasks (see `changeStatus`): its task count, when it has
 * tasks, muted, then a dot, its busy time or its cost, whichever `amount` says, and a bar in the place of a count's
 * progress line, filled to its share of the largest (see `shareOfLargest`). The amount and its bar have a count's
 * colors: green for a change that is done (see `isDone`), and yellow for any other. Without that amount, the count
 * alone, muted, with the bar's place left empty, so every row's text ends in one place. Null with neither.
 */
function amountStatus({
  id,
  key,
  change,
  amount,
}: {
  id: string
  key: string
  change: Change
  amount: RowAmount
}): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const count = total === 0 ? undefined : countWords(checked, total)
  const text = rowAmountText(amount, [change])
  if (amount === 'none' || text === undefined) {
    return count === undefined ? null : shareBadge({ key: `${id}-count-${key}`, text: count })
  }
  const share = shareOfLargest(change, amount)
  return (
    <Box key={`${id}-time-${key}`} direction="row" align="center" gap="xs" shrink={false}>
      {count === undefined ? null : (
        <Text size="xs" muted>
          {`${count} ·`}
        </Text>
      )}
      {shareBadge({
        key: `${id}-amount-${key}`,
        text,
        share,
        label: `${progressPercent(share, 1)}% of the ${amount === 'time' ? 'longest time' : 'highest cost'}`,
        tone: isDone(change) ? 'success' : 'warning',
      })}
    </Box>
  )
}

/**
 * What a change's row ends with, in the list and in the Sessions footer alike, as `end` says (see `rowEnd`): its task
 * count and progress line, when it has tasks, and before them, while rows show an amount, its busy time or its cost,
 * muted, and a dot, or the amount alone without a count, when it has a timing log. Null with neither. While the lists
 * hide their tasks, the two change places (see `amountStatus`).
 *
 * Keys: `<id>-count-<key>` for the count, `<id>-time-<key>` for the box of both, and `<id>-amount-<key>` for an
 * amount with a bar.
 */
export function changeStatus({
  id,
  key,
  change,
  end,
}: {
  id: string
  key: string
  change: Change
  end: RowEnd
}): OrcaNode {
  if (!end.tasks) return amountStatus({ id, key, change, amount: end.amount })
  const time = rowAmountText(end.amount, [change])
  const count =
    change.totalTasks === 0
      ? null
      : countBadge({ key: `${id}-count-${key}`, checked: change.completedTasks, total: change.totalTasks })
  if (time === undefined) return count
  return (
    <Box key={`${id}-time-${key}`} direction="row" align="center" gap="xs" shrink={false}>
      <Text size="xs" muted>
        {count === null ? time : `${time} ·`}
      </Text>
      {count}
    </Box>
  )
}

/** An open chat's mark, and the one that takes its place at every other beat, if any, by how it is doing. */
const chatMarks: Readonly<Record<ChatStatus, { mark: LeafMark; offBeat?: LeafMark }>> = {
  working: { mark: { dot: 'warning' } },
  'needs-you': { mark: { dot: 'warning', pulse: 'full' }, offBeat: { dot: 'warning', pulse: 'small' } },
  idle: { mark: { dot: 'muted' } },
}

/**
 * The mark of an open chat now, by its `status`, in the Sessions footer and on the row of the change it is on alike:
 * a dot, yellow while it works or needs the person and gray while it is idle, but at every other beat a smaller one
 * while it needs the person (see `pulse`).
 */
export function chatMark(status: ChatStatus): LeafMark {
  const { mark, offBeat = mark } = chatMarks[status]
  return isMarkFull() ? mark : offBeat
}

/** How the open chat on `change` is doing (see `statusOn`), or `undefined` without one, as for any archived change. */
function chatStatusOf(change: Change): ChatStatus | undefined {
  return change.archived ? undefined : statusOn(changeKey(change), read(dataSource) === 'sample')
}

/**
 * What the Sessions footer under the list draws at most, as Orca counts a layout (see `countThatFit`, and
 * `sessions` in src/app/sessions.tsx, which draws it): 73 for its box, divider, space and heading with its six
 * marks, each in a box and at most the dot that pulses, an image in two boxes of its own (see `leafMark`), and its
 * guide, the row of its earlier chats with their divider and guide, and the two lines about what failed; then 23 for
 * each chat, 24 for each of their changes with its amount, count and button, and 4 for each line that counts some left
 * out. All of it counts as open, its earlier chats too. Without a footer, nothing.
 */
function sessionsNodes(): number {
  const rows = footerRowCounts(read(dataSource) === 'sample')
  return rows ? 73 + 23 * rows.chats + 24 * rows.changes + 4 * rows.lines : 0
}

/**
 * How many of `changes`, from the first, can show their details at once in a list of them all: at least one. Orca
 * refuses a layout of more than 5,000 elements and texts and keeps showing the last one it accepted, so a press that
 * goes past that seems to do nothing. This adds up what each part of the panel draws at most: the Sessions footer (see
 * `sessionsNodes`), the months' dividers, every change's row, with what the person can turn on with one press or a chat
 * can add, whether or not it shows, and the details of the first changes. It leaves 500 for what a later read brings,
 * such as more changes. Keep the counts in step with how `changeList`, `changeSummary` and `treeNode` draw.
 */
function countThatFit(changes: readonly Change[]): number {
  const count = (has: (change: Change) => boolean) => changes.filter(has).length
  let room =
    5000
    - 500
    // The panel around the rows takes less.
    - 100
    - sessionsNodes()
    - monthDividerNodes * monthStarts(changes).size
    // A change's row with its count and its open button.
    - 13 * changes.length
    // The strips that fill a line (see `progressLine`): a count's, once a task is checked, or, while the lists hide
    // their tasks, a busy time's or a cost's (see `amountStatus`).
    - 5 * count((change) => change.completedTasks > 0 || change.busyMs !== undefined)
    // A busy time or a cost before the count, or after it, a box and a text (see `changeStatus`).
    - 3 * count((change) => change.busyMs !== undefined)
    // A chat's mark at most: a box around the name, the mark's own, and an image in two boxes (see `treeNode`'s `tail`
    // and `leafMark`).
    - 5 * count((change) => chatStatusOf(change) !== undefined)
    // The box around a row that lets its goal and days come closer (see `treeNode`'s `snug`).
    - count(hasGoalOrDays)
  for (const [index, change] of changes.entries()) {
    // The guide and the divider, then the goal and days, 6 (see `underTitle`), and "No tasks yet." or "No goal
    // recorded.", 4 (see `mutedLine`).
    const about = hasGoalOrDays(change)
    room -= openBranchNodes + (about ? 6 : 0) + (change.totalTasks === 0 || !about ? 4 : 0)
    if (room < 0) return Math.max(index, 1)
  }
  return changes.length
}

/**
 * A button that shows every change's details while any are hidden, and hides them all once every one's show, as they
 * are now, so it follows the changes' own details buttons too. When not all of them fit at once (see `countThatFit`),
 * the first ones that do stand for all: it shows theirs and hides the others', and once they show, it hides them all.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named "Expand all changes",
 * "Expand the first 17 changes" or "Collapse all changes" for screen readers, with the short tooltip "Expand all",
 * "Expand first 17" or "Collapse all". Pressing it records the choice for each change in `state`, as pressing each
 * change's details button would. Null without changes, as there is nothing to expand.
 *
 * Key: `<id>-toggle`.
 */
export function changesToggle({
  id,
  changes,
  state,
}: {
  id: string
  changes: readonly Change[]
  state: ChangeListState
}): OrcaNode {
  if (changes.length === 0) return null
  const choices = read(state.detailChoices)
  const fitting = changes.slice(0, countThatFit(changes))
  const collapse = fitting.every((change) => showsDetails(choices, changes, change))
  const [label, tooltip] = collapse
    ? ['Collapse all changes', 'Collapse all']
    : fitting.length < changes.length
      ? [`Expand the first ${fitting.length} changes`, `Expand first ${fitting.length}`]
      : ['Expand all changes', 'Expand all']
  return (
    <IconButton
      key={`${id}-toggle`}
      icon={collapse ? 'collapse' : 'expand'}
      label={label}
      tooltip={tooltip}
      size="xs"
      variant="ghost"
      onPress={() =>
        chooseDetails(
          Object.fromEntries(changes.map((change, index) => [changeKey(change), !collapse && index < fitting.length]))
        )
      }
    />
  )
}

/**
 * What takes the place of a list without changes, as its page gives it: Orca's empty state, its
 * `icon` above its `title` and `description`, and under them a button labeled `button` that calls
 * `onPress`, such as one that shows the other list.
 */
export type EmptyList = { icon: IconName; title: string; description: string; button: string; onPress: () => void }

/**
 * The empty state `empty` describes, in place of a list without changes.
 *
 * Keys: `<id>-empty`, and `<id>-empty-switch` for its button.
 */
function emptyState(id: string, { icon, title, description, button, onPress }: EmptyList): OrcaNode {
  return (
    <EmptyState key={`${id}-empty`} icon={icon} title={title} description={description}>
      <Button key={`${id}-empty-switch`} size="xs" variant="outline" onPress={onPress}>
        {button}
      </Button>
    </EmptyState>
  )
}

/**
 * The active changes or the archived ones: a list holds one kind, never both. Each
 * is a 24px row, a branch of a tree (see `treeNode`): a details button at the left edge (a chevron
 * like a group's, right while closed and down while open), the change's name in 12px text, shortened
 * with an ellipsis when it is too long, right after it, on an active change that an open chat is on, that
 * chat's mark (see `chatMark` and `statusOn`), then its task count and a small progress line, or what takes their place
 * while the lists hide their tasks, as `end` says (see `changeStatus`), and, at the
 * right edge, an open button that calls `onOpen` with the change's key, to open the change's page, as the
 * Sessions footer's rows end with one. A change without tasks shows no count, but has the button too, so the
 * counts' lines sit in one column and the buttons in the next. The details button shows the change's details, its
 * goal and its days (see `changeSummary`), under its row, with a guide, a line down from the middle of the button,
 * beside them. An open change's details end with a divider, Orca's Separator, with 4px of space above and below it,
 * before the next change's row. The divider is the last of the rows beside the guide, so the guide runs down to it
 * and meets its left end: a corner, the divider running from the guide to the right edge (see `treeNode`).
 * The first incomplete change (see `currentChange`) starts with its details shown. A change whose details the person
 * shows or hides stays that way; the others follow the work, so once a reload finds the current change done, the next
 * incomplete one shows its details in its place.
 *
 * An archived change's row has the same form, its name without the date its folder's name starts with. Its details start hidden even when a task is unchecked, as it is never the current change.
 * A muted line after the archived changes counts the `older` ones that `changes` leaves out, if any.
 *
 * With nothing to show, the empty state `empty` describes takes the list's place (see `emptyState`).
 *
 * Keys start with `id`, and `<change>` in them is a change's key (see `changeKey`): `<id>-list`,
 * `<id>-empty` for the list and its empty state; `<id>-rows` for
 * the rows' box; `<id>-row-<change>`, `<id>-details-<change>` and `<id>-open-<change>` for a change's
 * row, its details button and its open button; `<id>-count-<change>` for its count;
 * `<id>-dot-<change>` for the box of the mark of the chat on it;
 * `<id>-children-<change>` and `<id>-guide-<change>` for the box under its row while its details
 * show and for the guide in it (see `treeNode`); `<id>-end-<change>` for the divider that ends its
 * details, and `<id>-end-space-<change>` for the space after it; the details' own keys, as `changeSummary` gives them; and `<id>-older` for the line about
 * older archived changes.
 */
export function changeList({
  id,
  changes,
  older = 0,
  state,
  end,
  onOpen,
  empty,
}: {
  id: string
  changes: readonly Change[]
  older?: number
  state: ChangeListState
  end: RowEnd
  onOpen: (key: string) => void
  empty: EmptyList
}): OrcaNode {
  if (changes.length === 0 && older === 0) return emptyState(id, empty)
  const choices = read(state.detailChoices)

  // A change's row and, while they show, its details, its children in the tree, ending with the
  // divider, and the space after it. The button that starts the row shows or hides the details, and
  // the open button that ends it opens the change's page. A change without tasks shows no
  // count. An archived change's row shows its name without the date its folder's name starts with,
  // which its page shows (see `archivedDayText`).
  const changeRows = (change: Change): OrcaNode[] => {
    const key = changeKey(change)
    const detailsOpen = showsDetails(choices, changes, change)
    const { name } = readChangeKey(key)
    const chatStatus = chatStatusOf(change)
    return [
      ...treeNode({
        key: `${id}-row-${key}`,
        lead: {
          chevron: {
            key: `${id}-details-${key}`,
            open: detailsOpen,
            label: `${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`,
            onToggle: () => chooseDetails({ [key]: !detailsOpen }),
          },
        },
        text: name,
        ...(chatStatus ? { tail: { key: `${id}-dot-${key}`, mark: chatMark(chatStatus) } } : {}),
        trailing: changeStatus({ id, key, change, end }),
        end: [
          <IconButton
            key={`${id}-open-${key}`}
            icon="open-external"
            label={`Open ${change.name}`}
            tooltip="Open"
            size="xs"
            variant="ghost"
            onPress={() => onOpen(key)}
          />,
        ],
        children: {
          key: `${id}-children-${key}`,
          guideKey: `${id}-guide-${key}`,
          // The goal and the days, the first row then, have no padding: they read as a second line of the name.
          snug: hasGoalOrDays(change),
          rows: ({ labelStart }) => changeSummary({ id, change, labelStart }),
          end: { key: `${id}-end-${key}`, spaceKey: `${id}-end-space-${key}` },
        },
      }),
    ]
  }

  // Archived changes come in runs by month, each under its month's divider.
  const months = monthStarts(changes)
  const rows = changes.flatMap((change, index) => {
    const month = months.get(index)
    return [...(month === undefined ? [] : [monthDivider(`${id}-month-${month.key}`, month)]), ...changeRows(change)]
  })

  const olderLine =
    older > 0
      ? [
          mutedLine(
            `${id}-older`,
            slot,
            older === 1 ? "1 older archived change isn't shown." : `${older} older archived changes aren't shown.`
          ),
        ]
      : []

  // One array of rows, the box's only child, so every row keeps its key.
  return (
    <Box key={`${id}-list`} gap="xs">
      <Box key={`${id}-rows`} gap="none">
        {[...rows, ...olderLine]}
      </Box>
    </Box>
  )
}

/** A list's empty state while there is nowhere to read the worktree's changes from: why. */
const emptyReasons: Record<Exclude<ChangesAnswer['kind'], 'changes'>, string> = {
  'no-worktree': 'Open a worktree to see its changes.',
  'no-openspec': 'This worktree has no openspec folder.',
  remote: "Changes in remote worktrees can't be read yet.",
}

/**
 * A list of changes, with what takes its place while it can't show: the active changes or, with
 * `archived`, the archived ones (see `changeList`), as `list` says what is known of them (see
 * `activeListState` and `archiveListState`). Until a worktree's are first read, a spinner labeled
 * `reading`, such as "Reading changes", takes its place. When the last read failed, a warning titled
 * `failed`, such as "Couldn't read changes", gives the reason above the changes the last read that
 * worked found, or alone when none has. When there is nowhere to read changes from, an empty state
 * that says why takes its place, and a list without changes shows `empty` (see `changeList`). Its rows end as `end`
 * says (see `rowEnd`).
 *
 * Keys: `<id>-reading` for the spinner's box, `<id>-failed` and `<id>-error` for the box holding the
 * warning and the warning, `<id>-empty` for the empty state, and the list's own (see `changeList`).
 */
export function changesContent({
  id,
  changes,
  list,
  state,
  end,
  onOpen,
  reading,
  failed,
  empty,
}: {
  id: string
  changes: readonly Change[]
  list: ListState
  state: ChangeListState
  end: RowEnd
  onOpen: (key: string) => void
  reading: string
  failed: string
  empty: EmptyList
}): OrcaNode {
  const { kind, older, error } = list
  if (isUnread(list)) {
    return (
      <Box key={`${id}-reading`} align="center" paddingY="md">
        <Spinner label={reading} />
      </Box>
    )
  }
  const content =
    kind === undefined ? null : kind === 'changes' ? (
      changeList({ id, changes, older, state, end, onOpen, empty })
    ) : (
      <EmptyState key={`${id}-empty`} title="Nothing to show yet" description={emptyReasons[kind]} />
    )
  if (error === '') return content
  return (
    <Box key={`${id}-failed`} gap="sm">
      {[
        <Callout key={`${id}-error`} tone="warning" icon="warning" title={failed}>
          <Text size="xs">{error}</Text>
        </Callout>,
        ...(content ? [content] : []),
      ]}
    </Box>
  )
}
