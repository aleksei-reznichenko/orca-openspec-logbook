import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { activeListState, hasTasksLeft, isDone, panelData, spentTotal, taskCounts } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard, slot, tonedValue } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle, spentInfo } from '../../widgets/changes'

/** The Active tab's states, as its page is given them (see `activePage`). */
type Listing = 'all' | 'todo' | 'done'

/**
 * The dashboard of the active changes that the list shows, `listed`, for the tab's state `listing`
 * (see `dashboard`), under the tabs that switch the lists:
 * - "Spent": the busy times of those with a timing log added up (see `spentTotal`). With a time, an info
 *   button after its heading, keyed `changes-spent-info`, shows the busy time at the end of each change's,
 *   group's and task's row that has one, or hides them (see `spentInfo`);
 * - "Changes": their number;
 * - a cell of the state's own: on "Active", "Done", the number of those with every task checked, which
 *   can be archived; on "Todo", "Left", the number of their unchecked tasks; and none on "Done";
 * - "Tasks": the number of all their tasks, as a change's row counts its own (see `countLabel`), orange,
 *   Orca's warning tone, while some are left, as in the archived changes' dashboard.
 *
 * Unlike a change's dashboard, it has no progress line. An empty list, or one without a logged change,
 * shows a dash for the time spent. It starts half a `slot` in, with
 * a line before "Spent" over the middle of the chevrons that start the
 * list's rows below it, and the text of its first cell over the rows' names (see `changesContent`).
 */
function activeDashboard(listing: Listing, listed: readonly Change[], state: ChangeListState): OrcaNode {
  const spent = spentTotal(listed)
  const { checked, total } = taskCounts(listed)
  const ownCell = (): DashboardCell[] => {
    if (listing === 'todo') return [{ cell: 'left', heading: 'Left', value: `${total - checked}` }]
    if (listing === 'done') return []
    return [{ cell: 'done', heading: 'Done', value: `${listed.filter(isDone).length}` }]
  }
  const cells: DashboardCell[] = [
    {
      cell: 'spent',
      heading: 'Spent',
      value: spent,
      ...(spent === '–' ? {} : { info: spentInfo('changes-spent-info', state) }),
    },
    { cell: 'changes', heading: 'Changes', value: `${listed.length}` },
    ...ownCell(),
    {
      cell: 'tasks',
      heading: 'Tasks',
      value: tonedValue(countLabel(checked, total), checked < total ? 'warning' : undefined),
    },
  ]
  return dashboard({ id: 'changes', cells, progress: null, tabs: 'above', inset: slot / 2 })
}

/**
 * The Active tab's page, for the tabs layout: the button that expands or collapses the listed
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard, once a read of the
 * changes works (see `activeDashboard`); and the list of the active changes that `listing` names, or
 * what takes its place (see `changesContent`): every one for "all", those with tasks left for "todo"
 * (see `hasTasksLeft`), and those with every task checked for "done" (see `isDone`). A change without
 * tasks shows on "all" alone. `onOpen` opens a change's page.
 *
 * With nothing to list, an empty state takes the list's place: without active changes, one whose
 * button calls `onShowArchived` to show the archived changes; for "todo" with no task left, or "done"
 * with no change done, one whose button calls `onShowAll` to list them all.
 */
export function activePage({
  state,
  listing,
  onOpen,
  onShowArchived,
  onShowAll,
}: {
  state: ChangeListState
  listing: Listing
  onOpen: (key: string) => void
  onShowArchived: () => void
  onShowAll: () => void
}): { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode } {
  const { changes } = read(panelData)
  const listed = listing === 'all' ? changes : changes.filter(listing === 'todo' ? hasTasksLeft : isDone)
  const list = activeListState()
  // A pencil stands for changes being worked on, a check mark for work done, and a flag for the finish
  // that no change has reached yet.
  const noChanges = {
    icon: 'edit',
    title: 'No active changes',
    description: 'New changes will show up here.',
    button: 'Archived changes',
    onPress: onShowArchived,
  } as const
  const emptyStates = {
    all: noChanges,
    todo: {
      icon: 'check',
      title: 'Nothing to do',
      description: 'Changes show up here while they have unchecked tasks.',
      button: 'Active changes',
      onPress: onShowAll,
    },
    done: {
      icon: 'flag',
      title: 'Nothing done yet',
      description: 'Changes show up here once all their tasks are checked.',
      button: 'Active changes',
      onPress: onShowAll,
    },
  } as const
  return {
    end: changesToggle({ id: 'changes', changes: listed, state }),
    dashboard: list.kind === 'changes' ? [activeDashboard(listing, listed, state)] : [],
    body: changesContent({
      id: 'changes',
      changes: listed,
      archived: false,
      list,
      state,
      onOpen,
      reading: 'Reading changes',
      failed: "Couldn't read changes",
      empty: changes.length === 0 ? noChanges : emptyStates[listing],
    }),
  }
}
