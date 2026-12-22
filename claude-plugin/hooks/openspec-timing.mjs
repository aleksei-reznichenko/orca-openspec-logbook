// Claude Code hook: records where the agent's time and tokens go on an OpenSpec change, for the panel and
// `pnpm run timing`. The Claude Code plugin openspec-timing runs it with --plugin (hooks.json), in this repo
// too. So an edit here does nothing until it is released, but for a session started with `claude --plugin-dir
// claude-plugin`, where it replaces the installed copy. Each event is a line in
// openspec/changes/<name>/timing.jsonl, which the archive moves along with the change:
//   prompt    a turn starts                    stop      a turn ends, by itself or interrupted
//   phase     /openspec-<skill> or a Skill call: explore, propose, apply, verify or archive
//   artifact  proposal.md, design.md, tasks.md or a spec created or edited (ticks aside)
//   task      a task in tasks.md ticked (done: true) or unticked
//   archived  the change moved to openspec/changes/archive/: the last line of its log
// A line also says what its session spent since its previous line, read from the session's transcript by
// openspec-transcript.mjs:
//   ms    its working time, the person's waits left out
//   use   its requests' tokens, a row for each model, effort and speed
// state.json keeps a cursor into each session's transcript (`spent`), so a line reads only what the
// transcript gained. A session starts one at its turn's start, on the turn's first line, from the
// transcript's size as noted when the prompt was sent; the lines at that instant, the turn's prompt and the
// phase it starts, count nothing and read nothing. The cursor outlives its turn, so the end of an
// interrupted turn lands on the session's next line. It goes when a turn leaves no line or no log takes its
// stop, so work that no change logged isn't counted on a later one, and after 30 days. At the end of a turn
// the hook didn't see start, which gets no stop, it moves to the transcript's end: what that turn did after
// its last line isn't counted on a later turn's line either.
// When the hook can't tell, a line carries no `ms` and no `use`, and readers count it by the clock: the
// reading gave a reason (see openspec-transcript.mjs), the session has no cursor in a turn that already has
// lines, or the run didn't get its lock within 2 s, so another run may be reading the same cursor.
// errors.log gets the reason once per turn, the run's other lines carry no amounts either, and the cursor
// goes on from the transcript's end.
// A run saves state.json before it appends its lines. One that fails before that writes none of them, so
// the next run counts their time once; one that fails after it loses lines, which beats counting twice.
// Turn events go to the change last worked on in this worktree. Until there is one, as while exploring
// before a change exists, a session's events wait in pending.jsonl once it starts an OpenSpec phase, and
// move into the first change worked on; turns of other sessions aren't kept. An archive phase waits in its
// turn instead, as its change exists: it goes ahead of that turn's `archived` line, or goes with the turn.
// The hook never blocks Claude: it prints nothing and logs its own errors to errors.log.
// These files of its own are in openspec/.local/timing/, inside the folder where the OpenSpec CLI keeps the
// state of one machine. An earlier version kept them in .orca/openspec-timing/: the first run that finds
// that folder and not the new one moves it, so an update loses no open turn and no waiting events.
// An archive is often committed in the turn that makes it, and a line written after that would change a
// committed file. So `archived` ends the change's log: that change is no longer current, and what the turn
// still does counts on the one that is, or that it goes on to. With neither, the turn gets no stop. An
// archive that Git's last commit already has when the hook first sees it isn't logged either, as after a
// pull or an archive by hand. A merge that stops on a conflict elsewhere brings its archives uncommitted, so
// one that was logged where it was made is logged again, and the merge's own commit takes that line along.
// A prompt sent while a turn runs is queued: Claude Code takes it into that turn at a tool call, or starts
// a turn with it once that turn ends, and records it in the transcript only then. UserPromptSubmit runs as
// it is sent, so its prompt is written once the transcript shows its turn: written at once, it would end
// the turn it waited for early. Stop doesn't run when a turn is interrupted: Interrupt does, and closes the
// turn with its stop. A turn cancelled while it waited for the model leaves nothing in the transcript to
// count, so its stop counts on to the hook's clock. Where no Interrupt ran, as in Claude Code before 2.1.335,
// the turn stays open, so a prompt sent after it waits for the transcript too, and the turn's end lands on
// the session's next line.
// With --plugin it logs nothing in a project whose own settings run a copy of the hook, as people set it up
// before there was a plugin: two runs for one event would log a turn's prompt and phase twice.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { awaitEnd, awaitsAnswer, spent } from './openspec-transcript.mjs'

