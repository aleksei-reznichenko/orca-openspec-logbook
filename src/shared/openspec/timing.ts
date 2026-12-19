/**
 * The agent's time on a change, from the `timing.jsonl` that the hook in `.claude/hooks/openspec-timing.mjs`
 * writes in the change's folder: one JSON event a line, each with its time `t`, its session `s` and its
 * kind `e`. The worker reads a change's busy time with it, and `scripts/openspec-timing.mjs` imports it
 * from this file for `npm run timing`, so the two never disagree. Node runs the script by stripping this
 * file's types, so it keeps to erasable TypeScript and imports nothing.
 */

/** One line of a timing log, with `at`, its time `t` in milliseconds. */
export type TimingEvent = { t: string; s: string; e: string; at: number } & Record<string, unknown>

/** A log's timed events, oldest first: lines that aren't JSON events with a time, a session and a kind are passed over. */
export function readTimingLog(text: string): TimingEvent[] {
  return text
    .split('\n')
    .flatMap((line): TimingEvent[] => {
      try {
        const event: unknown = line ? JSON.parse(line) : undefined
        if (typeof event !== 'object' || event === null) return []
        const { t, s, e } = event as Record<string, unknown>
        if (typeof t !== 'string' || typeof s !== 'string' || typeof e !== 'string') return []
        const at = Date.parse(t)
        return Number.isFinite(at) ? [{ ...(event as Record<string, unknown>), t, s, e, at }] : []
      } catch {
        return []
      }
    })
    .sort((a, b) => a.at - b.at)
}

/**
 * The agent's busy time as merged `[start, end]` ranges, oldest first: each turn runs from its prompt to
 * its session's last event before the session's next prompt, and turns that overlap, of two sessions,
 * merge into one range.
 */
export function busyIntervals(events: readonly TimingEvent[]): [number, number][] {
  const ranges: [number, number][] = []
  const open = new Map<string, [number, number]>()
  for (const event of events) {
    const turn = open.get(event.s)
    if (event.e === 'prompt') {
      const range: [number, number] = [event.at, event.at]
      open.set(event.s, range)
      ranges.push(range)
    } else if (turn) {
      turn[1] = event.at
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const [start, end] of ranges) {
    const previous = merged.at(-1)
    if (previous && start <= previous[1]) previous[1] = Math.max(previous[1], end)
    else merged.push([start, end])
  }
  return merged
}

/** A log's busy time in milliseconds (see `busyIntervals`), or `undefined` when it holds no turn. */
export function busyTime(text: string): number | undefined {
  const turns = busyIntervals(readTimingLog(text))
  return turns.length === 0 ? undefined : turns.reduce((sum, [start, end]) => sum + end - start, 0)
}

/**
 * Each task's busy time in milliseconds by its id, as `npm run timing` splits a change's busy time
 * between items: a task ticked done gets the busy time (see `busyIntervals`) since the item before it,
 * a task ticked or, outside apply and verify, an artifact written, or since its phase began. A task
 * ticked in the same edit as the one before it gets nothing, and one ticked more than once adds its
 * times up. Tasks never ticked have no entry.
 */
export function taskTimes(text: string): Record<string, number> {
  const events = readTimingLog(text)
  const turns = busyIntervals(events)
  const busy = (from: number, to: number): number =>
    turns.reduce((sum, [start, end]) => sum + Math.max(0, Math.min(to, end) - Math.max(from, start)), 0)
  const times: Record<string, number> = {}
  let phase: unknown
  let segment = events[0]?.at ?? 0
  for (const event of events) {
    if (event.e === 'phase') {
      phase = event.phase
      segment = event.at
      continue
    }
    const isTask = event.e === 'task' && Boolean(event.done) && typeof event.id === 'string'
    const isArtifact = event.e === 'artifact' && phase !== 'apply' && phase !== 'verify'
    if (!isTask && !isArtifact) continue
    if (isTask) {
      const id = event.id as string
      times[id] = (times[id] ?? 0) + busy(segment, event.at)
    }
    segment = event.at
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
 * A time span as `npm run timing` writes it: "37s", "2m 05s" under ten minutes, "13m" under an hour, then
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
