import type { OrcaNode } from 'orca'
import { RelativeTime, read } from 'orca'
import {
  activeListState,
  changeKey,
  currentGroup,
  isUnread,
  panelData,
  progressStartText,
  statusLabel,
} from '../../entities/change'
import type { Change } from '../../shared/openspec'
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
 * The dashboard of an active change's page (see `dashboard`):
 * - "Updated": how long ago the change's files last changed. Orca's RelativeTime keeps it current,
 *   and shows the exact time as its tooltip;
 * - "Tasks": their number, as the change's row in the list counts them (see `countLabel`);
 * - "Status": "Done", "No tasks" or, with tasks left, "Ongoing" (see `statusLabel`);
 * - "Next": the number of the change's first unchecked task, while it has one.
 *
 * Its progress, keyed `change-page-progress-<change>` after the change's key (see `changeKey`), is the
 * change's, starting with its time (see `progressStartText`) and a placeholder info button (see
 * `timeInfo`). A change without tasks shows none.
 *
 * Its cells start half a `slot` in, as the lists' do: a line before "Updated" under the middle of the
 * title row's back button and over the middle of the chevrons that start the groups' rows, and the
 * text of the first cell under the change's name and over the groups' names (see `changePageTitle`
 * and `changePageContent`). Its progress line still starts at the left edge.
 */
function activeChangeDashboard(change: Change): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const next = currentGroup(change)?.tasks.find((task) => !task.done)
  const cells: DashboardCell[] = [
    { cell: 'updated', heading: 'Updated', value: <RelativeTime at={Date.parse(change.lastModified)} /> },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total) },
    { cell: 'status', heading: 'Status', value: statusLabel(change) },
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
          activeChangeDashboard(change),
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
