import type { IconName, OrcaNode } from 'orca'
import { Box, Button, Callout, EmptyState, IconButton, read, Separator, Spinner, set, Text } from 'orca'
import type { ListState } from '../../entities/change'
import { changeKey, currentChange, currentGroup, readChangeKey, shownGroups } from '../../entities/change'
import type { Change, ChangesAnswer } from '../../shared/openspec'
import { countBadge, indent, mutedLine, openBranchNodes, slot, treeNode } from '../../shared/ui'
import { changeDetails, chooseGroups, isOpen } from './details'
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
 * group's row and each open group's tasks; and the boxes and the line of the guide beside the details
 * and beside each open group's tasks, drawn in tree.tsx (see `treeNode`). Keep the counts in step
 * with how those draw.
 */
function countThatFit(changes: readonly Change[], groupChoices: Readonly<Record<string, boolean>>): number {
  // The panel around the rows takes less than 100, and a change's own row 18.
  let room = 5000 - 500 - 100 - 18 * changes.length
  for (const [index, change] of changes.entries()) {
    const groups = shownGroups(change)
    const openGroups = groups.filter((group) => isOpen(groupChoices, change, group))
    const openTasks = openGroups.flatMap(({ tasks }) => tasks)
    // 7 for each artifact's tab, 18 for each group and 13 for each task, and 16 for the rest: the
    // boxes around the tabs, the groups button, the progress line and the divider at the end. Then the
    // guides: the change's own, and each open group's (see `openBranchNodes`).
    room -= 16 + 7 * change.artifacts.length + 18 * groups.length + 13 * openTasks.length
    room -= openBranchNodes * (1 + openGroups.length)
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
 * The active changes or, with `archived`, the archived ones: a list holds one kind, never both. Each
 * is a 24px row, a branch of a tree (see `treeNode`): a details button at the left edge (a chevron
 * like a group's, right while closed and down while open), the change's name in 12px text, shortened
 * with an ellipsis when it is too long, and, at the right end, its task count, a small progress line
 * and, 2px on, an open button (see `openGap`). A change without tasks shows no count, and its name
 * ends 2px before the open button just the same. The details button shows the change's details (see
 * `changeDetails`) under its row, with a guide, a line down from the middle of the button, beside
 * them; the open button calls `onOpen` with the change's key, to open the change's page. An open
 * change's details end with a divider, Orca's Separator, with 4px of space above and below it,
 * before the next change's row: the guide ends above it.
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
 * With nothing to show, the empty state `empty` describes takes the list's place (see `emptyState`).
 *
 * Keys start with `id`, and `<change>` in them is a change's key (see `changeKey`): `<id>-list`,
 * `<id>-empty` and `<id>-opened` for the list, its empty state and its opened line; `<id>-rows` for
 * the rows' box; `<id>-row-<change>`, `<id>-details-<change>` and `<id>-open-<change>` for a change's
 * row, its details button and its open button; `<id>-count-<change>` for its count;
 * `<id>-children-<change>` and `<id>-guide-<change>` for the box under its row while its details
 * show and for the guide in it (see `treeNode`); `<id>-end-<change>` for the divider after its
 * details; the details' own keys, as `changeDetails` gives them; and `<id>-older` for the line about
 * older archived changes.
 */
export function changeList({
  id,
  changes,
  archived,
  older = 0,
  state,
  onOpen,
  empty,
}: {
  id: string
  changes: readonly Change[]
  archived: boolean
  older?: number
  state: ChangeListState
  onOpen: (key: string) => void
  empty: EmptyList
}): OrcaNode {
  if (changes.length === 0 && older === 0) return emptyState(id, empty)
  const opened = read(state.opened)
  // `opened` starts with its change's key, which says which list it belongs to.
  const openedListed = opened !== '' && readChangeKey(opened).archived === archived
  const choices = read(state.detailChoices)

  // A change's row and, while they show, its details, its children in the tree, and the divider after
  // them. The button that starts the row shows or hides the details, and the one that ends it, 2px
  // after the count or the name (see `openGap`), opens the change's page. A change without tasks
  // shows no count, but keeps the count's place: the count keeps its width before the open button,
  // and an archived change's date its own at the left, when the name has to shorten.
  const changeRows = (change: Change): OrcaNode[] => {
    const key = changeKey(change)
    const detailsOpen = showsDetails(choices, changes, change)
    const { date, name } = readChangeKey(key)
    return [
      ...treeNode({
        key: `${id}-row-${key}`,
        lead: {
          chevron: {
            key: `${id}-details-${key}`,
            open: detailsOpen,
            label: `${detailsOpen ? 'Hide' : 'Show'} details for ${change.name}`,
            onToggle: () => set(state.detailChoices, { ...read(state.detailChoices), [key]: !detailsOpen }),
          },
        },
        prefix: date,
        text: name,
        trailing:
          change.totalTasks === 0 ? null : countBadge(`${id}-count-${key}`, change.completedTasks, change.totalTasks),
        end: [
          indent(openGap),
          <IconButton
            key={`${id}-open-${key}`}
            icon="open-external"
            label={`Open ${change.name}`}
            tooltip="Open"
            size="xs"
            variant="ghost"
            onPress={() => onOpen(key)}
          />,
        ],
        children: {
          key: `${id}-children-${key}`,
          guideKey: `${id}-guide-${key}`,
          rows: ({ labelStart }) => changeDetails({ id, change, state, labelStart, countInset: openGap + slot }),
        },
      }),
      ...(detailsOpen
        ? [
            <Box key={`${id}-end-${key}`} paddingY="xs">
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
      {openedListed ? (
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
  archived,
  list: { kind, older, error },
  state,
  onOpen,
  reading,
  failed,
  empty,
}: {
  id: string
  changes: readonly Change[]
  archived: boolean
  list: ListState
  state: ChangeListState
  onOpen: (key: string) => void
  reading: string
  failed: string
  empty: EmptyList
}): OrcaNode {
  if (kind === undefined && error === '') {
    return (
      <Box key={`${id}-reading`} align="center" paddingY="md">
        <Spinner label={reading} />
      </Box>
    )
  }
  const content =
    kind === undefined ? null : kind === 'changes' ? (
      changeList({ id, changes, archived, older, state, onOpen, empty })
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
