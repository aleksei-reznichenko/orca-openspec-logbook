import type { BoxProps, OrcaNode } from 'orca'
import { Box, Progress, Text } from 'orca'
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
      {progressLine({
        percent: progressPercent(checked, total),
        label: tasksLabel(checked, total),
        size: { width: slot },
      })}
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
 * A progress line sized by `size`, 8px tall, filled to `percent` (see `progressPercent`): above 0, Orca's
 * Progress, its white fill on a muted grey track with no border, named `label` for screen readers; at 0,
 * a plain box of muted background, darker than Progress's track, because Progress leaves a white
 * hairline at the left end of an empty track, where its hidden fill meets the rounded edge. A full line
 * stays white, as the count beside it turns: no box can draw an even, clear green this tall, as a green
 * background is only a faint tint, and green borders nested to fill the height leave uneven seams at a
 * fractional zoom.
 */
function progressLine({
  percent,
  label,
  size,
}: {
  percent: number
  label: string
  size: Pick<BoxProps, 'width' | 'grow'>
}): OrcaNode {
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
      <Progress label={label} labelHidden value={percent} />
    </Box>
  )
}

/** A line's accessible name for `checked` of `total` tasks: "<checked> of <total> tasks done". */
function tasksLabel(checked: number, total: number): string {
  return `${checked} of ${total} tasks done`
}

/**
 * An amount keyed `key` with its share of a whole, laid out as a count is (see `countBadge`): `text` in
 * muted 12px text, then, 8px on, a progress line as wide as a task's details expander filled to `share`, a
 * fraction of 1, by the rule of a count's line (see `progressPercent`), and named `label` for screen
 * readers. Without a `share`, the text alone, and the line's place left empty, so the text still ends
 * where the others do.
 */
export function shareBadge({
  key,
  text,
  share,
  label = '',
}: {
  key: string
  text: string
  share?: number
  label?: string
}): OrcaNode {
  return (
    <Box key={key} direction="row" align="center" gap="sm" shrink={false}>
      <Text size="xs" muted>
        {text}
      </Text>
      {share === undefined ? (
        <Box width={slot} shrink={false} />
      ) : (
        progressLine({ percent: progressPercent(share, 1), label, size: { width: slot } })
      )}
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
 * With `middle`, also muted 12px text, the row under the line has three parts: `start` and the count in two
 * boxes of equal share on either side, and `middle` between them at its own width, so it stands in the
 * middle of the row whatever their lengths. `start` then ends in an ellipsis when too long.
 */
export function progressRow({
  key,
  checked,
  total,
  inset,
  paddingY,
  start,
  middle,
}: {
  key: string
  checked: number
  total: number
  inset: number
  paddingY: BoxProps['paddingY']
  start?: string
  middle?: string
}): OrcaNode {
  const counted = Math.max(total, 1)
  const label = `${countLabel(checked, total)} · ${progressPercent(checked, counted)}%`
  return (
    <Box key={key} direction="row" align="center" gap="none" paddingY={paddingY}>
      {indent(inset)}
      <Box grow width={0} gap="xs">
        {progressLine({
          percent: progressPercent(checked, counted),
          label: tasksLabel(checked, counted),
          size: { width: '100%' },
        })}
        {middle === undefined ? (
          <Box direction="row" justify={start === undefined ? 'end' : 'between'} gap="sm">
            {start === undefined ? null : (
              <Text size="xs" muted>
                {start}
              </Text>
            )}
            <Text size="xs" muted>
              {label}
            </Text>
          </Box>
        ) : (
          <Box direction="row" align="center" gap="sm">
            <Box grow width={0} minWidth={0}>
              {start === undefined ? null : (
                <Text size="xs" muted truncate>
                  {start}
                </Text>
              )}
            </Box>
            <Box shrink={false}>
              <Text size="xs" muted>
                {middle}
              </Text>
            </Box>
            <Box grow width={0} minWidth={0} direction="row" justify="end">
              <Text size="xs" muted truncate>
                {label}
              </Text>
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  )
}
