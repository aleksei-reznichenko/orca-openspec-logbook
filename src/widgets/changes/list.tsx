import type { IconName, OrcaNode } from 'orca'
import { Box, Button, Callout, EmptyState, IconButton, read, Separator, Spinner, Text } from 'orca'
import type { ListState, RowAmount } from '../../entities/change'
import {
  archivedDayText,
  archiveMonth,
  changeKey,
  costTotal,
  currentChange,
  currentGroup,
  dataSource,
  isUnread,
  readChangeKey,
  shownGroups,
  spentTotal,
  timingOf,
} from '../../entities/change'
import { footerRowCounts, isMarkFull, statusOn } from '../../entities/chat'
import type { Change, ChangesAnswer, ChatStatus } from '../../shared/openspec'
import type { LeafMark } from '../../shared/ui'
import { countBadge, mutedLine, openBranchNodes, slot, treeNode, wrappedLineNodes, wrappedLines } from '../../shared/ui'
import {
  artifactViews,
  changeDetails,
  chooseGroups,
  hasTaskTimes,
  isOpen,
  rowAmountText,
  shownArtifact,
  shownView,
  stripViews,
  taskText,
} from './details'
import { proposalViewNodes } from './proposal-view'
import { isFooterOpen, isPhaseOpen, tokenKindCount } from './spent-view'
import type { ChangeListState } from './state'
import { chooseDetails } from './state'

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
 * What a change's Spent view draws at most, as Orca counts a layout (see `countThatFit` and `spentView`):
 * each phase's row, 18 with its amount, each open phase's guide (`openBranchNodes`) and items, 22 each at
 * most, a task's with its mark, number, text and amount, then the footer: its divider, 3 with the space
 * after it, and its three branches, 14 each, and for each open one, as `footerChoices` has them, its guide and
 * its leaves, counted as items. Until its time is read, as many as it could show: 6 phases, all open, an item
 * for each of its tasks and 12 more, for the artifacts written and the time after the tasks, and 4 models, so
 * an answer landing after a press can't take the layout past what Orca accepts. "Reading the time…" and the
 * other lines draw fewer.
 */
function spentViewNodes(
  change: Change,
  phaseChoices: Readonly<Record<string, boolean>>,
  footerChoices: Readonly<Record<string, boolean>>
): number {
  const [dividerNodes, branchNodes, phaseNodes, itemNodes] = [3, 14, 18, 22]
  const key = changeKey(change)
  const footerNodes = (models: number, phases: number) => {
    const leaves = { models, tokens: tokenKindCount, wall: phases }
    return (['models', 'tokens', 'wall'] as const).reduce(
      (sum, branch) =>
        sum
        + branchNodes
        + (isFooterOpen(footerChoices, key, branch) ? openBranchNodes + leaves[branch] * itemNodes : 0),
      dividerNodes
    )
  }
  const answer = timingOf(key)?.answer
  if (answer?.kind !== 'timing') {
    return footerNodes(4, 6) + 6 * (phaseNodes + openBranchNodes) + (change.totalTasks + 12) * itemNodes
  }
  const { breakdown } = answer
  return breakdown.phases.reduce(
    (sum, phase) =>
      sum
      + phaseNodes
      + (isPhaseOpen({ choices: phaseChoices, key, breakdown, phase })
        ? openBranchNodes + phase.items.length * itemNodes
        : 0),
    footerNodes(breakdown.use.length, breakdown.phases.length)
  )
}

/**
 * What a change's row ends with, in the list and in the Sessions footer alike: its task count and progress line,
 * when it has tasks, and before them, while rows show `amount` (see `rowAmount`), its busy time or its cost, muted,
 * and a dot, or the amount alone without a count, when it has a timing log. Null with neither.
 *
 * Keys: `<id>-count-<key>` for the count, and `<id>-time-<key>` for the box of both.
 */
