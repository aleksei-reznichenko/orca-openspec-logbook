// Rebuilds, for `pnpm run timing`, the timing events of a session's turns that no timing.jsonl kept, from
// the session's transcript, Claude Code's own record of it. The hook in claude-plugin/hooks/openspec-timing.mjs
// keeps a session's turns only while that session works on a change, or once it starts an OpenSpec phase,
// so direct edits made before either and recorded as a change afterwards leave no events. Rebuilding them
// afterwards, rather than having the hook keep every turn, keeps a session's unrelated turns out of the
// change that it works on next.
//
// It prints the session's turns, numbered, up to its first event in any change's log or among the hook's
// pending events, so that no turn counts twice. With --write it appends their events to the change's
// timing.jsonl, each marked "src": "transcript": a prompt where each turn started, a stop at its last
// entry, a phase at the first prompt (--phase, "apply" unless given), and a tick for each task at the end
// of the turn that finished it (--tick <task>=<turn>, by the numbers the dry run shows). It refuses a
// session whose turns were rebuilt already, and a task the log has ticked.
//
// A turn starts at an input with an origin, such as a prompt or a slash command the person typed, and
// ends at its last entry, or where the person interrupted it. A prompt sent again within a minute, before
// any answer, counts from the first; an input with no answer, such as /model, isn't a turn. The
// transcript's format is Claude Code's own, not a published one: when it marks no input as typed by the
// person, the script stops rather than guess.
//
// With --amounts it fills in, instead, the lines that record no amounts in every change's log: the working
// time `ms` and the tokens `use` that the hook writes on each line (see its header). For each session it
// takes the transcript, from any folder of Claude Code's sessions, and reads what each of the session's
// lines spent since the line before it, cutting the transcript at the line's time. A session's first line
// counts nothing, and a line that follows one in another change's log counts from its own turn's start at
// the earliest, so the turns no log kept in between aren't counted on it. A line stays as it is when its
// session has no transcript, or the transcript can't tell (see claude-plugin/hooks/openspec-transcript.mjs). It
// prints each log's busy time as it is and with the amounts; --write rewrites the lines, adding the two
// fields and changing nothing else. The turns it rebuilds carry their amounts, read the same way.
//
// Usage: pnpm run timing:rebuild [<change> <session>] [--tick <task>=<turn>]... [--phase <phase>]
//          [--transcript <file>] [--write]
//        pnpm run timing:rebuild --amounts [--write]
// <change> is a part of a change's name, as for `pnpm run timing`, and <session> the session's id, or its
// first 8 characters as the logs give them. Without a session, it lists this folder's sessions, newest
// first. --transcript gives the session's transcript when it isn't among this folder's, as for a session
// run in another worktree.
import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { spentIn } from '../claude-plugin/hooks/openspec-transcript.mjs'
import {
  formatDuration as duration,
  readTimingLog,
  workingTimes,
} from '../src/shared/openspec/timing.ts'

const usage = [
  'Usage: pnpm run timing:rebuild [<change> <session>] [--tick <task>=<turn>]... [--phase <phase>] [--transcript <file>] [--write]',
  '       pnpm run timing:rebuild --amounts [--write]',
].join('\n')
const phases = ['explore', 'propose', 'apply', 'verify', 'archive']
const root = process.cwd()
const changesDir = join(root, 'openspec', 'changes')
const pending = join(root, 'openspec', '.local', 'timing', 'pending.jsonl')
const projectsDir = join(
  process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'),
  'projects'
)
// Claude Code keeps a folder's sessions in a folder named after its path, every other character a dash.
const sessionsDir = join(projectsDir, root.replace(/[^a-zA-Z0-9]/g, '-'))
const taskLine = /^\s*- \[[ xX]\] (\d+(?:\.\d+)*)\s/gm
const tickOption = /^(\d+(?:\.\d+)*)=(\d+)$/
const commandName = /<command-name>([^<]*)<\/command-name>/
const commandArgs = /<command-args>([\s\S]*?)<\/command-args>/

