// The plugin's worker. Orca starts it on the panel's first `plugin.request`, transpiling this file
// as it loads, and runs it in a Node.js process of its own with the person's access. It reads only
// the focused worktree's `openspec` folder: it writes nothing and starts no process.
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { OrcaWorkerApi } from 'orca/worker'
import type { ReaderMemory } from './openspec-reader'
import { readArchive, readChanges, readerMemory, readTiming } from './openspec-reader'
import type {
  ArchiveAnswer,
  Change,
  ChangesAnswer,
  ForWorkspace,
  ModeAnswer,
  TimingAnswer,
  Unchanged,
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

/** The marker `pnpm run dev` writes in the plugin's folder while it runs (see scripts/dev.mjs). */
const devToolsMarker = fileURLToPath(new URL('../.orca/dev-tools', import.meta.url))

/**
 * Whether the panel draws its developer tools: while `marker` is a file. Orca's plugin API doesn't say
 * whether a plugin was installed or loaded with `orca plugin dev`, and no installed copy has `.orca/`.
 */
export async function readMode(marker: string): Promise<ModeAnswer> {
  try {
    return { dev: (await stat(marker)).isFile() }
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === 'ENOENT') return { dev: false }
    throw error
  }
}

/**
 * What the worker remembers of one list of a worktree's changes, its active ones or its archived ones:
 * the reader's memory of their folders (see `ReaderMemory`), and the list it last answered with, under
 * the version it gave it, with the count of older archived changes left out of it.
 */
type ListMemory = { reader: ReaderMemory; last?: { version: string; changes: readonly Change[]; older: number } }

/** What the worker remembers of one worktree's changes: of each of its two lists. */
type WorktreeMemory = { active: ListMemory; archived: ListMemory }

/** A list not read yet, or to be read afresh. */
const unread = (): ListMemory => ({ reader: readerMemory() })

/** The most worktrees whose changes the worker remembers: the ones read last. */
const WORKTREES_KEPT = 4

/**
 * What a request for a list of changes said (see `ListInput`): the version of the list the panel holds,
 * and whether to read afresh. Anything else, as `orca plugin dev request` may send, reads as not said.
 */
function listInput(input: unknown): { have?: string; fresh: boolean } {
  const said = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {}
  return { ...(typeof said.have === 'string' ? { have: said.have } : {}), fresh: said.fresh === true }
}

/** Whether two lists hold the same changes, the very same objects, in the same order. */
function isSameList(a: readonly Change[], b: readonly Change[]): boolean {
  return a.length === b.length && a.every((change, index) => change === b[index])
}

export default function activate(orca: OrcaWorkerApi): void {
  /**
   * What this run remembers of the worktrees read last, by their `changes` folder, the one read last
   * at the end. It is gone with the worker: Orca stops one left idle, and starts a new one on a reload.
   */
  const worktrees = new Map<string, WorktreeMemory>()

  /** What is remembered of the worktree whose `changes` folder is `changesDir`, now the one read last. */
  function remembered(changesDir: string): WorktreeMemory {
    const worktree = worktrees.get(changesDir) ?? { active: unread(), archived: unread() }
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
  function versionOf(list: ListMemory, changes: readonly Change[], older = 0): string {
    const same = list.last && list.last.older === older && isSameList(list.last.changes, changes)
    const version = same && list.last ? list.last.version : `${run}-${++versions}`
    list.last = { version, changes, older }
    return version
  }

  /** Where a request finds nothing to read, and why (see `ChangesAnswer`). */
  type Nowhere = Exclude<ChangesAnswer, { kind: 'changes' }>

  /**
   * The workspace focused in Orca as the request arrives, by its id (`null` for none, or one without an
   * id), with the path of its `openspec` folder or, when there is none to read, the answer that says
   * why. `request` names the request it is for in the log.
   */
  async function findOpenspec(request: string): Promise<{ workspaceId: string | null; found: string | Nowhere }> {
    // Orca's context names the focused workspace but not its folder; `workspace.list` has both,
    // under the same id.
    const context = await orca.host.call('workspace.readContext')
    const id = context?.workspaceId
    if (!id) return { workspaceId: null, found: { kind: 'no-worktree' } }
    const { workspaces, truncated } = await orca.host.call('workspace.list')
    const row = workspaces.find((workspace) => workspace.id === id)
    if (!row) {
      orca.log(`${request}: workspace.list has no workspace ${id}${truncated ? ' (the list was cut short)' : ''}`)
      return { workspaceId: id, found: { kind: 'no-worktree' } }
    }
    // A worktree on another host (`ssh:…`, `runtime:…`) isn't on this machine's disk.
    if (row.hostId !== null && row.hostId !== 'local') return { workspaceId: id, found: { kind: 'remote' } }
    const openspec = `${row.path}/openspec`
    return { workspaceId: id, found: (await isFolder(openspec)) ? openspec : { kind: 'no-openspec' } }
  }

  // Whether the panel draws its developer tools: the component gallery's and the sample changes' switches.
  orca.panels.handle('openspec.mode', (): Promise<ModeAnswer> => readMode(devToolsMarker))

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
  orca.panels.handle('openspec.changes', async (input): Promise<(ChangesAnswer | Unchanged) & ForWorkspace> => {
    const { workspaceId, found: openspec } = await findOpenspec('openspec.changes')
    if (typeof openspec !== 'string') return { ...openspec, workspaceId }
    const { have, fresh } = listInput(input)
    const changesDir = `${openspec}/changes`
    const worktree = remembered(changesDir)
    if (fresh) worktree.active = unread()
    const list = worktree.active
    const changes = await readChanges(changesDir, list.reader)
    const version = versionOf(list, changes)
    return have === version ? { kind: 'unchanged', workspaceId } : { kind: 'changes', changes, version, workspaceId }
  })
  orca.panels.handle('openspec.archive', async (input): Promise<(ArchiveAnswer | Unchanged) & ForWorkspace> => {
    const { workspaceId, found: openspec } = await findOpenspec('openspec.archive')
    if (typeof openspec !== 'string') return { ...openspec, workspaceId }
    const { have, fresh } = listInput(input)
    const changesDir = `${openspec}/changes`
    const worktree = remembered(changesDir)
    if (fresh) worktree.archived = unread()
    const list = worktree.archived
    const { changes, older } = await readArchive(changesDir, list.reader)
    const version = versionOf(list, changes, older)
    return have === version
      ? { kind: 'unchanged', workspaceId }
      : { kind: 'changes', changes, older, version, workspaceId }
  })
  // A change's key, `<name>` or `archive/<name>`, names a folder only when the reader finds it among the
  // change folders, so a key from the panel never becomes a path of its own (see `readTiming`).
  orca.panels.handle('openspec.timing', async (input): Promise<TimingAnswer & ForWorkspace> => {
    const key = (input as { key?: unknown } | null)?.key
    if (typeof key !== 'string')
      throw Object.assign(new Error('openspec.timing needs a change key'), { code: 'invalid_params' })
    const { workspaceId, found: openspec } = await findOpenspec('openspec.timing')
    if (typeof openspec !== 'string') return { ...openspec, workspaceId }
    return { ...(await readTiming(`${openspec}/changes`, key)), workspaceId }
  })
}
