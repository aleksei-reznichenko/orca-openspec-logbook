// Claude Code hook: records where the agent's time and tokens go on an OpenSpec change, for the panel and
// `pnpm run timing`. The Claude Code plugin openspec-timing runs it with --plugin (hooks.json), in this repo
// too. So an edit here does nothing until it is released, but for a session started with `claude --plugin-dir
// claude-plugin`, where it replaces the installed copy. Each event is a line in
// openspec/changes/<name>/timing.jsonl, which the archive moves along with the change:
//   prompt    a turn starts, or goes on to this change
//   stop      a turn ends, by itself or interrupted, or goes on to another change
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
// phase it starts, count nothing and read nothing. The cursor outlives its turn, so the end of a turn that
// got no stop, as after an API error, lands on the session's next line. Where that one goes to another
// change, the turn gets its stop then, dated at its last entry in the transcript. The cursor goes when a turn
// leaves no line or no log takes its stop, so work that no change logged isn't counted on a later one, and
// after 30 days. At the end of a turn the hook didn't see start, which gets no stop, it moves to the
// transcript's end: what that turn did after its last line isn't counted on a later turn's line either.
// When the hook can't tell, a line carries no `ms` and no `use`, and readers count it by the clock: the
// reading gave a reason (see openspec-transcript.mjs), the session has no cursor in a turn that already has
// lines or outside one, or the run didn't get its lock within 2 s, so another run may be reading the same
// cursor.
// errors.log gets the reason once per turn, the run's other lines carry no amounts either, and the cursor
// goes on from the transcript's end.
// A run saves state.json before it appends its lines. One that fails before that writes none of them, so
// the next run counts their time once; one that fails after it loses lines, which beats counting twice.
// A session's turn events go to the change that it works on, whatever other sessions in the worktree do: the
// one it last named in an OpenSpec command or a Skill call, made with `openspec new change` or edited, until
// that one is archived. A command with these words made a change only if no run found a file of it before and
// Git's last commit doesn't have it, and one that edits the session's change and another one leaves it on its
// own. A skill that makes a new change takes the session off its change. A turn that goes on to another change
// ends its part on the one so far with a stop there and then. If it did nothing on that one yet, all of its
// time counts on the other.
// What a turn does on another change without going on to it is on the way: a line there counts nothing, and
// its time stays with the change that the turn works on, or with what waits. Such are an archive without its
// skill, the other change that a command edits next to the session's own, and one that was there before, edited
// while the turn's skill has yet to make its own. A turn that an archive skill takes off a change on which it
// did something goes back to that one after the archive.
// While a session works on no change, its events aren't kept until it starts an OpenSpec phase, as to explore
// before a change exists. From then on they wait in pending.jsonl, and move into the change it goes on to. They
// stay where that is only to archive it, and, once a skill that makes a change has started, where the session
// only edits one that was there before. They wait for that session alone, resumed or not, for 30 days after its
// last line. `/clear` starts another session, which takes over nothing: neither what waits nor the change.
// Readers take a log's time only if it has a prompt. So a turn that goes on to another change writes one there
// too, ahead of its first line: it is dated where that line's time starts, and counts nothing itself. A line
// outside any turn, as when another hook has Claude go on after its stop, gets one if the log has none.
// The phase of a skill for an existing change, started without its name, waits no longer than until the session
// runs `openspec` with `--change <name>`. An archive phase waits in its turn instead: it goes to the change
// named so, though the session may have edited one by then, or ahead of the turn's `archived` line, or goes with
// the turn.
// A run compares the changes with what the last one found, so it also finds what other calls, a merge or
// the person did since. It logs what its own call names: a file by its path or its change's folder, in full
// or from openspec/changes where the command works there, a file of the folder that the session is in, or
// an archive by a command that says `archive` and names the change, or none in an archive phase. No later
// run finds the last edits of a change that is archived, so they go ahead of that line. One that fails may
// have done some work first, so the hook runs after it too. A file that a command brings with Git and then
// reads isn't named so: it is as Git's last commit has it, and the command made no commit that changed it.
// In the change that its session worked on before the call, and in one that the call makes, the run logs
// the rest too, unless another session under way works on that one. Anything else it leaves as it was, for
// the run of the call that did it: one of another session under way, or one that its own session makes at
// the same time, as a subagent does. What a run of its session has found, a call that began after that
// didn't do. What is still left when the session's turn ends, with no other session under way, no session
// did, so it isn't logged, then or later. Nor is what a run finds in other changes as a prompt comes in, or
// before a Skill call, which may take the session to one of them, nor what is new by then in the one that
// it leaves: that is older than its work there. A session is under way while the hook ran for it in the
// last hour, and not for a stop since that left no prompt waiting and no agent at work. A file or a folder
// that can't be read is passed over: it stays as the last run found it, for one that can read it, and
// errors.log says so.
// The hook never blocks Claude, and logs its own errors to errors.log. It tells Claude one thing: how to set a
// change's goal, which the panel shows, along with what `openspec instructions proposal` printed (GOAL). Every
// other run prints nothing.
// These files of its own are in openspec/.local/timing/, inside the folder where the OpenSpec CLI keeps the
// state of one machine. An earlier version kept them in .orca/openspec-timing/: the first run that finds
// that folder and not the new one moves it, so an update loses no open turn and no waiting events.
// An archive is often committed in the turn that makes it, and a line written after that would change a
// committed file. So `archived` ends the change's log: no session works on that change any more, and what the
// turn still does counts on the one that it works on, goes back to or goes on to, or on the idea that it was at
// before. With none of them, the turn gets no stop. An archive that Git's last commit already has when the hook
// first sees it isn't logged either, as after a pull, an archive by hand, or a command that commits its own at
// once: what the session spent on that one since its last line counts nowhere. A merge that stops on a conflict
// elsewhere brings its archives uncommitted, so if one is of the change that the session works on, it is logged
// again, though it was where it was made, and the merge's own commit takes that line along.
// A prompt sent while a turn runs is queued: Claude Code takes it into that turn at a tool call, or starts a
// turn with it once that turn ends, and records it in the transcript only then. UserPromptSubmit runs as it
// is sent (in a headless session only then too), so its prompt is written once the transcript shows its turn:
// written at once, it would end the turn it waited for early. Several can wait at once, next to the notices of
// background tasks, and each gets a turn: the hook looks for the next one as long as Claude Code's queue, which
// the transcript records, holds any. Stop doesn't run when a turn is interrupted:
// Interrupt does, and closes the turn with its stop. A turn cancelled while it waited for the model leaves
// nothing in the transcript to count, so its stop counts on to the hook's clock. Where no Interrupt ran, as
// in Claude Code before 2.1.335, the turn stays open, so a prompt sent after it waits for the transcript too,
// and the turn ends as any that got no stop.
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
// The skills that make a change: without the name of one that exists, their phase counts on the new one.
const MAKES = new Set([
  'openspec-propose',
  'openspec-new-change',
  'openspec-ff-change',
])
const TASK = /^\s*- \[([ xX])\] (\d+(?:\.\d+)*)/gm
const COMMAND =
  /<command-name>\/?([\w:-]+)<\/command-name>(?:\s*<command-args>([\s\S]*?)<\/command-args>)?/
