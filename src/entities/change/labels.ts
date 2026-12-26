import type { Change } from '../../shared/openspec'
import {
  costText,
  isCalendarDate,
  minuteDuration,
  splitArchiveName,
} from '../../shared/openspec'
import type { RowAmount } from './memory'
import type { ChangeTime } from './time'
import { changeTime, localDate } from './time'

/**
 * A change's time in words (see `changeTime`): a busy time in whole minutes, as the panel writes every
 * one (see `minuteDuration`), such as "8m" or "1h 13m", and a rough span marked as one, "~3d", or "<1d"
 * under a whole day.
 */
export function changeTimeLabel(time: ChangeTime): string {
  if ('busyMs' in time) return minuteDuration(time.busyMs)
  return time.days === 0 ? '<1d' : `~${time.days}d`
}

/** A change's time in words on `today` (see `changeTime` and `changeTimeLabel`), or `undefined` without one. */
export function changeTimeText(
  change: Change,
  today = new Date()
): string | undefined {
  const time = changeTime(change, today)
  return time ? changeTimeLabel(time) : undefined
}

/** Two digits, as the hours and minutes of "00:03". */
const twoDigits = (value: number): string => String(value).padStart(2, '0')

/** An archived change's days (see `archiveDays`). */
type ArchiveDays = {
  folder?: string
  day?: string
  other?: string
  time?: string
}

/**
 * An archived change's days: `folder`, the date its folder's name starts with, and, from its
 * `archivedAt` in local time, `time`, the hours and minutes, as "13:57", and `day`, the day, as
 * `YYYY-MM-DD`, with `other` the same day only when it isn't `folder`. The time is written without
 * a locale, so it reads the same on any machine.
 */
function archiveDays(change: Change): ArchiveDays {
  const folder = splitArchiveName(change.name).date
  const at =
    change.archivedAt === undefined ? Number.NaN : Date.parse(change.archivedAt)
  if (Number.isNaN(at)) return { folder }
  const local = new Date(at)
  const day = `${local.getFullYear()}-${twoDigits(local.getMonth() + 1)}-${twoDigits(local.getDate())}`
  const time = `${twoDigits(local.getHours())}:${twoDigits(local.getMinutes())}`
  return { folder, day, time, ...(day === folder ? {} : { other: day }) }
}

/**
 * The days of an archived change in words, as the middle of its page's progress row shows them: the date its
 * folder's name starts with, as `archiveDate` writes it, with its archive time after a comma, "Dec 19, 13:57", or
 * "Dec 19 → Dec 20, 00:03" where that time falls on another day (see `archiveDays`). Without an archive time it is
 * the date alone, and for a folder without a date, the archive time's day and time, or `undefined` without one.
 */
export function archivedDayText(change: Change): string | undefined {
  const { folder, day, other, time } = archiveDays(change)
  const timed = day !== undefined && time !== undefined
  if (folder === undefined)
    return timed ? `${archiveDate(day)}, ${time}` : undefined
  const days =
    other === undefined
      ? archiveDate(folder)
      : `${archiveDate(folder)} → ${archiveDate(other)}`
  return timed ? `${days}, ${time}` : days
}

/**
 * When the changes that show were last synced or loaded, `at` (see `syncedAt` and `samplesLoadedAt`),
 * in words after `verb`, as the facts under a title end: "synced 14:32" on `now`'s local day, and on
 * another day with that day first, as `archiveDate` writes one, "synced Dec 18, 14:32". The time is
 * written without a locale, so it reads the same on any machine. `undefined` before a first one.
 */
export function timeFact(
  verb: 'synced' | 'loaded',
  at: number | null,
  now = new Date()
): string | undefined {
  if (at === null) return undefined
  const local = new Date(at)
  const time = `${twoDigits(local.getHours())}:${twoDigits(local.getMinutes())}`
  const day = localDate(local)
  return day === localDate(now)
    ? `${verb} ${time}`
    : `${verb} ${archiveDate(day)}, ${time}`
}

/**
 * The facts under a title as one line: those that are there, apart by " · ", the first with a
 * capital ("Created Dec 14 · synced 14:32"), unless they go on from other text (`start` false), or '' with none.
 */
export function factsLine(
  facts: readonly (string | undefined)[],
  { start = true } = {}
): string {
  const text = facts
    .filter((fact): fact is string => fact !== undefined && fact !== '')
    .join(' · ')
  return start ? text.charAt(0).toUpperCase() + text.slice(1) : text
}

