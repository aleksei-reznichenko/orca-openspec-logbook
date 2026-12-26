// Just enough of Node's typings for src/worker.ts, src/openspec-reader/, src/installer/ and their tests. Orca's typings have
// none, and the plugin has no package to bring in @types/node. Orca runs the worker in Node, and
// `orca plugin test .` runs the tests there, so these modules exist at run time.

declare module 'node:fs/promises' {
  export interface Dirent {
    name: string
    isDirectory(): boolean
    isFile(): boolean
    isSymbolicLink(): boolean
  }
  export interface Stats {
    mtimeMs: number
    isDirectory(): boolean
    isFile(): boolean
    isSymbolicLink(): boolean
  }
  export function readdir(
    path: string,
    options: { withFileTypes: true }
  ): Promise<Dirent[]>
  export function stat(path: string): Promise<Stats>
  export function lstat(path: string): Promise<Stats>
  export function readFile(path: string, encoding: 'utf8'): Promise<string>
  export function writeFile(path: string, data: string): Promise<void>
  export function appendFile(path: string, data: string): Promise<void>
  export function mkdir(
    path: string,
    options?: { recursive?: boolean }
  ): Promise<string | undefined>
  export function mkdtemp(prefix: string): Promise<string>
  export function rm(
    path: string,
    options?: { recursive?: boolean; force?: boolean }
  ): Promise<void>
  export function utimes(
    path: string,
    atime: Date | number,
    mtime: Date | number
  ): Promise<void>
  export function chmod(path: string, mode: number): Promise<void>
  export function symlink(target: string, path: string): Promise<void>
}

declare module 'node:fs' {
  export interface Dirent {
    name: string
    isDirectory(): boolean
    isFile(): boolean
    isSymbolicLink(): boolean
  }
  export interface Stats {
    size: number
    mtimeMs: number
    isDirectory(): boolean
    isFile(): boolean
    isSymbolicLink(): boolean
  }
  export function readdirSync(
    path: string,
    options: { withFileTypes: true }
  ): Dirent[]
  export function lstatSync(path: string): Stats
  export function statSync(path: string): Stats
  export function readFileSync(path: string, encoding: 'utf8'): string
  /** Throws unless this process may use `path` as `mode` says, such as `constants.X_OK`, to run it. */
  export function accessSync(path: string, mode: number): void
  export const constants: { X_OK: number }
}

declare module 'node:path' {
  export function join(...parts: string[]): string
  /** What stands between the folders of `PATH`: ":" or, on Windows, ";". */
  export const delimiter: string
}

declare module 'node:child_process' {
  /** Starts `file` with `args`, without a shell, and calls `done` once it ended, or couldn't start. */
  export function execFile(
    file: string,
    args: readonly string[],
    options: {
      cwd?: string
      env?: Record<string, string | undefined>
      timeout?: number
      maxBuffer?: number
      windowsHide?: boolean
    },
    done: (
      /** `code` is the exit code, or a name such as `ENOENT`; `killed` says that it ran out of time. */
      error:
        | (Error & { code?: number | string | null; killed?: boolean })
        | null,
      stdout: string,
      stderr: string
    ) => void
  ): { stdin: { end(): void } | null }
}

declare module 'node:url' {
  export function fileURLToPath(url: string | URL): string
}

declare module 'node:os' {
  export function tmpdir(): string
  export function homedir(): string
}

declare module 'node:test' {
  /** Node's fake timers: `orca/testing` has none of its own. */
  export const mock: {
    timers: {
      /** `now`, in milliseconds, is the time the faked `Date` starts at; each `tick` moves it on. */
      enable(options?: {
        apis?: readonly (
          | 'setInterval'
          | 'setTimeout'
          | 'setImmediate'
          | 'Date'
        )[]
        now?: number
      }): void
      tick(milliseconds?: number): void
      reset(): void
    }
  }
}

declare module 'node:process' {
  /** The environment: tests set `TZ` in it to fix the local time zone (see `pinTimeZone()` in `src/testing/`). */
  export const env: Record<string, string | undefined>
  /** `darwin`, `linux`, `win32` and so on. */
  export const platform: string
}
