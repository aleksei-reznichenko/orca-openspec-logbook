import type { OrcaNode } from 'orca'
import { read } from 'orca'
import {
  archiveDate,
  archivedDayText,
  changeKey,
  changeTimeText,
  isSought,
  panelData,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'
import { costText, splitArchiveName } from '../../shared/openspec'
import type { DashboardCell, PageTitle } from '../../shared/ui'
import { countCell, dashboard, slot } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import {
  changePageArtifacts,
  changePageContent,
  changePageReading,
  changePageTitle,
  spentCell,
  timeAndCost,
} from '../../widgets/changes'
import { notFound } from './not-found'

/**
 * The dashboard of an archived change's page (see `dashboard`):
 * - "Spent": the change's time (see `changeTimeText`): its busy time from its timing log, or a rough
 *   span in days without one, or a dash without either. With a busy time, which only a timing log gives, an
 *   info button after its heading, keyed `change-page-spent-info`, steps what its groups' and tasks' rows show at
 *   their end: busy times, costs or nothing. With a cost, it shows at the right end of its value, in green,
 *   as in the lists' dashboards; while rows show times or costs, the cell is "Busy" or "Cost" and shows that
 *   alone (see `spentCell`);
 * - "Archived": the date the change's folder name starts with (see `archiveDate`);
 * - "Tasks": its checked tasks of all of them, as the lists' dashboards count them (see `countCell`): their
 *   number alone once all are checked, else yellow, the work stopped part way, "+" and the number
 *   left after it.
 *
 * Its progress, keyed `change-page-progress-<change>` after the change's key (see `changeKey`), is the
 * change's: under the line, its time and cost at the start (see `timeAndCost`), the days it was archived on
 * with its archive time in the middle (see `archivedDayText`), and its tasks' count at the end. A change without tasks shows none.
 *
 * Its cells start half a `slot` in, as the lists' do: a line before "Spent" under the middle of the
 * title row's back button and over the middle of the chevrons that start the groups' rows, and the
 * text of the first cell under the change's name and over the groups' names (see `changePageTitle`
 * and `changePageContent`). Its progress line still starts at the left edge.
 */
function archivedChangeDashboard(
  change: Change,
  state: ChangeListState
): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const cells: DashboardCell[] = [
    // With a busy time, an info button that steps what the groups' and tasks' rows show at their end, and
    // with them this cell and the Spent view (see `spentInfo`), even without task times: else a change
    // whose log ticked no task would leave its page on whatever was chosen elsewhere.
    spentCell({
      time: changeTimeText(change),
      busyMs: change.busyMs,
      cost: change.cost === undefined ? undefined : costText(change.cost),
      infoKey:
        change.busyMs === undefined ? undefined : 'change-page-spent-info',
      // A page shows its tasks, also while the lists hide theirs.
      end: { tasks: true, amount: read(state.rowAmount) },
    }),
    {
      cell: 'archived',
      heading: 'Archived',
      value: archiveDate(splitArchiveName(change.name).date),
    },
    { cell: 'tasks', heading: 'Tasks', ...countCell(checked, total) },
  ]
  const progress =
    total > 0
      ? {
          key: `change-page-progress-${changeKey(change)}`,
          checked,
          total,
          start: timeAndCost(change),
          middle: archivedDayText(change),
        }
      : null
  return dashboard({
    id: 'change-page',
    cells,
    progress,
    tabs: 'below',
    inset: slot / 2,
  })
}

/**
 * The page of the archived change keyed `key` (see `changeKey`), for the change layout: its title row,
 * with the change's name and a back button that calls `onBack` (see `changePageTitle`); then, pinned
 * while the change is listed, its dashboard (see `archivedChangeDashboard`) and any artifacts it has (see
 * `changePageArtifacts`); and its content, which starts with its task groups (see
 * `changePageContent`), or a warning in its place once a reload finds the change neither in the archive nor
 * among the active ones (see `notFound`), or a busy indicator while the worktree's archive hasn't been read
 * yet, or the active changes haven't been looked in (see `isSought` and `changePageReading`).
 */
export function archivedChangePage({
  key,
  state,
  onBack,
}: {
  key: string
  state: ChangeListState
  onBack: () => void
}): { title: PageTitle; pinned: OrcaNode[]; body: OrcaNode } {
  const change = read(panelData).archive.find((item) => changeKey(item) === key)
  return {
    title: changePageTitle({ id: 'change-page', key, change, state, onBack }),
    pinned: change
      ? [
          archivedChangeDashboard(change, state),
          ...(change.artifacts.length > 0
            ? [changePageArtifacts({ id: 'change-page', change, state })]
            : []),
        ]
      : [],
    body: change
      ? changePageContent({ id: 'change-page', change, state })
      : isSought(key)
        ? changePageReading('change-page')
        : notFound('change-page'),
  }
}
