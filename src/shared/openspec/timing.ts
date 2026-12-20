/**
 * The agent's time on a change, from the `timing.jsonl` that the hook in `.claude/hooks/openspec-timing.mjs`
 * writes in the change's folder: one JSON event a line, each with its time `t`, its session `s` and its
 * kind `e`, and what its session spent since its previous line: its working time `ms` and its requests'
 * tokens `use`. The worker reads a change's busy time and its tasks' with it, and `scripts/openspec-timing.mjs` imports it
 * from this file for `pnpm run timing`, so the two never disagree. Node runs the script by stripping this
 * file's types, so it keeps to erasable TypeScript and imports nothing.
 */

/** The counts of a `TimingUse` row: requests, then tokens by kind. */
const counts = ['req', 'in', 'out', 'think', 'read', 'w5m', 'w1h'] as const

/**
 * What a line's requests used on one model at one effort: `req` requests, their `in` input and `out` output
 * tokens, `think` the thinking tokens among the output, `read` tokens read from the cache, and `w5m` and
 * `w1h` tokens written to the 5-minute and the 1-hour cache. `fast` marks requests made in fast mode. A
 * count of zero is left out.
 */
export type TimingUse = { model: string; effort?: string; fast?: true } & {
  [count in (typeof counts)[number]]?: number
}

/**
 * One line of a timing log, with `at`, its time `t` in milliseconds. `ms` and `use` are what its session
 * spent since its previous line, on a line that records them.
 */
export type TimingEvent = { t: string; s: string; e: string; at: number; ms?: number; use?: TimingUse[] } & Record<
  string,
  unknown
>

/**
 * A log's timed events, oldest first: lines that aren't JSON events with a time, a session and a kind are
 * passed over. An `ms` or a `use` that isn't well formed reads as not recorded.
 */
export function readTimingLog(text: string): TimingEvent[] {
  return text
    .split('\n')
    .flatMap((line): TimingEvent[] => {
      try {
        const event: unknown = line ? JSON.parse(line) : undefined
        if (typeof event !== 'object' || event === null) return []
        const { t, s, e, ms, use, ...rest } = event as Record<string, unknown>
        if (typeof t !== 'string' || typeof s !== 'string' || typeof e !== 'string') return []
        const at = Date.parse(t)
        if (!Number.isFinite(at)) return []
        return [{ ...rest, t, s, e, at, ...(isCount(ms) ? { ms } : {}), ...(isUse(use) ? { use } : {}) }]
      } catch {
        return []
      }
    })
    .sort((a, b) => a.at - b.at)
}

/** Whether `value` is a count: a number that isn't negative. */
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

/** Whether `value` is a line's `use`: rows that each name a model and hold no count that isn't one. */
function isUse(value: unknown): value is TimingUse[] {
  return (
    Array.isArray(value)
    && value.every((row: unknown) => {
      if (typeof row !== 'object' || row === null) return false
      const fields = row as Record<string, unknown>
      return typeof fields.model === 'string' && counts.every((count) => !(count in fields) || isCount(fields[count]))
    })
  )
}

/**
 * Each event's working time in milliseconds, for `events` oldest first: the `ms` its line records, else
 * the time since its session's previous line. Of the lines that record none, a prompt and a line before
 * its session's first prompt count nothing.
 */
export function workingTimes(events: readonly TimingEvent[]): number[] {
  const previous = new Map<string, number>()
  const prompted = new Set<string>()
  return events.map((event) => {
    const before = previous.get(event.s)
    const byClock = event.e === 'prompt' || !prompted.has(event.s) || before === undefined ? 0 : event.at - before
    previous.set(event.s, event.at)
    if (event.e === 'prompt') prompted.add(event.s)
    return event.ms ?? byClock
  })
}

/**
 * A log's busy time in milliseconds: the sum of its lines' working time (see `workingTimes`), so sessions
 * that work at the same time each count. `undefined` when the log holds no prompt, the line that starts a
 * turn.
 */
export function busyTime(text: string): number | undefined {
  const events = readTimingLog(text)
  if (!events.some((event) => event.e === 'prompt')) return undefined
  return workingTimes(events).reduce((sum, ms) => sum + ms, 0)
}

/**
 * A log's split into items, as `pnpm run timing` shows it: for each of `events`, oldest first, the line that
 * ends its item, or `undefined` for a line in none. An item ends with a task ticked done or, outside apply
 * and verify, an artifact written, and holds that line and the lines since the item before it, or since
 * its phase began. A phase's own line is in none, as it counts what came before the phase, and neither
 * are the lines after a phase's last item.
 */
export function itemEnds(events: readonly TimingEvent[]): (TimingEvent | undefined)[] {
  const ends: (TimingEvent | undefined)[] = []
  let phase: unknown
  // Where the lines since the last item, or since the phase began, start.
  let open = 0
  for (const event of events) {
    ends.push(undefined)
    if (event.e === 'phase') {
      phase = event.phase
      open = ends.length
      continue
    }
    const isTask = event.e === 'task' && Boolean(event.done) && typeof event.id === 'string'
    const isArtifact = event.e === 'artifact' && phase !== 'apply' && phase !== 'verify'
    if (!isTask && !isArtifact) continue
    ends.fill(event, open)
    open = ends.length
  }
  return ends
}

/**
 * Each task's busy time in milliseconds by its id, as `pnpm run timing` splits a change's busy time
 * between items (see `itemEnds`): a task ticked done gets the working time of its item's lines (see
 * `workingTimes`). A task ticked in the same edit as the one before it gets its own line's, which is
 * nothing, and one ticked more than once adds its times up. Tasks never ticked have no entry.
 */
export function taskTimes(text: string): Record<string, number> {
  const events = readTimingLog(text)
  const ends = itemEnds(events)
  const times: Record<string, number> = {}
  for (const [index, ms] of workingTimes(events).entries()) {
    const end = ends[index]
    if (end?.e !== 'task') continue
    const id = end.id as string
    times[id] = (times[id] ?? 0) + ms
  }
  return times
}

/**
 * When a log's change was archived, in milliseconds: the latest start of its archive phase, so a change
 * archived again sorts by its last archive. A log with no archive phase gives its last event's time,
 * and one with no timed event `undefined`.
 */
export function archiveTime(text: string): number | undefined {
  const events = readTimingLog(text)
  const archived = events.filter((event) => event.e === 'phase' && event.phase === 'archive')
  return (archived.at(-1) ?? events.at(-1))?.at
}

/**
 * A time span as `pnpm run timing` writes it: "37s", "2m 05s" under ten minutes, "13m" under an hour, then
 * "1h 13m". Under an hour the minutes round, but never up to 60: 59m 40s reads "59m", as it is still under
 * an hour, and "60m" would read as neither.
 */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  if (seconds < 600) return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
  if (seconds < 3600) return `${Math.min(59, Math.round(seconds / 60))}m`
  return `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`
}
