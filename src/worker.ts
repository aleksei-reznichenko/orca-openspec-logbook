// The plugin's worker. Orca starts it on the panel's first `plugin.request`, transpiling this file
// as it loads, and runs it in a Node.js process of its own with the person's access. It writes no file,
// and reads only the focused worktree's `openspec` folder and the plugin's own.
//
// For the Sessions footer it asks Orca which chats with coding agents the focused worktree has, open and
// closed: their titles, agents, states, ids and times, never what was said in them. It neither logs nor keeps them.
// When the person presses a chat's button there, it has Orca show that chat's terminal, and when they press the
// button of a change's proposal or design, it has Orca open that file in an editor tab. That is all it does with
// `workspace:write`, which would also let it rename workspaces, hide projects and run Orca's own actions.
//
// For the workspace's note, which Orca gives plugins in no other way, it starts Orca's CLI (see src/installer/note.ts):
// `orca worktree show`, for the focused workspace alone, each time the panel asks, which it does every few seconds while
// its tabs show. That changes nothing, and only the note's first paragraph goes to the panel. It neither logs nor
// keeps it.
//
// For the About page (see src/installer/) it also starts Claude Code's and Orca's CLIs and asks GitHub for the
// latest release: to find out versions, which changes nothing, and, only for a request that the page's buttons
// send, to install or update the timing hook or the plugin.
import { readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { env, platform } from 'node:process'
import { fileURLToPath } from 'node:url'
import type { OrcaWorkerApi } from 'orca/worker'
import type { Machine } from './installer'
import { installer, programRunner, readNote, readVersions } from './installer'
import type { ReaderMemory, SessionsMemory } from './openspec-reader'
import {
  findDocument,
  readArchive,
  readChanges,
  readDocument,
  readerMemory,
  readSessions,
  readTiming,
  sessionsMemory,
} from './openspec-reader'
import type {
  ArchiveAnswer,
  Change,
  ChangesAnswer,
  ChatStatus,
  ChatsAnswer,
  DocumentAnswer,
  DocumentId,
  ForWorkspace,
  InstallAnswer,
  ModeAnswer,
  NoteAnswer,
  TimingAnswer,
  Unchanged,
  VersionsAnswer,
} from './shared/openspec'
import {
  chatLimits,
  chatStatuses,
  documentFiles,
  isDocumentId,
} from './shared/openspec'

/** Whether `path` is a folder: `false` when nothing is there or it is a file. */
async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'ENOENT') return false
    throw error
  }
}

/** The folder the plugin runs from. */
const pluginRoot = fileURLToPath(new URL('..', import.meta.url))

/** The marker `pnpm run dev` writes in the plugin's folder while it runs (see scripts/dev.mjs). */
const devToolsMarker = `${pluginRoot}.orca/dev-tools`

/** The version in the plugin's manifest, `orca-plugin.json` in the folder `root`, or `undefined` when it can't be read. */
export async function readOwnVersion(
  root: string
): Promise<string | undefined> {
  try {
    const { version } = JSON.parse(
      await readFile(`${root}orca-plugin.json`, 'utf8')
    ) as { version?: unknown }
    return typeof version === 'string' ? version : undefined
  } catch {
    return undefined
  }
}

/** This machine, as the About page's requests work with it. */
const machine: Machine = {
  env,
  platform,
  root: pluginRoot,
  run: programRunner(env),
  fetch: (url, options) => fetch(url, options),
}

/**
 * Whether the panel draws its developer tools: while `marker` is a file. Orca's plugin API doesn't say
 * whether a plugin was installed or loaded with `orca plugin dev`, and no installed copy has `.orca/`.
 */
export async function readMode(marker: string): Promise<ModeAnswer> {
  try {
    return { dev: (await stat(marker)).isFile() }
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'ENOENT')
      return { dev: false }
    throw error
  }
}

/**
 * What the worker remembers of one list of a worktree's changes, its active ones or its archived ones:
 * the reader's memory of their folders (see `ReaderMemory`), and the list it last answered with, under
 * the version it gave it, with the count of older archived changes left out of it.
 */
type ListMemory = {
  reader: ReaderMemory
  last?: { version: string; changes: readonly Change[]; older: number }
}

