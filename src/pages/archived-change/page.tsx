import type { OrcaNode } from 'orca'
import { read } from 'orca'
import {
  archiveDate,
  archiveListState,
  changeKey,
  isUnread,
  panelData,
  progressStartText,
  statusLabel,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'
import { splitArchiveName } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard, slot } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import {
  changePageArtifacts,
  changePageContent,
  changePageReading,
  changePageTitle,
  timeInfo,
} from '../../widgets/changes'
import { notFound } from './not-found'

/**
 * The dashboard of an archived change's page (see `dashboard`):
 * - "Archived": the date the change's folder name starts with (see `archiveDate`);
 * - "Tasks": their number, as the change's row in the list counts them (see `countLabel`);
 * - "Status": "Done", "No tasks" or, with tasks left, "Partial" (see `statusLabel`).
 *
 * Its progress, keyed `change-page-progress-<change>` after the change's key (see `changeKey`), is the
 * change's, starting with its time (see `progressStartText`) and a placeholder info button (see
 * `timeInfo`). A change without tasks shows none.
 *
 * Its cells start half a `slot` in, as the lists' do: a line before "Archived" under the middle of the
 * title row's back button and over the middle of the chevrons that start the groups' rows, and the
 * text of the first cell under the change's name and over the groups' names (see `changePageTitle`
 * and `changePageContent`). Its progress line still starts at the left edge.
 */
function archivedChangeDashboard(change: Change): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const cells: DashboardCell[] = [
    { cell: 'archived', heading: 'Archived', value: archiveDate(splitArchiveName(change.name).date) },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total) },
    { cell: 'status', heading: 'Status', value: statusLabel(change) },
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
 * The page of the archived change keyed `key` (see `changeKey`), for the change layout: its title row,
 * with the change's name and a back button that calls `onBack` (see `changePageTitle`); then, pinned
 * while the change is listed, its dashboard (see `archivedChangeDashboard`) and any artifacts it has (see
 * `changePageArtifacts`); and its content, which starts with its task groups (see
 * `changePageContent`), or a warning in its place while the last reload doesn't find the change (see
 * `notFound`), or a busy indicator while the worktree's archive hasn't been read yet (see
 * `changePageReading`).
 */
export function archivedChangePage({
  key,
  state,
  onBack,
}: {
  key: string
  state: ChangeListState
  onBack: () => void
}): { title: OrcaNode; pinned: OrcaNode[]; body: OrcaNode } {
  const change = read(panelData).archive.find((item) => changeKey(item) === key)
  return {
    title: changePageTitle({ id: 'change-page', key, change, state, onBack }),
    pinned: change
      ? [
          archivedChangeDashboard(change),
          ...(change.artifacts.length > 0 ? [changePageArtifacts({ id: 'change-page', change, state })] : []),
        ]
      : [],
    body: change
      ? changePageContent({ id: 'change-page', change, state })
      : isUnread(archiveListState())
        ? changePageReading('change-page')
        : notFound('change-page'),
  }
}
