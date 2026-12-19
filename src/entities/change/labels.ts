import type { Change } from '../../shared/openspec'
import { formatDuration } from '../../shared/openspec'
import type { ChangeTime } from './time'
import { changeTime } from './time'

/**
 * A change's time in words (see `changeTime`): a busy time as `npm run timing` writes it, such as
 * "1h 13m", and a rough span marked as one, "~3d", or "<1d" under a whole day.
 */
export function changeTimeLabel(time: ChangeTime): string {
  if ('busyMs' in time) return formatDuration(time.busyMs)
  return time.days === 0 ? '<1d' : `~${time.days}d`
}

/** A change's time in words on `today` (see `changeTime` and `changeTimeLabel`), or `undefined` without one. */
export function changeTimeText(change: Change, today = new Date()): string | undefined {
  const time = changeTime(change, today)
  return time ? changeTimeLabel(time) : undefined
}

/** The start of a change's progress row: its time (see `changeTimeText`) after a label, as "Spent 1h 13m". */
export function progressStartText(change: Change, today = new Date()): string | undefined {
  const text = changeTimeText(change, today)
  return text === undefined ? undefined : `Spent ${text}`
}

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
 * archived change with tasks left, which nobody works on any more. The words are short because every
 * cell of a dashboard is as wide as the others (see `dashboard`).
 */
export function statusLabel({ archived, status }: Change): string {
  const labels: Readonly<Record<string, string>> = {
    complete: 'Done',
    'in-progress': archived ? 'Partial' : 'Ongoing',
    'no-tasks': 'No tasks',
  }
  return labels[status] ?? status
}
