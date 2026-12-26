import type { OrcaNode } from 'orca'
import { EmptyState } from 'orca'

/**
 * The Specs tab's page, for the tabs layout: a placeholder for now, as nothing reads the specs yet.
 * Nothing ends the tabs' row, and there is no dashboard.
 */
export function specsPage(): {
  end: OrcaNode
  dashboard: OrcaNode[]
  body: OrcaNode
} {
  return {
    end: null,
    dashboard: [],
    body: (
      <EmptyState
        key="specs-empty"
        icon="file-text"
        title="Nothing to show yet"
        description="Specs will show up here."
      />
    ),
  }
}