const PHASES = {
  'openspec-explore': 'explore',
  'openspec-propose': 'propose',
  'openspec-new-change': 'propose',
  'openspec-continue-change': 'propose',
  'openspec-ff-change': 'propose',
  'openspec-update-change': 'propose',
  'openspec-apply-change': 'apply',
  'openspec-verify-change': 'verify',
  'openspec-sync-specs': 'archive',
  'openspec-archive-change': 'archive',
  'openspec-bulk-archive-change': 'archive',
}
const TASK = /^\s*- \[([ xX])\] (\d+(?:\.\d+)*)/gm
const COMMAND = /<command-name>\/?([\w:-]+)<\/command-name>(?:\s*<command-args>([\s\S]*?)<\/command-args>)?/
// How long before UserPromptSubmit runs the transcript may date the prompt: a turn that started this close
// to a prompt may be that prompt's own.
const SLACK = 10_000
// How long a cursor is kept, in ms: Claude Code keeps a transcript 30 days.
const KEPT = 30 * 24 * 60 * 60 * 1000

const input = JSON.parse(readFileSync(0, 'utf8'))
// Read before the hook waits for its lock or for the transcript, so neither moves a line's time.
const clock = new Date()
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd
const changesDir = join(root, 'openspec', 'changes')
const stateDir = join(root, 'openspec', '.local', 'timing')
// Where an earlier version kept what stateDir holds.
const oldStateDir = join(root, '.orca', 'openspec-timing')
let transcript
// Whether a line of this run got no amounts: then its later lines get none either.
let unsure = false
// Whether this run ends a turn that the person cancelled while it waited for the model.
let cancelled = false
// Whether this run holds the hook's lock: one that doesn't may read a cursor that another run is moving.
let locked = true
// What this run appends to the logs, in order, once it has saved its state.
const appends = []

if (existsSync(changesDir) && !(process.argv.includes('--plugin') && projectRunsHook())) {
  try {
    moveOldState()
    mkdirSync(stateDir, { recursive: true })
    // Keeps the state out of the project's Git, this file too, without touching the project's own .gitignore.
    const ignore = join(stateDir, '.gitignore')
    if (!existsSync(ignore)) writeFileSync(ignore, '*\n')
    // Claude Code writes a turn's last entries a moment after the turn ends, which can be after this starts.
    if (input.hook_event_name === 'Stop') awaitEnd(input.transcript_path)
    // An interrupt's mark is one of them. A turn cancelled while it waited for the model gets none: its
    // transcript still ends in the input that the answer was for.
    if (input.hook_event_name === 'Interrupt')
      cancelled = !awaitEnd(input.transcript_path, { interrupted: true }) && awaitsAnswer(input.transcript_path)
    withLock(run)
  } catch (error) {
    appendFileSync(join(stateDir, 'errors.log'), `${new Date().toISOString()} ${error?.stack ?? error}\n`)
  }
}

