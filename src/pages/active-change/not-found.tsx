import type { OrcaNode } from 'orca'
import { Callout, Text } from 'orca'

/**
 * The content of an active change's page while the last reload finds the change neither among the active
 * ones nor in the archive, or couldn't read the archive: a warning that says so. The page stays, so the
 * person sees why the details went, and a later reload that finds the change again, in either, shows it.
 *
 * Key: `<id>-gone`.
 */
export function notFound(id: string): OrcaNode {
  return (
    <Callout
      key={`${id}-gone`}
      tone="warning"
      icon="warning"
      title="No longer active"
    >
      <Text size="xs">
        {
          "This change wasn't found in the last reload. It may have been archived or removed."
        }
      </Text>
    </Callout>
  )
}