/** A problem to tell the person about, without a stack trace. */
class Refusal extends Error {}

try {
  main()
} catch (error) {
  if (!(error instanceof Refusal)) throw error
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
}

function main() {
  const { values, positionals } = options()
  const [query, id] = positionals
  if (values.amounts) {
    if (positionals.length > 0 || values.tick.length > 0 || values.transcript)
      fail(
        `--amounts fills in every log's lines: it takes --write and nothing else.\n${usage}`
      )
    process.stdout.write(fillAmounts(values.write))
    return
  }
  if (positionals.length > 2) fail(usage)
  if (id === undefined) {
    process.stdout.write(`${usage}\n\n${sessionList()}`)
    return
  }
  if (!phases.includes(values.phase))
    fail(`--phase is one of ${phases.join(', ')}, not "${values.phase}".`)
  if (id.length < 8)
    fail(
      `Give the session's id, or at least its first 8 characters, not "${id}".`
    )
  const session = id.slice(0, 8)
  const change = changeNamed(query)
  const log = join(changesDir, change, 'timing.jsonl')
  const logged = loggedEvents()
  const rebuilt = logged.find(
    (event) => event.s === session && event.src === 'transcript'
  )
  if (rebuilt)
    fail(
      `Session ${session}'s turns were rebuilt already, into ${relative(root, rebuilt.path)}.`
    )
  const first = logged
    .filter((event) => event.s === session)
    .sort((a, b) => a.at - b.at)[0]
  const path = values.transcript ?? transcriptOf(id)
  const turns = sessionTurns(
    path,
    session,
    first?.at ?? Number.POSITIVE_INFINITY
  )
  const ticks =
    turns.length === 0
      ? []
      : ticksOf(values.tick, {
          count: turns.length,
          tasks: taskIds(join(changesDir, change, 'tasks.md')),
          ticked: tickedTasks(logged.filter((event) => event.path === log)),
        })

  const scope = first
    ? `its turns before its first logged event, at ${time(first.at)} in ${relative(root, first.path)}`
    : 'every turn, as no log has its events'
  process.stdout.write(`${change} · session ${session}: ${scope}\n  ${path}\n`)
  if (turns.length === 0) {
    process.stdout.write('  Nothing to rebuild.\n')
    return
  }
  const tickedAt = (n) => ticks.filter((tick) => tick.turn === n)
  // Each turn's events. They carry what the session spent, as the hook's lines do, when the transcript can tell.
  const turnEvents = turns.map((turn, n) => [
    { t: iso(turn.start), s: session, e: 'prompt', src: 'transcript' },
    ...(n === 0
      ? [
          {
            t: iso(turn.start),
            s: session,
            e: 'phase',
            phase: values.phase,
            src: 'transcript',
          },
        ]
      : []),
    ...tickedAt(n + 1).map(({ task }) => ({
      t: iso(turn.end),
      s: session,
      e: 'task',
      id: task,
      done: true,
      src: 'transcript',
    })),
    { t: iso(turn.end), s: session, e: 'stop', src: 'transcript' },
  ])
  const spent = stretches(
    path,
    turnEvents.flat().map((event) => ({ at: Date.parse(event.t), log }))
  )
  const events = turnEvents
    .flat()
    .map((event, n) => withAmounts(event, spent[n]))
  if (values.write)
    appendFileSync(
      log,
      events.map((event) => `${JSON.stringify(event)}\n`).join('')
    )

  // A turn's busy time is its events' working time, or its length by the clock when they record none.
  const turnOf = turnEvents.flatMap((group, n) => group.map(() => n))
  const busyOf = (n) => {
    const own = events.filter((_, at) => turnOf[at] === n)
    return own.every((event) => 'ms' in event)
      ? own.reduce((sum, event) => sum + event.ms, 0)
      : turns[n].end - turns[n].start
  }
  const busy = turns.reduce((sum, _, n) => sum + busyOf(n), 0)
  const unsure = [
    ...new Set(spent.flatMap(({ reason }) => (reason ? [reason] : []))),
  ]
  const lines = [
    `  turn  started           ${'busy'.padStart(7)}  ${'ticks'.padEnd(7)}  prompt`,
    ...turns.map((turn, n) => {
      const ticked = tickedAt(n + 1)
        .map(({ task }) => task)
        .join(',')
      return `  ${String(n + 1).padStart(4)}  ${time(turn.start)}  ${duration(busyOf(n)).padStart(7)}  ${ticked.padEnd(7)}  ${clip(turn.text, 56)}`
    }),
    `  ${turns.length} turn${turns.length === 1 ? '' : 's'}, ${duration(busy)} busy: ${events.length} events, in the phase "${values.phase}".`,
    ...unsure.map(
      (reason) =>
        `  Some of them carry no amounts, and count by the clock: ${reason}.`
    ),
    values.write
      ? `Appended them to ${relative(root, log)}: \`pnpm run timing ${change}\` reports them.`
      : `Dry run: --write appends them to ${relative(root, log)}.`,
  ]
  process.stdout.write(`${lines.join('\n')}\n`)
}

