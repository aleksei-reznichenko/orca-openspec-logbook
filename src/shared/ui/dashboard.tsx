import type { OrcaNode } from 'orca'
import { Box, Separator, Text } from 'orca'
import { progressRow } from './progress'

/** A dashboard's cell: a heading over its value, and how it is sized (see `dashboard`). */
export type DashboardCell = { cell: string; heading: string; value: OrcaNode; width?: number; shrink?: boolean }

/**
 * A dashboard, pinned above a page's scrolling content: a row of `cells` with a vertical line between
 * them, then the progress of all the tasks they count, `progress.checked` of `progress.total`. Each
 * cell is a muted 12px heading over its value in 16px text, the largest Orca has.
 *
 * Each cell is as wide as its text, plus an equal share of the room left: in equal cells, a narrow
 * panel would cut the longer ones. "Updated" is sized from 66px instead, room for "59m ago": it
 * counts every second of the first minute, and the lines would move with it. When
 * there is too little room even so, the cells with `shrink` false keep theirs, as a number cut short
 * says nothing. The other cells give some up, and their texts end in an ellipsis.
 *
 * The row is 40px tall, as its two lines are, because Orca's vertical Separator is as tall as the
 * height its row is given. Right under it comes the progress, from edge to edge: the line and the
 * percentage the list shows under a change's artifacts (see `progressRow`). Its row leaves 4px above
 * the line. With a gap of 8px as well, the line would be as far from the cells as from a list below.
 * With no tasks at all, the line is empty and the percentage reads a muted "0%", as 0 of 0 would
 * otherwise count as full. Without `progress`, there is no line.
 *
 * The page's tabs are right above or below the dashboard, as `tabs` says. On that side, 8px of space
 * come on top of the panel's 8px gap, so that the two stand apart.
 *
 * Keys: `<id>-dashboard` for the dashboard, `<id>-dashboard-<cell>` for each cell,
 * `<id>-dashboard-line-<cell>` for the line before it and `progress.key` for the progress.
 */
export function dashboard({
  id,
  cells,
  progress,
  tabs,
}: {
  id: string
  cells: readonly DashboardCell[]
  progress: { key: string; checked: number; total: number } | null
  tabs: 'above' | 'below'
}): OrcaNode {
  const space = <Box height={8} shrink={false} />
  return (
    <Box key={`${id}-dashboard`} gap="none">
      {tabs === 'above' ? space : null}
      <Box direction="row" gap="sm" height={40}>
        {cells.flatMap(({ cell, heading, value, width, shrink }, index) => [
          ...(index > 0 ? [<Separator key={`${id}-dashboard-line-${cell}`} orientation="vertical" />] : []),
          <Box key={`${id}-dashboard-${cell}`} grow shrink={shrink} width={width} minWidth={0} gap="none">
            <Text size="xs" muted truncate>
              {heading}
            </Text>
            <Text size="md" truncate>
              {value}
            </Text>
          </Box>,
        ])}
      </Box>
      {progress ? progressRow({ ...progress, total: Math.max(progress.total, 1), inset: 0, paddingY: 'none' }) : null}
      {tabs === 'below' ? space : null}
    </Box>
  )
}
