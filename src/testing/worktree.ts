import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'

/** Runs `use` on a new temporary worktree folder holding `files` (path → text), and removes it after. */
export async function withWorktree(
  files: Record<string, string>,
  use: (path: string) => Promise<void>
): Promise<void> {
  const root = await mkdtemp(`${tmpdir()}/openspec-worker-`)
  try {
    for (const [path, text] of Object.entries(files)) {
      const full = `${root}/${path}`
      await mkdir(full.slice(0, full.lastIndexOf('/')), { recursive: true })
      await writeFile(full, text)
    }
    await use(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
