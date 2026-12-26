// Reads a worktree's OpenSpec changes as the `openspec` CLI would report them, without running it.
// Only src/worker.ts imports this file: the panel can't read files.
//
// Its file calls are synchronous. A read of a list makes a few hundred of them, and each asynchronous
// call costs a promise and a trip through Node's thread pool: more CPU than the call itself. The worker
// answers nothing else for the few milliseconds a read takes, and only this plugin's panel asks it.
import { lstatSync, readdirSync, readFileSync, type Stats } from 'node:fs'
import type {
  ArtifactStatus,
  Change,
  DocumentAnswer,
  DocumentId,
  Task,
  TaskGroup,
  TimingAnswer,
} from '../shared/openspec'
import {
  archiveTime,
  busyTime,
  costOf,
  documentFiles,
  isCalendarDate,
  logCost,
  longestDocument,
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
const TASK_LINE_PATTERN =
  /^\s*(?:[-*+]|\d{1,9}[.)])\s*\[(?:\s*([^\]\s]?)\s*\](?![([])|\s+\])\s*(.*)/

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
      group = {
        title: heading[1].replace(/[ \t]+#+[ \t]*$/, '').trim(),
        tasks: [],
      }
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
      const head = HARD_BREAK_PATTERN.test(task.text)
        ? task.text.slice(0, -1).trimEnd()
        : task.text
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
    status:
      tasks.length === 0
        ? 'no-tasks'
        : completedTasks === tasks.length
          ? 'complete'
          : 'in-progress',
  }
}

/** What a change's `.openspec.yaml` declares that the scan uses. */
export type ChangeMetadata = {
  schema: string
  skipSpecs: boolean
  created?: string
  goal?: string
}

/** A `key: value` line at the start of a line, the way the CLI writes `.openspec.yaml`. */
const METADATA_LINE = /^(schema|skip_specs|created)[ \t]*:(.*)$/

/**
 * The line that starts a change's goal, whose text can go on over the lines after it. It can hold the line breaks that
 * YAML takes for none, U+2028 and U+2029, which `.` doesn't match.
 */
const GOAL_LINE = /^goal[ \t]*:([\s\S]*)$/

/**
 * The text of `goal:` among the `lines` of a change's `.openspec.yaml`, on one line, or `undefined` when there
 * is none or it is blank. It takes the forms in which `openspec new change --goal` writes one (tried with
 * OpenSpec CLI 2.4.1): plain, or in quotes when the text needs them, both folded onto indented lines when they
 * are long, and as a `|-` block when the text has line breaks. In double quotes, a line can also end within a
 * word, with a `\` (see `foldedLine`).
 */
