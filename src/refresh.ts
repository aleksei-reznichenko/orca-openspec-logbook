import { atom, read, set } from 'orca'

/** True while a reload runs. Unkeyed, so it starts over at false when the panel reloads. */
export const refreshing = atom(false)

/**
 * Runs `load` and keeps `refreshing` true until it settles, whether it resolves or rejects; a
 * rejection reaches the caller. A call while a reload is still running returns at once without
 * calling `load`. Call it from a press handler, because atoms throw when set during rendering.
 */
export async function refresh(load: () => Promise<unknown>): Promise<void> {
  if (read(refreshing)) return
  set(refreshing, true)
  try {
    await load()
  } finally {
    set(refreshing, false)
  }
}
