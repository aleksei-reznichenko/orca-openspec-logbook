import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { changesDashboard } from '../../dashboard'
import { archiveListState, panelData } from '../../entities/change'
import type { ChangeListState } from '../../widgets/changes'
import { changesContent, changesToggle } from '../../widgets/changes'

/**
 * The Archived tab's page, for the tabs layout: the button that expands or collapses the archived
 * changes' details (see `changesToggle`), ending the tabs' row; their dashboard (see
 * `changesDashboard`), once a read of them works; and their list, or what takes its place (see
 * `changesContent`). `onOpen` opens a change's page, and `onShowActive` shows the active changes,
 * from the button of an empty list.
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
    dashboard:
      list.kind === 'changes'
        ? [changesDashboard({ id: 'changes', changes: archive, archived: true, older: list.older })]
        : [],
    body: changesContent({
      id: 'changes',
      changes: archive,
      archived: true,
      list,
      state,
      onOpen,
      onSwitchArchive: onShowActive,
    }),
  }
}