function options() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        tick: { type: 'string', multiple: true, default: [] },
        phase: { type: 'string', default: 'apply' },
        transcript: { type: 'string' },
        amounts: { type: 'boolean', default: false },
        write: { type: 'boolean', default: false },
      },
    })
  } catch (error) {
    fail(`${error.message}\n${usage}`)
  }
}

/**
 * Gives the lines that record no amounts, in every change's log, their `ms` and `use` (see the header), and
 * returns what to print: each log's busy time as it is and with the amounts. Only `write` rewrites the logs.
 */
function fillAmounts(write) {
  const logs = changeNames()
    .map((name) => ({ name, path: join(changesDir, name, 'timing.jsonl') }))
    .filter((log) => existsSync(log.path))
    .map((log) => ({ ...log, text: readFileSync(log.path, 'utf8') }))
  // Each session's lines, over all the logs.
  const sessions = new Map()
  for (const log of logs) {
    log.lines = log.text
      .split('\n')
      .map((text) => ({ text, event: eventOf(text), log }))
    for (const line of log.lines.filter((item) => item.event)) {
      line.at = Date.parse(line.event.t)
      sessions.set(line.event.s, [...(sessions.get(line.event.s) ?? []), line])
    }
  }
  const transcripts = transcriptsBySession()
  const left = new Map()
  for (const [session, lines] of sessions) {
    lines.sort((a, b) => a.at - b.at)
    const found = transcripts.get(session) ?? []
    const spent = found.length === 1 ? stretches(found[0], lines) : undefined
    const without =
      found.length === 0
        ? 'it has no transcript'
        : `the names of ${found.length} transcripts start with its id`
    for (const [n, line] of lines.entries()) {
      if ('ms' in line.event) continue
      const reason = spent ? spent[n].reason : without
      if (!reason)
        line.filled = JSON.stringify(withAmounts(line.event, spent[n]))
      const told = `session ${session} in ${line.log.name}: ${reason}`
      if (reason) left.set(told, (left.get(told) ?? 0) + 1)
    }
  }

  const rows = logs.map((log) => {
    const missing = log.lines.filter(
      (line) => line.event && !('ms' in line.event)
    )
    const text = log.lines.map((line) => line.filled ?? line.text).join('\n')
    return {
      log,
      text,
      missing: missing.length,
      filled: missing.filter((line) => line.filled).length,
    }
  })
  const changed = rows.filter((row) => row.filled > 0)
  if (write)
    for (const { log, text } of changed) {
      if (readFileSync(log.path, 'utf8') !== log.text)
        fail(
          `${relative(root, log.path)} changed while this ran: run it again.`
        )
      writeFileSync(`${log.path}.tmp`, text)
      renameSync(`${log.path}.tmp`, log.path)
    }

  const width = Math.max(6, ...rows.map((row) => row.log.name.length))
  const total = changed.reduce((sum, row) => sum + row.filled, 0)
  const of = `${total} line${total === 1 ? '' : 's'} of ${changed.length} log${changed.length === 1 ? '' : 's'}`
  const printed = [
    `Amounts for the lines that record none, from their sessions' transcripts in ${projectsDir}:`,
    `  ${'change'.padEnd(width)}  lines  ${'filled'.padStart(10)}  ${'busy'.padStart(7)}  with them  requests`,
    ...rows.map(({ log, text, missing, filled }) => {
      const events = readTimingLog(text)
      const requests = events
        .flatMap((event) => event.use ?? [])
        .reduce((sum, row) => sum + (row.req ?? 0), 0)
      const cells = [
        String(events.length).padStart(5),
        `${filled} of ${missing}`.padStart(10),
        duration(busyIn(log.text)).padStart(7),
        duration(busyIn(text)).padStart(9),
        String(requests).padStart(8),
      ]
      return `  ${log.name.padEnd(width)}  ${cells.join('  ')}`
    }),
    ...[...left].map(
      ([told, count]) => `  ${count} line${count === 1 ? '' : 's'} of ${told}.`
    ),
    total === 0
      ? 'No line to fill in.'
      : write
        ? `Added \`ms\` and \`use\` to ${of}.`
        : `Dry run: --write adds \`ms\` and \`use\` to ${of}.`,
  ]
  return `${printed.join('\n')}\n`
}

