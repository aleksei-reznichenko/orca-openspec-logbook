import type { BoxProps, OrcaNode } from 'orca'
import { Box, IconButton, read, Text } from 'orca'
import { changeKey, changeTimeText, currentGroup, progressStartText, shownGroups } from '../../entities/change'
import type { Change, Task, TaskGroup } from '../../shared/openspec'
import { formatDuration } from '../../shared/openspec'
import type { ProgressInfo } from '../../shared/ui'
import {
  childInset,
  countBadge,
  expanderTooltip,
  mutedLine,
  progressRow,
  slot,
  tabStrip,
  treeNode,
} from '../../shared/ui'
import type { ChangeListState } from './state'
import { chooseGroupStates, openArtifact, toggleRowTimes, toggleTaskDetails } from './state'

/** Whether any of a change's tasks has a busy time, from its timing log. */
export function hasTaskTimes(change: Change): boolean {
  return change.taskGroups.some((group) => group.tasks.some((task) => task.busyMs !== undefined))
}

/**
 * The info button after a Spent cell's heading (see `dashboard`), keyed `key`, that shows the busy times
 * at the end of rows, or hides them while they show (see `toggleRowTimes`): named "Show times" or "Hide
 * times", and outlined while they show.
 */
export function spentInfo(key: string, state: ChangeListState): ProgressInfo {
  const on = read(state.rowTimes)
  return { key, label: `${on ? 'Hide' : 'Show'} times`, onPress: toggleRowTimes, on }
}

/**
 * A busy time to show at the end of a row, as `formatDuration` writes it: of the busy times in `times`,
 * those given added up, or `undefined` when none is, or they round to no time at all.
 */
export function rowTime(times: readonly (number | undefined)[]): string | undefined {
  const timed = times.flatMap((ms) => (ms === undefined ? [] : [ms]))
  if (timed.length === 0) return undefined
  const text = formatDuration(timed.reduce((sum, ms) => sum + ms, 0))
  return text === '0s' ? undefined : text
}

/**
 * The info button after a change's time in its progress row (see `progressRow`), keyed
 * `<id>-time-info-<change>` and named "Time details", or `undefined` for a change without a time (see
 * `changeTimeText`). A placeholder, kept for later: pressing it does nothing.
 */
