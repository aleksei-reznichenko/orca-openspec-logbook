import { atom, plugin, read, set } from 'orca'
import type { Change, ForWorkspace, Proposal, ProposalAnswer } from '../../shared/openspec'
import { parseProposal } from '../../shared/openspec'
import { changeKey } from './keys'
import { focusedWorktree } from './memory'
import { sampleProposals } from './sample-proposals'
import { dataSource } from './source'
import { isForAnotherWorktree, reasonOf } from './worktree'

/**
 * What is known of a change's proposal: the worker's last answer, its text parsed once, as it lands (none until a
 * read first works), and the last read's error message, '' once a read works.
 */
export type ProposalRead = {
  answer?: { kind: 'proposal'; text: string; proposal: Proposal } | Exclude<ProposalAnswer, { kind: 'proposal' }>
  error: string
}

/**
 * What reading each change's proposal found, by the change's key (see `changeKey`), while the worktree's changes
 * show. It holds only what a Proposal view draws, and is set only when that changes: a change's proposal is read
 * again each time any file of the change does, its timing log too, and mostly says the same.
 */
export const proposalData = atom<Readonly<Record<string, ProposalRead>>>({})

/**
 * The reads of each change's proposal, by its key: the number of the newest, as only its answer lands, whether it
 * runs, what it was made for (see `versionOf`), `null` once something asks for the proposal to be read again, and
 * whether it failed. Plain values, as nothing draws them.
 */
const proposalReads = new Map<string, { number: number; running: boolean; readFor: string | null; failed: boolean }>()
let newestProposalRead = 0

/** The change, by its key, whose `proposal.md` the last press couldn't open, and why; null for none (see `openProposal`). */
const openFailure = atom<{ key: string; reason: string } | null>(null)
/** The number of the newest press on the button that opens a file: only its failure shows. */
let newestOpen = 0

/**
 * Names the state of a change's folder that its proposal was read in: its last-modified time, which any file of it
 * moves, and whether it has a proposal, as a file that goes away can leave that time as it was.
 */
function versionOf({ lastModified, artifacts }: Change): string {
  return `${lastModified} ${artifacts.find(({ id }) => id === 'proposal')?.status}`
}

/** Whether two reads of a proposal found the same: what is parsed of a text is the same when the text is. */
function isSameRead(a: ProposalRead | undefined, b: ProposalRead): boolean {
  const textOf = ({ answer }: ProposalRead) => (answer?.kind === 'proposal' ? answer.text : undefined)
  return a !== undefined && a.error === b.error && a.answer?.kind === b.answer?.kind && textOf(a) === textOf(b)
}

/**
 * Reads the proposal of the change keyed `key` through the worker into `proposalData`. Only the newest answer for
 * the change lands. A read that fails keeps the proposal an earlier one found, with its message, until a later one
 * works (see `retryProposals`). An answer for a
 * workspace other than the one the panel follows (see `isForAnotherWorktree`) changes nothing that shows, and has
 * the proposal read again, as the focus event that forgets them all may not come. It never rejects.
 */
async function readProposal(key: string, version: string): Promise<void> {
  const run = { number: ++newestProposalRead, running: true, readFor: version as string | null, failed: false }
  proposalReads.set(key, run)
  let found: ProposalRead
  try {
    const { workspaceId, ...answer }: ProposalAnswer & ForWorkspace = await plugin.request('openspec.proposal', { key })
    if (isForAnotherWorktree({ workspaceId })) {
      run.running = false
      run.readFor = null
      return
    }
    found = {
      answer: answer.kind === 'proposal' ? { ...answer, proposal: parseProposal(answer.text) } : answer,
      error: '',
    }
  } catch (error) {
    run.failed = true
    found = { answer: read(proposalData)[key]?.answer, error: reasonOf(error) }
  }
  run.running = false
  // Forgotten since, with its worktree or as its page moved to another key.
  if (proposalReads.get(key) !== run) return
  const known = read(proposalData)
  if (!isSameRead(known[key], found)) set(proposalData, { ...known, [key]: found })
}

/**
 * The Proposal views drawn by the panel's last pass, by their change's key, with what its proposal is read for (see
 * `versionOf`). A plain map, as drawing can't set atoms.
 */
