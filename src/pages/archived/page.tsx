import type { OrcaNode } from 'orca'
import { read } from 'orca'
import {
  archiveListState,
  busyTotal,
  costTotal,
  isDone,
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
 * The archived changes' dashboard (see `dashboard`), under the tabs that switch the lists:
 * - "Spent": the busy times of the listed ones with a timing log added up (see `spentTotal`). With a time,
 *   an info button after its heading, keyed `changes-spent-info`, steps what each archived change's, group's
 *   and task's row shows at its end: busy times, costs or nothing. When some have a cost, their costs added
 *   up show at the right end of its value, in green, Orca's success tone (see `costTotal`); while rows show
 *   times or costs, it is "Busy" or "Cost" and shows that alone (see `spentCell`);
 * - "Changes": the listed ones with every task checked, of their number. The `older` ones the worker left
 *   out of the list aren't counted: it doesn't read them, so it can't tell whether they are done;
 * - "Tasks": the listed ones' checked tasks of all their tasks. Where a row has an amount to show in their place (see
 *   `canHideTasks`), an info button after its heading, keyed `changes-tasks-info`, hides the tasks of the lists' rows
 *   and shows them again (see `tasksCell`).
 *
 * The rows end as `end` says (see `rowEnd`), and the two buttons change it. The last two cells count as the active
 * changes' dashboard does (see `countCell`): their number alone once every one is done, else yellow, the work stopped
 * part way, "+" and the number left after it.
 *
 * Unlike a change's dashboard, it has no progress line. A list without a logged change shows a dash for
 * the time. It starts half a `slot` in, with a line before "Spent" over the middle of the chevrons that start
 * the list's rows below it, and the text of its first cell over the rows' names (see `changesContent`).
 */
function archivedDashboard(changes: readonly Change[], end: RowEnd): OrcaNode {
  const { checked, total } = taskCounts(changes)
  const spent = spentTotal(changes)
  const cells: DashboardCell[] = [
    spentCell({
      time: spent === '–' ? undefined : spent,
      busyMs: busyTotal(changes),
      cost: costTotal(changes),
      infoKey: spent === '–' ? undefined : 'changes-spent-info',
      end,
    }),
    {
      cell: 'changes',
      heading: 'Changes',
      ...countCell(changes.filter(isDone).length, changes.length),
    },
    tasksCell({
      checked,
      total,
      infoKey: canHideTasks(changes) ? 'changes-tasks-info' : undefined,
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
 * The Archived tab's page, for the tabs layout: the button that expands or collapses the archived
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard, once a read of them
 * works; and their list, or what takes its place (see `changesContent`). `onOpen` opens a change's
 * page, and `onShowActive` shows the active changes, from the button of an empty list.
 */
export function archivedPage({
  state,
  onOpen,
  onShowActive,
}: {
  state: ChangeListState
  onOpen: (key: string) => void
  onShowActive: () => void
}): { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode } {
  const { archive } = read(panelData)
  const list = archiveListState()
  const end = rowEnd(archive)
  return {
    end: changesToggle({ id: 'changes', changes: archive, state }),
    dashboard: list.kind === 'changes' ? [archivedDashboard(archive, end)] : [],
    body: changesContent({
      id: 'changes',
      changes: archive,
      list,
      state,
      end,
      onOpen,
      reading: 'Reading archived changes',
      failed: "Couldn't read archived changes",
      // A box stands for the archive, as Orca has no icon of one.
      empty: {
        icon: 'package',
        title: 'No archived changes',
        description: 'Changes you archive will show up here.',
        button: 'Active changes',
        onPress: onShowActive,
      },
    }),
  }
}
