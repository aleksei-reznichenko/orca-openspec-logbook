import type { OrcaNode } from 'orca'
import { Box, Button, Callout, EmptyState, IconButton, Row, read, Separator, Spinner, set, Text } from 'orca'
import type { ListState } from '../../entities/change'
import { changeKey, currentChange, currentGroup, readChangeKey, shownGroups } from '../../entities/change'
import type { Change, ChangesAnswer } from '../../shared/openspec'
import { countBadge, indent, mutedLine, prefixedText, slot } from '../../shared/ui'
import { changeDetails, chooseGroups, expanderTooltip, isOpen } from './details'
import type { ChangeListState } from './state'

/**
 * The space before the open button that ends a change's row: 2px. An `xs` icon button draws its
 * 12px icon 6px in, and the open icon's left stroke starts 1px into that, so a count's progress line
 * ends 9px from the icon, about as far as the count's text ends from the line: 8px, plus the room a
 * digit keeps on its right.
 */
const openGap = 2

/**
 * Whether a change shows its details: as the person last left them, otherwise only while it is the
 * current change, so the list opens on the work to do next and follows it across reloads.
 */
function showsDetails(choices: Readonly<Record<string, boolean>>, changes: readonly Change[], change: Change): boolean {
  const key = changeKey(change)
  return Object.hasOwn(choices, key) ? choices[key] : change === currentChange(changes)
}

/**
 * How many of `changes`, from the first, can show their details at once in a list of them all, their
 * groups open or collapsed as `groupChoices` has them: at least one. Orca refuses a layout of more
 * than 5,000 elements and texts and keeps showing the last one it accepted, so a press that goes past
 * that seems to do nothing. This adds up what each part of the list draws at most, and leaves 500 for
 * groups and tasks opened after that. It counts a change's row and the divider after its details,
 * drawn here (see `changeList`), and the details, drawn in details.tsx (see `changeDetails`): the
 * artifacts' strip with its groups button (`artifactStrip`, `groupsToggle`), the progress line, each
 * group's row and each open group's tasks. Keep the counts in step with how those draw.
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
 * "Reading changes" or "Reading archived changes" takes its place. When the last read failed, a
 * warning titled "Couldn't read changes" or "Couldn't read archived changes" gives the reason above
 * the changes the last read that worked found, or alone when none has. When there is nowhere to read
 * changes from, an empty state that says why takes its place.
 *
 * Keys: `<id>-reading` for the spinner's box, `<id>-failed` and `<id>-error` for the box holding the
 * warning and the warning, `<id>-empty` for the empty state, and the list's own (see `changeList`).
 */
export function changesContent({
  id,
  changes,
  archived,
  list: { kind, older, error },
  state,
  onOpen,
  onSwitchArchive,
}: {
  id: string
  changes: readonly Change[]
  archived: boolean
  list: ListState
  state: ChangeListState
  onOpen: (key: string) => void
  onSwitchArchive: () => void
}): OrcaNode {
  const [reading, failed] = archived
    ? ['Reading archived changes', "Couldn't read archived changes"]
    : ['Reading changes', "Couldn't read changes"]
  if (kind === undefined && error === '') {
    return (
      <Box key={`${id}-reading`} align="center" paddingY="md">
        <Spinner label={reading} />
      </Box>
    )
  }
  const content =
    kind === undefined ? null : kind === 'changes' ? (
      changeList({ id, changes, archived, older, state, onOpen, onSwitchArchive })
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
