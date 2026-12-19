// Tests for the timing hook, which `npm run test:hooks` runs. Each one runs openspec-timing.mjs as Claude
// Code does, with an event as JSON on stdin, in a scratch worktree with a transcript that the test writes,
// and checks the events that the hook logs for the change and what they say the session spent.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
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
  assert.equal(worktree.events(archived), 'prompt phase:apply archived stop')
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
  assert.equal(worktree.events(archived), 'prompt phase:apply archived stop')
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

/** Checks a time that the real clock stretches by the hook's own runs: `expected` ms, or up to 2 s more. */
function near(actual, expected) {
  assert.ok(actual >= expected && actual < expected + 2000, `${actual} ms is not about ${expected} ms`)
}

/**
 * A worktree in the scratch folder, with the change `change` and an empty transcript (none with
 * `transcript: false`). Its clock, the hook's included, runs ahead of the real one after `wait()`. With
 * `errors`, the hook may log to errors.log, which `errors()` gives.
 */
function scratchWorktree(name, { change = 'demo', transcript = true, errors = false } = {}) {
  const root = join(scratch, name)
  // Two tests in one folder would read each other's log.
  assert.ok(!existsSync(root), `two tests use the scratch worktree "${name}"`)
  const changesDir = join(root, 'openspec', 'changes')
  const transcriptPath = join(root, 'transcript.jsonl')
  const stateDir = join(root, '.orca', 'openspec-timing')
  const errorsPath = join(stateDir, 'errors.log')
  let ahead = 0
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
  const logged = () => (existsSync(errorsPath) ? readFileSync(errorsPath, 'utf8').split('\n').filter(Boolean) : [])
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
      if (!errors) assert.deepEqual(logged(), [])
    },
    /** The lines of errors.log. */
    errors: logged,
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
    result: (id) =>
      add({
        type: 'user',
        message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] },
        permissionDecision: { source: 'config', decision: 'accept' },
      }),
    /** Moves the clock `ms` ahead, as if that much time had passed. */
    wait(ms) {
      ahead += ms
    },
    /** Adds a change, with its proposal. */
    newChange,
    /** Writes a file of the worktree's change. */
    file: (file, text) => writeFileSync(join(changesDir, change, file), text),
    /** Moves the worktree's change to the archive, and returns its folder there. */
    archive() {
      const folder = `archive/2026-12-19-${change}`
      mkdirSync(join(changesDir, 'archive'), { recursive: true })
      renameSync(join(changesDir, change), join(changesDir, folder))
      return folder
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
