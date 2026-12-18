import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { archiveDate, archiveListState, panelData, taskCounts } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import { splitArchiveName } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard, slot } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle } from '../../widgets/changes'

/**
 * The archived changes' dashboard (see `dashboard`), under the tabs that switch the lists:
 * - "Last archived": the newest date their folders' names start with (see `archiveDate`);
 * - "Changes": their number, with the `older` ones the worker left out of the list;
 * - "Tasks": the number of the listed ones' tasks, as a change's row counts its own (see
 *   `countLabel`).
 *
 * Unlike a change's dashboard, it has no progress line. An empty list shows a dash for the date. It
 * starts half a `slot` in, with a line before "Last archived" over the middle of the chevrons that start
 * the list's rows below it, and the text of its first cell over the rows' names (see `changesContent`).
 */
function archivedDashboard(changes: readonly Change[], older: number): OrcaNode {
  const { checked, total } = taskCounts(changes)
  const dates = changes.flatMap(({ name }) => splitArchiveName(name).date ?? []).sort()
  const none = changes.length === 0 ? '–' : undefined
  const cells: DashboardCell[] = [
    { cell: 'archived', heading: 'Last archived', value: none ?? archiveDate(dates[dates.length - 1]) },
    { cell: 'changes', heading: 'Changes', value: `${changes.length + older}` },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total) },
  ]
  return dashboard({ id: 'changes', cells, progress: null, tabs: 'above', inset: slot / 2 })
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
  return {
    end: changesToggle({ id: 'changes', changes: archive, state }),
    dashboard: list.kind === 'changes' ? [archivedDashboard(archive, list.older)] : [],
    body: changesContent({
      id: 'changes',
      changes: archive,
      archived: true,
      list,
      state,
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
