import type { BoxProps, OrcaNode } from 'orca'
import { Box, IconButton, read, Text } from 'orca'
import type { RowAmount } from '../../entities/change'
import { archivedDayText, changeKey, changeTimeText, currentGroup, shownGroups } from '../../entities/change'
import type { Change, Task, TaskGroup } from '../../shared/openspec'
import { costText, minuteDuration, roundedHours } from '../../shared/openspec'
import type { CellInfo, DashboardCell } from '../../shared/ui'
import {
  cellAddition,
  childInset,
  countBadge,
  expanderTooltip,
  indent,
  mutedLine,
  progressRow,
  slot,
  tabStrip,
  treeNode,
} from '../../shared/ui'
import { openProposalButton, proposalView, sectionsToggle } from './proposal-view'
import { phasesToggle, spentView } from './spent-view'
import type { ChangeListState } from './state'
import { chooseArtifact, chooseGroupStates, chooseView, nextRowAmount, stepRowAmount, toggleTaskDetails } from './state'

/**
 * The start of a change's progress row, in the lists and on its page: its time, without a label (see
 * `changeTimeText`), then, when it has one, its cost (see `costText`), a dot apart, as in "1h 13m · $12".
 */
export function timeAndCost(change: Change): string | undefined {
  const parts = [changeTimeText(change), change.cost === undefined ? undefined : costText(change.cost)].filter(
    (part) => part !== undefined
  )
  return parts.length === 0 ? undefined : parts.join(' · ')
}

/** Whether any of a change's tasks has a busy time, from its timing log. */
export function hasTaskTimes(change: Change): boolean {
  return change.taskGroups.some((group) => group.tasks.some((task) => task.busyMs !== undefined))
}

/** What a Spent cell's info button is named before each press, by what rows show next (see `nextRowAmount`). */
const rowAmountLabels: Readonly<Record<RowAmount, string>> = {
  none: 'Hide costs',
  time: 'Show times',
  cost: 'Show costs',
}

/**
 * The info button after a Spent cell's heading (see `dashboard`), keyed `key`, that steps what rows show at
 * their end (see `stepRowAmount`): busy times, then costs, then nothing. It is named for what its press
 * shows, "Show times", "Show costs" or "Hide costs", and outlined while rows show either.
 */
export function spentInfo(key: string, state: ChangeListState): CellInfo {
  const amount = read(state.rowAmount)
  return { key, label: rowAmountLabels[nextRowAmount(amount)], onPress: stepRowAmount, on: amount !== 'none' }
}

/** A Spent cell's heading while rows show each amount (see `spentCell`). */
const spentHeadings: Record<RowAmount, string> = { none: 'Spent', time: 'Busy', cost: 'Cost' }

/**
 * A dashboard's Spent cell, keyed `spent`, as what rows show at their end steps it (see `spentInfo`): while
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
  state,
}: {
  time: string | undefined
  busyMs: number | undefined
  cost: string | undefined
  infoKey: string | undefined
  state: ChangeListState
}): DashboardCell {
  const amount = infoKey === undefined ? 'none' : read(state.rowAmount)
  const info = infoKey === undefined ? {} : { info: spentInfo(infoKey, state) }
  const heading = spentHeadings[amount]
  if (amount === 'time') return { cell: 'spent', heading, value: time ?? '–', ...info }
  if (amount === 'cost') return { cell: 'spent', heading, value: cost ?? '–', ...info }
  const hours = busyMs === undefined ? undefined : roundedHours(busyMs)
  const value = hours === undefined ? (time ?? '–') : rounded(hours)
  const wide = cost !== undefined && busyMs !== undefined && Math.round(busyMs / 1000) >= 3600
  return { cell: 'spent', heading, value, wide, ...cellAddition(cost, 'success'), ...info }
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
 * What to show at the end of a row while rows show `amount` (see `ChangeListState.rowAmount`): of `items`,
 * a change, a group's tasks or a task, their busy times added up (see `rowTime`), or their costs added up
 * (see `costText`); `undefined` for `none`, or when none of them has one.
 */
