import { atom, plugin, read, set } from 'orca'
import type { ArchiveAnswer, Change, ChangesAnswer, TimingAnswer } from '../../shared/openspec'
import { changeKey } from './keys'
import { forgetGone } from './memory'
import { sampleArchivedChanges, sampleChanges, sampleTimings } from './samples'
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
  newestTimingReads.clear()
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
  set(timingData, {})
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

/**
 * Reading one change's time, by the change's key (see `changeKey`): the worker's last answer (none until
 * a read first finishes), the last read's error message ('' once a read works), whether a read runs,
 * and the change's busy time when the last read began, `readAt`, which says whether the answer is still
 * current (see `refreshTimes`): `null` once something asks for it to be read again.
 */
export type TimingRead = { answer?: TimingAnswer; error: string; reading: boolean; readAt: number | undefined | null }

/** What reading each change's time found, by its key, while the worktree's changes show. */
export const timingData = atom<Readonly<Record<string, TimingRead>>>({})

/** The number of the newest read of each change's time, by its key: only its answer lands. */
const newestTimingReads = new Map<string, number>()
let timingReads = 0

/**
 * Reads the time of the change keyed `key`, whose busy time is `busyMs`, through the worker into
 * `timingData`, numbered as the other reads are, so only the newest answer for the change lands. A read
 * that fails keeps the answer an earlier read gave, if any, and its message. It never rejects.
 */
export async function readChangeTime(key: string, busyMs: number | undefined): Promise<void> {
  const number = ++timingReads
  newestTimingReads.set(key, number)
  const known = read(timingData)[key]
  set(timingData, {
    ...read(timingData),
    [key]: { ...known, error: known?.error ?? '', reading: true, readAt: busyMs },
  })
  const land = (result: Pick<TimingRead, 'answer' | 'error'>) => {
    if (newestTimingReads.get(key) !== number) return
    const now = read(timingData)[key]
    set(timingData, { ...read(timingData), [key]: { ...now, ...result, reading: false, readAt: busyMs } })
  }
  try {
    land({ answer: await plugin.request('openspec.timing', { key }), error: '' })
  } catch (error) {
    land({ answer: read(timingData)[key]?.answer, error: reasonOf(error) })
  }
}

/**
 * The Spent views drawn by the panel's last pass, by their change's key, with the change's busy time:
 * `noteSpentView` fills it as they draw. A plain map, not an atom, as drawing can't set atoms.
 */
let drawnSpentViews = new Map<string, number | undefined>()

/** Starts a new drawing pass: the Spent views it draws note themselves again (see `noteSpentView`). */
export function startDrawing(): void {
  drawnSpentViews = new Map()
}

/** Notes, while drawing, that the Spent view of the change keyed `key`, whose busy time is `busyMs`, shows. */
export function noteSpentView(key: string, busyMs: number | undefined): void {
  drawnSpentViews.set(key, busyMs)
}

/**
 * Reads the time of each change whose Spent view the last pass drew (see `noteSpentView`) and that needs
 * it: one never read, one whose busy time changed since its last read, or one asked to be read again
 * (see `staleTimes`), unless a read of it runs. Nothing while the sample changes show, whose time comes
 * with them (see `timingOf`).
 */
export function refreshTimes(): void {
  if (read(dataSource) === 'sample') return
  const known = read(timingData)
  for (const [key, busyMs] of drawnSpentViews) {
    const data = known[key]
    if (data?.reading || (data && data.readAt === busyMs)) continue
    void readChangeTime(key, busyMs)
  }
}

/** Asks for every change's time read before to be read again while its Spent view shows, keeping what shows meanwhile. */
export function staleTimes(): void {
  set(
    timingData,
    Object.fromEntries(Object.entries(read(timingData)).map(([key, data]) => [key, { ...data, readAt: null }]))
  )
}

/**
 * What is known of the time of the change keyed `key`, for its Spent view: the sample changes' own
 * breakdowns while they show (see `sampleTimings`), else what reading it found (see `timingData`), or
 * undefined before any read began.
 */
export function timingOf(key: string): TimingRead | undefined {
  if (read(dataSource) === 'sample') {
    const breakdown = sampleTimings[key]
    const answer: TimingAnswer = breakdown ? { kind: 'timing', breakdown } : { kind: 'no-log' }
    return { answer, error: '', reading: false, readAt: breakdown?.ms }
  }
  return read(timingData)[key]
}
