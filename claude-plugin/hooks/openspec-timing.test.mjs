// Tests for the timing hook, which `pnpm run test:hooks` runs. Each one runs openspec-timing.mjs as Claude
// Code does, with an event as JSON on stdin, in a scratch worktree with a transcript that the test writes,
// and checks the events that the hook logs for the change and what they say the session spent.
import assert from 'node:assert/strict'
import { execFile, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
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
const applyOtherEntry = '<command-name>/openspec-apply-change</command-name>\n<command-args>other</command-args>'
const interrupt = {
  type: 'user',
  message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] },
}
// What each answer with an id records as its request's usage, and one such request as a line's `use` row.
const usage = {
  input_tokens: 10,
  output_tokens: 100,
  output_tokens_details: { thinking_tokens: 40 },
  cache_read_input_tokens: 1000,
  cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 50 },
  speed: 'standard',
}
const request = { model: 'claude-opus-5-5', effort: 'high', req: 1, in: 10, out: 100, think: 40, read: 1000, w1h: 50 }

// A project's settings that run their own copy of the hook, as the README had people set up by hand.
const ownHook = { type: 'command', command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/openspec-timing.mjs"' }
const ownHooks = { hooks: { UserPromptSubmit: [{ hooks: [ownHook] }], Stop: [{ hooks: [ownHook] }] } }

after(() => rmSync(scratch, { recursive: true, force: true }))

test('logs a turn: its prompt, the phase that a slash command starts and its stop', () => {
  const worktree = scratchWorktree('turn')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  assert.ok(worktree.log().every((event) => Number.isInteger(event.ms)))
})

test("records 0 on a turn's prompt, and the turn's time and usage on its stop", () => {
  const worktree = scratchWorktree('spent')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.started('a')
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(20_000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  const [prompt, phase, stop] = worktree.log()
  assert.deepEqual([prompt.ms, prompt.use, phase.ms, phase.use], [0, undefined, 0, undefined])
  near(stop.ms, 30_000)
  assert.deepEqual(stop.use, [{ ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 }])
})

test("counts a task's line up to the request that ticked it, or to the hook's clock when that isn't written yet", () => {
  const worktree = scratchWorktree('ticks')
  worktree.file('tasks.md', '- [ ] 1.1 One\n- [ ] 1.2 Two\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.started('a')
  worktree.file('tasks.md', '- [x] 1.1 One\n- [ ] 1.2 Two\n')
  // The call took 3 s: they go on the next line, with its result.
  worktree.wait(3000)
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  // The next answer ticks 1.2 half a minute on and goes on to another call: Claude Code writes none of it
  // before the answer is complete, so not before the tick's hook runs.
  const asked = worktree.now()
  worktree.wait(30_000)
  const ticked = worktree.now()
  worktree.started('b')
  worktree.file('tasks.md', '- [x] 1.1 One\n- [x] 1.2 Two\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'b' })
  worktree.answer({ id: 'r2', at: asked })
  worktree.answer({ id: 'r2', calls: { b: 'Edit' }, at: ticked })
  worktree.result('b')
  worktree.wait(5000)
  worktree.answer({ id: 'r2', calls: { c: 'Bash' } })
  worktree.started('c')
  worktree.result('c')
  worktree.wait(2000)
  worktree.answer({ id: 'r3' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task task stop')
  const [, , first, second, stop] = worktree.log()
  near(first.ms, 10_000)
  assert.deepEqual(first.use, [request])
  near(second.ms, 33_000)
  assert.equal(second.use, undefined, "the request's tokens go on the line that first reads it")
  near(stop.ms, 7000)
  assert.deepEqual(stop.use, [{ ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 }])
})

test("waits at a stop for the turn's last answer, which Claude Code writes a moment after it is complete", () => {
  const worktree = scratchWorktree('late')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', in: 200 })
  worktree.hook('Stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test("writes a turn's prompt with its first kept line: the prompt counts nothing of the turn, the line all of it", () => {
  const worktree = scratchWorktree('kept')
  worktree.typed('edit the proposal')
  worktree.hook('UserPromptSubmit', { prompt: 'edit the proposal' })
  assert.equal(worktree.events(), '')
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('proposal.md', '# Proposal\n\nEdited.\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  assert.equal(worktree.events(), 'prompt artifact')
  const [prompt, artifact] = worktree.log()
  assert.equal(prompt.ms, 0)
  near(artifact.ms, 10_000)
  assert.deepEqual(artifact.use, [request])
})

test("counts a call's line from its turn's start, when the transcript shows neither that start nor the request", () => {
  const worktree = scratchWorktree('unwritten')
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.wait(60_000)
  worktree.hook('UserPromptSubmit', { prompt: 'go on' })
  worktree.wait(5000)
  worktree.file('tasks.md', '- [x] 1.1 One\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt task')
  near(worktree.log().at(-1).ms, 5000)
})

test("writes a stop without amounts when the transcript's newest entry is far older than the stop", () => {
  const worktree = scratchWorktree('stale', { errors: true })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.wait(30_000)
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  const stop = worktree.log().at(-1)
  assert.deepEqual([stop.ms, stop.use], [undefined, undefined])
  assert.equal(worktree.errors().length, 1)
  assert.match(worktree.errors()[0], /its transcript's newest entry is 30 s older than the stop$/)
})

test('drops a cursor after 30 days, when its transcript is gone', () => {
  const worktree = scratchWorktree('old')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.wait(31 * 24 * 60 * 60 * 1000)
  worktree.restart()
  worktree.typed('go on')
  worktree.hook('UserPromptSubmit', { prompt: 'go on' })
  worktree.wait(5000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop')
  near(worktree.log().at(-1).ms, 5000)
})

test("logs no stop for a turn it didn't see start, which would stretch the turn before it", () => {
  const worktree = scratchWorktree('unseen')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('Stop')
  // A turn that no prompt started, as a task notification's may be.
  worktree.answer()
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
})

test("counts what a turn it didn't see start did after its last line on no later line", () => {
  const worktree = scratchWorktree('unseen-work')
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(5000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  // A turn whose prompt the hook wasn't told of ticks the task 10 s in, and works for 20 s more.
  worktree.wait(60_000)
  worktree.typed('go on')
  worktree.wait(10_000)
  worktree.answer({ id: 'r2', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(20_000)
  worktree.answer({ id: 'r3' })
  worktree.hook('Stop')
  worktree.wait(60_000)
  worktree.typed('and now this')
  worktree.hook('UserPromptSubmit', { prompt: 'and now this' })
  worktree.wait(5000)
  worktree.answer({ id: 'r4' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop task prompt stop')
  const [, , , task, prompt, stop] = worktree.log()
  near(task.ms, 10_000)
  assert.deepEqual(task.use, [request])
  assert.deepEqual([prompt.ms, prompt.use], [0, undefined])
  near(stop.ms, 5000)
  assert.deepEqual(stop.use, [request])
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
  worktree.add(interrupt)
  const sent = worktree.typed('try again')
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  worktree.answer()
  worktree.hook('PostToolUse', { tool_name: 'Edit' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
  assert.equal(worktree.log()[2].t, sent)
})

test("counts the end of an interrupted turn on the next turn's prompt, and not the wait for that prompt", () => {
  const worktree = scratchWorktree('cut')
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(20_000)
  worktree.answer({ id: 'r2' })
  worktree.add(interrupt)
  worktree.wait(60_000)
  worktree.typed('try again')
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  worktree.wait(5000)
  worktree.answer({ id: 'r3' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task prompt stop')
  const [, , task, prompt, stop] = worktree.log()
  near(task.ms, 10_000)
  near(prompt.ms, 20_000)
  assert.deepEqual(prompt.use, [request])
  near(stop.ms, 5000)
})

test("closes an interrupted turn on Interrupt, with a stop that records the turn's time", () => {
  const worktree = scratchWorktree('interrupt')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(20_000)
  worktree.answer({ id: 'r2' })
  worktree.add(interrupt)
  worktree.hook('Interrupt')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 30_000)
  assert.deepEqual(stop.use, [{ ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 }])
  // The turn is closed: a prompt sent now starts its turn at once, before the transcript has it, and a
  // Stop that came after all would write no second stop.
  worktree.hook('Stop')
  worktree.wait(60_000)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt phase:apply')
  assert.equal(worktree.log().at(-2).ms, 0)
})

test('waits at an interrupt for the answer it cut short, which Claude Code writes as its hooks start', () => {
  const worktree = scratchWorktree('cut-short')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.interrupted({ id: 'r1', in: 200 })
  worktree.hook('Interrupt')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test("waits at an interrupt for the interrupt's mark, and not for an answer", () => {
  const worktree = scratchWorktree('marked')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.started('a')
  // The person interrupts the call 5 s on. The transcript ends in an answer until the mark is written.
  worktree.wait(5000)
  worktree.interrupted({ in: 200 })
  worktree.hook('Interrupt')
  const stop = worktree.log().at(-1)
  near(stop.ms, 15_000)
  assert.deepEqual(stop.use, [request])
})

test('counts a turn cancelled while it waited for the model up to the interrupt, and on no later line', () => {
  const worktree = scratchWorktree('unanswered')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  // Such a cancel leaves no mark and nothing of the answer: the transcript still ends in the prompt.
  worktree.wait(20_000)
  worktree.hook('Interrupt')
  worktree.wait(60_000)
  worktree.typed('try again')
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  worktree.wait(5000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  worktree.result('a')
  // Cancelled again 15 s on, while the model had the call's result.
  worktree.wait(15_000)
  worktree.hook('Interrupt')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop')
  const [, , first, prompt, second] = worktree.log()
  near(first.ms, 20_000)
  assert.equal(first.use, undefined)
  assert.equal(prompt.ms, 0)
  near(second.ms, 20_000)
  assert.deepEqual(second.use, [request])
})

test('counts nothing on at an interrupt whose transcript ends in an answer and has no mark', () => {
  const worktree = scratchWorktree('unmarked')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.started('a')
  // The person interrupts the call 30 s on, and the mark isn't written by when the hook stops waiting for it.
  worktree.wait(30_000)
  const interrupted = worktree.now()
  worktree.hook('Interrupt')
  near(worktree.log().at(-1).ms, 10_000)
  // The call's 30 s go on the session's next line, which reads the mark, as where no Interrupt ran.
  worktree.add({ ...interrupt, timestamp: interrupted })
  worktree.wait(60_000)
  worktree.typed('try again')
  worktree.hook('UserPromptSubmit', { prompt: 'try again' })
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt')
  near(worktree.log().at(-1).ms, 30_000)
})

test("records 0 at a new session's first prompt, before Claude Code has written its transcript", () => {
  const worktree = scratchWorktree('fresh', { transcript: false })
  const sent = worktree.now()
  worktree.hook('UserPromptSubmit', { prompt: apply })
  assert.equal(worktree.events(), 'prompt phase:apply')
  // Claude Code creates the transcript only now, with the prompt it stamped before the hook ran.
  worktree.add({
    type: 'user',
    origin: { kind: 'human' },
    timestamp: sent,
    message: { role: 'user', content: applyEntry },
  })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  const [prompt, phase, stop] = worktree.log()
  assert.deepEqual([prompt.ms, phase.ms], [0, 0])
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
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
  const worktree = scratchWorktree('untold', { transcript: false, errors: true })
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
})

test('writes lines without amounts when there is no transcript, and says why once per turn', () => {
  const worktree = scratchWorktree('unread', { transcript: false, errors: true })
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('Stop')
  worktree.hook('UserPromptSubmit', { prompt: 'again' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt stop')
  // The lines at the first turn's start count nothing, whatever the transcript: nothing is read for them.
  const [prompt, phase, ...rest] = worktree.log()
  assert.deepEqual([prompt.ms, phase.ms], [0, 0])
  assert.ok(rest.every((event) => !('ms' in event) && !('use' in event)))
  assert.equal(worktree.errors().length, 2)
  assert.match(
    worktree.errors()[0],
    / no amounts on a line of session aaaabbbb: its transcript can't be read \(ENOENT\)$/
  )
})

test("writes a run's lines without amounts for an input of no known kind, and the next line with", () => {
  const worktree = scratchWorktree('unknown', { errors: true })
  worktree.file('tasks.md', '- [ ] 1.1 One\n- [ ] 1.2 Two\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.add({
    type: 'user',
    message: { role: 'user', content: 'An input with none of the marks the reading knows' },
  })
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n- [x] 1.2 Two\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(5000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task task stop')
  const [, , first, second, stop] = worktree.log()
  assert.deepEqual([first.ms, first.use, second.ms, second.use], [undefined, undefined, undefined, undefined])
  near(stop.ms, 5000)
  assert.deepEqual(stop.use, [request])
  assert.equal(worktree.errors().length, 1)
  assert.match(worktree.errors()[0], /its transcript has an input of no known kind, at /)
})

test('writes the first line of a turn that already has lines without amounts, when the session has no cursor', () => {
  // As on the first line this hook writes in a turn that the hook before it began.
  const worktree = scratchWorktree('uncounted', { errors: true })
  worktree.file('tasks.md', '- [ ] 1.1 One\n- [ ] 1.2 Two\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.forget()
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n- [ ] 1.2 Two\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  worktree.wait(5000)
  worktree.answer({ id: 'r2', calls: { b: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n- [x] 1.2 Two\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'b' })
  const [, , first, second] = worktree.log()
  assert.deepEqual([first.ms, first.use], [undefined, undefined])
  near(second.ms, 5000)
  assert.deepEqual(second.use, [request])
  assert.equal(worktree.errors().length, 1)
  assert.match(worktree.errors()[0], /it has no cursor yet in a turn that was already under way$/)
})

test("writes none of a run's lines when the run fails, so the next run counts their time once", () => {
  const worktree = scratchWorktree('failed', { errors: true })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  // The run fails after its first line: the proposal is edited, and design.md, read after it, can't be read.
  worktree.file('proposal.md', '# Proposal\n\nMore.\n')
  worktree.folder('design.md')
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  assert.equal(worktree.events(), 'prompt phase:apply')
  assert.match(worktree.errors()[0], /EISDIR/)
  worktree.remove('design.md')
  worktree.result('a')
  worktree.wait(5000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply artifact stop')
  const [, , artifact, stop] = worktree.log()
  near(artifact.ms + stop.ms, 15_000)
  assert.deepEqual(artifact.use, [{ ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 }])
  assert.equal(stop.use, undefined)
})

test("writes a run's lines without amounts when it got no lock, and counts their time on no later line", () => {
  const worktree = scratchWorktree('unlocked', { errors: true })
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n')
  // Another run holds the lock for longer than this one waits for it, 2 s.
  worktree.lock()
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.unlock()
  worktree.result('a')
  worktree.wait(5000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task stop')
  const [, , task, stop] = worktree.log()
  assert.deepEqual([task.ms, task.use], [undefined, undefined])
  // The stop counts from the tick's hook on: the 2 s it waited before the call's result was written, and 5 s.
  near(stop.ms, 7000)
  assert.deepEqual(stop.use, [request])
  assert.equal(worktree.errors().length, 1)
  assert.match(
    worktree.errors()[0],
    / no amounts on a line of session aaaabbbb: the hook didn't get its lock within 2 s$/
  )
})

test("keeps a session's events pending while it explores, then moves them into the first change worked on", () => {
  const worktree = scratchWorktree('explore', { change: undefined })
  worktree.typed('<command-name>/openspec-explore</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-explore' })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.typed('capture it')
  worktree.hook('UserPromptSubmit', { prompt: 'capture it' })
  worktree.newChange('captured')
  worktree.answer({ id: 'r2', calls: { a: 'Write' } })
  worktree.hook('PostToolUse', { tool_name: 'Write', tool_use_id: 'a' })
  worktree.result('a')
  worktree.answer({ id: 'r3' })
  worktree.hook('Stop')
  assert.equal(worktree.events('captured'), 'prompt phase:explore stop prompt artifact stop')
  // The lines that waited kept what they counted.
  const [prompt, , stop] = worktree.log('captured')
  assert.equal(prompt.ms, 0)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test("counts a turn that no change logged on no later line, as after a change's archive", () => {
  const worktree = scratchWorktree('archived')
  worktree.newChange('other')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  const archived = worktree.archive()
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  worktree.result('a')
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  worktree.typed('and now something else')
  worktree.hook('UserPromptSubmit', { prompt: 'and now something else' })
  worktree.wait(30_000)
  worktree.answer({ id: 'r3' })
  worktree.hook('Stop')
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
  worktree.wait(5000)
  worktree.answer({ id: 'r4' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  const [prompt, , stop] = worktree.log('other')
  assert.equal(prompt.ms, 0)
  near(stop.ms, 5000)
  assert.deepEqual(stop.use, [request])
})

test('counts an interrupted turn that no change logged on no later line either', () => {
  const worktree = scratchWorktree('dropped')
  worktree.newChange('other')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  worktree.archive()
  worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  worktree.result('a')
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  worktree.typed('and now something else')
  worktree.hook('UserPromptSubmit', { prompt: 'and now something else' })
  worktree.wait(30_000)
  worktree.answer({ id: 'r3' })
  worktree.add(interrupt)
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
  worktree.wait(5000)
  worktree.answer({ id: 'r4' })
  worktree.hook('Stop')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  const [prompt, , stop] = worktree.log('other')
  assert.equal(prompt.ms, 0)
  near(stop.ms, 5000)
  assert.deepEqual(stop.use, [request])
})

test("ends a change's log with its archive, so a commit later in the same turn leaves nothing behind", () => {
  const worktree = scratchWorktree('closed')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  const archived = worktree.bash(() => worktree.archive())
  worktree.wait(20_000)
  worktree.bash(() => worktree.commit())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  assert.equal(worktree.uncommitted(), '')
  // The log keeps what the archive itself took, up to its line.
  const last = worktree.log(archived).at(-1)
  near(last.ms, 10_000)
  assert.deepEqual(last.use, [request])
})

test("logs nothing of a turn whose prompt was sent during the archive's turn", () => {
  const worktree = scratchWorktree('closed-queued')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'commit' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.typed('commit')
  worktree.bash(() => worktree.commit())
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  assert.equal(worktree.uncommitted(), '')
})

test("logs no stop of another session's turn that ends after the archive", () => {
  const worktree = scratchWorktree('closed-other')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  const other = worktree.other('and what is this?')
  worktree.hook('UserPromptSubmit', { ...other, prompt: 'and what is this?' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.commit())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.hook('Stop', other)
  assert.equal(worktree.events(archived), 'prompt phase:apply prompt archived')
  assert.equal(worktree.uncommitted(), '')
})

for (const [how, name] of [
  ['stops', 'closed-stopped'],
  ['is cut off', 'closed-cut-off'],
])
  test(`counts the rest of an archive's turn on no later line when the turn ${how}`, () => {
    const worktree = scratchWorktree(name)
    worktree.newChange('other')
    worktree.typed(applyEntry)
    worktree.hook('UserPromptSubmit', { prompt: apply })
    worktree.bash(() => worktree.archive())
    worktree.wait(30_000)
    worktree.bash()
    if (how === 'stops') {
      worktree.answer({ id: 'r1' })
      worktree.hook('Stop')
    } else worktree.add(interrupt)
    worktree.typed(applyOtherEntry)
    worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
    worktree.wait(5000)
    worktree.answer({ id: 'r2' })
    worktree.hook('Stop')
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    const [prompt, , stop] = worktree.log('other')
    assert.equal(prompt.ms, 0)
    near(stop.ms, 5000)
    assert.deepEqual(stop.use, [request])
  })

test('goes on counting a turn on the change it applies after it archives another', () => {
  const worktree = scratchWorktree('closed-not-current')
  worktree.newChange('other')
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.wait(30_000)
  worktree.bash()
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'archived')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  near(worktree.log('other').at(-1).ms, 30_000)
})

test('goes on in the log of an archived change that is moved back, up to its next archive', () => {
  const worktree = scratchWorktree('closed-again')
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.restore())
  worktree.bash(() => worktree.file('tasks.md', '- [x] 1.1 One\n'))
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived artifact artifact task archived')
})

test('logs the phase of a command that reached the hook expanded ahead of the archive that ends the log', () => {
  const worktree = scratchWorktree('closed-expanded')
  worktree.typed('<command-name>/openspec-archive-change</command-name>\n<command-args>demo</command-args>')
  worktree.hook('UserPromptSubmit', { prompt: 'Archive a completed change in the experimental workflow.' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
})

test("logs the phase of a command that reached the hook expanded to the change it names, not to another's archive", () => {
  const worktree = scratchWorktree('closed-expanded-other')
  worktree.newChange('other')
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', { prompt: 'Implement tasks from an OpenSpec change.' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.newChange('other', '# Another proposal\n'))
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt archived')
  assert.equal(worktree.events('other'), 'artifact phase:apply stop')
})

test('logs nothing more to an archived change that an earlier version left as the current one', () => {
  const worktree = scratchWorktree('closed-earlier')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  const archived = worktree.bash(() => worktree.archive())
  worktree.stillOpen(archived)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
})

test('logs an archive phase that started before any change was worked on with the change it archives', () => {
  const worktree = scratchWorktree('archive-first')
  worktree.newChange('other')
  worktree.typed('<command-name>/openspec-archive-change</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-archive-change' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
})

test('logs an archive phase with the change that the turn archives, and not with one it edits before', () => {
  const worktree = scratchWorktree('archive-edited')
  worktree.newChange('other')
  worktree.typed('<command-name>/openspec-archive-change</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-archive-change' })
  worktree.bash(() => worktree.newChange('other', '# Another proposal\n'))
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'phase:archive archived')
  assert.equal(worktree.events('other'), 'prompt artifact stop')
})

test("logs each of two archives in a turn with its phase, the second started once the first one's log ended", () => {
  const worktree = scratchWorktree('archive-two')
  worktree.newChange('other')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.typed('archive both')
  worktree.hook('UserPromptSubmit', { prompt: 'archive both' })
  worktree.skill('openspec-archive-change')
  worktree.wait(10_000)
  const first = worktree.bash(() => worktree.archive())
  worktree.wait(5000)
  worktree.skill('openspec-archive-change')
  worktree.wait(20_000)
  const second = worktree.bash(() => worktree.archive('other'))
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(first), 'prompt phase:apply stop prompt phase:archive archived')
  assert.equal(worktree.events(second), 'phase:archive archived')
  // Each line counts from the one before it, whichever log that is in.
  near(worktree.log(first).at(-1).ms, 10_000)
  const [phase, archived] = worktree.log(second)
  near(phase.ms, 5000)
  near(archived.ms, 20_000)
})

test("keeps an archive phase out of the change that a session's explore time waits for", () => {
  const worktree = scratchWorktree('archive-idea')
  worktree.typed('<command-name>/openspec-explore</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-explore' })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.typed('<command-name>/openspec-archive-change</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-archive-change' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  worktree.typed('<command-name>/openspec-propose</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-propose' })
  worktree.bash(() => worktree.newChange('idea'))
  assert.equal(worktree.events(archived), 'phase:archive archived')
  assert.match(worktree.events('idea'), /^prompt phase:explore stop [^:]*phase:propose artifact$/)
  near(worktree.log('idea')[2].ms, 10_000)
})

test('leaves no archive phase waiting when the specs are synced after the archive', () => {
  const worktree = scratchWorktree('archive-synced')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  const archived = worktree.bash(() => worktree.archive())
  worktree.skill('openspec-sync-specs')
  worktree.bash()
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  assert.equal(worktree.has('openspec/.local/timing/pending.jsonl'), false)
})

test("takes the archive's folder for no change when a command's first word is archive", () => {
  const worktree = scratchWorktree('names-archive')
  worktree.newChange('archive/2026-12-01-earlier')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  const words = 'archive it and commit'
  worktree.typed(`<command-name>/openspec-archive-change</command-name>\n<command-args>${words}</command-args>`)
  worktree.hook('UserPromptSubmit', { prompt: `/openspec-archive-change ${words}` })
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.commit())
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply stop prompt phase:archive archived')
  assert.equal(worktree.has('openspec/changes/archive/timing.jsonl'), false)
})

test('changes nothing in an archived change whose name only ends the same as that of a dropped one', () => {
  const worktree = scratchWorktree('names-dropped', { change: 'view' })
  worktree.newChange('archive/2026-12-01-add-view')
  worktree.typed('drop view')
  worktree.hook('UserPromptSubmit', { prompt: 'drop view' })
  worktree.bash(() => worktree.remove('.'))
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.deepEqual(worktree.files('openspec/changes'), { 'archive/2026-12-01-add-view/proposal.md': '# Proposal\n' })
})

test('logs the archive of a change whose own name starts with a date, which the archive keeps as it is', () => {
  const worktree = scratchWorktree('names-dated', { change: '2026-12-01-demo' })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change 2026-12-01-demo' })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(archived, 'archive/2026-12-01-demo')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
})

test('adds nothing to an archive that a pull brings', () => {
  const worktree = scratchWorktree('committed-pulled')
  worktree.commit()
  // Someone else archives the change and commits that, on a branch here, while it is active in this checkout.
  worktree.git('checkout', '--quiet', '-b', 'elsewhere')
  const archived = worktree.archive()
  worktree.commit()
  worktree.git('checkout', '--quiet', '-')
  worktree.typed('pull')
  worktree.hook('UserPromptSubmit', { prompt: 'pull' })
  worktree.bash(() => worktree.git('pull', '--quiet', '--ff-only', '.', 'elsewhere'))
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.has(`openspec/changes/${archived}/proposal.md`), true)
  assert.equal(worktree.uncommitted(), '')
})

test('adds nothing to an archive that the person made and committed by hand', () => {
  const worktree = scratchWorktree('committed-by-hand')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  const archived = worktree.archive()
  worktree.commit()
  worktree.typed('go on')
  worktree.hook('UserPromptSubmit', { prompt: 'go on' })
  worktree.bash()
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply stop')
  assert.equal(worktree.uncommitted(), '')
})

test('adds nothing to an archive that is committed by the command that made it', () => {
  const worktree = scratchWorktree('committed-at-once')
  worktree.typed('<command-name>/openspec-archive-change</command-name>\n<command-args>demo</command-args>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-archive-change demo' })
  const archived = worktree.bash(() => worktree.archiveAndCommit())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:archive')
  assert.equal(worktree.uncommitted(), '')
})

for (const [where, name] of [
  ['outside Git', 'committed-outside'],
  ['whose .gitignore lists openspec/', 'committed-ignored'],
])
  test(`logs an archive in a project ${where}`, () => {
    const worktree = scratchWorktree(name)
    if (where !== 'outside Git') {
      worktree.ignoreChanges()
      worktree.commit()
    }
    worktree.typed(applyEntry)
    worktree.hook('UserPromptSubmit', { prompt: apply })
    const archived = worktree.bash(() => worktree.archive())
    worktree.answer({ id: 'r1' })
    worktree.hook('Stop')
    assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  })

test('logs an archive that a linked worktree has yet to commit, though another worktree has', () => {
  const main = scratchWorktree('committed-main')
  main.commit()
  const linked = scratchWorktree('committed-linked', { of: main })
  main.archiveAndCommit()
  linked.typed(applyEntry)
  linked.hook('UserPromptSubmit', { prompt: apply })
  const archived = linked.bash(() => linked.archive())
  linked.bash(() => linked.commit())
  linked.answer({ id: 'r1' })
  linked.hook('Stop')
  assert.equal(linked.events(archived), 'prompt phase:apply archived')
  assert.equal(linked.uncommitted(), '')
})

test('logs an archive, committed or not, where there is no Git to ask', () => {
  const worktree = scratchWorktree('committed-unknown', { env: { PATH: '/nowhere' } })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  const archived = worktree.bash(() => worktree.archiveAndCommit())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
})

test("logs each event once in a project whose settings run their own copy of the hook beside the plugin's", () => {
  for (const file of ['settings.json', 'settings.local.json']) {
    const worktree = scratchWorktree(`own-copy-${file}`)
    worktree.settings(ownHooks, file)
    const both = (event, fields) => {
      worktree.hook(event, fields, ['--plugin'])
      worktree.hook(event, fields)
    }
    both('UserPromptSubmit', { prompt: apply })
    // Claude Code writes the prompt to the transcript once its hooks have run: a second run takes it for the
    // start of another turn.
    worktree.typed(applyEntry)
    both('PostToolUse', { tool_name: 'Bash' })
    worktree.answer()
    both('Stop')
    assert.equal(worktree.events(), 'prompt phase:apply stop')
  }
})

test("goes on with the plugin in a log that the project's own copy wrote, once its hooks are removed", () => {
  const worktree = scratchWorktree('copy-removed')
  const turn = (args) => {
    worktree.typed(applyEntry)
    worktree.hook('UserPromptSubmit', { prompt: apply }, args)
    worktree.answer()
    worktree.hook('Stop', {}, args)
  }
  worktree.settings(ownHooks)
  turn([])
  worktree.settings({ hooks: {} })
  turn(['--plugin'])
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt phase:apply stop')
})

test("logs with the plugin where the project's settings run no copy: a permission names it, or they can't be read", () => {
  const settings = {
    permission: { permissions: { allow: ['Bash(node .claude/hooks/openspec-timing.mjs)'] } },
    unreadable: '{ "hooks": openspec-timing.mjs',
  }
  for (const [name, content] of Object.entries(settings)) {
    const worktree = scratchWorktree(`no-copy-${name}`)
    worktree.settings(content)
    worktree.typed(applyEntry)
    worktree.hook('UserPromptSubmit', { prompt: apply }, ['--plugin'])
    worktree.answer()
    worktree.hook('Stop', {}, ['--plugin'])
    assert.equal(worktree.events(), 'prompt phase:apply stop')
  }
})

test("keeps its state out of a Git repository that ignores nothing, and the change's log in it", () => {
  const worktree = scratchWorktree('git')
  worktree.git('init', '--quiet')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('Stop')
  const untracked = worktree.git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean)
  assert.ok(untracked.includes('?? openspec/changes/demo/timing.jsonl'))
  assert.deepEqual(
    untracked.filter((line) => line.includes('openspec/.local')),
    []
  )
  assert.deepEqual([worktree.has('openspec/.local/timing/state.json'), worktree.has('.orca')], [true, false])
})

test("gives a state folder made before its .gitignore, and leaves one that's there as it is", () => {
  const worktree = scratchWorktree('ignore')
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  assert.equal(worktree.ignored(), '*\n')
  worktree.ignored(null)
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  assert.equal(worktree.ignored(), '*\n')
  worktree.ignored('state.json\n')
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  assert.equal(worktree.ignored(), 'state.json\n')
})

test('moves explore time that waited for its change under an earlier version into the log of that change', () => {
  const worktree = scratchWorktree('update-explore', { change: null })
  worktree.typed('<command-name>/openspec-explore</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-explore' })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.earlier()
  worktree.typed('capture it')
  worktree.hook('UserPromptSubmit', { prompt: 'capture it' })
  worktree.newChange('captured')
  worktree.answer({ id: 'r2', calls: { a: 'Write' } })
  worktree.hook('PostToolUse', { tool_name: 'Write', tool_use_id: 'a' })
  assert.equal(worktree.events('captured'), 'prompt phase:explore stop prompt artifact')
  const stop = worktree.log('captured')[2]
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test('logs the stop of a turn that started under an earlier version, with what it spent since its last line', () => {
  const worktree = scratchWorktree('update-turn')
  worktree.file('tasks.md', '- [ ] 1.1 One\n')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Edit' } })
  worktree.file('tasks.md', '- [x] 1.1 One\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', tool_use_id: 'a' })
  worktree.result('a')
  worktree.earlier()
  worktree.wait(20_000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 20_000)
  assert.deepEqual(stop.use, [request])
})

test("leaves Orca's files in .orca/ as they are when it takes over those of an earlier version", () => {
  const worktree = scratchWorktree('update-orca')
  const others = { 'dev-tools': 'on\n' }
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.earlier(others)
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  assert.deepEqual(worktree.files('.orca'), others)
})

test('removes .orca/ when it held nothing but the files of an earlier version', () => {
  const worktree = scratchWorktree('update-alone')
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  worktree.earlier()
  worktree.hook('PostToolUse', { tool_name: 'Bash' })
  assert.deepEqual([worktree.has('openspec/.local/timing/state.json'), worktree.has('.orca')], [true, false])
})

test("logs the work where the files of an earlier version can't be moved, and leaves them as they are", () => {
  const worktree = scratchWorktree('update-stuck')
  const turn = () => {
    worktree.typed(applyEntry)
    worktree.hook('UserPromptSubmit', { prompt: apply })
    worktree.wait(10_000)
    worktree.answer({ id: worktree.now() })
    worktree.hook('Stop')
  }
  turn()
  worktree.earlier()
  const before = worktree.files('.orca')
  worktree.stuck(turn)
  assert.deepEqual(worktree.files('.orca'), before)
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt phase:apply stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test('keeps the state of an earlier version when several runs find it at once, as after calls made together', async () => {
  const worktree = scratchWorktree('update-at-once')
  const calls = { a: 'Bash', b: 'Bash', c: 'Bash', d: 'Bash', e: 'Bash', f: 'Bash' }
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1', calls })
  worktree.earlier()
  await worktree.hooksAtOnce(
    'PostToolUse',
    Object.entries(calls).map(([id, tool]) => ({ tool_name: tool, tool_use_id: id }))
  )
  for (const id of Object.keys(calls)) worktree.result(id)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  assert.equal(worktree.log().at(-1).use[0].req, 2)
  assert.equal(worktree.has('.orca'), false)
})

test('writes nothing in a project without OpenSpec', () => {
  const root = mkdtempSync(join(scratch, 'no-openspec-'))
  const input = JSON.stringify({ session_id: session, cwd: root, hook_event_name: 'UserPromptSubmit', prompt: apply })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: root }
  const result = spawnSync(process.execPath, [hookPath, '--plugin'], { input, env, encoding: 'utf8' })
  assert.deepEqual([result.status, result.stdout + result.stderr], [0, ''])
  assert.deepEqual(readdirSync(root), [])
})

/** Checks a time that the real clock stretches by the hook's own runs: `expected` ms, or up to 2 s more. */
function near(actual, expected) {
  assert.ok(actual >= expected && actual < expected + 2000, `${actual} ms is not about ${expected} ms`)
}

/**
 * A worktree in the scratch folder, with the change `change` and an empty transcript (none with
 * `transcript: false`). Its clock, the hook's included, runs ahead of the real one after `wait()`. With
 * `errors`, the hook may log to errors.log, which `errors()` gives. `env` changes the hook's environment. `of`,
 * a worktree with a commit, makes this one a linked worktree of its repository, on that commit.
 */
function scratchWorktree(name, { change = 'demo', transcript = true, errors = false, env = {}, of } = {}) {
  const root = join(scratch, name)
  // Two tests in one folder would read each other's log.
  assert.ok(!existsSync(root), `two tests use the scratch worktree "${name}"`)
  const changesDir = join(root, 'openspec', 'changes')
  const transcriptPath = join(root, 'transcript.jsonl')
  const stateDir = join(root, 'openspec', '.local', 'timing')
  const errorsPath = join(stateDir, 'errors.log')
  let ahead = 0
  let made = 0
  const now = () => new Date(Date.now() + ahead).toISOString()
  const entry = (fields) => `${JSON.stringify({ sessionId: session, timestamp: now(), ...fields })}\n`
  const add = (fields) => appendFileSync(transcriptPath, entry(fields))
  // Writes entries now, or `delay` ms from now from another process, as the hook blocks this one.
  const write = (entries, delay) => {
    const text = entries.map(entry).join('')
    if (delay === undefined) return appendFileSync(transcriptPath, text)
    const append = `require('node:fs').appendFileSync(${JSON.stringify(transcriptPath)}, ${JSON.stringify(text)})`
    spawn(process.execPath, ['-e', `setTimeout(() => ${append}, ${delay})`], { stdio: 'ignore' })
  }
  const answered = ({ id, calls = {}, at = now() }) => {
    const content = Object.entries(calls).map(([call, tool]) => ({ type: 'tool_use', id: call, name: tool, input: {} }))
    const message = { role: 'assistant', content, ...(id ? { id, model: request.model, usage } : {}) }
    return { type: 'assistant', timestamp: at, ...(id ? { effort: request.effort } : {}), message }
  }
  const newChange = (folder, proposal = '# Proposal\n') => {
    mkdirSync(join(changesDir, folder), { recursive: true })
    writeFileSync(join(changesDir, folder, 'proposal.md'), proposal)
  }
  // Runs Git without the settings of whoever runs the tests, such as one that signs each commit.
  const git = (...args) => {
    const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' }
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', env })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  // A change's folder in the archive, named as the OpenSpec CLI does: a name that starts with a date gets no other.
  const archiveOf = (name) => `archive/${/^\d{4}-\d{2}-\d{2}-/.test(name) ? name : `2026-12-19-${name}`}`
  const log = (folder = change) => {
    const path = join(changesDir, folder, 'timing.jsonl')
    if (!existsSync(path)) return []
    return readFileSync(path, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  }
  // What Claude Code gives the hook on an event.
  const given = (event, fields) => ({
    input: JSON.stringify({
      session_id: session,
      transcript_path: transcriptPath,
      cwd: root,
      hook_event_name: event,
      ...fields,
    }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root, ...env },
  })
  const logged = () => (existsSync(errorsPath) ? readFileSync(errorsPath, 'utf8').split('\n').filter(Boolean) : [])
  const commit = () => {
    if (!existsSync(join(root, '.git'))) git('init', '--quiet')
    git('add', '--all')
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '--quiet', '--message', 'Commit')
  }
  const archive = (name = change) => {
    const folder = archiveOf(name)
    mkdirSync(join(changesDir, 'archive'), { recursive: true })
    renameSync(join(changesDir, name), join(changesDir, folder))
    return folder
  }
  of?.git('worktree', 'add', '--quiet', '--detach', root)
  mkdirSync(changesDir, { recursive: true })
  if (change) newChange(change)
  if (transcript) writeFileSync(transcriptPath, '')
  const hook = (event, fields = {}, args = []) => {
    const moved = ahead > 0 ? ['--import', clock(ahead)] : []
    const result = spawnSync(process.execPath, [...moved, hookPath, ...args], {
      ...given(event, fields),
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout + result.stderr, '')
    if (!errors) assert.deepEqual(logged(), [])
  }
  // Writes the request that makes a call of `tool`, and returns the call's id.
  const call = (tool) => {
    made += 1
    const id = `call-${made}`
    write([answered({ id: `request-${made}`, calls: { [id]: tool } })])
    return id
  }
  const result = (id) =>
    add({
      type: 'user',
      message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] },
      permissionDecision: { source: 'config', decision: 'accept' },
    })
  return {
    /**
     * Runs the hook on a Claude Code event as Claude Code does, with `args` after its path, and checks that it
     * logged no error.
     */
    hook,
    /**
     * Makes a Bash call that does `work`, from the request that calls it to its result, with the hook that runs
     * after it. Returns what `work` does.
     */
    bash(work = () => undefined) {
      const id = call('Bash')
      const done = work()
      hook('PostToolUse', { tool_name: 'Bash', tool_use_id: id })
      result(id)
      return done
    },
    /** Makes a Skill call, from the request that calls it to its result, with the hook that runs before it. */
    skill(skill) {
      const id = call('Skill')
      hook('PreToolUse', { tool_name: 'Skill', tool_use_id: id, tool_input: { skill } })
      result(id)
    },
    /**
     * What the hook gets on an event of another session, whose own transcript holds the prompt `text` and its
     * answer.
     */
    other(text) {
      const path = join(root, 'other.jsonl')
      const typed = { type: 'user', origin: { kind: 'human' }, message: { role: 'user', content: text } }
      writeFileSync(path, [typed, answered({ id: 'other' })].map(entry).join(''))
      return { session_id: 'bbbbcccc-1111-2222-3333-444455556666', transcript_path: path }
    },
    /**
     * Runs the hook on an event once for each of `runs`, the runs' fields, all at once, and checks that none
     * logged an error. A run that renames a folder does so a second on, when all of them have looked for it.
     */
    async hooksAtOnce(event, runs) {
      const args = ['--import', renamesAt(Date.now() + 1000), hookPath]
      const results = runs.map((fields) => {
        const { input, env } = given(event, fields)
        return new Promise((resolve) => {
          const done = (error, stdout, stderr) => resolve([error, stdout + stderr])
          execFile(process.execPath, args, { env }, done).stdin.end(input)
        })
      })
      for (const result of await Promise.all(results)) assert.deepEqual(result, [null, ''])
      assert.deepEqual(logged(), [])
    },
    /** The lines of errors.log. */
    errors: logged,
    /** Runs Git in the worktree, and returns what it prints. */
    git,
    /** Commits everything in the worktree, which this makes a Git repository unless it is one. */
    commit,
    /** What `git status` lists under openspec/. */
    uncommitted: () => git('status', '--porcelain', '--untracked-files=all', '--', 'openspec'),
    /** Whether the worktree has a file or a folder at `path`. */
    has: (path) => existsSync(join(root, path)),
    /** The files in a folder of the worktree and in its subfolders, as { path: text }. */
    files(folder) {
      const dir = join(root, folder)
      const paths = readdirSync(dir, { recursive: true }).filter((path) => statSync(join(dir, path)).isFile())
      return Object.fromEntries(paths.map((path) => [path, readFileSync(join(dir, path), 'utf8')]))
    },
    /**
     * Puts the hook's files where an earlier version kept them, in .orca/, as if that one had run until now,
     * next to `others`, files of Orca's as { name: text }.
     */
    earlier(others = {}) {
      mkdirSync(join(root, '.orca'))
      renameSync(stateDir, join(root, '.orca', 'openspec-timing'))
      rmdirSync(dirname(stateDir))
      for (const [name, text] of Object.entries(others)) writeFileSync(join(root, '.orca', name), text)
    },
    /** Runs `fn` while nothing in .orca/ can be moved. */
    stuck(fn) {
      chmodSync(join(root, '.orca'), 0o555)
      try {
        fn()
      } finally {
        chmodSync(join(root, '.orca'), 0o755)
      }
    },
    /** The state folder's .gitignore, after writing `text` to it, or removing it with null, where given. */
    ignored(text) {
      const path = join(stateDir, '.gitignore')
      if (text === null) return rmSync(path)
      if (text !== undefined) writeFileSync(path, text)
      return readFileSync(path, 'utf8')
    },
    /** The clock's time. */
    now,
    /** Writes an entry to the transcript, timed now unless it says when. */
    add,
    /** Writes a prompt to the transcript as Claude Code does when its turn starts, and returns its time. */
    typed(text) {
      const at = now()
      add({ type: 'user', origin: { kind: 'human' }, timestamp: at, message: { role: 'user', content: text } })
      return at
    },
    /**
     * Writes an entry of an answer to the transcript, timed `at`, else now. With an `id` it is the request's,
     * which records `usage`, and makes `calls`, as { id: tool }. With `in`, another process writes it that
     * many ms from now, as Claude Code may write a turn's last answer once its Stop hooks have started.
     */
    answer({ in: delay, ...fields } = {}) {
      write([answered(fields)], delay)
    },
    /**
     * Writes the end of a turn the person interrupted: the interrupt's mark, after the answer that was being
     * made if the fields describe one, as `answer()` takes them. With `in`, another process writes them that
     * many ms from now, as Claude Code writes them once its Interrupt hooks have started.
     */
    interrupted({ in: delay, ...fields } = {}) {
      write([...(Object.keys(fields).length > 0 ? [answered(fields)] : []), interrupt], delay)
    },
    /** Writes the start of a call to the transcript. */
    started: (id) => add({ type: 'call-started', toolUseId: id }),
    /** Writes a call's result to the transcript, as approved by the settings. */
    result,
    /** Moves the clock `ms` ahead, as if that much time had passed. */
    wait(ms) {
      ahead += ms
    },
    /** Adds a change, with its proposal, or gives the one it has another. */
    newChange,
    /** Writes a file of the project's Claude Code settings: an object as JSON, a text as it is. */
    settings(content, file = 'settings.json') {
      mkdirSync(join(root, '.claude'), { recursive: true })
      writeFileSync(join(root, '.claude', file), typeof content === 'string' ? content : JSON.stringify(content))
    },
    /** Writes a file of the worktree's change. */
    file: (file, text) => writeFileSync(join(changesDir, change, file), text),
    /** Puts a folder where a file of the worktree's change goes, which the hook can't read as that file. */
    folder: (file) => mkdirSync(join(changesDir, change, file)),
    /** Removes a file or a folder of the worktree's change. */
    remove: (file) => rmSync(join(changesDir, change, file), { recursive: true }),
    /** Holds the hook's lock from now on, as a run that hasn't finished does, until `unlock()`. */
    lock() {
      const at = new Date(Date.now() + ahead)
      mkdirSync(join(stateDir, 'lock'))
      utimesSync(join(stateDir, 'lock'), at, at)
    },
    /** Lets the hook's lock go. */
    unlock: () => rmSync(join(stateDir, 'lock'), { recursive: true }),
    /** Moves a change to the archive, the worktree's unless named, and returns its folder there. */
    archive,
    /** Archives the worktree's change and commits everything, and returns its folder in the archive. */
    archiveAndCommit() {
      const folder = archive()
      commit()
      return folder
    },
    /** Has the project's .gitignore list the folder that holds its changes. */
    ignoreChanges: () => writeFileSync(join(root, '.gitignore'), 'openspec/\n'),
    /** Moves the worktree's change back from the archive. */
    restore: () => renameSync(join(changesDir, archiveOf(change)), join(changesDir, change)),
    /** Makes an archived change the current one in the hook's state, as an earlier version left it. */
    stillOpen(folder) {
      const path = join(stateDir, 'state.json')
      const state = JSON.parse(readFileSync(path, 'utf8'))
      for (const turn of Object.values(state.turns)) delete turn.closed
      writeFileSync(path, JSON.stringify({ ...state, current: folder }))
    },
    /** Empties the transcript, as a new one in its place is. */
    restart: () => writeFileSync(transcriptPath, ''),
    /** Takes the cursors out of the hook's state, as it was before the hook kept any. */
    forget() {
      const path = join(stateDir, 'state.json')
      writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), spent: undefined }))
    },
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

/** A module for the hook to load first that has it wait until `at`, in ms, before it renames anything. */
function renamesAt(at) {
  const code = `import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
const { renameSync } = fs
fs.renameSync = (...args) => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ${at} - Date.now()))
  renameSync(...args)
}
syncBuiltinESMExports()`
  return `data:text/javascript,${encodeURIComponent(code)}`
}
