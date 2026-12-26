/**
 * The agent's time on a change, from the `timing.jsonl` that the hook in `claude-plugin/hooks/openspec-timing.mjs`
 * writes in the change's folder: one JSON event a line, each with its time `t`, its session `s` and its
 * kind `e`, and what its session spent since its previous line: its working time `ms` and its requests'
 * tokens `use`. The worker reads a change's busy time and its tasks' with it, and `scripts/openspec-timing.mjs` imports it
 * from this file for `pnpm run timing`, so the two never disagree. Node runs the script by stripping this
 * file's types, so it keeps to erasable TypeScript and imports nothing.
 *
 * `readTimingLog` parses a log's text into its events, and everything else here takes those events, so
 * a reader that wants several things of one log parses it once.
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
export type TimingEvent = {
  t: string
  s: string
  e: string
  at: number
  ms?: number
  use?: TimingUse[]
} & Record<string, unknown>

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
        if (
          typeof t !== 'string'
          || typeof s !== 'string'
          || typeof e !== 'string'
        )
          return []
        const at = Date.parse(t)
        if (!Number.isFinite(at)) return []
        return [
          {
            ...rest,
            t,
            s,
            e,
            at,
            ...(isCount(ms) ? { ms } : {}),
            ...(isUse(use) ? { use } : {}),
          },
        ]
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
      return (
        typeof fields.model === 'string'
        && counts.every((count) => !(count in fields) || isCount(fields[count]))
      )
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
    const byClock =
      event.e === 'prompt' || !prompted.has(event.s) || before === undefined
        ? 0
        : event.at - before
    previous.set(event.s, event.at)
    if (event.e === 'prompt') prompted.add(event.s)
    return event.ms ?? byClock
  })
}

/**
 * A log's busy time in milliseconds, from its `events`, oldest first: the sum of its lines' working time
 * (see `workingTimes`), so sessions that work at the same time each count. `undefined` when the log holds
 * no prompt, the line that starts a turn.
 */
export function busyTime(events: readonly TimingEvent[]): number | undefined {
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
export function itemEnds(
  events: readonly TimingEvent[]
): (TimingEvent | undefined)[] {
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
    const isTask =
      event.e === 'task' && Boolean(event.done) && typeof event.id === 'string'
    const isArtifact =
      event.e === 'artifact' && phase !== 'apply' && phase !== 'verify'
    if (!isTask && !isArtifact) continue
    ends.fill(event, open)
    open = ends.length
  }
  return ends
}

/**
 * Each task's busy time in milliseconds by its id, from a log's `events`, oldest first, as
 * `pnpm run timing` splits a change's busy time between items (see `itemEnds`): a task ticked done gets
 * the working time of its item's lines (see `workingTimes`). A task ticked in the same edit as the one
 * before it gets its own line's, which is nothing, and one ticked more than once adds its times up. Tasks
 * never ticked have no entry.
 */
