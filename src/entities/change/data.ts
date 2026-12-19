import { atom, plugin, read, set } from 'orca'
import type { ArchiveAnswer, Change, ChangesAnswer } from '../../shared/openspec'
import { changeKey } from './keys'
import { forgetGone } from './memory'
import { sampleArchivedChanges, sampleChanges } from './samples'
import { dataSource } from './source'

/**
 * The active and archived changes the panel shows: the sample ones, or the focused worktree's while
 * those show, as the last read found them.
 */
export const panelData = atom<{ changes: readonly Change[]; archive: readonly Change[] }>({
  changes: sampleChanges,
  archive: sampleArchivedChanges,
})

/**
 * Reading the focused worktree's active changes, while the worktree's changes show: the worker's last
 * answer (null until a read first finishes), whether a read is running, the last read's error message
 * ('' once a read works), and how many reads have finished, which the heartbeat counts from. The
 * changes themselves go into `panelData`.
 */
type WorktreeData = { answer: ChangesAnswer | null; reading: boolean; error: string; finished: number }
export const worktreeData = atom<WorktreeData>({ answer: null, reading: false, error: '', finished: 0 })

/**
 * Reading its archived changes, while the Archived tab shows too: the worker's last answer (null
 * until a read first finishes) and the last read's error message ('' once a read works). They are
 * read apart from the active ones, so neither list waits for the other, or goes when it fails.
 */
type ArchiveData = { answer: ArchiveAnswer | null; error: string }
const archiveData = atom<ArchiveData>({ answer: null, error: '' })

/** The number of the newest read: a read's answer lands only while its number is the newest. */
let newestRead = 0

/** The same for the archived changes, and whether that newest read still runs, which nothing draws. */
let newestArchiveRead = 0
let archiveReading = false

/** Whether the newest read of the archived changes still runs: the heartbeat starts no other meanwhile. */
export function archiveReadRunning(): boolean {
  return archiveReading
}

/** Why a read failed, as its warning says it. */
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * Reads the focused worktree's active changes through the plugin's worker (src/worker.ts) into
 * `worktreeData` and `panelData`. Each read is numbered, and its answer lands only while it is the
 * newest, so a read begun for a worktree no longer focused, or before a switch to the sample
 * changes, is dropped. A failed read keeps the changes the last read found, and its message shows
 * above them. A read that finds the changes forgets the choices about active changes it no longer
 * finds (see `forgetGone`). It never rejects.
 */
export async function readWorktree(): Promise<void> {
  const number = ++newestRead
  set(worktreeData, { ...read(worktreeData), reading: true })
  let answer: ChangesAnswer
  try {
    answer = await plugin.request('openspec.changes')
  } catch (error) {
    if (number !== newestRead) return
    const data = read(worktreeData)
    set(worktreeData, { ...data, reading: false, error: reasonOf(error), finished: data.finished + 1 })
    return
  }
  if (number !== newestRead) return
  if (answer.kind === 'changes') forgetGone({ found: answer.changes.map(changeKey), archived: false })
  set(panelData, { ...read(panelData), changes: answer.kind === 'changes' ? answer.changes : [] })
  set(worktreeData, { answer, reading: false, error: '', finished: read(worktreeData).finished + 1 })
}

/** Reads its archived changes into `archiveData` and `panelData`, as `readWorktree` does the active ones. */
export async function readArchived(): Promise<void> {
  const number = ++newestArchiveRead
  archiveReading = true
  let answer: ArchiveAnswer
  try {
    answer = await plugin.request('openspec.archive')
  } catch (error) {
    if (number !== newestArchiveRead) return
    archiveReading = false
    set(archiveData, { ...read(archiveData), error: reasonOf(error) })
    return
  }
  if (number !== newestArchiveRead) return
  archiveReading = false
  if (answer.kind === 'changes') forgetGone({ found: answer.changes.map(changeKey), archived: true })
  set(panelData, { ...read(panelData), archive: answer.kind === 'changes' ? answer.changes : [] })
  set(archiveData, { answer, error: '' })
}

/** Drops the reads still running: their answers won't land. */
export function dropReads(): void {
  newestRead += 1
  newestArchiveRead += 1
  archiveReading = false
}

/**
 * Forgets what reading the worktree's changes found, the archived ones too, and drops any read still
 * running, so each list waits for its next read, as for its first.
 */
export function forgetWorktree(): void {
  dropReads()
  set(worktreeData, { answer: null, reading: false, error: '', finished: read(worktreeData).finished })
  set(archiveData, { answer: null, error: '' })
  set(panelData, { changes: [], archive: [] })
}

/** What a list of changes can show: see `activeListState` and `archiveListState`. */
export type ListState = { kind?: ChangesAnswer['kind']; older: number; error: string }

/** Whether a list's changes haven't been read yet: no read has answered, nor failed. */
export function isUnread({ kind, error }: ListState): boolean {
  return kind === undefined && error === ''
}

/**
 * What is known of the active changes: the kind of answer the last read that worked gave, or undefined
 * before one has, and the last read's error message, '' once a read works. The sample changes are
 * always there.
 */
export function activeListState(): ListState {
  if (read(dataSource) === 'sample') return { kind: 'changes', older: 0, error: '' }
  const { answer, error } = read(worktreeData)
  return { kind: answer?.kind, older: 0, error }
}

/**
 * What is known of the archived changes, as `activeListState` says it of the active ones, and how many
 * older archived changes the worker left out.
 */
export function archiveListState(): ListState {
  if (read(dataSource) === 'sample') return { kind: 'changes', older: 0, error: '' }
  const active = read(worktreeData)
  const { answer, error } = read(archiveData)
  // Both lists are in one folder, so what keeps the active changes from being read keeps the archived
  // ones too: no need to wait for the archive's own answer to say so.
  const kind = answer?.kind ?? (active.answer?.kind === 'changes' ? undefined : active.answer?.kind)
  return { kind, older: answer && 'older' in answer ? answer.older : 0, error }
}