/** What the worker remembers of one worktree's changes: of each of its two lists, and of their logs' sessions. */
type WorktreeMemory = {
  active: ListMemory
  archived: ListMemory
  sessions: SessionsMemory
}

/** A list not read yet, or to be read afresh. */
const unread = (): ListMemory => ({ reader: readerMemory() })

/** The most worktrees whose changes the worker remembers: the ones read last. */
const WORKTREES_KEPT = 4

/**
 * What a request for a list of changes said (see `ListInput`): the version of the list the panel holds,
 * and whether to read afresh. Anything else, as `orca plugin dev request` may send, reads as not said.
 */
function listInput(input: unknown): { have?: string; fresh: boolean } {
  const said =
    typeof input === 'object' && input !== null
      ? (input as Record<string, unknown>)
      : {}
  return {
    ...(typeof said.have === 'string' ? { have: said.have } : {}),
    fresh: said.fresh === true,
  }
}

/** The change key in what `request` said, or an error for a request without one. */
function keyInput(request: string, input: unknown): string {
  const key = (input as { key?: unknown } | null | undefined)?.key
  if (typeof key === 'string') return key
  throw Object.assign(new Error(`${request} needs a change key`), {
    code: 'invalid_params',
  })
}

/** The change's key and the document that a request of the panel named (see `documentFiles`); it fails for any other. */
function documentInput(
  request: string,
  input: unknown
): { key: string; document: DocumentId } {
  const key = keyInput(request, input)
  const { document } = input as { document?: unknown }
  if (isDocumentId(document)) return { key, document }
  throw Object.assign(
    new Error(
      `${request} needs a document: ${Object.keys(documentFiles).join(' or ')}`
    ),
    {
      code: 'invalid_params',
    }
  )
}

/** Whether two lists hold the same changes, the very same objects, in the same order. */
function isSameList(a: readonly Change[], b: readonly Change[]): boolean {
  return (
    a.length === b.length && a.every((change, index) => change === b[index])
  )
}

/** The chats open in a workspace, and the past ones of its history, as Orca lists them. */
type OpenRow = Awaited<ReturnType<typeof listOpen>>['agents'][number]
type PastRow = Awaited<ReturnType<typeof listPast>>['sessions'][number]

/** The most past chats that Orca gives at a time. */
const PAST_CHATS_READ = 200

// The workspace is always named: one Orca focuses between two calls would otherwise answer the second.
const listOpen = (orca: OrcaWorkerApi, workspaceId: string) =>
  orca.host.call('agents.list', { workspaceId })
const listPast = (orca: OrcaWorkerApi, workspaceId: string) =>
  orca.host.call('agent.listSessions', { workspaceId, limit: PAST_CHATS_READ })

/** The open chats' order: those that need the person, then those working, then the idle ones. */
const statusOrder: readonly ChatStatus[] = ['needs-you', 'working', 'idle']

/**
 * The chats the footer lists, from those `open` in the worktree, the `past` ones of its history and the changes
 * that each session `worked` on (see `readSessions`), in the order and up to the numbers the footer shows. The
 * counts take in the ones left out. A chat open in two terminals is listed once, and a past chat only when it is
 * closed and worked on a change.
 */
