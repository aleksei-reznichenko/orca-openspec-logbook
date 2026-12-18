import type { OrcaNode } from 'orca'
import { RelativeTime, read } from 'orca'
import { activeListState, panelData, taskCounts } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle } from '../../widgets/changes'

/**
 * The active changes' dashboard (see `dashboard`), under the tabs that switch the lists:
 * - "Updated": how long ago the files of any of them last changed, as on a change's page;
 * - "Changes": their number;
 * - "Done": the number of those with every task checked, which can be archived;
 * - "Tasks": the number of all their tasks, as a change's row counts its own (see `countLabel`).
 *
 * Its progress, keyed `changes-dashboard-progress`, is that of all those tasks. An empty list shows a
 * dash for the time, and no tasks at all show an empty line and "0%".
 */
function activeDashboard(changes: readonly Change[]): OrcaNode {
  const { checked, total } = taskCounts(changes)
  const complete = changes.filter(({ status }) => status === 'complete')
  const updated = changes.map(({ lastModified }) => Date.parse(lastModified))
  const none = changes.length === 0 ? '–' : undefined
  const cells: DashboardCell[] = [
    { cell: 'updated', heading: 'Updated', value: none ?? <RelativeTime at={Math.max(...updated)} />, width: 66 },
    { cell: 'changes', heading: 'Changes', value: `${changes.length}`, shrink: false },
    { cell: 'done', heading: 'Done', value: `${complete.length}`, shrink: false },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total), shrink: false },
  ]
  return dashboard({
    id: 'changes',
    cells,
    progress: { key: 'changes-dashboard-progress', checked, total },
    tabs: 'above',
  })
}

/**
 * The Active tab's page, for the tabs layout: the button that expands or collapses the active
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard, once a read of them
 * works; and their list, or what takes its place (see `changesContent`). `onOpen` opens a change's
 * page, and `onShowArchived` shows the archived changes, from the button of an empty list.
 */
export function activePage({
  state,
  onOpen,
  onShowArchived,
}: {
  state: ChangeListState
  onOpen: (key: string) => void
  onShowArchived: () => void
}): { end: OrcaNode; dashboard: OrcaNode[]; body: OrcaNode } {
  const { changes } = read(panelData)
  const list = activeListState()
  return {
    end: changesToggle({ id: 'changes', changes: changes, state }),
    dashboard: list.kind === 'changes' ? [activeDashboard(changes)] : [],
    body: changesContent({
      id: 'changes',
      changes: changes,
      archived: false,
      list,
      state,
      onOpen,
      reading: 'Reading changes',
      failed: "Couldn't read changes",
      // A pencil stands for changes being worked on.
      empty: {
        icon: 'edit',
        title: 'No active changes',
        description: 'New changes will show up here.',
        button: 'Archived changes',
        onPress: onShowArchived,
      },
    }),
  }
}
