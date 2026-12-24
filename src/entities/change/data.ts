import { atom, plugin, read, set } from 'orca'
import type {
  ArchiveAnswer,
  Change,
  ChangesAnswer,
  ForWorkspace,
  ListInput,
  TimingAnswer,
  Unchanged,
} from '../../shared/openspec'
import { splitArchiveName } from '../../shared/openspec'
import { changeKey, isArchiveOf, readChangeKey } from './keys'
import { focusedWorktree, forgetGone, movePage, shownPage } from './memory'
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
 * answer (null until a read first finishes) and the last read's error message ('' once a read works).
 * The changes themselves go into `panelData`. It holds only what the panel draws: whether a read runs
 * and how many have finished are plain variables (see `worktreeReads`).
 */
type WorktreeData = { answer: ChangesAnswer | null; error: string }
const worktreeData = atom<WorktreeData>({ answer: null, error: '' })

/**
 * Reading its archived changes, while they show or to look for one: the worker's last answer (null
 * until a read first finishes) and the last read's error message ('' once a read works). They are
 * read apart from the active ones, so neither list waits for the other, or goes when it fails.
 */
type ArchiveData = { answer: ArchiveAnswer | null; error: string }
const archiveData = atom<ArchiveData>({ answer: null, error: '' })

/**
 * When each list of the worktree's changes, the active ones and the archived ones, was last synced: the
 * start of the minute its last read that worked landed in, as milliseconds since the epoch, whether it
 * brought the list or confirmed it `unchanged`; `null` until one has. Only the minute is kept, and set
 * only when it differs, so the reads that learn nothing draw the panel again at most once a minute.
 */
export const syncedAt = atom<{ changes: number | null; archive: number | null }>({ changes: null, archive: null })

/**
 * When the sample changes were last loaded, as milliseconds since the epoch: as the panel showed on
 * them, as the person switched to them, or as they pressed Refresh on them. `null` until then. They
 * are never read, so they have no sync (see `syncedAt`).
 */
export const samplesLoadedAt = atom<number | null>(null)

/** Notes that the sample changes were loaded now (see `samplesLoadedAt`). */
export function noteSamplesLoaded(): void {
  set(samplesLoadedAt, Date.now())
}

/** Notes that the list `list` was synced now (see `syncedAt`). */
function noteSynced(list: 'changes' | 'archive'): void {
  const minute = Math.floor(Date.now() / 60_000) * 60_000
  const held = read(syncedAt)
  if (held[list] !== minute) set(syncedAt, { ...held, [list]: minute })
}

/** The number of the newest read: a read's answer lands only while its number is the newest. */
let newestRead = 0

/**
 * Whether the newest read of the active changes still runs, and how many reads of them have finished,
 * the failed ones too. Plain variables, as nothing draws them: in an atom, each read's start and end
 * would draw the whole panel again. The count only grows, across panel runs too where the module stays
 * loaded, as in the tests.
 */
let worktreeReading = false
let worktreeReadsFinished = 0

/**
 * Whether the newest read of the active changes still runs, and how many have finished: what the
 * heartbeat counts from (see `setup`), starting no read while one runs and the next one five
 * heartbeats after the last finished.
 */
export function worktreeReads(): { reading: boolean; finished: number } {
  return { reading: worktreeReading, finished: worktreeReadsFinished }
}

/** Notes that the newest read of the active changes has finished, whether it worked or failed. */
function finishWorktreeRead(): void {
  worktreeReading = false
  worktreeReadsFinished += 1
}

/** The same for the archived changes, and whether that newest read still runs, which nothing draws. */
let newestArchiveRead = 0
let archiveReading = false

/** Whether the newest read of the archived changes still runs: the heartbeat starts no other meanwhile. */
export function archiveReadRunning(): boolean {
  return archiveReading
}

/**
 * The key of the open page whose change was last found in neither list (see `lookForPage` and
 * `settleArchivedPage`), or '' for none: what has the page warn (see `isSought`). Set only when it changes, so
 * further looks that find nothing draw nothing.
 */
const missingPage = atom('')

/** Notes that the open page keyed `key` lacks its change, or, for '', that none does (see `missingPage`). */
function noteMissing(key: string): void {
  if (read(missingPage) !== key) set(missingPage, key)
}

/**
 * The key of the active change that the archive is being looked in for, or '' for none (see `lookForPage`). A plain
 * variable, as nothing draws it. While it is set, every read of the archive that can still land began after the
 * change went missing, so the next one to land says whether the archive has it.
 */
let soughtPage = ''

