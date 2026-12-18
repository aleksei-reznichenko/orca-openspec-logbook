import type { Change } from '../../shared/openspec'

/**
 * An archive date as Orca writes its own: "2026-12-17" as "Dec 17", with the year when it isn't the
 * current one, as in "Dec 17, 2025". "Unknown" without a date, and a folder's date that isn't a real
 * one, such as "2026-13-01", as it is.
 */
export function archiveDate(date: string | undefined): string {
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
export function statusLabel({ archived, status }: Change): string {
  const labels: Readonly<Record<string, string>> = {
    complete: 'Done',
    'in-progress': archived ? 'Partial' : 'Ongoing',
    'no-tasks': 'No tasks',
  }
  return labels[status] ?? status
}
