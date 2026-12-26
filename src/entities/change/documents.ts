import { atom, plugin, read, set } from 'orca'
import type {
  Change,
  Design,
  DocumentAnswer,
  DocumentId,
  ForWorkspace,
  Proposal,
} from '../../shared/openspec'
import {
  documentFiles,
  parseDesign,
  parseProposal,
} from '../../shared/openspec'
import { changeKey } from './keys'
import { focusedWorktree } from './memory'
import { sampleDesigns } from './sample-designs'
import { sampleProposals } from './sample-proposals'
import { dataSource } from './source'
import { isForAnotherWorktree, reasonOf } from './worktree'

/** What each of a change's documents is parsed to. */
export type ParsedDocument = { proposal: Proposal; design: Design }

/** A document's text, and what it is parsed to. */
type Shown<Id extends DocumentId> = {
  kind: 'document'
  text: string
  parsed: ParsedDocument[Id]
}

/**
 * What is known of one of a change's documents: the worker's last answer, its text parsed once, as it lands (none
 * until a read first works), and the last read's error message, '' once a read works.
 */
export type DocumentRead<Id extends DocumentId = DocumentId> = {
  answer?: Shown<Id> | Exclude<DocumentAnswer, { kind: 'document' }>
  error: string
}

/** How each document is parsed. */
const parsers: { [Id in DocumentId]: (text: string) => ParsedDocument[Id] } = {
  proposal: parseProposal,
  design: parseDesign,
}

/** The sample changes' own documents, by the change's key. */
const sampleDocuments: {
  [Id in DocumentId]: Readonly<Record<string, string>>
} = {
  proposal: sampleProposals,
  design: sampleDesigns,
}

/** The ids of the documents, in the order of their artifacts. */
const documentIds = Object.keys(documentFiles) as DocumentId[]

/** Names one of a change's documents, `document` of the change keyed `key`, among all that are read. */
const documentKey = (key: string, document: DocumentId) => `${document}\n${key}`

/**
 * What reading each change's documents found, by document and change (see `documentKey`), while the worktree's changes
 * show. It holds only what a document's view draws, and is set only when that changes: a document is read
 * again each time any file of the change does, its timing log too, and mostly says the same.
 */
export const documentData = atom<Readonly<Record<string, DocumentRead>>>({})

/**
 * The reads of each document (see `documentKey`): the number of the newest, as only its answer lands, whether it
 * runs, what it was made for (see `versionOf`), `null` once something asks for the document to be read again, and
 * whether it failed. Plain values, as nothing draws them.
 */
const documentReads = new Map<
  string,
  { number: number; running: boolean; readFor: string | null; failed: boolean }
>()
let newestDocumentRead = 0

/** The document (see `documentKey`) that the last press couldn't open, and why; null for none (see `openDocument`). */
const openFailure = atom<{ of: string; reason: string } | null>(null)
/** The number of the newest press on the button that opens a file: only its failure shows. */
let newestOpen = 0

/**
 * Names the state of a change's folder that `document` was read in: its last-modified time, which any file of it
 * moves, and whether it has the document, as a file that goes away can leave that time as it was.
 */
function versionOf(
  { lastModified, artifacts }: Change,
  document: DocumentId
): string {
  return `${lastModified} ${artifacts.find(({ id }) => id === document)?.status}`
}

/** Whether two reads of a document found the same: what is parsed of a text is the same when the text is. */
function isSameRead(a: DocumentRead | undefined, b: DocumentRead): boolean {
  const textOf = ({ answer }: DocumentRead) =>
    answer?.kind === 'document' ? answer.text : undefined
  return (
    a !== undefined
    && a.error === b.error
    && a.answer?.kind === b.answer?.kind
    && textOf(a) === textOf(b)
  )
}

/** A document's view that the panel drew: which it is, and what the document is read for (see `versionOf`). */
type DrawnView = { key: string; document: DocumentId; version: string }

/**
 * Reads one of a change's documents through the worker into `documentData`. Only the newest answer for it
 * lands. A read that fails keeps what an earlier one found, with its message, until a later one
 * works (see `retryDocuments`). An answer for a
 * workspace other than the one the panel follows (see `isForAnotherWorktree`) changes nothing that shows, and has
 * the document read again, as the focus event that forgets them all may not come. It never rejects.
 */
async function readDocument({
  key,
  document,
  version,
}: DrawnView): Promise<void> {
  const of = documentKey(key, document)
  const run = {
    number: ++newestDocumentRead,
    running: true,
    readFor: version as string | null,
    failed: false,
  }
  documentReads.set(of, run)
  let found: DocumentRead
  try {
    const { workspaceId, ...answer }: DocumentAnswer & ForWorkspace =
      await plugin.request('openspec.document', {
        key,
        document,
      })
    if (isForAnotherWorktree({ workspaceId })) {
      run.running = false
      run.readFor = null
      return
    }
    found = {
      answer:
        answer.kind === 'document'
          ? { ...answer, parsed: parsers[document](answer.text) }
          : answer,
      error: '',
    }
  } catch (error) {
    run.failed = true
    found = { answer: read(documentData)[of]?.answer, error: reasonOf(error) }
  }
  run.running = false
  // Forgotten since, with its worktree or as its page moved to another key.
  if (documentReads.get(of) !== run) return
  const known = read(documentData)
  if (!isSameRead(known[of], found))
    set(documentData, { ...known, [of]: found })
}

