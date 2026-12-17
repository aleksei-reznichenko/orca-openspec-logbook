/**
 * OpenSpec changes as the panel draws them. The plugin's worker reads them from the focused
 * worktree's `openspec/changes` folder (src/scan.ts), and their fields match the `openspec` CLI's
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
  /** The planning artifacts in the schema's order. */
  artifacts: readonly { id: string; status: ArtifactStatus }[]
  taskGroups: readonly TaskGroup[]
}

/**
 * What the panel knows a change by: the path of its folder under `openspec/changes`, `archive/<name>`
 * for an archived change and `<name>` for an active one. An active and an archived change can be in
 * folders of the same name, but as a folder's name can't hold a slash, their keys never meet.
 */
export function changeKey(change: Pick<Change, 'name' | 'archived'>): string {
  return change.archived ? `archive/${change.name}` : change.name
}

/**
 * An archived change's folder name split into the date the CLI starts it with, as `YYYY-MM-DD`, and
 * the rest. A name that doesn't start with such a date, a dash and something more, as a folder named
 * by hand may not, comes back whole, without a date.
 */
export function splitArchiveName(name: string): { date?: string; name: string } {
  const match = /^(\d{4}-\d{2}-\d{2})-(.+)$/.exec(name)
  return match ? { date: match[1], name: match[2] } : { name }
}

/**
 * What a change's key (see `changeKey`) says of it: whether it is archived, and its name as the panel
 * shows it, an archived change's with its date apart (see `splitArchiveName`).
 */
export function readChangeKey(key: string): { archived: boolean; date?: string; name: string } {
  const folder = 'archive/'
  return key.startsWith(folder)
    ? { archived: true, ...splitArchiveName(key.slice(folder.length)) }
    : { archived: false, name: key }
}
