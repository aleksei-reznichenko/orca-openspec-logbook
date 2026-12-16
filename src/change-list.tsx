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
 * showing their details, the task groups the person opened (true) or collapsed (false) themselves,
 * by `groupKey`, and the tasks showing their details, as `<change>:<n>:<i>` for the ith task of the
 * nth shown group. Groups missing from `groupChoices` follow the current group.
 */
export type ChangeListState = {
  opened: Atom<string>
  details: Atom<readonly string[]>
  groupChoices: Atom<Readonly<Record<string, boolean>>>
  taskDetails: Atom<readonly string[]>
}

/** State for one change list, with nothing opened. Create it once, outside rendering. */
export function changeListState(): ChangeListState {
  return {
    opened: atom(''),
    details: atom<readonly string[]>([]),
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

/** A list row's padding before its content, which Orca sets at 8px. */
const listRowPadding = 8

/** How far in from its left edge an `xs` icon button draws its chevron: about 10px. */
const chevronInset = 10

/**
 * A group's indent: its chevron starts where its change's name does, 24px in.
 */
const groupIndent = slot - chevronInset

/** Where a group's title starts: after its indent and its chevron, 38px in. */
const titleStart = groupIndent + slot

/**
 * Where a task's mark starts: 1px before its group's title, 37px in, which lines the circle's left
 * edge up with the title's first letter by eye.
 */
const markStart = titleStart - 1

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
 * A count's 12px text: muted until every task is checked, then in the full text colour, the bright
 * white of a change's name.
 */
function countText(text: string, done: boolean): OrcaNode {
  return (
    <Text size="xs" muted={!done}>
      {text}
    </Text>
  )
}

/**
 * A `<checked>/<total>` count keyed `key`, or only `<total>` when the two are equal (16/16 shows
 * "16"): 12px text, muted until every task is checked and then bright white, then,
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
 * fill on a muted grey track with no border, named "<checked> of <total> tasks done" for screen
 * readers; before then, a plain box of muted background, darker than Progress's track, because
 * Progress leaves a white hairline at the left end of an empty track, where its hidden fill meets
 * the rounded edge. A full line stays white, as the count beside it turns: no box can draw an
 * even, clear green this tall, as a green background is only a faint tint, and green borders
 * nested to fill the height leave uneven seams at a fractional zoom.
 */
function progressLine(checked: number, total: number, size: Pick<BoxProps, 'width' | 'grow'>): OrcaNode {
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
      <Progress label={`${checked} of ${total} tasks done`} labelHidden value={percent} />
    </Box>
  )
}

/**
 * Active changes, each a 24px row: a details button at the left edge (a chevron like a group's,
 * right while closed and down while open), the change's name as a 12px link and, at the right edge,
 * its task count and a small progress line. A change without tasks shows no count, and its name as
 * muted text rather than a link. The details button, or the name's link, shows the change's details
 * under its row:
 * - its planning artifacts, under the change's name: a pressable list row each, all on one row and
 *   shortened to fit. Tasks is the current row, since the groups below are its content; a blocked
 *   or skipped artifact's row is disabled. Pressing one "opens" it, which for now is only reported
 *   under the list;
 * - under them and as wide as they are, a progress line filled to the share of the change's tasks
 *   that are checked, then its checked and total tasks and that share, as "2/11 · 18%". A change
 *   without tasks shows none, as it shows no count;
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count with its small progress line;
 * - under an open group, its tasks: a mark, the number, the first line of the text and a details
 *   expander, whose details are a placeholder for now. The expander is the only control: the mark
 *   and the text don't react to the pointer, so nothing can check or uncheck a task.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. A group's chevron starts where its change's name does; a task's
 * mark starts 1px before its group's title, so its left edge sits under the title's first letter;
 * "No tasks yet." starts where the title does, and counts end at the right edge. An open change's
 * details end with a divider, Orca's Separator, with 4px of space above and below it, before the
 * next change's row.
 *
 * With no changes it shows Orca's empty state, with `empty` as its description.
 *
 * Keys start with `id`: `<id>-list`, `<id>-empty` and `<id>-opened` for the list, its empty state
 * and its opened line; `<id>-row-<name>`, `<id>-link-<name>` and `<id>-details-<name>` for a change's
 * row, name and details button; `<id>-count-<name>` for its count; `<id>-artifacts-<name>`,
 * `<id>-artifact-slot-<name>:<artifact>` and `<id>-artifact-<name>:<artifact>` for its artifacts,
 * each artifact's box and its list row; `<id>-progress-<name>` for its progress line's row;
 * `<id>-group-<name>:<n>`, `<id>-chevron-<name>:<n>` and
 * `<id>-count-<name>:<n>` for its nth shown group, that group's chevron and its count (from 1);
 * `<id>-task-<name>:<n>:<i>`, `<id>-expander-<name>:<n>:<i>` and `<id>-task-details-<name>:<n>:<i>`
 * for the ith task of that group (from 1), its details expander and its details;
 * `<id>-no-tasks-<name>` when there are no groups; and `<id>-end-<name>` for the divider after its
 * details. Tasks are keyed by position, not by number: a `tasks.md` can repeat a number by mistake,
 * and Orca refuses two children with the same key.
 */
export function changeList({
  id,
  changes,
  state,
  empty
}: {
  id: string
  changes: readonly Change[]
  state: ChangeListState
  empty: string
}): OrcaNode {
  if (changes.length === 0) {
    return <EmptyState key={`${id}-empty`} title="Nothing to show yet" description={empty} />
  }
  const opened = read(state.opened)
  const details = read(state.details)
  const choices = read(state.groupChoices)
  const taskDetails = read(state.taskDetails)

  // A change without tasks shows no count, and its name is muted. Otherwise the name shows or hides
  // the details as the details button does.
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
          onPress={() => toggle(state.details, change.name)}
        />
        <Box grow width={0}>
          {/* The count keeps its width at the right edge when the name has to shorten. */}
          <Row justify="between" gap="sm">
            {/* A Link takes the size of the Text around it, so the name stays 12px, but not its
                muted colour, and holds only text: a change without tasks shows its name as plain
                muted text, which only the details button opens. */}
            {noTasks ? (
              <Text size="xs" truncate muted>
                {change.name}
              </Text>
            ) : (
              <Text size="xs" truncate>
                <Link key={`${id}-link-${change.name}`} onPress={() => toggle(state.details, change.name)}>
                  {change.name}
                </Link>
              </Text>
            )}
            {noTasks
              ? null
              : countBadge(`${id}-count-${change.name}`, change.completedTasks, change.totalTasks)}
          </Row>
        </Box>
      </Box>
    )
  }

  // The artifacts: a pressable list row each, all on one row, each taking an equal share of it and
  // shortening its name with an ellipsis when the share is too narrow. The strip starts a list row's
  // 8px padding before the change's name, so the rows' content starts where the change's name does;
  // each name is centred in its row. Tasks is the current row, since the groups below are its
  // content, and the only one whose name isn't muted, as in the panel's view switcher; a blocked or
  // skipped artifact's row is disabled, as there is nothing to open yet. Pressing one "opens" it,
  // which for now is only reported under the list. Each row is a one-row list of its own, 24px tall:
  // 6px padding above and below 12px of content, the name's font size. As in the view switcher, the
  // name keeps its 16px line in a box that can't shrink, centred so it overflows the 12px evenly; a
  // truncating name left to itself would shrink to 12px and lose the bottom of its letters. That box
  // is as wide as the name but never wider than the row, so a long name still shortens.
  const artifactStrip = (change: Change): OrcaNode => (
    <Box key={`${id}-artifacts-${change.name}`} direction="row" gap="none">
      {indent(slot - listRowPadding)}
      <Box grow width={0} direction="row" align="center" gap="xs" paddingY="xs">
        {change.artifacts.map((artifact) => {
          const current = artifact.id === 'tasks'
          return (
            <Box key={`${id}-artifact-slot-${change.name}:${artifact.id}`} grow width={0}>
              <List label={artifact.id}>
                <ListItem
                  key={`${id}-artifact-${change.name}:${artifact.id}`}
                  current={current}
                  disabled={artifact.status === 'blocked' || artifact.status === 'skipped'}
                  onPress={() => set(state.opened, `${change.name}/${artifact.id}`)}
                >
                  <Box height={12} justify="center" align="center" minWidth={0}>
                    <Box height={16} shrink={false} justify="center" minWidth={0} maxWidth="100%">
                      <Text size="xs" muted={!current} truncate>
                        {artifact.id}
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

  // The change's progress, under its artifacts and as wide as their strip: the line, then 8px on,
  // the same gap as in a count, its checked and total tasks and the share they make, as
  // "2/11 · 18%", 12px text like a count's, bright white once every task is checked, that keeps its
  // width and ends at the right edge. The dot between the numbers stays muted. Only for a change
  // with tasks, as only those show a count.
  const progressRow = (change: Change): OrcaNode => {
    const { completedTasks: checked, totalTasks: total } = change
    return (
      <Box key={`${id}-progress-${change.name}`} direction="row" align="center" gap="none" paddingY="xs">
        {indent(slot - listRowPadding)}
        <Box grow width={0} direction="row" align="center" gap="sm">
          {progressLine(checked, total, { grow: true, width: 0 })}
          <Box shrink={false}>
            <Text size="xs" muted={checked !== total}>
              {`${checked}/${total}`}
              <Text size="xs" muted>
                {' · '}
              </Text>
              {`${progressPercent(checked, total)}%`}
            </Text>
          </Box>
        </Box>
      </Box>
    )
  }

  // A group, 14px in: its chevron starting where the change's name does, then its title, its
  // number muted and the rest in the same colour as a change's name, and its count at the right
  // edge, under the change's count.
  const groupRow = (change: Change, group: TaskGroup, n: number, open: boolean): OrcaNode => {
    const title = splitGroupTitle(group.title)
    return (
      <Box key={`${id}-group-${change.name}:${n}`} direction="row" align="center" gap="none">
        {indent(groupIndent)}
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
  const taskRow = (change: Change, task: Task, n: number, i: number): OrcaNode[] => {
    const key = `${change.name}:${n}:${i}`
    const open = taskDetails.includes(key)
    return [
      <Box key={`${id}-task-${key}`} direction="row" align="center" gap="none">
        {indent(markStart)}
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
              {indent(markStart + markWidth)}
              <Text size="xs" muted>
                Details will show up here.
              </Text>
            </Box>
          ]
        : [])
    ]
  }

  const detailRows = (change: Change): OrcaNode[] => {
    const head = [artifactStrip(change), ...(change.totalTasks > 0 ? [progressRow(change)] : [])]
    const groups = shownGroups(change)
    if (groups.length === 0) {
      return [
        ...head,
        <Box key={`${id}-no-tasks-${change.name}`} direction="row" gap="none" paddingY="xs">
          {indent(titleStart)}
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
          groupRow(change, group, index + 1, open),
          ...(open ? group.tasks.flatMap((task, i) => taskRow(change, task, index + 1, i + 1)) : [])
        ]
      })
    ]
  }

  return (
    <Box key={`${id}-list`} gap="xs">
      <Box gap="none">
        {changes.flatMap((change) => {
          const detailsOpen = details.includes(change.name)
          return [
            changeRow(change, detailsOpen),
            ...(detailsOpen
              ? [
                  ...detailRows(change),
                  <Box key={`${id}-end-${change.name}`} paddingY="xs">
                    <Separator />
                  </Box>
                ]
              : [])
          ]
        })}
      </Box>
      {opened ? (
        <Text key={`${id}-opened`} size="xs" muted>
          {`Opened: ${opened}`}
        </Text>
      ) : null}
    </Box>
  )
}