function listChats(
  open: readonly OpenRow[],
  past: readonly PastRow[],
  worked: ReadonlyMap<string, string[]>
): Extract<ChatsAnswer, { kind: 'chats' }> {
  // A log names a session by the first 8 characters of its id.
  const changesOf = (sessionId: string | null | undefined) =>
    (sessionId && worked.get(sessionId.slice(0, 8))) || []
  const named = (changes: string[]) => ({
    changes: changes.slice(0, chatLimits.changes),
    moreChanges: Math.max(0, changes.length - chatLimits.changes),
  })
  const openChats = new Map<
    string,
    {
      status: ChatStatus
      title: string
      changes: string[]
      terminalId: string | null
    }
  >()
  const rows = open
    .map((row, index) => ({
      ...row,
      id: row.sessionId ?? row.terminalId ?? `${index}`,
      status: chatStatuses[row.state],
    }))
    .sort(
      (a, b) =>
        statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status)
        || b.stateStartedAt - a.stateStartedAt
    )
  for (const { id, status, title, agent, sessionId, terminalId } of rows) {
    if (!openChats.has(id))
      openChats.set(id, {
        status,
        title: title?.trim() || agent || 'Session',
        changes: changesOf(sessionId),
        terminalId,
      })
  }
  const earlier = past
    .filter(
      (row) =>
        !row.running
        && !openChats.has(row.sessionId)
        && changesOf(row.sessionId).length > 0
    )
    .sort((a, b) => b.updatedAt - a.updatedAt)
  return {
    kind: 'chats',
    open: [...openChats]
      .slice(0, chatLimits.open)
      .map(([id, { title, status, changes, terminalId }]) => ({
        id,
        title,
        status,
        ...(terminalId === null ? {} : { terminalId }),
        ...named(changes),
      })),
    openCount: openChats.size,
    needYou: [...openChats.values()].filter(
      ({ status }) => status === 'needs-you'
    ).length,
    earlier: earlier
      .slice(0, chatLimits.earlier)
      .map(({ sessionId, title, agent, updatedAt }) => ({
        id: sessionId,
        title: title.trim() || agent,
        activeAt: updatedAt,
        ...named(changesOf(sessionId)),
      })),
    earlierCount: earlier.length,
  }
}

