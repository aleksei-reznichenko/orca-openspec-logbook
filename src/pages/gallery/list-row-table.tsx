import type { Atom, OrcaNode } from 'orca'
import { atom, Box, EmptyState, List, ListItem, read, set, Text } from 'orca'
import type { Change } from '../../shared/openspec'

/** What a table remembers: its selected row and the rows showing details. */
export type ListRowTableState = {
  selected: Atom<string>
  details: Atom<readonly string[]>
}

/** State for one table, with nothing selected or open. Create it once, outside rendering. */
export function listRowTableState(): ListRowTableState {
  return { selected: atom(''), details: atom<readonly string[]>([]) }
}

/** Column widths in px; the name column takes the rest. */
const columns = { tasks: 40, mark: 16 }

/** Adds `key` to the list in `state` when it is missing, and removes it when it is there. */
function toggle(state: Atom<readonly string[]>, key: string) {
  const keys = read(state)
  set(
    state,
    keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key]
  )
}

/**
 * A table of changes built from pressable list rows, with no header row. Each row fills the width,
 * highlights under the pointer and takes one press, which selects it and opens or closes its details
 * under it; the selected row keeps the row's fill. A row holds Orca's list-row icon, a chevron
 * pointing right while its details are closed and down while they are open, then its name, its task
 * count and, last, its mark: a green dot when every task is done, otherwise a muted circle. The name
 * and mark are 14px, or 12px with `textSize: 'xs'`, the size of the count; rows are as tall either
 * way. Unlike Orca's Table it does not sort, select several rows or move with the keyboard.
 *
 * Each row is a one-item list of its own, so an open row's details can sit under it. Keys start with
 * `id`: `<id>-table` for the table and `<id>-<key>` for a row. With no rows it shows the panel's
 * empty state.
 */
export function listRowTable({
  id,
  rows,
  state,
  empty,
  textSize = 'sm',
}: {
  id: string
  rows: readonly Change[]
  state: ListRowTableState
  /** The empty state's description while there are no rows. */
  empty: string
  /** The size of each row's name and mark: `sm` (14px, the default) or `xs` (12px). */
  textSize?: 'sm' | 'xs'
}): OrcaNode {
  if (rows.length === 0) {
    return (
      <EmptyState
        key={`${id}-empty`}
        title="Nothing to show yet"
        description={empty}
      />
    )
  }
  const selected = read(state.selected)
  const details = read(state.details)
  return (
    <Box key={`${id}-table`} gap="none">
      {rows.flatMap((row) => {
        const detailsOpen = details.includes(row.name)
        return [
          <List key={`${id}-row-${row.name}`} label={row.name}>
            <ListItem
              key={`${id}-${row.name}`}
              icon={detailsOpen ? 'expand' : 'next'}
              current={selected === row.name}
              onPress={() => {
                set(state.selected, row.name)
                toggle(state.details, row.name)
              }}
            >
              {/* Orca sets the row's icon 2px down from the top, so its centre is 10px down; 20px
                  of content puts the text's centre there too. */}
              <Box direction="row" align="center" gap="sm" height={20}>
                <Box grow width={0}>
                  <Text size={textSize} truncate>
                    {row.name}
                  </Text>
                </Box>
                <Box width={columns.tasks} shrink={false} align="end">
                  <Text size="xs" muted>
                    {`${row.completedTasks}/${row.totalTasks}`}
                  </Text>
                </Box>
                <Box
                  width={columns.mark}
                  align="center"
                  justify="center"
                  shrink={false}
                >
                  {row.totalTasks > 0
                  && row.completedTasks === row.totalTasks ? (
                    <Text size={textSize} tone="success">
                      ●
                    </Text>
                  ) : (
                    <Text size={textSize} muted>
                      ○
                    </Text>
                  )}
                </Box>
              </Box>
            </ListItem>
          </List>,
          // An open row's details: a placeholder for now, lined up with the row's name, which starts
          // 32px in (the row's 8px padding, its 16px icon, an 8px gap).
          ...(detailsOpen
            ? [
                <Box
                  key={`${id}-${row.name}-details`}
                  direction="row"
                  gap="none"
                  paddingY="xs"
                >
                  <Box width={32} shrink={false} />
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