/**
 * What each of a session's `lines`, oldest first, spent since the line before it, read from the session's
 * transcript at `path` and cut at the line's time: `{ ms, use }`, or `{ reason }` when the transcript
 * can't tell. The first line counts nothing. A line that follows one in another log counts from its own
 * turn's start at the earliest, so the turns that no log kept in between aren't counted on it.
 */
function stretches(path, lines) {
  let bytes
  try {
    bytes = readFileSync(path)
  } catch (error) {
    return lines.map(() => ({
      reason: `its transcript can't be read (${error?.code ?? error})`,
    }))
  }
  let starts
  let cursor
  return lines.map((line, n) => {
    const before = lines[n - 1]
    if (!before) {
      cursor = { offset: 0, at: line.at }
      return { ms: 0, use: [] }
    }
    if (line.log !== before.log) {
      starts ??= turnStarts(path)
      cursor = {
        ...cursor,
        at: Math.max(
          cursor.at,
          starts.findLast((start) => start <= line.at) ?? 0
        ),
      }
    }
    const spent = spentIn(bytes, cursor, { until: line.at })
    // A read that can't tell leaves its stretch out: the next line counts from this one's time.
    cursor = spent.reason
      ? { offset: cursor.offset, at: line.at }
      : spent.cursor
    return spent
  })
}

/** When the turns in the transcript at `path` started, oldest first: the times of its inputs with an origin. */
function turnStarts(path) {
  return jsonLines(path)
    .filter(
      (entry) =>
        entry.type === 'user'
        && entry.origin
        && !entry.isMeta
        && !entry.isSidechain
    )
    .map((entry) => Date.parse(entry.timestamp))
    .sort((a, b) => a - b)
}

/** `event` with the `ms` and `use` of `spent`, or as it is when the transcript couldn't tell. */
function withAmounts(event, spent) {
  return spent.reason
    ? event
    : {
        ...event,
        ms: spent.ms,
        ...(spent.use.length > 0 ? { use: spent.use } : {}),
      }
}

/** The event of a log's line, or nothing for a line that isn't one: JSON with a time, a session and a kind. */
function eventOf(text) {
  try {
    const event = text ? JSON.parse(text) : undefined
    const timed =
      typeof event?.t === 'string' && Number.isFinite(Date.parse(event.t))
    return timed && typeof event.s === 'string' && typeof event.e === 'string'
      ? event
      : undefined
  } catch {
    return undefined
  }
}

/** A log's busy time, in ms: the sum of its lines' working time. */
function busyIn(text) {
  return workingTimes(readTimingLog(text)).reduce((sum, ms) => sum + ms, 0)
}

