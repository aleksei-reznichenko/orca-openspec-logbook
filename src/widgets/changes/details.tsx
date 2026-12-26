import type { OrcaNode } from 'orca'
import { Box, IconButton, read, Text } from 'orca'
import type { RowAmount } from '../../entities/change'
import {
  changeKey,
  changeTimeText,
  currentGroup,
  rowAmountText,
  shownGroups,
} from '../../entities/change'
import type { Change, Task, TaskGroup } from '../../shared/openspec'
import { costText, isDocumentId, roundedHours } from '../../shared/openspec'
import type { CellInfo, DashboardCell } from '../../shared/ui'
import {
  cellAddition,
  childInset,
  countBadge,
  countCell,
  expanderTooltip,
  markWidth,
  mutedLine,
  slot,
  tabStrip,
  treeNode,
} from '../../shared/ui'
import { designToggle, designView } from './design-view'
import { oneLine, openDocumentButton } from './document-view'
import { proposalView, sectionsToggle } from './proposal-view'
import { leftOut, pageRoom, rowNodes, rowsThatFit } from './room'
import { phasesToggle, spentView } from './spent-view'
import type { ChangeListState, RowEnd } from './state'
import {
  chooseArtifact,
  chooseGroupStates,
  chooseView,
  nextRowAmount,
  stepRowAmount,
  toggleRowTasks,
  toggleTaskDetails,
} from './state'

/**
 * The start of a change's progress row, on its page: its time, without a label (see
 * `changeTimeText`), then, when it has one, its cost (see `costText`), a dot apart, as in "1h 13m · $12".
 */
export function timeAndCost(change: Change): string | undefined {
  const parts = [
    changeTimeText(change),
    change.cost === undefined ? undefined : costText(change.cost),
  ].filter((part) => part !== undefined)
  return parts.length === 0 ? undefined : parts.join(' · ')
}

/** What a Spent cell's info button is named before each press, by what rows show next (see `nextRowAmount`). */
const rowAmountLabels: Readonly<Record<RowAmount, string>> = {
  none: 'Hide costs',
  time: 'Show times',
  cost: 'Show costs',
}

/**
 * The info button after a Spent cell's heading (see `dashboard`), keyed `key`, that steps what the rows under it,
 * which end with `end`, show at their end (see `stepRowAmount`): busy times, then costs, then nothing, but for rows
 * with their tasks hidden, which go from one of the two to the other. It is named for what its press shows, "Show
 * times", "Show costs" or "Hide costs", and outlined while rows show either.
 */
export function spentInfo(key: string, end: RowEnd): CellInfo {
  return {
    key,
    label: rowAmountLabels[nextRowAmount(end)],
    onPress: () => stepRowAmount(end),
    on: end.amount !== 'none',
  }
}

/** A Spent cell's heading while rows show each amount (see `spentCell`). */
const spentHeadings: Record<RowAmount, string> = {
  none: 'Spent',
  time: 'Busy',
  cost: 'Cost',
}

/**
 * A dashboard's Spent cell, keyed `spent`, as what the rows under it end with, `end`, steps it (see `spentInfo`): while
 * they show nothing, "Spent" over `time`, or a dash, with `cost`, when there is one, small and green at its
 * right end (see `cellAddition`); while they show busy times, "Busy" over `time` alone; while they show
 * costs, "Cost" over `cost` alone, or a dash. With `infoKey`, its info button, keyed so (see `spentInfo`).
 * Without it, as for a change page's rough span, which is no busy time, the cell can't step what rows show,
 * so it stays "Spent", whatever they show.
 *
 * Under "Spent", with a cost and a busy time of an hour or more, such as "1h 03m $34", it is a wide cell
 * (see `DashboardCell.wide`), as the two don't fit an equal share side by side; otherwise, with one short
 * value or a short time and a cost, such as "13m $6", it takes an equal share, leaving the others room.
 *
 * Under "Spent", `busyMs`, the busy time `time` writes, shows in whole hours from 10h up, after a small
 * muted "≈" that marks it rounded (see `roundedHours`), so the cost beside it has room: "≈14h" for 13h 55m.
 * Under "Busy", where the time is alone, it keeps its minutes.
 */