export function rowAmountText(
  amount: RowAmount,
  items: readonly { busyMs?: number; cost?: number }[]
): string | undefined {
  if (amount === 'time') return rowTime(items.map((item) => item.busyMs))
  if (amount === 'none') return undefined
  const costs = items.flatMap(({ cost }) => (cost === undefined ? [] : [cost]))
  return costs.length === 0 ? undefined : costText(costs.reduce((sum, dollars) => sum + dollars, 0))
}

/**
 * A busy time to show at the end of a row, in whole minutes (see `minuteDuration`): of the busy times in
 * `times`, those given added up, or `undefined` when none is, or they round to no time at all.
 */
export function rowTime(times: readonly (number | undefined)[]): string | undefined {
  const timed = times.flatMap((ms) => (ms === undefined ? [] : [ms]))
  if (timed.length === 0) return undefined
  const text = minuteDuration(timed.reduce((sum, ms) => sum + ms, 0))
  return text === '0m' ? undefined : text
}

/**
 * Names a group among its change's by its title, as `<title>\n<index>`, so a choice survives groups
 * added or removed above it. A title that several groups share also takes the group's place among
 * them (0 for the first), so each of those groups keeps its own choice.
 */
function groupId(change: Change, group: TaskGroup): string {
  const sameTitle = shownGroups(change).filter((other) => other.title === group.title)
  return `${group.title}\n${sameTitle.indexOf(group)}`
}

/** Keys a group by its change's key (see `changeKey`) and its name among the change's groups (see `groupId`). */
function groupKey(change: Change, group: TaskGroup): string {
  return `${changeKey(change)}\n${groupId(change, group)}`
}

/** Whether a group is open: as the person last left it, otherwise only while it is the current one. */
export function isOpen(choices: Readonly<Record<string, boolean>>, change: Change, group: TaskGroup): boolean {
  const key = groupKey(change, group)
  return key in choices ? choices[key] : group === currentGroup(change)
}

/**
 * Records a choice for each of `change`'s groups, as pressing each group's chevron would: open for
 * the groups `opens` accepts and collapsed for the rest. Call it from a press, not while rendering.
 */
export function chooseGroups(change: Change, opens: (group: TaskGroup) => boolean): void {
  chooseGroupStates(
    changeKey(change),
    Object.fromEntries(shownGroups(change).map((group) => [groupId(change, group), opens(group)]))
  )
}

