// Claude Code hook (see .claude/settings.json): records where the agent's time goes on an OpenSpec
// change, for `npm run timing`. Each event is a line in openspec/changes/<name>/timing.jsonl, which the
// archive moves along with the change:
//   prompt    a turn starts                    stop      a turn ends
//   phase     /openspec-<skill> or a Skill call: explore, propose, apply, verify or archive
//   artifact  proposal.md, design.md, tasks.md or a spec created or edited (ticks aside)
//   task      a task in tasks.md ticked (done: true) or unticked
//   archived  the change moved to openspec/changes/archive/
// Turn events go to the change last worked on in this worktree. Until there is one, as while exploring
// before a change exists, a session's events wait in .orca/openspec-timing/pending.jsonl once it starts an
// OpenSpec phase, and move into the first change worked on; turns of other sessions aren't kept. The hook
// never blocks Claude: it prints nothing and logs its own errors to errors.log there.
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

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

const input = JSON.parse(readFileSync(0, 'utf8'))
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd
const changesDir = join(root, 'openspec', 'changes')
const stateDir = join(root, '.orca', 'openspec-timing')

if (existsSync(changesDir)) {
  try {
    mkdirSync(stateDir, { recursive: true })
    withLock(run)
  } catch (error) {
    appendFileSync(join(stateDir, 'errors.log'), `${new Date().toISOString()} ${error?.stack ?? error}\n`)
  }
}

function run() {
  const statePath = join(stateDir, 'state.json')
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { files: undefined, turns: {} }
  const session = String(input.session_id ?? '').slice(0, 8)
  const t = new Date().toISOString()
  const emit = (event, change) => write(state, { t, s: session, ...event }, change)
  if (state.files === undefined) scan(state, emit)

  switch (input.hook_event_name) {
    case 'UserPromptSubmit': {
      if (state.current?.startsWith('archive/')) state.current = undefined
      const phase = phaseOf(COMMAND.exec(input.prompt ?? '') ?? /^\s*\/([\w:-]+)(?:\s+(\S+))?/.exec(input.prompt ?? ''))
      state.turns[session] = { start: t, phase: Boolean(phase) }
      if (phase?.change) state.current = phase.change
      emit({ e: 'prompt' })
      if (phase) emit({ e: 'phase', phase: phase.phase, skill: phase.skill })
      break
    }
    case 'PreToolUse': {
      const phase =
        input.tool_name === 'Skill' ? phaseOf([undefined, input.tool_input?.skill, input.tool_input?.args]) : undefined
      if (phase?.change) state.current = phase.change
      if (phase) emit({ e: 'phase', phase: phase.phase, skill: phase.skill })
      break
    }
    case 'PostToolUse':
      scan(state, emit)
      break
    case 'Stop': {
      scan(state, emit)
      const turn = state.turns[session]
      // A typed /openspec-<skill> may reach UserPromptSubmit already expanded; the transcript has it.
      const phase = turn && !turn.phase && phaseOf(lastCommand(input.transcript_path))
      if (phase) write(state, { t: turn.start, s: session, e: 'phase', phase: phase.phase, skill: phase.skill })
      emit({ e: 'stop' })
      delete state.turns[session]
      break
    }
  }
  writeFileSync(statePath, `${JSON.stringify(state)}\n`)
}

/** The phase a skill starts, with the change its arguments name first, if that change exists. */
function phaseOf(match) {
  const skill = match?.[1]?.split(':').pop()
  const phase = PHASES[skill]
  if (!phase) return undefined
  const name = /^\s*([a-z0-9][a-z0-9-]*)/.exec(match[2] ?? '')?.[1]
  return { phase, skill, change: name && existsSync(join(changesDir, name)) ? name : undefined }
}

/** The slash command of the transcript's last typed prompt, as a COMMAND match. */
function lastCommand(path) {
  if (!path || !existsSync(path)) return undefined
  const lines = readFileSync(path, 'utf8').trimEnd().split('\n')
  for (let n = lines.length - 1; n >= 0; n--) {
    let entry
    try {
      entry = JSON.parse(lines[n])
    } catch {
      continue
    }
    if (entry.type !== 'user' || entry.isMeta) continue
    const content = entry.message?.content
    if (Array.isArray(content) && content.some((block) => block.type === 'tool_result')) continue
    const text = typeof content === 'string' ? content : (content ?? []).map((block) => block.text ?? '').join(' ')
    return COMMAND.exec(text) ?? undefined
  }
  return undefined
}

/**
 * Compares the changes' artifacts with the last scan and emits what changed. The first scan in a worktree
 * only records what is there. A change that left openspec/changes and shows up in its archive is archived.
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
    const archived = folders(join(changesDir, 'archive'))
      .filter((name) => name.endsWith(`-${change}`))
      .sort()
      .pop()
    if (archived) emit({ e: 'archived', as: archived }, `archive/${archived}`)
    if (state.current === change) state.current = archived ? `archive/${archived}` : undefined
  }
  state.files = files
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
 * Appends an event to the given change's log, else the current change's. With neither, it goes to
 * pending only for a session that started an OpenSpec phase; others' events aren't kept. A turn's prompt
 * is written with its first kept event, so a turn that turns into OpenSpec work keeps its start.
 */
function write(state, event, change) {
  const target = change ?? state.current
  const pending = join(stateDir, 'pending.jsonl')
  const kept = target && existsSync(join(changesDir, target))
  state.pending ??= {}
  if (!kept && event.e === 'phase') state.pending[event.s] = true
  if (!kept && !state.pending[event.s]) return
  const log = kept ? join(changesDir, target, 'timing.jsonl') : pending
  if (kept && !target.startsWith('archive/')) {
    state.current = target
    if (existsSync(pending)) {
      appendFileSync(log, readFileSync(pending, 'utf8'))
      writeFileSync(pending, '')
    }
    state.pending = {}
  }
  const turn = state.turns[event.s]
  if (turn && !turn.logged && event.e !== 'prompt')
    appendFileSync(log, line({ t: turn.start, s: event.s, e: 'prompt' }))
  if (turn) turn.logged = true
  appendFileSync(log, line(event))
}

function line(event) {
  return `${JSON.stringify(event)}\n`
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

/** Runs `fn` while holding a lock folder, so hooks that run at once don't lose each other's state. */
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
    fn()
  } finally {
    if (held) rmSync(lock, { force: true, recursive: true })
  }
}