export function spentCell({
  time,
  busyMs,
  cost,
  infoKey,
  end,
}: {
  time: string | undefined
  busyMs: number | undefined
  cost: string | undefined
  infoKey: string | undefined
  end: RowEnd
}): DashboardCell {
  const amount = infoKey === undefined ? 'none' : end.amount
  const info = infoKey === undefined ? {} : { info: spentInfo(infoKey, end) }
  const heading = spentHeadings[amount]
  if (amount === 'time')
    return { cell: 'spent', heading, value: time ?? '–', ...info }
  if (amount === 'cost')
    return { cell: 'spent', heading, value: cost ?? '–', ...info }
  const hours = busyMs === undefined ? undefined : roundedHours(busyMs)
  const value = hours === undefined ? (time ?? '–') : rounded(hours)
  const wide =
    cost !== undefined
    && busyMs !== undefined
    && Math.round(busyMs / 1000) >= 3600
  return {
    cell: 'spent',
    heading,
    value,
    wide,
    ...cellAddition(cost, 'success'),
    ...info,
  }
}

/**
 * A list dashboard's Tasks cell, keyed `tasks`: the `checked` tasks of all `total` that its changes have (see
 * `countCell`). With `infoKey`, an info button after its heading, keyed so, hides the tasks of the lists' rows, or shows
 * them again (see `toggleRowTasks`). It is named for what its press does, "Hide tasks" or "Show tasks", and outlined
 * while the rows, which end with `end`, show them. The list gives none where nothing could take the tasks' place (see
 * `canHideTasks`).
 */
export function tasksCell({
  checked,
  total,
  infoKey,
  end,
}: {
  checked: number
  total: number
  infoKey: string | undefined
  end: RowEnd
}): DashboardCell {
  const label = end.tasks ? 'Hide tasks' : 'Show tasks'
  const info =
    infoKey === undefined
      ? {}
      : {
          info: { key: infoKey, label, onPress: toggleRowTasks, on: end.tasks },
        }
  return {
    cell: 'tasks',
    heading: 'Tasks',
    ...countCell(checked, total),
    ...info,
  }
}

/** A rounded amount, `text`, after a small muted "≈", inline in the cell's own 16px text. */
function rounded(text: string): OrcaNode {
  return (
    <Text size="md">
      <Text size="xs" muted>
        ≈
      </Text>
      {text}
    </Text>
  )
}

/**
 * Names a group among its change's by its title, as `<title>\n<index>`, so a choice survives groups
 * added or removed above it. A title that several groups share also takes the group's place among
 * them (0 for the first), so each of those groups keeps its own choice.
 */
function groupId(change: Change, group: TaskGroup): string {
  const sameTitle = shownGroups(change).filter(
    (other) => other.title === group.title
  )
  return `${group.title}\n${sameTitle.indexOf(group)}`
}

/** Keys a group by its change's key (see `changeKey`) and its name among the change's groups (see `groupId`). */
function groupKey(change: Change, group: TaskGroup): string {
  return `${changeKey(change)}\n${groupId(change, group)}`
}

/** Whether a group is open: as the person last left it, otherwise only while it is the current one. */
function isOpen(
  choices: Readonly<Record<string, boolean>>,
  change: Change,
  group: TaskGroup
): boolean {
  const key = groupKey(change, group)
  return key in choices ? choices[key] : group === currentGroup(change)
}

/**
 * Records a choice for each of `change`'s groups, as pressing each group's chevron would: open for
 * the groups `opens` accepts and collapsed for the rest. Call it from a press, not while rendering.
 */
function chooseGroups(
  change: Change,
  opens: (group: TaskGroup) => boolean
): void {
  chooseGroupStates(
    changeKey(change),
    Object.fromEntries(
      shownGroups(change).map((group) => [groupId(change, group), opens(group)])
    )
  )
}

