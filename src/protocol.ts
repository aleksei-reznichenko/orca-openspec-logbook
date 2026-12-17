// The panel <-> worker contract, declared once: src/panel.tsx asks and src/worker.ts answers.
import type { Change } from './changes'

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

declare module 'orca' {
  interface PluginRequests {
    /** Reads the active changes of the worktree focused in Orca. */
    'openspec.changes': { output: ChangesAnswer }
  }
}
