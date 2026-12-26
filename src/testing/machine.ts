import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import type { Machine } from '../installer'
import type { Ended } from '../installer/programs'

// A machine for the installer's tests, whose programs are never started and whose network is never used.

/** Orca's folder for an installed copy of the plugin whose key is `key`. */
export const installed = (key = 'arigalil.openspec-logbook') =>
  `/data/orca/plugins/${key}/${'0a'.repeat(32)}/`

export const ended = (
  stdout: string,
  code: number | null = 0,
  stderr = ''
): Ended => ({
  code,
  stdout,
  stderr,
  timedOut: false,
})

/** A call of a program, by its name. */
export type Run = {
  program: string
  args: readonly string[]
  cwd: string | undefined
}

/**
 * Runs `use` on a machine whose `PATH` has the programs `programs`, which are never started: each call is noted
 * in `runs` and answered by `answer`, by the program's name.
 */
export async function onMachine(
  {
    programs = ['claude', 'orca'],
    root = installed(),
    answer = () => ended(''),
  }: {
    programs?: string[]
    root?: string
    answer?: (run: Run) => Ended
  },
  use: (machine: Machine, runs: Run[]) => Promise<void>
): Promise<void> {
  const bin = await mkdtemp(`${tmpdir()}/installer-`)
  try {
    for (const name of programs) {
      await writeFile(`${bin}/${name}`, '')
      await chmod(`${bin}/${name}`, 0o755)
    }
    const runs: Run[] = []
    const machine: Machine = {
      env: { PATH: bin },
      platform: 'darwin',
      root,
      run: (file, args, { cwd }) => {
        const run = { program: file.slice(bin.length + 1), args, cwd }
        runs.push(run)
        return Promise.resolve(answer(run))
      },
      fetch: () => Promise.reject(new Error('no network in this test')),
    }
    await use(machine, runs)
  } finally {
    await rm(bin, { recursive: true, force: true })
  }
}

/** What `orca plugin list --json` answers for one plugin with the source `source`. */
export const orcaList = (
  source: unknown,
  pluginKey = 'arigalil.openspec-logbook'
) =>
  ended(
    JSON.stringify({
      ok: true,
      result: {
        plugins: [
          { pluginKey: 'acme.other' },
          { pluginKey, isDev: false, source },
        ],
      },
    })
  )
