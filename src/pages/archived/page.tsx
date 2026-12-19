import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { archiveListState, panelData, spentTotal, taskCounts } from '../../entities/change'
import type { Change } from '../../shared/openspec'
import type { DashboardCell } from '../../shared/ui'
import { countLabel, dashboard, slot, tonedValue } from '../../shared/ui'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle, spentInfo } from '../../widgets/changes'

/**
 * The archived changes' dashboard (see `dashboard`), under the tabs that switch the lists:
 * - "Spent": the busy times of the listed ones with a timing log added up (see `spentTotal`). With a time,
 *   an info button after its heading, keyed `changes-spent-info`, shows the busy time at the end of each
 *   archived change's, group's and task's row that has one, or hides them (see `spentInfo`);
 * - "Changes": their number, with the `older` ones the worker left out of the list;
 * - "Tasks": the number of the listed ones' tasks, as a change's row counts its own (see
 *   `countLabel`).
 *
 * Unlike a change's dashboard, it has no progress line. A list without a logged change shows a dash for
 * the time. It starts half a `slot` in, with a line before "Spent" over the middle of the chevrons that start
 * the list's rows below it, and the text of its first cell over the rows' names (see `changesContent`).
 */
function archivedDashboard(changes: readonly Change[], older: number, state: ChangeListState): OrcaNode {
  const { checked, total } = taskCounts(changes)
  const spent = spentTotal(changes)
  const cells: DashboardCell[] = [
    {
      cell: 'spent',
      heading: 'Spent',
      value: spent,
      ...(spent === '–' ? {} : { info: spentInfo('changes-spent-info', state) }),
    },
    { cell: 'changes', heading: 'Changes', value: `${changes.length + older}` },
    // Orange while tasks are left: the work stopped part way.
    {
      cell: 'tasks',
      heading: 'Tasks',
      value: tonedValue(countLabel(checked, total), checked < total ? 'warning' : undefined),
    },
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
    dashboard: list.kind === 'changes' ? [archivedDashboard(archive, list.older, state)] : [],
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
