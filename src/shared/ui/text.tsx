import type { OrcaNode } from 'orca'
import { Box, Text } from 'orca'
import { indent } from './layout'

/**
 * `text`, a truncating Text, in the room its row has left, and before it, 4px apart, `prefix` in
 * muted 12px text that keeps its width: a group's number or an archived change's date.
 */
export function prefixedText(prefix: string | undefined, text: OrcaNode): OrcaNode {
  const rest = (
    <Box grow width={0}>
      {text}
    </Box>
  )
  if (prefix === undefined) return rest
  return (
    <Box grow width={0} direction="row" align="center" gap="xs">
      <Box shrink={false}>
        <Text size="xs" muted>
          {prefix}
        </Text>
      </Box>
      {rest}
    </Box>
  )
}

/** A muted 12px line keyed `key`, `inset` in, as tall as a row: 4px above and below its 16px text. */
export function mutedLine(key: string, inset: number, text: string): OrcaNode {
  return (
    <Box key={key} direction="row" gap="none" paddingY="xs">
      {indent(inset)}
      <Text size="xs" muted>
        {text}
      </Text>
    </Box>
  )
}
