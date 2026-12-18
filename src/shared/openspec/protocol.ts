// The panel <-> worker contract, declared once: src/panel.tsx asks and src/worker.ts answers.
import type { Change } from '../../changes'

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

declare module 'orca' {
  interface PluginRequests {
    /** Reads the active changes of the worktree focused in Orca. */
    'openspec.changes': { output: ChangesAnswer }
    /** Reads its archived changes. A request of its own, so a long archive can't hold the active ones back. */
    'openspec.archive': { output: ArchiveAnswer }
  }
}