/** Whole days from one `YYYY-MM-DD` to another, as calendar dates; `undefined` unless both are real dates. */
function daysBetween(from: string, to: string): number | undefined {
  if (!isCalendarDate(from) || !isCalendarDate(to)) return undefined
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`))
      / 86_400_000
  )
}

/**
 * A change's days for `factsLine`, as the lists and its page say them after its goal: the day it was created, from
 * its `created:` date, as `archiveDate` writes one ("created Dec 14"), and for an archived change how many days it
 * stayed open, from that date to the one its folder's name starts with ("archived after 3 days", "archived the same
 * day"). The ones it has no data for are left out.
 */
export function changeDays(change: Change): string[] {
  if (!change.created) return []
  const created = `created ${archiveDate(change.created)}`
  const archivedOn = change.archived
    ? splitArchiveName(change.name).date
    : undefined
  const days = archivedOn ? daysBetween(change.created, archivedOn) : undefined
  if (days === undefined || days < 0) return [created]
  return [
    created,
    days === 0
      ? 'archived the same day'
      : `archived after ${days} day${days === 1 ? '' : 's'}`,
  ]
}

/**
 * What a change's page says of it under its name, what its dashboard doesn't, for `factsLine`: its days (see
 * `changeDays`), then how many of its planning artifacts are done ("3/4 artifacts"), for one that has any.
 */
export function changeFacts(change: Change): string[] {
  const { artifacts } = change
  if (artifacts.length === 0) return changeDays(change)
  const done = artifacts.filter(({ status }) => status === 'done').length
  return [...changeDays(change), `${done}/${artifacts.length} artifacts`]
}

/**
 * The busy times of `changes` added up in milliseconds, or `undefined` when none has a timing log. Only
 * changes with a log count: the rough span in days that the others show can't be added to a busy time.
 */
export function busyTotal(changes: readonly Change[]): number | undefined {
  const logged = changes.flatMap(({ busyMs }) =>
    busyMs === undefined ? [] : [busyMs]
  )
  return logged.length === 0
    ? undefined
    : logged.reduce((sum, ms) => sum + ms, 0)
}

/**
 * The busy times of `changes` added up (see `busyTotal`), in whole minutes (see `minuteDuration`), such
 * as "4h 26m", or "–" when none has a timing log.
 */
export function spentTotal(changes: readonly Change[]): string {
  const total = busyTotal(changes)
  return total === undefined ? '–' : minuteDuration(total)
}

/**
 * What to show at the end of a row while rows show `amount` (see `ChangeListState.rowAmount`): of `items`,
 * a change, a group's tasks or a task, their busy times added up (see `rowTime`), or their costs added up
 * (see `costText`); `undefined` for `none`, or when none of them has one.
 */
export function rowAmountText(
  amount: RowAmount,
  items: readonly { busyMs?: number; cost?: number }[]
): string | undefined {
  if (amount === 'time') return rowTime(items.map((item) => item.busyMs))
  if (amount === 'none') return undefined
  const costs = items.flatMap(({ cost }) => (cost === undefined ? [] : [cost]))
  return costs.length === 0
    ? undefined
    : costText(costs.reduce((sum, dollars) => sum + dollars, 0))
}

/**
 * A busy time to show at the end of a row, in whole minutes (see `minuteDuration`): of the busy times in
 * `times`, those given added up, or `undefined` when none is, or they round to no time at all.
 */
function rowTime(times: readonly (number | undefined)[]): string | undefined {
  const timed = times.flatMap((ms) => (ms === undefined ? [] : [ms]))
  if (timed.length === 0) return undefined
  const text = minuteDuration(timed.reduce((sum, ms) => sum + ms, 0))
  return text === '0m' ? undefined : text
}

/**
 * The costs of `changes` added up, as the Spent view writes one (see `costText`), such as "$13", or
 * `undefined` when none has one.
 */
export function costTotal(changes: readonly Change[]): string | undefined {
  const priced = changes.flatMap(({ cost }) =>
    cost === undefined ? [] : [cost]
  )
  return priced.length === 0
    ? undefined
    : costText(priced.reduce((sum, dollars) => sum + dollars, 0))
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
  const year =
    day.getUTCFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return day.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year,
    timeZone: 'UTC',
  })
}

/**
 * The month an archived change was archived in, by the date its folder's name starts with, as
 * `{ key, label }`: `key` its year and month, as "2026-01", and `label` them in words, as "Jan 2026".
 * A date that isn't a real one, such as "2026-13-01", is labeled by its year and month as they are,
 * "2026-13", and a name without a date gets `{ key: 'none', label: 'No date' }`. An active change has
 * no month.
 */
export function archiveMonth(
  change: Change
): { key: string; label: string } | undefined {
  if (!change.archived) return undefined
  const date = splitArchiveName(change.name).date
  if (date === undefined) return { key: 'none', label: 'No date' }
  const key = date.slice(0, 7)
  if (!isCalendarDate(date)) return { key, label: key }
  const label = new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return { key, label }
}
