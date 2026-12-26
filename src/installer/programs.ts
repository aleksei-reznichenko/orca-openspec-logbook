// Finding the two programs the worker runs, `claude` and `orca`, and running them.
import { execFile } from 'node:child_process'
import { accessSync, constants, statSync } from 'node:fs'
import { delimiter, join } from 'node:path'

/** The environment programs are looked up in and started with: the worker's own, which Orca gives the person's `PATH`. */
export type Environment = Record<string, string | undefined>

/** Whether `path` is a file, or a link to one, that this process may run. */
function isProgram(path: string): boolean {
  try {
    if (!statSync(path).isFile()) return false
    accessSync(path, constants.X_OK)
    return true
  } catch {
    // Nothing there, or a folder on the way that can't be read: not a program either way.
    return false
  }
}

/** The first program named `name` in the folders of `PATH`, or `null`. */
function onPath(name: string, env: Environment): string | null {
  const folders = (env.PATH ?? '')
    .split(delimiter)
    .filter((folder) => folder !== '')
  return folders.map((folder) => join(folder, name)).find(isProgram) ?? null
}

/** The path of Claude Code's CLI, or `null` where the person's `PATH` has none. */
export function findClaude(env: Environment, platform: string): string | null {
  return onPath(platform === 'win32' ? 'claude.exe' : 'claude', env)
}

/** The names that Orca's CLI has. */
export type OrcaName = 'orca' | 'orca-ide'

/**
 * What a person types for Orca's CLI on `platform`. On Linux `orca` is GNOME's screen reader, which passes over
 * arguments it doesn't know and may start to speak, so Orca takes another name there.
 */
export function orcaName(platform: string): OrcaName {
  return platform === 'linux' ? 'orca-ide' : 'orca'
}

/** The path of Orca's CLI: the one inside the running app, which no `PATH` needs to name, or else the first on `PATH`. */
export function findOrca(env: Environment, platform: string): string | null {
  const name = platform === 'win32' ? 'orca.exe' : orcaName(platform)
  const own =
    env.ORCA_APP_RESOURCES_PATH
    && join(env.ORCA_APP_RESOURCES_PATH, 'bin', name)
  return own && isProgram(own) ? own : onPath(name, env)
}

/** How a program ended: its exit code, or `null` when it couldn't start or was stopped, and what it printed. */
export type Ended = {
  code: number | null
  stdout: string
  stderr: string
  timedOut: boolean
}

/** Runs a program to its end. It never rejects: a program that can't start ends with no exit code. */
export type RunProgram = (
  file: string,
  args: readonly string[],
  options: { cwd?: string; timeoutMs: number }
) => Promise<Ended>

/**
 * Runs programs with the environment `env`, without a shell, so no argument is read as anything but
 * itself, and with nothing to read from, so one that asks a question fails instead of waiting. One that
 * runs longer than its time is stopped. On Windows, a console program gets no window of its own: the worker has no
 * console, and `orca` runs every few seconds.
 */
export function programRunner(env: Environment): RunProgram {
  return (file, args, { cwd, timeoutMs }) =>
    new Promise((resolve) => {
      const options = {
        ...(cwd === undefined ? {} : { cwd }),
        env,
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        windowsHide: true,
      }
      const child = execFile(file, args, options, (error, stdout, stderr) => {
        const code =
          error === null
            ? 0
            : typeof error.code === 'number'
              ? error.code
              : null
        // Without an exit code, the error alone says what went wrong, such as a program that isn't there.
        resolve({
          code,
          stdout,
          stderr: code === null ? stderr || (error?.message ?? '') : stderr,
          timedOut: error?.killed === true,
        })
      })
      child.stdin?.end()
    })
}
