import {
  Box,
  EmptyState,
  IconButton,
  Link,
  List,
  ListItem,
  Progress,
  Row,
  Separator,
  Text,
  atom,
  read,
  set
} from 'orca'
import type { Atom, BoxProps, OrcaNode } from 'orca'
import type { Change, Task, TaskGroup } from './changes'

/**
 * What a change list remembers: the artifact opened last, as `<change>/<artifact>`, the changes
 * whose details the person showed (true) or hid (false) themselves, by name, the task groups the
 * person opened (true) or collapsed (false) themselves, by `groupKey`, and the tasks showing their
 * details, as `<change>:<n>:<i>` for the ith task of the nth shown group. Changes missing from
 * `detailChoices` follow the current change, and groups missing from `groupChoices` the current
 * group, so a list nobody has touched shows the work to do next.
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
    taskDetails: atom<readonly string[]>([])
  }
}

/** The width of a row's leading chevron or of a count's progress line: an `xs` icon button. */
const slot = 24

/**
 * The width of a task's mark: the 12px mark, drawn from the box's left edge, then the 4px gap that
 * also separates a task's number from its text.
 */
const markWidth = 16

/**
 * The height of an empty progress line: 8px, as tall as Orca's Progress, which draws the others,
 * and about the size of the circle a count's line took the place of.
 */
const progressHeight = 8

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
  return `${change.name}\n${group.title}\n${sameTitle.indexOf(group)}`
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
    ...Object.fromEntries(shownGroups(change).map((group) => [groupKey(change, group), opens(group)]))
  })
}

/**
 * The first incomplete change among `changes`: the first with an unchecked task, or undefined when
 * every task is checked. A change without tasks has none to check, so it is never the current one.
 */
export function currentChange(changes: readonly Change[]): Change | undefined {
  return changes.find((change) => change.completedTasks < change.totalTasks)
}

/**
 * Whether a change shows its details: as the person last left them, otherwise only while it is the
 * current change, so the list opens on the work to do next and follows it across reloads.
 */