function readGoal(lines: readonly string[]): string | undefined {
  const start = lines.findIndex((line) => GOAL_LINE.test(line))
  if (start === -1) return undefined
  const after = lines.slice(start + 1)
  // The first line that starts at the left edge is the next key, or a comment.
  const end = after.findIndex((line) => /^\S/.test(line))
  const more = end === -1 ? after : after.slice(0, end)
  // Only YAML's own white space goes here: a no-break space is text, and a `#` after one starts no comment.
  const first = (GOAL_LINE.exec(lines[start])?.[1] ?? '').replace(
    /^[ \t]+|[ \t]+$/g,
    ''
  )
  const oneLine = (parts: readonly string[]) =>
    parts.join(' ').replace(/\s+/g, ' ').trim()
  // A block's text stands as it is, without quotes, escapes or comments.
  if (/^[|>][-+\d]*(?: |$)/.test(first)) return oneLine(more) || undefined
  const text = oneLine(
    first.startsWith('"')
      ? [[first, ...more].map(foldedLine).join('')]
      : [first, ...more]
  )
  const double = /^"((?:[^"\\]|\\.)*)"(?: #.*)?$/.exec(text)
  if (double) return oneLine([unescaped(double[1])]) || undefined
  const single = /^'((?:[^']|'')*)'(?: #.*)?$/.exec(text)
  if (single) return oneLine([single[1].replaceAll("''", "'")]) || undefined
  return (
    oneLine([[first, ...more].join(' ').replace(/(?:^|[ \t])#[\s\S]*$/, '')])
    || undefined
  )
}

/**
 * A line of a double-quoted text over several lines, ready to be put before the next one: with a space at its
 * end, or, where it ends in a `\` that no other escapes, without that and without a space, as YAML reads it. The CLI
 * ends a line so within a word that is too long for it, such as a link.
 */
function foldedLine(line: string): string {
  const text = line.trim()
  return /(?<!\\)(?:\\\\)*\\$/.test(text) ? text.slice(0, -1) : `${text} `
}

/** What YAML's escapes of one letter stand for, but for those that stand for themselves, as `\"` does. */
const ESCAPES: Readonly<Record<string, string>> = {
  0: '\0',
  a: '\x07',
  b: '\b',
  t: '\t',
  n: '\n',
  v: '\v',
  f: '\f',
  r: '\r',
  e: '\x1b',
  N: '\x85',
  _: '\u00a0',
  L: '\u2028',
  P: '\u2029',
}

/** `text`, from between double quotes, with YAML's escapes read; what isn't one stays as it is written. */
function unescaped(text: string): string {
  return text.replace(
    /\\(?:x([\da-fA-F]{2})|u([\da-fA-F]{4})|U(0010[\da-fA-F]{4}|000[\da-fA-F]{5})|(.))/g,
    (all, two?: string, four?: string, eight?: string, letter = '') => {
      const code = two ?? four ?? eight
      if (code !== undefined)
        return String.fromCodePoint(Number.parseInt(code, 16))
      return ESCAPES[letter] ?? (/[ "/\\\t]/.test(letter) ? letter : all)
    }
  )
}

/**
 * How many characters of a goal the panel gets at most: almost four times what agents are told to write. Orca refuses
 * a layout with a text over 16,384, and keeps the last one, so a longer goal would stop the panel from updating.
 */
const GOAL_LIMIT = 300

/** `goal`, cut to `GOAL_LIMIT` characters, the last an ellipsis, when it is longer. */
function shortened(goal: string): string {
  // By code points, so the cut doesn't part the two halves of an emoji.
  const characters = [...goal]
  return characters.length <= GOAL_LIMIT
    ? goal
    : `${characters
        .slice(0, GOAL_LIMIT - 1)
        .join('')
        .trimEnd()}…`
}

/**
 * Reads `schema:`, `skip_specs:`, `created:` and `goal:` from a change's `.openspec.yaml` (`undefined` when it
 * has none), line by line, since the plugin has no package to bring in a YAML parser. A missing file
 * or `schema:` means spec-driven, the CLI's default. Only an unquoted YAML `true` skips specs, as only
 * a boolean passes the CLI's check. `created:` is kept only when it is a `YYYY-MM-DD` date, quoted or
 * not, the way the CLI writes the local date it created the change on. `goal:` alone can take several lines
 * (see `readGoal`), and is cut when it is very long (see `shortened`).
 */
export function readMetadata(text: string | undefined): ChangeMetadata {
  const metadata: ChangeMetadata = { schema: 'spec-driven', skipSpecs: false }
  let created: string | undefined
  const lines = (text ?? '').split(/\r?\n/)
  for (const line of lines) {
    const entry = METADATA_LINE.exec(line)
    if (!entry) continue
    // A comment starts at a `#` after a space, as in `schema: spec-driven # the default`.
    const value = entry[2].replace(/(?:^|[ \t])#.*$/, '').trim()
    const unquoted = /^(["'])(.*)\1$/.exec(value)?.[2] ?? value
    if (entry[1] === 'schema') metadata.schema = unquoted
    else if (entry[1] === 'created')
      created = isCalendarDate(unquoted) ? unquoted : undefined
    else metadata.skipSpecs = /^(?:true|True|TRUE)$/.test(value)
  }
  const goal = readGoal(lines)
  return {
    ...metadata,
    ...(created ? { created } : {}),
    ...(goal ? { goal: shortened(goal) } : {}),
  }
}

/**
 * The spec-driven schema's artifacts in the CLI's build order, with what each requires and the
 * file that makes it done: specs is any `*.md` under `specs/`, outside folders and files whose name
 * starts with a dot (the CLI's glob `specs/**\/*.md` skips those).
 */
const SPEC_DRIVEN_ARTIFACTS: readonly {
  id: string
  requires: readonly string[]
  done: (file: string) => boolean
}[] = [
  { id: 'proposal', requires: [], done: (file) => file === 'proposal.md' },
  {
    id: 'specs',
    requires: ['proposal'],
    done: (file) => /^specs\/(?:[^/.][^/]*\/)*[^/.][^/]*\.md$/.test(file),
  },
  {
    id: 'design',
    requires: ['proposal'],
    done: (file) => file === 'design.md',
  },
  {
    id: 'tasks',
    requires: ['specs', 'design'],
    done: (file) => file === 'tasks.md',
  },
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
    SPEC_DRIVEN_ARTIFACTS.filter((artifact) => files.some(artifact.done)).map(
      (artifact) => artifact.id
    )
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
export function isGone(error: unknown): boolean {
  return (
    typeof error === 'object'
    && error !== null
    && (error as { code?: unknown }).code === 'ENOENT'
  )
}

/**
 * A file's text, or `undefined` when it doesn't exist or isn't a regular file: a link, which is never
 * followed, a folder, or a special file such as a named pipe, whose read would never end and, being
 * synchronous, would hold up the whole worker.
 */
function readOptional(path: string): string | undefined {
  try {
    if (!lstatSync(path).isFile()) return undefined
    return readFileSync(path, 'utf8')
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/**
 * The text of a file the walk of its folder listed as a regular file (see `listFiles`), so it was neither
 * a link, a folder nor a special file then, or `undefined` when it went away since. The read follows a
 * link: a file swapped for one after the walk saw it, during the rest of that walk, would be read
 * through it. Checking again would cost the `lstat` per file this reading saves, and only whoever can
 * already write in the worktree, as the person's account, could make that swap.
 */
export function readListed(path: string): string | undefined {
  try {
    return readFileSync(path, 'utf8')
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
function listFiles(dir: string): {
  files: string[]
  newest: number | undefined
} {
  const files: string[] = []
  let newest: number | undefined
  const walk = (folder: string, prefix: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue
      const path = `${folder}/${entry.name}`
      try {
        if (entry.isDirectory()) {
          walk(path, `${prefix}${entry.name}/`)
          continue
        }
        const info = lstatSync(path)
        newest = Math.max(newest ?? -Infinity, toMilliseconds(info))
        if (info.isFile()) files.push(`${prefix}${entry.name}`)
      } catch (error) {
        if (!isGone(error)) throw error
      }
    }
  }
  walk(dir, '')
  return { files, newest }
}

/**
 * What a change is made from, as one read of its folder found it: the texts of the three files it is
 * parsed from, each `undefined` while the file is missing or a link, the paths of the folder's files,
 * sorted, and the folder's last-modified time, in milliseconds.
 */
type FolderRead = {
  tasks: string | undefined
  metadata: string | undefined
  log: string | undefined
  files: readonly string[]
  lastModified: number
}

/** What a value adds to a worker's answer, as `weigh` counts it. */
type Weight = { bytes: number; objects: number }

/**
 * A read of a change folder, kept with the change made from it, to tell whether the next read finds
 * the same, and with what the change adds to an answer once `readArchive` has weighed it.
 */
type Remembered = FolderRead & { change: Change; weight?: Weight }

/**
 * What the reader remembers of one list of changes between reads, a `changes` folder's active changes
 * or its archived ones, so that a change whose folder reads the same comes back as the same object,
 * with nothing parsed again (see `readChange`): what the last read found of each folder, by the
 * folder's name. Each read replaces them with the folders it read, so a change no longer read, one
 * that went away or fell out of the archive's newest, is forgotten. One memory serves one list: make
 * it with `readerMemory`, and pass it to `readChanges` or to `readArchive`, never to both.
 */
export type ReaderMemory = { folders: ReadonlyMap<string, Remembered> }

/** A memory that holds nothing yet, for a list not read before. */
export function readerMemory(): ReaderMemory {
  return { folders: new Map() }
}

/** Whether two reads of a change folder found the same texts, files and last-modified time. */
function isSameRead(a: FolderRead, b: FolderRead): boolean {
  return (
    a.tasks === b.tasks
    && a.metadata === b.metadata
    && a.log === b.log
    && a.lastModified === b.lastModified
    && a.files.length === b.files.length
    && a.files.every((file, index) => file === b.files[index])
  )
}

/**
 * The `Change` of the folder `name`, from what a read of it found: an `archived` one is marked so, with
 * the time its log says it was archived.
 */
function changeOf({
  name,
  archived,
  read,
}: {
  name: string
  archived: boolean
  read: FolderRead
}): Change {
  const tasks = parseTasks(read.tasks ?? '')
  const metadata = readMetadata(read.metadata)
  // The hook's log of the agent's turns: a change worked on without it has none. It is parsed once,
  // for all that is read from it.
  const events = read.log === undefined ? undefined : readTimingLog(read.log)
  const busyMs = events === undefined ? undefined : busyTime(events)
  const cost = events === undefined ? undefined : logCost(events, costOf)
  const times = events === undefined ? {} : taskTimes(events)
  const costs = events === undefined ? {} : taskCosts(events, costOf)
  const archivedAt =
    archived && events !== undefined ? archiveTime(events) : undefined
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
    lastModified: new Date(read.lastModified).toISOString(),
    status: tasks.status,
    artifacts: artifactStates(read.files, metadata),
    taskGroups,
    ...(metadata.created ? { created: metadata.created } : {}),
    ...(metadata.goal ? { goal: metadata.goal } : {}),
    ...(busyMs === undefined ? {} : { busyMs }),
    ...(cost === undefined ? {} : { cost }),
    ...(archivedAt === undefined
      ? {}
      : { archivedAt: new Date(archivedAt).toISOString() }),
  }
}

/**
 * Reads the change folder `name` of `dir`, marked `archived` or not: what it found, with the `Change`
 * made from it (see `changeOf`), or `undefined` when the folder went away while it was read. It lists
 * the folder and reads its three files every time, each only where the listing found it as a regular
 * file: one that is a link or a folder counts as missing. When they are all as in `known`, what the last
 * read of this folder gave, it returns `known` itself, the same `Change` object with it, and parses
 * nothing.
 */
function readChange({
  dir,
  name,
  archived,
  known,
}: {
  dir: string
  name: string
  archived: boolean
  known?: Remembered
}): Remembered | undefined {
  const folder = `${dir}/${name}`
  try {
    const { files, newest } = listFiles(folder)
    // The listing already told a regular file from a link, a folder or a special file, so a file it found
    // is read with no `lstat` of its own (see `readListed`).
    const listed = (file: string) =>
      files.includes(file) ? readListed(`${folder}/${file}`) : undefined
    const read: FolderRead = {
      // Sorted, as nothing promises the order a folder is listed in.
      files: files.sort(),
      // A folder that holds no file is as new as the folder itself, as in `openspec list`.
      lastModified: newest ?? toMilliseconds(lstatSync(folder)),
      tasks: listed('tasks.md'),
      metadata: listed('.openspec.yaml'),
      log: listed('timing.jsonl'),
    }
    if (known && isSameRead(known, read)) return known
    return { ...read, change: changeOf({ name, archived, read }) }
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/** The names of the folders in `dir`: none when it is missing, or a link, as no link is followed. */
export function listFolders(dir: string): string[] {
  try {
    if (lstatSync(dir).isSymbolicLink()) return []
    const entries = readdirSync(dir, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
  } catch (error) {
    if (isGone(error)) return []
    throw error
  }
}

/**
 * Reads the folders `names` of `dir` as changes, marked `archived` or not (see `readChange`), in that
 * order, without those that went away meanwhile. `known` is what the last read found of them, by name.
 */
function readFolders({
  dir,
  names,
  archived,
  known,
}: {
  dir: string
  names: readonly string[]
  archived: boolean
  known?: ReadonlyMap<string, Remembered>
}): Remembered[] {
  const read = names.map((name) =>
    readChange({ dir, name, archived, known: known?.get(name) })
  )
  return read.filter((item): item is Remembered => item !== undefined)
}

/** What a read found of each folder, by the folder's name: what a `ReaderMemory` holds. */
function byName(read: readonly Remembered[]): Map<string, Remembered> {
  return new Map(read.map((item) => [item.change.name, item]))
}

/**
 * Reads the active changes in a worktree's `openspec/changes` folder: one per folder in it except
 * `archive`, listed newest first by `lastModified` (as `openspec list` sorts them), then by name. A
 * missing folder gives none. A file or change that goes away while it is read counts as absent; any
 * other error, such as a folder the worker may not read, is thrown. No link is followed, wherever it
 * points, so nothing outside the `openspec` folder is read: a link counts as absent, where the CLI
 * would follow it.
 *
 * With a `memory` of this list (see `ReaderMemory`), a change whose folder reads as the last read
 * found it is the same object as then, and the memory then holds what this read found. A read that
 * fails leaves it as it was.
 */
export function readChanges(
  changesDir: string,
  memory?: ReaderMemory
): Change[] {
  const names = listFolders(changesDir).filter((name) => name !== 'archive')
  const read = readFolders({
    dir: changesDir,
    names,
    archived: false,
    known: memory?.folders,
  })
  if (memory) memory.folders = byName(read)
  return read
    .map((item) => item.change)
    .sort(
      (a, b) =>
        Date.parse(b.lastModified) - Date.parse(a.lastModified)
        || a.name.localeCompare(b.name)
    )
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
function weigh(value: unknown): Weight {
  if (typeof value === 'string')
    return { bytes: utf8.encode(value).byteLength, objects: 0 }
  if (typeof value === 'number') return { bytes: 8, objects: 0 }
  if (typeof value !== 'object' || value === null)
    return { bytes: 1, objects: 0 }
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
const archiveDateOf = (name: string): string =>
  splitArchiveName(name).date ?? ''

/**
 * Sorts archived changes' folder names newest first by their dates, then by name, undated ones last:
 * the order before their logs are read, which only the dates of `byArchiveTime` already follow.
 */
function byArchiveDate(a: string, b: string): number {
  return (
    archiveDateOf(b).localeCompare(archiveDateOf(a))
    || splitArchiveName(a).name.localeCompare(splitArchiveName(b).name)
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
  if (first !== undefined && second !== undefined && first !== second)
    return second - first
  if ((first === undefined) !== (second === undefined))
    return first === undefined ? 1 : -1
  return splitArchiveName(a.name).name.localeCompare(
    splitArchiveName(b.name).name
  )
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
 *
 * With a `memory` of this list, as in `readChanges`: it then holds every archived change this call
 * read, the ones its answer leaves out too, and a change it gave back is weighed only the first time.
 */
export function readArchive(
  changesDir: string,
  memory?: ReaderMemory
): { changes: Change[]; older: number } {
  // Looked for among the folders of `changes`, so a link in place of either one counts as missing.
  if (!listFolders(changesDir).includes('archive')) {
    if (memory) memory.folders = new Map()
    return { changes: [], older: 0 }
  }
  const archiveDir = `${changesDir}/archive`
  const names = listFolders(archiveDir)
    .filter((name) => !name.startsWith('.'))
    .sort(byArchiveDate)
  let end = Math.min(names.length, ARCHIVE_LIMIT)
  while (
    end < names.length
    && archiveDateOf(names[end]) === archiveDateOf(names[end - 1])
  )
    end++
  const found = readFolders({
    dir: archiveDir,
    names: names.slice(0, end),
    archived: true,
    known: memory?.folders,
  })
  if (memory) memory.folders = byName(found)
  const read = found.sort((a, b) => byArchiveTime(a.change, b.change))
  const changes: Change[] = []
  const answer = { bytes: 0, objects: 0 }
  for (const item of read.slice(0, ARCHIVE_LIMIT)) {
    // Weighing walks the whole change, so its weight is kept with what the memory remembers of it.
    item.weight ??= weigh(item.change)
    answer.bytes += item.weight.bytes
    answer.objects += item.weight.objects
    if (
      answer.bytes > ANSWER_LIMIT.bytes
      || answer.objects > ANSWER_LIMIT.objects
    )
      break
    changes.push(item.change)
  }
  return { changes, older: read.length - changes.length + names.length - end }
}

/**
 * The folder of the change that `key` names in `changesDir`: `key` is its folder's name, or `archive/` and its
 * folder's name for an archived change. The name is used only when it is a folder of `changes`, other than
 * `archive`, or of `changes/archive`, as `readChanges` and `readArchive` list them, so a key such as
 * `../specs` names nothing, and no link is followed. `undefined` for any other key.
 */
function changeFolder(changesDir: string, key: string): string | undefined {
  const archived = key.startsWith('archive/')
  const dir = archived ? `${changesDir}/archive` : changesDir
  const name = archived ? key.slice('archive/'.length) : key
  if (!listFolders(dir).includes(name) || (!archived && name === 'archive'))
    return undefined
  return `${dir}/${name}`
}

/**
 * One of a change's documents, from its file (see `documentFiles`) in the change's folder (see `changeFolder`).
 * `no-document` for a key that names no change, or a change without that file, or with a link in its place.
 */
export function readDocument(
  changesDir: string,
  key: string,
  document: DocumentId
): Extract<DocumentAnswer, { kind: 'document' | 'too-long' | 'no-document' }> {
  const folder = changeFolder(changesDir, key)
  const text =
    folder === undefined
      ? undefined
      : readOptional(`${folder}/${documentFiles[document]}`)
  if (text === undefined) return { kind: 'no-document' }
  return text.length > longestDocument
    ? { kind: 'too-long' }
    : { kind: 'document', text }
}

/** The path of that file, or `undefined` where `readDocument` would find none. It isn't read. */
export function findDocument(
  changesDir: string,
  key: string,
  document: DocumentId
): string | undefined {
  const folder = changeFolder(changesDir, key)
  if (folder === undefined) return undefined
  const path = `${folder}/${documentFiles[document]}`
  try {
    return lstatSync(path).isFile() ? path : undefined
  } catch (error) {
    if (isGone(error)) return undefined
    throw error
  }
}

/**
 * One change's time split by phase and item (see `timingBreakdown`), priced by the rates table, from the
 * `timing.jsonl` in its folder (see `changeFolder`). `no-log` for a key that names no change, a change without
 * a log, or a log without a timed event.
 */
export function readTiming(
  changesDir: string,
  key: string
): Extract<TimingAnswer, { kind: 'timing' | 'no-log' }> {
  const folder = changeFolder(changesDir, key)
  const log =
    folder === undefined ? undefined : readOptional(`${folder}/timing.jsonl`)
  const breakdown =
    log === undefined ? undefined : timingBreakdown(readTimingLog(log), costOf)
  return breakdown ? { kind: 'timing', breakdown } : { kind: 'no-log' }
}
