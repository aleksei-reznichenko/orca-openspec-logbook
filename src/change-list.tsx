import { Box, EmptyState, IconButton, Link, List, ListItem, Row, Text, atom, read, set } from 'orca'
import type { Atom, OrcaNode } from 'orca'
import type { Change, Task, TaskGroup } from './changes'

/**
 * What a change list remembers: what was opened last (a change by its name, or an artifact as
 * `<change>/<artifact>`), the changes showing their details, the task groups the person opened
 * (true) or collapsed (false) themselves, by `groupKey`, and the tasks showing their details, as
 * `<change>:<n>:<i>` for the ith task of the nth shown group. Groups missing from `groupChoices`
 * follow the current group.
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

/** The width of a row's leading chevron or mark: an `xs` icon button. */
const slot = 24

/**
 * One level of indent, as Orca's Tree: half a slot, so a task's mark, centred in its slot, sits
 * under the start of its group's title.
 */
const level = 12

/** A list row's padding before its content, which Orca sets at 8px. */
const listRowPadding = 8

/** How far in from its left edge an `xs` icon button draws its chevron: about 10px. */
const chevronInset = 10

/**
 * A group's indent: its chevron starts where its change's name does, 24px in.
 */
const groupIndent = slot - chevronInset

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

/** A task's or a count's mark: a green dot when done, otherwise a muted circle. */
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
 * A `<checked>/<total>` count keyed `key`, or only `<total>` when the two are equal (16/16 shows
 * "16"): muted 12px text, then its mark centred in a slot as wide as a task's details expander, so
 * every count's text ends at the same place and its mark sits over the expanders' chevrons: a green
 * "●" once every task is checked, otherwise a muted "○", as a task's. No border or fill. A change
 * without tasks shows no count at all.
 */
function countBadge(key: string, checked: number, total: number): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="none" shrink={false}>
      <Text size="xs" muted>
        {checked === total ? `${total}` : `${checked}/${total}`}
      </Text>
      <Box width={slot} align="center" justify="center" shrink={false}>
        {doneMark(total > 0 && checked === total)}
      </Box>
    </Box>
  )
}

/** An empty box `width` wide that keeps its width: the indent before a row's content. */
function indent(width: number): OrcaNode {
  return <Box width={width} shrink={false} />
}

/**
 * Active changes, each a 24px row: a details button at the left edge (a chevron like a group's,
 * right while closed and down while open), the change's name as a 12px link and, at the right edge,
 * its task count, whose dot is green once every task is done. Pressing a name "opens" the change,
 * which for now is only reported under the list. A change without tasks shows no count, and its
 * name as muted text rather than a link. The details button shows the change's details under its
 * row:
 * - its planning artifacts, under the change's name: a pressable list row each, all on one row and
 *   shortened to fit. Tasks is the current row, since the groups below are its content; a blocked
 *   or skipped artifact's row is disabled. Pressing one "opens" it, which for now is only reported
 *   under the list;
 * - its task groups, each with a chevron that opens or collapses it, its title (its number muted)
 *   and its count;
 * - under an open group, its tasks: a mark, the number, the first line of the text and a details
 *   expander, whose details are a placeholder for now. The expander is the only control: the mark
 *   and the text don't react to the pointer, so nothing can check or uncheck a task.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. A group's chevron starts where its change's name does; a task
 * is one more 12px level in, as in Orca's Tree, so its mark sits under the start of its group's
 * title; "No tasks yet." starts where the group titles do, and counts end at the right edge.
 *
 * With no changes it shows Orca's empty state, with `empty` as its description.
 *
 * Keys start with `id`: `<id>-list`, `<id>-empty` and `<id>-opened` for the list, its empty state
 * and its opened line; `<id>-row-<name>`, `<id>-link-<name>` and `<id>-details-<name>` for a change's
 * row, name and details button; `<id>-count-<name>` for its count; `<id>-artifacts-<name>`,
 * `<id>-artifact-slot-<name>:<artifact>` and `<id>-artifact-<name>:<artifact>` for its artifacts,
 * each artifact's box and its list row; `<id>-group-<name>:<n>`, `<id>-chevron-<name>:<n>` and
 * `<id>-count-<name>:<n>` for its nth shown group, that group's chevron and its count (from 1);
 * `<id>-task-<name>:<n>:<i>`, `<id>-expander-<name>:<n>:<i>` and `<id>-task-details-<name>:<n>:<i>`
 * for the ith task of that group (from 1), its details expander and its details; and
 * `<id>-no-tasks-<name>` when there are no groups. Tasks are keyed by position, not by number: a
 * `tasks.md` can repeat a number by mistake, and Orca refuses two children with the same key.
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

  // A change without tasks shows no count, and its name is muted.
  const changeRow = (change: Change, detailsOpen: boolean): OrcaNode => {
    const noTasks = change.totalTasks === 0
    return (
      <Box key={`${id}-row-${change.name}`} direction="row" align="center" gap="none">
        <IconButton
          key={`${id}-details-${change.name}`}
          icon={detailsOpen ? 'expand' : 'next'}
          label={`${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`}
          size="xs"
          variant="ghost"
          onPress={() => toggle(state.details, change.name)}
        />
        <Box grow width={0}>
          {/* The count keeps its width at the right edge when the name has to shorten. */}
          <Row justify="between" gap="sm">
            {/* A Link takes the size of the Text around it, so the name stays 12px, but not its
                muted colour: a change without tasks shows its name as plain muted text. */}
            {noTasks ? (
              <Text size="xs" truncate muted>
                {change.name}
              </Text>
            ) : (
              <Text size="xs" truncate>
                <Link key={`${id}-link-${change.name}`} onPress={() => set(state.opened, change.name)}>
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

  // The ith task of the nth group, one 12px level further in than its group, so its mark sits under
  // the start of the group's title: the mark, the number, the first line of the text, shortened to
  // fit, and at the right edge a details expander. The expander is there for what a task will show
  // later: for now its details are a placeholder line under the task, lined up with its number. It
  // points down while they are hidden and up while they show, so it reads apart from the chevrons
  // on the left, as the specs tree's expander does.
  const taskRow = (change: Change, task: Task, n: number, i: number): OrcaNode[] => {
    const key = `${change.name}:${n}:${i}`
    const open = taskDetails.includes(key)
    return [
      <Box key={`${id}-task-${key}`} direction="row" align="center" gap="none">
        {indent(groupIndent + level)}
        <Box width={slot} height={slot} align="center" justify="center" shrink={false}>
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
          size="xs"
          variant="ghost"
          onPress={() => toggle(state.taskDetails, key)}
        />
      </Box>,
      ...(open
        ? [
            <Box key={`${id}-task-details-${key}`} direction="row" gap="none" paddingY="xs">
              {indent(groupIndent + level + slot)}
              <Text size="xs" muted>
                Details will show up here.
              </Text>
            </Box>
          ]
        : [])
    ]
  }

  const detailRows = (change: Change): OrcaNode[] => {
    const groups = shownGroups(change)
    if (groups.length === 0) {
      return [
        artifactStrip(change),
        <Box key={`${id}-no-tasks-${change.name}`} direction="row" gap="none" paddingY="xs">
          {indent(groupIndent + slot)}
          <Text size="xs" muted>
            No tasks yet.
          </Text>
        </Box>
      ]
    }
    return [
      artifactStrip(change),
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
          return [changeRow(change, detailsOpen), ...(detailsOpen ? detailRows(change) : [])]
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
