import { atom, plugin, read, set } from 'orca'
import { dataSource } from '../entities/change'
import { pluginVersion } from '../entities/release'
import type { ModeAnswer } from '../shared/openspec'
import { switchData } from './navigation'

/**
 * Whether the header draws, on the About page, the developer tools, the switches to the component gallery
 * and to the sample changes: while `pnpm run dev` runs, as the worker says (see `learnMode`). Kept across panel
 * runs, so a run draws the last answer's header until its own answer lands.
 */
export const devTools = atom('devTools', false, { persist: 'plugin' })

/**
 * Asks the worker whether the panel draws its developer tools, when the panel opens and on its
 * heartbeat (see `setup`), as `pnpm run dev` may start or end at any time. Without them, the panel leaves the sample changes, the
 * first run's default, for the worktree's, as it has no switch back to them. The answer also names the
 * version of the plugin that runs, which the About page shows (see `pluginVersion`). A failed request
 * leaves the last answer in place.
 *
 * Returns that version, or undefined when the worker didn't say it.
 */
export async function learnMode(): Promise<string | undefined> {
  let answer: ModeAnswer
  try {
    answer = await plugin.request('openspec.mode')
  } catch {
    return undefined
  }
  const { dev, version } = answer
  set(devTools, dev)
  if (version !== undefined) set(pluginVersion, version)
  if (!dev && read(dataSource) === 'sample') switchData()
  return version
}
