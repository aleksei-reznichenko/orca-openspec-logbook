// What a Claude Code session spent, read from its transcript, Claude Code's own record of the session: the
// agent's working time and its requests' tokens. The timing hook (openspec-timing.mjs) asks for it each
// time it writes a line, and scripts/openspec-timing-rebuild.mjs for the lines that record none.
//
// A read goes on from a cursor { offset, at }: the byte of the file to read on from, and the instant
// counted up to. It walks the main conversation's entries in the file's order, never a subagent's
// (isSidechain), and an entry stamped before `at` is passed over:
//   a turn's start (a user entry with an origin), a local   counts nothing: the gap before it is idle
//     command or a "!" shell command and their output, an
//     answer Claude Code wrote itself (model "<synthetic>")
//   a meta entry, a compact summary                         passed over: Claude Code stamps them out of
//                                                           order, so the entry after one counts from
//                                                           the entry before it
//   any other entry: an answer, a tool result, an interrupt  counts the time since the entry before it
// The person's waits are left out of that time. A wait belongs to a call that its result says the person
// decided (permissionDecision.source starts with "user"). It runs from the call's request to its
// call-started entry, or to its result for a question to the person. A call the person approved whose start
// isn't recorded counts no wait: Claude Code before 2.1.350 wrote none. Nor does a call the person turned
// down: its result names no decision.
// Each request counts once, by message.id, where it is first written: its tokens go under its model, its
// effort and its speed.
//
// A read ends at the file's end, or at the first entry that counts and is stamped later than `until`. Time
// is counted only up to an entry, so a read that ends while calls are unanswered counts up to their
// request: the cursor keeps those calls (`calls`), and the next read tells their wait from their result. It
// also keeps the request counted last (`id`), whose entries may go on in the next read.
//
// Claude Code writes an answer's entries only once the answer is complete, and a call-started entry as the
// call starts. So a call's start can come before its request in the file, and a hook that a call runs can
// find none of that call's request written yet: the answer is still being made, or was a moment ago.
//   - A call-started entry never ends a read, and a start met before its request is kept for it.
//   - A read for such a call (`call`) counts on to `until` by the clock, as making the answer is work, and
//     the cursor keeps that instant (`ahead`): entries written later count no time before it, only tokens.
//   - A turn's end waits for its last entry with `awaitEnd()` before it reads: its last answer or, when the
//     person interrupted it, the interrupt's mark, which Claude Code writes as its Interrupt hooks start.
//   - A turn that the person cancels while it waits for the model gets no mark, and nothing of the answer
//     that was being made: the transcript still ends in the input that answer was for, a turn's start or a
//     call's result (`awaitsAnswer()`). A read for the end of such a turn (`cancelled`) counts on to `until`
//     as a read for such a call does.
//
// The format is Claude Code's own and changes between versions. So a read gives { reason } and no amounts
// when it can't be sure: the transcript can't be read or is shorter than the cursor says, an input has none
// of the marks above, or, at a Stop, the newest entry is more than 5 s older than the clock. After a Claude
// Code update, run `pnpm run test:hooks` and look for such reasons in the hook's errors.log.
import { closeSync, fstatSync, openSync, readSync } from 'node:fs'

/** The tools that ask the person something: their wait runs to their result. */
const QUESTIONS = new Set(['AskUserQuestion', 'ExitPlanMode'])
/** How the text of a local command, of a "!" shell command or of their output starts. */
const LOCAL =
  /^<(?:command-name|local-command-std(?:out|err)|bash-(?:input|stdout|stderr))>/
/** How much older than a Stop's clock the transcript's newest entry may be, in ms. */
const FRESH = 5000
/** How long a Stop waits for its turn's last answer to be written, and how often it looks, in ms. */
const PATIENCE = 1000
const PAUSE = 50
/** How much of a transcript's end is read to find its newest entry, in bytes. */
const TAIL = 1 << 20
/** A usage row's counts: requests, then tokens by kind. */
const COUNTS = ['req', 'in', 'out', 'think', 'read', 'w5m', 'w1h']

