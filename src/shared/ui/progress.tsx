import type { BoxProps, OrcaNode } from 'orca'
import { Box, Progress, Text } from 'orca'
import { indent, slot } from './layout'

/**
 * The height of an empty progress line: 8px, as tall as Orca's Progress, which draws the others,
 * and about the size of the circle a count's line took the place of.
 */
const progressHeight = 8

/**
 * The 12px text of a count or of a progress row's percentage: muted until every task is checked, then
 * green, Orca's success tone, so a finished change or group stands out from the rest.
 */
function countText(text: string, done: boolean): OrcaNode {
  return done ? (
    <Text size="xs" tone="success">
      {text}
    </Text>
  ) : (
    <Text size="xs" muted>
      {text}
    </Text>
  )
}

/** A count in words: `<checked>/<total>`, or only `<total>` when the two are equal (16/16 shows "16"). */
export function countLabel(checked: number, total: number): string {
  return checked === total ? `${total}` : `${checked}/${total}`
}

/**
 * A count keyed `key` (see `countLabel`): 12px text, muted until every task is checked and then green, then,
 * 8px on, a small progress line as wide as a task's details expander and ending at the right edge
 * as the expanders do, so every count's text ends at the same place and its line spans the
 * expanders' column. In the list, whose rows end with an open button, every line ends 2px before
 * that button's column instead (see `openGap`). No border or fill. A change without tasks shows no
 * count at all.
 */
export function countBadge(key: string, checked: number, total: number): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="sm" shrink={false}>
      {countText(countLabel(checked, total), checked === total)}
      {progressLine(checked, total, { width: slot })}
    </Box>
  )
}

/**
 * How much of a progress line `checked` of `total` fills, in whole percent. Only an empty count
 * shows 0 and only a full one 100, so a line never looks finished, or untouched, while its count
 * says otherwise.
 */
export function progressPercent(checked: number, total: number): number {
  if (checked >= total) return 100
  if (checked <= 0) return 0
  return Math.min(99, Math.max(1, Math.round((checked / total) * 100)))
}

/**
 * A progress line sized by `size`, 8px tall: once any task is checked, Orca's Progress, its white
 * fill on a muted grey track with no border, named "<checked> of <total> tasks done" for screen
 * readers; before then, a plain box of muted background, darker than Progress's track, because
 * Progress leaves a white hairline at the left end of an empty track, where its hidden fill meets
 * the rounded edge. A full line stays white, as the count beside it turns: no box can draw an
 * even, clear green this tall, as a green background is only a faint tint, and green borders
 * nested to fill the height leave uneven seams at a fractional zoom.
 */
function progressLine(checked: number, total: number, size: Pick<BoxProps, 'width' | 'grow'>): OrcaNode {
  const percent = progressPercent(checked, total)
  if (percent === 0) {
    return (
      <Box
        grow={size.grow}
        width={size.width}
        height={progressHeight}
        shrink={false}
        radius="full"
        background="muted"
      />
    )
  }
  return (
    <Box grow={size.grow} width={size.width} shrink={false}>
      <Progress label={`${checked} of ${total} tasks done`} labelHidden value={percent} />
    </Box>
  )
}

/**
 * A full-width progress row keyed `key`, `inset` in, with `paddingY` above and below: a progress
 * line (see `progressLine`) taking the rest of the row, then, 8px on, the same gap as in a count,
 * the share of the tasks that are checked, as "18%" (see `progressPercent`), in a count's text (see
 * `countText`), that keeps its width and ends at the right edge. The number of tasks is left to the
 * change's row in the list, and to the dashboard on its page.
 */
export function progressRow({
  key,
  checked,
  total,
  inset,
  paddingY,
}: {
  key: string
  checked: number
  total: number
  inset: number
  paddingY: BoxProps['paddingY']
}): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="none" paddingY={paddingY}>
      {indent(inset)}
      <Box grow width={0} direction="row" align="center" gap="sm">
        {progressLine(checked, total, { grow: true, width: 0 })}
        <Box shrink={false}>{countText(`${progressPercent(checked, total)}%`, checked === total)}</Box>
      </Box>
    </Box>
  )
}