/** Claude Code's transcripts, of every folder's sessions, by the first 8 characters of their session's id. */
function transcriptsBySession() {
  const found = new Map()
  for (const folder of folders(projectsDir)) {
    for (const name of readdirSync(join(projectsDir, folder)).filter((file) =>
      file.endsWith('.jsonl')
    )) {
      const session = name.slice(0, 8)
      found.set(session, [
        ...(found.get(session) ?? []),
        join(projectsDir, folder, name),
      ])
    }
  }
  return found
}

/** The turns of `session` in the transcript at `path` that started before `until` (see the header). */
function sessionTurns(path, session, until) {
  if (!existsSync(path)) fail(`No transcript at ${path}.`)
  const entries = jsonLines(path).filter((entry) =>
    entry.sessionId?.startsWith(session)
  )
  if (entries.length === 0)
    fail(`${path} holds no entry of session ${session}.`)
  if (
    !entries.some(
      (entry) => entry.type === 'user' && entry.origin?.kind === 'human'
    )
  )
    fail(
      `${path} marks no input as typed by the person: its format may have changed, so nothing is rebuilt.`
    )
  return turnsOf(entries, until)
}

/** The turns among a transcript's `entries` that started before `until`, in order, as { start, end, text }. */
function turnsOf(entries, until) {
  const turns = []
  for (const entry of entries) {
    const at = Date.parse(entry.timestamp)
    const own =
      (entry.type === 'user' || entry.type === 'assistant')
      && !entry.isSidechain
      && !entry.isCompactSummary
    if (!own || !(at < until)) continue
    const content = entry.message?.content
    const toolResult =
      Array.isArray(content)
      && content.some((block) => block?.type === 'tool_result')
    const text =
      typeof content === 'string' ? content : toolResult ? '' : textOf(content)
    const turn = turns.at(-1)
    if (entry.type === 'user' && entry.origin && !entry.isMeta && !toolResult) {
      const plain = !text.trimStart().startsWith('<')
      turns.push({
        start: at,
        end: at,
        text: shown(text),
        plain,
        answered: false,
        over: false,
      })
    } else if (turn && !turn.over) {
      turn.end = at
      turn.answered ||= entry.type === 'assistant'
      turn.over =
        entry.type === 'user' && text.startsWith('[Request interrupted')
    }
  }
  // A prompt sent again within a minute, before any answer, counts from the first; an input with no answer isn't a turn.
  return turns.filter((turn, n) => {
    const next = turns[n + 1]
    if (
      !turn.answered
      && turn.plain
      && next
      && next.start - turn.start < 60_000
    )
      next.start = turn.start
    return turn.answered
  })
}

/** The words of a message's text blocks. */
function textOf(content) {
  return Array.isArray(content)
    ? content
        .map((block) => (block?.type === 'text' ? block.text : ''))
        .join(' ')
    : ''
}

/** An input as the person typed it: a command as "/<name> <arguments>", else its words on one line. */
function shown(text) {
  const command = commandName.exec(text)
  return (command ? `${command[1]} ${commandArgs.exec(text)?.[1] ?? ''}` : text)
    .replace(/\s+/g, ' ')
    .trim()
}

/** The `--tick` options, as { task, turn }: tasks of the change's `tasks` that the log hasn't `ticked`, each once. */
function ticksOf(specs, { count, tasks, ticked }) {
  const ticks = specs.map((spec) => {
    const match = tickOption.exec(spec)
    if (!match)
      fail(
        `--tick ${spec}: give a task and the turn that finished it, such as --tick 1.2=3.`
      )
    const [, task, turn] = match
    if (!tasks.has(task))
      fail(`--tick ${spec}: the change's tasks.md has no task ${task}.`)
    if (Number(turn) < 1 || Number(turn) > count)
      fail(`--tick ${spec}: the turns are numbered 1 to ${count}.`)
    if (ticked.has(task))
      fail(`--tick ${spec}: the log has task ${task} ticked already.`)
    return { task, turn: Number(turn) }
  })
  const twice = ticks.find(
    (tick, n) => ticks.findIndex((other) => other.task === tick.task) !== n
  )
  if (twice) fail(`--tick: task ${twice.task} is given twice.`)
  return ticks
}