/**
 * What the session whose transcript is at `path` spent from `cursor` on: { ms, use, cursor }, its working
 * time in ms, its usage as rows by model, effort and speed, and the cursor to read on from. { reason } when
 * it can't tell (see the header). The options:
 *   until      ends the read at the first entry stamped later: the time of the line it is read for
 *   stoppedAt  the clock of the Stop it is read for
 *   call       the id of the tool call it is read for, whose request may not be written yet
 *   cancelled  whether it is read for the end of a turn cancelled while it waited for the model
 *   since      the start of the turn it is read in, which the time counted by the clock doesn't go back beyond
 */
export function spent(path, cursor, options = {}) {
  let bytes
  try {
    bytes = bytesFrom(path, cursor.offset)
  } catch (error) {
    return { reason: `its transcript can't be read (${error?.code ?? error})` }
  }
  return bytes
    ? walk(bytes, cursor, options)
    : { reason: 'its transcript is shorter than when it was last read' }
}

/** As `spent()`, for a transcript already read: `bytes` holds the whole file. */
export function spentIn(bytes, cursor, options = {}) {
  if (bytes.length < cursor.offset)
    return { reason: 'its transcript is shorter than when it was last read' }
  return walk(bytes.subarray(cursor.offset), cursor, options)
}

/**
 * Waits until the transcript at `path` ends as a turn that has just ended does, for `patience` ms at most,
 * and says whether it does: in an answer or, for a turn the person `interrupted`, in the interrupt's mark.
 * A transcript that can't be read isn't waited for.
 */
export function awaitEnd(
  path,
  { interrupted = false, patience = PATIENCE } = {}
) {
  const sleep = new Int32Array(new SharedArrayBuffer(4))
  for (let waited = 0; ; waited += PAUSE) {
    const ended = endsTurn(path, interrupted)
    if (ended !== false || waited >= patience) return ended === true
    Atomics.wait(sleep, 0, 0, PAUSE)
  }
}

/**
 * Whether the transcript at `path` ends in an input that an answer follows, a turn's start or a call's
 * result: the answer to it isn't written, so it was still being made. False when it can't be read.
 */
export function awaitsAnswer(path) {
  const entry = newest(path)
  return (
    entry?.type === 'user'
    && (Boolean(entry.origin) || results(entry).length > 0)
  )
}

/**
 * Whether the transcript's newest entry that counts ends a turn: an answer or, for a turn the person
 * `interrupted`, the interrupt's mark. Undefined when it can't be read.
 */
function endsTurn(path, interrupted) {
  const entry = newest(path)
  if (!entry) return entry === null ? false : undefined
  return interrupted
    ? entry.type === 'user' && isInterrupt(entry)
    : entry.type === 'assistant'
}

/**
 * The transcript's newest entry that counts, an answer or an input: null when its end holds none, undefined
 * when it can't be read.
 */
function newest(path) {
  let lines
  try {
    lines = bytesFrom(path, -TAIL).toString('utf8').split('\n')
  } catch {
    return undefined
  }
  for (let n = lines.length - 1; n >= 0; n--) {
    const entry = parsed(lines[n])
    const kind = kindOf(entry)
    if ((kind === 'assistant' || kind === 'user') && !isPassedOver(entry))
      return entry
  }
  return null
}

/**
 * The file's bytes from `offset` on, or its last `-offset` bytes for a negative one: undefined when it is
 * shorter than `offset`.
 */
function bytesFrom(path, offset) {
  const file = openSync(path, 'r')
  try {
    const { size } = fstatSync(file)
    if (size < offset) return undefined
    const from = offset < 0 ? Math.max(0, size + offset) : offset
    const bytes = Buffer.alloc(size - from)
    let filled = 0
    while (filled < bytes.length) {
      const count = readSync(
        file,
        bytes,
        filled,
        bytes.length - filled,
        from + filled
      )
      if (count === 0) break
      filled += count
    }
    return bytes.subarray(0, filled)
  } finally {
    closeSync(file)
  }
}