/** Why a read failed, as its warning says it. */
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/**
 * What a read of a list says to the worker (see `ListInput`): for `fresh`, to read the list afresh,
 * and nothing of the list held; else the version of the list in `held`, the answer the panel holds,
 * when it has one; and else nothing, so the request goes without an input, as it always has.
 */
function listInput(held: ChangesAnswer | ArchiveAnswer | null, fresh: boolean): ListInput | undefined {
  if (fresh) return { fresh: true }
  const have = held?.kind === 'changes' ? held.version : undefined
  return have === undefined ? undefined : { have }
}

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

/** How a list is read: `fresh` for Refresh's read, which the worker answers past what it remembers. */
type ReadOptions = { fresh?: boolean }

/**
 * Reads the focused worktree's active changes through the plugin's worker (src/worker.ts) into
 * `worktreeData` and `panelData`. Each read is numbered, and its answer lands only while it is the
 * newest, so a read begun for a worktree no longer focused, or before a switch to the sample
 * changes, is dropped. A failed read keeps the changes the last read found, and its message shows
 * above them. A read that finds the changes forgets the choices about active changes it no longer
 * finds (see `forgetGone`). It never rejects.
 *
 * A read names the version of the list the panel holds, when it has one, and the worker answers
 * `unchanged` in place of that same list. A read that learns nothing sets nothing, so the panel isn't
 * drawn again: one answered `unchanged`, one that again finds nowhere to read from, for the same
 * reason, and one that fails with the message that already shows. The first two still take a failed
 * read's warning away, and `unchanged` forgets the choices about the changes the list held doesn't
 * have, as every read that works does: the change whose page showed at the last read is kept until a
 * read after its page closes. Every read that lands, `unchanged` too, notes when the list was synced
 * (see `syncedAt`).
 *
 * A `fresh` read, Refresh's, names no list and asks the worker to read past what it remembers, so its
 * answer is the whole list again.
 *
 * An answer for a workspace other than the one the panel follows (see `isForAnotherWorktree`) sets
 * nothing and forgets nothing: the read only counts as finished. The focus event that soon follows reads
 * the newly focused worktree.
 *
 * A read that finds the changes, or confirms them `unchanged`, then looks for the open page's change where the
 * list lacks it (see `lookForPage`). It counts as finished before that, but ends only once the look has. Every
 * read that lands also settles where an archived change's open page belongs (see `settleArchivedPage`).
 */
export async function readWorktree({ fresh = false }: ReadOptions = {}): Promise<void> {
  const number = ++newestRead
  worktreeReading = true
  const input = listInput(read(worktreeData).answer, fresh)
  let answer: (ChangesAnswer | Unchanged) & ForWorkspace
  try {
    answer = await (input ? plugin.request('openspec.changes', input) : plugin.request('openspec.changes'))
  } catch (error) {
    if (number !== newestRead) return
    finishWorktreeRead()
    const reason = reasonOf(error)
    if (read(worktreeData).error !== reason) set(worktreeData, { ...read(worktreeData), error: reason })
    settleArchivedPage()
    return
  }
  if (number !== newestRead) return
  finishWorktreeRead()
  if (isForAnotherWorktree(answer)) return
  noteSynced('changes')
  const held = read(worktreeData)
  if (answer.kind === 'unchanged' || (answer.kind !== 'changes' && answer.kind === held.answer?.kind)) {
    if (held.answer?.kind === 'changes') forgetGone({ found: held.answer.changes.map(changeKey), archived: false })
    if (held.error !== '') set(worktreeData, { ...held, error: '' })
    settleArchivedPage()
    await lookForPage({ fresh })
    return
  }
  if (answer.kind === 'changes') forgetGone({ found: answer.changes.map(changeKey), archived: false })
  set(panelData, { ...read(panelData), changes: answer.kind === 'changes' ? answer.changes : [] })
  set(worktreeData, { answer, error: '' })
  settleArchivedPage()
  await lookForPage({ fresh })
}

/**
 * Looks in the archive for the change of an active change's open page, which the active changes just read lack, as
 * one does that was archived since. It reads the archive for that, and `endLook` moves the page once that read, or
 * a later one, lands. What the panel held of the archive before says nothing: it may be older than the move, and
 * hold only an older change of the same name. A look still running for the same change is left to finish, so an
 * archive that takes long to read isn't asked again and again.
 *
 * `readWorktree` calls it as each read lands, so it looks again on every reload while the page warns. With the
 * change among the active ones, the page lacks nothing, and a look still running for it is dropped.
 */
