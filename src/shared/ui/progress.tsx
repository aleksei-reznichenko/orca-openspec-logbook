import type { BoxProps, OrcaNode } from 'orca'
import { Box, IconButton, Progress, Text } from 'orca'
import { indent, slot } from './layout'

/**
 * The height of an empty progress line: 8px, as tall as Orca's Progress, which draws the others,
 * and about the size of the circle a count's line took the place of.
 */
const progressHeight = 8

/**
 * The 12px text of a count of `checked` of `total` tasks (see `countLabel`): green, Orca's success tone,
 * once every task is checked, so a finished change or group stands out from the rest; orange, its
 * warning tone, while some are checked and some left, as work under way or stopped part way; and
 * before any is checked only the total, muted, as "4" for none of 4: nothing is under way yet, and the
 * empty line beside it says so.
 */
function countText(checked: number, total: number): OrcaNode {
  if (checked === total) {
    return (
      <Text size="xs" tone="success">
        {`${total}`}
      </Text>
    )
  }
  if (checked === 0) {
    return (
      <Text size="xs" muted>
        {`${total}`}
      </Text>
    )
  }
  return (
    <Text size="xs" tone="warning">
      {countLabel(checked, total)}
    </Text>
  )
}

/** A count in words: `<checked>/<total>`, or only `<total>` when the two are equal (16/16 shows "16"). */
export function countLabel(checked: number, total: number): string {
  return checked === total ? `${total}` : `${checked}/${total}`
}

/**
 * A count keyed `key` of `checked` of `total` tasks, as 12px text: green once all are checked, orange
 * while some are, and only the total, muted, before any is (see `countText`). Then, 8px on, a small
 * progress line as wide as a task's details expander and ending at the right edge as the expanders
 * do, so every count's text ends at the same place and its line spans the expanders' column. No border
 * or fill. A change without tasks shows no count at all.
 */
export function countBadge({ key, checked, total }: { key: string; checked: number; total: number }): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="sm" shrink={false}>
      {countText(checked, total)}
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

/** The info button after a progress row's start (see `progressRow`), outlined while `on`. */
export type ProgressInfo = { key: string; label: string; onPress: () => void; on?: boolean }

/** A progress row's start, in muted 12px text, before its info button when it has one (see `progressRow`). */
function startNode(start: string, info: ProgressInfo | undefined): OrcaNode {
  const text = (
    <Text size="xs" muted>
      {start}
    </Text>
  )
  if (info === undefined) return text
  return (
    <Box direction="row" align="center" gap="xs">
      {text}
      <IconButton
        key={info.key}
        icon="info"
        label={info.label}
        size="xs"
        variant={info.on ? 'outline' : 'ghost'}
        onPress={info.onPress}
      />
    </Box>
  )
}

/**
 * A full-width progress row keyed `key`, `inset` in, with `paddingY` above and below: a progress
 * line (see `progressLine`) across the row, then, 4px under it, `start`, when given, at the left end,
 * and, ending at the right edge, the tasks and the share of them that are checked, as "3/16 · 18%",
 * or "16 · 100%" once all are (see `countLabel` and `progressPercent`). Both are muted 12px text,
 * also once every task is checked: unlike a count, the row doesn't turn green. With no tasks, the
 * line is empty and the count reads "0 · 0%", as 0 of 0 would otherwise count as full.
 *
 * With `info` and `start`, `start` is followed, 4px on, by an `xs` icon button keyed `info.key`, ghost,
 * or outlined while `info.on`,
 * showing Orca's info icon, named `info.label`, which Orca also shows as its tooltip, that calls
 * `info.onPress` when pressed. That costs the row 2 more layout nodes: the button and its box with
 * the text.
 */
export function progressRow({
  key,
  checked,
  total,
  inset,
  paddingY,
  start,
  info,
}: {
  key: string
  checked: number
  total: number
  inset: number
  paddingY: BoxProps['paddingY']
  start?: string
  info?: ProgressInfo
}): OrcaNode {
  const counted = Math.max(total, 1)
  const label = `${countLabel(checked, total)} · ${progressPercent(checked, counted)}%`
  return (
    <Box key={key} direction="row" align="center" gap="none" paddingY={paddingY}>
      {indent(inset)}
      <Box grow width={0} gap="xs">
        {progressLine(checked, counted, { width: '100%' })}
        <Box direction="row" justify={start === undefined ? 'end' : 'between'} gap="sm">
          {start === undefined ? null : startNode(start, info)}
          <Text size="xs" muted>
            {label}
          </Text>
        </Box>
      </Box>
    </Box>
  )
}