function run(held) {
  locked = held
  const statePath = join(stateDir, 'state.json')
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { files: undefined, turns: {} }
  state.queued ??= {}
  state.spent ??= {}
  // An earlier version kept an archived change current, and went on with its log.
  if (state.current?.startsWith('archive/')) state.current = undefined
  for (const [id, cursor] of Object.entries(state.spent)) if (clock - cursor.at > KEPT) delete state.spent[id]
  const session = String(input.session_id ?? '').slice(0, 8)
  const t = clock.toISOString()
  const emit = (event, change) => {
    // The archive ends the change's log, so a phase that only the transcript has can't wait for the turn's stop.
    if (event.e === 'archived') typedPhase(state, session, change)
    return write(state, { t, s: session, ...event }, change)
  }
  if (state.files === undefined) scan(state, emit)

  switch (input.hook_event_name) {
    case 'UserPromptSubmit': {
      const phase = phaseOf(COMMAND.exec(input.prompt ?? '') ?? /^\s*\/([\w:-]+)(?:\s+(\S+))?/.exec(input.prompt ?? ''))
      if (phase?.change) state.current = phase.change
      // A prompt queued earlier may have its turn by now: not this one's, sent just now.
      started(state, session, Date.parse(t) - SLACK)
      const prompt = { start: t, phase: phase?.phase, skill: phase?.skill, size: transcriptSize() }
      const open = state.turns[session]
      if (open) state.queued[session] ??= { ...prompt, after: open.start }
      else {
        // One still queued when the turn it waited for stopped was taken into that turn.
        delete state.queued[session]
        begin(state, session, prompt)
      }
      break
    }
    case 'PreToolUse': {
      started(state, session)
      const phase =
        input.tool_name === 'Skill' ? phaseOf([undefined, input.tool_input?.skill, input.tool_input?.args]) : undefined
      if (phase?.change) state.current = phase.change
      if (phase) emit({ e: 'phase', phase: phase.phase, skill: phase.skill })
      break
    }
    case 'PostToolUse':
      started(state, session)
      scan(state, emit)
      break
    // An interrupt ends a turn as a stop does. Claude Code runs Stop for a turn that ends by itself, and
    // Interrupt for one the person interrupts.
    case 'Stop':
    case 'Interrupt': {
      started(state, session)
      scan(state, emit)
      const turn = state.turns[session]
      // A turn the hook didn't see start gets no stop, which would stretch the turn before it to here. Nor
      // does a later line count what the turn did since its last one: the cursor goes on from here.
      if (!turn) {
        if (state.spent[session]) state.spent[session] = { offset: transcriptSize(), at: clock.getTime() }
        break
      }
      typedPhase(state, session)
      // A turn whose last line closed its log gets no stop, not even in pending. A stop that no log takes drops the
      // cursor, so what the turn did since its last line counts on no later one.
      if (!turn.closed && !emit({ e: 'stop' })) delete state.spent[session]
      end(state, session)
      // A prompt still queued starts its turn after this one, if it wasn't taken into this one.
      if (state.queued[session]) state.queued[session].after = t
      break
    }
  }
  // The state is saved before the run's lines are written: see the header.
  writeFileSync(statePath, `${JSON.stringify(state)}\n`)
  for (const each of appends) each()
}

/**
 * Whether a hook in the project's own settings runs this script, from wherever its copy is. Only `hooks`
 * counts, as a permission may name the script too. Settings that can't be read run no hooks.
 */
function projectRunsHook() {
  return ['settings.json', 'settings.local.json'].some((file) => {
    try {
      const { hooks } = JSON.parse(readFileSync(join(root, '.claude', file), 'utf8'))
      return JSON.stringify(hooks ?? {}).includes('openspec-timing.mjs')
    } catch {
      return false
    }
  })
}

/**
 * Moves an earlier version's folder to where this one keeps its files, unless this one has its folder already,
 * and removes .orca/ if that leaves it empty. It can't wait for the lock, which is in the folder that moves.
 */
function moveOldState() {
  if (existsSync(stateDir) || !existsSync(oldStateDir)) return
  try {
    mkdirSync(dirname(stateDir), { recursive: true })
    renameSync(oldStateDir, stateDir)
    rmdirSync(dirname(oldStateDir))
  } catch {
    // Another run moved it first, it can't be moved, as to another volume, or .orca/ holds other files, as
    // Orca's own. The run goes on all the same.
  }
}

/** Opens the session's turn, which `prompt` started, and writes its prompt and the phase it starts. */
function begin(state, session, { start, phase, skill, size }) {
  // The turn this one replaces was interrupted: no stop ended it.
  end(state, session)
  state.turns[session] = { start, phase: Boolean(phase), size }
  write(state, { t: start, s: session, e: 'prompt' })
  if (phase) write(state, { t: start, s: session, e: 'phase', phase, skill })
}

/**
 * Writes the phase of a typed /openspec-<skill> that reached UserPromptSubmit already expanded, as the transcript
 * has it: to the log of `change`, an archived one, unless the command names a change that is still active, else to
 * the current change's.
 */
