import type { OrcaNode } from 'orca'
import { Box } from 'orca'

/** The width of a row's leading chevron or of a count's progress line: an `xs` icon button. */
export const slot = 24

/** An empty box `width` wide that keeps its width: the indent before a row's content. */
export function indent(width: number): OrcaNode {
  return <Box width={width} shrink={false} />
}
