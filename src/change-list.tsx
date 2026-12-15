import { Box, EmptyState, IconButton, Link, Row, Text, atom, read, set } from 'orca'
import type { Atom, OrcaNode } from 'orca'
import type { ArtifactStatus, Change, Task, TaskGroup } from './changes'

/**
 * What a change list remembers: the change last opened by its name, the changes showing their
 * details, and the task groups the person opened (true) or collapsed (false) themselves, by
 * `groupKey`. Groups missing from `groupChoices` follow the current group.
 */
export type ChangeListState = {
  opened: Atom<string>
  details: Atom<readonly string[]>
  groupChoices: Atom<Readonly<Record<string, boolean>>>
}

/** State for one change list, with nothing opened. Create it once, outside rendering. */
export function changeListState(): ChangeListState {
  return {
    opened: atom(''),
    details: atom<readonly string[]>([]),
    groupChoices: atom<Readonly<Record<string, boolean>>>({})
  }
}

/** One level of indent, and the width of a row's leading mark or chevron: an `xs` icon button. */
const slot = 24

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

/** Adds `key` to the list in `state` when it is missing, and removes it when it is there. */
function toggle(state: Atom<readonly string[]>, key: string) {
  const keys = read(state)
  set(state, keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key])
}

/** A change's or a task's mark: a green dot when done, otherwise a muted circle. */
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

/** Each artifact state's mark; blocked and skipped artifacts are muted, label and mark. */
const artifactMarks: Record<ArtifactStatus, { glyph: string; success?: boolean; muted?: boolean }> = {
  done: { glyph: '●', success: true },
  ready: { glyph: '○' },
  blocked: { glyph: '·', muted: true },
  skipped: { glyph: '–', muted: true }
}

/** An empty box `width` wide that keeps its width: the indent before a row's content. */
function indent(width: number): OrcaNode {
  return <Box width={width} shrink={false} />
}

/**
 * Active changes, each a 24px row with its mark in a 24px slot (a green "●" once every task is
 * done, otherwise a muted "○"), its name as a 12px link, its task count and, at the right edge, a
 * details button. Pressing a name "opens" the change, which for now is only reported under the
 * list. The details button shows the change's details under its row:
 * - its planning artifacts, each with a mark for its state, wrapping onto more lines when narrow;
 * - its task groups, each with a chevron that opens or collapses it, its title and its count;
 * - under an open group, its tasks: a mark, the number and the first line of the text. They are
 *   text only, so nothing in the checklist reacts to the pointer.
 * The group with the first unchecked task starts open and the others collapsed; a group the person
 * opens or collapses stays that way. Each level indents one 24px slot.
 *
 * With no changes it shows Orca's empty state, with `empty` as its description.
 *
 * Keys start with `id`: `<id>-list`, `<id>-empty` and `<id>-opened` for the list, its empty state
 * and its opened line; `<id>-row-<name>`, `<id>-link-<name>` and `<id>-details-<name>` for a change's
 * row, name and details button; `<id>-artifacts-<name>` and `<id>-artifact-<name>:<artifact>` for
 * its artifacts; `<id>-group-<name>:<n>` and `<id>-chevron-<name>:<n>` for its nth shown group (from
 * 1); `<id>-task-<name>:<n>:<i>` for the ith task of that group (from 1); and `<id>-no-tasks-<name>`
 * when there are no groups. Tasks are keyed by position, not by number: a `tasks.md` can repeat a
 * number by mistake, and Orca refuses two children with the same key.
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

  const changeRow = (change: Change, detailsOpen: boolean): OrcaNode => (
    <Box key={`${id}-row-${change.name}`} direction="row" align="center" gap="none">
      <Box width={slot} height={slot} align="center" justify="center" shrink={false}>
        {doneMark(change.totalTasks > 0 && change.completedTasks === change.totalTasks)}
      </Box>
      <Box grow width={0}>
        <Row justify="between" gap="sm">
          {/* A Link takes the size of the Text around it, so the name stays 12px. */}
          <Text size="xs" truncate>
            <Link key={`${id}-link-${change.name}`} onPress={() => set(state.opened, change.name)}>
              {change.name}
            </Link>
          </Text>
          {/* The count, then the details button at the right edge; both keep their width when the
              name has to shorten. */}
          <Box direction="row" align="center" gap="xs" shrink={false}>
            <Text size="xs" muted>
              {`${change.completedTasks}/${change.totalTasks}`}
            </Text>
            <IconButton
              key={`${id}-details-${change.name}`}
              icon={detailsOpen ? 'collapse' : 'expand'}
              label={`${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`}
              size="xs"
              variant="ghost"
              onPress={() => toggle(state.details, change.name)}
            />
          </Box>
        </Row>
      </Box>
    </Box>
  )

  // The artifacts, one level in: name then mark, wrapping when the row runs out of room.
  const artifactStrip = (change: Change): OrcaNode => (
    <Box key={`${id}-artifacts-${change.name}`} direction="row" gap="none">
      {indent(slot)}
      <Box grow width={0} direction="row" wrap gap="sm" paddingY="xs">
        {change.artifacts.map((artifact) => {
          const mark = artifactMarks[artifact.status]
          return (
            <Box
              key={`${id}-artifact-${change.name}:${artifact.id}`}
              direction="row"
              align="center"
              gap="xs"
              shrink={false}
            >
              <Text size="xs" muted={mark.muted}>
                {artifact.id}
              </Text>
              {mark.success ? (
                <Text size="xs" tone="success">
                  {mark.glyph}
                </Text>
              ) : (
                <Text size="xs" muted={mark.muted}>
                  {mark.glyph}
                </Text>
              )}
            </Box>
          )
        })}
      </Box>
    </Box>
  )

  // A group, one level in: its chevron, then its title and count. The count keeps a 24px slot
  // after it, so it lines up with the change's count above the details button.
  const groupRow = (change: Change, group: TaskGroup, n: number, open: boolean): OrcaNode => (
    <Box key={`${id}-group-${change.name}:${n}`} direction="row" align="center" gap="none">
      {indent(slot)}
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
          <Text size="xs" muted truncate>
            {group.title}
          </Text>
          <Box direction="row" align="center" gap="xs" shrink={false}>
            <Text size="xs" muted>
              {`${group.tasks.filter((task) => task.done).length}/${group.tasks.length}`}
            </Text>
            {indent(slot)}
          </Box>
        </Row>
      </Box>
    </Box>
  )

  // The ith task of the nth group, two levels in, so its mark sits under its group's title: the
  // mark, the number, then the first line of the text, shortened to fit.
  const taskRow = (change: Change, task: Task, n: number, i: number): OrcaNode => (
    <Box key={`${id}-task-${change.name}:${n}:${i}`} direction="row" align="center" gap="none">
      {indent(2 * slot)}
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
    </Box>
  )

  const detailRows = (change: Change): OrcaNode[] => {
    const groups = shownGroups(change)
    if (groups.length === 0) {
      return [
        artifactStrip(change),
        <Box key={`${id}-no-tasks-${change.name}`} direction="row" gap="none" paddingY="xs">
          {indent(slot)}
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
          ...(open ? group.tasks.map((task, i) => taskRow(change, task, index + 1, i + 1)) : [])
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