async function lookForPage({ fresh }: { fresh: boolean }): Promise<void> {
  if (read(worktreeData).answer?.kind !== 'changes') return
  const key = read(shownPage)
  if (key === '' || readChangeKey(key).archived) return
  if (read(panelData).changes.some((change) => changeKey(change) === key)) {
    soughtPage = ''
    noteMissing('')
    return
  }
  if (soughtPage === key) return
  soughtPage = key
  await readArchived({ fresh })
}

/**
 * Ends a look for the open page's change (see `lookForPage`), if one runs, as a read of the archive lands, `failed`
 * or not: the page moves to the archived change, the newest of its name, or, where the archive has none or couldn't
 * be read, it warns (see `isSought`). A page closed or left for another since stays as it is.
 */
function endLook({ failed }: { failed: boolean }): void {
  const key = soughtPage
  soughtPage = ''
  if (key === '' || key !== read(shownPage)) return
  const found = failed ? undefined : read(panelData).archive.find(({ name }) => isArchiveOf(name, key))
  if (found) followChange(key, changeKey(found))
  else noteMissing(key)
}

/**
 * Whether an archived change in the folder `folder` would be in the list of them that the panel holds. The worker
 * leaves out the oldest where they are too many for one answer (`older` counts them), so one missing from the list
 * may still be in the archive, unless its date is after that of the last one listed. Those of one day are ordered
 * by their logs, so one of the last one's own day may be left out too.
 */
function wouldBeListed(folder: string): boolean {
  if (archiveListState().older === 0) return true
  const last = read(panelData).archive.at(-1)
  const dateOf = (name: string) => splitArchiveName(name).date ?? ''
  return last !== undefined && dateOf(folder) > dateOf(last.name)
}

/**
 * Says where the open page of an archived change belongs, as a read of either list lands: it stays while the archive
 * has the change. Where the archive lacks it and an active change has its folder's name, whole or else without the
 * date, as after an archive undone, the page moves to that change; and where neither has it, it warns (see
 * `isSought`). It warns too, and doesn't move, where the change may only be too old to be listed (see
 * `wouldBeListed`): the active change of its name is then another one.
 *
 * A reload reads both lists at once, so it waits for the last of them to land: the page then neither warns for the
 * moment between the two, nor goes by a list that is behind the other.
 */
function settleArchivedPage(): void {
  const key = read(shownPage)
  if (!readChangeKey(key).archived || worktreeReading || archiveReading) return
  if (archiveListState().kind !== 'changes') return
  const { changes, archive } = read(panelData)
  if (archive.some((change) => changeKey(change) === key)) {
    noteMissing('')
    return
  }
  const folder = key.slice('archive/'.length)
  const found = changes.find(({ name }) => name === folder) ?? changes.find(({ name }) => isArchiveOf(folder, name))
  if (found && wouldBeListed(folder)) followChange(key, changeKey(found))
  else noteMissing(key)
}

/**
 * Has the open page keyed `from` show the change keyed `to`, the same change where a read found it (see
 * `movePage`). What was read of its time goes along, to be read again by the next heartbeat (see `refreshTimes`),
 * so its Spent view shows at once.
 */
function followChange(from: string, to: string): void {
  const { [from]: time, ...times } = read(timingData)
  if (time) set(timingData, { ...times, [to]: { ...time, reading: false, readAt: null } })
  movePage(from, to)
  noteMissing('')
}

/**
 * Reads the list that the open page's change belongs in at once, where that list was read without it and isn't being
 * read: for a page that opens. The Sessions footer can name a change that the lists don't have yet, or no longer
 * have, as it is read apart from them, and its page would otherwise wait for the next reload. What a look found
 * before the page opened no longer counts (see `missingPage`), nor does one still running.
 *
 * It doesn't look in the archive itself (see `lookForPage`): a change just created would be looked for there while
 * only its list is behind.
 */
export function readOpenPage(): void {
  soughtPage = ''
  noteMissing('')
  const key = read(shownPage)
  if (key === '' || read(dataSource) === 'sample') return
  const { archived } = readChangeKey(key)
  const { changes, archive } = read(panelData)
  if ((archived ? archiveListState() : activeListState()).kind !== 'changes') return
  if ((archived ? archive : changes).some((change) => changeKey(change) === key)) return
  if (archived ? archiveReading : worktreeReading) return
  void (archived ? readArchived() : readWorktree())
}

