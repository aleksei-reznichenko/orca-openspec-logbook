// Reads a worktree's OpenSpec changes as the `openspec` CLI would report them, without running it.
// Only src/worker.ts imports this file: the panel can't read files.
import { lstat, readdir, readFile, type Stats } from 'node:fs/promises'
import type { ArtifactStatus, Change, Task, TaskGroup, TimingAnswer } from '../shared/openspec'
import {
  archiveTime,
  busyTime,
  costOf,
  isCalendarDate,
  logCost,
  readTimingLog,
  splitArchiveName,
  taskCosts,
  taskTimes,
  timingBreakdown,
} from '../shared/openspec'

/**
 * A task line, copied from OpenSpec CLI 2.4.1 (`dist/utils/task-progress.js`, `TASK_LINE_PATTERN`):
 * any list item (`-`, `*`, `+`, `1.` or `1)`, nested ones too) holding a checkbox with at most one
 * character in it. Only `x` or `X` counts as checked, so `[~]` reads as unchecked. The closing
 * bracket can't be followed by `(` or `[`, which keeps a link bullet such as `- [A](…)` out.
 */
const TASK_LINE_PATTERN = /^\s*(?:[-*+]|\d{1,9}[.)])\s*\[(?:\s*([^\]\s]?)\s*\](?![([])|\s+\])\s*(.*)/

/**
 * A line that ends the task above it rather than continuing its text, copied from the same file
 * (`TASK_TEXT_BREAK_PATTERN`): a blank line, a heading, a code fence, a block quote, an HTML comment
 * or declaration, a setext underline or thematic break, or any list item.
 */