export function changeStatus({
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
  const time = rowAmountText(amount, [change])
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
 * How many of `changes`, from the first, can show their details at once in a list of them all, their
 * groups open or collapsed as `groupChoices` has them: at least one. Orca refuses a layout of more
 * than 5,000 elements and texts and keeps showing the last one it accepted, so a press that goes past
 * that seems to do nothing. This adds up what each part of the list draws at most, and leaves 500 for
 * groups and tasks opened after that. It counts a change's row and the divider after its details,
 * drawn here (see `changeList`), and the details, drawn in details.tsx (see `changeDetails`): the
 * goal's line, the progress line and the space by it, the artifact strip with its last button (`artifactStrip`,
 * `groupsToggle` and the other views' own), and the view the change shows, as `views` has it (see `shownView`): for Tasks, each
 * group's row and each open group's tasks, for Spent, its tree, its phases open as `phaseChoices` has
 * them and its footer's branches as `footerChoices` does (see `spentViewNodes`), and for Artifacts, its Artifacts row and the
 * artifact shown in it, as `artifacts` has it: its proposal (see `proposalViewNodes`) or one line; and the boxes and the line of the guide beside the details
 * and beside each open group's tasks, drawn in tree.tsx (see `treeNode`); and the lines after the
 * first of each open task whose details show, as `taskDetails` has them, whose full text can run to
 * any number of lines (see `wrappedLines`); and the busy times at the end of the changes' rows, their
 * groups' and their open groups' tasks', wherever a change has them, whether or not they show: one press
 * of a Spent cell's button shows them across every expanded change at once, more than the 500 left over
 * can hold; and the marks of the chats that are on a change (see `chatMark`), on ten rows at most, as many as an answer
 * has open chats (see `chatLimits`); and the Sessions footer under the list (see `sessionsNodes`). A change on another
 * view can turn to Tasks after that, as a group can open, and a chat can go on to a change: the 500 left over are for
 * that too. Keep the counts in step with how those draw.
 */
function countThatFit({
  changes,
  groupChoices,
  phaseChoices,
  footerChoices,
  taskDetails,
  views,
  artifacts,
}: {
  changes: readonly Change[]
  groupChoices: Readonly<Record<string, boolean>>
  phaseChoices: Readonly<Record<string, boolean>>
  footerChoices: Readonly<Record<string, boolean>>
  taskDetails: readonly string[]
  views: Readonly<Record<string, string>>
  artifacts: Readonly<Record<string, string>>
}): number {
  // The panel around the rows takes less than 100, and a change's own row 12 with its count, and 3 more
  // with a busy time to show at the end, a box and a text, expanded or not.
  const timedRows = changes.filter((change) => change.busyMs !== undefined).length
  // The strips that fill a count's line, once a task is checked, add 5 to its row (see `progressLine`).
  const filledRows = changes.filter((change) => change.completedTasks > 0).length
  // The mark of the chat on a change adds 5 to its row at most: a box around the name, the mark's own, and an image
  // in two boxes (see `treeNode`'s `tail` and `leafMark`).
  const markedRows = changes.filter((change) => chatStatusOf(change) !== undefined).length
  // The box around the row of a change with a goal, which lets that come closer, adds 1 (see `treeNode`'s `snug`).
  const goalRows = changes.filter((change) => change.goal !== undefined).length
  let room =
    5000
    - 500
    - 100
    - sessionsNodes()
    - 12 * changes.length
    - 5 * filledRows
    - 3 * timedRows
    - 5 * markedRows
    - goalRows
    - monthDividerNodes * monthStarts(changes).size
  for (const [index, change] of changes.entries()) {
    // Only the Tasks view draws the groups; the Spent view its tree (see `spentViewNodes`), and the
    // Artifacts view its row, 4 for its boxes, 7 for each entry, as the strip's (see `artifactsRow`), then its
    // proposal, with the row's button (see `proposalViewNodes`), or 5 for another artifact's line, in a box with the indent before its text (see `mutedLine`).
    const view = shownView(change, views[changeKey(change)])
    const onTasks = view === 'tasks'
    if (view === 'spent') room -= spentViewNodes(change, phaseChoices, footerChoices)
    else if (view === 'artifacts') {
      const onProposal = shownArtifact(change, artifacts[changeKey(change)]) === 'proposal'
      room -= 4 + 7 * artifactViews(change).length + (onProposal ? proposalViewNodes(change) : 5)
    }
    const groups = onTasks ? shownGroups(change) : []
    const openGroups = groups.filter((group) => isOpen(groupChoices, change, group))
    const openTasks = openGroups.flatMap(({ tasks }) => tasks)
    // 7 for each of the strip's tabs (see `stripViews`: a change without artifacts has none), 15 for each
    // group and 11 for each task, and 8 for the rest: the boxes around the tabs, the open and groups
    // buttons, and the space over the view. Then 11 for the progress row with the
    // change's time and the space by it, which only a change with tasks shows; one without shows "No tasks
    // yet." on Tasks instead, 4. Then the guides, with the dividers that end them: the change's own, and
    // each open group's (see `openBranchNodes`).
    // An archived change's days in the middle of its progress row add 5: the three boxes that hold its parts,
    // and the middle's Text and words (see `archivedDayText` and `progressRow`).
    const middleNodes = change.archived && archivedDayText(change) !== undefined ? 5 : 0
    const progressNodes = change.totalTasks > 0 ? 11 + middleNodes : onTasks ? 4 : 0
    room -= 8 + progressNodes + 7 * stripViews(change).length + 15 * groups.length + 11 * openTasks.length
    // A goal's line, on every view, 4: a box with the indent before its text.
    if (change.goal !== undefined) room -= 4
    // The strips that fill a line, 5 each: the progress row's and each group's, once one of its tasks is checked.
    const filledGroups = groups.filter(({ tasks }) => tasks.some(({ done }) => done)).length
    room -= 5 * (filledGroups + (change.completedTasks > 0 ? 1 : 0))
    // And with task times to show, 3 for each group's, a box and a text, and 5 for each open group's
    // task's, as the task's row then wraps its label and the time in a box and a row (see `treeNode`).
    if (hasTaskTimes(change)) room -= 3 * groups.length + 5 * openTasks.length
    room -= openBranchNodes * (1 + openGroups.length)
    // An open task's full text costs what its first line does, and `wrappedLineNodes` for each line
    // after it. Tasks are keyed by their group's place among the shown ones and their own (from 1).
    for (const [n, group] of groups.entries()) {
      if (!openGroups.includes(group)) continue
      for (const [i, task] of group.tasks.entries()) {
        if (!taskDetails.includes(`${changeKey(change)}:${n + 1}:${i + 1}`)) continue
        room -= wrappedLineNodes * (wrappedLines(taskText(task)).length - 1)
      }
    }
    if (room < 0) return Math.max(index, 1)
  }
  return changes.length
}

/**
 * A button that steps the changes' details through three modes, as `groupsToggle` steps a change's
 * task groups: all hidden, then only the first incomplete change's shown (the current change, with
 * the first unchecked task), then all shown, then all hidden again. A list opens in the middle mode,
 * as only the current change starts with its details shown. The button reads the mode from the
 * details as they show, so it follows the changes' own details buttons too:
 * - while the first incomplete change's details are hidden, it shows them and hides the others',
 *   and in them opens the first incomplete group alone, as that change's groups button would (see
 *   `groupsToggle`): the work to do next, as the list first shows it;
 * - once they show, but not every change's, it shows them all;
 * - once every change's show, it hides them all.
 * With no incomplete change (every task checked, or none at all), and so in every list of archived
 * ones, it skips that step; with one change, showing the first incomplete change's details shows them
 * all. When not all the changes' details fit at once (see `countThatFit`), the first ones that do
 * stand for all: it shows theirs alone, and once they show, it hides them all.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named
 * "Expand the first incomplete change", "Expand all changes", "Expand the first 17 changes" or
 * "Collapse all changes" for screen readers, with the short tooltip "Expand first incomplete", "Expand
 * all", "Expand first 17" or "Collapse all".
 * Pressing it records the choice for each change in `state`, as pressing each change's details
 * button would, and for each of the first incomplete change's groups when it shows them. Null
 * without changes, as there is nothing to expand.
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
  const shows = (change: Change) => showsDetails(choices, changes, change)
  const current = currentChange(changes)
  const fitting = changes.slice(
    0,
    countThatFit({
      changes,
      groupChoices: read(state.groupChoices),
      phaseChoices: read(state.phaseChoices),
      footerChoices: read(state.footerChoices),
      taskDetails: read(state.taskDetails),
      views: read(state.views),
      artifacts: read(state.artifacts),
    })
  )
  const next = fitting.every(shows) ? 'collapse' : !current || shows(current) ? 'all' : 'current'
  const opens = (change: Change) =>
    next === 'all' ? fitting.includes(change) : next === 'current' && change === current
  // Showing the first incomplete change's details shows them all when it is the only change: say so.
  const [label, tooltip] =
    next === 'collapse'
      ? ['Collapse all changes', 'Collapse all']
      : next === 'current' && changes.length > 1
        ? ['Expand the first incomplete change', 'Expand first incomplete']
        : fitting.length < changes.length
          ? [`Expand the first ${fitting.length} changes`, `Expand first ${fitting.length}`]
          : ['Expand all changes', 'Expand all']
  return (
    <IconButton
      key={`${id}-toggle`}
      icon={next === 'collapse' ? 'collapse' : 'expand'}
      label={label}
      tooltip={tooltip}
      size="xs"
      variant="ghost"
      onPress={() => {
        chooseDetails(Object.fromEntries(changes.map((change) => [changeKey(change), opens(change)])))
        if (next === 'current' && current) {
          const group = currentGroup(current)
          chooseGroups(current, (item) => item === group)
        }
      }}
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
 * chat's mark (see `chatMark` and `statusOn`), and, at the right edge, its task count and a small progress
 * line. A change without tasks shows no count. The details button shows the change's details (see
 * `changeDetails`) under its row, with a guide, a line down from the middle of the button, beside
 * them. Their artifact strip ends with an open button, before the groups button, that calls `onOpen`
 * with the change's key, to open the change's page; a change without artifacts gets a strip with its
 * buttons alone, so its page can be opened too. While the details are hidden, so is the button. An open
 * change's details end with a divider, Orca's Separator, with 4px of space above and below it,
 * before the next change's row. The divider is the last of the rows beside the guide, so the guide
 * runs down to it and meets its left end: a corner, the divider running from the guide to the right
 * edge. Every open branch ends so, an open group's tasks and an open phase's items too (see `treeNode`),
 * but for the last group, whose divider would stand right on the change's: that one ends both.
 * The first incomplete change (see `currentChange`) starts with its details shown, and in them its
 * current group open, so the list opens on the work to do next. A change whose details the person
 * shows or hides stays that way; the others follow the work, so once a reload finds the current
 * change done, the next incomplete one shows its details in its place.
 *
 * An archived change's row has the same form, with the date its folder's name starts with muted before
 * the name. Its details start hidden even when a task is unchecked, as it is never the current change.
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
 * details, and `<id>-end-space-<change>` for the space after it; the details' own keys, as `changeDetails` gives them; and `<id>-older` for the line about
 * older archived changes.
 */
export function changeList({
  id,
  changes,
  older = 0,
  state,
  onOpen,
  empty,
}: {
  id: string
  changes: readonly Change[]
  older?: number
  state: ChangeListState
  onOpen: (key: string) => void
  empty: EmptyList
}): OrcaNode {
  if (changes.length === 0 && older === 0) return emptyState(id, empty)
  const choices = read(state.detailChoices)
  const amount = read(state.rowAmount)

  // A change's row and, while they show, its details, its children in the tree, ending with the
  // divider, and the space after it. The button that starts the row shows or hides the details, and
  // the open button in the details' strip opens the change's page. A change without tasks shows no
  // count. An archived change's row shows its name without the date its folder's name starts with,
  // which its progress row shows (see `archivedDayText`). While the archive's times show (see
  // `stepRowAmount`), a change's busy time, or its cost, comes before its count, muted, and a dot after
  // it, or alone without a count, when it has a timing log.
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
        trailing: changeStatus({ id, key, change, amount }),
        children: {
          key: `${id}-children-${key}`,
          guideKey: `${id}-guide-${key}`,
          // A goal, the first row then, has no padding: it reads as a second line of the name.
          snug: change.goal !== undefined,
          rows: ({ labelStart }) => [
            ...changeDetails({
              id,
              change,
              state,
              labelStart,
              closed: true,
              openButton: (
                <IconButton
                  key={`${id}-open-${key}`}
                  icon="open-external"
                  label={`Open ${change.name}`}
                  tooltip="Open"
                  size="xs"
                  variant="ghost"
                  onPress={() => onOpen(key)}
                />
              ),
            }),
          ],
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
 * that says why takes its place, and a list without changes shows `empty` (see `changeList`).
 *
 * Keys: `<id>-reading` for the spinner's box, `<id>-failed` and `<id>-error` for the box holding the
 * warning and the warning, `<id>-empty` for the empty state, and the list's own (see `changeList`).
 */
export function changesContent({
  id,
  changes,
  list,
  state,
  onOpen,
  reading,
  failed,
  empty,
}: {
  id: string
  changes: readonly Change[]
  list: ListState
  state: ChangeListState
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
      changeList({ id, changes, older, state, onOpen, empty })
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