export function timeInfo({ id, change }: { id: string; change: Change }): ProgressInfo | undefined {
  if (changeTimeText(change) === undefined) return undefined
  return { key: `${id}-time-info-${changeKey(change)}`, label: 'Time details', onPress: () => undefined }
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

/**
 * The artifacts in the order the strip draws them: tasks first, since the groups below are its
 * content, then the others in the order the change gives them.
 */
function stripOrder(artifacts: Change['artifacts']): Change['artifacts'] {
  return [...artifacts.filter((item) => item.id === 'tasks'), ...artifacts.filter((item) => item.id !== 'tasks')]
}

/** An artifact's name as the strip shows it: its id with a capital first letter, such as "Tasks". */
export function artifactName(id: string): string {
  return id.charAt(0).toUpperCase() + id.slice(1)
}

/**
 * 4px of space, keyed `key`, under the progress line that starts the details of a change without
 * artifacts. Orca's Box pads both sides or neither, so a 4px box under the line adds the space below
 * alone.
 */
function topLineSpace(key: string): OrcaNode {
  return <Box key={key} height={4} shrink={false} />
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
 * A change's planning artifacts, as a strip of tabs (see `tabStrip`), their names capitalized. Tasks
 * comes first and is the current tab, since the groups below are its content; a blocked or skipped
 * artifact's tab is disabled, as there is nothing to open yet. Pressing one "opens" it, reported by
 * the artifact's id as `state.opened`, which for now is only shown under the list or the page. The
 * strip ends with `openButton`, when given, then the button that expands or collapses the change's
 * task groups (see `groupsToggle`). Without groups, the open button keeps its place, before the
 * groups button's empty one. A change without artifacts gets a strip without tabs, its buttons alone.
 *
 * Keys: `<id>-artifacts-<change>` for the strip, `<id>-artifact-slot-<change>:<artifact>` and
 * `<id>-artifact-<change>:<artifact>` for each artifact's box and its list row, `<change>` being the
 * change's key (see `changeKey`), and the buttons' own.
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
  const groups = groupsToggle({ id, change, state })
  return tabStrip({
    key: `${id}-artifacts-${key}`,
    end: openButton === undefined ? [groups] : [openButton, groups],
    inset,
    paddingY,
    tabs: stripOrder(change.artifacts).map((artifact) => ({
      rowKey: `${id}-artifact-${key}:${artifact.id}`,
      slotKey: `${id}-artifact-slot-${key}:${artifact.id}`,
      name: artifactName(artifact.id),
      current: artifact.id === 'tasks',
      disabled: artifact.status === 'blocked' || artifact.status === 'skipped',
      onPress: () => openArtifact(key, artifact.id),
    })),
  })
}

/**
 * A change's details, as the rows that show under its row in the list:
 * - its planning artifacts, under the change's name, and after them `openButton`, when given, and a
 *   button that expands or collapses its task groups (see `artifactStrip`), with 4px above and below.
 *   A change without any, such as one on a schema other than spec-driven, has no strip, unless there
 *   is an open button: then the strip holds its buttons alone;
 * - under them and as wide as their strip, a progress line filled to the share of the change's
 *   tasks that are checked, then that share, as "18%". It has no padding: it sits right on the
 *   groups, and 4px under the strip, the strip's own padding; without a strip it comes first, with
 *   4px under it. A change without tasks shows none, as it shows no count;
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks, with a guide, a line down from the middle of the group's chevron,
 *   beside them: each a mark, the number, the first line of the text and a details expander, which
 *   shows the task's full text in its row while its details show. The expander is the only control:
 *   the mark and the text don't react to the pointer, so nothing can check or uncheck a task.
 * Without `head`, as the change's page asks, the first two are left out: the page pins them above.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. The artifact strip and the progress line start on `labelStart`:
 * 24px in, in the list, where the change's name starts, and 0 on the change's page, so they start
 * at its left edge. The groups and their tasks are the branches and leaves of a tree (see
 * `treeNode`): a group's chevron sits under that line, and a task's mark under its group's title,
 * its left edge under the title's first letter (see `childInset`). "No tasks yet." starts where a
 * group's title would. The groups' counts end at the right edge, under a change's own count in the
 * list. The rows end with the last task or "No tasks yet.":
 * whoever draws them adds any divider after them.
 *
 * Keys start with `id`, and `<change>` in them is the change's key (see `changeKey`): the strip's own
 * (see `artifactStrip`); `<id>-progress-<change>` for its progress line's row and, without a strip,
 * `<id>-space-<change>` for the space under it; `<id>-group-<change>:<n>`,
 * `<id>-chevron-<change>:<n>` and `<id>-count-<change>:<n>` for its nth shown group, that group's
 * chevron and its count (from 1), and while it is open `<id>-children-<change>:<n>` and
 * `<id>-guide-<change>:<n>` for the box under its row and the guide in it (see `treeNode`);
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
}: {
  id: string
  change: Change
  state: ChangeListState
  labelStart: number
  head?: boolean
  openButton?: OrcaNode
}): OrcaNode[] {
  const key = changeKey(change)
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)
  // The busy times of the groups and tasks, while the person shows them (see `toggleRowTimes`).
  const timesShown = read(state.rowTimes)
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
    const time = timesShown ? rowTime([task.busyMs]) : undefined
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
  const groupNode = (group: TaskGroup, n: number): OrcaNode[] => {
    const open = isOpen(choices, change, group)
    const title = splitGroupTitle(group.title)
    const time = timesShown ? rowTime(group.tasks.map((task) => task.busyMs)) : undefined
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
        rows: (at) => {
          const markInset = childInset(at.labelStart, 'mark')
          return group.tasks.flatMap((task, i) => taskNode(task, `${key}:${n}:${i + 1}`, markInset))
        },
      },
    })
  }

  // The artifacts, of a change that has some, then its progress (see `progressRow`), as wide as their
  // strip, starting with the change's time (see `progressStartText`), and only for a change with tasks,
  // as only those show a count. The row has no padding: it
  // sits right on the groups, and 4px under the artifacts, the strip's own padding. Without a strip
  // it comes first, and keeps 4px over the groups (see `topLineSpace`).
  const withStrip = change.artifacts.length > 0 || openButton !== undefined
  const progress =
    change.totalTasks > 0
      ? [
          progressRow({
            key: `${id}-progress-${key}`,
            checked: change.completedTasks,
            total: change.totalTasks,
            inset: labelStart,
            paddingY: 'none',
            start: progressStartText(change),
            info: timeInfo({ id, change }),
          }),
          ...(withStrip ? [] : [topLineSpace(`${id}-space-${key}`)]),
        ]
      : []
  const above = head
    ? [
        ...(withStrip ? [artifactStrip({ id, change, state, inset: labelStart, paddingY: 'xs', openButton })] : []),
        ...progress,
      ]
    : []
  const groups = shownGroups(change)
  // "No tasks yet." starts where a group's title would.
  if (groups.length === 0) return [...above, mutedLine(`${id}-no-tasks-${key}`, groupInset + slot, 'No tasks yet.')]
  return [...above, ...groups.flatMap((group, index) => groupNode(group, index + 1))]
}
