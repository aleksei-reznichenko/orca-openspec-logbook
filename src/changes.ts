/**
 * OpenSpec changes as the panel draws them. The fields mirror the `openspec` CLI's JSON (2.4.1) so
 * the plugin's worker can pass them through: a change's summary is an entry of `openspec list
 * --json`, its artifacts come from `openspec status --change <name> --json`, and its task groups
 * are its `tasks.md`, parsed.
 */

/** A planning artifact's state, as `openspec status` reports it. */
export type ArtifactStatus = 'done' | 'ready' | 'blocked' | 'skipped'

/** One `- [ ] X.Y …` line of `tasks.md`. */
export type Task = {
  /** The task's number, such as "2.1". */
  id: string
  /** The task's full text after its number, continuation lines included. The list shows its first line. */
  text: string
  done: boolean
}

/** One `## …` section of `tasks.md`; a section of plain notes has no tasks. */
export type TaskGroup = {
  /** The heading's text, such as "1. Worker entry". */
  title: string
  tasks: readonly Task[]
}

export type Change = {
  /** The change's folder name; also what the panel keys its rows by. */
  name: string
  completedTasks: number
  totalTasks: number
  /** ISO 8601, as `openspec list --json` gives it. */
  lastModified: string
  /** The CLI's summary of the change: "no-tasks", "in-progress" or "complete". */
  status: string
  /** The planning artifacts in the schema's order. */
  artifacts: readonly { id: string; status: ArtifactStatus }[]
  taskGroups: readonly TaskGroup[]
}
