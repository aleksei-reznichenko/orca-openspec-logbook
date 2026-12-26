import type { Change } from '../../shared/openspec'
import { isCalendarDate, splitArchiveName } from '../../shared/openspec'

/**
 * How long a change took: the agent's busy time from its `timing.jsonl` when it has one, or else a rough
 * span in whole days (see `changeTime`).
 */
export type ChangeTime = { busyMs: number } | { days: number }

const day = 86_400_000

/** The local calendar date of `time`, as `YYYY-MM-DD`: the person's day, as the CLI writes `created:`. */
export function localDate(time: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`
}

/**
 * A change's time on `today`: its busy time, or, without one, the whole days from its `created:` date to
 * its end. An archived change ends on the date its folder's name starts with; an active change with every
 * task checked, or an archived one whose name has no real date, on the day a file in its folder last
 * changed; any other change today. A span that would end before it starts is 0 days. A change with
 * neither a busy time nor a `created:` date has no time. The dates are compared as calendar dates, so a
 * clock change makes no day longer or shorter.
 */
export function changeTime(
  change: Change,
  today: Date
): ChangeTime | undefined {
  if (change.busyMs !== undefined) return { busyMs: change.busyMs }
  if (!change.created) return undefined
  const archivedOn = change.archived
    ? splitArchiveName(change.name).date
    : undefined
  const end =
    archivedOn && isCalendarDate(archivedOn)
      ? archivedOn
      : change.archived || change.status === 'complete'
        ? localDate(new Date(change.lastModified))
        : localDate(today)
  const days = Math.floor(
    (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${change.created}T00:00:00Z`))
      / day
  )
  return { days: Math.max(0, days) }
}