export function taskTimes(
  events: readonly TimingEvent[]
): Record<string, number> {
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
 * Each task's cost in dollars by its id, from a log's `events`, oldest first, split between items as
 * `taskTimes` splits the busy time: a task ticked done gets the price, by `price`, of the requests its
 * item's lines record. A task whose lines record none, or one that `price` can't price, has no entry, nor
 * do tasks never ticked.
 */
export function taskCosts(
  events: readonly TimingEvent[],
  price: Price
): Record<string, number> {
  const ends = itemEnds(events)
  const rows: Record<string, TimingUse[]> = {}
  for (const [index, event] of events.entries()) {
    const end = ends[index]
    if (end?.e !== 'task' || !event.use) continue
    const id = end.id as string
    rows[id] = [...(rows[id] ?? []), ...event.use]
  }
  const costs: Record<string, number> = {}
  for (const [id, use] of Object.entries(rows)) {
    const cost = use.length === 0 ? undefined : price(use)
    if (cost !== undefined) costs[id] = cost
  }
  return costs
}

/**
 * When a log's change was archived, in milliseconds, from the log's `events`, oldest first: the latest
 * start of its archive phase, so a change archived again sorts by its last archive. A log with no archive
 * phase gives its last event's time, and one with no timed event `undefined`.
 */
export function archiveTime(
  events: readonly TimingEvent[]
): number | undefined {
  const archived = events.filter(
    (event) => event.e === 'phase' && event.phase === 'archive'
  )
  return (archived.at(-1) ?? events.at(-1))?.at
}

/**
 * The price in dollars of the requests a log's `events` record, by `price`, such as `costOf` in `rates.ts`,
 * as the cost a change's Spent view shows (see `TimingAmounts.cost`): `undefined` when the log records no
 * request, or one that `price` can't price.
 */
export function logCost(
  events: readonly TimingEvent[],
  price: Price
): number | undefined {
  const rows = events.flatMap((event) => event.use ?? [])
  return rows.length === 0 ? undefined : price(rows)
}

/**
 * A cost as the panel writes it: "$" and whole dollars from $1 on, rounded, as in "$13", and two decimals
 * under it, as in "$0.36". Unlike `pnpm run timing`, without the "~" that marks it as approximate (see
 * `rates.ts`), and without cents where they matter little, as the panel has little room.
 */
export function costText(dollars: number): string {
  // Cents first, so 99.5 cents, which two decimals write as "1.00", counts as a dollar.
  const cents = Math.round(dollars * 100)
  return cents >= 100
    ? `$${Math.round(dollars)}`
    : `$${(cents / 100).toFixed(2)}`
}

/**
 * A count of tokens in at most three digits and a unit: "940", "34k" from a thousand on, and from a million
 * on "1.5M", or "12M" from ten million.
 */
export function tokensText(tokens: number): string {
  if (tokens < 1000) return `${tokens}`
  // Thousands first, so 999,600, which rounds to 1,000 of them, counts as a million.
  const thousands = Math.round(tokens / 1000)
  if (thousands < 1000) return `${thousands}k`
  const millions = tokens / 1e6
  return `${millions < 9.95 ? millions.toFixed(1).replace('.0', '') : Math.round(millions)}M`
}

/**
 * A time span as `pnpm run timing` writes it: "37s", "2m 05s" under ten minutes, "13m" under an hour, then
 * "1h 13m". Under an hour the minutes round, but never up to 60: 59m 40s reads "59m", as it is still under
 * an hour, and "60m" would read as neither.
 */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  if (seconds < 600)
    return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
  if (seconds < 3600) return `${Math.min(59, Math.round(seconds / 60))}m`
  return `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`
}

/**
 * A time span in whole minutes, as the rows of a tree end in one: under an hour, rounded to the nearest
 * minute but never up to 60, as `formatDuration` rounds from ten minutes on, "2m" for 2m 05s; "<1m" under
 * half a minute, and "0m" for no time at all; from an hour on, as `formatDuration` writes it, "1h 13m".
 */
export function minuteDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)
  if (seconds === 0) return '0m'
  if (seconds < 30) return '<1m'
  if (seconds < 3600) return `${Math.min(59, Math.round(seconds / 60))}m`
  return formatDuration(ms)
}

/**
 * A busy time in whole hours, rounded to the nearest, as a dashboard's Spent cell shows it beside a cost:
 * "14h" for 13h 55m. Only from 10h up, where the minutes it leaves out are 5% of the time at most; under
 * that, `undefined`, as the time keeps its minutes.
 */
export function roundedHours(ms: number): string | undefined {
  const seconds = Math.round(ms / 1000)
  return seconds < 36_000 ? undefined : `${Math.round(seconds / 3600)}h`
}

/** What a part of a change's time breakdown spent: its working time, its requests' usage and their price. */
export type TimingAmounts = {
  /** The working time of its lines in milliseconds (see `workingTimes`). */
  ms: number
  /** Its requests' usage, summed by model, effort and speed, every count written out. */
  use: TimingUse[]
  /**
   * The price of `use` in dollars, set only when every one of its requests can be priced, and the change
   * has a request that can be (see `TimingBreakdown.anyPriced`).
   */
  cost?: number
}

