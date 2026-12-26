import type { OrcaNode } from 'orca'
import { Badge, Box, Text } from 'orca'
import { indent, slot } from './layout'

/**
 * `text`, a truncating Text, in the room its row has left, and before it, 4px apart, `prefix` in
 * muted 12px text that keeps its width: a group's number or an archived change's date. With `tail`, a
 * box that keeps its width, that stands right after the text, 4px on: after its last letter when it is
 * short, and after its ellipsis when it is too long.
 */
export function prefixedText(
  prefix: string | undefined,
  text: OrcaNode,
  tail?: OrcaNode
): OrcaNode {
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
 * A page's title, as the panel's header draws it: `line`, its first line, beside the header's buttons, and
 * `under`, what comes under that line and them, as wide as the panel, or null for nothing.
 */
export type PageTitle = { line: OrcaNode; under: OrcaNode }

/**
 * A title on one line, in the room its row has left: `text` in `md` text, 16px and medium, one step bolder than
 * other text, shortened with an ellipsis when it is too long, and right after it, 8px on, `badge`, a neutral Badge that keeps its size, so the badge
 * follows a short title and stays in view beside a long one; none when it is ''.
 *
 * Key: `<id>-badge` for the badge's box.
 */
export function badgedTitle({
  id,
  text,
  badge,
}: {
  id: string
  text: string
  badge: string
}): OrcaNode {
  return (
    <Box grow width={0} direction="row" align="center" gap="sm">
      <Box minWidth={0}>
        <Text size="md" weight="medium" truncate>
          {text}
        </Text>
      </Box>
      {badge === '' ? null : (
        <Box key={`${id}-badge`} shrink={false}>
          <Badge>{badge}</Badge>
        </Box>
      )}
    </Box>
  )
}

/**
 * What comes under a title's line (see `PageTitle`), or under a change's row in a list, `inset` in, where the
 * title's text starts, and from there to the middle of the icon button that ends that line, half a `slot` from the
 * right edge: one paragraph of muted 12px text that wraps, with `subtitle`, a sentence on what the title
 * names, and right after it, after a dot, `description`, facts about it. Either can be '' and then doesn't show,
 * nor does the dot; with neither this is null. After a subtitle, the spaces before the dots don't break, so a dot
 * ends a line rather than starts one. With `bright`, `subtitle` is in full color, so it stands out from the facts
 * after it, which stay muted.
 *
 * Keys: `<id>-under` for the row and `<id>-description` for the paragraph's box.
 */
export function underTitle({
  id,
  inset = 0,
  subtitle = '',
  description,
  bright = false,
}: {
  id: string
  inset?: number
  subtitle?: string
  description: string
  bright?: boolean
}): OrcaNode {
  if (subtitle === '' && description === '') return null
  const facts =
    description === '' ? '' : ` · ${description}`.replaceAll(' · ', '\u00a0· ')
  return (
    <Box key={`${id}-under`} direction="row" gap="none">
      {inset === 0 ? null : indent(inset)}
      <Box key={`${id}-description`} grow width={0}>
        {bright && subtitle !== '' ? (
          <Text size="xs">
            {subtitle}
            {facts === '' ? null : (
              <Text size="xs" muted>
                {facts}
              </Text>
            )}
          </Text>
        ) : (
          <Text size="xs" muted>
            {subtitle === '' ? description : `${subtitle}${facts}`}
          </Text>
        )}
      </Box>
      {indent(slot / 2)}
    </Box>
  )
}
