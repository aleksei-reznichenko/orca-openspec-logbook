// Which versions of the plugin and of its timing hook the person has, which release is the latest, and the
// requests to the worker that find these out and that install or update either (see src/installer/).
import { atom, derived, plugin, read, set } from 'orca'
import type {
  InstallAnswer,
  Installable,
  VersionsAnswer,
} from '../../shared/openspec'

/**
 * The version of the plugin that runs, such as "0.5.0", or '' while the worker has never said: its answer to
 * `openspec.mode`, which the panel asks for as it opens. Kept across panel runs, so the first draw has it.
 */
export const pluginVersion = atom('pluginVersion', '', { persist: 'plugin' })

/** What the last checks found, and when the last one asked. */
export type KnownVersions = {
  /** When the last check asked, in ms since the epoch, or 0 before the first: one that failed counts too. */
  askedAt: number
  /** The latest release that a check found, or '' before one did. A later check that fails leaves it. */
  latest: string
  /** Whether the last check couldn't learn of the latest release. */
  failed: boolean
  /** Where the plugin comes from, the hook's state and what a press would run, or null before a first answer. */
  installed: Pick<VersionsAnswer, 'origin' | 'hook' | 'commands'> | null
}

/** Kept across panel runs and Orca restarts, so a warning found once shows from the first draw. */
export const knownVersions = atom<KnownVersions>(
  'versions',
  { askedAt: 0, latest: '', failed: false, installed: null },
  { persist: 'plugin' }
)

/** Whether a check runs: what a button would run may be about to change, so none can be pressed. */
export const checking = atom(false)

/** Which of the two is being installed or updated, or null. */
export const installing = atom<Installable | null>(null)

/** How the last press of each one's button ended, since the About page last opened. */
export const outcomes = atom<{ [I in Installable]?: InstallAnswer }>({})

/** A version's three numbers, or undefined for anything else, such as "unknown". */
function numbers(version: string): number[] | undefined {
  return /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number)
}

/** Whether version `one` comes before `other`; null when either is no version, so nothing can be said. */
export function isOlder(one: string, other: string): boolean | null {
  const [left, right] = [numbers(one), numbers(other)]
  if (!left || !right) return null
  const at = left.findIndex((part, index) => part !== right[index])
  return at >= 0 && (left[at] ?? 0) < (right[at] ?? 0)
}

/**
 * How each of the two stands against the latest release known: outdated, up to date, or null where there is
 * nothing to compare. That is so for a plugin that wasn't installed from its Git URL, as it isn't updated from
 * here, for a hook that isn't installed or is turned off, and before any check found a release.
 */
export const standing = derived(
  (): { [I in Installable]: 'outdated' | 'latest' | null } => {
    const { latest, installed } = read(knownVersions)
    const against = (version: string) => {
      const older = isOlder(version, latest)
      return older === null ? null : older ? 'outdated' : 'latest'
    }
    return {
      plugin: installed?.origin === 'git' ? against(read(pluginVersion)) : null,
      hook:
        installed?.hook.kind === 'installed'
          ? against(installed.hook.version)
          : null,
    }
  }
)

/** The latest release while either of the two is older than it, for the header's warning, or ''. */
export const availableUpdate = derived((): string => {
  const { plugin: own, hook } = read(standing)
  return own === 'outdated' || hook === 'outdated'
    ? read(knownVersions).latest
    : ''
})

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Whether the day's check is due: the last one is a day old or more, or, by a clock that was set back since,
 * in the future.
 */
export function isCheckDue(): boolean {
  const { askedAt } = read(knownVersions)
  const now = Date.now()
  return now - askedAt >= DAY_MS || askedAt > now
}

/** The newest check's number: only its answer lands, as an earlier one may be for another worktree. */
let newestCheck = 0

/** Drops a check that an earlier run of the panel left running, as a plain variable outlives one in the tests. */
export function dropChecks(): void {
  newestCheck += 1
}

/**
 * Asks the worker which versions are installed and which release is the latest, and keeps the answer. What is
 * known already stays until then, and what a failed check couldn't learn stays after it.
 */
export async function checkVersions(): Promise<void> {
  newestCheck += 1
  const check = newestCheck
  set(checking, true)
  set(knownVersions, { ...read(knownVersions), askedAt: Date.now() })
  let answer: VersionsAnswer | null
  try {
    answer = await plugin.request('openspec.versions')
  } catch {
    answer = null
  }
  if (check !== newestCheck) return
  const known = read(knownVersions)
  set(knownVersions, {
    askedAt: known.askedAt,
    latest: answer?.latest ?? known.latest,
    failed: answer === null || answer.latest === null,
    installed: answer
      ? { origin: answer.origin, hook: answer.hook, commands: answer.commands }
      : known.installed,
  })
  set(checking, false)
}

/** Orca's longest time for a request: the worker stops what it runs before that (see `installer`). */
const INSTALL_TIMEOUT_MS = 120_000

/**
 * Installs or updates `what`, on the press of its button, and then checks again, so the page shows what is
 * installed now. While one runs, or a check does, it does nothing.
 *
 * An update of the plugin itself gets no answer: Orca stops this panel and opens it on the new version.
 */
export async function install(what: Installable): Promise<void> {
  if (read(installing) !== null || read(checking)) return
  set(installing, what)
  set(outcomes, { ...read(outcomes), [what]: undefined })
  let outcome: InstallAnswer
  try {
    outcome = await plugin.request('openspec.install', what, {
      timeoutMs: INSTALL_TIMEOUT_MS,
    })
  } catch (error) {
    outcome = {
      kind: 'failed',
      message: error instanceof Error ? error.message : String(error),
    }
  }
  if (outcome.kind === 'done') await checkVersions()
  set(outcomes, { ...read(outcomes), [what]: outcome })
  set(installing, null)
}