/**
 * An item of a phase: a task ticked done, by its id, with `with` naming the task ticked in the same edit
 * before it, whose row its time shares; an artifact written outside apply and verify, by its file and
 * how it was written, such as `created`; or the rest, the lines after the phase's last item.
 */
export type TimingItem = TimingAmounts & TimingItemKind

/** What an item is, without its amounts (see `TimingItem`). */
export type TimingItemKind =
  | { kind: 'task'; id: string; with?: string }
  | { kind: 'artifact'; file: string; op: string }
  | { kind: 'rest' }

/**
 * A phase of a change's time breakdown: its name, none for the lines before the log's first phase, its
 * wall time, the time between its starts and the next phase's, and its items in order.
 */
export type TimingPhase = TimingAmounts & {
  phase?: string
  wallMs: number
  items: TimingItem[]
}

/**
 * A change's time split by phase and item, as `pnpm run timing` prints it (see `timingBreakdown`): its own
 * amounts, its wall time from its log's first line to its last, the price of the requests that can be
 * priced (`pricedCost`) and whether there is any (`anyPriced`), the phase that started last, and its phases
 * in the order they first started.
 */
export type TimingBreakdown = TimingAmounts & {
  wallMs: number
  pricedCost: number
  anyPriced: boolean
  current?: string
  phases: TimingPhase[]
}

/** A pricing function, such as `costOf` in `rates.ts`: nothing when it can't price one of `rows`. */
export type Price = (rows: readonly TimingUse[]) => number | undefined

/** The key `use` rows are summed by: model, effort and speed. */
function useKey(row: TimingUse): string {
  return `${row.model} ${row.effort ?? ''} ${row.fast ? 'fast' : ''}`
}

/** Adds `rows`, a line's `use` or a sum of them, to `sum`, by model, effort and speed, every count written out. */
function addUse(
  sum: Map<string, TimingUse>,
  rows: readonly TimingUse[] = []
): void {
  for (const row of rows) {
    const key = useKey(row)
    const into: TimingUse = sum.get(key) ?? {
      model: row.model,
      ...(row.effort === undefined ? {} : { effort: row.effort }),
      ...(row.fast ? { fast: true as const } : {}),
    }
    for (const count of counts)
      into[count] = (into[count] ?? 0) + (row[count] ?? 0)
    sum.set(key, into)
  }
}

/** A phase while it is being built: its amounts, wall time and items, the items by a key of their own. */
type PhaseSum = {
  name?: string
  ms: number
  wallMs: number
  use: Map<string, TimingUse>
  items: Map<string, ItemSum>
}
type ItemSum = {
  item: Exclude<TimingItemKind, { kind: 'rest' }>
  ms: number
  use: Map<string, TimingUse>
}

/**
 * `events`, oldest first, split by phase and item, as `pnpm run timing` prints them. A line counts what
 * came before it, so a phase gets the lines after its phase line, up to and including the next phase
 * line, and its wall time runs between the two; a phase that starts again adds to its first span, in the
 * place it first started. The lines before the first phase line form a phase without a name, left out when
 * the log starts with a phase line. Within a phase, each item gets the working time and usage of its lines
 * (see `itemEnds`), an item ticked or written again adding to its first; a task ticked in the same edit as
 * the one before it, with no time of its own, names that one in `with`; and the lines after the last item
 * form the rest, when the phase has items and they come to a second or more. `price` prices each part's
 * usage (see `TimingAmounts.cost`). `undefined` for a log without events.
 */
