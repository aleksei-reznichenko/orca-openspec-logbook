// Tests for the timing hook, which `npm run test:hooks` runs. Each one runs openspec-timing.mjs as Claude
// Code does, with an event as JSON on stdin, in a scratch worktree with a transcript that the test writes,
// and checks the events that the hook logs for the change.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const hookPath = fileURLToPath(new URL('openspec-timing.mjs', import.meta.url))
const scratch = mkdtempSync(join(tmpdir(), 'openspec-timing-'))
const session = 'aaaabbbb-1111-2222-3333-444455556666'
const apply = '/openspec-apply-change demo'
// The same command as the transcript records it.
const applyEntry = [
  '<command-message>openspec-apply-change</command-message>',
  '<command-name>/openspec-apply-change</command-name>',
  '<command-args>demo</command-args>',
].join('\n')

after(() => rmSync(scratch, { recursive: true, force: true }))

test('logs a turn: its prompt, the phase that a slash command starts and its stop', () => {
  const worktree = scratchWorktree('turn')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
})

test("logs no stop for a turn it didn't see start, which would stretch the turn before it", () => {
  const worktree = scratchWorktree('unseen')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('Stop')
  // A turn that no prompt started, as a task notification's may be.
  worktree.answer()
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
})

test("logs a prompt queued behind a running turn where its own turn starts, after that turn's stop", () => {
  const worktree = scratchWorktree('waits')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.hook('Stop')
  const started = worktree.typed('and this')
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Edit' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop')
  const [, , stop, prompt] = worktree.log()
  assert.equal(prompt.t, started)
  assert.ok(prompt.t > stop.t)
})

test('logs no prompt for one that the running turn takes in at a tool call', () => {
  const worktree = scratchWorktree('joins')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.add({ type: 'attachment', attachment: { type: 'queued_command', prompt: 'and this' } })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.hook('Stop')
  worktree.typed('next')
  worktree.hook('UserPromptSubmit', { prompt: 'next' })
  worktree.answer()
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop')
})

test('logs a prompt sent after an interrupted turn, for which Stop never ran, when the transcript has it', () => {
  const worktree = scratchWorktree('interrupted')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.add({
    type: 'user',
    message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] },
  })
  const sent = worktree.typed('try again')
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Edit' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
  assert.equal(worktree.log()[2].t, sent)
})

test('logs a prompt sent after a turn cancelled before any answer, once the transcript has it', () => {
  // Unlike an interrupt, such a cancel leaves no mark, and the transcript records the prompt after its hook ran.
  const worktree = scratchWorktree('cancelled')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  const sent = worktree.typed('try again')
  worktree.answer()
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
  assert.equal(worktree.log()[2].t, sent)
})

test('logs the start of a queued turn that calls no tool before another prompt is queued behind it', () => {
  const worktree = scratchWorktree('twice')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'second' })
  worktree.answer()
  worktree.hook('Stop')
  const second = worktree.typed('second')
  // Longer than the hook takes a turn that started close to a prompt for that prompt's own.
  worktree.wait(60_000)
  worktree.hook('UserPromptSubmit', { prompt: 'third' })
  worktree.answer()
  worktree.hook('Stop')
  const third = worktree.typed('third')
  worktree.answer()
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop prompt stop')
  const prompts = worktree.log().filter((event) => event.e === 'prompt')
  assert.deepEqual(
    prompts.slice(1).map((event) => event.t),
    [second, third]
  )
})

test('logs a prompt sent while a turn is open when it was sent, as before, if there is no transcript', () => {
  const worktree = scratchWorktree('untold', { transcript: false })
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
})

test("keeps a session's events pending while it explores, then moves them into the first change worked on", () => {
  const worktree = scratchWorktree('explore', { change: undefined })
  worktree.typed('<command-name>/openspec-explore</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-explore' })
  worktree.answer()
  worktree.hook('Stop')
  worktree.typed('capture it')
  worktree.hook('UserPromptSubmit', { prompt: 'capture it' })
  worktree.newChange('captured')
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Write' })
  worktree.hook('Stop')
  assert.equal(worktree.events('captured'), 'prompt phase:explore stop prompt artifact stop')
})

/**
 * A worktree in the scratch folder, with the change `change` and an empty transcript (none with
 * `transcript: false`). Its clock, the hook's included, runs ahead of the real one after `wait()`.
 */
function scratchWorktree(name, { change = 'demo', transcript = true } = {}) {
  const root = join(scratch, name)
  const changesDir = join(root, 'openspec', 'changes')
  const transcriptPath = join(root, 'transcript.jsonl')
  const errorsPath = join(root, '.orca', 'openspec-timing', 'errors.log')
  let ahead = 0
  const now = () => new Date(Date.now() + ahead).toISOString()
  const add = (entry) =>
    appendFileSync(transcriptPath, `${JSON.stringify({ sessionId: session, timestamp: now(), ...entry })}\n`)
  const newChange = (folder) => {
    mkdirSync(join(changesDir, folder), { recursive: true })
    writeFileSync(join(changesDir, folder, 'proposal.md'), '# Proposal\n')
  }
  const log = (folder = change) => {
    const path = join(changesDir, folder, 'timing.jsonl')
    if (!existsSync(path)) return []
    return readFileSync(path, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  }
  mkdirSync(changesDir, { recursive: true })
  if (change) newChange(change)
  if (transcript) writeFileSync(transcriptPath, '')
  return {
    /** Runs the hook on a Claude Code event as Claude Code does, and checks that it logged no error. */
    hook(event, fields = {}) {
      const result = spawnSync(process.execPath, [...(ahead > 0 ? ['--import', clock(ahead)] : []), hookPath], {
        input: JSON.stringify({
          session_id: session,
          transcript_path: transcriptPath,
          cwd: root,
          hook_event_name: event,
          ...fields,
        }),
        env: { ...process.env, CLAUDE_PROJECT_DIR: root },
        encoding: 'utf8',
      })
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stdout + result.stderr, '')
      assert.equal(existsSync(errorsPath) ? readFileSync(errorsPath, 'utf8') : '', '')
    },
    /** Writes an entry to the transcript, timed now unless it says when. */
    add,
    /** Writes a prompt to the transcript as Claude Code does when its turn starts, and returns its time. */
    typed(text) {
      const at = now()
      add({ type: 'user', origin: { kind: 'human' }, timestamp: at, message: { role: 'user', content: text } })
      return at
    },
    /** Writes an answer to the transcript. */
    answer() {
      add({ type: 'assistant', message: { role: 'assistant', content: [] } })
    },
    /** Moves the clock `ms` ahead, as if that much time had passed. */
    wait(ms) {
      ahead += ms
    },
    /** Adds a change, with its proposal. */
    newChange,
    /** The events logged for a change, the one the worktree started with unless named. */
    log,
    /** The events logged for a change, in order, as their names with their phase: "prompt phase:apply stop". */
    events: (folder = change) =>
      log(folder)
        .map((event) => (event.phase ? `${event.e}:${event.phase}` : event.e))
        .join(' '),
  }
}

/** A module for the hook to load first that moves its clock `ahead` ms, as `wait()` does the test's. */
function clock(ahead) {
  const code = `const Real = Date
globalThis.Date = class extends Real {
  constructor(...args) { super(...(args.length > 0 ? args : [Real.now() + ${ahead}])) }
  static now() { return Real.now() + ${ahead} }
}`
  return `data:text/javascript,${encodeURIComponent(code)}`
}
