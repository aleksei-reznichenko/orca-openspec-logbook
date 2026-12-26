import type { OrcaNode, Tone } from 'orca'
import { Box, IconButton, Separator, Text } from 'orca'
import { indent, slot } from './layout'
import { countLabel, progressRow } from './progress'

/** The space between a cell's text and the line after it. */
const beforeLine = 8

/**
 * The space between a line and the text of the cell after it: with the 1px line, half a `slot`, so a
 * line over the middle of the chevrons that start a list's rows, half a `slot` in, has the text after
 * it over the rows' names, a `slot` in, right after those chevrons.
 */
const afterLine = slot / 2 - 1

/** The height of a cell's heading, its 12px text's line: 16px. */
const headingHeight = 16

/**
 * The least a wide cell takes of its row (see `DashboardCell.wide`): a third of the whole row, lines and
 * spaces included, which leaves it about 40% of the cells' own room among three cells, and changes nothing
 * among two, whose equal halves are wider.
 */
const wideShare = '33%'

/** The info button after a cell's heading (see `dashboard`), outlined while `on`. */
export type CellInfo = {
  key: string
  label: string
  onPress: () => void
  on?: boolean
}

/** A small text at the right end of a cell's value (see `dashboard`), in Orca's `tone`. */
export type CellAddition = { text: string; tone: Tone }

/**
 * A dashboard's cell: a heading over its value, an info button after the heading and an addition at the
 * right end of the value when it has them (see `dashboard`). A `wide` cell takes more of the row than the
 * others, for a value and an addition that need the room.
 */
export type DashboardCell = {
  cell: string
  heading: string
  value: OrcaNode
  info?: CellInfo
  addition?: CellAddition
  wide?: boolean
}

/** A cell's addition (see `CellAddition`) of `text` in `tone`, to spread into the cell: none without `text`. */
export function cellAddition(
  text: string | undefined,
  tone: Tone
): Pick<DashboardCell, 'addition'> {
  return text === undefined ? {} : { addition: { text, tone } }
}

/**
 * A cell's value in Orca's `tone`, such as warning, or `'muted'`: `text` in a 16px Text of that tone, or
 * muted, which the cell's own Text draws inline, so it still ends in an ellipsis when too long. Without
 * a tone, `text` as it is.
 */
export function tonedValue(
  text: string,
  tone: Tone | 'muted' | undefined
): OrcaNode {
  if (tone === undefined) return text
  if (tone === 'muted') {
    return (
      <Text size="md" muted>
        {text}
      </Text>
    )
  }
  return (
    <Text size="md" tone={tone}>
      {text}
    </Text>
  )
}

/**
 * A cell's count of `count` done of `of`, to spread into the cell, as a change's row counts its tasks (see
 * `countLabel`): the number alone once every one is done, else yellow, Orca's warning tone, with "+" and the
 * number left as its addition, in the same yellow.
 */
export function countCell(
  count: number,
  of: number
): Pick<DashboardCell, 'value' | 'addition'> {
  if (count === of) return { value: countLabel(count, of) }
  return {
    value: tonedValue(countLabel(count, of), 'warning'),
    addition: { text: `+${of - count}`, tone: 'warning' },
  }
}

