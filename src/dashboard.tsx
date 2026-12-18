import type { OrcaNode } from 'orca'
import { RelativeTime } from 'orca'
import { currentGroup } from './change-list'
import type { Change } from './changes'
import { changeKey, splitArchiveName } from './changes'
import type { DashboardCell } from './components/dashboard'
import { dashboard } from './components/dashboard'
import { countLabel } from './components/progress'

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
    'no-tasks': 'No tasks',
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
  const cells: DashboardCell[] = [
    change.archived
      ? { cell: 'archived', heading: 'Archived', value: archiveDate(splitArchiveName(change.name).date) }
      : {
          cell: 'updated',
          heading: 'Updated',
          value: <RelativeTime at={Date.parse(change.lastModified)} />,
          width: 66,
        },
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total), shrink: false },
    { cell: 'status', heading: 'Status', value: statusLabel(change) },
    ...(next ? [{ cell: 'next', heading: 'Next', value: next.id, shrink: false }] : []),
  ]
  const progress = total > 0 ? { key: `${id}-progress-${changeKey(change)}`, checked, total } : null
  return dashboard({ id, cells, progress, tabs: 'below' })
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
  older,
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
  const cells: DashboardCell[] = [
    archived
      ? { cell: 'archived', heading: 'Last archived', value: none ?? archiveDate(dates[dates.length - 1]) }
      : { cell: 'updated', heading: 'Updated', value: none ?? <RelativeTime at={Math.max(...updated)} />, width: 66 },
    { cell: 'changes', heading: 'Changes', value: `${changes.length + older}`, shrink: false },
    ...(archived ? [] : [{ cell: 'done', heading: 'Done', value: `${complete.length}`, shrink: false }]),
    { cell: 'tasks', heading: 'Tasks', value: countLabel(checked, total), shrink: false },
  ]
  return dashboard({ id, cells, progress: { key: `${id}-dashboard-progress`, checked, total }, tabs: 'above' })
}
