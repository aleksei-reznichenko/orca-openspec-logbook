import { read } from 'orca'
import type { ForWorkspace } from '../../shared/openspec'
import { focusedWorktree } from './memory'

// What every read of the focused worktree needs, whatever it reads.

/** Why a read failed, as its warning says it. */
export const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Whether `answer` was read for a workspace other than the one the panel follows (see `focusedWorktree`):
 * Orca tells the panel of a new focus from a debounce, after the worker may already answer for it. False
 * when the panel can't tell: for an answer that names no workspace, as a test may write it, before
 * Orca's first context, and for a context without an id. Dropping an answer on doubt could leave the
 * panel reading forever with nothing to show.
 */
export function isForAnotherWorktree(answer: ForWorkspace): boolean {
  if (answer.workspaceId === undefined) return false
  const focused = read(focusedWorktree)
  if (focused === undefined) return false
  if (focused === null) return answer.workspaceId !== null
  return focused.id !== undefined && answer.workspaceId !== focused.id
}
