import type { Atom, BoxProps, OrcaNode } from 'orca'
import { atom, Box, Button, EmptyState, IconButton, Row, read, Separator, set, Text } from 'orca'
import type { Change, Task, TaskGroup } from './changes'
import { changeKey, readChangeKey } from './changes'
import { indent, slot } from './components/layout'
import { countBadge, progressRow } from './components/progress'
import { tabStrip } from './components/tab-strip'
import { mutedLine, prefixedText } from './components/text'

/**
 * What a change list remembers: the artifact opened last, as `<change>/<artifact>`, the changes
 * whose details the person showed (true) or hid (false) themselves, by `<change>`, the task groups
 * the person opened (true) or collapsed (false) themselves, by `groupKey`, and the tasks showing
 * their details, as `<change>:<n>:<i>` for the ith task of the nth shown group. `<change>` is the
 * change's key (see `changeKey`), so an active and an archived change in folders of the same name
 * each keep their own. Changes missing from `detailChoices` follow the current change, and groups
 * missing from `groupChoices` the current group, so a list nobody has touched shows the work to do
 * next.
 */
export type ChangeListState = {
  opened: Atom<string>
  detailChoices: Atom<Readonly<Record<string, boolean>>>
  groupChoices: Atom<Readonly<Record<string, boolean>>>
  taskDetails: Atom<readonly string[]>
}

/** State for one change list, with nothing opened or chosen. Create it once, outside rendering. */
export function changeListState(): ChangeListState {
  return {
    opened: atom(''),
    detailChoices: atom<Readonly<Record<string, boolean>>>({}),
    groupChoices: atom<Readonly<Record<string, boolean>>>({}),
    taskDetails: atom<readonly string[]>([]),
  }
}

/**
 * The space before the open button that ends a change's row: 2px. An `xs` icon button draws its
 * 12px icon 6px in, and the open icon's left stroke starts 1px into that, so a count's progress line
 * ends 9px from the icon, about as far as the count's text ends from the line: 8px, plus the room a
 * digit keeps on its right.
 */
const openGap = 2

/**
 * The width of a task's mark: the 12px mark, drawn from the box's left edge, then the 4px gap that
 * also separates a task's number from its text.
 */
const markWidth = 16

/**
 * The tooltip every chevron and expander shares: "Expand" while what it shows is hidden and
 * "Collapse" while it shows. Its accessible name, the `label`, still says what it shows, for
 * screen readers. Orca shows an IconButton's `tooltip`, or its `label` when there is none, and
 * can't hide it: an empty one is drawn as an empty bubble.
 */
function expanderTooltip(open: boolean): string {
  return open ? 'Collapse' : 'Expand'
}

/** How far in from its left edge an `xs` icon button draws its chevron: about 10px. */
const chevronInset = 10

/**
 * The indents of a change's details, from `inset`, the line they start on: 24px in the list, where
 * the change's name starts, and 0 on the change's page, where they start at the left edge. None
 * goes below 0.
 * - `strip`: the artifact strip's and the progress row's, so the artifacts' rows and the progress
 *   line start on it, their left edges under the change's name's first letter (24px in the list);
 * - `group`: a group's, so its chevron starts on it (14px in the list);
 * - `title`: where a group's title starts, after its indent and its chevron (38px in the list), as
 *   does "No tasks yet.";
 * - `mark`: where a task's mark starts, 1px before its group's title (37px in the list), which lines
 *   the circle's left edge up with the title's first letter by eye.
 */
function detailIndents(inset: number): { strip: number; group: number; title: number; mark: number } {
  const group = Math.max(0, inset - chevronInset)
  const title = group + slot
  return { strip: Math.max(0, inset), group, title, mark: title - 1 }
}

/**
 * Keys a group by its change and title, so a choice survives groups added or removed above it. A
 * title that several groups share also takes the group's place among them (0 for the first), so
 * each of those groups keeps its own choice.
 */
function groupKey(change: Change, group: TaskGroup): string {
  const sameTitle = shownGroups(change).filter((other) => other.title === group.title)
  return `${changeKey(change)}\n${group.title}\n${sameTitle.indexOf(group)}`
}

/** The groups the list shows: those with tasks, in their order. A section of notes has none. */
function shownGroups(change: Change): readonly TaskGroup[] {
  return change.taskGroups.filter((group) => group.tasks.length > 0)
}

/** The group holding the change's first unchecked task, or undefined when every task is checked. */
export function currentGroup(change: Change): TaskGroup | undefined {
  return shownGroups(change).find((group) => group.tasks.some((task) => !task.done))
}

