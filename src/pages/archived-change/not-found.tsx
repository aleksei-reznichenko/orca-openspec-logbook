import type { OrcaNode } from 'orca'
import { Callout, Text } from 'orca'

/**
 * The content of an archived change's page while the last reload doesn't find the change among the
 * archived ones: a warning that says so. The page stays, so the person sees why the details went, and
 * a later reload that finds the change again brings them back.
 *
 * Key: `<id>-gone`.
 */
export function notFound(id: string): OrcaNode {
  return (
    <Callout key={`${id}-gone`} tone="warning" icon="warning" title="No longer in the archive">
      <Text size="xs">{"This change wasn't found in the last reload. It may have been moved or removed."}</Text>
    </Callout>
  )
}