function typedPhase(state, session, change) {
  const turn = state.turns[session]
  const phase = turn && !turn.phase && phaseOf(lastCommand())
  if (!phase || (change && phase.change)) return
  turn.phase = true
  write(state, { t: turn.start, s: session, e: 'phase', phase: phase.phase, skill: phase.skill }, change)
}

/**
 * Closes the session's turn. One that left no line takes the cursor along, as nothing logged its work, and so does
 * one whose last line closed its log.
 */
function end(state, session) {
  const turn = state.turns[session]
  if (turn && (!turn.logged || turn.closed)) delete state.spent[session]
  delete state.turns[session]
  delete state.told?.[session]
}

/**
 * Opens the turn of the session's queued prompt once the transcript shows it: the newest turn, if it
 * started after the turn the prompt was sent in (after its stop, once it stopped) and at most SLACK before
 * the prompt was sent. A transcript that shows no turn's start at all can't tell: the prompt starts when it
 * was sent, as before it waited. Turns that started from `before` on are left out.
 */
function started(state, session, before = Number.POSITIVE_INFINITY) {
  const queued = state.queued[session]
  if (!queued) return
  const at = lastTurnStart(before)
  if (at !== undefined && at <= Math.max(Date.parse(queued.start) - SLACK, Date.parse(queued.after))) return
  delete state.queued[session]
  begin(state, session, { ...queued, start: at === undefined ? queued.start : new Date(at).toISOString() })
}

/**
 * The start, in ms, of the transcript's newest turn that started before `before`: the time of its first
 * entry, which has an origin, as a typed prompt or a task notification. -Infinity if none started before
 * `before`; undefined if the transcript shows no turn's start at all, or can't be read.
 */
function lastTurnStart(before) {
  let any = false
  for (const entry of newestEntries()) {
    if (entry.type !== 'user' || !entry.origin || entry.isMeta) continue
    const at = Date.parse(entry.timestamp)
    if (at < before) return at
    any = true
  }
  return any ? Number.NEGATIVE_INFINITY : undefined
}

/**
 * The phase a skill starts, with the change its arguments name first, if that change exists. `archive` names
 * none: it is the folder of the archived ones.
 */
function phaseOf(match) {
  const skill = match?.[1]?.split(':').pop()
  const phase = PHASES[skill]
  if (!phase) return undefined
  const name = /^\s*([a-z0-9][a-z0-9-]*)/.exec(match[2] ?? '')?.[1]
  const exists = name && name !== 'archive' && existsSync(join(changesDir, name))
  return { phase, skill, change: exists ? name : undefined }
}

/** The slash command of the transcript's last typed prompt, as a COMMAND match. */
function lastCommand() {
  for (const entry of newestEntries()) {
    if (entry.type !== 'user' || entry.isMeta) continue
    const content = entry.message?.content
    if (Array.isArray(content) && content.some((block) => block.type === 'tool_result')) continue
    const text = typeof content === 'string' ? content : (content ?? []).map((block) => block.text ?? '').join(' ')
    return COMMAND.exec(text) ?? undefined
  }
  return undefined
}

/** The session transcript's entries, newest first: none if it can't be read. It is read once per run. */
function* newestEntries() {
  const path = input.transcript_path
  transcript ??= path && existsSync(path) ? readFileSync(path, 'utf8').trimEnd().split('\n') : []
  for (let n = transcript.length - 1; n >= 0; n--) {
    let entry
    try {
      entry = JSON.parse(transcript[n])
    } catch {
      continue
    }
    if (entry) yield entry
  }
}

/** The size of the session's transcript, in bytes: 0 if there is none. */
function transcriptSize() {
  try {
    return statSync(input.transcript_path).size
  } catch {
    return 0
  }
}

/**
 * Compares the changes' artifacts with the last scan and emits what changed. The first scan in a worktree
 * only records what is there. A change that left openspec/changes and shows up in its archive is archived, which
 * ends its log. If it was the current one, none is until another is worked on.
 */
