import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { changesDashboard } from '../../dashboard'
import { activeListState, panelData } from '../../entities/change'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle } from '../../widgets/changes'

/**
 * The Active tab's page, for the tabs layout: the button that expands or collapses the active
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard (see
 * `changesDashboard`), once a read of them works; and their list, or what takes its place (see
 * `changesContent`). `onOpen` opens a change's page, and `onShowArchived` shows the archived changes,
 * from the button of an empty list.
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
    dashboard:
      list.kind === 'changes'
        ? [changesDashboard({ id: 'changes', changes: changes, archived: false, older: list.older })]
        : [],
    body: changesContent({
      id: 'changes',
      changes: changes,
      archived: false,
      list,
      state,
      onOpen,
      onSwitchArchive: onShowArchived,
    }),
  }
}