export function timingBreakdown(
  events: readonly TimingEvent[],
  price: Price
): TimingBreakdown | undefined {
  const first = events[0]
  const last = events.at(-1)
  if (!first || !last) return undefined
  const worked = workingTimes(events)
  const ends = itemEnds(events)
  const phases = new Map<string | undefined, PhaseSum>()
  const open = (name: string | undefined): PhaseSum => {
    const known = phases.get(name)
    if (known) return known
    const made: PhaseSum = {
      ...(name === undefined ? {} : { name }),
      ms: 0,
      wallMs: 0,
      use: new Map(),
      items: new Map(),
    }
    phases.set(name, made)
    return made
  }
  let current = open(undefined)
  let from = first.at
  let currentName: string | undefined
  const total = new Map<string, TimingUse>()
  let tick: TimingEvent | undefined
  for (const [n, event] of events.entries()) {
    current.ms += worked[n] ?? 0
    addUse(current.use, event.use)
    addUse(total, event.use)
    if (event.e === 'phase') {
      current.wallMs += event.at - from
      currentName = typeof event.phase === 'string' ? event.phase : ''
      current = open(currentName)
      from = event.at
      continue
    }
    const end = ends[n]
    if (!end) continue
    const isTask = end.e === 'task'
    const key = isTask
      ? `task ${String(end.id)}`
      : `artifact ${String(end.file)} ${String(end.op)}`
    const sum: ItemSum = current.items.get(key) ?? {
      item: isTask
        ? { kind: 'task' as const, id: String(end.id) }
        : {
            kind: 'artifact' as const,
            file: String(end.file),
            op: String(end.op),
          },
      ms: 0,
      use: new Map(),
    }
    sum.ms += worked[n] ?? 0
    addUse(sum.use, event.use)
    current.items.set(key, sum)
    // The rest is for the line that ends the item, a tick: one in the same edit as the tick before it shares its row.
    if (end !== event || !isTask) continue
    if (sum.ms === 0 && tick?.at === event.at && sum.item.kind === 'task')
      sum.item.with = String(tick.id)
    tick = event
  }
  current.wallMs += last.at - from
  const before = phases.get(undefined)
  if (before?.wallMs === 0) phases.delete(undefined)

  const rows = [...total.values()]
  const priced = rows.map((row) => price([row]))
  const anyPriced = priced.some((cost) => cost !== undefined)
  const amounts = (ms: number, use: Map<string, TimingUse>): TimingAmounts => {
    const list = [...use.values()]
    const cost = anyPriced ? price(list) : undefined
    return { ms, use: list, ...(cost === undefined ? {} : { cost }) }
  }
  return {
    ...amounts(
      worked.reduce((sum, ms) => sum + ms, 0),
      total
    ),
    wallMs: last.at - first.at,
    pricedCost: priced.reduce((sum: number, cost) => sum + (cost ?? 0), 0),
    anyPriced,
    ...(currentName === undefined ? {} : { current: currentName }),
    phases: [...phases.values()].map((phase): TimingPhase => {
      const items = [...phase.items.values()].map(
        (sum): TimingItem => ({ ...sum.item, ...amounts(sum.ms, sum.use) })
      )
      const rest = restOf(phase)
      return {
        ...(phase.name === undefined ? {} : { phase: phase.name }),
        ...amounts(phase.ms, phase.use),
        wallMs: phase.wallMs,
        items:
          phase.items.size > 0 && rest.ms >= 1000
            ? [...items, { kind: 'rest', ...amounts(rest.ms, rest.use) }]
            : items,
      }
    }),
  }
}

/**
 * What a phase spent after its items: its working time less theirs, and its usage less theirs, a row
 * left out once its requests are all accounted for.
 */
function restOf(phase: PhaseSum): { ms: number; use: Map<string, TimingUse> } {
  let ms = phase.ms
  const use = new Map([...phase.use].map(([key, row]) => [key, { ...row }]))
  for (const item of phase.items.values()) {
    ms -= item.ms
    for (const [key, row] of item.use) {
      const from = use.get(key)
      if (!from) continue
      for (const count of counts)
        from[count] = (from[count] ?? 0) - (row[count] ?? 0)
      if ((from.req ?? 0) <= 0) use.delete(key)
    }
  }
  return { ms, use }
}
