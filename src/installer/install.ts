// Installing and updating the plugin and its timing hook, on the person's press.
import type {
  InstallAnswer,
  Installable,
  VersionsAnswer,
} from '../shared/openspec'
import { findClaude, findOrca } from './programs'
import type { Command, FoundHook, Machine } from './versions'
import { readHook, readLatest, readPlugin, reasonOf } from './versions'

/**
 * How long an installation or an update may take, all its commands together: less than the 120 s after which
 * Orca gives up on a panel's request, so the panel gets the reason.
 */
const INSTALL_TIMEOUT_MS = 110_000

/** The exit code `orca plugin update` ends with when the update asks for more access than was approved. */
const NEEDS_APPROVAL = 3

const lineOf = ({ program, args }: Command): string =>
  [program, ...args].join(' ')

/** Both plugins' versions, and what `install` would run for each. `folder` is the one whose hook counts (see `readHook`). */
export async function readVersions(
  machine: Machine,
  folder: string
): Promise<VersionsAnswer> {
  const [plugin, hook, latest] = await Promise.all([
    readPlugin(machine),
    readHook(machine, folder),
    readLatest(machine),
  ])
  const commands = {
    plugin: plugin.commands.map(lineOf),
    hook: hook.commands.map(lineOf),
  }
  return { origin: plugin.origin, hook: hook.state, commands, latest }
}

/** Why there is nothing to run for the hook. */
function refusal({ state }: FoundHook): string {
  if (state.kind === 'no-claude')
    return "Claude Code wasn't found on this machine."
  if (state.kind === 'off') return 'The hook is turned off in Claude Code.'
  if (state.kind === 'unknown') return state.message
  return "Claude Code doesn't say where the hook is installed."
}

/**
 * Installs or updates one of the two plugins, one at a time. What it runs comes from what is installed at that
 * moment, looked up again, and never from the panel, which only names which of the two (see `Installable`).
 *
 * An update that needs the person's approval is left to them: nothing here ever passes Orca's `--approve`.
 */
export function installer(
  machine: Machine
): (what: Installable, folder: string) => Promise<InstallAnswer> {
  let running = false

  async function install(
    what: Installable,
    folder: string
  ): Promise<InstallAnswer> {
    const deadline = Date.now() + INSTALL_TIMEOUT_MS
    let commands: Command[]
    if (what === 'hook') {
      const hook = await readHook(machine, folder)
      if (hook.state.kind === 'no-claude' || hook.commands.length === 0)
        return { kind: 'failed', message: refusal(hook) }
      commands = hook.commands
    } else {
      commands = (await readPlugin(machine)).commands
      if (commands.length === 0)
        return {
          kind: 'failed',
          message: "This copy wasn't installed from its Git URL.",
        }
    }
    for (const { program, args } of commands) {
      const isClaude = program === 'claude'
      const file = (isClaude ? findClaude : findOrca)(
        machine.env,
        machine.platform
      )
      if (file === null)
        return {
          kind: 'failed',
          message: `${program} wasn't found on this machine.`,
        }
      const ended = await machine.run(file, args, {
        cwd: folder,
        timeoutMs: Math.max(1, deadline - Date.now()),
      })
      if (!isClaude && ended.code === NEEDS_APPROVAL)
        return { kind: 'needs-approval' }
      if (ended.code !== 0) return { kind: 'failed', message: reasonOf(ended) }
    }
    return { kind: 'done' }
  }

  return async (what, folder) => {
    if (running)
      return {
        kind: 'failed',
        message: 'Another installation is still running.',
      }
    running = true
    try {
      return await install(what, folder)
    } finally {
      running = false
    }
  }
}