/** Whether a group is open: as the person last left it, otherwise only while it is the current one. */
function isOpen(choices: Readonly<Record<string, boolean>>, change: Change, group: TaskGroup): boolean {
  const key = groupKey(change, group)
  return key in choices ? choices[key] : group === currentGroup(change)
}

/**
 * Records a choice for each of `change`'s groups, as pressing each group's chevron would: open for
 * the groups `opens` accepts and collapsed for the rest. Call it from a press, not while rendering.
 */
function chooseGroups(state: ChangeListState, change: Change, opens: (group: TaskGroup) => boolean): void {
  set(state.groupChoices, {
    ...read(state.groupChoices),
    ...Object.fromEntries(shownGroups(change).map((group) => [groupKey(change, group), opens(group)])),
  })
}

/**
 * The first incomplete change among `changes`: the first active one with an unchecked task, or
 * undefined when there is none. A change without tasks has none to check, and the work on an
 * archived one is over, so neither is ever the current one.
 */
export function currentChange(changes: readonly Change[]): Change | undefined {
  return changes.find((change) => !change.archived && change.completedTasks < change.totalTasks)
}

/**
 * Whether a change shows its details: as the person last left them, otherwise only while it is the
 * current change, so the list opens on the work to do next and follows it across reloads.
 */
function showsDetails(choices: Readonly<Record<string, boolean>>, changes: readonly Change[], change: Change): boolean {
  const key = changeKey(change)
  return Object.hasOwn(choices, key) ? choices[key] : change === currentChange(changes)
}

