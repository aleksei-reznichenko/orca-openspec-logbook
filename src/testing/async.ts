import { mock } from 'node:test'

/** A promise and the means to settle it later: an answer the test lets land, or fail, when it chooses. */
export function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<T>((settle, refuse) => {
    resolve = settle
    reject = refuse
  })
  return { promise, resolve, reject }
}

/**
 * Runs `use` with `setInterval` faked: `beat(n)` passes n seconds, a heartbeat each (see `setup`). The
 * beats run at once, one after another, before any read a beat starts can land.
 */
export async function withHeartbeats(use: (beat: (seconds?: number) => void) => Promise<void>): Promise<void> {
  mock.timers.enable({ apis: ['setInterval'] })
  try {
    await use((seconds = 1) => {
      for (let i = 0; i < seconds; i++) mock.timers.tick(1000)
    })
  } finally {
    mock.timers.reset()
  }
}