export default function activate(orca: OrcaWorkerApi): void {
  /**
   * What this run remembers of the worktrees read last, by their `changes` folder, the one read last
   * at the end. It is gone with the worker: Orca stops one left idle, and starts a new one on a reload.
   */
  const worktrees = new Map<string, WorktreeMemory>()

  /** What is remembered of the worktree whose `changes` folder is `changesDir`, now the one read last. */
  function remembered(changesDir: string): WorktreeMemory {
    const worktree = worktrees.get(changesDir) ?? {
      active: unread(),
      archived: unread(),
      sessions: sessionsMemory(),
    }
    worktrees.delete(changesDir)
    worktrees.set(changesDir, worktree)
    for (const oldest of worktrees.keys()) {
      if (worktrees.size <= WORKTREES_KEPT) break
      worktrees.delete(oldest)
    }
    return worktree
  }

  // A version is this run's own id and a count shared by every list, so no two lists, worktrees or
  // runs share one: a version the panel kept from another run names no list here.
  const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  let versions = 0

  /**
   * Notes `changes`, with `older` left out of them, as the list last read for `list`, and gives its
   * version: the one the list before it had when it held the same changes, unchanged and in the same
   * order, with the same `older`, and else a new one.
   */
  function versionOf(
    list: ListMemory,
    changes: readonly Change[],
    older = 0
  ): string {
    const same =
      list.last
      && list.last.older === older
      && isSameList(list.last.changes, changes)
    const version =
      same && list.last ? list.last.version : `${run}-${++versions}`
    list.last = { version, changes, older }
    return version
  }

  /** Where a request finds nothing to read, and why (see `ChangesAnswer`). */
  type Nowhere = Exclude<ChangesAnswer, { kind: 'changes' }>

  /**
   * The workspace focused in Orca as the request arrives, by its id (`null` for none, or one without an
   * id), with its folder's path or, when that isn't on this machine, the answer that says why. `request`
   * names the request it is for in the log.
   */
  async function findWorktree(
    request: string
  ): Promise<{ workspaceId: string | null; found: string | Nowhere }> {
    // Orca's context names the focused workspace but not its folder; `workspace.list` has both,
    // under the same id.
    const context = await orca.host.call('workspace.readContext')
    const id = context?.workspaceId
    if (!id) return { workspaceId: null, found: { kind: 'no-worktree' } }
    const { workspaces, truncated } = await orca.host.call('workspace.list')
    const row = workspaces.find((workspace) => workspace.id === id)
    if (!row) {
      orca.log(
        `${request}: workspace.list has no workspace ${id}${truncated ? ' (the list was cut short)' : ''}`
      )
      return { workspaceId: id, found: { kind: 'no-worktree' } }
    }
    // A worktree on another host (`ssh:…`, `runtime:…`) isn't on this machine's disk.
    if (row.hostId !== null && row.hostId !== 'local')
      return { workspaceId: id, found: { kind: 'remote' } }
    return { workspaceId: id, found: row.path }
  }

  /** The same, with the path of the workspace's `openspec` folder, or the answer that says why there is none to read. */
  async function findOpenspec(
    request: string
  ): Promise<{ workspaceId: string | null; found: string | Nowhere }> {
    const { workspaceId, found: worktree } = await findWorktree(request)
    if (typeof worktree !== 'string') return { workspaceId, found: worktree }
    const openspec = `${worktree}/openspec`
    return {
      workspaceId,
      found: (await isFolder(openspec)) ? openspec : { kind: 'no-openspec' },
    }
  }

  // Whether the panel draws its developer tools, the component gallery's and the sample changes' switches, and
  // the plugin's version, read once: a new version comes with a new worker.
  const ownVersion = readOwnVersion(pluginRoot)
  orca.panels.handle('openspec.mode', async (): Promise<ModeAnswer> => {
    const version = await ownVersion
    return {
      ...(await readMode(devToolsMarker)),
      ...(version === undefined ? {} : { version }),
    }
  })

  /**
   * The folder whose timing hook counts: the focused worktree's, as the hook may be installed for that project
   * alone, or the home folder while no worktree on this machine is focused.
   */
  async function hookFolder(request: string): Promise<string> {
    const { found } = await findWorktree(request)
    return typeof found === 'string' && (await isFolder(found))
      ? found
      : homedir()
  }

  // The About page's two requests. The panel says only which of the two plugins to install or update: what
  // runs for it is fixed here (see `installer`).
  const install = installer(machine)
  orca.panels.handle(
    'openspec.versions',
    async (): Promise<VersionsAnswer> =>
      readVersions(machine, await hookFolder('openspec.versions'))
  )
  orca.panels.handle(
    'openspec.install',
    async (what): Promise<InstallAnswer> => {
      if (what !== 'plugin' && what !== 'hook')
        throw Object.assign(
          new Error('openspec.install needs "plugin" or "hook"'),
          { code: 'invalid_params' }
        )
      return install(what, await hookFolder('openspec.install'))
    }
  )

  // The note's last failure: one that lasts would fill the log, as the panel asks again every few seconds.
  let noteFailure: string | undefined
  orca.panels.handle(
    'openspec.note',
    async (): Promise<NoteAnswer & ForWorkspace> => {
      const { workspaceId, found } = await findWorktree('openspec.note')
      // A folder found has a workspace with an id.
      if (typeof found !== 'string' || workspaceId === null)
        return { note: '', workspaceId }
      try {
        return { note: await readNote(machine, workspaceId), workspaceId }
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        if (reason !== noteFailure) orca.log(`openspec.note: ${reason}`)
        noteFailure = reason
        throw error
      }
    }
  )

  // Each request answers the panel with what the focused worktree holds. An error other than a
  // missing file, such as a folder the person's account may not read, rejects the panel's request
  // with its message, which the panel shows.
  //
  // The two lists are read through what the worker remembers of them, so a change whose folder reads
  // the same is the object it was, and a list of the same objects keeps its version. A request that
  // names that version (`have`) is answered `unchanged`, in a few bytes. One that asks to read afresh
  // (`fresh`) first forgets its own list, so every file of it is parsed again, under a new version.
  //
  // Every answer names the workspace it was read for (see `ForWorkspace`), so the panel can drop one
  // for a workspace Orca focused before telling the panel.
  orca.panels.handle(
    'openspec.changes',
    async (input): Promise<(ChangesAnswer | Unchanged) & ForWorkspace> => {
      const { workspaceId, found: openspec } =
        await findOpenspec('openspec.changes')
      if (typeof openspec !== 'string') return { ...openspec, workspaceId }
      const { have, fresh } = listInput(input)
      const changesDir = `${openspec}/changes`
      const worktree = remembered(changesDir)
      if (fresh) worktree.active = unread()
      const list = worktree.active
      const changes = readChanges(changesDir, list.reader)
      const version = versionOf(list, changes)
      return have === version
        ? { kind: 'unchanged', workspaceId }
        : { kind: 'changes', changes, version, workspaceId }
    }
  )
  orca.panels.handle(
    'openspec.archive',
    async (input): Promise<(ArchiveAnswer | Unchanged) & ForWorkspace> => {
      const { workspaceId, found: openspec } =
        await findOpenspec('openspec.archive')
      if (typeof openspec !== 'string') return { ...openspec, workspaceId }
      const { have, fresh } = listInput(input)
      const changesDir = `${openspec}/changes`
      const worktree = remembered(changesDir)
      if (fresh) worktree.archived = unread()
      const list = worktree.archived
      const { changes, older } = readArchive(changesDir, list.reader)
      const version = versionOf(list, changes, older)
      return have === version
        ? { kind: 'unchanged', workspaceId }
        : { kind: 'changes', changes, older, version, workspaceId }
    }
  )
  // A change's key, `<name>` or `archive/<name>`, names a folder only when the reader finds it among the
  // change folders, so a key from the panel never becomes a path of its own (see `changeFolder`).
  orca.panels.handle(
    'openspec.timing',
    async (input): Promise<TimingAnswer & ForWorkspace> => {
      const key = keyInput('openspec.timing', input)
      const { workspaceId, found: openspec } =
        await findOpenspec('openspec.timing')
      if (typeof openspec !== 'string') return { ...openspec, workspaceId }
      return { ...readTiming(`${openspec}/changes`, key), workspaceId }
    }
  )
  orca.panels.handle(
    'openspec.document',
    async (input): Promise<DocumentAnswer & ForWorkspace> => {
      const { key, document } = documentInput('openspec.document', input)
      const { workspaceId, found: openspec } =
        await findOpenspec('openspec.document')
      if (typeof openspec !== 'string') return { ...openspec, workspaceId }
      return {
        ...readDocument(`${openspec}/changes`, key, document),
        workspaceId,
      }
    }
  )
  // Orca opens a file by its workspace and its path in it, which is made here, of a file found on disk.
  orca.panels.handle(
    'openspec.openDocument',
    async (input): Promise<{ opened: true }> => {
      const { key, document } = documentInput('openspec.openDocument', input)
      const { workspaceId, found: worktree } = await findWorktree(
        'openspec.openDocument'
      )
      // The person pressed the button of the worktree they saw: the same key may name another change in this one.
      const { workspaceId: shown } = input as { workspaceId?: unknown }
      if (shown !== undefined && shown !== workspaceId)
        throw Object.assign(new Error('Orca no longer shows this worktree'), {
          code: 'not_found',
        })
      const path =
        typeof worktree === 'string'
          ? findDocument(`${worktree}/openspec/changes`, key, document)
          : undefined
      if (
        typeof worktree !== 'string'
        || workspaceId === null
        || path === undefined
      )
        throw Object.assign(
          new Error(`the change has no ${documentFiles[document]}`),
          { code: 'not_found' }
        )
      return orca.host.call('editor.open', {
        workspaceId,
        path: path.slice(worktree.length + 1),
      })
    }
  )
  // Orca's two lists and the logs' sessions, joined here (see `listChats`): the panel can ask for neither the past
  // chats nor the logs. A list that Orca refuses rejects this request alone, so the changes still show.
  orca.panels.handle(
    'openspec.focusChat',
    async (input): Promise<{ focused: boolean }> => {
      const terminalId: unknown = input?.terminalId
      if (typeof terminalId !== 'string' || terminalId === '') {
        throw Object.assign(
          new Error('openspec.focusChat needs a terminalId'),
          { code: 'invalid_params' }
        )
      }
      return orca.host.call('terminal.focus', { terminalId })
    }
  )
  orca.panels.handle(
    'openspec.chats',
    async (): Promise<ChatsAnswer & ForWorkspace> => {
      const { workspaceId, found: openspec } =
        await findOpenspec('openspec.chats')
      if (typeof openspec !== 'string') return { ...openspec, workspaceId }
      // A folder found has a workspace with an id.
      if (workspaceId === null) return { kind: 'no-worktree', workspaceId }
      const [{ agents }, { sessions }] = await Promise.all([
        listOpen(orca, workspaceId),
        listPast(orca, workspaceId),
      ])
      const changesDir = `${openspec}/changes`
      return {
        ...listChats(
          agents,
          sessions,
          readSessions(changesDir, remembered(changesDir).sessions)
        ),
        workspaceId,
      }
    }
  )
}