/** A task's full text, without Markdown code marks: its lines kept, joined by line breaks. */
export function taskText(task: Task): string {
  return task.text.replace(/`/g, '')
}

/** A task's first line, without Markdown code marks. */
export function taskLine(task: Task): string {
  return taskText(task).split('\n')[0] ?? ''
}

/**
 * A group's title split into its leading number, such as "1." in "1. Worker entry" or "2.3" in "2.3
 * Parse tasks", and the rest. A title that doesn't start with such a number (digits and at least
 * one dot) and a space has no number, so "2024 roadmap" stays whole.
 */
export function splitGroupTitle(title: string): { number?: string; name: string } {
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
export function stripViews(change: Change): StripEntry[] {
  if (change.artifacts.length === 0) return []
  const tasks = change.artifacts.find((artifact) => artifact.id === 'tasks')
  const others = artifactViews(change)
  return [
    ...(tasks ? [{ id: 'tasks', name: 'Tasks', disabled: unavailable(tasks) }] : []),
    { id: 'spent', name: 'Spent', disabled: change.busyMs === undefined },
    ...(others.length > 0 ? [{ id: 'artifacts', name: 'Artifacts', disabled: others.every((it) => it.disabled) }] : []),
  ]
}

/**
 * The entries of a change's Artifacts row: its artifacts other than tasks, in the order the change
 * gives them, named after them (see `artifactName`), those blocked or skipped disabled, as there is
 * nothing to show yet.
 */
export function artifactViews(change: Change): StripEntry[] {
  return change.artifacts
    .filter((artifact) => artifact.id !== 'tasks')
    .map((artifact) => ({ id: artifact.id, name: artifactName(artifact.id), disabled: unavailable(artifact) }))
}

/**
 * The view a change shows under its artifact strip, by its entry's id: the view `chosen` for it, while
 * its strip offers it enabled, otherwise `tasks`. A fallback leaves what was chosen remembered, so the
 * view comes back once its entry is enabled again.
 */
export function shownView(change: Change, chosen: string | undefined): string {
  const entry = stripViews(change).find((item) => item.id === chosen)
  return entry && !entry.disabled ? entry.id : 'tasks'
}

/**
 * The artifact a change's Artifacts view shows, by its id: the one `chosen` in its Artifacts row while
 * that is enabled, otherwise the first enabled one, so the row never shows without a current entry; ''
 * for a change with none, whose Artifacts entry is disabled. A fallback leaves what was chosen
 * remembered, so it comes back once it is enabled again.
 */
export function shownArtifact(change: Change, chosen: string | undefined): string {
  const entries = artifactViews(change).filter((entry) => !entry.disabled)
  return (entries.find((entry) => entry.id === chosen) ?? entries[0])?.id ?? ''
}

/** An artifact's name as the strip shows it: its id with a capital first letter, such as "Tasks". */
export function artifactName(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1)
}

/**
 * `height` px of space, keyed `key`, between two rows of a change's details:
 * - by its progress line: over it, 4px under the change's row or 6px under its goal, whose text has no room of its
 *   own under it as a row has, or, for a change without artifacts, 4px under it, over the groups;
 * - over the view, so it starts 8px under the last row of tabs: 8px under the Artifacts row, or 4px under the strip,
 *   whose padding is the rest. On the change's page, the strip is pinned, 8px over the view by its layout.
 *
 * Orca's Box pads both sides or neither, so a box adds the space on one side alone.
 */
function space(key: string, height = 4): OrcaNode {
  return <Box key={key} height={height} shrink={false} />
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
export function groupsToggle({ id, change, state }: { id: string; change: Change; state: ChangeListState }): OrcaNode {
  const groups = shownGroups(change)
  if (groups.length === 0) return null
  const choices = read(state.groupChoices)
  const open = (group: TaskGroup) => isOpen(choices, change, group)
  const current = currentGroup(change)
  const next = groups.every(open) ? 'collapse' : !current || open(current) ? 'all' : 'current'
  const opens = (group: TaskGroup) => next === 'all' || (next === 'current' && group === current)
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
      tooltip={next === 'collapse' ? 'Collapse all' : expandAll ? 'Expand all' : 'Expand first incomplete'}
      size="xs"
      variant="ghost"
      onPress={() => chooseGroups(change, opens)}
    />
  )
}

/**
 * A change's artifact strip, as a strip of tabs (see `tabStrip` and `stripViews`): Tasks, Spent and
 * Artifacts. The tab of the view the change shows (see `shownView`) is the current one; pressing an enabled
 * tab shows its view, for this change alone, in the list and on its page (see `chooseView`), and
 * pressing a disabled one does nothing. The strip ends with `openButton`, when given, then the button
 * that expands or collapses the change's task groups (see `groupsToggle`) while the Tasks view shows,
 * its Spent view's phases (see `phasesToggle`) while that one does, or its proposal's sections (see
 * `sectionsToggle`) while its Proposal view does.
 * With nothing to expand, the other buttons keep their places, before the last button's
 * empty one, and the tabs keep theirs. A change without artifacts gets a strip without tabs, its
 * buttons alone.
 *
 * Keys: `<id>-artifacts-<change>` for the strip, `<id>-artifact-slot-<change>:<entry>` and
 * `<id>-artifact-<change>:<entry>` for each tab's box and its list row, `<entry>` being `tasks`,
 * `artifacts` or `spent` and `<change>` the change's key (see `changeKey`), and the buttons' own.
 */
export function artifactStrip({
  id,
  change,
  state,
  inset,
  paddingY,
  openButton,
}: {
  id: string
  change: Change
  state: ChangeListState
  inset: number
  paddingY: BoxProps['paddingY']
  openButton?: OrcaNode
}): OrcaNode {
  const key = changeKey(change)
  const view = shownView(change, read(state.views)[key])
  // The last button steps what the view shows: the Tasks view's groups, the Spent view's phases, or the sections of
  // the Artifacts view's proposal.
  const toggle = () => {
    if (view === 'tasks') return groupsToggle({ id, change, state })
    if (view === 'spent') return phasesToggle({ id, change, state })
    const onProposal = shownArtifact(change, read(state.artifacts)[key]) === 'proposal'
    return onProposal ? sectionsToggle({ id, change, state }) : null
  }
  return tabStrip({
    key: `${id}-artifacts-${key}`,
    end: [...(openButton === undefined ? [] : [openButton]), toggle()],
    inset,
    paddingY,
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
 * A change's Artifacts row, `inset` in, under its strip while its Artifacts view shows: its artifacts
 * other than tasks (see `artifactViews`), drawn as the strip's tabs are (see `tabStrip`) across the
 * row's width, with `button` at the end, or its place left empty for null, so the entries keep theirs. `artifact`, the one shown
 * (see `shownArtifact`), is the current one; pressing an enabled one shows it, for this change alone,
 * in the list and on its page (see `chooseArtifact`), and pressing a disabled one does nothing.
 *
 * Keys: `<id>-artifact-row-<change>` for the row, `<id>-artifact-choice-slot-<change>:<artifact>` and
 * `<id>-artifact-choice-<change>:<artifact>` for each entry's box and its list row.
 */
function artifactsRow({
  id,
  change,
  artifact,
  button,
  inset,
}: {
  id: string
  change: Change
  artifact: string
  button: OrcaNode
  inset: number
}): OrcaNode {
  const key = changeKey(change)
  return tabStrip({
    key: `${id}-artifact-row-${key}`,
    end: [button],
    inset,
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
 * A change's details, as the rows that show under its row in the list:
 * - its goal, whole, in a muted line close under its name, which wraps; none for a change without one;
 * - under the change's name, a progress line filled to the share of the change's tasks that are
 *   checked, then that share, as "18%", 4px under the change's row, or 6px under its goal. A change without tasks shows none,
 *   as it shows no count;
 * - its planning artifacts, as wide as the line, and after them `openButton`, when given, and a
 *   button that expands or collapses its task groups (see `artifactStrip`), 4px under the progress line and 8px
 *   over the view they switch (see `space`). A change without any, such as one on a schema other
 *   than spec-driven, has no strip, unless there is an open button: then the strip holds its buttons
 *   alone, and without a strip, the line keeps 4px over the groups instead;
 * - then the view chosen in the strip (see `shownView`), Tasks unless the person chose another: for
 *   Spent, the change's time tree (see `spentView`); for Artifacts, its Artifacts row (see
 *   `artifactsRow`), then the artifact shown in it (see `shownArtifact`): the change's proposal (see
 *   `proposalView`), with the button that opens its file at the row's end (see `openProposalButton`), or, for
 *   another, a muted line keyed `<id>-view-<change>`, such as "Design will show here.", where a group's title
 *   would start. Tasks shows the rest:
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks, with a guide, a line down from the middle of the group's chevron,
 *   beside them: each a mark, the number, the first line of the text and a details expander, which
 *   shows the task's full text in its row while its details show. The expander is the only control:
 *   the mark and the text don't react to the pointer, so nothing can check or uncheck a task.
 * Without `head`, as the change's page asks, the first three are left out: the page pins them above, and
 * the Artifacts row, part of the view, scrolls with the rest.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. The artifact strip and the progress line start on `labelStart`:
 * 24px in, in the list, where the change's name starts, and 0 on the change's page, so they start
 * at its left edge. The groups and their tasks are the branches and leaves of a tree (see
 * `treeNode`): a group's chevron sits under that line, and a task's mark under its group's title,
 * its left edge under the title's first letter (see `childInset`). "No tasks yet." starts where a
 * group's title would. The groups' counts end at the right edge, under a change's own count in the
 * list. The rows end with the last task or "No tasks yet.":
 * whoever draws them adds any divider after them, and says so with `closed`, so the last group, while
 * open, leaves out its own divider (see `treeNode`), as the last branch of a Spent view and the last section of a
 * proposal do.
 *
 * Keys start with `id`, and `<change>` in them is the change's key (see `changeKey`): the strip's own
 * (see `artifactStrip`); `<id>-goal-<change>` for its goal's line; `<id>-progress-<change>` for its progress
 * line's row and `<id>-space-<change>` for the space over it, with a strip, or under it, without one; `<id>-gap-<change>`
 * for the space over the view (see `space`);
 * `<id>-group-<change>:<n>`,
 * `<id>-chevron-<change>:<n>` and `<id>-count-<change>:<n>` for its nth shown group, that group's
 * chevron and its count (from 1), and while it is open `<id>-children-<change>:<n>` and
 * `<id>-guide-<change>:<n>` for the box under its row and the guide in it, and `<id>-end-<change>:<n>` and
 * `<id>-end-space-<change>:<n>` for the divider that ends its tasks and the space after it, but for the last
 * group's with `closed` (see `treeNode`);
 * `<id>-task-<change>:<n>:<i>`, `<id>-expander-<change>:<n>:<i>` and
 * `<id>-task-details-<change>:<n>:<i>` for the ith task of that group (from 1), its details expander
 * and, while its details show, the column of its full text inside its row; and `<id>-no-tasks-<change>` when there are no groups. Tasks are keyed by
 * position, not by number: a `tasks.md` can repeat a number by mistake, and Orca refuses two children
 * with the same key.
 */
export function changeDetails({
  id,
  change,
  state,
  labelStart,
  head = true,
  openButton,
  closed = false,
}: {
  id: string
  change: Change
  state: ChangeListState
  labelStart: number
  head?: boolean
  openButton?: OrcaNode
  closed?: boolean
}): OrcaNode[] {
  const key = changeKey(change)
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)
  // The busy times or costs of the groups and tasks, while the person shows them (see `stepRowAmount`).
  const amount = read(state.rowAmount)
  // Where a group's chevron starts, so that it sits under the line the details start on (14px in, in
  // the list).
  const groupInset = childInset(labelStart, 'chevron')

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
      text: open ? taskText(task) : taskLine(task),
      ...(open
        ? { wrap: { key: `${id}-task-details-${taskKey}`, ...(time === undefined ? {} : { after: time }) } }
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
  // muted and the rest in the same colour as a change's name, and its count at the right end, under
  // the change's count. Its tasks' marks start under its title's first letter. While the archive's times
  // show, the group's busy time, its tasks' added up, comes before the count, muted, and a dot after it.
  const groupNode = (group: TaskGroup, n: number, last: boolean): OrcaNode[] => {
    const open = isOpen(choices, change, group)
    const title = splitGroupTitle(group.title)
    const time = rowAmountText(amount, group.tasks)
    const count = countBadge({
      key: `${id}-count-${key}:${n}`,
      checked: group.tasks.filter((task) => task.done).length,
      total: group.tasks.length,
    })
    return treeNode({
      key: `${id}-group-${key}:${n}`,
      inset: groupInset,
      lead: {
        chevron: {
          key: `${id}-chevron-${key}:${n}`,
          open,
          label: `${open ? 'Collapse' : 'Expand'} ${group.title}`,
          onToggle: () => chooseGroupStates(key, { [groupId(change, group)]: !open }),
        },
      },
      prefix: title.number,
      inlinePrefix: true,
      text: title.name,
      trailing:
        time === undefined ? (
          count
        ) : (
          <Box key={`${id}-group-time-${key}:${n}`} direction="row" align="center" gap="xs" shrink={false}>
            <Text size="xs" muted>
              {`${time} ·`}
            </Text>
            {count}
          </Box>
        ),
      children: {
        key: `${id}-children-${key}:${n}`,
        guideKey: `${id}-guide-${key}:${n}`,
        // The last group's divider would stand right on the one that ends the details: that one alone.
        ...(last && closed ? {} : { end: { key: `${id}-end-${key}:${n}`, spaceKey: `${id}-end-space-${key}:${n}` } }),
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return group.tasks.flatMap((task, i) => taskNode(task, `${key}:${n}:${i + 1}`, markInset))
        },
      },
    })
  }

  // The change's goal, whole, from where its name starts, for one that has a goal. Unlike a `mutedLine`, it has no
  // padding, so it sits close under the name (see `children.snug` in `treeNode`).
  const goal =
    change.goal === undefined
      ? []
      : [
          <Box key={`${id}-goal-${key}`} direction="row" gap="none">
            {indent(labelStart)}
            <Text size="xs" muted>
              {change.goal}
            </Text>
          </Box>,
        ]
  // The progress (see `progressRow`), starting with the change's time and cost (see `timeAndCost`), on an
  // archived change with its days in the middle (see `archivedDayText`), and only for
  // a change with tasks, as only those show a count, then the artifacts, of a change that has
  // some, over the view they switch. The row has no padding: with a strip, it keeps 4px under the
  // change's row, or 6px under its goal (see `space`), and the strip's own padding under it; without one,
  // it sits right on them, and keeps 4px over the groups.
  const withStrip = change.artifacts.length > 0 || openButton !== undefined
  const progress =
    change.totalTasks > 0
      ? [
          ...(withStrip ? [space(`${id}-space-${key}`, goal.length > 0 ? 6 : 4)] : []),
          progressRow({
            key: `${id}-progress-${key}`,
            checked: change.completedTasks,
            total: change.totalTasks,
            inset: labelStart,
            paddingY: 'none',
            start: timeAndCost(change),
            ...(change.archived ? { middle: archivedDayText(change) } : {}),
          }),
          ...(withStrip ? [] : [space(`${id}-space-${key}`)]),
        ]
      : []
  const above = head
    ? [
        ...goal,
        ...progress,
        ...(withStrip ? [artifactStrip({ id, change, state, inset: labelStart, paddingY: 'xs', openButton })] : []),
      ]
    : []
  // Under them, the view chosen in the strip (see `shownView`): the time tree for Spent (see `spentView`),
  // the Artifacts row and the artifact shown in it, the proposal (see `proposalView`) or a muted line where a
  // group's title would start, and the groups for Tasks.
  const view = shownView(change, read(state.views)[key])
  const gap = `${id}-gap-${key}`
  const underStrip = head && withStrip ? [space(gap)] : []
  if (view === 'spent') {
    const tasks = new Map(change.taskGroups.flatMap((group) => group.tasks.map((task) => [task.id, task])))
    const taskTitle = (taskId: string) => {
      const task = tasks.get(taskId)
      return task ? taskLine(task) : ''
    }
    return [...above, ...underStrip, ...spentView({ id, change, state, labelStart, taskTitle, closed })]
  }
  if (view === 'artifacts') {
    const artifact = shownArtifact(change, read(state.artifacts)[key])
    const onProposal = artifact === 'proposal'
    const button = onProposal ? openProposalButton(id, change) : null
    return [
      ...above,
      artifactsRow({ id, change, artifact, button, inset: labelStart }),
      space(gap, 8),
      ...(onProposal
        ? proposalView({ id, change, state, labelStart, closed })
        : [mutedLine(`${id}-view-${key}`, groupInset + slot, `${artifactName(artifact)} will show here.`)]),
    ]
  }
  const groups = shownGroups(change)
  // "No tasks yet." starts where a group's title would.
  if (groups.length === 0) {
    return [...above, ...underStrip, mutedLine(`${id}-no-tasks-${key}`, groupInset + slot, 'No tasks yet.')]
  }
  return [
    ...above,
    ...underStrip,
    ...groups.flatMap((group, index) => groupNode(group, index + 1, index === groups.length - 1)),
  ]
}