/** Walks the entries in `bytes`, the transcript from the cursor's offset on (see the header). */
function walk(
  bytes,
  cursor,
  { until = Number.POSITIVE_INFINITY, stoppedAt, call, cancelled, since } = {}
) {
  const calls = new Map(
    Object.entries(cursor.calls ?? {}).map(([key, value]) => [
      key,
      { ...value },
    ])
  )
  const rows = new Map()
  let { at, id } = cursor
  let ahead = Math.max(cursor.ahead ?? at, at)
  let ms = 0
  let read = 0
  while (read < bytes.length) {
    const newline = bytes.indexOf(10, read)
    const end = newline === -1 ? bytes.length : newline
    const entry = parsed(bytes.toString('utf8', read, end))
    // A last line cut short is read again once it is whole.
    if (entry === undefined && newline === -1) break
    const kind = kindOf(entry)
    const stamp = Date.parse(entry?.timestamp)
    if (kind === 'call-started') {
      if (typeof entry.toolUseId === 'string')
        calls.set(entry.toolUseId, {
          ...calls.get(entry.toolUseId),
          started: stamp,
        })
    } else if (
      (kind === 'assistant' || kind === 'user')
      && !isPassedOver(entry)
    ) {
      if (stamp > until) break
      if (stamp >= at) {
        const from = Math.max(at, ahead)
        const step =
          kind === 'assistant'
            ? answer(entry, stamp, calls)
            : input(entry, { stamp, calls, from })
        if (step.reason) return { reason: step.reason }
        if (step.counts === 'time')
          ms += Math.max(0, stamp - from - (step.waited ?? 0))
        at = stamp
        if (step.request && step.request !== id) {
          id = step.request
          count(rows, entry)
        }
      }
    }
    read = Math.min(end + 1, bytes.length)
  }
  if (stoppedAt !== undefined && stoppedAt - at > FRESH)
    return {
      reason: `its transcript's newest entry is ${Math.round((stoppedAt - at) / 1000)} s older than the stop`,
    }
  // An answer that isn't written was still being made: that is work up to the clock. It is one when the
  // call's request isn't written, and when the turn was cancelled while it waited for the model.
  const unwritten =
    cancelled || (call !== undefined && calls.get(call)?.at === undefined)
  if (unwritten && Number.isFinite(until)) {
    ms += Math.max(0, until - Math.max(at, ahead, since ?? at))
    ahead = Math.max(ahead, until)
  }
  return {
    ms: Math.round(ms),
    use: [...rows.values()].map((row) =>
      Object.fromEntries(
        Object.entries(row).filter(
          ([key, value]) => !COUNTS.includes(key) || value > 0
        )
      )
    ),
    cursor: {
      offset: cursor.offset + read,
      at,
      ...(ahead > at ? { ahead } : {}),
      ...(id === undefined ? {} : { id }),
      ...(calls.size === 0 ? {} : { calls: Object.fromEntries(calls) }),
    },
  }
}

/** The type of an entry of the main conversation that has a time: undefined for any other line. */
function kindOf(entry) {
  return Number.isFinite(Date.parse(entry?.timestamp)) && !entry.isSidechain
    ? entry.type
    : undefined
}

/** Whether an entry is one to pass over: a meta entry or a compact summary that answers no call. */
function isPassedOver(entry) {
  return (
    entry.type === 'user'
    && Boolean(entry.isMeta || entry.isCompactSummary)
    && results(entry).length === 0
  )
}

/**
 * What an answer counts: the time since the entry before it, with its calls noted as unanswered and its
 * request named, or nothing for one that Claude Code wrote itself.
 */
