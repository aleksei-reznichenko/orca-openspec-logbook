// Finds which sessions of coding agents worked on which changes, from the changes' timing logs. Only
// src/worker.ts imports it, through this folder's index.ts. Its file calls are synchronous, as those of
// scan.ts are, for the reason its header gives.
import { lstatSync } from 'node:fs'
import { readTimingLog } from '../shared/openspec'
import { isGone, listFolders, readListed } from './scan'

/** What a read found in one log: when each session wrote its last line, and the file's size and time then. */
type LogSessions = {
  size: number
  mtimeMs: number
  lastLines: ReadonlyMap<string, number>
}

/**
 * What the reader remembers of the logs in one `changes` folder between reads, by their paths, so a log whose
 * size and last-modified time are as remembered isn't opened again. Each read replaces them with the logs it
 * found, so one that went away is forgotten. Make it with `sessionsMemory`.
 */
export type SessionsMemory = { logs: ReadonlyMap<string, LogSessions> }

/** A memory that holds nothing yet, for a `changes` folder not read before. */
export function sessionsMemory(): SessionsMemory {
  return { logs: new Map() }
}

/**
 * The sessions in the log at `path`, as `known`, what the last read found there, while the file is the same;
 * `undefined` when there is no log: none, a link, which is never followed, or no regular file.
 */
function readLog(
  path: string,
  known: LogSessions | undefined
): LogSessions | undefined {
  try {
    const info = lstatSync(path)
    if (!info.isFile()) return undefined
    const { size, mtimeMs } = info
    if (known && known.size === size && known.mtimeMs === mtimeMs) return known
    // The events come oldest first, so a session's last one stays.
    const lastLines = new Map(
      readTimingLog(readListed(path) ?? '').map(({ s, at }) => [s, at])
    )
    return { size, mtimeMs, lastLines }
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/**
 * The changes each session worked on, by the session as the logs name it (the first 8 characters of its id):
 * the keys of those whose `timing.jsonl` has a line of it, `<name>` for an active change and `archive/<name>`
 * for an archived one, the one it logged on last first. All of the archive counts, however old, and a missing
 * `changesDir` gives none. No link is followed, so nothing outside the `openspec` folder is read. An error other
 * than a missing file, such as a log the worker may not read, is thrown.
 */
export function readSessions(
  changesDir: string,
  memory: SessionsMemory
): Map<string, string[]> {
  const folders = listFolders(changesDir)
  const keys = [
    ...folders.filter((name) => name !== 'archive'),
    // A link of that name isn't among the folders.
    ...(folders.includes('archive')
      ? listFolders(`${changesDir}/archive`).map((name) => `archive/${name}`)
      : []),
  ]
  const logs = new Map<string, LogSessions>()
  const worked = new Map<string, { key: string; at: number }[]>()
  for (const key of keys) {
    const path = `${changesDir}/${key}/timing.jsonl`
    const log = readLog(path, memory.logs.get(path))
    if (!log) continue
    logs.set(path, log)
    for (const [session, at] of log.lastLines)
      worked.set(session, [...(worked.get(session) ?? []), { key, at }])
  }
  memory.logs = logs
  return new Map(
    [...worked].map(([session, changes]) => [
      session,
      changes.sort((a, b) => b.at - a.at).map(({ key }) => key),
    ])
  )
}
