import type { OrcaNode } from 'orca'
import { Box, List, ListItem, Separator, Text } from 'orca'
import { slot } from './layout'

/** A tab of a strip: the keys of its list row and of the box around it, its name, and its press. */
export type StripTab = {
  rowKey: string
  slotKey: string
  name: string
  current: boolean
  disabled?: boolean
  onPress: () => void
}

/** The room the strip keeps at its right end for `buttons` buttons: the divider, 4px from each side, then the buttons, 4px apart. */
function endWidth(buttons: number): number {
  return 4 + 1 + 4 + buttons * slot + Math.max(0, buttons - 1) * 4
}

/**
 * A strip of tabs: a pressable list row each, all on one
 * row, each as wide as its name needs plus an equal share of the room left, and its name centred in
 * it. (With equal tabs, a narrow panel would cut "Proposal" while "Tasks" has room to spare.) Once
 * the names don't fit, the longer ones are shortened first, with an ellipsis: a name no longer than
 * the average keeps its width, until that is more than an equal share of the row. The current tab's
 * row is filled, and its name is the only one that isn't muted, and is semibold, the boldest weight Orca has. Each row is a one-row list of its
 * own, 24px tall: 6px padding above and below 12px of content, the name's font size. The name keeps
 * its 16px line in a box that can't shrink, centred so it overflows the 12px evenly; a truncating
 * name left to itself would shrink to 12px and lose the bottom of its letters. That box is as wide as
 * the name but never wider than the row, so a long name still shortens.
 *
 * `end` holds the `xs` icon buttons for the strip's right end, 4px apart, each in a 24px place of its
 * own. A vertical divider, a 1px line as tall as the tabs, comes between the last tab and them, 4px
 * from each. A null button leaves its place empty, so the others keep theirs; while all of them are
 * null, there is no divider either, but their room stays empty, so the tabs keep their places when
 * the buttons come or go. A strip without tabs draws its buttons alone, at the right end, with no
 * divider.
 *
 * The panel's own tabs and a change's artifacts (see `artifactStrip`) are both drawn by it, so they
 * look the same. Keys: `key` for the strip, and each tab's own.
 */
export function tabStrip({
  key,
  tabs,
  end,
}: {
  key: string
  tabs: readonly StripTab[]
  end: readonly OrcaNode[]
}): OrcaNode {
  const averageLength =
    tabs.reduce((sum, { name }) => sum + name.length, 0) / tabs.length
  const keepsWidth = {
    shrink: false,
    maxWidth: `${Math.floor(100 / tabs.length)}%`,
  } as const
  return (
    <Box key={key} direction="row" gap="none">
      <Box grow width={0} direction="row" align="center" gap="xs">
        {tabs.map(
          ({ rowKey, slotKey, name, current, disabled = false, onPress }) => (
            <Box
              key={slotKey}
              grow
              minWidth={0}
              {...(name.length > averageLength ? {} : keepsWidth)}
            >
              <List label={name}>
                <ListItem
                  key={rowKey}
                  current={current}
                  disabled={disabled}
                  onPress={onPress}
                >
                  <Box height={12} justify="center" align="center" minWidth={0}>
                    <Box
                      height={16}
                      shrink={false}
                      justify="center"
                      minWidth={0}
                      maxWidth="100%"
                    >
                      <Text
                        size="xs"
                        muted={!current}
                        {...(current ? { weight: 'semibold' } : {})}
                        truncate
                      >
                        {name}
                      </Text>
                    </Box>
                  </Box>
                </ListItem>
              </List>
            </Box>
          )
        )}
      </Box>
      <Box
        direction="row"
        justify="end"
        gap="xs"
        width={endWidth(end.length)}
        height={slot}
        shrink={false}
      >
        {end.some(Boolean)
          ? [
              ...(tabs.length > 0
                ? [<Separator orientation="vertical" />]
                : []),
              ...end.map(
                (button) => button ?? <Box width={slot} shrink={false} />
              ),
            ]
          : []}
      </Box>
    </Box>
  )
}