function showsDetails(choices: Readonly<Record<string, boolean>>, changes: readonly Change[], change: Change): boolean {
  return Object.hasOwn(choices, change.name) ? choices[change.name] : change === currentChange(changes)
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
 * A count's 12px text: muted until every task is checked, then green, Orca's success tone, so a
 * finished change or group stands out from the rest.
 */
function countText(text: string, done: boolean): OrcaNode {
  return done ? (
    <Text size="xs" tone="success">
      {text}
    </Text>
  ) : (
    <Text size="xs" muted>
      {text}
    </Text>
  )
}

/**
 * A `<checked>/<total>` count keyed `key`, or only `<total>` when the two are equal (16/16 shows
 * "16"): 12px text, muted until every task is checked and then green, then,
 * 8px on, a small progress line as wide as a task's details expander and ending at the right edge
 * as the expanders do, so every count's text ends at the same place and its line spans the
 * expanders' column. No border or fill. A change without tasks shows no count at all.
 */
function countBadge(key: string, checked: number, total: number): OrcaNode {
  const done = checked === total
  return (
    <Box key={key} direction="row" align="center" gap="sm" shrink={false}>
      {countText(done ? `${total}` : `${checked}/${total}`, done)}
      {progressLine(checked, total, { width: slot })}
    </Box>
  )
}

/** An empty box `width` wide that keeps its width: the indent before a row's content. */
function indent(width: number): OrcaNode {
  return <Box width={width} shrink={false} />
}

/**
 * How much of a progress line `checked` of `total` fills, in whole percent. Only an empty count
 * shows 0 and only a full one 100, so a line never looks finished, or untouched, while its count
 * says otherwise.
 */
export function progressPercent(checked: number, total: number): number {
  if (checked >= total) return 100
  if (checked <= 0) return 0
  return Math.min(99, Math.max(1, Math.round((checked / total) * 100)))
}

/**
 * A progress line sized by `size`, 8px tall: once any task is checked, Orca's Progress, its white
 * fill on a muted grey track with no border, named `label` for screen readers, by default
 * "<checked> of <total> tasks done"; before then, a plain box of muted background, darker than Progress's track, because
 * Progress leaves a white hairline at the left end of an empty track, where its hidden fill meets
 * the rounded edge. A full line stays white, as the count beside it turns: no box can draw an
 * even, clear green this tall, as a green background is only a faint tint, and green borders
 * nested to fill the height leave uneven seams at a fractional zoom.
 */
function progressLine(
  checked: number,
  total: number,
  size: Pick<BoxProps, 'width' | 'grow'>,
  label = `${checked} of ${total} tasks done`
): OrcaNode {
  const percent = progressPercent(checked, total)
  if (percent === 0) {
    return (
      <Box
        grow={size.grow}
        width={size.width}
        height={progressHeight}
        shrink={false}
        radius="full"
        background="muted"
      />
    )
  }
  return (
    <Box grow={size.grow} width={size.width} shrink={false}>
      <Progress label={label} labelHidden value={percent} />
    </Box>
  )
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
 * With no incomplete change (every task checked, or none at all), it skips that step; with one
 * change, showing the first incomplete change's details shows them all.
 *
 * It is an `xs` ghost icon button showing "expand" or "collapse", for what it does next: named
 * "Expand the first incomplete change", "Expand all changes" or "Collapse all changes" for screen
 * readers, with the short tooltip "Expand first incomplete", "Expand all" or "Collapse all".
 * Pressing it records the choice for each change in `state`, as pressing each change's details
 * button would, and for each of the first incomplete change's groups when it shows them. Null
 * without changes, as there is nothing to expand.
 *
 * Key: `<id>-toggle`.
 */
export function changesToggle({
  id,
  changes,
  state
}: {
  id: string
  changes: readonly Change[]
  state: ChangeListState
}): OrcaNode {
  if (changes.length === 0) return null
  const choices = read(state.detailChoices)
  const shows = (change: Change) => showsDetails(choices, changes, change)
  const current = currentChange(changes)
  const next = changes.every(shows) ? 'collapse' : !current || shows(current) ? 'all' : 'current'
  const opens = (change: Change) => next === 'all' || (next === 'current' && change === current)
  // Showing the first incomplete change's details shows them all when it is the only change: say so.
  const expandAll = next === 'all' || changes.length === 1
  return (
    <IconButton
      key={`${id}-toggle`}
      icon={next === 'collapse' ? 'collapse' : 'expand'}
      label={
        next === 'collapse' ? 'Collapse all changes' : expandAll ? 'Expand all changes' : 'Expand the first incomplete change'
      }
      tooltip={next === 'collapse' ? 'Collapse all' : expandAll ? 'Expand all' : 'Expand first incomplete'}
      size="xs"
      variant="ghost"
      onPress={() => {
        set(state.detailChoices, {
          ...read(state.detailChoices),
          ...Object.fromEntries(changes.map((change) => [change.name, opens(change)]))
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
 * 4px of space under a page's top progress line, keyed `key`. Orca's Box pads both sides or
 * neither, and the line already sits 4px under the switchers, the panel's gap above the body, so a
 * 4px box under it adds the space below alone.
 */
function topLineSpace(key: string): OrcaNode {
  return <Box key={key} height={4} shrink={false} />
}

/**
 * A full-width progress row keyed `key`, `inset` in, with `paddingY` above and below: a progress
 * line (see `progressLine`, named `label` when given) taking the rest of the row, then, 8px on, the
 * same gap as in a count, the checked and total tasks and the share they make, as "2/11 · 18%", in
 * muted 12px text like a count's, that keeps its width and ends at the right edge. Once every task
 * is checked, the full line says the rest, so the numbers give way to the total alone, green, as a
 * count shows it ("16", not "16/16 · 100%"). The dot between the numbers stays muted.
 */
function progressRow(
  key: string,
  checked: number,
  total: number,
  { inset, paddingY, label }: { inset: number; paddingY: BoxProps['paddingY']; label?: string }
): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="none" paddingY={paddingY}>
      {indent(inset)}
      <Box grow width={0} direction="row" align="center" gap="sm">
        {progressLine(checked, total, { grow: true, width: 0 }, label)}
        <Box shrink={false}>
          {checked === total ? (
            countText(`${total}`, true)
          ) : (
            <Text size="xs" muted>
              {`${checked}/${total}`}
              <Text size="xs" muted>
                {' · '}
              </Text>
              {`${progressPercent(checked, total)}%`}
            </Text>
          )}
        </Box>
      </Box>
    </Box>
  )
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
 * so the list shows the groups the same way. Null for a change without groups, as there is nothing
 * to open.
 *
 * Key: `<id>-groups-<name>`.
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
      key={`${id}-groups-${change.name}`}
      icon={next === 'collapse' ? 'collapse' : 'expand'}
      label={next === 'collapse' ? 'Collapse all groups' : expandAll ? 'Expand all groups' : 'Expand the first incomplete group'}
      tooltip={next === 'collapse' ? 'Collapse all' : expandAll ? 'Expand all' : 'Expand first incomplete'}
      size="xs"
      variant="ghost"
      onPress={() => chooseGroups(state, change, opens)}
    />
  )
}

/**
 * A change's planning artifacts, `inset` in, with `paddingY` above and below: a pressable list row
 * each, all on one row, each taking an equal share of it and shortening its name with an ellipsis
 * when the share is too narrow; each name is centred in its row and capitalized. Tasks comes first
 * and is the current row, since the groups below are its content, and the only one whose name isn't
 * muted, as in the panel's view switcher; a blocked or skipped artifact's row is disabled, as there
 * is nothing to open yet. Pressing one "opens" it, reported by the artifact's id as `state.opened`,
 * which for now is only shown under the list or the page. Each row is a one-row list of its own,
 * 24px tall: 6px padding above and below 12px of content, the name's font size. As in the view
 * switcher, the name keeps its 16px line in a box that can't shrink, centred so it overflows the
 * 12px evenly; a truncating name left to itself would shrink to 12px and lose the bottom of its
 * letters. That box is as wide as the name but never wider than the row, so a long name still
 * shortens.
 *
 * Keys: `<id>-artifacts-<name>` for the strip, and `<id>-artifact-slot-<name>:<artifact>` and
 * `<id>-artifact-<name>:<artifact>` for each artifact's box and its list row.
 */
export function artifactStrip({
  id,
  change,
  state,
  inset,
  paddingY
}: {
  id: string
  change: Change
  state: ChangeListState
  inset: number
  paddingY: BoxProps['paddingY']
}): OrcaNode {
  return (
    <Box key={`${id}-artifacts-${change.name}`} direction="row" gap="none">
      {indent(inset)}
      <Box grow width={0} direction="row" align="center" gap="xs" paddingY={paddingY}>
        {stripOrder(change.artifacts).map((artifact) => {
          const current = artifact.id === 'tasks'
          const name = artifactName(artifact.id)
          return (
            <Box key={`${id}-artifact-slot-${change.name}:${artifact.id}`} grow width={0}>
              <List label={name}>
                <ListItem
                  key={`${id}-artifact-${change.name}:${artifact.id}`}
                  current={current}
                  disabled={artifact.status === 'blocked' || artifact.status === 'skipped'}
                  onPress={() => set(state.opened, `${change.name}/${artifact.id}`)}
                >
                  <Box height={12} justify="center" align="center" minWidth={0}>
                    <Box height={16} shrink={false} justify="center" minWidth={0} maxWidth="100%">
                      <Text size="xs" muted={!current} truncate>
                        {name}
                      </Text>
                    </Box>
                  </Box>
                </ListItem>
              </List>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

/**
 * A change's details, as the rows that show under its row in the list:
 * - its planning artifacts, under the change's name (see `artifactStrip`), with 4px above and
 *   below. Without `strip`, as the change's page asks, they are left out: the page pins them
 *   under its title instead, as the views are pinned under the worktree's. A change without
 *   artifacts, such as one on a schema other than spec-driven, has no strip either, and its
 *   details start as a page's do;
 * - under them and as wide as their strip, a progress line filled to the share of the change's
 *   tasks that are checked, then its checked and total tasks and that share, as "2/11 · 18%", or
 *   once every task is checked the total alone, as "16", as a count shows it. It has no padding:
 *   it sits right on the groups, and 4px under the strip, the strip's own padding; without the
 *   strip it comes first, as a page's top line, with 4px under it. A change without tasks shows
 *   none, as it shows no count;
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks: a mark, the number, the first line of the text and a details
 *   expander, whose details are a placeholder for now. The expander is the only control: the mark
 *   and the text don't react to the pointer, so nothing can check or uncheck a task.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. The artifact strip, the progress line and the groups' chevrons
 * start on `inset` (see `detailIndents`): by default 24px in, where the change's name starts in the
 * list, while the change's page passes 0, so they start at its left edge. A task's mark starts 1px before its
 * group's title, so its left edge sits under the title's first letter; "No tasks yet." starts where
 * the title does, and counts end at the right edge. The rows end with the last task or "No tasks
 * yet.": whoever draws them adds any divider after them.
 *
 * Keys start with `id`: the strip's own (see `artifactStrip`); `<id>-progress-<name>` for its
 * progress line's row and, without the strip, `<id>-space-<name>` for the space under it;
 * `<id>-group-<name>:<n>`,
 * `<id>-chevron-<name>:<n>` and `<id>-count-<name>:<n>` for its nth shown group, that group's
 * chevron and its count (from 1); `<id>-task-<name>:<n>:<i>`, `<id>-expander-<name>:<n>:<i>` and
 * `<id>-task-details-<name>:<n>:<i>` for the ith task of that group (from 1), its details expander
 * and its details; and `<id>-no-tasks-<name>` when there are no groups. Tasks are keyed by position,
 * not by number: a `tasks.md` can repeat a number by mistake, and Orca refuses two children with the
 * same key.
 */
export function changeDetails({
  id,
  change,
  state,
  inset = slot,
  strip = true
}: {
  id: string
  change: Change
  state: ChangeListState
  inset?: number
  strip?: boolean
}): OrcaNode[] {
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)
  const at = detailIndents(inset)
  // A change without artifacts has no strip to show, so its details start as a page's do.
  const withStrip = strip && change.artifacts.length > 0

  // A group, 14px in: its chevron starting where the change's name does, then its title, its
  // number muted and the rest in the same colour as a change's name, and its count at the right
  // edge, under the change's count.
  const groupRow = (group: TaskGroup, n: number, open: boolean): OrcaNode => {
    const title = splitGroupTitle(group.title)
    return (
      <Box key={`${id}-group-${change.name}:${n}`} direction="row" align="center" gap="none">
        {indent(at.group)}
        <IconButton
          key={`${id}-chevron-${change.name}:${n}`}
          icon={open ? 'expand' : 'next'}
          label={`${open ? 'Collapse' : 'Expand'} ${group.title}`}
          tooltip={expanderTooltip(open)}
          size="xs"
          variant="ghost"
          onPress={() =>
            set(state.groupChoices, { ...read(state.groupChoices), [groupKey(change, group)]: !open })
          }
        />
        <Box grow width={0}>
          <Row justify="between" gap="sm">
            {/* The title's number, muted as a task's is and keeping its width, then the rest,
                shortened to fit. */}
            <Box grow width={0} direction="row" align="center" gap="xs">
              {title.number === undefined ? null : (
                <Box shrink={false}>
                  <Text size="xs" muted>
                    {title.number}
                  </Text>
                </Box>
              )}
              <Box grow width={0}>
                <Text size="xs" truncate>
                  {title.name}
                </Text>
              </Box>
            </Box>
            {countBadge(
              `${id}-count-${change.name}:${n}`,
              group.tasks.filter((task) => task.done).length,
              group.tasks.length
            )}
          </Row>
        </Box>
      </Box>
    )
  }

  // The ith task of the nth group, its mark's left edge where the group's title starts: the mark, the
  // number, the first line of the text, shortened to fit, and at the right edge a details expander.
  // The expander is there for what a task will show later: for now its details are a placeholder
  // line under the task, lined up with its number. It points down while they are hidden and up while
  // they show, so it reads apart from the chevrons on the left, as the specs tree's expander does.
  const taskRow = (task: Task, n: number, i: number): OrcaNode[] => {
    const key = `${change.name}:${n}:${i}`
    const open = taskDetails.includes(key)
    return [
      <Box key={`${id}-task-${key}`} direction="row" align="center" gap="none">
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
          key={`${id}-expander-${key}`}
          icon={open ? 'collapse' : 'expand'}
          label={`${open ? 'Hide' : 'Show'} details for task ${task.id}`}
          tooltip={expanderTooltip(open)}
          size="xs"
          variant="ghost"
          onPress={() => toggle(state.taskDetails, key)}
        />
      </Box>,
      ...(open
        ? [
            <Box key={`${id}-task-details-${key}`} direction="row" gap="none" paddingY="xs">
              {indent(at.mark + markWidth)}
              <Text size="xs" muted>
                Details will show up here.
              </Text>
            </Box>
          ]
        : [])
    ]
  }

  // The change's progress (see `progressRow`), as wide as the artifact strip, and only for a change
  // with tasks, as only those show a count. The row has no padding: here it sits right on the
  // groups, and 4px under the artifacts, the strip's own padding. Without the strip it is a change's
  // page's top line, which the page keeps 4px under the artifacts it pins above its details, and
  // which keeps 4px over the groups (see `topLineSpace`), as the Changes view's does over the changes.
  const progress =
    change.totalTasks > 0
      ? [
          progressRow(`${id}-progress-${change.name}`, change.completedTasks, change.totalTasks, {
            inset: at.strip,
            paddingY: 'none'
          }),
          ...(withStrip ? [] : [topLineSpace(`${id}-space-${change.name}`)])
        ]
      : []
  const head = [
    ...(withStrip ? [artifactStrip({ id, change, state, inset: at.strip, paddingY: 'xs' })] : []),
    ...progress
  ]
  const groups = shownGroups(change)
  if (groups.length === 0) {
    return [
      ...head,
      <Box key={`${id}-no-tasks-${change.name}`} direction="row" gap="none" paddingY="xs">
        {indent(at.title)}
        <Text size="xs" muted>
          No tasks yet.
        </Text>
      </Box>
    ]
  }
  return [
    ...head,
    ...groups.flatMap((group, index) => {
      const open = isOpen(choices, change, group)
      return [
        groupRow(group, index + 1, open),
        ...(open ? group.tasks.flatMap((task, i) => taskRow(task, index + 1, i + 1)) : [])
      ]
    })
  ]
}

/**
 * Active changes, each a 24px row: a details button at the left edge (a chevron like a group's,
 * right while closed and down while open), the change's name as a 12px link and, at the right edge,
 * its task count and a small progress line. A change without tasks shows no count. The name's link
 * calls `onOpen` with the change's name, to open the change's page; the details button shows the
 * change's details (see `changeDetails`) under its row. An open change's details end with a
 * divider, Orca's Separator, with 4px of space above and below it, before the next change's row.
 * The first incomplete change (see `currentChange`) starts with its details shown, and in them its
 * current group open, so the list opens on the work to do next. A change whose details the person
 * shows or hides stays that way; the others follow the work, so once a reload finds the current
 * change done, the next incomplete one shows its details in its place.
 * Under the list, the artifact opened last is reported as "Opened: <change>/<artifact>".
 *
 * First among the rows, the cumulative progress of every change listed (see `progressRow`): a line
 * from the left edge, then the checked and total tasks of all the changes and their share at the
 * right edge, named "<checked> of <total> tasks done across all changes" for screen readers. Like a
 * change's own progress row, it has no padding: it sits 4px under the views, the panel's gap above
 * the body, and 4px over the first change's row (see `topLineSpace`), as a change's page's top line
 * does over its groups. Only while some change has tasks, as there is nothing to count otherwise.
 *
 * With no changes it shows Orca's empty state, with `empty` as its description.
 *
 * Keys start with `id`: `<id>-list`, `<id>-empty` and `<id>-opened` for the list, its empty state
 * and its opened line; `<id>-rows` for the rows' box, `<id>-overall` for the cumulative progress
 * row, first in it, and `<id>-overall-space` for the space under that; `<id>-row-<name>`,
 * `<id>-link-<name>` and `<id>-details-<name>` for a change's row, name and details button;
 * `<id>-count-<name>` for its count; `<id>-end-<name>` for the divider after its details; and the
 * details' own keys, as `changeDetails` gives them.
 */
export function changeList({
  id,
  changes,
  state,
  empty,
  onOpen
}: {
  id: string
  changes: readonly Change[]
  state: ChangeListState
  empty: string
  onOpen: (name: string) => void
}): OrcaNode {
  if (changes.length === 0) {
    return <EmptyState key={`${id}-empty`} title="Nothing to show yet" description={empty} />
  }
  const opened = read(state.opened)
  const choices = read(state.detailChoices)
  const checked = changes.reduce((sum, change) => sum + change.completedTasks, 0)
  const total = changes.reduce((sum, change) => sum + change.totalTasks, 0)

  // A change without tasks shows no count. Every name is a link that opens the change's page; only
  // the details button shows or hides the details under the row.
  const changeRow = (change: Change, detailsOpen: boolean): OrcaNode => {
    const noTasks = change.totalTasks === 0
    return (
      <Box key={`${id}-row-${change.name}`} direction="row" align="center" gap="none">
        <IconButton
          key={`${id}-details-${change.name}`}
          icon={detailsOpen ? 'expand' : 'next'}
          label={`${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`}
          tooltip={expanderTooltip(detailsOpen)}
          size="xs"
          variant="ghost"
          onPress={() => set(state.detailChoices, { ...read(state.detailChoices), [change.name]: !detailsOpen })}
        />
        <Box grow width={0}>
          {/* The count keeps its width at the right edge when the name has to shorten. */}
          <Row justify="between" gap="sm">
            {/* A Link takes the size of the Text around it, so the name stays 12px. */}
            <Text size="xs" truncate>
              <Link key={`${id}-link-${change.name}`} onPress={() => onOpen(change.name)}>
                {change.name}
              </Link>
            </Text>
            {noTasks
              ? null
              : countBadge(`${id}-count-${change.name}`, change.completedTasks, change.totalTasks)}
          </Row>
        </Box>
      </Box>
    )
  }

  const overall =
    total > 0
      ? [
          progressRow(`${id}-overall`, checked, total, {
            inset: 0,
            paddingY: 'none',
            label: `${checked} of ${total} tasks done across all changes`
          }),
          topLineSpace(`${id}-overall-space`)
        ]
      : []

  // One array of rows, the box's only child, so every row keeps its key.
  return (
    <Box key={`${id}-list`} gap="xs">
      <Box key={`${id}-rows`} gap="none">
        {[
          ...overall,
          ...changes.flatMap((change) => {
            const detailsOpen = showsDetails(choices, changes, change)
            return [
              changeRow(change, detailsOpen),
              ...(detailsOpen
                ? [
                    ...changeDetails({ id, change, state }),
                    <Box key={`${id}-end-${change.name}`} paddingY="xs">
                      <Separator />
                    </Box>
                  ]
                : [])
            ]
          })
        ]}
      </Box>
      {opened ? (
        <Text key={`${id}-opened`} size="xs" muted>
          {`Opened: ${opened}`}
        </Text>
      ) : null}
    </Box>
  )
}