/** The documents' views drawn by the panel's last pass (see `documentKey`). A plain map, as drawing can't set atoms. */
let drawnViews = new Map<string, DrawnView>()

/** Starts a new drawing pass: the documents' views it draws note themselves again (see `noteDocumentView`). */
export function startDocumentViews(): void {
  drawnViews = new Map()
}

/** Notes, while drawing, that the view of `document` of `change` shows. */
export function noteDocumentView(change: Change, document: DocumentId): void {
  const key = changeKey(change)
  drawnViews.set(documentKey(key, document), {
    key,
    document,
    version: versionOf(change, document),
  })
}

/**
 * Reads each document whose view the last pass drew (see `noteDocumentView`) and that needs
 * it: one never read, one whose change was modified since, or one asked to be read again (see `staleDocuments`),
 * unless a read of it runs. It also takes away why a file couldn't be opened once the view that says so is left.
 * Nothing is read while the sample changes show, which have documents of their own (see `documentOf`).
 */
export function refreshDocuments(): void {
  const failure = read(openFailure)
  if (failure && !drawnViews.has(failure.of)) set(openFailure, null)
  if (read(dataSource) === 'sample') return
  for (const [of, view] of drawnViews) {
    const known = documentReads.get(of)
    if (known?.running || known?.readFor === view.version) continue
    void readDocument(view)
  }
}

/** Asks for every document read before to be read again while its view shows, keeping what shows meanwhile. */
export function staleDocuments(): void {
  for (const known of documentReads.values()) known.readFor = null
}

/**
 * Asks for each document whose last read failed to be read again while its view shows: the change says nothing new by
 * itself once the reason is gone, such as a worker that was restarting. `setup` calls it after each reload.
 */
export function retryDocuments(): void {
  for (const known of documentReads.values())
    if (known.failed) known.readFor = null
}

/** Drops the reads still running, and what the earlier ones were made for (see `dropReads`). */
export function dropDocumentReads(): void {
  documentReads.clear()
}

/**
 * Forgets the documents read, and drops the reads still running, as the panel turns to another worktree or to the
 * sample changes. A press that still opens a file no longer counts either: a change there may have the same key.
 */
export function forgetDocuments(): void {
  dropDocumentReads()
  set(documentData, {})
  newestOpen += 1
  set(openFailure, null)
}

/**
 * Has what was read of the documents of the change keyed `from` show for the one keyed `to`, the same change, moved
 * to the archive or back (see `followChange`). The next heartbeat reads the one that shows from its new folder, also
 * where the change keyed `to` was read before: what shows is no longer what that read found.
 */
export function moveDocuments(from: string, to: string): void {
  const known = { ...read(documentData) }
  let moved = false
  for (const document of documentIds) {
    const [old, current] = [
      documentKey(from, document),
      documentKey(to, document),
    ]
    documentReads.delete(old)
    documentReads.delete(current)
    const found = known[old]
    if (!found) continue
    delete known[old]
    known[current] = found
    moved = true
  }
  if (moved) set(documentData, known)
}

/** The sample documents parsed so far, each once, by document and change (see `documentKey`). */
const parsedSamples = new Map<string, DocumentRead>()

/**
 * What is known of `document` of the change keyed `key`, for its view: the sample changes' own while
 * they show, else what reading it found, or undefined before a first read has finished.
 */
export function documentOf<Id extends DocumentId>(
  key: string,
  document: Id
): DocumentRead<Id> | undefined {
  const of = documentKey(key, document)
  // Each entry is what `document`'s own parser made, which its key names but its type can't say.
  if (read(dataSource) !== 'sample')
    return read(documentData)[of] as DocumentRead<Id> | undefined
  const known = parsedSamples.get(of)
  if (known) return known as DocumentRead<Id>
  const text = sampleDocuments[document][key]
  const sample: DocumentRead<Id> = {
    answer:
      text === undefined
        ? { kind: 'no-document' }
        : { kind: 'document', text, parsed: parsers[document](text) },
    error: '',
  }
  parsedSamples.set(of, sample)
  return sample
}

/**
 * Opens `document` of the change keyed `key` in an editor tab of Orca, on the person's press. The worker is told
 * which worktree the panel shows, as Orca may focus another before it looks. Why it couldn't
 * shows in the document's view (see `openErrorOf`) until the next press, or until that view is left.
 */
export async function openDocument(
  key: string,
  document: DocumentId
): Promise<void> {
  const number = ++newestOpen
  if (read(openFailure)) set(openFailure, null)
  try {
    const workspaceId = read(focusedWorktree)?.id
    await plugin.request('openspec.openDocument', {
      key,
      document,
      ...(workspaceId === undefined ? {} : { workspaceId }),
    })
  } catch (error) {
    if (number === newestOpen)
      set(openFailure, {
        of: documentKey(key, document),
        reason: reasonOf(error),
      })
  }
}

/** Why the last press couldn't open `document` of the change keyed `key`, or '' (see `openDocument`). */
export function openErrorOf(key: string, document: DocumentId): string {
  const failure = read(openFailure)
  return failure?.of === documentKey(key, document) ? failure.reason : ''
}
