import type { OrcaNode } from 'orca'
import { read } from 'orca'
import { changePageDashboard } from '../../dashboard'
import { changeKey, panelData } from '../../entities/change'
import type { ChangeListState } from '../../widgets/changes'
import { changePageArtifacts, changePageContent, changePageTitle } from '../../widgets/changes'
import { notFound } from './not-found'

/**
 * The page of the archived change keyed `key` (see `changeKey`), for the change layout: its title row,
 * with the change's name and a back button that calls `onBack` (see `changePageTitle`); then, pinned
 * while the change is listed, its dashboard (see `changePageDashboard`) and any artifacts it has (see
 * `changePageArtifacts`); and its content, which starts with its task groups (see
 * `changePageContent`), or a warning in its place while the last reload doesn't find the change (see
 * `notFound`).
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
  const { changes, archive } = read(panelData)
  const change = [...changes, ...archive].find((item) => changeKey(item) === key)
  return {
    title: changePageTitle({ id: 'change-page', key, change, state, onBack }),
    pinned: change
      ? [
          changePageDashboard({ id: 'change-page', change }),
          ...(change.artifacts.length > 0 ? [changePageArtifacts({ id: 'change-page', change, state })] : []),
        ]
      : [],
    body: change ? changePageContent({ id: 'change-page', change, state }) : notFound('change-page'),
  }
}
