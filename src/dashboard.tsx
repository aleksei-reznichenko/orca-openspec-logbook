import { Box, RelativeTime, Separator, Text } from 'orca'
import type { OrcaNode } from 'orca'
import { countLabel, currentGroup, progressRow } from './change-list'
import { changeKey, splitArchiveName } from './changes'
import type { Change } from './changes'

/** A dashboard's cell: a heading over its value, and how it is sized (see `dashboard`). */
type Cell = { cell: string; heading: string; value: OrcaNode; width?: number; shrink?: boolean }

/**
 * A dashboard, pinned above a page's scrolling content: a row of `cells` with a vertical line between
 * them, then the `progress` of all the tasks they count. Each cell is a muted 12px heading over its
 * value in 16px text, the largest Orca has.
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
 *
 * The page's tabs are right above or below the dashboard, as `tabs` says. On that side, 8px of space
 * come on top of the panel's 8px gap, so that the two stand apart.
 *
 * Keys: `<id>-dashboard` for the dashboard, `<id>-dashboard-<cell>` for each cell and
 * `<id>-dashboard-line-<cell>` for the line before it.
 */
function dashboard(id: string, cells: readonly Cell[], progress: OrcaNode | null, tabs: 'above' | 'below'): OrcaNode {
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
          </Box>
        ])}
      </Box>
      {progress}
      {tabs === 'below' ? space : null}
    </Box>
  )
}

/**
 * An archive date as Orca writes its own: "2026-12-17" as "Dec 17", with the year when it isn't the
 * current one, as in "Dec 17, 2025". "Unknown" without a date, and a folder's date that isn't a real
 * one, such as "2026-13-01", as it is.
 */
function archiveDate(date: string | undefined): string {
  if (!date) return 'Unknown'
  const day = new Date(date)
  if (Number.isNaN(day.getTime())) return date
  const year = day.getUTCFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year, timeZone: 'UTC' })
}

/**
 * A change's status in words, by the CLI's: "Done", "Ongoing" or "No tasks", and "Partial" for an
 * archived change with tasks left, which nobody works on any more. The words are short because the
 * status cell is among those that give way in a narrow panel (see `dashboard`).
 */
function statusLabel({ archived, status }: Change): string {
  const labels: Readonly<Record<string, string>> = {
    complete: 'Done',
    'in-progress': archived ? 'Partial' : 'Ongoing',
    'no-tasks': 'No tasks'
  }
  return labels[status] ?? status
}

/**
 * The dashboard of a change's page (see `dashboard`):
 * - "Updated": how long ago an active change's files last changed. Orca's RelativeTime keeps it
 *   current, and shows the exact time as its tooltip;
 * - "Archived", in its place: the date an archived change's folder name starts with (see
 *   `archiveDate`);
 * - "Tasks": their number, as the change's row in the list counts them (see `countLabel`);
 * - "Status": "Done", "No tasks" or, with tasks left, "Ongoing", and "Partial" once archived (see
 *   `statusLabel`);
 * - "Next": the number of an active change's first unchecked task, while it has one.
 *
 * Its progress, keyed `<id>-progress-<change>` after the change's key (see `changeKey`), is the
 * change's. A change without tasks shows none.
 */
export function changePageDashboard({ id, change }: { id: string; change: Change }): OrcaNode {
  const { completedTasks: checked, totalTasks: total } = change
  const next = change.archived ? undefined : currentGroup(change)?.tasks.find((task) => !task.done)
  const cells: Cell[] = [
    change.archived
      ? { cell: 'archived', heading: 'Archived', value: archiveDate(splitArchiveName(change.name).date) }
      : { cell: 'updated', heading: 'Updated', value: <RelativeTime at={Date.parse(change.lastModified)} />, width: 66 },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total), shrink: false },
    { cell: 'status', heading: 'Status', value: statusLabel(change) },
    ...(next ? [{ cell: 'next', heading: 'Next', value: next.id, shrink: false }] : [])
  ]
  const progress =
    total > 0 ? progressRow(`${id}-progress-${changeKey(change)}`, checked, total, { inset: 0, paddingY: 'none' }) : null
  return dashboard(id, cells, progress, 'below')
}

/**
 * The dashboard of a list of changes (see `dashboard`), under the tabs that switch the lists. For the
 * active ones:
 * - "Updated": how long ago the files of any of them last changed, as on a change's page;
 * - "Changes": their number;
 * - "Done": the number of those with every task checked, which can be archived;
 * - "Tasks": the number of all their tasks, as a change's row counts its own (see `countLabel`).
 *
 * For the archived ones, with `archived`:
 * - "Last archived": the newest date their folders' names start with (see `archiveDate`);
 * - "Changes": their number, with the `older` ones the worker left out of the list;
 * - "Tasks": the number of the listed ones' tasks.
 *
 * Its progress, keyed `<id>-dashboard-progress`, is that of all those tasks. An empty list shows a
 * dash for the time or the date, and no tasks at all show an empty line and "0%".
 */
export function changesDashboard({
  id,
  changes,
  archived,
  older
}: {
  id: string
  changes: readonly Change[]
  archived: boolean
  older: number
}): OrcaNode {
  const sum = (count: (change: Change) => number) => changes.reduce((total, change) => total + count(change), 0)
  const checked = sum((change) => change.completedTasks)
  const total = sum((change) => change.totalTasks)
  const complete = changes.filter(({ status }) => status === 'complete')
  const dates = changes.flatMap(({ name }) => splitArchiveName(name).date ?? []).sort()
  const updated = changes.map(({ lastModified }) => Date.parse(lastModified))
  const none = changes.length === 0 ? '–' : undefined
  const cells: Cell[] = [
    archived
      ? { cell: 'archived', heading: 'Last archived', value: none ?? archiveDate(dates[dates.length - 1]) }
      : { cell: 'updated', heading: 'Updated', value: none ?? <RelativeTime at={Math.max(...updated)} />, width: 66 },
    { cell: 'changes', heading: 'Changes', value: `${changes.length + older}`, shrink: false },
    ...(archived ? [] : [{ cell: 'done', heading: 'Done', value: `${complete.length}`, shrink: false }]),
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total), shrink: false }
  ]
  // 0 of 0 counts as full, so no tasks go in as 0 of 1.
  const progress = progressRow(`${id}-dashboard-progress`, checked, Math.max(total, 1), { inset: 0, paddingY: 'none' })
  return dashboard(id, cells, progress, 'above')
}