function scan(state, emit) {
  const baseline = state.files === undefined
  const before = state.files ?? {}
  const files = {}
  for (const change of folders(changesDir).filter((name) => name !== 'archive')) {
    for (const file of artifacts(join(changesDir, change))) {
      const key = `${change}/${file}`
      const info = statSync(join(changesDir, key))
      const old = before[key]
      const now = { sig: `${info.mtimeMs}:${info.size}`, hash: old?.hash, ticks: old?.ticks }
      files[key] = now
      if (old?.sig === now.sig) continue
      const text = readFileSync(join(changesDir, key), 'utf8')
      const ticks = file === 'tasks.md' ? [...text.matchAll(TASK)].filter((m) => m[1] !== ' ').map((m) => m[2]) : []
      // Ticking a task edits tasks.md only in its boxes: that is a task event, not an artifact edit.
      now.hash = hash(file === 'tasks.md' ? text.replace(/^(\s*- )\[[xX]\]/gm, '$1[ ]') : text)
      now.ticks = ticks
      if (baseline) continue
      if (!old) emit({ e: 'artifact', file, op: 'created' }, change)
      else if (old.hash !== now.hash) emit({ e: 'artifact', file, op: 'edited' }, change)
      for (const id of ticks.filter((id) => old && !old.ticks?.includes(id)))
        emit({ e: 'task', id, done: true }, change)
      for (const id of (old?.ticks ?? []).filter((id) => !ticks.includes(id)))
        emit({ e: 'task', id, done: false }, change)
    }
  }
  const gone = new Set(Object.keys(before).map((key) => key.split('/')[0]))
  for (const key of Object.keys(files)) gone.delete(key.split('/')[0])
  for (const change of gone) {
    // Its folder in the archive has its name, after a date unless the name starts with one itself.
    const archived = folders(join(changesDir, 'archive'))
      .filter((name) => name === change || name.replace(/^\d{4}-\d{2}-\d{2}-/, '') === change)
      .sort()
      .pop()
    if (state.current === change) state.current = undefined
    if (archived && !isCommitted(archived)) emit({ e: 'archived', as: archived }, `archive/${archived}`)
  }
  state.files = files
}

/**
 * Whether Git's last commit has an archived change's folder. Where Git can't tell, it doesn't: without Git or a
 * repository, before the first commit, for a folder that Git ignores, or after a second without an answer.
 */
function isCommitted(folder) {
  try {
    const cwd = join(changesDir, 'archive')
    execFileSync('git', ['cat-file', '-e', `HEAD:./${folder}`], { cwd, stdio: 'ignore', timeout: 1000 })
    return true
  } catch {
    return false
  }
}

/** The artifact files in a change's folder: proposal, design, tasks and the specs' markdown. */
function artifacts(dir) {
  const found = ['proposal.md', 'design.md', 'tasks.md'].filter((file) => existsSync(join(dir, file)))
  const walk = (sub) => {
    for (const entry of readdirSync(join(dir, sub), { withFileTypes: true })) {
      const path = `${sub}/${entry.name}`
      if (entry.isDirectory()) walk(path)
      else if (entry.isFile() && entry.name.endsWith('.md')) found.push(path)
    }
  }
  if (existsSync(join(dir, 'specs'))) walk('specs')
  return found
}

/**
 * Has the run append an event to the given change's log, else the current change's, with what its session
 * spent since its previous line. With neither change, it goes to pending only for a session that started an
 * OpenSpec phase; others' events aren't kept, and an archive phase waits with its turn for an archive. A turn's
 * prompt is written with its first kept event, so a turn that turns into OpenSpec work keeps its start. Returns
 * whether the event is kept.
 */
function write(state, event, change) {
  const target = change ?? state.current
  const pending = join(stateDir, 'pending.jsonl')
  const kept = target && existsSync(join(changesDir, target))
  const turn = state.turns[event.s]
  // Pending is for a change that is still to be made. An archive's is there already, and `archived` names it.
  if (!kept && event.phase === 'archive') {
    if (turn) turn.held ??= event
    return false
  }
  state.pending ??= {}
  if (!kept && event.e === 'phase') state.pending[event.s] = true
  if (!kept && !state.pending[event.s]) return false
  const log = kept ? join(changesDir, target, 'timing.jsonl') : pending
  if (kept && !target.startsWith('archive/')) {
    state.current = target
    // What waited in pending moves into the log, ahead of the event.
    appends.push(() => {
      if (!existsSync(pending)) return
      appendFileSync(log, readFileSync(pending, 'utf8'))
      writeFileSync(pending, '')
    })
    state.pending = {}
  }
  if (turn && !turn.logged && event.e !== 'prompt')
    append(log, withAmounts(state, { t: turn.start, s: event.s, e: 'prompt' }))
  if (event.e === 'archived' && turn?.held) {
    append(log, withAmounts(state, turn.held))
    delete turn.held
  }
  append(log, withAmounts(state, event))
  if (turn) {
    turn.logged = true
    // An archive closes the log that the turn's events went to, unless another change is the current one.
    turn.closed = event.e === 'archived' && !state.current
  }
  return true
}