const TASK_TEXT_BREAK_PATTERN = new RegExp(
  [
    /^\s*$/,
    /^\s*#{1,6}(?:\s|$)/,
    /^\s*(?:```|~~~)/,
    /^\s*>/,
    /^\s*<[!?]/,
    /^\s*(?:=+|-+)\s*$/,
    /^\s*([-*_])(?:\s*\1){2,}\s*$/,
    /^\s*(?:[-*+]|\d{1,9}[.)])(?:\s|$)/,
  ]
    .map((part) => part.source)
    .join('|')
)

/** A trailing odd run of `\`: a Markdown hard line break (same file, `HARD_BREAK_PATTERN`). */
const HARD_BREAK_PATTERN = /(?<!\\)(?:\\\\)*\\$/

/** A `## ` heading, which starts a group; `#` and `###` headings don't. */
const GROUP_HEADING = /^ {0,3}##(?:[ \t]|$)(.*)$/

/** The number a task's text starts with, such as "2.1" or "2.1." (whose dot is dropped). */
const TASK_NUMBER = /^(\d+(?:\.\d+)*)\.?(?:\s+|$)/

/** A change's tasks: its groups, and the counts and summary `openspec list --json` gives. */
export type TaskProgress = {
  taskGroups: TaskGroup[]
  completedTasks: number
  totalTasks: number
  status: 'no-tasks' | 'complete' | 'in-progress'
}

/**
 * Parses a change's `tasks.md`. Tasks count as the CLI counts them. Each `## ` heading starts a group
 * titled with its text, kept even when it holds no task; tasks before the first one go into a
 * leading group titled "Tasks". A task's `id` is the number its text starts with, or else its
 * position in the change, from 1. Its `text` is the rest, with the lines that continue it joined by
 * line breaks (the CLI joins them with spaces), so its first line stays the line in `tasks.md`.
 */
export function parseTasks(text: string): TaskProgress {
  const groups: { title: string; tasks: Task[] }[] = []
  let group: { title: string; tasks: Task[] } | undefined
  let task: Task | undefined
  let count = 0
  // Splitting on CRLF too changes no match: every pattern above allows trailing whitespace.
  for (const line of text.split(/\r?\n/)) {
    const heading = GROUP_HEADING.exec(line)
    if (heading) {
      group = { title: heading[1].replace(/[ \t]+#+[ \t]*$/, '').trim(), tasks: [] }
      groups.push(group)
      task = undefined
      continue
    }
    const match = TASK_LINE_PATTERN.exec(line)
    if (match) {
      count += 1
      const description = match[2].trim()
      const number = TASK_NUMBER.exec(description)
      task = {
        id: number ? number[1] : String(count),
        text: number ? description.slice(number[0].length) : description,
        done: (match[1] ?? '').toLowerCase() === 'x',
      }
      if (!group) {
        group = { title: 'Tasks', tasks: [] }
        groups.push(group)
      }
      group.tasks.push(task)
    } else if (task && !TASK_TEXT_BREAK_PATTERN.test(line)) {
      const head = HARD_BREAK_PATTERN.test(task.text) ? task.text.slice(0, -1).trimEnd() : task.text
      task.text = head ? `${head}\n${line.trim()}` : line.trim()
    } else {
      task = undefined
    }
  }
  const tasks = groups.flatMap((item) => item.tasks)
  const completedTasks = tasks.filter((item) => item.done).length
  return {
    taskGroups: groups,
    completedTasks,
    totalTasks: tasks.length,
    status: tasks.length === 0 ? 'no-tasks' : completedTasks === tasks.length ? 'complete' : 'in-progress',
  }
}

/** What a change's `.openspec.yaml` declares that the scan uses. */
export type ChangeMetadata = { schema: string; skipSpecs: boolean; created?: string }

/** A `key: value` line at the start of a line, the way the CLI writes `.openspec.yaml`. */
const METADATA_LINE = /^(schema|skip_specs|created)[ \t]*:(.*)$/

/**
 * Reads `schema:`, `skip_specs:` and `created:` from a change's `.openspec.yaml` (`undefined` when it
 * has none), line by line, since the plugin has no package to bring in a YAML parser. A missing file
 * or `schema:` means spec-driven, the CLI's default. Only an unquoted YAML `true` skips specs, as only
 * a boolean passes the CLI's check. `created:` is kept only when it is a `YYYY-MM-DD` date, quoted or
 * not, the way the CLI writes the local date it created the change on.
 */
export function readMetadata(text: string | undefined): ChangeMetadata {
  const metadata: ChangeMetadata = { schema: 'spec-driven', skipSpecs: false }
  let created: string | undefined
  for (const line of (text ?? '').split(/\r?\n/)) {
    const entry = METADATA_LINE.exec(line)
    if (!entry) continue
    // A comment starts at a `#` after a space, as in `schema: spec-driven # the default`.
    const value = entry[2].replace(/(?:^|[ \t])#.*$/, '').trim()
    const unquoted = /^(["'])(.*)\1$/.exec(value)?.[2] ?? value
    if (entry[1] === 'schema') metadata.schema = unquoted
    else if (entry[1] === 'created') created = isCalendarDate(unquoted) ? unquoted : undefined
    else metadata.skipSpecs = /^(?:true|True|TRUE)$/.test(value)
  }
  return created ? { ...metadata, created } : metadata
}

/**
 * The spec-driven schema's artifacts in the CLI's build order, with what each requires and the
 * file that makes it done: specs is any `*.md` under `specs/`, outside folders and files whose name
 * starts with a dot (the CLI's glob `specs/**\/*.md` skips those).
 */
const SPEC_DRIVEN_ARTIFACTS: readonly { id: string; requires: readonly string[]; done: (file: string) => boolean }[] = [
  { id: 'proposal', requires: [], done: (file) => file === 'proposal.md' },
  { id: 'specs', requires: ['proposal'], done: (file) => /^specs\/(?:[^/.][^/]*\/)*[^/.][^/]*\.md$/.test(file) },
  { id: 'design', requires: ['proposal'], done: (file) => file === 'design.md' },
  { id: 'tasks', requires: ['specs', 'design'], done: (file) => file === 'tasks.md' },
]

/**
 * A change's artifacts and their states, as `openspec status --change <name> --json` reports them,
 * from the paths of the files in its folder (relative, with `/`). An artifact is done when its file
 * exists; `ready` when everything it requires is done; `blocked` otherwise. With `skip_specs`, specs
 * counts as done for what requires it and shows as `skipped`, unless its files exist. A schema
 * other than spec-driven gives no artifacts: the panel doesn't know its artifacts.
 */
export function artifactStates(
  files: readonly string[],
  metadata: ChangeMetadata
): { id: string; status: ArtifactStatus }[] {
  if (metadata.schema !== 'spec-driven') return []
  const done = new Set(
    SPEC_DRIVEN_ARTIFACTS.filter((artifact) => files.some(artifact.done)).map((artifact) => artifact.id)
  )
  const skipped = metadata.skipSpecs && !done.has('specs')
  const complete = new Set(skipped ? [...done, 'specs'] : done)
  return SPEC_DRIVEN_ARTIFACTS.map((artifact) => ({
    id: artifact.id,
    status:
      skipped && artifact.id === 'specs'
        ? 'skipped'
        : done.has(artifact.id)
          ? 'done'
          : artifact.requires.every((id) => complete.has(id))
            ? 'ready'
            : 'blocked',
  }))
}

/** Whether a read failed because the file or folder is gone. */
function isGone(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'ENOENT'
}

/** A file's text, or `undefined` when it doesn't exist or is a link, which is never followed. */
async function readOptional(path: string): Promise<string | undefined> {
  try {
    if ((await lstat(path)).isSymbolicLink()) return undefined
    return await readFile(path, 'utf8')
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/**
 * When a file last changed, to the nearest millisecond, as Node's `mtime` rounds it for the CLI.
 * Orca runs the worker on its own runtime, whose `mtime` drops the fraction instead.
 */
function toMilliseconds(info: Stats): number {
  return Math.round(info.mtimeMs)
}

/**
 * The files in a change's folder at any depth, by path relative to it with `/`, and the newest time
 * one of them changed, as the CLI finds it for `lastModified`. Links are passed over wherever they
 * point, where the CLI follows them, so nothing outside the `openspec` folder is read. An entry that
 * goes away while it is read is passed over too.
 */
async function listFiles(dir: string): Promise<{ files: string[]; newest: number | undefined }> {
  const files: string[] = []
  let newest: number | undefined
  const walk = async (folder: string, prefix: string): Promise<void> => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue
      const path = `${folder}/${entry.name}`
      try {
        if (entry.isDirectory()) {
          await walk(path, `${prefix}${entry.name}/`)
          continue
        }
        const info = await lstat(path)
        newest = Math.max(newest ?? -Infinity, toMilliseconds(info))
        if (info.isFile()) files.push(`${prefix}${entry.name}`)
      } catch (error) {
        if (!isGone(error)) throw error
      }
    }
  }
  await walk(dir, '')
  return { files, newest }
}

/**
 * One change folder as a `Change`, or `undefined` when the folder went away while it was read. An
 * `archived` one is marked so, with the time its log says it was archived.
 */
async function readChange(changesDir: string, name: string, archived: boolean): Promise<Change | undefined> {
  const dir = `${changesDir}/${name}`
  try {
    const { files, newest } = await listFiles(dir)
    // A folder that holds no file is as new as the folder itself, as in `openspec list`.
    const lastModified = newest ?? toMilliseconds(await lstat(dir))
    const tasks = parseTasks((await readOptional(`${dir}/tasks.md`)) ?? '')
    const metadata = readMetadata(await readOptional(`${dir}/.openspec.yaml`))
    // The hook's log of the agent's turns: a change worked on without it has none.
    const log = await readOptional(`${dir}/timing.jsonl`)
    const busyMs = log === undefined ? undefined : busyTime(log)
    const cost = log === undefined ? undefined : logCost(log, costOf)
    const times = log === undefined ? {} : taskTimes(log)
    const costs = log === undefined ? {} : taskCosts(log, costOf)
    const archivedAt = archived && log !== undefined ? archiveTime(log) : undefined
    // Each task with its busy time and cost, when the log holds a tick of it.
    const taskGroups = tasks.taskGroups.map((group) => ({
      ...group,
      tasks: group.tasks.map((task) => ({
        ...task,
        ...(Object.hasOwn(times, task.id) ? { busyMs: times[task.id] } : {}),
        ...(Object.hasOwn(costs, task.id) ? { cost: costs[task.id] } : {}),
      })),
    }))
    return {
      name,
      ...(archived ? { archived: true as const } : {}),
      completedTasks: tasks.completedTasks,
      totalTasks: tasks.totalTasks,
      lastModified: new Date(lastModified).toISOString(),
      status: tasks.status,
      artifacts: artifactStates(files, metadata),
      taskGroups,
      ...(metadata.created ? { created: metadata.created } : {}),
      ...(busyMs === undefined ? {} : { busyMs }),
      ...(cost === undefined ? {} : { cost }),
      ...(archivedAt === undefined ? {} : { archivedAt: new Date(archivedAt).toISOString() }),
    }
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/** The names of the folders in `dir`: none when it is missing, or a link, as no link is followed. */
async function listFolders(dir: string): Promise<string[]> {
  try {
    if ((await lstat(dir)).isSymbolicLink()) return []
    const entries = await readdir(dir, { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  } catch (error) {
    if (isGone(error)) return []
    throw error
  }
}

/**
 * The changes in the folders `names` of `dir`, in that order, without those that went away meanwhile,
 * marked `archived` or not.
 */
async function readFolders(dir: string, names: readonly string[], archived: boolean): Promise<Change[]> {
  const changes = await Promise.all(names.map((name) => readChange(dir, name, archived)))
  return changes.filter((change): change is Change => change !== undefined)
}

/**
 * Reads the active changes in a worktree's `openspec/changes` folder: one per folder in it except
 * `archive`, listed newest first by `lastModified` (as `openspec list` sorts them), then by name. A
 * missing folder gives none. A file or change that goes away while it is read counts as absent; any
 * other error, such as a folder the worker may not read, is thrown. No link is followed, wherever it
 * points, so nothing outside the `openspec` folder is read: a link counts as absent, where the CLI
 * would follow it.
 */
export async function readChanges(changesDir: string): Promise<Change[]> {
  const names = (await listFolders(changesDir)).filter((name) => name !== 'archive')
  const changes = await readFolders(changesDir, names, false)
  return changes.sort((a, b) => Date.parse(b.lastModified) - Date.parse(a.lastModified) || a.name.localeCompare(b.name))
}

/** The most archived changes one read gives: the list draws a row for each. */
const ARCHIVE_LIMIT = 100

/**
 * The most the archived changes in one answer may add up to, as `weigh` counts them. Orca refuses a
 * worker's answer whole past 1,048,576 bytes or 10,000 objects, and these stay about 5% below both.
 */
const ANSWER_LIMIT = { bytes: 1_000_000, objects: 9_500 }

const utf8 = new TextEncoder()

/**
 * What a value adds to a worker's answer, counted as Orca (1.4.312) counts it. In bytes, a string is
 * as long as its UTF-8 text, a number 8, and `true`, `false` or `null` 1; a list adds 8, and 4 for
 * each item; an object adds 4 for each field, and the field's name. In objects, every list and every
 * object counts as one.
 */
function weigh(value: unknown): { bytes: number; objects: number } {
  if (typeof value === 'string') return { bytes: utf8.encode(value).byteLength, objects: 0 }
  if (typeof value === 'number') return { bytes: 8, objects: 0 }
  if (typeof value !== 'object' || value === null) return { bytes: 1, objects: 0 }
  const isList = Array.isArray(value)
  const total = { bytes: isList ? 8 : 0, objects: 1 }
  for (const [name, item] of Object.entries(value)) {
    const added = weigh(item)
    total.bytes += 4 + (isList ? 0 : utf8.encode(name).byteLength) + added.bytes
    total.objects += added.objects
  }
  return total
}

/** The date an archived change's folder name starts with, or `''` without one, which sorts last. */
const archiveDateOf = (name: string): string => splitArchiveName(name).date ?? ''

/**
 * Sorts archived changes' folder names newest first by their dates, then by name, undated ones last:
 * the order before their logs are read, which only the dates of `byArchiveTime` already follow.
 */
function byArchiveDate(a: string, b: string): number {
  return (
    archiveDateOf(b).localeCompare(archiveDateOf(a)) || splitArchiveName(a).name.localeCompare(splitArchiveName(b).name)
  )
}

/**
 * Sorts archived changes newest first by their names' dates, then, within a date, newest first by
 * `archivedAt`, those without one after them by name. The undated ones come last, in the same order.
 */
function byArchiveTime(a: Change, b: Change): number {
  const byDate = archiveDateOf(b.name).localeCompare(archiveDateOf(a.name))
  if (byDate !== 0) return byDate
  const [first, second] = [a.archivedAt, b.archivedAt].map((time) =>
    time === undefined ? undefined : Date.parse(time)
  )
  if (first !== undefined && second !== undefined && first !== second) return second - first
  if ((first === undefined) !== (second === undefined)) return first === undefined ? 1 : -1
  return splitArchiveName(a.name).name.localeCompare(splitArchiveName(b.name).name)
}

/**
 * Reads the archived changes in a worktree's `openspec/changes/archive` folder, each marked
 * `archived`: one per folder in it whose name doesn't start with a dot, as `openspec list --archived`
 * lists them. They come newest first by the date their names start with, then by when their logs say
 * they were archived, then by name, and those without a date last (see `byArchiveTime`). Files' times
 * don't count, as a fresh checkout gives every file the same one.
 *
 * Only the newest 100 are read, and the whole day of the 100th, since its order within the day comes
 * from the logs. Of the 100 newest, those that fit in one answer (see `ANSWER_LIMIT`) come back;
 * `older` counts the ones left out. As in `readChanges`, what is missing, goes away or is a link
 * counts as absent, and any other error is thrown.
 */
export async function readArchive(changesDir: string): Promise<{ changes: Change[]; older: number }> {
  // Looked for among the folders of `changes`, so a link in place of either one counts as missing.
  if (!(await listFolders(changesDir)).includes('archive')) return { changes: [], older: 0 }
  const archiveDir = `${changesDir}/archive`
  const names = (await listFolders(archiveDir)).filter((name) => !name.startsWith('.')).sort(byArchiveDate)
  let end = Math.min(names.length, ARCHIVE_LIMIT)
  while (end < names.length && archiveDateOf(names[end]) === archiveDateOf(names[end - 1])) end++
  const read = (await readFolders(archiveDir, names.slice(0, end), true)).sort(byArchiveTime)
  const changes: Change[] = []
  const answer = { bytes: 0, objects: 0 }
  for (const change of read.slice(0, ARCHIVE_LIMIT)) {
    const added = weigh(change)
    answer.bytes += added.bytes
    answer.objects += added.objects
    if (answer.bytes > ANSWER_LIMIT.bytes || answer.objects > ANSWER_LIMIT.objects) break
    changes.push(change)
  }
  return { changes, older: read.length - changes.length + names.length - end }
}

/**
 * One change's time split by phase and item (see `timingBreakdown`), priced by the rates table, from the
 * `timing.jsonl` in its folder of `changesDir`: `key` is its folder's name, or `archive/` and its folder's
 * name for an archived change. The name is used only when it is a folder of `changes`, other than
 * `archive`, or of `changes/archive`, as `readChanges` and `readArchive` list them, so a key such as
 * `../specs` reads nothing, and no link is followed. `no-log` for any other key, a change without a log,
 * or a log without a timed event.
 */
export async function readTiming(
  changesDir: string,
  key: string
): Promise<Extract<TimingAnswer, { kind: 'timing' | 'no-log' }>> {
  const archived = key.startsWith('archive/')
  const dir = archived ? `${changesDir}/archive` : changesDir
  const name = archived ? key.slice('archive/'.length) : key
  const names = await listFolders(dir)
  if (!names.includes(name) || (!archived && name === 'archive')) return { kind: 'no-log' }
  const log = await readOptional(`${dir}/${name}/timing.jsonl`)
  const breakdown = log === undefined ? undefined : timingBreakdown(readTimingLog(log), costOf)
  return breakdown ? { kind: 'timing', breakdown } : { kind: 'no-log' }
}
