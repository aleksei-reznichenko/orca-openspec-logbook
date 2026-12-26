import type { OrcaNode } from 'orca'
import { read } from 'orca'
import type { ActiveListing } from '../../entities/change'
import {
  activeListState,
  busyTotal,
  costTotal,
  isDone,
  listedActive,
  panelData,
  spentTotal,
  taskCounts,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countCell, dashboard, slot } from '../../shared/ui'
import type { ChangeListState, RowEnd } from '../../widgets/changes'
import {
  canHideTasks,
  changesContent,
  changesToggle,
  rowEnd,
  spentCell,
  tasksCell,
} from '../../widgets/changes'

/**
 * The dashboard of the active changes that the list shows, `listed`, whichever of the tab's states lists
 * them (see `dashboard`), under the tabs that switch the lists:
 * - "Spent": the busy times of those with a timing log added up (see `spentTotal`). With a time, an info
 *   button after its heading, keyed `changes-spent-info`, steps what each change's, group's and task's row
 *   shows at its end: busy times, costs or nothing. When some have a cost, their costs added up show at the
 *   right end of its value, in green, Orca's success tone (see `costTotal`); while rows show times or costs,
 *   it is "Busy" or "Cost" and shows that alone (see `spentCell`);
 * - "Changes": those with every task checked, which can be archived, of their number;
 * - "Tasks": their checked tasks of all their tasks. Where a row has an amount to show in their place (see
 *   `canHideTasks`), an info button after its heading, keyed `changes-tasks-info`, hides the tasks of the lists' rows
 *   and shows them again (see `tasksCell`).
 *
 * The rows end as `end` says (see `rowEnd`), and the two buttons change it. The last two cells count as a change's row
 * counts its tasks, as in the archived changes' dashboard (see `countCell`): their number alone once every one is done,
 * else yellow, "+" and the number left after it.
 *
 * Unlike a change's dashboard, it has no progress line. An empty list, or one without a logged change,
 * shows a dash for the time spent. It starts half a `slot` in, with
 * a line before "Spent" over the middle of the chevrons that start the
 * list's rows below it, and the text of its first cell over the rows' names (see `changesContent`).
 */
function activeDashboard(listed: readonly Change[], end: RowEnd): OrcaNode {
  const spent = spentTotal(listed)
  const { checked, total } = taskCounts(listed)
  const done = listed.filter(isDone).length
  const cells: DashboardCell[] = [
    spentCell({
      time: spent === '–' ? undefined : spent,
      busyMs: busyTotal(listed),
      cost: costTotal(listed),
      infoKey: spent === '–' ? undefined : 'changes-spent-info',
      end,
    }),
    { cell: 'changes', heading: 'Changes', ...countCell(done, listed.length) },
    tasksCell({
      checked,
      total,
      infoKey: canHideTasks(listed) ? 'changes-tasks-info' : undefined,
      end,
    }),
  ]
  return dashboard({
    id: 'changes',
    cells,
    progress: null,
    tabs: 'above',
    inset: slot / 2,
  })
}

/**
 * The Active tab's page, for the tabs layout: the button that expands or collapses the listed
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard, once a read of the
 * changes works (see `activeDashboard`); and the list of the active changes that `listing` names, or
 * what takes its place (see `changesContent`), as the tab's state says (see `listedActive`). `onOpen` opens a
 * change's page.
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
  listing: ActiveListing
  onOpen: (key: string) => void
  onShowArchived: () => void
  onShowAll: () => void
}): { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode } {
  const { changes } = read(panelData)
  const listed = listedActive(changes, listing)
  const list = activeListState()
  const end = rowEnd(listed)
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
    dashboard: list.kind === 'changes' ? [activeDashboard(listed, end)] : [],
    body: changesContent({
      id: 'changes',
      changes: listed,
      list,
      state,
      end,
      onOpen,
      reading: 'Reading changes',
      failed: "Couldn't read changes",
      empty: changes.length === 0 ? noChanges : emptyStates[listing],
    }),
  }
}