let drawnProposalViews = new Map<string, string>()

/** Starts a new drawing pass: the Proposal views it draws note themselves again (see `noteProposalView`). */
export function startProposalViews(): void {
  drawnProposalViews = new Map()
}

/** Notes, while drawing, that the Proposal view of `change` shows. */
export function noteProposalView(change: Change): void {
  drawnProposalViews.set(changeKey(change), versionOf(change))
}

/**
 * Reads the proposal of each change whose Proposal view the last pass drew (see `noteProposalView`) and that needs
 * it: one never read, one whose change was modified since, or one asked to be read again (see `staleProposals`),
 * unless a read of it runs. It also takes away why a file couldn't be opened once the view that says so is left.
 * Nothing is read while the sample changes show, which have proposals of their own (see `proposalOf`).
 */
export function refreshProposals(): void {
  const failure = read(openFailure)
  if (failure && !drawnProposalViews.has(failure.key)) set(openFailure, null)
  if (read(dataSource) === 'sample') return
  for (const [key, version] of drawnProposalViews) {
    const known = proposalReads.get(key)
    if (known?.running || known?.readFor === version) continue
    void readProposal(key, version)
  }
}

/** Asks for every proposal read before to be read again while its view shows, keeping what shows meanwhile. */
export function staleProposals(): void {
  for (const known of proposalReads.values()) known.readFor = null
}

/**
 * Asks for each proposal whose last read failed to be read again while its view shows: the change says nothing new by
 * itself once the reason is gone, such as a worker that was restarting. `setup` calls it after each reload.
 */
export function retryProposals(): void {
  for (const known of proposalReads.values()) if (known.failed) known.readFor = null
}

/** Drops the reads still running, and what the earlier ones were made for (see `dropReads`). */
export function dropProposalReads(): void {
  proposalReads.clear()
}

/**
 * Forgets the proposals read, and drops the reads still running, as the panel turns to another worktree or to the
 * sample changes. A press that still opens a file no longer counts either: a change there may have the same key.
 */
export function forgetProposals(): void {
  dropProposalReads()
  set(proposalData, {})
  newestOpen += 1
  set(openFailure, null)
}

/**
 * Has what was read of the proposal of the change keyed `from` show for the one keyed `to`, the same change, moved
 * to the archive or back (see `followChange`). The next heartbeat reads it from its new folder, also where the change
 * keyed `to` was read before: what shows is no longer what that read found.
 */
export function moveProposal(from: string, to: string): void {
  const { [from]: found, ...others } = read(proposalData)
  proposalReads.delete(from)
  proposalReads.delete(to)
  if (found) set(proposalData, { ...others, [to]: found })
}

/**
 * What is known of the proposal of the change keyed `key`, for its Proposal view: the sample changes' own while
 * they show, else what reading it found, or undefined before a first read has finished.
 */
export function proposalOf(key: string): ProposalRead | undefined {
  if (read(dataSource) !== 'sample') return read(proposalData)[key]
  const sample = sampleProposals[key]
  return { answer: sample ? { kind: 'proposal', ...sample } : { kind: 'no-proposal' }, error: '' }
}

/**
 * Opens the `proposal.md` of the change keyed `key` in an editor tab of Orca, on the person's press. The worker is told
 * which worktree the panel shows, as Orca may focus another before it looks. Why it couldn't
 * shows in the change's Proposal view (see `openErrorOf`) until the next press, or until that view is left.
 */
export async function openProposal(key: string): Promise<void> {
  const number = ++newestOpen
  if (read(openFailure)) set(openFailure, null)
  try {
    const workspaceId = read(focusedWorktree)?.id
    await plugin.request('openspec.openProposal', { key, ...(workspaceId === undefined ? {} : { workspaceId }) })
  } catch (error) {
    if (number === newestOpen) set(openFailure, { key, reason: reasonOf(error) })
  }
}

/** Why the last press couldn't open the proposal of the change keyed `key`, or '' (see `openProposal`). */
export function openErrorOf(key: string): string {
  const failure = read(openFailure)
  return failure?.key === key ? failure.reason : ''
}
