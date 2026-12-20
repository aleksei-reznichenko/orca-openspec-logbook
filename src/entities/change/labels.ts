import type { Change } from '../../shared/openspec'
import { formatDuration, isCalendarDate, splitArchiveName } from '../../shared/openspec'
import type { ChangeTime } from './time'
import { changeTime } from './time'

/**
 * A change's time in words (see `changeTime`): a busy time as `pnpm run timing` writes it, such as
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

/**
 * The start of a change's progress row: its time (see `changeTimeText`) after a label, as "Spent 1h 13m".
 * An archived change's starts with the date its folder's name starts with, as `archiveDate` writes it,
 * then a dot: "Dec 17 · Spent 1h 13m", or the date alone without a time. Where its archive time falls on
 * another day (see `archiveDays`), an arrow and that day follow the date: "Dec 19 → Dec 20 · Spent 1h 13m".
 * `withTime`, as a change's page asks, adds the archive time after a comma: "Dec 19, 13:57 · Spent 1h 13m"
 * or "Dec 19 → Dec 20, 00:03 · Spent 1h 13m", and the day and time alone for a folder without a date.
 */
export function progressStartText(
  change: Change,
  { withTime = false, today = new Date() }: { withTime?: boolean; today?: Date } = {}
): string | undefined {
  const text = changeTimeText(change, today)
  const parts = [
    change.archived ? archiveDayText(archiveDays(change), withTime) : undefined,
    text === undefined ? undefined : `Spent ${text}`,
  ].filter((part) => part !== undefined)
  return parts.length === 0 ? undefined : parts.join(' · ')
}

/** Two digits, as the hours and minutes of "00:03". */
const twoDigits = (value: number): string => String(value).padStart(2, '0')

/** An archived change's days (see `archiveDays`). */
type ArchiveDays = { folder?: string; day?: string; other?: string; time?: string }

/**
 * An archived change's days: `folder`, the date its folder's name starts with, and, from its
 * `archivedAt` in local time, `time`, the hours and minutes, as "13:57", and `day`, the day, as
 * `YYYY-MM-DD`, with `other` the same day only when it isn't `folder`. The time is written without
 * a locale, so it reads the same on any machine.
 */
function archiveDays(change: Change): ArchiveDays {
  const folder = splitArchiveName(change.name).date
  const at = change.archivedAt === undefined ? Number.NaN : Date.parse(change.archivedAt)
  if (Number.isNaN(at)) return { folder }
  const local = new Date(at)
  const day = `${local.getFullYear()}-${twoDigits(local.getMonth() + 1)}-${twoDigits(local.getDate())}`
  const time = `${twoDigits(local.getHours())}:${twoDigits(local.getMinutes())}`
  return { folder, day, time, ...(day === folder ? {} : { other: day }) }
}

/**
 * An archived change's days in words, for the start of its progress row: the folder's date, then an
 * arrow and the archive time's day where it is another, then, `withTime`, a comma and the time. A
 * folder without a date gives nothing, or, `withTime`, the archive time's day and time alone.
 */
function archiveDayText({ folder, day, other, time }: ArchiveDays, withTime: boolean): string | undefined {
  const timed = withTime && day !== undefined && time !== undefined
  if (folder === undefined) return timed ? `${archiveDate(day)}, ${time}` : undefined
  const days = other === undefined ? archiveDate(folder) : `${archiveDate(folder)} → ${archiveDate(other)}`
  return timed ? `${days}, ${time}` : days
}

/**
 * The busy times of `changes` added up, as `pnpm run timing` writes one (see `formatDuration`), such as
 * "4h 26m", or "–" when none has a timing log. Only changes with a log count: the rough span in days
 * that the others show can't be added to a busy time.
 */
export function spentTotal(changes: readonly Change[]): string {
  const logged = changes.flatMap(({ busyMs }) => (busyMs === undefined ? [] : [busyMs]))
  return logged.length === 0 ? '–' : formatDuration(logged.reduce((sum, ms) => sum + ms, 0))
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
 * The month an archived change was archived in, by the date its folder's name starts with, as
 * `{ key, label }`: `key` its year and month, as "2026-01", and `label` them in words, as "Jan 2026".
 * A date that isn't a real one, such as "2026-13-01", is labeled by its year and month as they are,
 * "2026-13", and a name without a date gets `{ key: 'none', label: 'No date' }`. An active change has
 * no month.
 */
export function archiveMonth(change: Change): { key: string; label: string } | undefined {
  if (!change.archived) return undefined
  const date = splitArchiveName(change.name).date
  if (date === undefined) return { key: 'none', label: 'No date' }
  const key = date.slice(0, 7)
  if (!isCalendarDate(date)) return { key, label: key }
  const label = new Date(date).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  return { key, label }
}
