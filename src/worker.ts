// The plugin's worker. Orca starts it on the panel's first `plugin.request`, transpiling this file
// as it loads, and runs it in a Node.js process of its own with the person's access. It reads only
// the focused worktree's `openspec` folder: it writes nothing and starts no process.
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { OrcaWorkerApi } from 'orca/worker'
import { readArchive, readChanges, readTiming } from './openspec-reader'
import type { ArchiveAnswer, ChangesAnswer, ModeAnswer, TimingAnswer } from './shared/openspec'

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

export default function activate(orca: OrcaWorkerApi): void {
  /**
   * The path of the focused worktree's `openspec` folder or, when there is none to read, the answer
   * that says why. `request` names the request it is for in the log.
   */
  async function findOpenspec(request: string): Promise<string | Exclude<ChangesAnswer, { kind: 'changes' }>> {
    // Orca's context names the focused workspace but not its folder; `workspace.list` has both,
    // under the same id.
    const context = await orca.host.call('workspace.readContext')
    const id = context?.workspaceId
    if (!id) return { kind: 'no-worktree' }
    const { workspaces, truncated } = await orca.host.call('workspace.list')
    const row = workspaces.find((workspace) => workspace.id === id)
    if (!row) {
      orca.log(`${request}: workspace.list has no workspace ${id}${truncated ? ' (the list was cut short)' : ''}`)
      return { kind: 'no-worktree' }
    }
    // A worktree on another host (`ssh:…`, `runtime:…`) isn't on this machine's disk.
    if (row.hostId !== null && row.hostId !== 'local') return { kind: 'remote' }
    const openspec = `${row.path}/openspec`
    return (await isFolder(openspec)) ? openspec : { kind: 'no-openspec' }
  }

  // Whether the panel draws its developer tools: the component gallery's and the sample changes' switches.
  orca.panels.handle('openspec.mode', (): Promise<ModeAnswer> => readMode(devToolsMarker))

  // Each request answers the panel with what the focused worktree holds. An error other than a
  // missing file, such as a folder the person's account may not read, rejects the panel's request
  // with its message, which the panel shows.
  orca.panels.handle('openspec.changes', async (): Promise<ChangesAnswer> => {
    const openspec = await findOpenspec('openspec.changes')
    if (typeof openspec !== 'string') return openspec
    return { kind: 'changes', changes: await readChanges(`${openspec}/changes`) }
  })
  orca.panels.handle('openspec.archive', async (): Promise<ArchiveAnswer> => {
    const openspec = await findOpenspec('openspec.archive')
    if (typeof openspec !== 'string') return openspec
    return { kind: 'changes', ...(await readArchive(`${openspec}/changes`)) }
  })
  // A change's key, `<name>` or `archive/<name>`, names a folder only when the reader finds it among the
  // change folders, so a key from the panel never becomes a path of its own (see `readTiming`).
  orca.panels.handle('openspec.timing', async (input): Promise<TimingAnswer> => {
    const key = (input as { key?: unknown } | null)?.key
    if (typeof key !== 'string')
      throw Object.assign(new Error('openspec.timing needs a change key'), { code: 'invalid_params' })
    const openspec = await findOpenspec('openspec.timing')
    if (typeof openspec !== 'string') return openspec
    return readTiming(`${openspec}/changes`, key)
  })
}