function answer(entry, stamp, calls) {
  const message = entry.message ?? {}
  if (message.model === '<synthetic>') return { counts: 'nothing' }
  for (const block of blocks(message.content))
    if (block?.type === 'tool_use')
      calls.set(block.id, {
        ...calls.get(block.id),
        at: stamp,
        name: block.name,
      })
  return { counts: 'time', request: message.id }
}

/**
 * What an input counts: the time since `from`, less `waited`, or nothing, when the gap before it is idle.
 * { reason } for one with none of the marks the walk knows.
 */
function input(entry, { stamp, calls, from }) {
  const answered = results(entry)
  if (answered.length > 0) {
    const waited = answered.reduce(
      (sum, block) =>
        sum + wait(calls.get(block.tool_use_id), { entry, stamp, from }),
      0
    )
    for (const block of answered) calls.delete(block.tool_use_id)
    return { counts: 'time', waited }
  }
  if (entry.origin) {
    // The calls a turn left unanswered, as when it was interrupted, get no answer in the next one.
    calls.clear()
    return { counts: 'nothing' }
  }
  if (isInterrupt(entry)) return { counts: 'time' }
  if (LOCAL.test(textOf(entry))) return { counts: 'nothing' }
  return {
    reason: `its transcript has an input of no known kind, at ${entry.timestamp}`,
  }
}

/** The tool results an input holds. */
function results(entry) {
  return blocks(entry.message?.content).filter(
    (block) => block?.type === 'tool_result'
  )
}

/** How long of the time from `from` to its result at `stamp` a call waited for the person, in ms. */
function wait(call, { entry, stamp, from }) {
  const decision = entry.permissionDecision
  // A call whose request wasn't read has no time to wait from.
  if (
    call?.at === undefined
    || typeof decision?.source !== 'string'
    || !decision.source.startsWith('user')
  )
    return 0
  // Up to its start, or to its result for a question, which has none. Without a start, an approved call
  // can't tell.
  const end = QUESTIONS.has(call.name) ? stamp : call.started
  return end === undefined
    ? 0
    : Math.max(0, Math.min(end, stamp) - Math.max(call.at, from))
}

/** Adds a request's tokens to the row of its model, effort and speed, if it records them. */
function count(rows, entry) {
  const { model, usage } = entry.message
  if (typeof model !== 'string' || typeof usage !== 'object' || usage === null)
    return
  const effort = typeof entry.effort === 'string' ? entry.effort : undefined
  const fast = usage.speed === 'fast'
  const key = JSON.stringify([model, effort, fast])
  if (!rows.has(key)) {
    const kind = {
      model,
      ...(effort ? { effort } : {}),
      ...(fast ? { fast } : {}),
    }
    rows.set(key, {
      ...kind,
      ...Object.fromEntries(COUNTS.map((name) => [name, 0])),
    })
  }
  const row = rows.get(key)
  row.req += 1
  row.in += tokens(usage.input_tokens)
  row.out += tokens(usage.output_tokens)
  row.think += tokens(usage.output_tokens_details?.thinking_tokens)
  row.read += tokens(usage.cache_read_input_tokens)
  row.w5m += tokens(usage.cache_creation?.ephemeral_5m_input_tokens)
  row.w1h += tokens(usage.cache_creation?.ephemeral_1h_input_tokens)
}

function tokens(value) {
  return Number.isFinite(value) && value > 0 ? value : 0
}

function blocks(content) {
  return Array.isArray(content) ? content : []
}

/** The words of an input. */
function textOf(entry) {
  const content = entry.message?.content
  if (typeof content === 'string') return content
  return blocks(content)
    .map((block) => block?.text ?? '')
    .join(' ')
}

/** Whether an input is the mark Claude Code leaves where the person interrupted a turn. */
function isInterrupt(entry) {
  return textOf(entry).startsWith('[Request interrupted')
}

/** A line's JSON object: undefined for a line that isn't JSON, null for JSON that isn't an object. */
function parsed(line) {
  try {
    const value = JSON.parse(line)
    return typeof value === 'object' ? value : null
  } catch {
    return undefined
  }
}
