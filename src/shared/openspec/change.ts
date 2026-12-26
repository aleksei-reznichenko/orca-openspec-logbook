/**
 * OpenSpec changes as the panel draws them. The plugin's worker reads them from the focused
 * worktree's `openspec/changes` folder (src/openspec-reader/scan.ts), and their fields match the `openspec` CLI's
 * JSON (2.4.1): a change's summary is its entry in `openspec list --json`, or in
 * `openspec list --archived --json` for an archived one, its artifacts are what
 * `openspec status --change <name> --json` reports, and its task groups are its `tasks.md`, parsed.
 */

/** A planning artifact's state, as `openspec status` reports it. */
export type ArtifactStatus = 'done' | 'ready' | 'blocked' | 'skipped'

/** One `- [ ] X.Y …` line of `tasks.md`. */
export type Task = {
  /** The task's number, such as "2.1", or its position in the change, from 1, when its text starts with none. */
  id: string
  /** The task's full text after its number, with its continuation lines joined by line breaks. The list shows its first line. */
  text: string
  done: boolean
  /**
   * The agent's busy time on the task in milliseconds, from the change's `timing.jsonl` (see `taskTimes()`
   * in `timing.ts`): set only when the log holds a tick of the task done.
   */
  busyMs?: number
  /**
   * Its cost in dollars, from the change's `timing.jsonl` at the rates in `rates.ts` (see `taskCosts()` in
   * `timing.ts`): set only when the log holds a tick of the task done and the rates price its requests.
   */
  cost?: number
}

/** One `## …` section of `tasks.md`; a section of plain notes has no tasks. */
export type TaskGroup = {
  /** The heading's text, such as "1. Worker entry". */
  title: string
  tasks: readonly Task[]
}

export type Change = {
  /** The change's folder name: an archived change's usually starts with the date it was archived. */
  name: string
  /** Set on an archived change, whose folder is in `openspec/changes/archive`. */
  archived?: true
  completedTasks: number
  totalTasks: number
  /** ISO 8601, as `openspec list --json` gives it. */
  lastModified: string
  /** The CLI's summary of the change: "no-tasks", "in-progress" or "complete". */
  status: string
  /** The local date the CLI created the change on, as `YYYY-MM-DD`, from `created:` in its `.openspec.yaml`. */
  created?: string
  /**
   * What the change does, in a sentence, from `goal:` in its `.openspec.yaml`, on one line: set only when
   * there is a text (see `readMetadata()` in `src/openspec-reader/scan.ts`).
   */
  goal?: string
  /**
   * The agent's busy time on the change in milliseconds, from the `timing.jsonl` in its folder (see
   * `busyTime()` in `timing.ts`): set only when the log holds a turn.
   */
  busyMs?: number
  /**
   * The price in dollars of the requests its `timing.jsonl` records, at the rates in `rates.ts` (see
   * `logCost()` in `timing.ts`): set only when the log records a request and the rates price every one.
   */
  cost?: number
  /**
   * When an archived change was archived, ISO 8601, from the `timing.jsonl` in its folder (see
   * `archiveTime()` in `timing.ts`): the latest start of its archive phase, or, in a log without one,
   * the log's last event, so only roughly then. Set only on an archived change whose log holds a timed
   * event.
   */
  archivedAt?: string
  /** The planning artifacts in the schema's order. */
  artifacts: readonly { id: string; status: ArtifactStatus }[]
  taskGroups: readonly TaskGroup[]
}

/**
 * An archived change's folder name split into the date the CLI starts it with, as `YYYY-MM-DD`, and
 * the rest. A name that doesn't start with such a date, a dash and something more, as a folder named
 * by hand may not, comes back whole, without a date.
 */
export function splitArchiveName(name: string): {
  date?: string
  name: string
} {
  const match = /^(\d{4}-\d{2}-\d{2})-(.+)$/.exec(name)
  return match ? { date: match[1], name: match[2] } : { name }
}

/** Whether `text` is a real calendar date written `YYYY-MM-DD`, as `2026-12-19` is and `2026-13-01` isn't. */
export function isCalendarDate(text: string): boolean {
  const day = Date.parse(`${text}T00:00:00Z`)
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(text)
    && Number.isFinite(day)
    && new Date(day).toISOString().startsWith(text)
  )
}