/**
 * Whether the page keyed `key`, whose change isn't in the list it shows from, may still find it, so it shows a busy
 * indicator and doesn't warn: while that list is unread, or was read without it but the other list hasn't been
 * looked in yet (see `lookForPage` and `settleArchivedPage`). False once neither has it, after a failed read, and
 * where there is nowhere to read from, the sample changes included.
 */
export function isSought(key: string): boolean {
  if (read(dataSource) === 'sample') return false
  const list = readChangeKey(key).archived ? archiveListState() : activeListState()
  return isUnread(list) || (list.kind === 'changes' && list.error === '' && read(missingPage) !== key)
}

/**
 * Reads its archived changes into `archiveData` and `panelData`, as `readWorktree` does the active ones. Each read
 * that lands ends a look for an active change's open page, if one runs (see `endLook`), and one that works settles
 * where an archived change's belongs (see `settleArchivedPage`).
 */
export async function readArchived({ fresh = false }: ReadOptions = {}): Promise<void> {
  const number = ++newestArchiveRead
  archiveReading = true
  const input = listInput(read(archiveData).answer, fresh)
  let answer: (ArchiveAnswer | Unchanged) & ForWorkspace
  try {
    answer = await (input ? plugin.request('openspec.archive', input) : plugin.request('openspec.archive'))
  } catch (error) {
    if (number !== newestArchiveRead) return
    archiveReading = false
    const reason = reasonOf(error)
    if (read(archiveData).error !== reason) set(archiveData, { ...read(archiveData), error: reason })
    endLook({ failed: true })
    return
  }
  if (number !== newestArchiveRead) return
  archiveReading = false
  if (isForAnotherWorktree(answer)) {
    // It says nothing of this worktree's archive: the next reload looks again.
    soughtPage = ''
    return
  }
  noteSynced('archive')
  const held = read(archiveData)
  if (answer.kind === 'unchanged' || (answer.kind !== 'changes' && answer.kind === held.answer?.kind)) {
    if (held.answer?.kind === 'changes') forgetGone({ found: held.answer.changes.map(changeKey), archived: true })
    if (held.error !== '') set(archiveData, { ...held, error: '' })
    endLook({ failed: false })
    settleArchivedPage()
    return
  }
  if (answer.kind === 'changes') forgetGone({ found: answer.changes.map(changeKey), archived: true })
  set(panelData, { ...read(panelData), archive: answer.kind === 'changes' ? answer.changes : [] })
  set(archiveData, { answer, error: '' })
  endLook({ failed: false })
  settleArchivedPage()
}

/**
 * Drops the reads still running: their answers won't land, and none counts as running any more. `setup`
 * calls it first, as a plain variable outlives a panel run where the module stays loaded, as in the
 * tests, while an atom starts over.
 */
export function dropReads(): void {
  newestRead += 1
  worktreeReading = false
  newestArchiveRead += 1
  archiveReading = false
  soughtPage = ''
  newestTimingReads.clear()
}

/**
 * Forgets what reading the worktree's changes found, the archived ones too, and drops any read still
 * running, so each list waits for its next read, as for its first.
 */
export function forgetWorktree(): void {
  dropReads()
  set(worktreeData, { answer: null, error: '' })
  set(archiveData, { answer: null, error: '' })
  set(syncedAt, { changes: null, archive: null })
  set(panelData, { changes: [], archive: [] })
  set(timingData, {})
  noteMissing('')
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
 * that fails keeps the answer an earlier read gave, if any, and its message. An answer for a workspace
 * other than the one the panel follows (see `isForAnotherWorktree`) keeps both too, and asks for the
 * change to be read again (`readAt: null`), as the focus event that empties `timingData` may not come.
 * It never rejects.
 */
export async function readChangeTime(key: string, busyMs: number | undefined): Promise<void> {
  const number = ++timingReads
  newestTimingReads.set(key, number)
  const known = read(timingData)[key]
  set(timingData, {
    ...read(timingData),
    [key]: { ...known, error: known?.error ?? '', reading: true, readAt: busyMs },
  })
  const land = (result: Pick<TimingRead, 'answer' | 'error'>, readAt: TimingRead['readAt'] = busyMs) => {
    if (newestTimingReads.get(key) !== number) return
    const now = read(timingData)[key]
    set(timingData, { ...read(timingData), [key]: { ...now, ...result, reading: false, readAt } })
  }
  try {
    const answer = await plugin.request('openspec.timing', { key })
    if (isForAnotherWorktree(answer)) {
      const kept = read(timingData)[key]
      land({ answer: kept?.answer, error: kept?.error ?? '' }, null)
    } else land({ answer, error: '' })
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