/** A task's first line, without Markdown code marks. */
export function taskLine(task: Task): string {
  return (task.text.split('\n')[0] ?? '').replace(/`/g, '')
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

/** Adds `key` to the list in `state` when it is missing, and removes it when it is there. */
function toggle(state: Atom<readonly string[]>, key: string) {
  const keys = read(state)
  set(state, keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key])
}

/** A task's mark: a green dot when done, otherwise a muted circle. */
function doneMark(done: boolean): OrcaNode {
  return done ? (
    <Text size="xs" tone="success">
      ●
    </Text>
  ) : (
    <Text size="xs" muted>
      ○
    </Text>
  )
}

/**
 * How many of `changes`, from the first, can show their details at once in a list of them all, their
 * groups open or collapsed as `groupChoices` has them: at least one. Orca refuses a layout of more
 * than 5,000 elements and texts and keeps showing the last one it accepted, so a press that goes past
 * that seems to do nothing. This adds up what each part of the list draws at most, and leaves 500 for
 * groups and tasks opened after that.
 */
function countThatFit(changes: readonly Change[], groupChoices: Readonly<Record<string, boolean>>): number {
  // The panel around the rows takes less than 100, and a change's own row 18.
  let room = 5000 - 500 - 100 - 18 * changes.length
  for (const [index, change] of changes.entries()) {
    const groups = shownGroups(change)
    const openTasks = groups.filter((group) => isOpen(groupChoices, change, group)).flatMap(({ tasks }) => tasks)
    // 7 for each artifact's tab, 18 for each group and 13 for each task, and 16 for the rest: the
    // boxes around the tabs, the groups button, the progress line and the divider at the end.
    room -= 16 + 7 * change.artifacts.length + 18 * groups.length + 13 * openTasks.length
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
  const fitting = changes.slice(0, countThatFit(changes, read(state.groupChoices)))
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
        set(state.detailChoices, {
          ...read(state.detailChoices),
          ...Object.fromEntries(changes.map((change) => [changeKey(change), opens(change)])),
        })
        if (next === 'current' && current) {
          const group = currentGroup(current)
          chooseGroups(state, current, (item) => item === group)
        }
      }}
    />
  )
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
      onPress={() => chooseGroups(state, change, opens)}
    />
  )
}

/**
 * A change's planning artifacts, as a strip of tabs (see `tabStrip`), their names capitalized. Tasks
 * comes first and is the current tab, since the groups below are its content; a blocked or skipped
 * artifact's tab is disabled, as there is nothing to open yet. Pressing one "opens" it, reported by
 * the artifact's id as `state.opened`, which for now is only shown under the list or the page. The
 * strip ends with the button that expands or collapses the change's task groups (see `groupsToggle`).
 *
 * Keys: `<id>-artifacts-<change>` for the strip, `<id>-artifact-slot-<change>:<artifact>` and
 * `<id>-artifact-<change>:<artifact>` for each artifact's box and its list row, `<change>` being the
 * change's key (see `changeKey`), and the groups button's own.
 */
export function artifactStrip({
  id,
  change,
  state,
  inset,
  paddingY,
}: {
  id: string
  change: Change
  state: ChangeListState
  inset: number
  paddingY: BoxProps['paddingY']
}): OrcaNode {
  const key = changeKey(change)
  return tabStrip({
    key: `${id}-artifacts-${key}`,
    end: groupsToggle({ id, change, state }),
    inset,
    paddingY,
    tabs: stripOrder(change.artifacts).map((artifact) => ({
      rowKey: `${id}-artifact-${key}:${artifact.id}`,
      slotKey: `${id}-artifact-slot-${key}:${artifact.id}`,
      name: artifactName(artifact.id),
      current: artifact.id === 'tasks',
      disabled: artifact.status === 'blocked' || artifact.status === 'skipped',
      onPress: () => set(state.opened, `${key}/${artifact.id}`),
    })),
  })
}

/**
 * A change's details, as the rows that show under its row in the list:
 * - its planning artifacts, under the change's name, and after them a button that expands or collapses
 *   its task groups (see `artifactStrip`), with 4px above and below. A change without any, such as one
 *   on a schema other than spec-driven, has no strip;
 * - under them and as wide as their strip, a progress line filled to the share of the change's
 *   tasks that are checked, then that share, as "18%". It has no padding: it sits right on the
 *   groups, and 4px under the strip, the strip's own padding; without a strip it comes first, with
 *   4px under it. A change without tasks shows none, as it shows no count;
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks: a mark, the number, the first line of the text and a details
 *   expander, whose details are a placeholder for now. The expander is the only control: the mark
 *   and the text don't react to the pointer, so nothing can check or uncheck a task.
 * Without `head`, as the change's page asks, the first two are left out: the page pins them above.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. The artifact strip, the progress line and the groups' chevrons
 * start on `inset` (see `detailIndents`): by default 24px in, where the change's name starts in the
 * list, while the change's page passes 0, so they start at its left edge. A task's mark starts 1px before its
 * group's title, so its left edge sits under the title's first letter; "No tasks yet." starts where
 * the title does. The groups' counts end `countInset` in from the right edge: by default at the edge,
 * and 26px in in the list, where a change's own count comes 2px before a 24px button (see `openGap`),
 * so that they stay under it. The rows end with the last task or "No tasks yet.": whoever draws them
 * adds any divider after them.
 *
 * Keys start with `id`, and `<change>` in them is the change's key (see `changeKey`): the strip's own
 * (see `artifactStrip`); `<id>-progress-<change>` for its progress line's row and, without a strip,
 * `<id>-space-<change>` for the space under it; `<id>-group-<change>:<n>`,
 * `<id>-chevron-<change>:<n>` and `<id>-count-<change>:<n>` for its nth shown group, that group's
 * chevron and its count (from 1); `<id>-task-<change>:<n>:<i>`, `<id>-expander-<change>:<n>:<i>` and
 * `<id>-task-details-<change>:<n>:<i>` for the ith task of that group (from 1), its details expander
 * and its details; and `<id>-no-tasks-<change>` when there are no groups. Tasks are keyed by
 * position, not by number: a `tasks.md` can repeat a number by mistake, and Orca refuses two children
 * with the same key.
 */
export function changeDetails({
  id,
  change,
  state,
  inset = slot,
  countInset = 0,
  head = true,
}: {
  id: string
  change: Change
  state: ChangeListState
  inset?: number
  countInset?: number
  head?: boolean
}): OrcaNode[] {
  const key = changeKey(change)
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)
  const at = detailIndents(inset)

  // A group, 14px in: its chevron starting where the change's name does, then its title, its
  // number muted and the rest in the same colour as a change's name, and its count at the right end,
  // under the change's count.
  const groupRow = (group: TaskGroup, n: number, open: boolean): OrcaNode => {
    const title = splitGroupTitle(group.title)
    return (
      <Box key={`${id}-group-${key}:${n}`} direction="row" align="center" gap="none">
        {indent(at.group)}
        <IconButton
          key={`${id}-chevron-${key}:${n}`}
          icon={open ? 'expand' : 'next'}
          label={`${open ? 'Collapse' : 'Expand'} ${group.title}`}
          tooltip={expanderTooltip(open)}
          size="xs"
          variant="ghost"
          onPress={() => set(state.groupChoices, { ...read(state.groupChoices), [groupKey(change, group)]: !open })}
        />
        <Box grow width={0}>
          <Row justify="between" gap="sm">
            {/* The title's number, muted as a task's is and keeping its width, then the rest,
                shortened to fit. */}
            {prefixedText(
              title.number,
              <Text size="xs" truncate>
                {title.name}
              </Text>
            )}
            {countBadge(`${id}-count-${key}:${n}`, group.tasks.filter((task) => task.done).length, group.tasks.length)}
          </Row>
        </Box>
        {countInset > 0 ? indent(countInset) : null}
      </Box>
    )
  }

  // The ith task of the nth group, its mark's left edge where the group's title starts: the mark, the
  // number, the first line of the text, shortened to fit, and at the right edge a details expander.
  // The expander is there for what a task will show later: for now its details are a placeholder
  // line under the task, lined up with its number. It points down while they are hidden and up while
  // they show, so it reads apart from the chevrons on the left.
  const taskRow = (task: Task, n: number, i: number): OrcaNode[] => {
    const taskKey = `${key}:${n}:${i}`
    const open = taskDetails.includes(taskKey)
    return [
      <Box key={`${id}-task-${taskKey}`} direction="row" align="center" gap="none">
        {indent(at.mark)}
        <Box width={markWidth} height={slot} align="start" justify="center" shrink={false}>
          {doneMark(task.done)}
        </Box>
        <Box grow width={0} direction="row" align="center" gap="xs">
          <Box shrink={false}>
            <Text size="xs" muted>
              {task.id}
            </Text>
          </Box>
          <Box grow width={0}>
            <Text size="xs" truncate>
              {taskLine(task)}
            </Text>
          </Box>
        </Box>
        <IconButton
          key={`${id}-expander-${taskKey}`}
          icon={open ? 'collapse' : 'expand'}
          label={`${open ? 'Hide' : 'Show'} details for task ${task.id}`}
          tooltip={expanderTooltip(open)}
          size="xs"
          variant="ghost"
          onPress={() => toggle(state.taskDetails, taskKey)}
        />
      </Box>,
      ...(open ? [mutedLine(`${id}-task-details-${taskKey}`, at.mark + markWidth, 'Details will show up here.')] : []),
    ]
  }

  // The artifacts, of a change that has some, then its progress (see `progressRow`), as wide as their
  // strip, and only for a change with tasks, as only those show a count. The row has no padding: it
  // sits right on the groups, and 4px under the artifacts, the strip's own padding. Without a strip
  // it comes first, and keeps 4px over the groups (see `topLineSpace`).
  const withStrip = change.artifacts.length > 0
  const progress =
    change.totalTasks > 0
      ? [
          progressRow({
            key: `${id}-progress-${key}`,
            checked: change.completedTasks,
            total: change.totalTasks,
            inset: at.strip,
            paddingY: 'none',
          }),
          ...(withStrip ? [] : [topLineSpace(`${id}-space-${key}`)]),
        ]
      : []
  const above = head
    ? [...(withStrip ? [artifactStrip({ id, change, state, inset: at.strip, paddingY: 'xs' })] : []), ...progress]
    : []
  const groups = shownGroups(change)
  if (groups.length === 0) return [...above, mutedLine(`${id}-no-tasks-${key}`, at.title, 'No tasks yet.')]
  return [
    ...above,
    ...groups.flatMap((group, index) => {
      const open = isOpen(choices, change, group)
      return [
        groupRow(group, index + 1, open),
        ...(open ? group.tasks.flatMap((task, i) => taskRow(task, index + 1, i + 1)) : []),
      ]
    }),
  ]
}

/**
 * Orca's empty state, in place of a list without changes: the archived ones' with `archived`, and
 * otherwise the active ones'. Above its text, a box stands for the archive, as Orca has no icon of
 * one, and a pencil for changes being worked on. The button under the text goes to the other list by
 * calling `onSwitchArchive`.
 *
 * Keys: `<id>-empty`, and `<id>-empty-switch` for its button.
 */
function emptyState(id: string, archived: boolean, onSwitchArchive: () => void): OrcaNode {
  const [title, description, label] = archived
    ? ['No archived changes', 'Changes you archive will show up here.', 'Active changes']
    : ['No active changes', 'New changes will show up here.', 'Archived changes']
  return (
    <EmptyState key={`${id}-empty`} icon={archived ? 'package' : 'edit'} title={title} description={description}>
      <Button key={`${id}-empty-switch`} size="xs" variant="outline" onPress={onSwitchArchive}>
        {label}
      </Button>
    </EmptyState>
  )
}

/**
 * The active changes or, with `archived`, the archived ones: a list holds one kind, never both. Each
 * is a 24px row: a details button at the left edge (a chevron like a group's, right while closed and
 * down while open), the change's name in 12px text, shortened with an ellipsis when it is too long,
 * and, at the right end, its task count, a small progress line and, 2px on, an open button (see
 * `openGap`). A change without tasks shows no count, and its name ends 2px before the open button
 * just the same. The details button shows the change's details (see `changeDetails`) under its
 * row; the open button calls `onOpen` with the change's key, to open the change's page. An open
 * change's details end with a divider, Orca's Separator, with 4px of space above and below it, before
 * the next change's row.
 * The first incomplete change (see `currentChange`) starts with its details shown, and in them its
 * current group open, so the list opens on the work to do next. A change whose details the person
 * shows or hides stays that way; the others follow the work, so once a reload finds the current
 * change done, the next incomplete one shows its details in its place.
 * Under the list, the artifact opened last is reported as "Opened: <change>/<artifact>", when its
 * change is of the kind listed.
 *
 * An archived change's row has the same form, with the date its folder's name starts with muted before
 * the name. Its details start hidden even when a task is unchecked, as it is never the current change.
 * A muted line after the archived changes counts the `older` ones that `changes` leaves out, if any.
 *
 * With nothing of either to show, an empty state takes the list's place (see `emptyState`). Its
 * button calls `onSwitchArchive`, to show the other kind.
 *
 * Keys start with `id`, and `<change>` in them is a change's key (see `changeKey`): `<id>-list`,
 * `<id>-empty` and `<id>-opened` for the list, its empty state and its opened line; `<id>-rows` for
 * the rows' box; `<id>-row-<change>`, `<id>-details-<change>` and `<id>-open-<change>` for a change's
 * row, its details button and its open button; `<id>-count-<change>` for its count;
 * `<id>-end-<change>` for the divider after its details; the details' own keys, as `changeDetails`
 * gives them; and `<id>-older` for the line about older archived changes.
 */
export function changeList({
  id,
  changes,
  archived,
  older = 0,
  state,
  onOpen,
  onSwitchArchive,
}: {
  id: string
  changes: readonly Change[]
  archived: boolean
  older?: number
  state: ChangeListState
  onOpen: (key: string) => void
  onSwitchArchive: () => void
}): OrcaNode {
  if (changes.length === 0 && older === 0) return emptyState(id, archived, onSwitchArchive)
  const opened = read(state.opened)
  const choices = read(state.detailChoices)

  // A change without tasks shows no count. The button that starts the row shows or hides the details
  // under it, and the one that ends it, 2px after the count or the name (see `openGap`), opens the
  // change's page.
  const changeRow = (change: Change, detailsOpen: boolean): OrcaNode => {
    const key = changeKey(change)
    const noTasks = change.totalTasks === 0
    const { date, name } = readChangeKey(key)
    return (
      <Box key={`${id}-row-${key}`} direction="row" align="center" gap="none">
        <IconButton
          key={`${id}-details-${key}`}
          icon={detailsOpen ? 'expand' : 'next'}
          label={`${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`}
          tooltip={expanderTooltip(detailsOpen)}
          size="xs"
          variant="ghost"
          onPress={() => set(state.detailChoices, { ...read(state.detailChoices), [key]: !detailsOpen })}
        />
        <Box grow width={0}>
          {/* The count keeps its width before the open button, and an archived change's date its own at
              the left, when the name has to shorten. */}
          <Row justify="between" gap="sm">
            {prefixedText(
              date,
              <Text size="xs" truncate>
                {name}
              </Text>
            )}
            {noTasks ? null : countBadge(`${id}-count-${key}`, change.completedTasks, change.totalTasks)}
          </Row>
        </Box>
        {indent(openGap)}
        <IconButton
          key={`${id}-open-${key}`}
          icon="open-external"
          label={`Open ${change.name}`}
          tooltip="Open"
          size="xs"
          variant="ghost"
          onPress={() => onOpen(key)}
        />
      </Box>
    )
  }

  /** A change's row and, while they show, its details and the divider after them. */
  const changeRows = (change: Change): OrcaNode[] => {
    const detailsOpen = showsDetails(choices, changes, change)
    return [
      changeRow(change, detailsOpen),
      ...(detailsOpen
        ? [
            ...changeDetails({ id, change, state, countInset: openGap + slot }),
            <Box key={`${id}-end-${changeKey(change)}`} paddingY="xs">
              <Separator />
            </Box>,
          ]
        : []),
    ]
  }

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
        {[...changes.flatMap(changeRows), ...olderLine]}
      </Box>
      {/* `opened` starts with its change's key, which says which list it belongs to. */}
      {opened && readChangeKey(opened).archived === archived ? (
        <Text key={`${id}-opened`} size="xs" muted>
          {`Opened: ${opened}`}
        </Text>
      ) : null}
    </Box>
  )
}
