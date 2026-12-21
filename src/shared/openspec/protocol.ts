// The panel <-> worker contract, declared once: src/panel.tsx asks and src/worker.ts answers.
import type { Change } from './change'
import type { TimingBreakdown } from './timing'

/**
 * What the panel may say when it asks for a list of changes, the active ones or the archived ones.
 * The worker reads anything else, such as a `have` that isn't text, as not said.
 */
export type ListInput = {
  /**
   * The `version` of the list the panel holds. When the worker would send that very list again, it
   * answers `unchanged` in its place (see `Unchanged`).
   */
  have?: string
  /** Reads the list afresh, past what the worker remembers of it, as Refresh does: the answer is never `unchanged`. */
  fresh?: true
}

/**
 * The worker's answer to a request that named the list it would send again (see `ListInput.have`):
 * nothing changed, so the panel keeps the list it holds.
 */
export type Unchanged = { kind: 'unchanged' }

/**
 * Which workspace the worker read for: the id of the one Orca's context named as the request arrived, or
 * `null` when it named none, or one without an id. Each answer of `openspec.changes`, `openspec.archive`
 * and `openspec.timing` carries it, as Orca may focus another workspace while the panel's read is on its
 * way, and tell the panel only later. An answer without it, as a test may write it, names no workspace.
 */
export type ForWorkspace = { workspaceId?: string | null }

/** What the worker found in the worktree focused in Orca. */
export type ChangesAnswer =
  /**
   * The changes in `<worktree>/openspec/changes`, newest first; none when that folder is missing.
   * `version` names this list for as long as the worker that sent it runs: two answers carry the same
   * one only when they hold the same changes, unchanged, in the same order. An answer without one, as
   * a test may write it, names no list.
   */
  | { kind: 'changes'; changes: Change[]; version?: string }
  /** No workspace is focused, or `workspace.list` has no row for it. */
  | { kind: 'no-worktree' }
  /** The worktree has no `openspec` folder. */
  | { kind: 'no-openspec' }
  /** The worktree is on another host (`ssh:…`, `runtime:…`), which the worker can't read. */
  | { kind: 'remote' }

/** What the worker found in that worktree's archive. */
export type ArchiveAnswer =
  /**
   * The changes in `<worktree>/openspec/changes/archive`, newest first, and how many older ones were
   * left out, as one answer holds only so many (see `readArchive` in src/openspec-reader/scan.ts).
   * `version` names this list, with its `older`, as it does the active changes'.
   */
  | { kind: 'changes'; changes: Change[]; older: number; version?: string }
  /** Nowhere to read from, for the same reasons as the active changes. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/** What the worker found of one change's time in that worktree. */
export type TimingAnswer =
  /** The change's time split by phase and item, from its `timing.jsonl` (see `timingBreakdown`). */
  | { kind: 'timing'; breakdown: TimingBreakdown }
  /** The worktree holds no change of that key, or the change has no log with a timed event. */
  | { kind: 'no-log' }
  /** Nowhere to read from, for the same reasons as the active changes. */
  | Exclude<ChangesAnswer, { kind: 'changes' }>

/** Whether the panel draws its developer tools: while `pnpm run dev` runs (see scripts/dev.mjs). */
export type ModeAnswer = { dev: boolean }

declare module 'orca' {
  interface PluginRequests {
    /**
     * Reads the active changes of the worktree focused in Orca. With the version of the list the panel
     * holds, the answer may be `unchanged` (see `ListInput`).
     */
    'openspec.changes': { input: ListInput | undefined; output: (ChangesAnswer | Unchanged) & ForWorkspace }
    /**
     * Reads its archived changes, as `openspec.changes` reads the active ones. A request of its own,
     * so a long archive can't hold the active ones back.
     */
    'openspec.archive': { input: ListInput | undefined; output: (ArchiveAnswer | Unchanged) & ForWorkspace }
    /**
     * Reads one change's time, by its key: its folder's name, or `archive/` and its folder's name for an
     * archived change. A request of its own, as only the Spent views that show need it.
     */
    'openspec.timing': { input: { key: string }; output: TimingAnswer & ForWorkspace }
    /** Whether the panel draws its developer tools: while `pnpm run dev` runs (see `readMode`). */
    'openspec.mode': { output: ModeAnswer }
  }
}