/**
 * A dashboard, pinned above a page's scrolling content: a row of `cells` with a vertical line between
 * them, then the progress of all the tasks they count, `progress.checked` of `progress.total`. Each
 * cell is a muted 12px heading over its value in 16px text, the largest Orca has.
 *
 * The cells are equally wide: each starts from nothing and takes an equal share of the row, whatever
 * its text, so the lines between them are evenly spaced and stay still while a value such as
 * "Updated" changes. A `wide` cell takes at least a third of the whole row (see `wideShare`), and the
 * others share what is left equally; the lines still stay still, as the share doesn't follow the text.
 * A text too long for its cell ends in an ellipsis.
 *
 * A line keeps 8px from the text before it, and the text after it starts half a `slot` from it, 11px
 * past its 1px (see `afterLine`). Each cell keeps 8px of space above and below its two lines of text,
 * as much as before a line, so the lines between the cells reach past the text at both ends. The row
 * is 56px tall, the text's 40px and that space, because Orca's vertical Separator is as tall as the
 * height its row is given. Right under it comes the progress, from edge to edge whatever the `inset`:
 * the line, and the tasks and percentage under it (see
 * `progressRow`), with `progress.start` at the start under the line. An 8px space, keyed
 * `<id>-dashboard-before-progress`, sets the line apart from the cells; it stays close enough to read
 * as their sum.
 * Without `progress`, there is no line.
 *
 * A cell with `info` has, 4px after its heading, an `xs` icon button keyed `info.key` showing Orca's info
 * icon, ghost, or outlined while `info.on`, named `info.label`, which Orca also shows as its tooltip, that
 * calls `info.onPress` when pressed. The heading's line stays 16px tall, so the 24px button reaches 4px
 * into the cell's padding above and below it, and every cell's value stays on one level.
 *
 * A cell with an `addition` ends its value's line with it: `addition.text` in 12px text of its tone, keyed
 * `<id>-dashboard-addition-<cell>`, at the right end of the cell, 4px or more after the value, on the
 * value's baseline. Orca's rows line up their items' bottoms, not their baselines, so the 12px text is drawn
 * inside a 16px Text of the same tone: its line is the value's, 24px tall with the baseline at the same
 * height, and the two baselines meet whatever the font. The value keeps its width, and the addition ends in
 * an ellipsis first when the cell is too narrow for both.
 *
 * With `inset`, the left offset, the row of cells starts `inset` px in, and its first cell has a line
 * before it as the others do, so that line can stand over a column of what comes below, such as the
 * chevrons that start a list's rows. The progress under them still starts at the left edge. Without
 * `inset`, the cells start at the left edge too, with no line before the first one.
 *
 * The page's tabs are right above or below the dashboard, as `tabs` says. On that side, 8px of space
 * come on top of the panel's 8px gap, so that the two stand apart.
 *
 * Keys: `<id>-dashboard` for the dashboard, `<id>-dashboard-cells` for the row of cells, with its
 * indent, `<id>-dashboard-<cell>` for each cell, `<id>-dashboard-line-<cell>` for the line before it,
 * `<id>-dashboard-before-line-<cell>` and `<id>-dashboard-after-line-<cell>` for the spaces around that
 * line, `<id>-dashboard-before-progress` for the space above the progress, and `progress.key` for the
 * progress.
 */
export function dashboard({
  id,
  cells,
  progress,
  tabs,
  inset,
}: {
  id: string
  cells: readonly DashboardCell[]
  progress: {
    key: string
    checked: number
    total: number
    start?: string
    middle?: string
  } | null
  tabs: 'above' | 'below'
  inset?: number
}): OrcaNode {
  const space = <Box height={8} shrink={false} />
  const spacer = (name: string, width: number) => (
    <Box key={`${id}-dashboard-${name}`} width={width} shrink={false} />
  )
  return (
    <Box key={`${id}-dashboard`} gap="none">
      {tabs === 'above' ? space : null}
      <Box key={`${id}-dashboard-cells`} direction="row" gap="none">
        {inset === undefined ? null : indent(inset)}
        <Box grow width={0} direction="row" gap="none" height={56}>
          {cells.flatMap(
            ({ cell, heading, value, info, addition, wide }, index) => [
              ...(index > 0 ? [spacer(`before-line-${cell}`, beforeLine)] : []),
              ...(index > 0 || inset !== undefined
                ? [
                    <Separator
                      key={`${id}-dashboard-line-${cell}`}
                      orientation="vertical"
                    />,
                    spacer(`after-line-${cell}`, afterLine),
                  ]
                : []),
              <Box
                key={`${id}-dashboard-${cell}`}
                grow
                width={0}
                minWidth={wide ? wideShare : 0}
                paddingY="sm"
                gap="none"
              >
                {info === undefined ? (
                  <Text size="xs" muted truncate>
                    {heading}
                  </Text>
                ) : (
                  <Box
                    direction="row"
                    align="center"
                    gap="xs"
                    height={headingHeight}
                  >
                    <Text size="xs" muted truncate>
                      {heading}
                    </Text>
                    <Box shrink={false}>
                      <IconButton
                        key={info.key}
                        icon="info"
                        label={info.label}
                        size="xs"
                        variant={info.on ? 'outline' : 'ghost'}
                        onPress={info.onPress}
                      />
                    </Box>
                  </Box>
                )}
                {addition === undefined ? (
                  <Text size="md" truncate>
                    {value}
                  </Text>
                ) : (
                  <Box direction="row" align="end" gap="xs">
                    <Box shrink={false}>
                      <Text size="md" truncate>
                        {value}
                      </Text>
                    </Box>
                    <Box
                      key={`${id}-dashboard-addition-${cell}`}
                      grow
                      width={0}
                      minWidth={0}
                      direction="row"
                      justify="end"
                    >
                      <Text size="md" tone={addition.tone} truncate>
                        <Text size="xs" tone={addition.tone}>
                          {addition.text}
                        </Text>
                      </Text>
                    </Box>
                  </Box>
                )}
              </Box>,
            ]
          )}
        </Box>
      </Box>
      {progress ? (
        <Box
          key={`${id}-dashboard-before-progress`}
          height={8}
          shrink={false}
        />
      ) : null}
      {progress ? progressRow(progress) : null}
      {tabs === 'below' ? space : null}
    </Box>
  )
}
