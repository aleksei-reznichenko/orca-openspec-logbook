import { atom, plugin, read, set } from 'orca'
import type { ForWorkspace } from '../../shared/openspec'

/** The focused workspace's note, as the last read that worked gave it, or '' for none, and until one has. */
const note = atom('')

/**
 * What the reads need to know of the rest of the panel, which this slice can't look up itself: whether the note can
 * show now, as nothing reads it for a hidden panel or a page without it, and whether an answer was read for a
 * workspace other than the one the panel follows, as such an answer changes nothing.
 */
export type NoteReadsContext = {
  canShow: () => boolean
  isForAnotherWorktree: (answer: ForWorkspace) => boolean
}
let context: NoteReadsContext = {
  canShow: () => false,
  isForAnotherWorktree: () => false,
}

/**
 * The number of the newest run of reads, whose answers alone land; that run, until it ends; whether another read is
 * due, in that run or, for one asked for while the note can't show, once it can; and how many runs have ended. Plain variables, as nothing draws them.
 */
let newestRun = 0
let running: Promise<void> | null = null
let due = false
let finished = 0

/** The focused workspace's note, on one line, or '' while it has none, or none was read yet. */
export function workspaceNote(): string {
  return read(note)
}

/** Drops the read still running, if any: its answer won't land, and no other is due after it. */
function dropRead(): void {
  newestRun += 1
  running = null
  due = false
}

/**
 * Starts a run of the panel, in the `given` context, with no read running: `setup` calls it first, as a variable
 * outlives a run where the module stays loaded, as in the tests.
 */
export function startNoteReads(given: NoteReadsContext): void {
  context = given
  dropRead()
}

/** Forgets the note, and drops any read still running, as when the panel follows another workspace. */
export function forgetNote(): void {
  dropRead()
  if (read(note) !== '') set(note, '')
}

/** Whether a read of the note runs, whether another is due, and how many have ended: what the heartbeat goes by (see `setup`). */
export function noteReads(): {
  reading: boolean
  due: boolean
  finished: number
} {
  return { reading: running !== null, due, finished }
}

/** Reads the note while a read is due, as the run numbered `number`. It never rejects. */
async function readWhileDue(number: number): Promise<void> {
  while (due && context.canShow()) {
    due = false
    try {
      const answer = await plugin.request('openspec.note')
      if (number !== newestRun) return
      // An equal note draws nothing.
      if (!context.isForAnotherWorktree(answer) && answer.note !== read(note))
        set(note, answer.note)
    } catch {
      // The note last read stays, with no warning: the worker logs why (see src/worker.ts).
      if (number !== newestRun) return
    }
  }
  running = null
  finished += 1
}

/**
 * Reads the focused workspace's note through the plugin's worker (see `workspaceNote`). One read runs at a time, as
 * each starts a program: asked for again meanwhile, however often, it reads once more after the one that runs, and
 * ends after that. Asked for while the note can't show, it reads nothing, and is due once it can. A failed read keeps
 * the note. It never rejects.
 */
export function readNote(): Promise<void> {
  due = true
  if (!context.canShow()) return Promise.resolve()
  running ??= readWhileDue(++newestRun)
  return running
}
