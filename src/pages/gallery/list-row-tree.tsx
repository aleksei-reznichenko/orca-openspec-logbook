import type { Atom, OrcaNode } from 'orca'
import {
  atom,
  Box,
  EmptyState,
  IconButton,
  List,
  ListItem,
  read,
  set,
  Text,
} from 'orca'

/** One row of a list-row tree: a folder when it has children, otherwise a leaf. */
export type ListRowTreeItem = {
  key: string
  label: string
  children?: readonly ListRowTreeItem[]
  /** Shown muted at the right end of the row, such as a task count ("3/8"). */
  count?: string
  /** A leaf's mark: a green dot when true, a muted circle when false, nothing when left out. */
  done?: boolean
}

/** What a tree remembers: its open folders, its selected leaf and the leaves showing details. */
export type ListRowTreeState = {
  open: Atom<readonly string[]>
  selected: Atom<string>
  details: Atom<readonly string[]>
}

/** State for one tree, with `open` folders open at first. Create it once, outside rendering. */
export function listRowTreeState(
  open: readonly string[] = []
): ListRowTreeState {
  return {
    open: atom(open),
    selected: atom(''),
    details: atom<readonly string[]>([]),
  }
}

/** The items on screen, depth first, each with its level (1 at the top). */
function visibleItems(
  items: readonly ListRowTreeItem[],
  open: readonly string[],
  level = 1
): { item: ListRowTreeItem; level: number }[] {
  return items.flatMap((item) => [
    { item, level },
    ...(item.children && open.includes(item.key)
      ? visibleItems(item.children, open, level + 1)
      : []),
  ])
}

/** Adds `key` to the list in `state` when it is missing, and removes it when it is there. */
function toggle(state: Atom<readonly string[]>, key: string) {
  const keys = read(state)
  set(
    state,
    keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key]
  )
}

/**
 * A tree of pressable list rows. Each row fills the width, highlights under the pointer and takes
 * the press: a folder's row opens or closes it, a leaf's row selects it, and the selected leaf keeps
 * the row's fill. Orca refuses a control inside a pressable list row, so a folder's chevron is the
 * row's own icon (Orca's 16px chevron) and a leaf's mark is text. A leaf's details expander is a
 * control, so it sits outside the row at the right, and each row is a one-item list of its own.
 *
 * Keys start with `id`, so two trees can share a panel: `<id>-item-<key>` for a row and
 * `<id>-details-<key>` for a leaf's expander. With no items it shows the panel's empty state.
 */
export function listRowTree({
  id,
  items,
  state,
  empty,
}: {
  id: string
  items: readonly ListRowTreeItem[]
  state: ListRowTreeState
  /** The empty state's description while there are no items. */
  empty: string
}): OrcaNode {
  if (items.length === 0) {
    return (
      <EmptyState
        key={`${id}-empty`}
        title="Nothing to show yet"
        description={empty}
      />
    )
  }
  const open = read(state.open)
  const selected = read(state.selected)
  const details = read(state.details)
  return (
    <Box key={`${id}-tree`} gap="none">
      {visibleItems(items, open).flatMap(({ item, level }) => {
        const folder = item.children !== undefined
        const expanded = open.includes(item.key)
        const detailsOpen = !folder && details.includes(item.key)
        return [
          // Each level indents 12px, as Orca's Tree does. Every row is 32px, as tall as Orca's own
          // list rows: 6px padding above and below 20px of content.
          <Box
            key={`${id}-${item.key}`}
            direction="row"
            align="center"
            gap="none"
          >
            {level > 1 ? <Box width={(level - 1) * 12} shrink={false} /> : null}
            <Box grow width={0}>
              <List label={item.label}>
                <ListItem
                  key={`${id}-item-${item.key}`}
                  // Orca draws the icon 16px wide with an 8px gap before the content.
                  icon={folder ? (expanded ? 'expand' : 'next') : undefined}
                  current={!folder && selected === item.key}
                  onPress={() =>
                    folder
                      ? toggle(state.open, item.key)
                      : set(state.selected, item.key)
                  }
                >
                  {/* Orca sets the row's icon 2px down, so its centre is 10px from the top: it is
                      placed for a 14px title on a 20px line, which is what the name and the mark
                      are. Counts stay 12px, centred on the same line. The fixed 20px keeps every
                      row 32px. */}
                  <Box direction="row" align="center" gap="sm" height={20}>
                    {/* A leaf's mark is 14px like the name, in a 16px slot like a folder's icon,
                        then a 4px gap; the slot stays when there is no mark, so names line up.
                        The name keeps 8px from the count. One level's 12px indent puts a child's
                        mark under its parent's name. */}
                    <Box grow width={0} direction="row" align="center" gap="xs">
                      {folder ? null : (
                        <Box
                          width={16}
                          align="center"
                          justify="center"
                          shrink={false}
                        >
                          {item.done === true ? (
                            <Text size="sm" tone="success">
                              ●
                            </Text>
                          ) : item.done === false ? (
                            <Text size="sm" muted>
                              ○
                            </Text>
                          ) : null}
                        </Box>
                      )}
                      <Box grow width={0}>
                        <Text size="sm" truncate>
                          {item.label}
                        </Text>
                      </Box>
                    </Box>
                    {/* The row's own 8px padding already sets the count in from the edge. */}
                    {item.count ? (
                      <Box shrink={false}>
                        <Text size="xs" muted>
                          {item.count}
                        </Text>
                      </Box>
                    ) : null}
                  </Box>
                </ListItem>
              </List>
            </Box>
            {/* A leaf's details expander, outside the row. A folder leaves the slot empty, so every
                row ends at the same place. */}
            {folder ? (
              <Box width={24} shrink={false} />
            ) : (
              <IconButton
                key={`${id}-details-${item.key}`}
                icon={detailsOpen ? 'collapse' : 'expand'}
                label={`${detailsOpen ? 'Hide' : 'Show'} details for ${item.label}`}
                size="xs"
                variant="ghost"
                onPress={() => toggle(state.details, item.key)}
              />
            )}
          </Box>,
          // An open leaf's details: a placeholder for now, lined up with the leaf's name, which
          // starts 28px into its row (8px padding, the 16px mark slot, a 4px gap).
          ...(detailsOpen
            ? [
                <Box
                  key={`${id}-${item.key}-details`}
                  direction="row"
                  gap="none"
                  paddingY="xs"
                >
                  <Box width={(level - 1) * 12 + 28} shrink={false} />
                  <Text size="xs" muted>
                    Details will show up here.
                  </Text>
                </Box>,
              ]
            : []),
        ]
      })}
    </Box>
  )
}