// The background tasks whose agents make calls in the session, for which the hook runs: no shell, monitor or MCP task.
const AGENTS = new Set(['subagent', 'workflow', 'teammate'])
// In a shell command, a call of `openspec`, also by its package's name and version, up to what of it follows here: the
// words that make a change, and the option that names the one it is about.
const CLI = String.raw`\bopenspec(?:[.@][\w.^~-]+)?\s(?:\\\n|[^\n;&|])*?`
const MAKING = new RegExp(String.raw`${CLI}\bnew\s+change\b`)
const ABOUT = new RegExp(
  String.raw`${CLI}--change(?:=|\s+)["']?([a-z0-9][a-z0-9-]*)`,
  'g'
)
// The same for a call that asks how to write a proposal: `proposal` is a word of its own there, not a part of a
// change's name.
const PROPOSING = new RegExp(
  String.raw`${CLI}\binstructions(?:[ \t]|\\\n)(?:(?:\\\n|[^\n;&|])*?(?:[ \t]|\\\n))?["']?proposal["']?(?![\w./-])`
)
// What Claude is told then. The README has the same words as a rule for other agents.
const GOAL =
  "When you write this proposal, also set `goal` in the change's `.openspec.yaml`: one sentence of at most 80 characters, in double quotes, that says what the change does, not the problem it solves. Leave a goal that still fits as it is, and update it when the proposal's scope changes."
// In a shell command, a call that may bring commits, by Git or by GitHub's CLI, and one that makes a commit.
const GIT = /\bg(?:it|h)\s/
const COMMIT = /\bgit\s(?:[^\n;&|]*\s)?commit\b/
// How long before UserPromptSubmit runs the transcript may date the prompt: a turn that started this close
// to a prompt may be that prompt's own.
const SLACK = 10_000
// How much later than the hook's clock the transcript may date the prompt that the hook runs for, in ms.
const LATE = 1000
// How long after a call this process starts, in ms, before its own clock does: 61 to 77 where it was measured.
const STARTUP = 50
// How long a cursor is kept, and what a session has waiting, in ms: Claude Code keeps a transcript 30 days.
const KEPT = 30 * 24 * 60 * 60 * 1000
// How long a session counts as under way after its last run without a stop, in ms: it may have died in its turn.
const UNDER_WAY = 60 * 60 * 1000

const input = JSON.parse(readFileSync(0, 'utf8'))
// The shell command of the call that this run follows, if it is a Bash call.
const command = String(input.tool_input?.command ?? '')
// Read before the hook waits for its lock or for the transcript, so neither moves a line's time.
const clock = new Date()
// About when the call that this run follows began, in ms. Claude Code says how long it ran, the person's wait before it
// left out, and since it ended this process has started.
const began =
  clock
  - (input.duration_ms === undefined
    ? 0
    : input.duration_ms + STARTUP + performance.now())
// Whether no call of the session runs any more: its turn ends, and it has no agent that works on in the background.
const isOver =
  ['Stop', 'Interrupt'].includes(input.hook_event_name)
  && !(input.background_tasks ?? []).some(({ type }) => AGENTS.has(type))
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
// The changes that had a file before the call that this run follows, if it follows one.
let older = []
// What this run appends to the logs, in order, once it has saved its state.
const appends = []

if (
  existsSync(changesDir)
  && !(process.argv.includes('--plugin') && projectRunsHook())
) {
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
      cancelled =
        !awaitEnd(input.transcript_path, { interrupted: true })
        && awaitsAnswer(input.transcript_path)
    withLock(run)
  } catch (error) {
    note(error?.stack ?? error)
  }
  // Also where the log failed. Claude Code hands this on with the call's result; a call that failed gets none.
  if (input.hook_event_name === 'PostToolUse' && PROPOSING.test(command)) {
    const hookSpecificOutput = {
      hookEventName: 'PostToolUse',
      additionalContext: GOAL,
    }
    process.stdout.write(`${JSON.stringify({ hookSpecificOutput })}\n`)
  }
}