/** A task's full text, without Markdown code marks: its lines kept, joined by line breaks. */
export function taskText(task: Task): string {
  return task.text.replace(/`/g, '')
}

/**
 * The most characters that a row has of a task's first line or a group's title: more than a panel is wide enough for.
 */
const longestLine = 300

/** A task's first line, without Markdown code marks, cut after `longestLine`. */
export function taskLine(task: Task): string {
  return oneLine(taskText(task).split('\n')[0] ?? '', longestLine)
}

/** A group's title as its row has it, cut after `longestLine`. */
const groupTitle = (group: TaskGroup) => oneLine(group.title, longestLine)

/**
 * The most of a task's full text that its details show, so that those of any task fit in a layout, whose texts Orca
 * takes up to 16,384 characters. Of 11,000 tasks in long lists, the longest had 7,310 characters and 58 lines.
 */
const longestDetails = { characters: 10_000, lines: 200 }

/** A task's full text as its details show it (see `taskText`), cut after `longestDetails`. */
function detailsText(task: Task): string {
  const text = taskText(task)
  const shown = text
    .slice(0, longestDetails.characters)
    .split('\n')
    .slice(0, longestDetails.lines)
    .join('\n')
  return shown.length < text.length ? `${shown}…` : text
}

/**
 * What a task's row counts for at most in a layout (see `rowNodes`), in the change keyed `key`, with its details `open`
 * or not and, where rows show it, its busy time or cost (`timed`). It draws 11 nodes, and 5 more for a time at its end;
 * or with open details 9, 2 more for each line, and 2 for a time after the last. Its number is in its button's name
 * too. `most` is the larger of the two counts, as a press on its expander turns one into the other.
 */
export function taskNodes(
  task: Task,
  { key, open, timed }: { key: string; open: boolean; timed: boolean }
): { nodes: number; most: number } {
  const details = detailsText(task)
  const closed = rowNodes({
    row: 'leaf',
    nodes: timed ? 16 : 11,
    texts: [task.id, taskLine(task), task.id],
    key,
  })
  const opened = rowNodes({
    row: 'leaf',
    nodes: 9 + 2 * details.split('\n').length + (timed ? 2 : 0),
    texts: [task.id, details, task.id],
    key,
  })
  return { nodes: open ? opened : closed, most: Math.max(opened, closed) }
}

/**
 * What a group's row counts for at most in a layout (see `rowNodes`), in the change keyed `key`. It draws 13 nodes, 6
 * more once a task is checked, for the fill of its count's line, and 3 more with a busy time or a cost before its count
 * (`timed`). Its title is in its chevron's name too.
 */
export function groupNodes(
  group: TaskGroup,
  { key, timed }: { key: string; timed: boolean }
): number {
  const nodes =
    13 + (group.tasks.some(({ done }) => done) ? 6 : 0) + (timed ? 3 : 0)
  return rowNodes({
    row: 'branch',
    nodes,
    texts: [groupTitle(group), groupTitle(group)],
    key,
  })
}

/**
 * A group's title split into its leading number, such as "1." in "1. Worker entry" or "2.3" in "2.3
 * Parse tasks", and the rest. A title that doesn't start with such a number (digits and at least
 * one dot) and a space has no number, so "2024 roadmap" stays whole.
 */
export function splitGroupTitle(title: string): {
  number?: string
  name: string
} {
  const match = /^(\d+\.(?:\d+\.?)*)\s+(.+)$/.exec(title)
  return match ? { number: match[1], name: match[2] } : { name: title }
}

/** Whether an artifact has nothing to show yet: blocked or skipped. */
function unavailable(artifact: Change['artifacts'][number]): boolean {
  return artifact.status === 'blocked' || artifact.status === 'skipped'
}

/** An entry of a change's artifact strip or of its Artifacts row: its id, its name and whether it is disabled. */
type StripEntry = { id: string; name: string; disabled: boolean }

/**
 * The entries of a change's artifact strip, in its order: Tasks, for its tasks artifact, disabled while
 * that is blocked or skipped; Spent, for its Spent view, enabled only for a change with a busy time, which
 * only a timing log gives (not `changeTimeText`, which also gives a rough span); and Artifacts, for a
 * change with artifacts other than tasks, disabled while all of them are (see `artifactViews`). A
 * change without artifacts has no strip to choose from, so no entries, not even Spent.
 */
function stripViews(change: Change): StripEntry[] {
  if (change.artifacts.length === 0) return []
  const tasks = change.artifacts.find((artifact) => artifact.id === 'tasks')
  const others = artifactViews(change)
  return [
    ...(tasks
      ? [{ id: 'tasks', name: 'Tasks', disabled: unavailable(tasks) }]
      : []),
    { id: 'spent', name: 'Spent', disabled: change.busyMs === undefined },
    ...(others.length > 0
      ? [
          {
            id: 'artifacts',
            name: 'Artifacts',
            disabled: others.every((it) => it.disabled),
          },
        ]
      : []),
  ]
}

/**
 * The entries of a change's Artifacts row: its artifacts other than tasks, in the order the change
 * gives them, named after them (see `artifactName`), those blocked or skipped disabled, as there is
 * nothing to show yet.
 */
function artifactViews(change: Change): StripEntry[] {
  return change.artifacts
    .filter((artifact) => artifact.id !== 'tasks')
    .map((artifact) => ({
      id: artifact.id,
      name: artifactName(artifact.id),
      disabled: unavailable(artifact),
    }))
}

/**
 * The view a change shows under its artifact strip, by its entry's id: the view `chosen` for it, while
 * its strip offers it enabled, otherwise `tasks`. A fallback leaves what was chosen remembered, so the
 * view comes back once its entry is enabled again.
 */
function shownView(change: Change, chosen: string | undefined): string {
  const entry = stripViews(change).find((item) => item.id === chosen)
  return entry && !entry.disabled ? entry.id : 'tasks'
}

/**
 * The artifact a change's Artifacts view shows, by its id: the one `chosen` in its Artifacts row while
 * that is enabled, otherwise the first enabled one, so the row never shows without a current entry; ''
 * for a change with none, whose Artifacts entry is disabled. A fallback leaves what was chosen
 * remembered, so it comes back once it is enabled again.
 */
function shownArtifact(change: Change, chosen: string | undefined): string {
  const entries = artifactViews(change).filter((entry) => !entry.disabled)
  return (entries.find((entry) => entry.id === chosen) ?? entries[0])?.id ?? ''
}

/** An artifact's name as the strip shows it: its id with a capital first letter, such as "Tasks". */
export function artifactName(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1)
}

/**
 * A button that steps the task groups of `change` through three modes: all collapsed, then only the
 * first incomplete one open (the current group, with the first unchecked task), then all open, then
 * all collapsed again. A change opens in the middle mode, as only its current group starts open.
 * The button reads the mode from the groups as they show, so it follows groups opened or collapsed
 * by their chevrons too:
 * - while the current group is collapsed, it opens it and collapses the others;
 * - once the current group is open, but not every group, it opens them all;
 * - once every group is open, it collapses them all.
 * A change whose tasks are all checked has no current group, so it skips that step; for a change
 * with one group, opening the current group opens them all.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named
 * "Expand the first incomplete group", "Expand all groups" or "Collapse all groups" for screen
 * readers, with the short tooltip "Expand first incomplete", "Expand all" or "Collapse all".
 * Pressing it records the choice for each group in `state`, as pressing each group's chevron would,
 * so the list and the change's page show the groups the same way. Null for a change without groups,
 * as there is nothing to open.
 *
 * Key: `<id>-groups-<change>`, after the change's key (see `changeKey`).
 */
export function groupsToggle({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  const groups = shownGroups(change)
  if (groups.length === 0) return null
  const choices = read(state.groupChoices)
  const open = (group: TaskGroup) => isOpen(choices, change, group)
  const current = currentGroup(change)
  const next = groups.every(open)
    ? 'collapse'
    : !current || open(current)
      ? 'all'
      : 'current'
  const opens = (group: TaskGroup) =>
    next === 'all' || (next === 'current' && group === current)
  // Opening the current group opens them all when it is the only one: say so.
  const expandAll = next === 'all' || groups.length === 1
  return (
    <IconButton
      key={`${id}-groups-${changeKey(change)}`}
      icon={next === 'collapse' ? 'collapse' : 'expand'}
      label={
        next === 'collapse'
          ? 'Collapse all groups'
          : expandAll
            ? 'Expand all groups'
            : 'Expand the first incomplete group'
      }
      tooltip={
        next === 'collapse'
          ? 'Collapse all'
          : expandAll
            ? 'Expand all'
            : 'Expand first incomplete'
      }
      size="xs"
      variant="ghost"
      onPress={() => chooseGroups(change, opens)}
    />
  )
}

/**
 * A change's artifact strip, as a strip of tabs (see `tabStrip` and `stripViews`): Tasks, Spent and
 * Artifacts. The tab of the view the change shows (see `shownView`) is the current one; pressing an enabled
 * tab shows its view, for this change alone (see `chooseView`), and pressing a disabled one does nothing.
 * The strip ends with the button that expands or collapses the change's task groups (see `groupsToggle`)
 * while the Tasks view shows, its Spent view's phases (see `phasesToggle`) while that one does, its
 * proposal's sections (see `sectionsToggle`) while its Proposal view does, or its design's sections and decisions (see
 * `designToggle`) while its Design view does. With nothing to expand, the button's place stays empty, and the tabs keep
 * theirs.
 *
 * Keys: `<id>-artifacts-<change>` for the strip, `<id>-artifact-slot-<change>:<entry>` and
 * `<id>-artifact-<change>:<entry>` for each tab's box and its list row, `<entry>` being `tasks`,
 * `artifacts` or `spent` and `<change>` the change's key (see `changeKey`), and the buttons' own.
 */
export function artifactStrip({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode {
  const key = changeKey(change)
  const view = shownView(change, read(state.views)[key])
  // The last button steps what the view shows: the Tasks view's groups, the Spent view's phases, or the rows of the
  // Artifacts view's proposal or design.
  const toggle = () => {
    if (view === 'tasks') return groupsToggle({ id, change, state })
    if (view === 'spent') return phasesToggle({ id, change, state })
    const artifact = shownArtifact(change, read(state.artifacts)[key])
    if (artifact === 'proposal') return sectionsToggle({ id, change, state })
    return artifact === 'design' ? designToggle({ id, change, state }) : null
  }
  return tabStrip({
    key: `${id}-artifacts-${key}`,
    end: [toggle()],
    tabs: stripViews(change).map((entry) => ({
      rowKey: `${id}-artifact-${key}:${entry.id}`,
      slotKey: `${id}-artifact-slot-${key}:${entry.id}`,
      name: entry.name,
      current: entry.id === view,
      disabled: entry.disabled,
      onPress: () => {
        if (!entry.disabled) chooseView(key, entry.id)
      },
    })),
  })
}

/**
 * A change's Artifacts row, under its strip while its Artifacts view shows: its artifacts
 * other than tasks (see `artifactViews`), drawn as the strip's tabs are (see `tabStrip`) across the
 * row's width, with `button` at the end, or its place left empty for null, so the entries keep theirs. `artifact`, the one shown
 * (see `shownArtifact`), is the current one; pressing an enabled one shows it, for this change alone
 * (see `chooseArtifact`), and pressing a disabled one does nothing.
 *
 * Keys: `<id>-artifact-row-<change>` for the row, `<id>-artifact-choice-slot-<change>:<artifact>` and
 * `<id>-artifact-choice-<change>:<artifact>` for each entry's box and its list row.
 */
function artifactsRow({
  id,
  change,
  artifact,
  button,
}: {
  id: string
  change: Change
  artifact: string
  button: OrcaNode
}): OrcaNode {
  const key = changeKey(change)
  return tabStrip({
    key: `${id}-artifact-row-${key}`,
    end: [button],
    tabs: artifactViews(change).map((entry) => ({
      rowKey: `${id}-artifact-choice-${key}:${entry.id}`,
      slotKey: `${id}-artifact-choice-slot-${key}:${entry.id}`,
      name: entry.name,
      current: entry.id === artifact,
      disabled: entry.disabled,
      onPress: () => {
        if (!entry.disabled) chooseArtifact(key, entry.id)
      },
    })),
  })
}

/**
 * A change's details, as the rows its page shows under the artifact strip pinned above them: the view chosen in the
 * strip (see `shownView`), Tasks unless the person chose another. For Spent, the change's time tree (see
 * `spentView`); for Artifacts, its Artifacts row (see `artifactsRow`), which scrolls with the rest, and 8px under it
 * the artifact shown in it (see `shownArtifact`): the change's proposal (see `proposalView`) or its design (see
 * `designView`), with the button that opens its file at the row's end (see `openDocumentButton`), or, for another, a
 * muted line keyed `<id>-view-<change>`, such as "Specs will show here.", where a group's title would start. Tasks shows:
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks, with a guide, a line down from the middle of the group's chevron,
 *   beside them: each a mark, the number, the first line of the text and a details expander, which
 *   shows the task's full text in its row while its details show. The expander is the only control:
 *   the mark and the text don't react to the pointer, so nothing can check or uncheck a task.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. The groups and their tasks are the branches and leaves of a tree (see
 * `treeNode`): a group's chevron starts at the page's left edge, and a task's mark under its group's title,
 * its left edge under the title's first letter (see `childInset`). "No tasks yet." starts where a
 * group's title would. The groups' counts end at the right edge.
 *
 * Where the tasks of the open groups are more than a layout takes, each group shows its first ones, that with the first
 * unchecked task before the others (see `rowsThatFit`), and under them a muted line counts the rest, from where their
 * text starts: "13 tasks aren't shown. Collapse other groups to make room.", the last part only while another group is
 * open. Of so many groups that their rows don't fit, the last are left out too, but never that with the first unchecked
 * task, and counted under the others: "40 groups aren't shown.", with the same last part while a group is open.
 *
 * Keys start with `id`, and `<change>` in them is the change's key (see `changeKey`): the Artifacts row's own
 * (see `artifactsRow`) and `<id>-gap-<change>` for the space under it;
 * `<id>-group-<change>:<n>`,
 * `<id>-chevron-<change>:<n>` and `<id>-count-<change>:<n>` for its nth shown group, that group's
 * chevron and its count (from 1), and while it is open `<id>-children-<change>:<n>` and
 * `<id>-guide-<change>:<n>` for the box under its row and the guide in it, and `<id>-end-<change>:<n>` and
 * `<id>-end-space-<change>:<n>` for the divider that ends its tasks and the space after it (see `treeNode`);
 * `<id>-task-<change>:<n>:<i>`, `<id>-expander-<change>:<n>:<i>` and
 * `<id>-task-details-<change>:<n>:<i>` for the ith task of that group (from 1), its details expander
 * and, while its details show, the column of its full text inside its row; `<id>-tasks-left-<change>:<n>` for the line
 * about the tasks of that group that aren't shown, and `<id>-groups-left-<change>` for the one about groups; and
 * `<id>-no-tasks-<change>` when there are no groups. Tasks are keyed by position, not by number: a `tasks.md` can
 * repeat a number by mistake, and Orca refuses two children with the same key.
 */
export function changeDetails({
  id,
  change,
  state,
}: {
  id: string
  change: Change
  state: ChangeListState
}): OrcaNode[] {
  const key = changeKey(change)
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)
  // The busy times or costs of the groups and tasks, while the person shows them (see `stepRowAmount`).
  const amount = read(state.rowAmount)

  // A task keyed `taskKey`, a leaf of its group, `inset` in: its mark, the number, the first line of
  // the text, shortened to fit, and at the right edge a details expander. While its details show, the
  // row shows the task's full text instead, each line on its own and wrapped to fit, with the mark,
  // the number and the expander level with its first line. The expander shows a plus while they
  // are hidden and a minus while they show, so it reads apart from the chevrons on the left. While the
  // archive's times show, the task's busy time comes before the expander, muted, when it has one; while
  // its details show, at the end of its full text instead, after a dot.
  const taskNode = (task: Task, taskKey: string, inset: number): OrcaNode[] => {
    const open = taskDetails.includes(taskKey)
    const time = rowAmountText(amount, [task])
    return treeNode({
      key: `${id}-task-${taskKey}`,
      inset,
      lead: { mark: { done: task.done } },
      prefix: task.id,
      inlinePrefix: true,
      text: open ? detailsText(task) : taskLine(task),
      ...(open
        ? {
            wrap: {
              key: `${id}-task-details-${taskKey}`,
              ...(time === undefined ? {} : { after: time }),
            },
          }
        : {}),
      ...(time === undefined || open
        ? {}
        : {
            trailing: (
              <Box key={`${id}-task-time-${taskKey}`} shrink={false}>
                <Text size="xs" muted>
                  {time}
                </Text>
              </Box>
            ),
          }),
      end: [
        <IconButton
          key={`${id}-expander-${taskKey}`}
          icon={open ? 'remove' : 'add'}
          label={`${open ? 'Hide' : 'Show'} details for task ${task.id}`}
          tooltip={expanderTooltip(open)}
          size="xs"
          variant="ghost"
          onPress={() => toggleTaskDetails(key, taskKey.slice(key.length + 1))}
        />,
      ],
    })
  }

  // The nth group, a branch whose children are its tasks: its chevron, then its title, its number
  // muted and the rest in the same colour as a change's name, and its count at the right end. Its tasks' marks start under its title's first letter. While the archive's times
  // show, the group's busy time, its tasks' added up, comes before the count, muted, and a dot after it. While it is
  // `open`, it shows its first `shown` tasks, and a line that counts the rest, with the way to make room for them where
  // `others` are open.
  const groupNode = (
    group: TaskGroup,
    n: number,
    { open, shown, others }: { open: boolean; shown: number; others: boolean }
  ): OrcaNode[] => {
    const title = groupTitle(group)
    const { number, name } = splitGroupTitle(title)
    const time = rowAmountText(amount, group.tasks)
    const count = countBadge({
      key: `${id}-count-${key}:${n}`,
      checked: group.tasks.filter((task) => task.done).length,
      total: group.tasks.length,
    })
    return treeNode({
      key: `${id}-group-${key}:${n}`,
      lead: {
        chevron: {
          key: `${id}-chevron-${key}:${n}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${title}`,
          onToggle: () =>
            chooseGroupStates(key, { [groupId(change, group)]: !open }),
        },
      },
      prefix: number,
      inlinePrefix: true,
      text: name,
      trailing:
        time === undefined ? (
          count
        ) : (
          <Box
            key={`${id}-group-time-${key}:${n}`}
            direction="row"
            align="center"
            gap="xs"
            shrink={false}
          >
            <Text size="xs" muted>
              {`${time} ·`}
            </Text>
            {count}
          </Box>
        ),
      children: {
        key: `${id}-children-${key}:${n}`,
        guideKey: `${id}-guide-${key}:${n}`,
        end: {
          key: `${id}-end-${key}:${n}`,
          spaceKey: `${id}-end-space-${key}:${n}`,
        },
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return [
            ...group.tasks
              .slice(0, shown)
              .flatMap((task, i) =>
                taskNode(task, `${key}:${n}:${i + 1}`, markInset)
              ),
            ...leftOut({
              key: `${id}-tasks-left-${key}:${n}`,
              inset: markInset + markWidth,
              count: group.tasks.length - shown,
              noun: 'task',
              others: others ? 'groups' : undefined,
            }),
          ]
        },
      },
    })
  }

  const view = shownView(change, read(state.views)[key])
  if (view === 'spent') {
    const tasks = new Map(
      change.taskGroups.flatMap((group) =>
        group.tasks.map((task) => [task.id, task])
      )
    )
    const taskTitle = (taskId: string) => {
      const task = tasks.get(taskId)
      return task ? taskLine(task) : ''
    }
    return spentView({ id, change, state, taskTitle })
  }
  if (view === 'artifacts') {
    const artifact = shownArtifact(change, read(state.artifacts)[key])
    const button = isDocumentId(artifact)
      ? openDocumentButton(id, change, artifact)
      : null
    const documentViews = { proposal: proposalView, design: designView }
    return [
      artifactsRow({ id, change, artifact, button }),
      <Box key={`${id}-gap-${key}`} height={8} shrink={false} />,
      ...(isDocumentId(artifact)
        ? documentViews[artifact]({ id, change, state })
        : [
            mutedLine(
              `${id}-view-${key}`,
              slot,
              `${artifactName(artifact)} will show here.`
            ),
          ]),
    ]
  }
  const groups = shownGroups(change)
  if (groups.length === 0)
    return [mutedLine(`${id}-no-tasks-${key}`, slot, 'No tasks yet.')]
  const timed = (tasks: readonly Task[]) =>
    rowAmountText(amount, tasks) !== undefined
  const first = currentGroup(change)
  const branches = groups.map((group, index) => ({
    own: groupNodes(group, { key, timed: timed(group.tasks) }),
    rows: isOpen(choices, change, group)
      ? group.tasks.map((task, i) =>
          taskNodes(task, {
            key,
            open: taskDetails.includes(`${key}:${index + 1}:${i + 1}`),
            timed: timed([task]),
          })
        )
      : [],
    first: group === first,
  }))
  // Every group here has tasks, so one without rows is collapsed.
  const isBranchOpen = (index: number) => branches[index].rows.length > 0
  const counts = rowsThatFit(branches, pageRoom())
  const openGroups = counts.filter(
    (shown, index) => shown !== undefined && isBranchOpen(index)
  ).length
  return [
    ...counts.flatMap((shown, index) =>
      shown === undefined
        ? []
        : groupNode(groups[index], index + 1, {
            open: isBranchOpen(index),
            shown,
            others: openGroups > 1,
          })
    ),
    ...leftOut({
      key: `${id}-groups-left-${key}`,
      inset: slot,
      count: counts.filter((shown) => shown === undefined).length,
      noun: 'group',
      others: openGroups > 0 ? 'groups' : undefined,
    }),
  ]
}