/** Has the run append an event's line to `log` once it has saved its state. */
function append(log, event) {
  appends.push(() => appendFileSync(log, `${JSON.stringify(event)}\n`))
}

/**
 * The event with `ms` and `use`: what its session spent since its previous line, up to the event's own
 * time. The event as it is when the transcript can't tell (see the header).
 */
function withAmounts(state, event) {
  if (unsure) return event
  const turn = state.turns[event.s]
  // A session without a cursor starts one on its turn's first line, where the turn starts.
  const cursor =
    state.spent[event.s] ?? (turn && !turn.logged ? { offset: turn.size ?? 0, at: Date.parse(turn.start) } : undefined)
  // A line at the instant its cursor has counted up to counts nothing, as a turn's prompt and phase do on a
  // new cursor. Nothing is read for it: a new session has no transcript yet when its first prompt's hook runs.
  if (cursor && Date.parse(event.t) <= cursor.at) {
    state.spent[event.s] = cursor
    return { ...event, ms: 0 }
  }
  const result = reading(cursor, event, turn)
  if (result.reason) {
    unsure = true
    state.spent[event.s] = { offset: transcriptSize(), at: clock.getTime() }
    state.told ??= {}
    if (state.told[event.s] !== (turn?.start ?? '')) {
      state.told[event.s] = turn?.start ?? ''
      const told = `${clock.toISOString()} no amounts on a line of session ${event.s}: ${result.reason}\n`
      appendFileSync(join(stateDir, 'errors.log'), told)
    }
    return event
  }
  state.spent[event.s] = result.cursor
  return { ...event, ms: result.ms, ...(result.use.length > 0 ? { use: result.use } : {}) }
}

/** What the event's session spent from `cursor` up to the event: { reason } when the hook can't tell. */
function reading(cursor, event, turn) {
  // Two runs that read one cursor would each count the same stretch.
  if (!locked) return { reason: "the hook didn't get its lock within 2 s" }
  if (!cursor) return { reason: 'it has no cursor yet in a turn that was already under way' }
  return spent(input.transcript_path, cursor, {
    until: Date.parse(event.t),
    stoppedAt: input.hook_event_name === 'Stop' && event.e === 'stop' ? clock.getTime() : undefined,
    // A line a tool call writes now: that call's request may not be in the transcript yet.
    call: turn && event.t === clock.toISOString() ? input.tool_use_id : undefined,
    cancelled: cancelled && event.e === 'stop',
    since: turn ? Date.parse(turn.start) : undefined,
  })
}

function folders(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

function hash(text) {
  return createHash('sha1').update(text).digest('hex').slice(0, 12)
}

/**
 * Runs `fn` while holding a lock folder, so hooks that run at once don't lose each other's state, and tells
 * it whether it holds the lock: after 2 s without it, `fn` runs anyway.
 */
function withLock(fn) {
  const lock = join(stateDir, 'lock')
  const sleep = new Int32Array(new SharedArrayBuffer(4))
  let held = false
  // After 2 s without the lock, run anyway: a lost event beats a stalled Claude.
  for (let attempt = 0; attempt < 100 && !held; attempt++) {
    try {
      mkdirSync(lock)
      held = true
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      // A lock older than 5 s was left by a hook that died holding it.
      if (Date.now() - statSync(lock, { throwIfNoEntry: false })?.mtimeMs > 5000)
        rmSync(lock, { force: true, recursive: true })
      else Atomics.wait(sleep, 0, 0, 20)
    }
  }
  try {
    fn(held)
  } finally {
    if (held) rmSync(lock, { force: true, recursive: true })
  }
}