function run(held) {
  locked = held
  const statePath = join(stateDir, 'state.json')
  const state = existsSync(statePath)
    ? JSON.parse(readFileSync(statePath, 'utf8'))
    : { files: undefined, turns: {} }
  state.queued ??= {}
  state.spent ??= {}
  state.pending ??= {}
  state.seen ??= {}
  state.left ??= {}
  if (!state.changes) shareOut(state)
  for (const [id, cursor] of Object.entries(state.spent))
    if (clock - cursor.at > KEPT) delete state.spent[id]
  for (const [id, at] of Object.entries(state.seen))
    if (clock - at > UNDER_WAY) delete state.seen[id]
  const session = String(input.session_id ?? '').slice(0, 8)
  state.seen[session] = clock.getTime()
  dropWaiting(state)
  const t = clock.toISOString()
  const emit = (event, change) =>
    write(state, { t, s: session, ...event }, change)
  if (state.files === undefined) scan(state, session, emit)
  older = scanned(state)

  switch (input.hook_event_name) {
    case 'UserPromptSubmit': {
      const phase = phaseOf(
        COMMAND.exec(input.prompt ?? '')
          ?? /^\s*\/([\w:-]+)(?:\s+(\S+))?/.exec(input.prompt ?? '')
      )
      // A prompt queued earlier may have its turn by now: not this one's, sent just now.
      started(state, session, Date.parse(t) - SLACK)
      // What changed up to here is none of the work of the turn that this prompt starts, also if that one has to wait.
      scan(state, session)
      older = scanned(state)
      const prompt = { start: t, ...phase, size: transcriptSize() }
      const open = state.turns[session]
      if (open)
        state.queued[session] ??= { ...prompt, after: latest(open.start) }
      else {
        // One that still waits, as behind the notice that this turn is for, gets a turn after this one. Else the turn
        // that it waited for took it in.
        if (isWaiting(state, session)) state.queued[session].after = latest(t)
        else delete state.queued[session]
        begin(state, session, prompt)
      }
      break
    }
    case 'PreToolUse': {
      started(state, session)
      const phase =
        input.tool_name === 'Skill'
          ? phaseOf([
              undefined,
              input.tool_input?.skill,
              input.tool_input?.args,
            ])
          : undefined
      if (!phase) break
      // What changed up to here is none of the skill's work, also in the change that it takes the session to.
      scan(state, session)
      older = scanned(state)
      enter(state, session, phase)
      if (state.turns[session]) state.turns[session].doing = phase.phase
      emit({ e: 'phase', phase: phase.phase, skill: phase.skill })
      break
    }
    // A call that fails, such as a command that writes a file and then exits with an error, gets the second in place of
    // the first.
    case 'PostToolUse':
    case 'PostToolUseFailure':
      started(state, session)
      scan(state, session, emit)
      takeAsked(state, session)
      break
    // An interrupt ends a turn as a stop does. Claude Code runs Stop for a turn that ends by itself, and
    // Interrupt for one the person interrupts.
    case 'Stop':
    case 'Interrupt': {
      started(state, session)
      scan(state, session, emit)
      // At rest from here on: no other session leaves an edit for this one to find. A prompt that still waits starts
      // its turn right away, though, and the hook sees that turn only after its first call. And an agent may work on.
      if (isOver && !isWaiting(state, session)) delete state.seen[session]
      const turn = state.turns[session]
      // A turn the hook didn't see start gets no stop, which would stretch the turn before it to here. Nor
      // does a later line count what the turn did since its last one: the cursor goes on from here.
      if (!turn) {
        if (state.spent[session])
          state.spent[session] = {
            offset: transcriptSize(),
            at: clock.getTime(),
          }
        break
      }
      typedPhase(state, session)
      // A turn whose last line closed its log, and that went on to no other change, gets no stop, not even in pending.
      // A stop that no log takes drops the cursor, so what the turn did since its last line counts on no later one.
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

/** Adds a line to errors.log. */
function note(text) {
  appendFileSync(
    join(stateDir, 'errors.log'),
    `${clock.toISOString()} ${text}\n`
  )
}

/**
 * Whether a hook in the project's own settings runs this script, from wherever its copy is. Only `hooks`
 * counts, as a permission may name the script too. Settings that can't be read run no hooks.
 */
function projectRunsHook() {
  return ['settings.json', 'settings.local.json'].some((file) => {
    try {
      const { hooks } = JSON.parse(
        readFileSync(join(root, '.claude', file), 'utf8')
      )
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

/**
 * Shares out what an earlier version kept once for the whole worktree: the session that logged last goes on with the
 * change that was current, unless it is archived.
 */
function shareOut(state) {
  const [last] =
    Object.entries(state.spent).sort(([, a], [, b]) => b.at - a.at)[0] ?? []
  state.changes =
    last && state.current && !state.current.startsWith('archive/')
      ? { [last]: state.current }
      : {}
  delete state.current
}

/**
 * Opens the session's turn, which `prompt` started, and writes its prompt and the phase it starts. The phase's change
 * is the session's only from here on: a queued prompt was sent while a turn on another one may have been running.
 */
function begin(state, session, { start, phase, skill, change, size }) {
  const from = state.changes[session]
  // No stop ended the turn that this one replaces, as after an API error. What it did since its last line counts on
  // this one's prompt if that goes to the same log, else on a stop of its own, or nowhere if no log takes that.
  const cut = state.turns[session]
  const to = isActive(change) ? change : MAKES.has(skill) ? undefined : from
  if (cut && !cut.closed && to !== from) {
    if (
      !write(state, {
        t: endedAt(state, session, start),
        s: session,
        e: 'stop',
      })
    )
      delete state.spent[session]
  }
  end(state, session)
  state.turns[session] = {
    start,
    phase: Boolean(phase),
    doing: phase,
    size,
    from,
  }
  enter(state, session, { phase, skill, change })
  write(state, { t: start, s: session, e: 'prompt' })
  if (phase) write(state, { t: start, s: session, e: 'phase', phase, skill })
}

/**
 * When a turn that got no stop ended: at the transcript's last entry before `start`, where the session's next turn
 * began. The entry of its prompt may be dated a moment before the turn's own start.
 */
function endedAt(state, session, start) {
  const from = state.spent[session]?.at ?? 0
  for (const { type, isMeta, timestamp } of newestEntries()) {
    const time = Date.parse(timestamp)
    if (
      ['assistant', 'user'].includes(type)
      && !isMeta
      && time < Date.parse(start)
    )
      return new Date(Math.max(time, from)).toISOString()
  }
  return start
}

/**
 * Starts a phase, as a command or a Skill call does. What is new by then in the change that it takes the session off is
 * none of the session's work there later.
 */
function enter(state, session, phase) {
  const from = state.changes[session]
  startPhase(state, session, phase)
  if (from && state.changes[session] !== from) scan(state, session)
}

/** Has the session work on the change that a phase names. A skill that makes one has it leave the one so far. */
function startPhase(state, session, { phase, skill, change }) {
  if (isActive(change)) take(state, session, { change, phase })
  else if (MAKES.has(skill)) {
    if (isActive(state.changes[session])) endPart(state, session)
    delete state.changes[session]
    delete state.turns[session]?.back
  }
}

/**
 * Has the session work on `change`, which its call edits, or which it makes or names to start `phase`. A turn that
 * archived a change before counts the rest of its time on this one. What the session has waiting goes into the change's
 * log, also if the session works on it already when a phase names it. It stays where it is if the change is taken for
 * an archive, the turn's phase unless given, or if a skill that makes a change waits and the call edits one that was
 * there before: then it is for another change, still to be made.
 */
function take(state, session, { change, phase }) {
  const turn = state.turns[session]
  const waiting = state.pending[session]
  const staysWaiting =
    (phase ?? phaseOfTurn(state, session)) === 'archive'
    || (!phase && waiting?.older?.includes(change))
  const from = state.changes[session]
  if (from !== change) {
    // One whose folder is gone, as after a call that gives it another name, has no log to end.
    if (isActive(from) || (!from && staysWaiting)) endPart(state, session)
    if (turn) {
      turn.closed = false
      // On the way to an archive, the turn keeps the change that it goes on with after that.
      if (phase !== 'archive') delete turn.back
      else if (isActive(from) && hasWorked(turn, nameOf(from)))
        turn.back ??= from
    }
    state.changes[session] = change
  } else if (!phase) return
  if (!waiting || staysWaiting) return
  delete state.pending[session]
  // With them goes what the turn has there, such as its prompt.
  for (const key of ['logs', 'did'])
    if (turn?.[key]) turn[key] = turn[key].map((name) => name || nameOf(change))
  appends.push(() => {
    const lines = takeWaiting([session])
    if (lines) appendFileSync(join(changesDir, change, 'timing.jsonl'), lines)
  })
}

/** The log that the session's own events go to, by its change's name: '' is pending. */
function ownLog(state, session) {
  const change = state.changes[session]
  return isActive(change) ? nameOf(change) : ''
}

/** Whether the turn has a line in a log, by its change's name, besides its prompt. */
function hasWorked(turn, name) {
  return Boolean(turn?.did?.includes(name))
}

/**
 * Whether what the session does on `change` is on the way: its turn did something on the change that it works on, or on
 * the idea that waits for one, and doesn't leave that.
 */
function isOnTheWay(state, session, change) {
  // The session's own change may just have been archived.
  if (nameOf(state.changes[session] ?? '') === nameOf(change)) return false
  return hasWorked(state.turns[session], ownLog(state, session))
}

/**
 * Ends the turn's part in its session's own log with a stop, as it goes on to another change. A turn that did nothing
 * there yet counts all of its time on the other one.
 */
function endPart(state, session) {
  const turn = state.turns[session]
  const own = ownLog(state, session)
  if (!hasWorked(turn, own)) return
  write(state, { t: clock.toISOString(), s: session, e: 'stop' })
  turn.logs = turn.logs.filter((name) => name !== own)
}

/** Has the run drop what sessions have waiting whose last line is too old. */
function dropWaiting(state) {
  const old = []
  for (const [id, waiting] of Object.entries(state.pending)) {
    // An earlier version noted no time.
    if (!waiting.at) state.pending[id] = { ...waiting, at: clock.getTime() }
    else if (clock - waiting.at > KEPT) old.push(id)
  }
  for (const id of old) delete state.pending[id]
  if (old.length > 0) appends.push(() => takeWaiting(old))
}

/** Takes the lines of sessions out of pending.jsonl, and returns them as they stood there. */
function takeWaiting(sessions) {
  const path = join(stateDir, 'pending.jsonl')
  const lines = existsSync(path)
    ? readFileSync(path, 'utf8').split(/(?<=\n)/)
    : []
  const isTheirs = (line) => sessions.some((id) => line.includes(`"s":"${id}"`))
  writeFileSync(path, lines.filter((line) => !isTheirs(line)).join(''))
  return lines.filter(isTheirs).join('')
}

/**
 * Has the session work on the change that its Bash command asks `openspec` about, while the phase of a skill for an
 * existing change waits for its name: an archive phase though the session has edited a change by then, any other only
 * while it works on none.
 */
function takeAsked(state, session) {
  const held = state.turns[session]?.held
  const skill = (held ?? state.pending[session])?.skill
  if (!skill || skill === 'openspec-explore' || MAKES.has(skill)) return
  if (!held && isActive(state.changes[session])) return
  const about = [...command.matchAll(ABOUT)]
    .map((match) => match[1])
    .find(isActive)
  if (!about) return
  take(state, session, { change: about, phase: PHASES[skill] })
  heldPhase(state, session, about)
}

/** Writes the archive phase that waits in the session's turn, if there is one, to the log of `change`. */
function heldPhase(state, session, change) {
  const turn = state.turns[session]
  if (!turn?.held) return
  write(state, turn.held, change)
  delete turn.held
}

/** The phase that the session's turn is in: its last skill's, or that of a command which only the transcript has. */
function phaseOfTurn(state, session) {
  const turn = state.turns[session]
  return (
    turn?.doing
    ?? (turn && !turn.phase ? phaseOf(lastCommand())?.phase : undefined)
  )
}

/** The name of the change whose folder this is, in openspec/changes/ or, after a date, in the archive. */
function nameOf(folder) {
  return folder.replace(/^(?:archive\/)?(?:\d{4}-\d{2}-\d{2}-)?/, '')
}

/** Whether a change of that name is in openspec/changes/. `archive` is none: it is the folder of the archived ones. */
function isActive(name) {
  return (
    Boolean(name) && name !== 'archive' && existsSync(join(changesDir, name))
  )
}

/**
 * Writes the phase of a typed /openspec-<skill> that reached UserPromptSubmit already expanded, as the transcript
 * has it: to the log of `archived`, a change that the turn archives, unless the command is for one that is still active
 * or to be made, else to that of the change it names, or that the session works on.
 */
function typedPhase(state, session, archived) {
  const turn = state.turns[session]
  const phase = turn && !turn.phase && phaseOf(lastCommand())
  if (!phase || (archived && (phase.change || MAKES.has(phase.skill)))) return
  turn.phase = true
  turn.doing ??= phase.phase
  // The turn may have gone on to another change since, such as the one that the command made.
  if (state.changes[session] === turn.from) startPhase(state, session, phase)
  const event = {
    t: turn.start,
    s: session,
    e: 'phase',
    phase: phase.phase,
    skill: phase.skill,
  }
  write(state, event, archived ?? phase.change)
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
 * the prompt was sent. Its first entry has the phase it starts, as the prompt may be a later one: the running
 * turn takes most in, and the person may take one back and send another. As long as one still waits, the next turn
 * is looked for as well. A transcript that shows no turn's start at all can't tell: the prompt starts when it was
 * sent, as before it waited. Turns that started from `before` on are left out.
 */
function started(state, session, before) {
  const queued = state.queued[session]
  if (!queued) return
  const first = lastTurn(before)
  const start = first ? Date.parse(first.timestamp) : Number.NEGATIVE_INFINITY
  if (
    first !== undefined
    && start
      <= Math.max(Date.parse(queued.start) - SLACK, Date.parse(queued.after))
  )
    return
  const prompt = first
    ? { start: new Date(start).toISOString(), ...phaseOf(commandOf(first)) }
    : queued
  begin(state, session, { ...prompt, size: queued.size })
  if (isWaiting(state, session)) queued.after = prompt.start
  else delete state.queued[session]
}

/** When the transcript dates a prompt at the latest for which the hook ran at `time`. */
function latest(time) {
  return new Date(Date.parse(time) + LATE).toISOString()
}

/**
 * The first entry of the transcript's newest turn, or of the newest that started before `before`. Null if none started
 * before that; undefined if the transcript shows no turn's start at all, or can't be read.
 */
function lastTurn(before = Number.POSITIVE_INFINITY) {
  let none
  for (const entry of newestEntries()) {
    if (!startsTurn(entry)) continue
    if (Date.parse(entry.timestamp) < before) return entry
    none = null
  }
  return none
}

/**
 * Whether a prompt that was sent while a turn of the session ran still waits for its own. The transcript has what went
 * into Claude Code's queue and what left it: the running turn takes most prompts in at a tool call, and the person may
 * take them back to the input box. Nothing waited when a turn started that didn't come from the queue, with a `dequeue`
 * right before it: closing a session loses what waits. A transcript that shows no turn's start wouldn't show the
 * prompt's.
 */
function isWaiting(state, session) {
  if (!state.queued[session] || !lastTurn()) return false
  let left = 0
  let isStart = false
  for (const entry of newestEntries()) {
    const isQueues = entry.type === 'queue-operation'
    if (
      !isQueues
      && (!['assistant', 'user'].includes(entry.type) || entry.isMeta)
    )
      continue
    if (
      entry.operation === 'popAll'
      || (isStart && entry.operation !== 'dequeue')
    )
      return false
    isStart = startsTurn(entry)
    if (!isQueues) continue
    if (entry.operation !== 'enqueue') left += 1
    else if (left === 0) return true
    else left -= 1
  }
  return false
}

/** Whether a transcript's entry starts a turn: only such a one has an origin, a typed prompt or a task's notice. */
function startsTurn(entry) {
  return entry.type === 'user' && Boolean(entry.origin) && !entry.isMeta
}

/** The phase a skill starts, with the change its arguments name first, if that change exists. */
function phaseOf(match) {
  const skill = match?.[1]?.split(':').pop()
  const phase = PHASES[skill]
  if (!phase) return undefined
  const name = /^\s*([a-z0-9][a-z0-9-]*)/.exec(match[2] ?? '')?.[1]
  return { phase, skill, change: isActive(name) ? name : undefined }
}

/** The slash command of the transcript's last typed prompt, as a COMMAND match. */
function lastCommand() {
  for (const entry of newestEntries()) {
    if (entry.type !== 'user' || entry.isMeta) continue
    const content = entry.message?.content
    if (
      Array.isArray(content)
      && content.some((block) => block.type === 'tool_result')
    )
      continue
    return commandOf(entry)
  }
  return undefined
}

/** The slash command of a transcript's entry of a prompt, as a COMMAND match. */
function commandOf(entry) {
  const content = entry.message?.content
  const text =
    typeof content === 'string'
      ? content
      : (content ?? []).map((block) => block.text ?? '').join(' ')
  return COMMAND.exec(text) ?? undefined
}

/** The session transcript's entries, newest first: none if it can't be read. It is read once per run. */
function* newestEntries() {
  const path = input.transcript_path
  transcript ??=
    path && existsSync(path)
      ? readFileSync(path, 'utf8').trimEnd().split('\n')
      : []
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

/** The changes of which the scans so far have found a file, also one that they left to another call. */
function scanned(state) {
  const keys = [...Object.keys(state.files ?? {}), ...Object.keys(state.left)]
  return [...new Set(keys.map((key) => key.split('/')[0]))]
}

/**
 * Compares the changes' artifacts with the last scan and emits what the session did to them, which has it work on that
 * change. What another call may have done stays as the last scan had it, for that one's run to find. Without `emit`, as
 * the session's turn starts, so does what changed in the change that it works on, for its own next run, and what this
 * run's call did. The first scan in a worktree only records what is there. A change that left openspec/changes and
 * shows up in its archive is archived, which ends its log: no session works on it any more. One that shows up nowhere
 * is away, as while another branch is checked out: a session that works on it goes on once it is back.
 */
function scan(state, session, emit) {
  const before = state.files ?? {}
  const files = {}
  const left = {}
  // Has what changed stay to be found: the artifact as the last scan had it, next to what sessions left of it.
  const keep = (key) => {
    if (before[key]) files[key] = before[key]
    else delete files[key]
    if (state.left[key]) left[key] = state.left[key]
  }
  // Notes what the session leaves to other calls and when, so it isn't the work of one that begins later. In the change
  // that it works on, and shares then, it can't tell whose an edit is, so there it stays news to it.
  const leave = (change, key, now) => {
    const looks = left[key]?.[session] ?? []
    if (change === mine || looks.at(-1)?.sig === now.sig) return
    left[key] = {
      ...left[key],
      [session]: [...looks.slice(-9), { ...now, at: Date.now() }],
    }
  }
  // What the session had left there when the call that this run follows began.
  const known = (key) =>
    state.left[key]?.[session]?.filter(({ at }) => at < began).at(-1)
  // While other sessions stay at work, a change that a merge brought is in no scan yet, only among what they left.
  const keys = [...Object.keys(before), ...Object.keys(state.left)]
  // Leaves what can't be read as it was: a file, or a folder with all that was in it.
  const passOver = (path, error) => {
    note(`passed over ${path}: ${error.message}`)
    for (const key of keys) if (`${key}/`.startsWith(`${path}/`)) keep(key)
  }
  // A change's artifacts, which `folder` has: each as it is now, with what of it is news to the session, if it isn't as
  // the last scan had it.
  const compare = (change, folder, unread) =>
    artifacts(folder, unread).flatMap((file) => {
      const key = `${change}/${file}`
      const now = look(
        folder,
        file,
        state.left[key]?.[session]?.at(-1) ?? before[key],
        unread
      )
      if (!now) return []
      const isEdited = edits(file, before[key], now).length > 0
      return [
        {
          file,
          key,
          now,
          isEdited,
          news: isEdited ? edits(file, known(key) ?? before[key], now) : [],
        },
      ]
    })
  const active = folders(changesDir).filter((name) => name !== 'archive')
  // The change that the command makes, the one it names last if it makes some. One that is committed came with a merge,
  // unless the command commits as well.
  const isNew = (change) =>
    !older.includes(change) && (COMMIT.test(command) || !isCommitted(change))
  const made =
    state.files && emit && MAKING.test(command)
      ? active
          .filter((change) => mentions(change) && isNew(change))
          .sort((a, b) => command.lastIndexOf(a) - command.lastIndexOf(b))
          .pop()
      : undefined
  // The session's own change comes first, before an edit that the call names in another one takes it there.
  const mine = state.changes[session]
  // While the turn's skill has yet to make a change, an edit of an older one is on the way.
  const passed =
    (state.turns[session]?.doing === 'propose' && state.pending[session]?.older)
    || []
  const rank = (change) => [made, mine].indexOf(change)
  let isMineEdited = false
  const there = new Set()
  for (const change of active.sort((a, b) => rank(b) - rank(a))) {
    const unread = (path, error) => {
      there.add(change)
      passOver(path, error)
    }
    const found = compare(change, change, unread)
    if (found.length > 0) there.add(change)
    for (const { key, now } of found) files[key] = now
    if (!state.files) continue
    const edited = found
      .filter(({ isEdited }) => isEdited)
      .map((each) => ({
        ...each,
        isNamed:
          Boolean(emit) && each.news.length > 0 && names(change, each.file),
      }))
    const isEditedByCall = edited.some(({ isNamed }) => isNamed)
    if (change === made) take(state, session, { change, phase: 'propose' })
    // A command that also makes a change, or edits the session's own, doesn't take the session to this one.
    else if (
      isEditedByCall
      && !made
      && !isMineEdited
      && !passed.includes(change)
    )
      take(state, session, { change })
    // What else the run finds in a change that the call has just taken it to, as what Git brought, is none of its work.
    const isHere = change === mine || change === made
    for (const { key, now, news, isNamed } of edited) {
      const whose = claim(state, session, {
        change,
        isNews: news.length > 0,
        isNamed,
        isHere,
      })
      if (whose === 'open' || (whose === 'own' && !emit)) keep(key)
      else if (whose === 'own') for (const event of news) emit(event, change)
      if (whose === 'open') leave(change, key, now)
      // A Write or an Edit made none of the edits that it doesn't name.
      if (whose === 'own' && change === mine && (isNamed || command))
        isMineEdited = true
    }
  }
  const gone = new Set(scanned(state))
  for (const change of there) gone.delete(change)
  for (const change of gone) {
    // Its folder in the archive has its name, after a date unless the name starts with one itself.
    const archived = folders(join(changesDir, 'archive'))
      .filter(
        (name) =>
          name === change || name.replace(/^\d{4}-\d{2}-\d{2}-/, '') === change
      )
      .sort()
      .pop()
    const workers = Object.keys(state.changes).filter(
      (id) => state.changes[id] === change
    )
    const isNews = known(change)?.sig !== archived
    const isNamed = archives(state, session, change)
    const whose = archived && claim(state, session, { change, isNews, isNamed })
    // An archive that another run may log stays to be found, and one that is away stays as it was for its sessions.
    if (
      archived
        ? whose === 'open' || (whose === 'own' && !emit)
        : workers.length > 0
    ) {
      for (const key of [change, ...keys])
        if (key.split('/')[0] === change) keep(key)
      if (whose === 'open') leave(change, change, { sig: archived })
      continue
    }
    const folder = `archive/${archived}`
    const isLogged = whose === 'own' && !isCommitted(folder)
    if (isLogged) {
      // The archive ends the change's log, so these can't wait for a later line: a phase of the turn, and the last
      // edits.
      typedPhase(state, session, folder)
      heldPhase(state, session, folder)
      for (const { file, news } of compare(change, folder, passOver)) {
        const isNamed = news.length > 0 && !isBrought(change, file, folder)
        if (
          claim(state, session, { change, isNews: news.length > 0, isNamed })
          !== 'own'
        )
          continue
        for (const event of news) emit(event, folder)
      }
      emit({ e: 'archived', as: archived }, folder)
    } else if (whose === 'own' && !isOnTheWay(state, session, change)) {
      // It takes no line any more, so what the session did for it since the last one counts nowhere.
      state.spent[session] = { offset: transcriptSize(), at: clock.getTime() }
    }
    for (const id of workers) {
      const back = state.turns[id]?.back
      if (isActive(back)) state.changes[id] = back
      else delete state.changes[id]
    }
    // A turn with no change to go on with, nor an idea that it was at before, gets no stop after this.
    for (const id of whose === 'own' ? [...workers, session] : workers) {
      const turn = state.turns[id]
      if (turn)
        turn.closed = !isActive(state.changes[id]) && !hasWorked(turn, '')
    }
  }
  state.files = files
  state.left = left
}

/**
 * An artifact as a scan compares it: that of the last look, unread, if its file is the same since. Undefined if it
 * can't be read, which `unread` is told.
 */
function look(change, file, last, unread) {
  const path = join(changesDir, change, file)
  let sig
  let text
  try {
    const info = statSync(path)
    sig = `${info.mtimeMs}:${info.size}`
    if (last?.sig === sig)
      return { sig, hash: last.hash, ticks: last.ticks ?? [] }
    text = readFileSync(path, 'utf8')
  } catch (error) {
    return unread(`${change}/${file}`, error)
  }
  if (file !== 'tasks.md') return { sig, hash: hash(text), ticks: [] }
  // Ticking a task edits tasks.md only in its boxes: that is a task event, not an artifact edit.
  const ticks = [...text.matchAll(TASK)]
    .filter((match) => match[1] !== ' ')
    .map((match) => match[2])
  return { sig, hash: hash(text.replace(/^(\s*- )\[[xX]\]/gm, '$1[ ]')), ticks }
}

/** What was done to an artifact between two looks at it, as events. */
function edits(file, old, now) {
  if (!old) return [{ e: 'artifact', file, op: 'created' }]
  const ticks = old.ticks ?? []
  return [
    ...(old.hash === now.hash ? [] : [{ e: 'artifact', file, op: 'edited' }]),
    ...now.ticks
      .filter((id) => !ticks.includes(id))
      .map((id) => ({ e: 'task', id, done: true })),
    ...ticks
      .filter((id) => !now.ticks.includes(id))
      .map((id) => ({ e: 'task', id, done: false })),
  ]
}

/**
 * Whose an edit or an archive is that the session's scan found in a change: its `own` if it is news to it and its call
 * names it, or if it is in a change where the session is at work (`isHere`), the one it works on unless given, and no
 * other one under way works on that. Else it is `open` while another call may have made it, one of a session under way
 * or one of its own that still runs. With none there, no session did.
 */
function claim(
  state,
  session,
  { change, isNews, isNamed, isHere = state.changes[session] === change }
) {
  const others = Object.keys(state.seen).filter((id) => id !== session)
  const isAlone = isHere && !others.some((id) => state.changes[id] === change)
  if (isNews && (isNamed || isAlone)) return 'own'
  return others.length > 0 || !isOver ? 'open' : undefined
}

/**
 * Whether this run's call names a change's file, a Write or an Edit by its path, or a command by its change's folder:
 * in full, from openspec/changes/, or by being there. The bare name isn't enough: a branch is often named after its
 * change, so a merge would name what it brings. Nor is the path of a file that Git brought with the command.
 */
function names(change, file) {
  const slashed = (path) => String(path ?? '').replaceAll('\\', '/')
  const path = input.tool_input?.file_path
  if (path) return slashed(path).endsWith(`/openspec/changes/${change}/${file}`)
  // A session in the change's folder does nothing there without a command.
  if (!command) return false
  // The folder that the session is in once its command has run.
  const folder = `${slashed(input.cwd)}/`
  const isInChanges =
    folder.endsWith('/openspec/changes/')
    || /\bopenspec\/changes\/?(?![\w./$*{-])/.test(command)
  const isNamed =
    folder.includes(`/openspec/changes/${change}/`)
    || mentions(change, 'changes/')
    || (isInChanges && mentions(change, String.raw`(?:^|[\s"'=(])(?:\./)?`))
  return isNamed && !isBrought(change, file)
}

/**
 * Whether this run's command made the archive of a change: it says so and has the change's name, as in a loop over
 * some, or it names none that is in the archive and its turn is in an archive phase, as in a loop over what it finds.
 */
function archives(state, session, change) {
  if (!/\barchive\b/.test(command)) return false
  const isOfNamed = folders(join(changesDir, 'archive')).some((name) =>
    mentions(nameOf(`archive/${name}`))
  )
  return isOfNamed
    ? mentions(change)
    : phaseOfTurn(state, session) === 'archive'
}

/**
 * Whether this run's command has `text`, such as a change's name, after `before`, a pattern: unless given, no part of a
 * longer name, but maybe a date, as in the name of an archive's folder.
 */
function mentions(
  text,
  before = String.raw`(?:^|[^\w-])(?:\d{4}-\d{2}-\d{2}-)?`
) {
  // What follows tells a name from a longer one that starts the same.
  return new RegExp(
    `${before}${text.replace(/[^\w-]/g, String.raw`\$&`)}(?![\\w-])`
  ).test(command)
}

/**
 * Whether Git brought an artifact with this run's command, as with a merge and a look at it in one: the command calls
 * Git, and the artifact, which is in `folder` now, is as Git's last commit has it. Where the command makes a commit, it
 * is the command's own unless the last commit that changed it was made before the command began.
 */
function isBrought(change, file, folder = change) {
  if (!GIT.test(command)) return false
  const path = `${change}/${file}`
  // Git fails for a file that isn't as in its last commit, and for one that isn't in there.
  if (
    git(
      'diff',
      '--quiet',
      '--no-ext-diff',
      `HEAD:./${path}`,
      `${folder}/${file}`
    ) === undefined
  )
    return false
  // Git gives a commit's time in whole seconds, and where the machine is busy, the call began up to half a second
  // sooner.
  return (
    !COMMIT.test(command)
    || Number(git('log', '-1', '--format=%ct', '--', path)) * 1000
      < began - 1500
  )
}

/**
 * Whether Git's last commit has a change's folder. Where Git can't tell, it doesn't: without Git or a repository,
 * before the first commit, for a folder that Git ignores, or after a second without an answer.
 */
function isCommitted(folder) {
  return git('cat-file', '-e', `HEAD:./${folder}`) !== undefined
}

/** What Git prints in the changes' folder: undefined where it fails, or after a second without an answer. */
function git(...args) {
  try {
    const stdio = ['ignore', 'pipe', 'ignore']
    return execFileSync('git', args, {
      cwd: changesDir,
      encoding: 'utf8',
      stdio,
      timeout: 1000,
    })
  } catch {
    return undefined
  }
}

/**
 * The artifact files in a change's folder: proposal, design, tasks and the specs' markdown. `unread` is told of a
 * folder that can't be read.
 */
function artifacts(change, unread) {
  const list = (path) => {
    try {
      return readdirSync(join(changesDir, path), { withFileTypes: true })
    } catch (error) {
      unread(path, error)
      return []
    }
  }
  const top = list(change).map((entry) => entry.name)
  const found = ['proposal.md', 'design.md', 'tasks.md'].filter((file) =>
    top.includes(file)
  )
  const walk = (sub) => {
    for (const entry of list(`${change}/${sub}`)) {
      const path = `${sub}/${entry.name}`
      if (entry.isDirectory()) walk(path)
      else if (entry.isFile() && entry.name.endsWith('.md')) found.push(path)
    }
  }
  if (top.includes('specs')) walk('specs')
  return found
}

/**
 * Has the run append an event to the given change's log, else that of the change its session works on, with what the
 * session spent since its previous line. With neither change, it goes to pending only for a session that started an
 * OpenSpec phase; others' events aren't kept, and an archive phase waits with its turn for its change. A turn's
 * prompt is written with its first kept event in each log, so a turn that turns into OpenSpec work keeps its start.
 * An event on the way counts nothing: its time stays with the change that the turn works on. Returns whether the event
 * is kept.
 */
function write(state, event, change) {
  const target = change ?? state.changes[event.s]
  const kept = target && existsSync(join(changesDir, target))
  const turn = state.turns[event.s]
  // Pending is for a change that is still to be made. An archive's is there already, yet to be named or archived.
  if (!kept && event.phase === 'archive') {
    if (turn) turn.held ??= event
    return false
  }
  if (!kept && event.e === 'phase') {
    // A change that is away is none to wait for.
    delete state.changes[event.s]
    // None of the changes that were there before is the one that a skill makes. That stays noted while the session
    // explores, but not once it starts a skill for an existing change.
    const noted =
      event.skill === 'openspec-explore'
        ? state.pending[event.s]?.older
        : undefined
    state.pending[event.s] = {
      skill: event.skill,
      older: MAKES.has(event.skill) ? older : noted,
    }
  }
  const waiting = state.pending[event.s]
  if (!kept && !waiting) return false
  if (waiting) waiting.at = clock.getTime()
  const log = kept
    ? join(changesDir, target, 'timing.jsonl')
    : join(stateDir, 'pending.jsonl')
  const isAside = kept && isOnTheWay(state, event.s, target)
  if (turn) {
    // The logs that have the turn's prompt, by their change's name: '' is pending. An earlier version noted only that
    // one has it.
    const name = kept ? nameOf(target) : ''
    turn.logs ??= turn.logged ? [name] : []
    if (!turn.logs.includes(name)) {
      turn.logs.push(name)
      if (isAside) append(log, { t: event.t, s: event.s, e: 'prompt', ms: 0 })
      else if (event.e !== 'prompt') append(log, promptFor(state, event))
    }
    if (event.e !== 'prompt' && !hasWorked(turn, name))
      turn.did = [...(turn.did ?? []), name]
  } else if (kept) {
    // As of a turn that goes on after its stop, for another hook, or of an agent that works on in the background.
    const prompt = `${JSON.stringify(promptFor(state, event))}\n`
    appends.push(() => {
      if (
        !existsSync(log)
        || !readFileSync(log, 'utf8').includes('"e":"prompt"')
      )
        appendFileSync(log, prompt)
    })
  }
  append(log, isAside ? { ...event, ms: 0 } : withAmounts(state, event))
  if (turn) Object.assign(turn, { logged: true, closed: false })
  return true
}

/**
 * The prompt ahead of `event`, a turn's first line in a log: the turn's own if no log has it yet. Else it counts
 * nothing, and starts where the event's time does. The cursor may still stand where an earlier turn ended.
 */
function promptFor(state, event) {
  const turn = state.turns[event.s]
  const prompt = { t: turn?.start ?? event.t, s: event.s, e: 'prompt' }
  if (turn && !turn.logged) return withAmounts(state, prompt)
  const { at, ahead = at } = state.spent[event.s] ?? { at: Date.parse(event.t) }
  const from = Math.min(
    Math.max(turn ? Date.parse(turn.start) : 0, at, ahead),
    Date.parse(event.t)
  )
  return { ...prompt, t: new Date(from).toISOString(), ms: 0 }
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
    state.spent[event.s]
    ?? (turn && !turn.logged
      ? { offset: turn.size ?? 0, at: Date.parse(turn.start) }
      : undefined)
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
      note(`no amounts on a line of session ${event.s}: ${result.reason}`)
    }
    return event
  }
  state.spent[event.s] = result.cursor
  return {
    ...event,
    ms: result.ms,
    ...(result.use.length > 0 ? { use: result.use } : {}),
  }
}

/** What the event's session spent from `cursor` up to the event: { reason } when the hook can't tell. */
function reading(cursor, event, turn) {
  // Two runs that read one cursor would each count the same stretch.
  if (!locked) return { reason: "the hook didn't get its lock within 2 s" }
  if (!cursor)
    return {
      reason: 'it has no cursor yet in a turn that was already under way',
    }
  // Not so the stop of a turn that ended before this one without any.
  const isNow = event.t === clock.toISOString()
  const isStop = isNow && event.e === 'stop'
  return spent(input.transcript_path, cursor, {
    until: Date.parse(event.t),
    stoppedAt:
      isStop && input.hook_event_name === 'Stop' ? clock.getTime() : undefined,
    // A line a tool call writes now: that call's request may not be in the transcript yet.
    call: turn && isNow ? input.tool_use_id : undefined,
    cancelled: isStop && cancelled,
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
      if (
        Date.now() - statSync(lock, { throwIfNoEntry: false })?.mtimeMs
        > 5000
      )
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
