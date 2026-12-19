import type { OrcaNode } from 'orca'
import { read } from 'orca'
import {
  activeListState,
  changeKey,
  changeTimeText,
  currentGroup,
  isUnread,
  panelData,
  progressStartText,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard, slot, tonedValue } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import {
  changePageArtifacts,
  changePageContent,
  changePageReading,
  changePageTitle,
  hasTaskTimes,
  spentInfo,
  timeInfo,
} from '../../widgets/changes'
import { notFound } from './not-found'

/**
 * The dashboard of an active change's page (see `dashboard`):
 * - "Spent": the change's time (see `changeTimeText`): its busy time from its timing log, or a rough
 *   span in days without one, or a dash without either. With task times (see `hasTaskTimes`), an info
 *   button after its heading, keyed `change-page-spent-info`, shows the busy time at the end of each of
 *   its groups' and tasks' rows that has one, or hides them (see `spentInfo`);
 * - "Tasks": their number, as the change's row in the list counts them: before any is checked only the
 *   total, muted, as "2"; then orange, Orca's warning tone, while some are left (see `countLabel`);
 * - "Next": the number of the change's first unchecked task, while it has one.
 *
 * Its progress, keyed `change-page-progress-<change>` after the change's key (see `changeKey`), is the
 * change's, starting with its time (see `progressStartText`) and a placeholder info button (see `timeInfo`). A change without tasks shows none.
 *
 * Its cells start half a `slot` in, as the lists' do: a line before "Spent" under the middle of the
 * title row's back button and over the middle of the chevrons that start the groups' rows, and the
 * text of the first cell under the change's name and over the groups' names (see `changePageTitle`
 * and `changePageContent`). Its progress line still starts at the left edge.
 */
function activeChangeDashboard(change: Change, state: ChangeListState): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const next = currentGroup(change)?.tasks.find((task) => !task.done)
  const cells: DashboardCell[] = [
    // With task times, an info button that shows them at the end of the groups' and tasks' rows (see
    // `spentInfo`).
    {
      cell: 'spent',
      heading: 'Spent',
      value: changeTimeText(change) ?? '–',
      ...(hasTaskTimes(change) ? { info: spentInfo('change-page-spent-info', state) } : {}),
    },
    {
      cell: 'tasks',
      heading: 'Tasks',
      value:
        checked === 0 && total > 0
          ? tonedValue(`${total}`, 'muted')
          : tonedValue(countLabel(checked, total), checked < total ? 'warning' : undefined),
    },
    ...(next ? [{ cell: 'next', heading: 'Next', value: next.id }] : []),
  ]
  const progress =
    total > 0
      ? {
          key: `change-page-progress-${changeKey(change)}`,
          checked,
          total,
          start: progressStartText(change),
          info: timeInfo({ id: 'change-page', change }),
        }
      : null
  return dashboard({ id: 'change-page', cells, progress, tabs: 'below', inset: slot / 2 })
}

/**
 * The page of the active change keyed `key` (see `changeKey`), for the change layout: its title row,
 * with the change's name and a back button that calls `onBack` (see `changePageTitle`); then, pinned
 * while the change is listed, its dashboard (see `activeChangeDashboard`) and any artifacts it has (see
 * `changePageArtifacts`); and its content, which starts with its task groups (see
 * `changePageContent`), or a warning in its place while the last reload doesn't find the change (see
 * `notFound`), or a busy indicator while the worktree's changes haven't been read yet (see
 * `changePageReading`).
 */
export function activeChangePage({ key, state, onBack }: { key: string; state: ChangeListState; onBack: () => void }): {
  title: OrcaNode
  pinned: OrcaNode[]
  body: OrcaNode
} {
  const change = read(panelData).changes.find((item) => changeKey(item) === key)
  return {
    title: changePageTitle({ id: 'change-page', key, change, state, onBack }),
    pinned: change
      ? [
          activeChangeDashboard(change, state),
          ...(change.artifacts.length > 0 ? [changePageArtifacts({ id: 'change-page', change, state })] : []),
        ]
      : [],
    body: change
      ? changePageContent({ id: 'change-page', change, state })
      : isUnread(activeListState())
        ? changePageReading('change-page')
        : notFound('change-page'),
  }
}
