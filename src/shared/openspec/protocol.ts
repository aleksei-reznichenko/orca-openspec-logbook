// The panel <-> worker contract, declared once: src/panel.tsx asks and src/worker.ts answers.
import type { Change } from './change'
import type { TimingBreakdown } from './timing'

/** What the worker found in the worktree focused in Orca. */
export type ChangesAnswer =
  /** The changes in `<worktree>/openspec/changes`, newest first; none when that folder is missing. */
  | { kind: 'changes'; changes: Change[] }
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
   * left out, as one answer holds only so many (see `readArchive` in src/scan.ts).
   */
  | { kind: 'changes'; changes: Change[]; older: number }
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
    /** Reads the active changes of the worktree focused in Orca. */
    'openspec.changes': { output: ChangesAnswer }
    /** Reads its archived changes. A request of its own, so a long archive can't hold the active ones back. */
    'openspec.archive': { output: ArchiveAnswer }
    /**
     * Reads one change's time, by its key: its folder's name, or `archive/` and its folder's name for an
     * archived change. A request of its own, as only the Spent views that show need it.
     */
    'openspec.timing': { input: { key: string }; output: TimingAnswer }
    /** Whether the panel draws its developer tools: while `pnpm run dev` runs (see `readMode`). */
    'openspec.mode': { output: ModeAnswer }
  }
}
