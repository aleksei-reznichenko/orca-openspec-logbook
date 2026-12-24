import type { OrcaNode } from 'orca'
import { Badge, Box, Text } from 'orca'
import { indent } from './layout'

/**
 * `text`, a truncating Text, in the room its row has left, and before it, 4px apart, `prefix` in
 * muted 12px text that keeps its width: a group's number or an archived change's date. With `tail`, a
 * box that keeps its width, that stands right after the text, 4px on: after its last letter when it is
 * short, and after its ellipsis when it is too long.
 */
export function prefixedText(prefix: string | undefined, text: OrcaNode, tail?: OrcaNode): OrcaNode {
  const rest = tail ? (
    <Box grow width={0} direction="row" align="center" gap="xs">
      {[<Box minWidth={0}>{text}</Box>, tail]}
    </Box>
  ) : (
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

/**
 * A page's title on one line, in the room its row has left: `text` in `md` text, 16px, shortened with
 * an ellipsis when it is too long, and right after it, 8px on, `badge`, a neutral Badge that keeps its
 * size, so the badge follows a short title and stays in view beside a long one; none when it is ''.
 * Right under that line, with no gap, `description`, facts about what the title names, in muted 12px
 * text that wraps; none when it is ''.
 *
 * Keys: `<id>-badge` for the badge's box, `<id>-description` for the description's.
 */
export function badgedTitle({
  id,
  text,
  badge,
  description,
}: {
  id: string
  text: string
  badge: string
  description: string
}): OrcaNode {
  return (
    <Box grow width={0} direction="column" gap="none">
      <Box direction="row" align="center" gap="sm">
        <Box minWidth={0}>
          <Text size="md" truncate>
            {text}
          </Text>
        </Box>
        {badge === '' ? null : (
          <Box key={`${id}-badge`} shrink={false}>
            <Badge>{badge}</Badge>
          </Box>
        )}
      </Box>
      {description === '' ? null : (
        <Box key={`${id}-description`}>
          <Text size="xs" muted>
            {description}
          </Text>
        </Box>
      )}
    </Box>
  )
}