/** The numbers of the tasks in a change's tasks.md. */
function taskIds(path) {
  const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  return new Set([...text.matchAll(taskLine)].map((match) => match[1]))
}

/** The tasks that a log's last word on is a tick. */
function tickedTasks(events) {
  const ticked = new Set()
  for (const event of events
    .filter((item) => item.e === 'task')
    .sort((a, b) => a.at - b.at)) {
    if (event.done) ticked.add(event.id)
    else ticked.delete(event.id)
  }
  return ticked
}

/** The events of every change's log, active or archived, and the hook's pending ones, each with its file and time. */
function loggedEvents() {
  return [
    ...changeNames().map((name) => join(changesDir, name, 'timing.jsonl')),
    pending,
  ]
    .filter((path) => existsSync(path))
    .flatMap((path) =>
      jsonLines(path).map((event) => ({
        ...event,
        path,
        at: Date.parse(event.t),
      }))
    )
}

/** The change named `query`, or the only one whose name contains it. */
function changeNamed(query) {
  const names = changeNames()
  const matches = names.includes(query)
    ? [query]
    : names.filter((name) => name.includes(query))
  if (matches.length === 0) fail(`No change's name contains "${query}".`)
  if (matches.length > 1)
    fail(`Several changes' names contain "${query}": ${matches.join(', ')}.`)
  return matches[0]
}

/** The changes' names: the active ones' folders, then the archived ones' as archive/<folder>. */
function changeNames() {
  return [
    ...folders(changesDir).filter((name) => name !== 'archive'),
    ...folders(join(changesDir, 'archive')).map((name) => `archive/${name}`),
  ]
}

/** The transcript of this folder's session whose id starts with `id`. */
function transcriptOf(id) {
  const names = existsSync(sessionsDir) ? readdirSync(sessionsDir) : []
  const found = names.filter(
    (name) => name.startsWith(id) && name.endsWith('.jsonl')
  )
  if (found.length === 0)
    fail(
      `No session's id starts with ${id} in ${sessionsDir}: give its file with --transcript.`
    )
  if (found.length > 1)
    fail(`Several sessions' ids start with ${id}: ${found.join(', ')}.`)
  return join(sessionsDir, found[0])
}

/**
 * This folder's last 10 sessions, newest first: the first 8 characters of each one's id, when its first
 * turn started and its transcript last changed, its number of turns, and how the first one began.
 */
function sessionList() {
  if (!existsSync(sessionsDir)) return `No sessions in ${sessionsDir}.\n`
  const rows = readdirSync(sessionsDir)
    .filter((name) => name.endsWith('.jsonl'))
    .map((name) => ({
      name,
      path: join(sessionsDir, name),
      changed: statSync(join(sessionsDir, name)).mtimeMs,
    }))
    .sort((a, b) => b.changed - a.changed)
    .slice(0, 10)
    .map(({ name, path, changed }) => {
      const turns = turnsOf(jsonLines(path), Number.POSITIVE_INFINITY)
      const started = turns.length > 0 ? time(turns[0].start) : '–'.padEnd(16)
      return `  ${name.slice(0, 8)}  ${started} → ${time(changed)}  ${String(turns.length).padStart(3)} turns  ${clip(turns[0]?.text ?? '', 40)}`
    })
  return `Sessions in ${sessionsDir}, newest first:\n${rows.join('\n')}\n`
}

/** The JSON values of a file's lines, leaving out any line that isn't one, such as a line cut short. */
function jsonLines(path) {
  return readFileSync(path, 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        return line ? [JSON.parse(line)] : []
      } catch {
        return []
      }
    })
}

function folders(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

function fail(message) {
  throw new Refusal(message)
}

function clip(text, length) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text
}

function iso(ms) {
  return new Date(ms).toISOString()
}

function time(ms) {
  return new Date(ms).toLocaleString('sv-SE').slice(0, 16)
}
