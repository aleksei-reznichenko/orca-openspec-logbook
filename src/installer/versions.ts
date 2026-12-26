// Which versions of the plugin and of its timing hook are installed, and which release is the latest. Nothing
// here changes anything: Claude Code and Orca are asked for their lists, and GitHub for one release.
import type { HookState, PluginOrigin } from '../shared/openspec'
import type { Environment, OrcaName, RunProgram } from './programs'
import { findClaude, findOrca, orcaName } from './programs'

/** The repository that holds both plugins, whose releases give them one version. */
const REPOSITORY = 'arigalil/orca-openspec-logbook'

/** The timing hook's name in Claude Code, and the name of the marketplace that this repository is. */
const HOOK = 'openspec-timing'
const MARKETPLACE = 'openspec-logbook'

/** How long one of the lists may take. */
const LIST_TIMEOUT_MS = 20_000

/** How long GitHub may take. */
const RELEASE_TIMEOUT_MS = 10_000

/** As much of `fetch` as asking for a release takes. */
export type Fetch = (
  url: string,
  options: { headers: Record<string, string>; signal: AbortSignal }
) => Promise<{ ok: boolean; json(): Promise<unknown> }>

/** What the installer works with: the tests give it programs and answers of their own. */
export type Machine = {
  env: Environment
  /** `darwin`, `linux`, `win32` and so on. */
  platform: string
  /** The folder the plugin runs from. */
  root: string
  run: RunProgram
  fetch: Fetch
}

/** A command: a program, by the name a person types, and its arguments, run in order after the ones before it. */
export type Command = { program: 'claude' | OrcaName; args: readonly string[] }

/** What a command failed with, in its own words: colours, marks and all but its first lines left out. */
export function reasonOf({
  stdout,
  stderr,
  timedOut,
}: {
  stdout: string
  stderr: string
  timedOut: boolean
}): string {
  if (timedOut) return 'It took too long and was stopped.'
  const words = (stderr.trim() || stdout.trim())
    // biome-ignore lint/suspicious/noControlCharactersInRegex: a terminal's colour codes start with one.
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/^[✘✗×]\s*/, '')
  return words === '' ? 'It gave no reason.' : words.slice(0, 300)
}

/** Whether `value` is an object, whose fields may then be looked at. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** `text` as JSON, or `undefined` when it isn't. */
export function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** The hook, and the commands that install it or update it where it is installed. */
export type FoundHook = { state: HookState; commands: Command[] }

const installHook: Command[] = [
  {
    program: 'claude',
    args: ['plugin', 'install', HOOK, '--marketplace', REPOSITORY],
  },
]

/**
 * Claude Code takes an old copy for the latest until the marketplace is refreshed, so that comes first.
 * `scope` is where the copy is installed: for the person (`user`), or for one project.
 */
const updateHook = (scope: string): Command[] => [
  { program: 'claude', args: ['plugin', 'marketplace', 'update', MARKETPLACE] },
  {
    program: 'claude',
    args: ['plugin', 'update', `${HOOK}@${MARKETPLACE}`, '--scope', scope],
  },
]

/** The scopes Claude Code installs a plugin in. */
const scopes = ['user', 'project', 'local', 'managed']

/**
 * The hook as Claude Code has it in `folder`: the copy that is on there, for the person or for that project,
 * else the person's own, which is then turned off. A copy of another project is on nowhere else, so it doesn't
 * count, and neither does one that a session loads from a folder, which goes by another name.
 */
export async function readHook(
  { env, platform, run }: Machine,
  folder: string
): Promise<FoundHook> {
  const claude = findClaude(env, platform)
  if (claude === null)
    return { state: { kind: 'no-claude' }, commands: installHook }
  const ended = await run(claude, ['plugin', 'list', '--json'], {
    cwd: folder,
    timeoutMs: LIST_TIMEOUT_MS,
  })
  const list = parsed(ended.stdout)
  if (ended.code !== 0)
    return {
      state: { kind: 'unknown', message: reasonOf(ended) },
      commands: [],
    }
  if (!Array.isArray(list)) {
    return {
      state: {
        kind: 'unknown',
        message: "Claude Code's list of plugins couldn't be read.",
      },
      commands: [],
    }
  }
  const copies = list
    .filter(isRecord)
    .filter((row) => row.id === `${HOOK}@${MARKETPLACE}`)
  const copy =
    copies.find((row) => row.enabled === true)
    ?? copies.find((row) => row.scope === 'user')
  if (copy === undefined)
    return { state: { kind: 'missing' }, commands: installHook }
  const version = typeof copy.version === 'string' ? copy.version : 'unknown'
  if (copy.enabled !== true)
    return { state: { kind: 'off', version }, commands: [] }
  const scope = scopes.find((name) => name === copy.scope)
  return {
    state: { kind: 'installed', version },
    commands: scope === undefined ? [] : updateHook(scope),
  }
}

/** Where the plugin's copy comes from, and the command that updates it. */
export type FoundPlugin = { origin: PluginOrigin; commands: Command[] }

/** An installed copy's folder in Orca's data, `plugins/<key>/<hash>`: the key names the plugin in Orca's commands. */
const installedFolder =
  /[\\/]plugins[\\/]([\w-]+\.[\w-]+)[\\/][0-9a-f]{64}[\\/]?$/

/** Orca's names for where a plugin was installed from. */
const origins: Readonly<Record<string, PluginOrigin>> = {
  git: 'git',
  marketplace: 'catalog',
  'local-path': 'folder',
}

/**
 * Where the copy that runs comes from. Orca keeps the copies it installed in a folder of its own, so one that
 * runs from anywhere else is a development copy. Only a copy from its Git URL gets the command that updates
 * it: Orca updates a catalog's itself.
 */
export async function readPlugin({
  env,
  platform,
  root,
  run,
}: Machine): Promise<FoundPlugin> {
  const key = installedFolder.exec(root)?.[1]
  if (key === undefined) return { origin: 'development', commands: [] }
  const orca = findOrca(env, platform)
  if (orca === null) return { origin: 'unknown', commands: [] }
  const ended = await run(orca, ['plugin', 'list', '--json'], {
    timeoutMs: LIST_TIMEOUT_MS,
  })
  const answer = parsed(ended.stdout)
  const result =
    isRecord(answer) && isRecord(answer.result) ? answer.result : {}
  const rows = Array.isArray(result.plugins)
    ? result.plugins.filter(isRecord)
    : []
  const source = rows.find((row) => row.pluginKey === key)?.source
  const kind =
    isRecord(source) && typeof source.kind === 'string' ? source.kind : ''
  const origin = origins[kind] ?? 'unknown'
  const update: Command = {
    program: orcaName(platform),
    args: ['plugin', 'update', key],
  }
  return { origin, commands: origin === 'git' ? [update] : [] }
}

/**
 * The version of the latest release, or `null` when GitHub can't be reached, refuses, or names no version. The
 * request says nothing of the person, the project or the version installed: its client name, which GitHub
 * requires, is the plugin's.
 */
export async function readLatest({
  fetch,
}: Pick<Machine, 'fetch'>): Promise<string | null> {
  try {
    const answer = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'openspec-logbook',
        },
        signal: AbortSignal.timeout(RELEASE_TIMEOUT_MS),
      }
    )
    if (!answer.ok) return null
    const release = await answer.json()
    const tag =
      isRecord(release) && typeof release.tag_name === 'string'
        ? release.tag_name
        : ''
    return /^v(\d+\.\d+\.\d+)$/.exec(tag)?.[1] ?? null
  } catch {
    return null
  }
}
