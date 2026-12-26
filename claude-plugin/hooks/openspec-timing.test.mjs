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
const applyOtherEntry =
  '<command-name>/openspec-apply-change</command-name>\n<command-args>other</command-args>'
const interrupt = {
  type: 'user',
  message: {
    role: 'user',
    content: [{ type: 'text', text: '[Request interrupted by user]' }],
  },
}
// What each answer with an id records as its request's usage, and one such request as a line's `use` row.
const usage = {
  input_tokens: 10,
  output_tokens: 100,
  output_tokens_details: { thinking_tokens: 40 },
  cache_read_input_tokens: 1000,
  cache_creation: {
    ephemeral_5m_input_tokens: 0,
    ephemeral_1h_input_tokens: 50,
  },
  speed: 'standard',
}
const request = {
  model: 'claude-opus-5-5',
  effort: 'high',
  req: 1,
  in: 10,
  out: 100,
  think: 40,
  read: 1000,
  w1h: 50,
}

// A project's settings that run their own copy of the hook, as the README had people set up by hand.
const ownHook = {
  type: 'command',
  command: 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/openspec-timing.mjs"',
}
const ownHooks = {
  hooks: {
    UserPromptSubmit: [{ hooks: [ownHook] }],
    Stop: [{ hooks: [ownHook] }],
  },
}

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
  assert.deepEqual(
    [prompt.ms, prompt.use, phase.ms, phase.use],
    [0, undefined, 0, undefined]
  )
  near(stop.ms, 30_000)
  assert.deepEqual(stop.use, [
    { ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 },
  ])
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
  assert.equal(
    second.use,
    undefined,
    "the request's tokens go on the line that first reads it"
  )
  near(stop.ms, 7000)
  assert.deepEqual(stop.use, [
    { ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 },
  ])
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
  assert.match(
    worktree.errors()[0],
    /its transcript's newest entry is 30 s older than the stop$/
  )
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
  worktree.add({
    type: 'attachment',
    attachment: { type: 'queued_command', prompt: 'and this' },
  })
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
  worktree.wait(5000)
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

// An API error may end a turn, or the person closes the terminal: neither Stop nor Interrupt runs then.
for (const [skill, folder, calls] of [
  ['apply-change other', 'other', true],
  ['apply-change other', 'other', false],
  ['propose another idea', 'idea', true],
])
  test(`counts the end of a turn without a stop on its change before /openspec-${skill} ${calls ? 'and' : 'without'} calls`, () => {
    const worktree = scratchWorktree(`cut-${folder}-${calls}`)
    worktree.newChange('other')
    worktree.tasks('demo')
    const began = worktree.now()
    worktree.prompt(apply)
    worktree.wait(10_000)
    worktree.bash(() => worktree.tasks('demo', '1.1'))
    worktree.wait(600_000)
    const ended = worktree.now()
    worktree.answer({ id: 'last' })
    // Claude Code stamps such an entry out of order.
    worktree.add({
      type: 'user',
      isMeta: true,
      timestamp: began,
      message: { role: 'user', content: 'A reminder' },
    })
    worktree.wait(3_600_000)
    worktree.prompt(`/openspec-${skill}`)
    worktree.wait(5000)
    if (calls)
      worktree.bash(() => worktree.newChange(folder, '# Another proposal\n'))
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply task stop')
    const stop = worktree.log('demo').at(-1)
    near(stop.ms, 600_000)
    near(Date.parse(stop.t), Date.parse(ended))
    const phase = skill.split('-')[0].split(' ')[0]
    assert.equal(
      worktree.events(folder),
      `prompt phase:${phase}${calls ? ' artifact' : ''} stop`
    )
    near(worktree.busy(folder), 5000)
  })

test('counts the end of a turn without a stop on no change, when its own is away by the next prompt', () => {
  const worktree = scratchWorktree('cut-away')
  worktree.newChange('other')
  worktree.prompt(apply)
  worktree.wait(10_000)
  worktree.answer({ id: 'last' })
  worktree.remove('')
  worktree.prompt('/openspec-apply-change other')
  worktree.wait(5000)
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  near(worktree.busy('other'), 5000)
})

test("counts the end of an archive's turn without a stop on no change, nor on the idea that waits", () => {
  const worktree = scratchWorktree('cut-archived')
  worktree.newChange('other')
  worktree.prompt('/openspec-explore an idea')
  worktree.wait(10_000)
  worktree.stop()
  worktree.prompt('/openspec-archive-change demo')
  worktree.bash(() => worktree.archive())
  worktree.wait(30_000)
  worktree.answer({ id: 'last' })
  worktree.prompt('/openspec-apply-change other')
  worktree.stop()
  assert.equal(
    worktree.events('other'),
    'prompt phase:explore stop prompt phase:apply stop'
  )
  near(worktree.busy('other'), 10_000)
})

test('dates the stop of a turn that got neither one nor an answer where that turn starts', () => {
  const worktree = scratchWorktree('cut-unanswered')
  worktree.newChange('other')
  // The transcript dates the prompt a moment before the hook runs for it.
  worktree.typed(apply)
  worktree.wait(1000)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(60_000)
  worktree.prompt('/openspec-apply-change other')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  const [prompt, , stop] = worktree.log('demo')
  assert.deepEqual([stop.t, stop.ms], [prompt.t, 0])
})

test('counts the end of an exploring turn without a stop on what waits, not on the change that is archived next', () => {
  const worktree = scratchWorktree('cut-explored')
  worktree.prompt('/openspec-explore another idea')
  worktree.wait(10_000)
  worktree.bash()
  worktree.wait(600_000)
  worktree.answer({ id: 'last' })
  worktree.wait(3_600_000)
  worktree.prompt('/openspec-archive-change demo')
  worktree.wait(5000)
  worktree.bash(undefined, 'openspec status --change demo')
  const archived = worktree.bash(() => worktree.archive())
  worktree.stop()
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  near(worktree.busy(archived), 5000)
  worktree.prompt('/openspec-propose')
  worktree.bash(() => worktree.newChange('idea'))
  worktree.stop()
  assert.equal(
    worktree.events('idea'),
    'prompt phase:explore stop prompt phase:propose artifact stop'
  )
  near(worktree.busy('idea'), 610_000)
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
  assert.deepEqual(stop.use, [
    { ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 },
  ])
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
  worktree.wait(5000)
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
  assert.equal(
    worktree.events(),
    'prompt phase:apply stop prompt stop prompt stop'
  )
  const prompts = worktree.log().filter((event) => event.e === 'prompt')
  assert.deepEqual(
    prompts.slice(1).map((event) => event.t),
    [second, third]
  )
})

test('logs a prompt sent while a turn is open when it was sent, as before, if there is no transcript', () => {
  const worktree = scratchWorktree('untold', {
    transcript: false,
    errors: true,
  })
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply prompt stop')
})

test('writes lines without amounts when there is no transcript, and says why once per turn', () => {
  const worktree = scratchWorktree('unread', {
    transcript: false,
    errors: true,
  })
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
    message: {
      role: 'user',
      content: 'An input with none of the marks the reading knows',
    },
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
  assert.deepEqual(
    [first.ms, first.use, second.ms, second.use],
    [undefined, undefined, undefined, undefined]
  )
  near(stop.ms, 5000)
  assert.deepEqual(stop.use, [request])
  assert.equal(worktree.errors().length, 1)
  assert.match(
    worktree.errors()[0],
    /its transcript has an input of no known kind, at /
  )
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
  assert.match(
    worktree.errors()[0],
    /it has no cursor yet in a turn that was already under way$/
  )
})

test("writes none of a run's lines when the run fails, so the next run counts their time once", () => {
  const worktree = scratchWorktree('failed', { errors: true })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
  // The run finds an edit, and then can't save its state.
  worktree.file('proposal.md', '# Proposal\n\nMore.\n')
  worktree.unsaved(() =>
    worktree.hook('PostToolUse', { tool_name: 'Bash', tool_use_id: 'a' })
  )
  assert.equal(worktree.events(), 'prompt phase:apply')
  assert.match(worktree.errors()[0], /EACCES/)
  worktree.result('a')
  worktree.wait(5000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply artifact stop')
  const [, , artifact, stop] = worktree.log()
  near(artifact.ms + stop.ms, 15_000)
  assert.deepEqual(artifact.use, [
    { ...request, req: 2, in: 20, out: 200, think: 80, read: 2000, w1h: 100 },
  ])
  assert.equal(stop.use, undefined)
})

for (const [what, name, spoil, repair, reason] of [
  [
    'a file',
    'unread-file',
    (worktree) => {
      worktree.remove('design.md')
      worktree.folder('design.md')
    },
    (worktree) => {
      worktree.remove('design.md')
      worktree.file('design.md', '# Design\n\nEdited.\n')
    },
    /passed over demo\/design\.md: EISDIR/,
  ],
  [
    'a folder',
    'unread-folder',
    (worktree) => worktree.file('specs', 'Not a folder.\n'),
    (worktree) => {
      worktree.remove('specs')
      worktree.folder('specs')
      worktree.file('specs/spec.md', '# Spec\n')
    },
    /passed over demo\/specs: ENOTDIR/,
  ],
])
  test(`logs a turn on a change of which ${what} can't be read, and what is done there once it can`, () => {
    const worktree = scratchWorktree(name, { errors: true })
    worktree.tasks('demo')
    worktree.file('design.md', '# Design\n')
    worktree.bash()
    spoil(worktree)
    worktree.prompt(apply)
    worktree.wait(20_000)
    worktree.bash(() => worktree.tasks('demo', '1.1'))
    worktree.wait(10_000)
    worktree.bash(() => repair(worktree))
    worktree.stop()
    assert.equal(worktree.events(), 'prompt phase:apply task artifact stop')
    const [, , task, artifact] = worktree.log()
    near(task.ms, 20_000)
    near(artifact.ms, 10_000)
    // The prompt and the first call couldn't read it.
    assert.equal(worktree.errors().length, 2)
    for (const error of worktree.errors()) assert.match(error, reason)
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
  assert.equal(
    worktree.events('captured'),
    'prompt phase:explore stop prompt artifact stop'
  )
  // The lines that waited kept what they counted.
  const [prompt, , stop] = worktree.log('captured')
  assert.equal(prompt.ms, 0)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test('keeps apart what two sessions explored, each for the change that it makes', () => {
  const worktree = scratchWorktree('waits-two', { change: null })
  const other = worktree.other()
  worktree.prompt('/openspec-explore one idea')
  other.prompt('/openspec-explore another idea')
  worktree.stop()
  other.stop()
  other.prompt('capture it')
  other.bash(() => worktree.newChange('theirs'))
  other.stop()
  worktree.prompt('capture it')
  worktree.bash(() => worktree.newChange('own'))
  worktree.stop()
  assert.equal(
    worktree.bySession('theirs'),
    'B: prompt phase:explore stop prompt artifact stop'
  )
  assert.equal(
    worktree.bySession('own'),
    'A: prompt phase:explore stop prompt artifact stop'
  )
})

test('keeps what a session explored for when it is resumed, after a newer one made a change', () => {
  const worktree = scratchWorktree('waits-resumed', { change: null })
  worktree.prompt('/openspec-explore')
  worktree.wait(10_000)
  worktree.stop()
  const newer = worktree.other()
  newer.prompt('add a change')
  newer.bash(() => worktree.newChange('newer'))
  newer.stop()
  worktree.wait(24 * 60 * 60_000)
  worktree.prompt('capture it')
  worktree.bash(() => worktree.newChange('earlier'))
  worktree.stop()
  assert.equal(worktree.bySession('newer'), 'B: prompt artifact stop')
  assert.equal(
    worktree.bySession('earlier'),
    'A: prompt phase:explore stop prompt artifact stop'
  )
  near(worktree.log('earlier')[2].ms, 10_000)
})

for (const [days, name, events] of [
  [
    29,
    'waits-29-days',
    'prompt phase:explore stop prompt stop prompt artifact stop',
  ],
  [31, 'waits-31-days', 'prompt artifact stop'],
])
  test(`${days > 30 ? 'drops' : 'keeps'} what a session explored when its last line is ${days} days old`, () => {
    const worktree = scratchWorktree(name, { change: null })
    const day = 24 * 60 * 60_000
    worktree.prompt('/openspec-explore')
    worktree.stop()
    worktree.wait(20 * day)
    worktree.prompt('and what if')
    worktree.stop()
    worktree.wait(days * day)
    worktree.prompt('capture it')
    worktree.bash(() => worktree.newChange('idea'))
    worktree.stop()
    assert.equal(worktree.events('idea'), events)
    assert.equal(worktree.files('openspec/.local/timing')['pending.jsonl'], '')
  })

test('keeps nothing waiting once a session made the change it explored, so a question after its archive is lost', () => {
  const worktree = scratchWorktree('waits-no-more', { change: null })
  worktree.newChange('other')
  worktree.prompt('/openspec-explore')
  worktree.bash(() => worktree.newChange('idea'))
  worktree.bash(() => worktree.archive('idea'))
  worktree.stop()
  worktree.prompt('and what is this?')
  worktree.stop()
  worktree.prompt('/openspec-apply-change other')
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
})

test("keeps what a session explored while its change's branch wasn't checked out for that change if it goes on with it", () => {
  const worktree = scratchWorktree('waits-branch', { change: null })
  worktree.newChange('archive/2026-12-01-earlier')
  worktree.branch('demo')
  worktree.git('switch', '--quiet', 'demo')
  worktree.prompt(apply)
  worktree.stop()
  worktree.git('add', 'openspec')
  worktree.git('commit', '--quiet', '--message', 'Log')
  worktree.git('switch', '--quiet', '-')
  worktree.prompt('/openspec-explore')
  worktree.stop()
  worktree.git('switch', '--quiet', 'demo')
  worktree.prompt('go on')
  worktree.bash(() => worktree.tasks('demo', '1.1', '1.2'))
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt phase:explore stop prompt task stop'
  )
})

test('leaves what a session explored before /clear out of the change that the next one makes', () => {
  const worktree = scratchWorktree('clear-explored', { change: null })
  worktree.prompt('/openspec-explore')
  worktree.stop()
  const next = worktree.cleared()
  next.prompt('/openspec-explore')
  next.bash(() => worktree.newChange('idea'))
  next.stop()
  assert.equal(
    worktree.bySession('idea'),
    'B: prompt phase:explore artifact stop'
  )
})

test('logs a session after /clear to the change of the one before only from the turn that works on it', () => {
  const worktree = scratchWorktree('clear-applied')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.stop()
  const next = worktree.cleared()
  next.prompt('what is left to do?')
  next.bash()
  next.stop()
  next.prompt('do it')
  next.bash(() => worktree.tasks('demo', '1.1'))
  next.stop()
  assert.equal(
    worktree.bySession(),
    'A: prompt phase:apply stop B: prompt task stop'
  )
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

test('logs each of two sessions at work at once to the change that it applies', () => {
  const worktree = scratchWorktree('sessions-two')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.tasks('other')
  worktree.prompt(apply)
  other.prompt('/openspec-apply-change other')
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  other.bash(() => worktree.tasks('other', '1.1'))
  worktree.stop()
  other.stop()
  assert.equal(worktree.bySession('demo'), 'A: prompt phase:apply task stop')
  assert.equal(worktree.bySession('other'), 'B: prompt phase:apply task stop')
})

test('logs nothing of a session that answers a question while another one applies a change', () => {
  const worktree = scratchWorktree('sessions-question')
  const other = worktree.other()
  worktree.prompt(apply)
  other.prompt('and what is this?')
  other.bash()
  other.stop()
  worktree.stop()
  assert.equal(worktree.bySession(), 'A: prompt phase:apply stop')
})

test('goes on with the change that a session applies when it looks at another one', () => {
  const worktree = scratchWorktree('sessions-look')
  worktree.newChange('other')
  worktree.prompt(apply)
  worktree.bash(undefined, 'openspec status --change other --json')
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:apply stop')
  assert.equal(worktree.events('other'), '')
})

test("logs a command that names no change to the one that the session's openspec calls name next", () => {
  const worktree = scratchWorktree('sessions-unnamed')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.prompt(apply)
  other.prompt('/openspec-verify-change')
  other.bash(undefined, 'openspec list --json')
  other.bash(undefined, 'openspec status --change "other" --json')
  other.stop()
  worktree.stop()
  assert.equal(worktree.bySession('other'), 'B: prompt phase:verify stop')
  assert.equal(worktree.bySession('demo'), 'A: prompt phase:apply stop')
})

test('logs a verify that names no change to the one that the CLI, run with npx, is asked about', () => {
  const worktree = scratchWorktree('sessions-npx')
  worktree.prompt('/openspec-verify-change')
  worktree.bash(
    undefined,
    'npx @fission-ai/openspec@latest status --change demo --json'
  )
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:verify stop')
})

for (const [how, name, command] of [
  [
    'with an option before its name',
    'sessions-new-option',
    'openspec new change --schema spec-driven idea',
  ],
  [
    'with npx',
    'sessions-new-npx',
    'npx @fission-ai/openspec@2.4.1 new change idea --goal "Like demo"',
  ],
  [
    'in a loop',
    'sessions-new-loop',
    'for name in idea; do openspec new change $name; done',
  ],
])
  test(`logs a turn to the new change that its command makes ${how}`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt('/openspec-propose dark mode')
    worktree.bash(() => {
      worktree.scaffold('idea')
      // Another session's, made at the same time.
      worktree.scaffold('theirs')
    }, command)
    worktree.stop()
    assert.equal(worktree.events('idea'), 'prompt phase:propose stop')
    assert.equal(worktree.events('demo'), '')
  })

test('goes on with the change that a session applies when it searches for a command that makes another one', () => {
  const worktree = scratchWorktree('sessions-search')
  worktree.newChange('other')
  const search = () =>
    worktree.bash(undefined, 'grep -rn "openspec new change other" docs')
  // The hook's first run in the worktree, which knows no change yet.
  search()
  worktree.prompt('what is this?')
  worktree.stop()
  assert.equal(worktree.events('other'), '')
  worktree.prompt(apply)
  search()
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(worktree.events('other'), '')
})

test('goes on with its change when a session searches for a command that made one which a merge has just brought', () => {
  const worktree = scratchWorktree('sessions-search-merged')
  worktree.branch('add-view')
  worktree.prompt(apply)
  worktree.bash()
  // In a terminal, so the hook doesn't run for it.
  worktree.merge('add-view')
  worktree.bash(undefined, 'grep -rn "openspec new change add-view" docs')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(worktree.events('add-view'), '')
})

test('logs what the command that makes a change writes there with a script that names no path', () => {
  const worktree = scratchWorktree('sessions-made-script')
  worktree.prompt('/openspec-propose another idea')
  worktree.bash(() => {
    worktree.scaffold('idea')
    worktree.newChange('idea')
  }, 'openspec new change idea && node write.mjs')
  worktree.stop()
  assert.equal(worktree.events('idea'), 'prompt phase:propose artifact stop')
})

test('goes on with a change that a session makes and commits in one command', () => {
  const worktree = scratchWorktree('sessions-made-committed')
  worktree.commit()
  worktree.prompt('/openspec-propose another idea')
  worktree.bash(() => {
    worktree.scaffold('idea')
    worktree.commit()
  }, 'openspec new change idea && git add openspec && git commit --message Idea')
  worktree.stop()
  assert.equal(worktree.events('idea'), 'prompt phase:propose stop')
})

for (const phase of ['explore', 'propose'])
  test(`keeps the ${phase} phase of a new idea off an active change that its session looks at first`, () => {
    const worktree = scratchWorktree(`sessions-${phase}`)
    worktree.prompt(`/openspec-${phase}`)
    worktree.bash(undefined, 'openspec status --change demo --json')
    worktree.stop()
    worktree.prompt('a new one')
    worktree.bash(() => worktree.newChange('idea'))
    worktree.stop()
    assert.equal(
      worktree.events('idea'),
      `prompt phase:${phase} stop prompt artifact stop`
    )
    assert.equal(worktree.events('demo'), '')
  })

test('logs the turn that proposes a new change to that one, while the change of the turn before is active', () => {
  const worktree = scratchWorktree('sessions-on')
  worktree.prompt(apply)
  worktree.stop()
  worktree.prompt('/openspec-propose another idea')
  worktree.bash(() => worktree.scaffold('idea'), 'openspec new change "idea"')
  worktree.stop()
  assert.equal(worktree.events('idea'), 'prompt phase:propose stop')
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
})

for (const [what, name, command, folder, phase] of [
  [
    'applies another change',
    'sessions-queued-apply',
    '/openspec-apply-change other',
    'other',
    'apply',
  ],
  [
    'makes a new one',
    'sessions-queued-propose',
    '/openspec-propose another idea',
    'idea',
    'propose',
  ],
])
  test(`counts a turn on its change to its end when the command that waits behind it ${what}`, () => {
    const worktree = scratchWorktree(name)
    worktree.newChange('other')
    worktree.prompt(apply)
    worktree.wait(10_000)
    worktree.hook('UserPromptSubmit', { prompt: command })
    worktree.wait(20_000)
    worktree.bash()
    worktree.stop()
    worktree.typed(command)
    worktree.bash(() => worktree.newChange(folder, '# Another proposal\n'))
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
    near(worktree.log('demo').at(-1).ms, 30_000)
    assert.equal(worktree.events(folder), `prompt phase:${phase} artifact stop`)
  })

for (const [what, name, work, command] of [
  [
    'ticks a task of the one before',
    'queued-ticks',
    (worktree) => worktree.tasks('demo', '1.1'),
  ],
  [
    'makes a new one',
    'queued-makes',
    (worktree) => worktree.newChange('idea'),
    'openspec new change idea',
  ],
])
  test(`logs a command that waited on the change it names, also when the first call of its turn ${what}`, () => {
    const worktree = scratchWorktree(name)
    worktree.newChange('other')
    worktree.tasks('demo')
    worktree.prompt(apply)
    worktree.hook('UserPromptSubmit', {
      prompt: '/openspec-apply-change other',
    })
    worktree.stop()
    worktree.typed('/openspec-apply-change other')
    worktree.wait(10_000)
    worktree.bash(() => work(worktree), command)
    worktree.stop()
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    near(worktree.busy('other'), 10_000)
  })

for (const [how, name, command] of [
  [
    'by its path',
    'renamed',
    'mv openspec/changes/demo openspec/changes/better',
  ],
  [
    'from the folder of the changes',
    'renamed-there',
    'cd openspec/changes && mv demo better',
  ],
])
  test(`goes on with a session's change under the name that a command gives it ${how}`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt(apply)
    worktree.wait(10_000)
    worktree.bash(() => worktree.rename('better'), command)
    worktree.wait(20_000)
    worktree.stop()
    worktree.prompt('go on')
    worktree.stop()
    assert.equal(
      worktree.events('better'),
      'prompt phase:apply prompt artifact stop prompt stop'
    )
    near(worktree.busy('better'), 30_000)
  })

test("counts a turn on its session's change, not on what waits, when its archive phase gives the change another name", () => {
  const worktree = scratchWorktree('renamed-archiving')
  worktree.prompt('/openspec-explore another idea')
  worktree.wait(10_000)
  worktree.skill('openspec-archive-change', 'demo')
  worktree.wait(20_000)
  worktree.bash(
    () => worktree.rename('better'),
    'mv openspec/changes/demo openspec/changes/better'
  )
  worktree.wait(30_000)
  worktree.stop()
  assert.equal(
    worktree.events('better'),
    'prompt phase:archive prompt artifact stop'
  )
  near(worktree.busy('better'), 50_000)
  worktree.prompt('/openspec-propose')
  worktree.bash(() => worktree.newChange('idea'))
  near(worktree.busy('idea'), 10_000)
})

test("goes on with a session's change after a branch without it was checked out for a while", () => {
  const worktree = scratchWorktree('sessions-branch', { change: null })
  worktree.newChange('archive/2026-12-01-earlier')
  worktree.commit()
  worktree.git('switch', '--quiet', '--create', 'work')
  worktree.newChange('demo')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.bash(() => {
    worktree.git('add', 'openspec')
    worktree.git('commit', '--quiet', '--message', 'Work')
    worktree.git('switch', '--quiet', '-')
  }, 'git add openspec && git commit --message Work && git switch -')
  assert.equal(worktree.has('openspec/changes/demo'), false)
  worktree.bash()
  worktree.bash(
    () => worktree.git('switch', '--quiet', 'work'),
    'git switch work'
  )
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply task stop')
})

for (const [where, name, theirs, command] of [
  ['another change', 'edits-two', 'other'],
  ['the same change', 'edits-same', 'demo'],
  [
    'another change, and the command names none',
    'edits-unnamed',
    'other',
    'node tick.mjs 1.1',
  ],
])
  test(`logs a tick once, as its own session's, when the hook first runs for a session on ${where}`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.newChange('other')
    worktree.tasks('demo')
    worktree.prompt(apply)
    other.prompt(`/openspec-apply-change ${theirs}`)
    worktree.wait(60_000)
    worktree.bash(() => {
      worktree.tasks('demo', '1.1')
      other.bash()
      // The other session has left the tick by now, so it isn't its own either when a command of its names the file.
      if (theirs === 'other')
        other.bash(undefined, 'cat openspec/changes/demo/tasks.md')
    }, command)
    other.stop()
    worktree.stop()
    const isShared = theirs === 'demo'
    const events = isShared
      ? 'A: prompt phase:apply B: prompt phase:apply A: task B: stop A: stop'
      : undefined
    assert.equal(
      worktree.bySession('demo'),
      events ?? 'A: prompt phase:apply task stop'
    )
    assert.equal(
      worktree.bySession('other'),
      isShared ? '' : 'B: prompt phase:apply stop'
    )
    near(worktree.log('demo').find(({ e }) => e === 'task').ms, 60_000)
  })

for (const [what, name, first, operation] of [
  [
    'after a prompt that the running turn took in',
    'sessions-queued-second',
    'and this',
    'remove',
  ],
  [
    'in place of one that the person took back',
    'sessions-queued-again',
    '/openspec-apply-change third',
    'popAll',
  ],
])
  test(`logs the turn of a waiting command on the change it names, sent ${what}`, () => {
    const worktree = scratchWorktree(name)
    for (const change of ['other', 'third']) worktree.newChange(change)
    worktree.tasks('other')
    worktree.prompt('/openspec-verify-change demo')
    for (const [prompt, ...operations] of [
      [first, 'enqueue', operation],
      ['/openspec-apply-change other', 'enqueue'],
    ]) {
      worktree.hook('UserPromptSubmit', { prompt })
      worktree.queue(...operations)
    }
    worktree.stop()
    worktree.queue('dequeue')
    worktree.typed('/openspec-apply-change other')
    worktree.bash(() => worktree.tasks('other', '1.1'))
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:verify stop')
    assert.equal(worktree.events('other'), 'prompt phase:apply task stop')
    assert.equal(worktree.events('third'), '')
  })

test('logs a turn of its own for each of two prompts that wait, on the change that it is for', () => {
  const worktree = scratchWorktree('sessions-queued-two')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.wait(10_000)
  for (const prompt of ['what is this?', '/openspec-apply-change other']) {
    worktree.hook('UserPromptSubmit', { prompt })
    worktree.queue('enqueue')
  }
  worktree.stop()
  worktree.queue('dequeue')
  worktree.typed('what is this?')
  worktree.wait(20_000)
  worktree.bash(undefined, 'ls')
  worktree.stop()
  worktree.queue('dequeue')
  worktree.typed('/openspec-apply-change other')
  worktree.wait(30_000)
  worktree.bash(undefined, 'openspec status --change other')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop prompt stop')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  near(worktree.log('demo').at(-1).ms, 20_000)
  near(worktree.log('other').at(-1).ms, 30_000)
  // The queue is empty now, so the next prompt starts its own turn.
  worktree.prompt('go on')
  worktree.wait(40_000)
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt phase:apply stop prompt stop')
  near(worktree.log('other').at(-1).ms, 40_000)
})

for (const [when, name, isRun] of [
  ['the hook runs', 'sessions-queued-notice', true],
  ["the hook doesn't run", 'sessions-queued-notice-unseen', false],
])
  test(`logs the turn of a command that waits behind the turn of a task's notice, for which ${when}`, () => {
    const worktree = scratchWorktree(name)
    const notice = '<task-notification>done</task-notification>'
    worktree.newChange('other')
    worktree.prompt(apply)
    worktree.hook('UserPromptSubmit', {
      prompt: '/openspec-apply-change other',
    })
    worktree.queue('enqueue', 'enqueue')
    worktree.wait(10_000)
    worktree.stop()
    worktree.queue('dequeue')
    // The transcript dates it a moment after the hook's clock.
    if (isRun) worktree.hook('UserPromptSubmit', { prompt: notice })
    worktree.add({
      type: 'user',
      origin: { kind: 'task-notification' },
      message: { role: 'user', content: notice },
    })
    worktree.wait(20_000)
    worktree.bash(undefined, 'ls')
    worktree.stop()
    worktree.queue('dequeue')
    worktree.typed('/openspec-apply-change other')
    worktree.wait(30_000)
    worktree.bash(undefined, 'openspec status --change other')
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply stop prompt stop')
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    near(worktree.log('demo').at(-1).ms, 20_000)
    near(worktree.log('other').at(-1).ms, 30_000)
  })

test('logs the turn of a command that waits, though a notice from the turn before it was sent goes first', () => {
  const worktree = scratchWorktree('sessions-queued-leftover')
  worktree.newChange('other')
  const noticed = () => {
    const content = '<task-notification>done</task-notification>'
    worktree.queue('dequeue')
    worktree.hook('UserPromptSubmit', { prompt: content })
    worktree.add({
      type: 'user',
      origin: { kind: 'task-notification' },
      message: { role: 'user', content },
    })
  }
  worktree.prompt(apply)
  worktree.queue('enqueue', 'enqueue')
  worktree.stop()
  noticed()
  worktree.wait(5000)
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-apply-change other' })
  worktree.queue('enqueue')
  worktree.stop()
  noticed()
  worktree.wait(5000)
  worktree.stop()
  worktree.queue('dequeue')
  worktree.typed('/openspec-apply-change other')
  worktree.wait(30_000)
  worktree.bash(undefined, 'openspec status --change other')
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt stop prompt stop'
  )
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  near(worktree.busy('other'), 30_000)
})

test('logs a turn once that the transcript dates after the hook, when a prompt follows it within seconds', () => {
  const worktree = scratchWorktree('sessions-queued-soon')
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.typed(apply)
  worktree.wait(5000)
  worktree.hook('UserPromptSubmit', { prompt: 'and this' })
  worktree.queue('enqueue', 'remove')
  worktree.bash()
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:apply stop')
})

test('logs each of the prompts that wait once, as sent, where the transcript shows no turn', () => {
  const worktree = scratchWorktree('sessions-queued-unseen', { errors: true })
  worktree.hook('UserPromptSubmit', { prompt: apply })
  for (const prompt of ['and this', 'and that']) {
    worktree.hook('UserPromptSubmit', { prompt })
    worktree.queue('enqueue')
  }
  for (let calls = 0; calls < 3; calls += 1) worktree.bash()
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:apply prompt prompt stop')
})

for (const [what, name, before, waiting, events] of [
  [
    'a command',
    'edits-waiting-command',
    'what is this?',
    apply,
    'A: prompt phase:apply task stop',
  ],
  [
    'a prompt',
    'edits-waiting-prompt',
    apply,
    'go on',
    'A: prompt phase:apply stop prompt stop prompt task stop',
  ],
])
  test(`logs the first tick of the turn of ${what} that waited, when the hook first runs for another session`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.newChange('other')
    worktree.tasks('demo')
    other.prompt('/openspec-apply-change other')
    worktree.prompt(before)
    const send = () => {
      worktree.hook('UserPromptSubmit', { prompt: waiting })
      worktree.queue('enqueue')
    }
    send()
    // The person takes it back, and sends it again.
    worktree.queue('popAll')
    send()
    // The end of a background task, which the running turn takes in, and that of another, which gets a turn first.
    worktree.queue('enqueue', 'remove', 'enqueue')
    worktree.wait(5000)
    worktree.stop()
    worktree.queue('dequeue')
    worktree.add({
      type: 'user',
      origin: { kind: 'task-notification' },
      message: { role: 'user', content: 'done' },
    })
    worktree.stop()
    worktree.queue('dequeue')
    worktree.typed(waiting)
    worktree.bash(() => {
      worktree.tasks('demo', '1.1')
      other.bash()
    })
    worktree.stop()
    other.stop()
    assert.equal(worktree.bySession('demo'), events)
    assert.equal(worktree.bySession('other'), 'B: prompt phase:apply stop')
  })

for (const [what, name, prompt, queue] of [
  ['its turn took in', 'edits-taken-in', 'and this', ['enqueue', 'remove']],
  [
    'the person took back',
    'edits-taken-back',
    '/openspec-verify-change demo',
    ['enqueue', 'enqueue', 'popAll'],
  ],
])
  test(`logs a script's tick at once in a change shared with a session at rest, whose waiting prompts ${what}`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.tasks('demo')
    worktree.prompt(apply)
    // One that still waited when the session was closed, in the middle of a turn, before the person resumed it.
    other.hook('UserPromptSubmit', { prompt: 'what is this?' })
    other.typed('what is this?')
    other.hook('UserPromptSubmit', { prompt: 'and that?' })
    other.queue('enqueue')
    worktree.wait(20_000)
    // The transcript may date a prompt a moment after the hook's clock.
    other.hook('UserPromptSubmit', { prompt: apply })
    other.typed(apply)
    other.hook('UserPromptSubmit', { prompt })
    other.queue(...queue)
    other.stop()
    worktree.bash(() => worktree.tasks('demo', '1.1'), 'node tick.mjs 1.1')
    worktree.stop()
    assert.equal(
      worktree.bySession(),
      'A: prompt phase:apply B: prompt phase:apply stop A: task stop'
    )
  })

test('leaves a tick by a script on a change that two sessions share until one of them stops', () => {
  const worktree = scratchWorktree('edits-shared')
  const other = worktree.other()
  worktree.tasks('demo')
  worktree.prompt(apply)
  other.prompt(apply)
  worktree.bash(() => worktree.tasks('demo', '1.1'), 'node tick.mjs 1.1')
  other.bash()
  other.stop()
  worktree.stop()
  assert.equal(
    worktree.bySession(),
    'A: prompt phase:apply B: prompt phase:apply stop A: task stop'
  )
})

// Where the hook can't tell whose an edit is, it logs it once at most, with the time of the session it logs it for.
for (const [what, name, mine, theirs, command, look] of [
  [
    'a script in a change that two sessions share',
    'unclear-script',
    apply,
    apply,
    'node tick.mjs 1.1',
  ],
  [
    "a session's first edit in a change that another one applies",
    'unclear-first',
    'tick 1.1',
    apply,
  ],
  [
    "a file that another session's command names",
    'unclear-named',
    apply,
    '/openspec-apply-change other',
    undefined,
    'cat openspec/changes/demo/tasks.md',
  ],
])
  test(`logs a tick once, with the time of the session it is logged for, where it can't tell whose it is: ${what}`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.newChange('other')
    worktree.tasks('demo')
    worktree.prompt(mine)
    worktree.wait(60_000)
    other.prompt(theirs)
    worktree.wait(10_000)
    worktree.bash(() => {
      worktree.tasks('demo', '1.1')
      other.bash(undefined, look)
    }, command)
    worktree.stop()
    other.stop()
    const lines = [...worktree.log('other'), ...worktree.log('demo')]
    const ticks = lines.filter(({ e }) => e === 'task')
    assert.equal(ticks.length, 1)
    // What its session did before counts on the change that it worked on.
    const own = lines.filter(({ s, t }) => s === ticks[0].s && t <= ticks[0].t)
    near(
      own.reduce((sum, { ms }) => sum + ms, 0),
      ticks[0].s.startsWith('a') ? 70_000 : 10_000
    )
  })

test('logs each edit once at most when a command edits another change next to an edit by hand in the one so far', () => {
  const worktree = scratchWorktree('unclear-by-hand-next-to')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.wait(10_000)
  worktree.tasks('demo', '1.2')
  worktree.bash(() => worktree.newChange('other', '# Another proposal\n'))
  worktree.wait(20_000)
  worktree.stop()
  const count = (folder, event) =>
    worktree.log(folder).filter(({ e }) => e === event).length
  assert.ok(count('demo', 'task') <= 1)
  assert.ok(count('other', 'artifact') <= 1)
  assert.ok(count('demo', 'stop') + count('other', 'stop') > 0)
  near(worktree.busy('demo') + (worktree.busy('other') ?? 0), 30_000)
})

test("logs a tick by hand once at most when a session's next commands name its file", () => {
  const worktree = scratchWorktree('unclear-by-hand')
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.prompt(apply)
  worktree.tasks('other', '1.1')
  for (const command of ['cat', 'grep 1.1'])
    worktree.bash(undefined, `${command} openspec/changes/other/tasks.md`)
  worktree.stop()
  const ticks = [...worktree.log('demo'), ...worktree.log('other')].filter(
    ({ e }) => e === 'task'
  )
  assert.ok(ticks.length <= 1, `${ticks.length} ticks`)
})

for (const [how, name, prompt, command, sent = prompt] of [
  [
    'by their names',
    'archive-loop',
    '/openspec-bulk-archive-change',
    'for c in demo other; do openspec archive $c -y; done',
  ],
  [
    'over what it finds',
    'archive-loop-found',
    '/openspec-bulk-archive-change',
    'cd openspec/changes; for c in [a-z]*; do mv "$c" "archive/2026-12-19-$c"; done',
  ],
  [
    'by their names, asked to in plain words',
    'archive-loop-asked',
    'archive demo and other',
    'mv "$1" openspec/changes/archive/2026-12-19-demo && mv "$2" openspec/changes/archive/2026-12-19-other',
  ],
  [
    'over what it finds, for a command that reached the hook expanded',
    'archive-loop-expanded',
    '/openspec-bulk-archive-change',
    'for c in $(openspec list --json | jq -r .changes[].name); do openspec archive "$c" --yes; done',
    'Archive multiple completed changes in one go.',
  ],
])
  test(`logs the changes that one command archives ${how}, and none that the person does`, () => {
    const worktree = scratchWorktree(name)
    for (const change of ['other', 'by-hand']) worktree.newChange(change)
    worktree.typed(prompt)
    worktree.hook('UserPromptSubmit', { prompt: sent })
    const byHand = worktree.archive('by-hand')
    worktree.bash(undefined, 'openspec list')
    const [demo, other] = worktree.bash(
      () => ['demo', 'other'].map((change) => worktree.archive(change)),
      command
    )
    worktree.stop()
    for (const folder of [demo, other])
      assert.equal(worktree.log(folder).at(-1)?.e, 'archived')
    assert.equal(worktree.events(byHand), '')
  })

test('logs only the archive that the command names in an archive phase, not one of another session or by hand', () => {
  const worktree = scratchWorktree('archive-named-only')
  const other = worktree.other()
  for (const change of ['other', 'by-hand']) worktree.newChange(change)
  other.prompt('/openspec-archive-change other')
  worktree.prompt('/openspec-archive-change demo')
  const [theirs, byHand, mine] = other.bash(() => {
    const folders = [worktree.archive('other'), worktree.archive('by-hand')]
    return [
      ...folders,
      worktree.bash(() => worktree.archive(), 'openspec archive demo --yes'),
    ]
  }, 'openspec archive other --yes')
  worktree.stop()
  other.stop()
  assert.equal(worktree.bySession(mine), 'A: prompt phase:archive archived')
  assert.equal(worktree.bySession(theirs), 'B: prompt phase:archive archived')
  assert.equal(worktree.events(byHand), '')
})

test('logs no archive by hand that a call of an archive phase finds after another one found its own', () => {
  const worktree = scratchWorktree('archive-named-found')
  worktree.newChange('by-hand')
  worktree.prompt('/openspec-archive-change demo')
  const [byHand, mine] = worktree.bash(() => {
    const folders = [worktree.archive('by-hand'), worktree.archive()]
    worktree.bash(undefined, 'pnpm test')
    return folders
  }, 'openspec archive demo --yes')
  worktree.stop()
  assert.equal(worktree.events(mine), 'prompt phase:archive archived')
  assert.equal(worktree.events(byHand), '')
})

test("logs an archive once, as its own session's, when the hook first runs for a session on another change", () => {
  const worktree = scratchWorktree('edits-archive')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.prompt(apply)
  other.prompt('/openspec-apply-change other')
  const archived = worktree.bash(() => {
    const folder = worktree.archive()
    other.bash()
    other.bash(undefined, 'ls openspec/changes/demo')
    return folder
  })
  other.stop()
  worktree.stop()
  assert.equal(worktree.bySession(archived), 'A: prompt phase:apply archived')
  assert.equal(worktree.bySession('other'), 'B: prompt phase:apply stop')
})

test('logs the archive of a merged change while another session has been at work since the merge', () => {
  const worktree = scratchWorktree('edits-merge-archive')
  const other = worktree.other()
  worktree.branch('add-view')
  other.prompt(apply)
  worktree.prompt('merge the branch add-view')
  worktree.bash(() => worktree.merge('add-view'), 'git merge add-view')
  worktree.stop()
  worktree.prompt('/openspec-archive-change add-view')
  worktree.wait(60_000)
  const archived = worktree.bash(() => {
    const folder = worktree.archive('add-view')
    other.bash()
    return folder
  })
  worktree.stop()
  other.stop()
  assert.equal(worktree.bySession(archived), 'A: prompt phase:archive archived')
  near(worktree.log(archived).at(-1).ms, 60_000)
  assert.equal(worktree.bySession('demo'), 'B: prompt phase:apply stop')
})

test('logs a tick by a script in a change that two sessions share with its archive, once', () => {
  const worktree = scratchWorktree('edits-shared-archive')
  const other = worktree.other()
  worktree.tasks('demo')
  other.prompt(apply)
  worktree.prompt(apply)
  worktree.wait(20_000)
  worktree.bash(() => worktree.tasks('demo', '1.1'), 'node tick.mjs 1.1')
  assert.equal(worktree.events(), 'prompt phase:apply prompt phase:apply')
  worktree.wait(10_000)
  const archived = worktree.bash(
    () => worktree.archive('demo'),
    'openspec archive demo --yes'
  )
  worktree.stop()
  other.stop()
  assert.equal(
    worktree.bySession(archived),
    'B: prompt phase:apply A: prompt phase:apply task archived'
  )
  assert.equal(worktree.log(archived).at(-2).id, '1.1')
  near(worktree.log(archived).at(-2).ms, 30_000)
})

for (const [how, name, sent] of [
  ['named by the prompt', 'edits-archive-last', '/openspec-archive-change'],
  [
    'that reached the hook expanded',
    'edits-archive-last-expanded',
    'Archive a completed change.',
  ],
])
  test(`logs the last tick, by the command that archives, between an archive phase ${how} and the archive`, () => {
    const worktree = scratchWorktree(name)
    worktree.tasks('demo', '1.1')
    worktree.bash()
    worktree.typed('/openspec-archive-change')
    worktree.hook('UserPromptSubmit', { prompt: sent })
    worktree.wait(20_000)
    const archived = worktree.bash(() => {
      worktree.tasks('demo', '1.1', '1.2')
      return worktree.archive('demo')
    }, 'node tick.mjs 1.2 && openspec archive demo --yes')
    worktree.stop()
    assert.equal(
      worktree.events(archived),
      'prompt phase:archive task archived'
    )
    assert.equal(worktree.log(archived)[2].id, '1.2')
    near(worktree.log(archived)[2].ms, 20_000)
  })

test('logs a tick by a script once another session on the change has been gone for an hour, as if it had died', () => {
  const worktree = scratchWorktree('edits-died')
  worktree.tasks('demo')
  worktree.other().prompt(apply)
  worktree.wait(61 * 60_000)
  worktree.prompt(apply)
  worktree.bash(() => worktree.tasks('demo', '1.1'), 'node tick.mjs 1.1')
  worktree.stop()
  assert.equal(
    worktree.bySession(),
    'B: prompt phase:apply A: prompt phase:apply task stop'
  )
})

for (const [where, name, isShared] of [
  ['in a worktree of its own', 'edits-calls', false],
  ['next to another session', 'edits-calls-shared', true],
])
  test(`logs a call's tick when the hook first runs for another call of the session, ${where}`, () => {
    const worktree = scratchWorktree(name)
    if (isShared) worktree.other().prompt(apply)
    worktree.newChange('other')
    worktree.tasks('other')
    worktree.prompt('tick them')
    worktree.wait(20_000)
    worktree.bash(() => {
      worktree.tasks('other', '1.1')
      worktree.bash(undefined, 'pnpm test')
    })
    // One that ticks while the hook runs for two others, the first of them before that.
    worktree.wait(10_000)
    worktree.bash(() => {
      worktree.bash(undefined, 'pnpm test')
      worktree.tasks('other', '1.1', '1.2')
      worktree.bash(undefined, 'pnpm test')
    })
    worktree.stop()
    assert.equal(worktree.events('other'), 'prompt task task stop')
    const [, first, second] = worktree.log('other')
    assert.deepEqual([first.id, second.id], ['1.1', '1.2'])
    near(first.ms, 20_000)
    near(second.ms, 10_000)
  })

for (const type of ['subagent', 'workflow'])
  test(`logs the ticks of a call of a ${type} that goes on after its session's turn`, () => {
    const worktree = scratchWorktree(`edits-${type}`, { errors: true })
    const other = worktree.other()
    worktree.newChange('other')
    worktree.tasks('other')
    other.prompt(apply)
    worktree.prompt('have an agent tick them')
    worktree.bash(() => {
      worktree.tasks('other', '1.1')
      worktree.hook('Stop', {
        background_tasks: [{ id: 'agent', type, status: 'running' }],
      })
      worktree.tasks('other', '1.1', '1.2')
      other.stop()
    })
    assert.equal(worktree.events('other'), 'prompt task task')
    // No turn runs that the lines could count from, which errors.log says.
    assert.equal(worktree.errors().length, 1)
  })

test('starts the log of a change with a prompt that a turn makes after its stop, sent on by another hook', () => {
  const worktree = scratchWorktree('edits-after-stop')
  worktree.prompt(apply)
  worktree.wait(10_000)
  worktree.stop()
  worktree.wait(20_000)
  worktree.bash(() => {
    worktree.newChange('idea')
    worktree.tasks('idea')
  })
  worktree.bash(() => worktree.tasks('idea', '1.1'))
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(worktree.events('idea'), 'prompt artifact artifact task')
  near(worktree.busy('idea'), 20_000)
})

for (const type of ['shell', 'monitor'])
  test(`logs a script's tick at once in a change shared with a session at rest, whose ${type} runs on`, () => {
    const worktree = scratchWorktree(`edits-${type}`)
    const other = worktree.other()
    worktree.tasks('demo')
    worktree.prompt(apply)
    other.prompt(apply)
    other.hook('Stop', {
      background_tasks: [{ id: 'task', type, status: 'running' }],
    })
    worktree.bash(() => worktree.tasks('demo', '1.1'), 'node tick.mjs 1.1')
    worktree.stop()
    assert.equal(
      worktree.bySession(),
      'A: prompt phase:apply B: prompt phase:apply stop A: task stop'
    )
  })

test('logs of a merged change only what a later call does there, also when it runs next to another one', () => {
  const worktree = scratchWorktree('edits-calls-merge')
  worktree.branch('add-view')
  worktree.prompt(apply)
  worktree.bash(() => worktree.merge('add-view'), 'git merge add-view')
  worktree.bash(undefined, 'cat openspec/changes/add-view/tasks.md')
  assert.equal(worktree.events('add-view'), '')
  worktree.bash(() => {
    worktree.tasks('add-view', '1.1', '1.2')
    worktree.bash(undefined, 'pnpm test')
  })
  worktree.stop()
  assert.equal(worktree.events('add-view'), 'prompt task stop')
  assert.equal(worktree.log('add-view')[1].id, '1.1')
})

test('logs what a command wrote before it failed as its own', () => {
  const worktree = scratchWorktree('edits-failed')
  worktree.prompt('/openspec-propose dark mode')
  worktree.wait(60_000)
  const write = () => {
    worktree.newChange('idea')
    worktree.tasks('idea')
  }
  worktree.bash(write, undefined, { event: 'PostToolUseFailure' })
  worktree.stop()
  assert.equal(
    worktree.events('idea'),
    'prompt phase:propose artifact artifact stop'
  )
  near(worktree.log('idea')[2].ms, 60_000)
})

test('logs a tick by the command that first asks about the change of an apply that names none', () => {
  const worktree = scratchWorktree('edits-asked')
  worktree.tasks('demo')
  worktree.prompt('/openspec-apply-change')
  const command =
    'openspec status --change demo; node tick.mjs openspec/changes/demo/tasks.md 1.1'
  worktree.bash(() => worktree.tasks('demo', '1.1'), command)
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:apply task stop')
})

test("logs an edit as a command's own by its path or its change's folder, not by a branch or a longer name", () => {
  const worktree = scratchWorktree('edits-named')
  const commands = {
    file: 'node edit.mjs "openspec/changes/file/proposal.md"',
    folder: 'cd openspec/changes/folder && node edit.mjs',
    'support-c++': 'node edit.mjs openspec/changes/support-c++/proposal.md',
    'from-above':
      'cd openspec/changes/ && node edit.mjs from-above/proposal.md',
    branch: 'git merge branch',
    longer: 'node edit.mjs openspec/changes/longer-name/proposal.md',
    other: 'node edit.mjs openspec/changes/file/proposal.md other/proposal.md',
  }
  for (const folder of Object.keys(commands)) worktree.newChange(folder)
  worktree.prompt(apply)
  for (const [folder, command] of Object.entries(commands))
    worktree.bash(
      () => worktree.newChange(folder, '# Another proposal\n'),
      command
    )
  const logged = Object.keys(commands).filter(
    (folder) => worktree.events(folder) !== ''
  )
  assert.deepEqual(logged, ['file', 'folder', 'support-c++', 'from-above'])
})

for (const [folder, path] of [
  ['openspec/changes/other', 'tasks.md'],
  ['openspec/changes/other/specs', '../tasks.md'],
  ['openspec/changes', 'other/tasks.md'],
])
  test(`logs a tick as a command's own that ran in ${folder}`, () => {
    const worktree = scratchWorktree(`edits-from-${folder.split('/').at(-1)}`)
    worktree.newChange('other')
    worktree.tasks('other')
    worktree.prompt('tick it')
    worktree.bash(undefined, `cd ${folder}`, { folder })
    worktree.wait(20_000)
    worktree.bash(
      () => worktree.tasks('other', '1.1'),
      `node tick.mjs ${path} 1.1`,
      { folder }
    )
    worktree.stop()
    assert.equal(worktree.events('other'), 'prompt task stop')
    near(worktree.log('other')[1].ms, 20_000)
  })

// The hook looks at the changes in their names' order, but for the session's own.
for (const other of ['another', 'other'])
  test(`logs a script's tick on the session's change next to an edit of ${other}, and stays on the first`, () => {
    const worktree = scratchWorktree(`edits-next-to-${other}`)
    worktree.newChange(other)
    worktree.tasks('demo')
    worktree.prompt(apply)
    worktree.wait(20_000)
    worktree.bash(() => {
      worktree.tasks('demo', '1.1')
      worktree.newChange(other, '# Another proposal\n')
    }, `node tick.mjs 1.1 && node edit.mjs openspec/changes/${other}/proposal.md`)
    worktree.wait(10_000)
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply task stop')
    near(worktree.log('demo')[2].ms, 20_000)
    near(worktree.log('demo')[3].ms, 10_000)
    assert.equal(worktree.events(other), 'prompt artifact')
  })

test("keeps what waits for a new change out of one that is edited next to the session's own", () => {
  const worktree = scratchWorktree('edits-next-to-waiting')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt('/openspec-explore another idea')
  worktree.stop()
  // An archive takes nothing that waits along, and here asks the person something first.
  worktree.prompt('/openspec-archive-change demo')
  worktree.stop()
  worktree.prompt('tick the last task')
  worktree.bash(() => {
    worktree.tasks('demo', '1.1')
    worktree.newChange('other', '# Another proposal\n')
  }, 'node tick.mjs 1.1 && node edit.mjs openspec/changes/other/proposal.md')
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:archive stop prompt task stop'
  )
  assert.equal(worktree.events('other'), 'prompt artifact')
  worktree.prompt('/openspec-propose')
  worktree.bash(() => worktree.newChange('idea'))
  assert.match(
    worktree.events('idea'),
    /^prompt phase:explore stop [^:]*phase:propose artifact$/
  )
})

test('goes on with the change that a command makes, when it edits one that its session has not worked on as well', () => {
  const worktree = scratchWorktree('made-and-other')
  worktree.newChange('other')
  worktree.prompt('/openspec-propose another idea')
  worktree.bash(() => {
    worktree.scaffold('idea')
    worktree.newChange('other', '# Another proposal\n')
  }, 'openspec new change idea && node edit.mjs openspec/changes/other/proposal.md')
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt artifact')
  assert.equal(worktree.events('idea'), 'prompt phase:propose stop')
})

test('goes on with the change that a command makes, the last one of two, when it edits others as well', () => {
  const worktree = scratchWorktree('edits-next-to-new')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.wait(20_000)
  worktree.bash(() => {
    worktree.tasks('demo', '1.1')
    worktree.newChange('other', '# Another proposal\n')
    for (const folder of ['second', 'first']) worktree.scaffold(folder)
  }, 'node tick.mjs 1.1 && node edit.mjs openspec/changes/other/proposal.md && openspec new change second'
    + ' && openspec new change first')
  worktree.wait(10_000)
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply task stop')
  near(worktree.log('demo')[2].ms, 20_000)
  assert.equal(worktree.events('other'), 'prompt artifact')
  assert.equal(worktree.events('second'), '')
  assert.equal(worktree.events('first'), 'prompt stop')
  near(worktree.busy('first'), 10_000)
})

test("logs an edit by hand in a session's own change with the session's next call, also one made between its turns", () => {
  const worktree = scratchWorktree('edits-own')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.stop()
  worktree.tasks('demo', '1.1')
  worktree.prompt('go on')
  worktree.bash()
  worktree.stop()
  assert.equal(worktree.events(), 'prompt phase:apply stop prompt task stop')
})

test('logs nothing of another change that the person edits or archives by hand while a turn runs', () => {
  const worktree = scratchWorktree('edits-by-hand')
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.prompt(apply)
  for (const done of [['1.1'], ['1.1', '1.2']]) {
    worktree.tasks('other', ...done)
    worktree.bash()
  }
  worktree.bash(undefined, 'cat openspec/changes/other/tasks.md')
  const archived = worktree.archive('other')
  worktree.bash()
  worktree.stop()
  assert.equal(worktree.events(archived), '')
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
})

test('logs nothing of an edit by hand in the change that a skill takes the session to next', () => {
  const worktree = scratchWorktree('edits-by-hand-skill')
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.prompt('what is next?')
  worktree.bash(undefined, 'openspec list')
  worktree.tasks('other', '1.2')
  worktree.wait(20_000)
  worktree.skill('openspec-apply-change', 'other')
  worktree.wait(10_000)
  worktree.bash(
    () => worktree.tasks('other', '1.1', '1.2'),
    'node tick.mjs 1.1'
  )
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt phase:apply task stop')
  assert.equal(worktree.log('other')[2].id, '1.1')
  near(worktree.log('other')[2].ms, 10_000)
})

for (const how of ['command', 'skill'])
  test(`stays on the change that a ${how} names, when the next call reads the one so far, edited by hand before`, () => {
    const worktree = scratchWorktree(`edits-by-hand-before-${how}`)
    worktree.newChange('other')
    worktree.tasks('demo')
    worktree.prompt(apply)
    if (how === 'command') worktree.stop()
    worktree.tasks('demo', '1.2')
    worktree.wait(60_000)
    if (how === 'command') worktree.prompt('/openspec-apply-change other')
    else worktree.skill('openspec-apply-change', 'other')
    worktree.bash(
      undefined,
      'openspec status --change other; cat openspec/changes/demo/tasks.md'
    )
    worktree.wait(300_000)
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    near(worktree.busy('other'), 300_000)
  })

test('goes on to the change that a session edits with a tool, next to an edit by hand in the one so far', () => {
  const worktree = scratchWorktree('edits-by-hand-tool')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.stop()
  worktree.tasks('demo', '1.2')
  worktree.prompt('fix the proposal of other')
  worktree.newChange('other', '# Another proposal\n')
  worktree.hook('PostToolUse', { tool_name: 'Edit', duration_ms: 10 })
  worktree.wait(300_000)
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt task stop'
  )
  assert.equal(worktree.events('other'), 'prompt artifact stop')
  near(worktree.busy('other'), 300_000)
})

// `/code-review` works in the background: the hook runs for its prompt, and no Stop follows.
for (const [what, name, bring] of [
  [
    'a merge brought',
    'edits-open-merge',
    (worktree) => worktree.merge('add-view'),
  ],
  [
    'the person ticked',
    'edits-open-hand',
    (worktree) => worktree.tasks('add-view', '1.2'),
  ],
])
  test(`logs nothing of what ${what} while no stop had ended the turn before, once the session applies it`, () => {
    const worktree = scratchWorktree(name)
    if (name === 'edits-open-merge') worktree.branch('add-view')
    else {
      worktree.newChange('add-view')
      worktree.tasks('add-view')
    }
    worktree.prompt(apply)
    worktree.stop()
    worktree.prompt('/code-review')
    worktree.wait(300_000)
    bring(worktree)
    worktree.prompt('/openspec-apply-change add-view')
    worktree.bash(undefined, 'openspec status --change add-view')
    worktree.bash(() => worktree.tasks('add-view', '1.1', '1.2'))
    worktree.stop()
    assert.equal(worktree.events('add-view'), 'prompt phase:apply task stop')
    assert.equal(worktree.log('add-view')[2].id, '1.1')
  })

test("logs nothing of an edit by hand in a change whose folder the session at rest is in, and doesn't go on to it", () => {
  const worktree = scratchWorktree('edits-by-hand-folder')
  const folder = 'openspec/changes/other'
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.prompt(apply)
  worktree.bash(undefined, `cd ${folder}`, { folder })
  worktree.stop()
  worktree.tasks('other', '1.1')
  const cwd = join(scratch, 'edits-by-hand-folder', folder)
  worktree.typed('what is next?')
  worktree.hook('UserPromptSubmit', { prompt: 'what is next?', cwd })
  worktree.tasks('other', '1.1', '1.2')
  worktree.answer({ id: 'last' })
  worktree.hook('Stop', { cwd })
  assert.equal(worktree.events('other'), '')
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop prompt stop')
})

test('logs nothing of an earlier edit by hand to a session whose hook first runs in the middle of its turn', () => {
  const worktree = scratchWorktree('edits-by-hand-reload', { errors: true })
  const other = worktree.other()
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.prompt(apply)
  worktree.tasks('other', '1.1')
  worktree.stop()
  // As after `/reload-plugins`: no hook ran for the turn's start, so the tick gets no amounts, which errors.log says.
  other.typed('tick 1.2 too')
  other.bash(() => worktree.tasks('other', '1.1', '1.2'))
  const ticks = worktree.log('other').filter(({ e }) => e === 'task')
  assert.deepEqual(
    ticks.map(({ id }) => id),
    ['1.2']
  )
})

test('logs nothing of a change that a merge brings, and goes on with the one that the session applies', () => {
  const worktree = scratchWorktree('edits-merge')
  worktree.branch('add-view')
  worktree.prompt(apply)
  worktree.bash(() => worktree.merge('add-view'), 'git merge add-view')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(
    worktree.uncommitted(),
    '?? openspec/changes/demo/timing.jsonl\n'
  )
})

for (const [
  how,
  name,
  command,
  bring = (worktree) => worktree.merge('add-view'),
] of [
  ['a merge', 'edits-merge-look', 'git merge add-view'],
  ['a checkout of a pull request', 'edits-checkout-look', 'gh pr checkout 7'],
  [
    'a cherry-pick',
    'edits-pick-look',
    'git cherry-pick add-view',
    (worktree) => worktree.git('cherry-pick', '--allow-empty', 'add-view'),
  ],
])
  test(`logs nothing of a change that the command which brings it with ${how} reads too`, () => {
    const worktree = scratchWorktree(name)
    worktree.branch('add-view')
    worktree.prompt(apply)
    worktree.bash(
      () => bring(worktree),
      `${command} && cat openspec/changes/add-view/proposal.md`
    )
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
    assert.equal(
      worktree.uncommitted(),
      '?? openspec/changes/demo/timing.jsonl\n'
    )
  })

test('logs only the edit of a command that pulls a change and edits a file of it, then and later', () => {
  const worktree = scratchWorktree('edits-pull-edit')
  worktree.branch('add-view')
  worktree.prompt('start on it')
  worktree.bash(() => {
    worktree.merge('add-view')
    worktree.newChange('add-view', '# Another proposal\n')
  }, 'git pull && node edit.mjs openspec/changes/add-view/proposal.md')
  worktree.bash()
  worktree.stop()
  assert.equal(worktree.events('add-view'), 'prompt artifact stop')
  assert.equal(worktree.log('add-view')[1].file, 'proposal.md')
})

test('logs nothing of a change that a command pulls and reads after it committed its own work', () => {
  const worktree = scratchWorktree('edits-commit-pull')
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.branch('add-view')
  worktree.wait(60_000)
  worktree.prompt(apply)
  worktree.bash(() => {
    worktree.commit()
    worktree.merge('add-view')
  }, 'git add --all && git commit --message Work && git pull && cat openspec/changes/add-view/proposal.md')
  assert.equal(worktree.events('add-view'), '')
  // One that commits an edit of its own first did make that one.
  worktree.bash(() => {
    worktree.tasks('other', '1.1')
    worktree.commit()
    worktree.git(
      'commit',
      '--quiet',
      '--allow-empty',
      '--message',
      'As a merge'
    )
  }, 'node tick.mjs openspec/changes/other/tasks.md 1.1 && git commit --all --message Tick && git pull')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(worktree.events('add-view'), '')
  assert.equal(worktree.events('other'), 'prompt task stop')
})

test('logs of a change that a command pulls and archives only the archive, and its last tick where it makes one', () => {
  const worktree = scratchWorktree('edits-pull-archive')
  for (const folder of ['other', 'third']) {
    worktree.newChange(folder)
    worktree.tasks(folder)
  }
  worktree.commit()
  worktree.git('switch', '--quiet', '--create', 'theirs')
  for (const folder of ['other', 'third']) worktree.tasks(folder, '1.1')
  worktree.commit()
  worktree.git('switch', '--quiet', '-')
  worktree.prompt('archive them')
  worktree.wait(20_000)
  const [other, third] = worktree.bash(() => {
    worktree.merge('theirs')
    worktree.tasks('third', '1.1', '1.2')
    return ['other', 'third'].map((folder) => worktree.archive(folder))
  }, 'git pull && node tick.mjs third 1.2 && for c in other third; do openspec archive $c --yes; done')
  worktree.stop()
  assert.equal(worktree.events(other), 'prompt archived')
  // The hook sees one state of a file, so it can't tell what of it a merge brought.
  assert.equal(worktree.events(third), 'prompt task task archived')
})

test('logs the ticks of commands that call Git too, also of one that commits its tick', () => {
  const worktree = scratchWorktree('edits-git')
  for (const folder of ['ticked', 'committed']) {
    worktree.newChange(folder)
    worktree.tasks(folder)
  }
  worktree.commit()
  worktree.prompt(apply)
  worktree.bash(
    () => worktree.tasks('ticked', '1.1'),
    'git status --short; node tick.mjs openspec/changes/ticked/tasks.md 1.1'
  )
  worktree.bash(() => {
    worktree.tasks('committed', '1.1')
    worktree.commit()
  }, 'node tick.mjs openspec/changes/committed/tasks.md 1.1 && git add --all && git commit --message Tick')
  worktree.stop()
  assert.equal(worktree.events('ticked'), 'prompt task stop')
  assert.equal(worktree.events('committed'), 'prompt task stop')
})

test('logs the tick of a command that calls Git too in a project that keeps its changes out of Git', () => {
  const worktree = scratchWorktree('edits-git-ignored')
  worktree.newChange('other')
  worktree.tasks('other')
  worktree.ignoreChanges()
  worktree.commit()
  worktree.prompt(apply)
  worktree.bash(
    () => worktree.tasks('other', '1.1'),
    'git status; node tick.mjs openspec/changes/other/tasks.md 1.1'
  )
  worktree.stop()
  assert.equal(worktree.events('other'), 'prompt task stop')
})

test('logs nothing of a merged change that its session then reads by its path, while another session is at work', () => {
  const worktree = scratchWorktree('edits-merge-read')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.branch('add-view')
  worktree.prompt(apply)
  other.prompt('/openspec-apply-change other')
  worktree.bash(() => worktree.merge('add-view'), 'git merge add-view')
  worktree.bash(undefined, 'cat openspec/changes/add-view/proposal.md')
  worktree.stop()
  other.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  assert.equal(worktree.events('add-view'), '')
})

for (const [who, name, letter] of [
  ['the session that merged it', 'edits-merge-apply'],
  ['a new session', 'edits-merge-apply-new', 'c'],
])
  test(`logs what ${who} does on a merged change, and nothing of what the merge brought`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.branch('add-view')
    other.prompt(apply)
    worktree.prompt('merge the branch add-view')
    worktree.bash(() => worktree.merge('add-view'), 'git merge add-view')
    worktree.stop()
    const next = letter ? worktree.other(letter) : worktree
    next.prompt('/openspec-apply-change add-view')
    next.bash(() => {
      worktree.tasks('add-view', '1.1', '1.2')
      // What the merge brought stays apart from the tick when the hook runs for the other session first.
      other.bash()
    })
    next.stop()
    other.bash()
    other.stop()
    assert.equal(worktree.events('add-view'), 'prompt phase:apply task stop')
    assert.equal(worktree.log('add-view')[2].id, '1.1')
    assert.equal(worktree.bySession('demo'), 'B: prompt phase:apply stop')
  })

for (const [when, name] of [
  ['alone', 'edits-pulled'],
  ['while another session is at work', 'edits-pulled-busy'],
])
  test(`logs nothing of what a merge in a terminal brought to a session that reads and ticks it after, ${when}`, () => {
    const worktree = scratchWorktree(name)
    const other = worktree.other()
    worktree.branch('add-view')
    other.prompt(apply)
    if (when === 'alone') other.stop()
    worktree.merge('add-view')
    worktree.prompt('what is left to do in add-view?')
    worktree.bash(undefined, 'cat openspec/changes/add-view/tasks.md')
    assert.equal(worktree.events('add-view'), '')
    worktree.bash(() => worktree.tasks('add-view', '1.1', '1.2'))
    worktree.stop()
    assert.equal(worktree.events('add-view'), 'prompt task stop')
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

test('counts the rest of a turn that archives a change on the new one that it makes, though it writes no file of it', () => {
  const worktree = scratchWorktree('closed-next-made')
  worktree.prompt(apply)
  worktree.wait(10_000)
  const archived = worktree.bash(() => worktree.archive())
  worktree.wait(20_000)
  worktree.bash(() => worktree.scaffold('next'), 'openspec new change "next"')
  worktree.wait(30_000)
  worktree.stop()
  assert.equal(worktree.events(archived), 'prompt phase:apply archived')
  near(worktree.log(archived).at(-1).ms, 10_000)
  assert.equal(worktree.events('next'), 'prompt stop')
  near(worktree.busy('next'), 50_000)
  // The new log starts where the archived one's time ends: as the call that archived it began.
  const [prompt, stop] = worktree.log('next')
  near(Date.parse(worktree.log(archived).at(-1).t), Date.parse(prompt.t))
  near(stop.ms, 50_000)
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
  const other = worktree.other()
  worktree.prompt(apply)
  other.prompt(apply)
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.commit())
  worktree.stop()
  other.stop()
  assert.equal(
    worktree.bySession(archived),
    'A: prompt phase:apply B: prompt phase:apply A: archived'
  )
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
    worktree.hook('UserPromptSubmit', {
      prompt: '/openspec-apply-change other',
    })
    worktree.wait(5000)
    worktree.answer({ id: 'r2' })
    worktree.hook('Stop')
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    const [prompt, , stop] = worktree.log('other')
    assert.equal(prompt.ms, 0)
    near(stop.ms, 5000)
    assert.deepEqual(stop.use, [request])
  })

test('counts a turn up to the skill that starts a new change on its own one, and from there on the new one', () => {
  const worktree = scratchWorktree('sessions-skill')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.wait(10_000)
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  worktree.wait(20_000)
  worktree.skill('openspec-propose')
  worktree.wait(30_000)
  worktree.bash(() => worktree.newChange('idea'))
  worktree.wait(40_000)
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply task stop')
  near(worktree.busy('demo'), 30_000)
  assert.equal(worktree.events('idea'), 'prompt phase:propose artifact stop')
  near(worktree.busy('idea'), 70_000)
})

test('counts a turn up to the command that makes a new change on its own one, and from there on the new one', () => {
  const worktree = scratchWorktree('sessions-made')
  worktree.prompt(apply)
  worktree.wait(1_200_000)
  worktree.bash(undefined, 'pnpm test')
  worktree.bash(() => worktree.scaffold('idea'), 'openspec new change idea')
  worktree.wait(60_000)
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:apply stop')
  near(worktree.busy('demo'), 1_200_000)
  assert.equal(worktree.events('idea'), 'prompt stop')
  near(worktree.busy('idea'), 60_000)
})

test('counts a turn on each change that it edits, up to its edit of the next one', () => {
  const worktree = scratchWorktree('sessions-edits')
  worktree.newChange('other')
  worktree.tasks('demo')
  worktree.prompt(apply)
  worktree.wait(1_200_000)
  worktree.bash(undefined, 'pnpm test')
  worktree.bash(() => worktree.newChange('other', '# Another proposal\n'))
  worktree.wait(60_000)
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  worktree.wait(30_000)
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt task stop'
  )
  near(worktree.busy('demo'), 1_230_000)
  assert.equal(worktree.events('other'), 'prompt artifact stop')
  near(worktree.busy('other'), 60_000)
})

// Such a turn starts on the change of the one before it, and may be for the other one from its start.
for (const [how, name, goOn, events] of [
  [
    'that it edits',
    'sessions-rest',
    (worktree) => worktree.bash(() => worktree.newChange('other')),
    'prompt artifact stop',
  ],
  [
    'that its skill is for',
    'sessions-rest-skill',
    (worktree) => {
      worktree.newChange('other')
      worktree.skill('openspec-apply-change', 'other')
    },
    'prompt phase:apply stop',
  ],
])
  test(`counts a turn that did nothing on its session's change from its start on the one ${how}`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt(apply)
    worktree.stop()
    worktree.wait(60_000)
    worktree.prompt('go on')
    worktree.wait(10_000)
    goOn(worktree)
    worktree.wait(20_000)
    worktree.stop()
    assert.equal(worktree.events('demo'), 'prompt phase:apply stop prompt')
    assert.equal(worktree.events('other'), events)
    near(worktree.busy('other'), 30_000)
    near(
      Date.parse(worktree.log('other')[0].t),
      Date.parse(worktree.log('demo').at(-1).t)
    )
  })

test('counts a turn on each change that its skills take it to, also on one that they take it back to', () => {
  const worktree = scratchWorktree('sessions-skills')
  worktree.newChange('other')
  worktree.prompt(apply)
  worktree.wait(10_000)
  worktree.skill('openspec-verify-change', 'other')
  worktree.wait(20_000)
  worktree.skill('openspec-apply-change', 'demo')
  worktree.wait(30_000)
  worktree.skill('openspec-verify-change', 'demo')
  worktree.wait(40_000)
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt phase:apply phase:verify stop'
  )
  assert.deepEqual(
    worktree.log('demo').map(({ ms }) => Math.round(ms / 1000)),
    [0, 0, 10, 0, 0, 30, 40]
  )
  assert.equal(worktree.events('other'), 'prompt phase:verify stop')
  near(worktree.busy('other'), 20_000)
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
  assert.equal(worktree.events(archived), 'prompt archived')
  assert.equal(worktree.events('other'), 'prompt phase:apply stop')
  near(worktree.log('other').at(-1).ms, 30_000)
})

test('goes on counting a turn on the change it applies after one command archived the others that its skills were for', () => {
  const worktree = scratchWorktree('closed-at-once')
  worktree.newChange('other')
  worktree.newChange('third')
  worktree.prompt('/openspec-apply-change other')
  worktree.wait(10_000)
  for (const folder of ['demo', 'third']) {
    worktree.skill('openspec-archive-change', folder)
    worktree.wait(5000)
  }
  const command = 'openspec archive demo --yes && openspec archive third --yes'
  const [demo, third] = worktree.bash(
    () => ['demo', 'third'].map((folder) => worktree.archive(folder)),
    command
  )
  worktree.wait(30_000)
  worktree.stop()
  assert.equal(
    worktree.events(demo),
    'prompt phase:archive stop prompt archived'
  )
  assert.equal(worktree.events(third), 'prompt phase:archive archived')
  for (const folder of [demo, third]) near(worktree.busy(folder), 5000)
  assert.equal(worktree.events('other'), 'prompt phase:apply stop prompt stop')
  near(worktree.busy('other'), 40_000)
})

for (const [where, name, skill, folder, events] of [
  [
    'another change',
    'aside-applied',
    ['openspec-apply-change', 'idea'],
    'idea',
    'prompt phase:apply archived',
  ],
  [
    'a new idea',
    'aside-proposed',
    ['openspec-propose', 'an idea'],
    'third',
    'prompt phase:archive archived',
  ],
])
  test(`counts nothing more on the change before, once its turn has gone on from an archive to ${where}`, () => {
    const worktree = scratchWorktree(name)
    for (const each of ['other', 'third', 'idea']) worktree.newChange(each)
    worktree.prompt('/openspec-apply-change other')
    worktree.wait(10_000)
    worktree.skill('openspec-archive-change', 'demo')
    worktree.skill(...skill)
    if (folder === 'third') worktree.skill('openspec-archive-change', folder)
    const archived = worktree.bash(
      () => worktree.archive(folder),
      `openspec archive ${folder} --yes`
    )
    worktree.wait(30_000)
    worktree.stop()
    assert.equal(worktree.events(archived), events)
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    near(worktree.busy('other'), 10_000)
  })

test('works on no change once one command has archived both its own and the one that its skill was for', () => {
  const worktree = scratchWorktree('aside-both')
  worktree.newChange('other')
  worktree.prompt(apply)
  worktree.skill('openspec-archive-change', 'other')
  const command = 'openspec archive other --yes && openspec archive demo --yes'
  worktree.bash(
    () => ['other', 'demo'].map((folder) => worktree.archive(folder)),
    command
  )
  worktree.stop()
  worktree.restore()
  worktree.prompt('go on')
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:apply stop prompt archived'
  )
})

test('goes on counting a turn on the change it applies after its skills archived others on the way', () => {
  const worktree = scratchWorktree('closed-on-the-way')
  worktree.newChange('other')
  worktree.newChange('third')
  worktree.prompt('/openspec-apply-change other')
  worktree.wait(10_000)
  const archived = ['demo', 'third'].map((folder) => {
    worktree.skill('openspec-archive-change', folder)
    worktree.wait(5000)
    const to = worktree.bash(
      () => worktree.archive(folder),
      `openspec archive ${folder} --yes`
    )
    worktree.wait(30_000)
    return to
  })
  worktree.stop()
  worktree.prompt('go on')
  worktree.stop()
  for (const folder of archived) {
    assert.equal(worktree.events(folder), 'prompt phase:archive archived')
    near(worktree.busy(folder), 5000)
  }
  assert.equal(
    worktree.events('other'),
    'prompt phase:apply stop prompt stop prompt stop prompt stop'
  )
  near(worktree.busy('other'), 70_000)
})

for (const isCommitted of [false, true])
  test(`counts a turn on its own change alone while it archives another one without the skill${isCommitted ? ', and commits it at once' : ''}`, () => {
    const worktree = scratchWorktree(`aside-archive-${isCommitted}`)
    worktree.newChange('other')
    worktree.commit()
    worktree.prompt('/openspec-apply-change other')
    worktree.wait(10_000)
    const command = `openspec archive demo --yes${isCommitted ? ' && git add --all && git commit --message Archive' : ''}`
    const archived = worktree.bash(() => {
      const folder = worktree.archive()
      if (isCommitted) worktree.commit()
      return folder
    }, command)
    worktree.wait(20_000)
    worktree.stop()
    assert.equal(
      worktree.events(archived),
      isCommitted ? '' : 'prompt archived'
    )
    // Both lines are dated where the archive was made, and count nothing.
    for (const { t, ms } of worktree.log(archived))
      assert.deepEqual([t, ms], [worktree.log(archived)[0].t, 0])
    assert.equal(worktree.events('other'), 'prompt phase:apply stop')
    near(worktree.busy('other'), 30_000)
  })

test('goes back to the idea that a turn explores once its skill has archived a change on the way', () => {
  const worktree = scratchWorktree('aside-idea')
  worktree.prompt('/openspec-explore an idea')
  worktree.wait(10_000)
  worktree.skill('openspec-archive-change', 'demo')
  worktree.wait(5000)
  const archived = worktree.bash(
    () => worktree.archive(),
    'openspec archive demo --yes'
  )
  worktree.wait(30_000)
  worktree.stop()
  worktree.prompt('/openspec-propose')
  worktree.wait(5000)
  worktree.bash(() => worktree.newChange('idea'))
  worktree.stop()
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  near(worktree.busy(archived), 5000)
  assert.equal(
    worktree.events('idea'),
    'prompt phase:explore stop prompt stop prompt phase:propose artifact stop'
  )
  near(worktree.busy('idea'), 45_000)
})

test('goes back to its change once another session has archived the one that its skill was to archive', () => {
  const worktree = scratchWorktree('aside-other')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.prompt('/openspec-apply-change other')
  worktree.wait(10_000)
  worktree.skill('openspec-archive-change', 'demo')
  worktree.wait(5000)
  other.prompt('/openspec-archive-change demo')
  const archived = other.bash(
    () => worktree.archive(),
    'openspec archive demo --yes'
  )
  worktree.wait(20_000)
  worktree.stop()
  assert.equal(
    worktree.events(archived),
    'prompt phase:archive prompt phase:archive archived'
  )
  assert.equal(worktree.events('other'), 'prompt phase:apply stop prompt stop')
  near(worktree.busy('other'), 35_000)
})

test("counts the rest of an archive's turn on no change, when the turn did nothing on the one before", () => {
  const worktree = scratchWorktree('closed-only')
  worktree.newChange('other')
  worktree.prompt('/openspec-apply-change other')
  worktree.stop()
  worktree.prompt('archive demo, it is done')
  worktree.skill('openspec-archive-change', 'demo')
  const archived = worktree.bash(() => worktree.archive())
  worktree.wait(30_000)
  worktree.stop()
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  worktree.prompt('/openspec-apply-change other')
  worktree.wait(5000)
  worktree.stop()
  assert.equal(
    worktree.events('other'),
    'prompt phase:apply stop prompt prompt phase:apply stop'
  )
  near(worktree.busy('other'), 5000)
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
  assert.equal(
    worktree.events(archived),
    'prompt phase:apply archived artifact artifact task archived'
  )
})

test('logs the phase of a command that reached the hook expanded ahead of the archive that ends the log', () => {
  const worktree = scratchWorktree('closed-expanded')
  worktree.typed(
    '<command-name>/openspec-archive-change</command-name>\n<command-args>demo</command-args>'
  )
  worktree.hook('UserPromptSubmit', {
    prompt: 'Archive a completed change in the experimental workflow.',
  })
  const archived = worktree.bash(() => worktree.archive())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
})

test("logs the phase of a command that reached the hook expanded to the change it names, not to another's archive", () => {
  const worktree = scratchWorktree('closed-expanded-other')
  worktree.newChange('other')
  worktree.typed(applyOtherEntry)
  worktree.hook('UserPromptSubmit', {
    prompt: 'Implement tasks from an OpenSpec change.',
  })
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.newChange('other', '# Another proposal\n'))
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt archived')
  assert.equal(worktree.events('other'), 'prompt artifact phase:apply stop')
})

test('logs a command that reached the hook expanded to the change it names, for a session that worked on none', () => {
  const worktree = scratchWorktree('sessions-expanded')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.prompt(apply)
  other.typed('/openspec-apply-change other')
  other.hook('UserPromptSubmit', {
    prompt: 'Implement tasks from an OpenSpec change.',
  })
  other.stop()
  worktree.stop()
  assert.equal(worktree.bySession('other'), 'B: prompt phase:apply stop')
  assert.equal(worktree.bySession('demo'), 'A: prompt phase:apply stop')
})

for (const [when, name, stop, archive] of [
  ['in its turn', 'sessions-expanded-now'],
  ['in the next turn', 'sessions-expanded-later', true],
  [
    'once it has archived the last one',
    'sessions-expanded-archive',
    false,
    true,
  ],
])
  test(`logs a command that reached the hook expanded to the new change that its session makes ${when}`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt(apply)
    worktree.stop()
    worktree.typed('/openspec-propose another idea')
    worktree.hook('UserPromptSubmit', { prompt: 'Propose a new change.' })
    const last = archive ? worktree.bash(() => worktree.archive()) : 'demo'
    if (stop) {
      worktree.stop()
      worktree.prompt('go on')
    }
    worktree.bash(() => worktree.newChange('idea'))
    worktree.stop()
    const waited = stop
      ? 'phase:propose stop prompt artifact stop'
      : 'artifact phase:propose stop'
    assert.equal(worktree.events('idea'), `prompt ${waited}`)
    assert.equal(
      worktree.events(last),
      `prompt phase:apply stop prompt${archive ? ' archived' : ''}`
    )
  })

test('logs nothing more to an archived change that an earlier version left as the current one', () => {
  const worktree = scratchWorktree('closed-earlier')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  const archived = worktree.bash(() => worktree.archive())
  worktree.earlierState(archived)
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

test('logs an archive phase with the change it archives, and not with the one that another session applies', () => {
  const worktree = scratchWorktree('archive-other-session')
  const other = worktree.other()
  worktree.newChange('other')
  worktree.prompt(apply)
  other.prompt('/openspec-archive-change')
  const archived = other.bash(() => worktree.archive('other'))
  other.stop()
  worktree.stop()
  assert.equal(worktree.bySession(archived), 'B: prompt phase:archive archived')
  assert.equal(worktree.bySession('demo'), 'A: prompt phase:apply stop')
})

test('logs an archive phase with the change that its turn names, though the archive waits for the next turn', () => {
  const worktree = scratchWorktree('archive-question')
  worktree.prompt('/openspec-archive-change')
  worktree.bash(undefined, 'openspec status --change demo --json')
  worktree.stop()
  worktree.prompt('yes')
  const archived = worktree.bash(() => worktree.archive())
  worktree.stop()
  assert.equal(
    worktree.events(archived),
    'prompt phase:archive stop prompt archived'
  )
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
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  assert.equal(worktree.events('other'), 'prompt artifact stop')
  // The prompt comes first by its time as well.
  const [prompt, phase] = worktree.log(archived)
  assert.ok(prompt.t <= phase.t)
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
  assert.equal(
    worktree.events(first),
    'prompt phase:apply stop prompt phase:archive archived'
  )
  assert.equal(worktree.events(second), 'prompt phase:archive archived')
  // Each line counts from the one before it, whichever log that is in.
  near(worktree.log(first).at(-1).ms, 10_000)
  const [, phase, archived] = worktree.log(second)
  near(phase.ms, 5000)
  near(archived.ms, 20_000)
})

for (const [how, name, command, look] of [
  ['names no change', 'archive-idea', '/openspec-archive-change'],
  ['names its change', 'archive-idea-named', '/openspec-archive-change demo'],
  [
    'looks at its change first',
    'archive-idea-look',
    '/openspec-archive-change',
    'openspec status --change demo',
  ],
])
  test(`keeps an archive that ${how} apart from the explore time that waits for a new one`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt('/openspec-explore')
    worktree.wait(10_000)
    worktree.stop()
    worktree.prompt(command)
    if (look) worktree.bash(undefined, look)
    const archived = worktree.bash(() => worktree.archive())
    worktree.stop()
    worktree.prompt('/openspec-propose')
    worktree.bash(() => worktree.newChange('idea'))
    assert.match(
      worktree.events(archived),
      /^(prompt )?phase:archive archived$/
    )
    assert.match(
      worktree.events('idea'),
      /^prompt phase:explore stop [^:]*phase:propose artifact$/
    )
    near(worktree.log('idea')[2].ms, 10_000)
  })

for (const [when, name, look] of [
  ['asks about it', 'archive-ticked', 'openspec status --change demo --json'],
  ['archives it', 'archive-ticked-archived'],
])
  test(`logs an archive phase without a name on the change that its session ticks before it ${when}, no explore time`, () => {
    const worktree = scratchWorktree(name)
    worktree.tasks('demo', '1.1')
    worktree.prompt('/openspec-explore another idea')
    worktree.wait(10_000)
    worktree.stop()
    worktree.prompt('/openspec-archive-change')
    worktree.wait(20_000)
    worktree.bash(() => worktree.tasks('demo', '1.1', '1.2'))
    if (look) worktree.bash(undefined, look)
    const folder = look ? 'demo' : worktree.bash(() => worktree.archive())
    worktree.stop()
    assert.equal(
      worktree.events(folder),
      `prompt task phase:archive ${look ? 'stop' : 'archived'}`
    )
    near(worktree.log(folder)[1].ms, 20_000)
    worktree.prompt('/openspec-propose')
    worktree.bash(() => worktree.newChange('idea'))
    assert.match(
      worktree.events('idea'),
      /^prompt phase:explore stop [^:]*phase:propose artifact$/
    )
    near(worktree.log('idea')[2].ms, 10_000)
  })

test('stays on the change that an archive command names, while an earlier verify waits for the name of its own', () => {
  const worktree = scratchWorktree('archive-after-verify')
  worktree.newChange('other')
  worktree.prompt('/openspec-verify-change')
  worktree.stop()
  worktree.prompt('/openspec-archive-change demo')
  worktree.bash(undefined, 'openspec status --change other')
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt phase:archive stop')
  assert.equal(worktree.events('other'), '')
})

test('moves explore time that waits into the change that its session makes in the turn of an archive', () => {
  const worktree = scratchWorktree('archive-then-idea')
  worktree.prompt('/openspec-explore another idea')
  worktree.wait(10_000)
  worktree.stop()
  worktree.prompt('/openspec-archive-change demo')
  const archived = worktree.bash(() => worktree.archive())
  worktree.wait(20_000)
  worktree.bash(() => worktree.scaffold('idea'), 'openspec new change idea')
  worktree.stop()
  assert.equal(worktree.events(archived), 'prompt phase:archive archived')
  assert.equal(worktree.events('idea'), 'prompt phase:explore stop prompt stop')
  near(worktree.busy('idea'), 30_000)
})

for (const [how, name, goOn] of [
  ['named for an archive that was put off', 'waits-put-off', () => 'demo'],
  [
    "written in an archive's turn",
    'waits-written',
    (worktree) => {
      worktree.bash(() => worktree.newChange('idea'))
      return 'idea'
    },
  ],
])
  test(`moves explore time that waits into the change that its session applies after it was ${how}`, () => {
    const worktree = scratchWorktree(name)
    worktree.newChange('third')
    worktree.prompt('/openspec-explore an idea')
    worktree.wait(600_000)
    worktree.stop()
    worktree.prompt('/openspec-archive-change demo')
    const folder = goOn(worktree)
    worktree.stop()
    worktree.prompt(`/openspec-apply-change ${folder}`)
    worktree.stop()
    worktree.prompt('/openspec-apply-change third')
    worktree.stop()
    assert.equal(worktree.events('third'), 'prompt phase:apply stop')
    assert.match(
      worktree.events(folder),
      / prompt phase:explore stop .*prompt phase:apply stop$/
    )
    near(worktree.busy(folder), 600_000)
  })

for (const isLater of [false, true])
  test(`keeps a propose phase for its change when the session ticks one that was there ${isLater ? 'in the next' : 'in its'} turn`, () => {
    const worktree = scratchWorktree(`waits-proposed-${isLater}`)
    worktree.tasks('demo')
    worktree.prompt(apply)
    worktree.stop()
    worktree.prompt('/openspec-propose another idea')
    worktree.wait(10_000)
    if (isLater) {
      worktree.stop()
      worktree.prompt('first tick the last task')
    }
    worktree.bash(() => worktree.tasks('demo', '1.1'))
    worktree.wait(20_000)
    worktree.bash(() => worktree.scaffold('idea'), 'openspec new change idea')
    worktree.wait(30_000)
    worktree.stop()
    assert.equal(
      worktree.events('demo'),
      `prompt phase:apply stop prompt task${isLater ? ' stop' : ''}`
    )
    assert.equal(
      worktree.events('idea'),
      `prompt phase:propose${isLater ? ' stop prompt' : ''} stop`
    )
    // The turn of the skill counts on the new change, and one after it on the change that it ticks until it makes the other.
    near(worktree.busy('demo'), isLater ? 20_000 : 0)
    near(worktree.busy('idea'), isLater ? 40_000 : 60_000)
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
  worktree.typed(
    `<command-name>/openspec-archive-change</command-name>\n<command-args>${words}</command-args>`
  )
  worktree.hook('UserPromptSubmit', {
    prompt: `/openspec-archive-change ${words}`,
  })
  const archived = worktree.bash(() => worktree.archive())
  worktree.bash(() => worktree.commit())
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(
    worktree.events(archived),
    'prompt phase:apply stop prompt phase:archive archived'
  )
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
  assert.deepEqual(worktree.files('openspec/changes'), {
    'archive/2026-12-01-add-view/proposal.md': '# Proposal\n',
  })
})

test('logs the archive of a change whose own name starts with a date, which the archive keeps as it is', () => {
  const worktree = scratchWorktree('names-dated', { change: '2026-12-01-demo' })
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', {
    prompt: '/openspec-apply-change 2026-12-01-demo',
  })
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
  worktree.bash(() =>
    worktree.git('pull', '--quiet', '--ff-only', '.', 'elsewhere')
  )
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
  worktree.typed(
    '<command-name>/openspec-archive-change</command-name>\n<command-args>demo</command-args>'
  )
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-archive-change demo' })
  const archived = worktree.bash(() => worktree.archiveAndCommit())
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  assert.equal(worktree.events(archived), 'prompt phase:archive')
  assert.equal(worktree.uncommitted(), '')
})

for (const isNext of [false, true])
  test(`counts nothing of an archive that is committed at once on the idea explored before, made ${isNext ? 'next' : 'later'}`, () => {
    const worktree = scratchWorktree(`committed-waiting-${isNext}`)
    worktree.commit()
    worktree.prompt('/openspec-explore another idea')
    worktree.wait(10_000)
    worktree.stop()
    worktree.prompt('/openspec-archive-change demo')
    worktree.wait(120_000)
    const command =
      'openspec archive demo --yes && git add --all && git commit --message Archive'
    worktree.bash(() => worktree.archiveAndCommit(), command)
    worktree.wait(30_000)
    if (!isNext) {
      worktree.stop()
      worktree.prompt('/openspec-propose')
      worktree.wait(5000)
    }
    worktree.bash(() => worktree.scaffold('idea'), 'openspec new change idea')
    worktree.stop()
    near(worktree.busy('idea'), isNext ? 40_000 : 15_000)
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
  const worktree = scratchWorktree('committed-unknown', {
    env: { PATH: '/nowhere' },
  })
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
  assert.equal(
    worktree.events(),
    'prompt phase:apply stop prompt phase:apply stop'
  )
})

test("logs with the plugin where the project's settings run no copy: a permission names it, or they can't be read", () => {
  const settings = {
    permission: {
      permissions: { allow: ['Bash(node .claude/hooks/openspec-timing.mjs)'] },
    },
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

// What the hook tells Claude: how to set a change's goal, and nothing else.

/** The fields of a Bash call that ran `command`. */
const ran = (command) => ({ tool_name: 'Bash', tool_input: { command } })
const proposing = 'openspec instructions proposal --change demo --json'

test('tells Claude to set the goal once it asked how to write a proposal, and leaves the file to it', () => {
  // "A proposal under way" and "A goal that is there already": the same text for both.
  for (const [name, goal] of [
    ['goal-none', ''],
    ['goal-there', 'goal: Add a dark theme\n'],
  ]) {
    const worktree = scratchWorktree(name)
    const metadata = `schema: spec-driven\ncreated: 2026-12-25\n${goal}`
    worktree.metadata(metadata)
    const { hookSpecificOutput, ...others } = JSON.parse(
      worktree.told('PostToolUse', ran(proposing), ['--plugin'])
    )
    assert.deepEqual(others, {})
    const { hookEventName, additionalContext, ...more } = hookSpecificOutput
    assert.deepEqual([hookEventName, more], ['PostToolUse', {}])
    assert.match(
      additionalContext,
      /set `goal` in the change's `\.openspec\.yaml`: one sentence of at most 80 characters, in double quotes,/
    )
    assert.match(
      additionalContext,
      /what the change does, not the problem it solves/
    )
    assert.match(additionalContext, /Leave a goal that still fits as it is/)
    assert.equal(worktree.metadata(), metadata)
  }
})

test('knows the command in each form an agent may write it, and no other for it', () => {
  const worktree = scratchWorktree('goal-commands')
  const isTold = (command) => worktree.told('PostToolUse', ran(command)) !== ''
  for (const command of [
    'openspec instructions proposal',
    'openspec instructions "proposal" --change "demo" --json',
    'openspec instructions --change demo proposal',
    'openspec instructions --change demo \\\n  proposal --json',
    'openspec instructions \\\nproposal',
    'npx -y @fission-ai/openspec@2.4.1 instructions proposal --change demo',
    'cd app && openspec instructions proposal --change demo --json | jq -r .instruction',
    '(openspec instructions proposal)',
  ]) {
    assert.ok(isTold(command), command)
  }
  // "Another artifact", and what only has the words.
  for (const command of [
    'openspec instructions design --change demo',
    'openspec instructions design --change rework-proposal',
    'openspec instructions specs --change proposal-texts',
    'openspec instructions tasks --change demo; cat openspec/changes/demo/proposal.md',
    'openspec instructions apply > proposal.md',
    'cat openspec/changes/demo/proposal.md',
    'openspec new change proposal',
    'openspec status --change demo',
    'git add proposal',
  ]) {
    assert.ok(!isTold(command), command)
  }
})

test('tells Claude nothing after a command that failed, on any other event, or for another tool', () => {
  const worktree = scratchWorktree('goal-events')
  worktree.hook(
    'PostToolUseFailure',
    ran('openspec instructions proposal --change no-such-change')
  )
  worktree.hook('PreToolUse', ran(proposing))
  worktree.hook('PostToolUse', {
    tool_name: 'Read',
    tool_input: { file_path: 'openspec/changes/demo/proposal.md' },
  })
  worktree.typed(proposing)
  worktree.hook('UserPromptSubmit', { prompt: proposing })
  worktree.answer()
  worktree.hook('Stop')
})

test('tells Claude nothing in a project without OpenSpec, nor beside a copy of the hook that the project runs', () => {
  const root = mkdtempSync(join(scratch, 'no-openspec-goal-'))
  const input = JSON.stringify({
    session_id: session,
    cwd: root,
    hook_event_name: 'PostToolUse',
    ...ran(proposing),
  })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: root }
  const result = spawnSync(process.execPath, [hookPath, '--plugin'], {
    input,
    env,
    encoding: 'utf8',
  })
  assert.deepEqual(
    [result.status, result.stdout + result.stderr, readdirSync(root)],
    [0, '', []]
  )

  // "A project with its own copy of the hook": told at most once, by a copy that does.
  const worktree = scratchWorktree('goal-own-copy')
  worktree.settings(ownHooks)
  worktree.hook('PostToolUse', ran(proposing), ['--plugin'])
  assert.notEqual(worktree.told('PostToolUse', ran(proposing)), '')
})

test('tells Claude to set the goal also where the run fails to log', () => {
  const worktree = scratchWorktree('goal-no-log', { errors: true })
  worktree.hook('PostToolUse', ran('ls'))
  worktree.breakState()
  assert.notEqual(worktree.told('PostToolUse', ran(proposing)), '')
  assert.match(worktree.errors().join('\n'), /SyntaxError/)
})

test('logs a turn in which it told Claude of the goal as any other, with its times and tokens', () => {
  // "The log goes on". Claude Code adds what a hook tells Claude to the transcript, right after the call's result.
  const turn = (name, command) => {
    const worktree = scratchWorktree(name)
    worktree.typed('/openspec-continue-change demo')
    worktree.hook('UserPromptSubmit', {
      prompt: '/openspec-continue-change demo',
    })
    worktree.wait(1000)
    worktree.answer({ id: 'r1', calls: { a: 'Bash' } })
    const told = worktree.told('PostToolUse', {
      ...ran(command),
      tool_use_id: 'a',
    })
    worktree.result('a')
    if (told) {
      const { additionalContext } = JSON.parse(told).hookSpecificOutput
      worktree.add({
        type: 'attachment',
        attachment: {
          type: 'hook_additional_context',
          content: [additionalContext],
        },
      })
    }
    worktree.wait(2000)
    worktree.answer({ id: 'r2', calls: { b: 'Write' } })
    worktree.file('design.md', '# Design\n')
    worktree.hook('PostToolUse', { tool_name: 'Write', tool_use_id: 'b' })
    worktree.result('b')
    worktree.wait(3000)
    worktree.answer({ id: 'r3' })
    worktree.hook('Stop')
    return {
      told: told !== '',
      events: worktree.events(),
      lines: worktree.log(),
    }
  }
  const [told, plain] = [
    turn('goal-turn', proposing),
    turn('goal-turn-plain', 'ls'),
  ]
  assert.deepEqual(
    [told.told, plain.told, told.events],
    [true, false, plain.events]
  )
  assert.deepEqual(
    told.lines.map(({ use }) => use),
    plain.lines.map(({ use }) => use)
  )
  assert.ok(told.lines.some(({ use }) => use))
  for (const [n, { ms }] of told.lines.entries()) {
    assert.ok(
      Math.abs(ms - plain.lines[n].ms) < 2000,
      `line ${n}: ${ms} ms, ${plain.lines[n].ms} without the text`
    )
  }
})

test("keeps its state out of a Git repository that ignores nothing, and the change's log in it", () => {
  const worktree = scratchWorktree('git')
  worktree.git('init', '--quiet')
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer()
  worktree.hook('Stop')
  const untracked = worktree
    .git('status', '--porcelain', '--untracked-files=all')
    .split('\n')
    .filter(Boolean)
  assert.ok(untracked.includes('?? openspec/changes/demo/timing.jsonl'))
  assert.deepEqual(
    untracked.filter((line) => line.includes('openspec/.local')),
    []
  )
  assert.deepEqual(
    [worktree.has('openspec/.local/timing/state.json'), worktree.has('.orca')],
    [true, false]
  )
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

for (const [how, name, propose] of [
  [
    'command',
    'waits-merged-command',
    (worktree, bring) => {
      worktree.stop()
      bring()
      worktree.prompt('/openspec-propose another idea')
    },
  ],
  [
    'skill',
    'waits-merged-skill',
    (worktree, bring) => {
      bring()
      worktree.skill('openspec-propose', 'another idea')
    },
  ],
])
  test(`keeps the propose phase of a ${how} for its change when the session ticks one that came just before`, () => {
    const worktree = scratchWorktree(name)
    worktree.prompt('what is left to do?')
    worktree.bash()
    propose(worktree, () => {
      worktree.newChange('merged')
      worktree.tasks('merged')
    })
    worktree.wait(10_000)
    worktree.bash(() => worktree.tasks('merged', '1.1'))
    worktree.bash(() => worktree.scaffold('idea'), 'openspec new change idea')
    worktree.wait(30_000)
    worktree.stop()
    assert.equal(worktree.events('merged'), 'prompt task')
    assert.equal(worktree.events('idea'), 'prompt phase:propose stop')
    near(worktree.busy('idea'), 40_000)
  })

test('keeps a propose phase for its change when the session explores on and ticks one that was there', () => {
  const worktree = scratchWorktree('waits-explored-on')
  worktree.tasks('demo')
  worktree.prompt('/openspec-propose another idea')
  worktree.wait(10_000)
  worktree.stop()
  worktree.prompt('/openspec-explore')
  worktree.wait(5000)
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  worktree.stop()
  worktree.prompt('/openspec-propose')
  worktree.bash(() => worktree.newChange('idea'))
  worktree.stop()
  assert.equal(worktree.events('demo'), 'prompt task stop')
  assert.equal(
    worktree.events('idea'),
    'prompt phase:propose stop prompt phase:explore stop prompt phase:propose artifact stop'
  )
  near(worktree.busy('idea'), 15_000)
})

test('keeps explore time for its change when the session edits the one whose archive it put off', () => {
  const worktree = scratchWorktree('waits-put-off-edited')
  worktree.tasks('demo')
  worktree.prompt('/openspec-explore an idea')
  worktree.wait(10_000)
  worktree.stop()
  worktree.prompt('/openspec-archive-change demo')
  worktree.bash(undefined, 'openspec status --change demo')
  worktree.stop()
  worktree.prompt('tick the last task first')
  worktree.bash(() => worktree.tasks('demo', '1.1'))
  worktree.stop()
  worktree.prompt('/openspec-propose')
  worktree.bash(() => worktree.newChange('idea'))
  worktree.stop()
  assert.equal(
    worktree.events('demo'),
    'prompt phase:archive stop prompt task stop'
  )
  assert.equal(
    worktree.events('idea'),
    'prompt phase:explore stop prompt phase:propose artifact stop'
  )
  near(worktree.busy('idea'), 10_000)
})

test('has what waits go to a change that was there and that the session edits, once its skill is for an existing one', () => {
  const worktree = scratchWorktree('waits-for-existing')
  worktree.tasks('demo')
  worktree.prompt('/openspec-propose an idea')
  worktree.wait(10_000)
  worktree.stop()
  worktree.prompt('/openspec-continue-change')
  worktree.wait(5000)
  worktree.bash(() => worktree.file('design.md', '# Design\n'))
  worktree.stop()
  assert.equal(
    worktree.events(),
    'prompt phase:propose stop prompt phase:propose artifact stop'
  )
  near(worktree.busy(), 15_000)
})

test('moves explore time that waited for its change under an earlier version into the log of that change', () => {
  const worktree = scratchWorktree('update-explore', { change: null })
  worktree.typed('<command-name>/openspec-explore</command-name>')
  worktree.hook('UserPromptSubmit', { prompt: '/openspec-explore' })
  worktree.wait(10_000)
  worktree.answer({ id: 'r1' })
  worktree.hook('Stop')
  worktree.earlierState()
  worktree.earlier()
  worktree.typed('capture it')
  worktree.hook('UserPromptSubmit', { prompt: 'capture it' })
  worktree.newChange('captured')
  worktree.answer({ id: 'r2', calls: { a: 'Write' } })
  worktree.hook('PostToolUse', { tool_name: 'Write', tool_use_id: 'a' })
  assert.equal(
    worktree.events('captured'),
    'prompt phase:explore stop prompt artifact'
  )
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
  worktree.earlierState('demo')
  worktree.earlier()
  worktree.wait(20_000)
  worktree.answer({ id: 'r2' })
  worktree.hook('Stop')
  assert.equal(worktree.events(), 'prompt phase:apply task stop')
  const stop = worktree.log().at(-1)
  near(stop.ms, 20_000)
  assert.deepEqual(stop.use, [request])
})

test('gives the one current change that an earlier version kept to the session that logged last', () => {
  const worktree = scratchWorktree('update-current')
  const other = worktree.other()
  worktree.newChange('other')
  other.prompt('/openspec-apply-change other')
  other.stop()
  worktree.prompt(apply)
  worktree.stop()
  worktree.earlierState('demo')
  worktree.prompt('go on')
  worktree.stop()
  assert.equal(
    worktree.bySession('demo'),
    'A: prompt phase:apply stop prompt stop'
  )
  assert.equal(worktree.bySession('other'), 'B: prompt phase:apply stop')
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
  assert.deepEqual(
    [worktree.has('openspec/.local/timing/state.json'), worktree.has('.orca')],
    [true, false]
  )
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
  assert.equal(
    worktree.events(),
    'prompt phase:apply stop prompt phase:apply stop'
  )
  const stop = worktree.log().at(-1)
  near(stop.ms, 10_000)
  assert.deepEqual(stop.use, [request])
})

test('keeps the state of an earlier version when several runs find it at once, as after calls made together', async () => {
  const worktree = scratchWorktree('update-at-once')
  const calls = {
    a: 'Bash',
    b: 'Bash',
    c: 'Bash',
    d: 'Bash',
    e: 'Bash',
    f: 'Bash',
  }
  worktree.typed(applyEntry)
  worktree.hook('UserPromptSubmit', { prompt: apply })
  worktree.answer({ id: 'r1', calls })
  worktree.earlier()
  await worktree.hooksAtOnce(
    'PostToolUse',
    Object.entries(calls).map(([id, tool]) => ({
      tool_name: tool,
      tool_use_id: id,
    }))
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
  const input = JSON.stringify({
    session_id: session,
    cwd: root,
    hook_event_name: 'UserPromptSubmit',
    prompt: apply,
  })
  const env = { ...process.env, CLAUDE_PROJECT_DIR: root }
  const result = spawnSync(process.execPath, [hookPath, '--plugin'], {
    input,
    env,
    encoding: 'utf8',
  })
  assert.deepEqual([result.status, result.stdout + result.stderr], [0, ''])
  assert.deepEqual(readdirSync(root), [])
})

/** Checks a time that the real clock stretches by the hook's own runs: `expected` ms, or up to 2 s more. */
function near(actual, expected) {
  assert.ok(
    actual >= expected && actual < expected + 2000,
    `${actual} ms is not about ${expected} ms`
  )
}

/**
 * A worktree in the scratch folder, with the change `change` and an empty transcript (none with
 * `transcript: false`). Its clock, the hook's included, runs ahead of the real one after `wait()`. With
 * `errors`, the hook may log to errors.log, which `errors()` gives. `env` changes the hook's environment. `of`,
 * a worktree with a commit, makes this one a linked worktree of its repository, on that commit.
 */
function scratchWorktree(
  name,
  { change = 'demo', transcript = true, errors = false, env = {}, of } = {}
) {
  const root = join(scratch, name)
  // Two tests in one folder would read each other's log.
  assert.ok(!existsSync(root), `two tests use the scratch worktree "${name}"`)
  const changesDir = join(root, 'openspec', 'changes')
  const stateDir = join(root, 'openspec', '.local', 'timing')
  const errorsPath = join(stateDir, 'errors.log')
  let ahead = 0
  let made = 0
  // The files and folders that the test changed since the last call, which the next call's input names.
  let changed = []
  const now = () => new Date(Date.now() + ahead).toISOString()
  const answered = ({ id, calls = {}, at = now() }) => {
    const content = Object.entries(calls).map(([call, tool]) => ({
      type: 'tool_use',
      id: call,
      name: tool,
      input: {},
    }))
    const message = {
      role: 'assistant',
      content,
      ...(id ? { id, model: request.model, usage } : {}),
    }
    return {
      type: 'assistant',
      timestamp: at,
      ...(id ? { effort: request.effort } : {}),
      message,
    }
  }
  // A path under openspec/changes/ that the test is about to change.
  const changing = (...path) => {
    changed.push(join(changesDir, ...path))
    return join(changesDir, ...path)
  }
  const newChange = (folder, proposal = '# Proposal\n') => {
    mkdirSync(join(changesDir, folder), { recursive: true })
    writeFileSync(changing(folder, 'proposal.md'), proposal)
  }
  const tasks = (folder, ...done) => {
    const lines = ['1.1', '1.2'].map(
      (id) => `- [${done.includes(id) ? 'x' : ' '}] ${id} Task\n`
    )
    writeFileSync(changing(folder, 'tasks.md'), lines.join(''))
  }
  // Runs Git without the settings of whoever runs the tests, such as one that signs each commit.
  const git = (...args) => {
    const [name, email, date] = [
      'Test',
      'test@example.com',
      `${Math.floor(Date.parse(now()) / 1000)} +0000`,
    ]
    const author = {
      GIT_AUTHOR_NAME: name,
      GIT_AUTHOR_EMAIL: email,
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: name,
      GIT_COMMITTER_EMAIL: email,
      GIT_COMMITTER_DATE: date,
    }
    const env = {
      ...process.env,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      ...author,
    }
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', env })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  // A change's folder in the archive, named as the OpenSpec CLI does: a name that starts with a date gets no other.
  const archiveOf = (name) =>
    `archive/${/^\d{4}-\d{2}-\d{2}-/.test(name) ? name : `2026-12-19-${name}`}`
  const log = (folder = change) => {
    const path = join(changesDir, folder, 'timing.jsonl')
    if (!existsSync(path)) return []
    return readFileSync(path, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  }
  // The input of the call that made the changes since the last one: a command that names them, or the file it wrote.
  const callInput = (tool) => {
    const paths = changed
    changed = []
    return tool === 'Bash'
      ? { command: ['node edit.mjs', ...paths].join(' ') }
      : { file_path: paths.at(-1) }
  }
  const logged = () =>
    existsSync(errorsPath)
      ? readFileSync(errorsPath, 'utf8').split('\n').filter(Boolean)
      : []
  const commit = () => {
    if (!existsSync(join(root, '.git'))) git('init', '--quiet')
    git('add', '--all')
    git('commit', '--quiet', '--message', 'Commit')
  }
  const archive = (name = change) => {
    const folder = archiveOf(name)
    mkdirSync(join(changesDir, 'archive'), { recursive: true })
    renameSync(changing(name), changing(folder))
    return folder
  }
  of?.git('worktree', 'add', '--quiet', '--detach', root)
  mkdirSync(changesDir, { recursive: true })
  if (change) newChange(change)
  changed = []
  const transcriptPath = join(root, 'transcript.jsonl')
  if (transcript) writeFileSync(transcriptPath, '')
  // What a session does in the worktree, the one with this id: its transcript, and the hook's runs for it.
  const sessionOf = (id, transcriptPath) => {
    const entry = (fields) =>
      `${JSON.stringify({ sessionId: id, timestamp: now(), ...fields })}\n`
    const add = (fields) => appendFileSync(transcriptPath, entry(fields))
    // Writes entries now, or `delay` ms from now from another process, as the hook blocks this one.
    const write = (entries, delay) => {
      const text = entries.map(entry).join('')
      if (delay === undefined) return appendFileSync(transcriptPath, text)
      const append = `require('node:fs').appendFileSync(${JSON.stringify(transcriptPath)}, ${JSON.stringify(text)})`
      spawn(process.execPath, ['-e', `setTimeout(() => ${append}, ${delay})`], {
        stdio: 'ignore',
      })
    }
    const typed = (text) => {
      const at = now()
      const [, command, args] = /^\/(\S+)\s*([\s\S]*)$/.exec(text) ?? []
      const content = command
        ? `<command-name>/${command}</command-name>\n<command-args>${args}</command-args>`
        : text
      add({
        type: 'user',
        origin: { kind: 'human' },
        timestamp: at,
        message: { role: 'user', content },
      })
      return at
    }
    // What Claude Code gives the hook on an event.
    const given = (event, fields) => ({
      input: JSON.stringify({
        session_id: id,
        transcript_path: transcriptPath,
        cwd: root,
        hook_event_name: event,
        ...(event.startsWith('PostToolUse')
          ? { tool_input: callInput(fields.tool_name) }
          : {}),
        ...fields,
      }),
      env: { ...process.env, CLAUDE_PROJECT_DIR: root, ...env },
    })
    const told = (event, fields = {}, args = []) => {
      const moved = ahead > 0 ? ['--import', clock(ahead)] : []
      const result = spawnSync(
        process.execPath,
        [...moved, hookPath, ...args],
        {
          ...given(event, fields),
          encoding: 'utf8',
        }
      )
      assert.deepEqual([result.status, result.stderr], [0, ''])
      if (!errors) assert.deepEqual(logged(), [])
      return result.stdout
    }
    const hook = (event, fields, args) =>
      assert.equal(told(event, fields, args), '')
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
        message: {
          role: 'user',
          content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }],
        },
        permissionDecision: { source: 'config', decision: 'accept' },
      })
    return {
      /**
       * Runs the hook on a Claude Code event as Claude Code does, with `args` after its path, and checks that it
       * logged no error and printed nothing.
       */
      hook,
      /** The same, but returns what the hook printed, which Claude Code reads as what to tell Claude. */
      told,
      /**
       * Makes a Bash call that does `work`, from the request that calls it to its result, with the hook that runs after
       * it, `event`. Its command is `command`, else one that names the files that `work` changes, and the session is in
       * `folder` of the worktree then. `work` may make calls of another session, or of this one, which then run at the
       * same time. Returns what `work` does.
       */
      bash(
        work = () => undefined,
        command,
        { event = 'PostToolUse', folder = '' } = {}
      ) {
        // The answer that makes the call takes a moment.
        ahead += 100
        const id = call('Bash')
        const began = Date.now() + ahead
        const before = changed
        changed = []
        const done = work()
        const ran = Date.now() + ahead - began
        const named = command ? { tool_input: { command } } : {}
        hook(event, {
          tool_name: 'Bash',
          tool_use_id: id,
          duration_ms: ran,
          cwd: join(root, folder),
          ...named,
        })
        changed = before
        result(id)
        return done
      },
      /** Makes a Skill call, from the request that calls it to its result, with the hook that runs before it. */
      skill(skill, args) {
        const id = call('Skill')
        hook('PreToolUse', {
          tool_name: 'Skill',
          tool_use_id: id,
          tool_input: { skill, args },
        })
        result(id)
      },
      /** Starts a turn with a prompt: writes it to the transcript, and runs the hook. */
      prompt(text) {
        typed(text)
        hook('UserPromptSubmit', { prompt: text })
      },
      /** Ends a turn with an answer, and runs the hook. */
      stop() {
        made += 1
        write([answered({ id: `request-${made}` })])
        hook('Stop')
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
            const done = (error, stdout, stderr) =>
              resolve([error, stdout + stderr])
            execFile(process.execPath, args, { env }, done).stdin.end(input)
          })
        })
        for (const result of await Promise.all(results))
          assert.deepEqual(result, [null, ''])
        assert.deepEqual(logged(), [])
      },
      /** Writes an entry to the transcript, timed now unless it says when. */
      add,
      /**
       * Writes a prompt to the transcript as Claude Code does when its turn starts, a slash command in the form that it
       * records, and returns its time.
       */
      typed,
      /**
       * Writes to the transcript what happens to the prompts that wait, as Claude Code does: one goes in (`enqueue`),
       * leaves for a turn of its own (`dequeue`) or for the running one (`remove`), or all go back to the input box
       * (`popAll`).
       */
      queue(...operations) {
        for (const operation of operations)
          add({ type: 'queue-operation', operation })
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
        write(
          [
            ...(Object.keys(fields).length > 0 ? [answered(fields)] : []),
            interrupt,
          ],
          delay
        )
      },
      /** Writes the start of a call to the transcript. */
      started: (id) => add({ type: 'call-started', toolUseId: id }),
      /** Writes a call's result to the transcript, as approved by the settings. */
      result,
      /** Empties the transcript, as a new one in its place is. */
      restart: () => writeFileSync(transcriptPath, ''),
    }
  }
  const other = (letter = 'b') => {
    const path = join(root, `${letter}.jsonl`)
    writeFileSync(path, '')
    return sessionOf(`${letter.repeat(8)}-1111-2222-3333-444455556666`, path)
  }
  return {
    ...sessionOf(session, transcriptPath),
    /**
     * Another session in the worktree, which does what the worktree's own does, with a transcript of its own. Its id
     * starts with `letter`.
     */
    other,
    /** The session that `/clear` starts in place of the worktree's own, which its transcript's start names. */
    cleared() {
      const next = other()
      next.add({
        type: 'derived-from',
        sessions: [{ type: 'claude_code_session', id: session, via: 'clear' }],
      })
      return next
    },
    /** The lines of errors.log. */
    errors: logged,
    /** Runs Git in the worktree, and returns what it prints. */
    git,
    /** Commits everything in the worktree, which this makes a Git repository unless it is one. */
    commit,
    /** Makes a branch with a new change, named after it, with task 1.2 ticked, and stays on this one. */
    branch(folder) {
      if (!existsSync(join(root, '.git'))) commit()
      git('switch', '--quiet', '--create', folder)
      newChange(folder)
      tasks(folder, '1.2')
      git('add', 'openspec')
      git('commit', '--quiet', '--message', 'Add a change')
      git('switch', '--quiet', '-')
      changed = []
    },
    /** Merges a branch into this one. */
    merge: (branch) => git('merge', '--quiet', branch),
    /** What `git status` lists under openspec/. */
    uncommitted: () =>
      git('status', '--porcelain', '--untracked-files=all', '--', 'openspec'),
    /** Whether the worktree has a file or a folder at `path`. */
    has: (path) => existsSync(join(root, path)),
    /** The files in a folder of the worktree and in its subfolders, as { path: text }. */
    files(folder) {
      const dir = join(root, folder)
      const paths = readdirSync(dir, { recursive: true }).filter((path) =>
        statSync(join(dir, path)).isFile()
      )
      return Object.fromEntries(
        paths.map((path) => [path, readFileSync(join(dir, path), 'utf8')])
      )
    },
    /**
     * Puts the hook's files where an earlier version kept them, in .orca/, as if that one had run until now,
     * next to `others`, files of Orca's as { name: text }.
     */
    earlier(others = {}) {
      mkdirSync(join(root, '.orca'))
      renameSync(stateDir, join(root, '.orca', 'openspec-timing'))
      rmdirSync(dirname(stateDir))
      for (const [name, text] of Object.entries(others))
        writeFileSync(join(root, '.orca', name), text)
    },
    /** Runs `fn` while the hook can't save its state. */
    unsaved(fn) {
      const path = join(stateDir, 'state.json')
      chmodSync(path, 0o444)
      try {
        fn()
      } finally {
        chmodSync(path, 0o644)
      }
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
    /** Moves the clock `ms` ahead, as if that much time had passed. */
    wait(ms) {
      ahead += ms
    },
    /** Adds a change, with its proposal, or gives the one it has another. */
    newChange,
    /** Makes the folder of a new change, as `openspec new change` does. */
    scaffold(folder) {
      mkdirSync(join(changesDir, folder))
      writeFileSync(
        join(changesDir, folder, '.openspec.yaml'),
        'schema: spec-driven\n'
      )
    },
    /** Writes a change's tasks.md, with the tasks 1.1 and 1.2, ticked where they are named. */
    tasks,
    /** Writes a file of the project's Claude Code settings: an object as JSON, a text as it is. */
    settings(content, file = 'settings.json') {
      mkdirSync(join(root, '.claude'), { recursive: true })
      writeFileSync(
        join(root, '.claude', file),
        typeof content === 'string' ? content : JSON.stringify(content)
      )
    },
    /** The text of the change's .openspec.yaml, after writing `text` to it where given. */
    metadata(text) {
      const path = join(changesDir, change, '.openspec.yaml')
      if (text !== undefined) writeFileSync(path, text)
      return readFileSync(path, 'utf8')
    },
    /** Leaves the hook's state unreadable, as after a write cut short. */
    breakState: () => writeFileSync(join(stateDir, 'state.json'), '{ "files":'),
    /** Writes a file of the worktree's change. */
    file: (file, text) => writeFileSync(changing(change, file), text),
    /** Puts a folder where a file of the worktree's change goes, which the hook can't read as that file. */
    folder: (file) => mkdirSync(changing(change, file)),
    /** Removes a file or a folder of the worktree's change. */
    remove: (file) => rmSync(changing(change, file), { recursive: true }),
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
    /** Gives the worktree's change another name, by which `log()` and the like go on to know it only if they are told. */
    rename: (folder) => renameSync(changing(change), changing(folder)),
    /** Moves the worktree's change back from the archive. */
    restore: () => renameSync(changing(archiveOf(change)), changing(change)),
    /**
     * Puts the hook's state in the form of an earlier version, which kept one `current` change for the whole worktree,
     * an archived one too, and of the sessions that wait only their ids.
     */
    earlierState(current) {
      const path = join(stateDir, 'state.json')
      const { turns, files, queued, spent, pending } = JSON.parse(
        readFileSync(path, 'utf8')
      )
      for (const [id, { start, phase, size, logged }] of Object.entries(turns))
        turns[id] = { start, phase, size, logged }
      for (const id of Object.keys(pending)) pending[id] = true
      writeFileSync(
        path,
        JSON.stringify({ turns, files, queued, spent, pending, current })
      )
    },
    /** Takes the cursors out of the hook's state, as it was before the hook kept any. */
    forget() {
      const path = join(stateDir, 'state.json')
      writeFileSync(
        path,
        JSON.stringify({
          ...JSON.parse(readFileSync(path, 'utf8')),
          spent: undefined,
        })
      )
    },
    /** The events logged for a change, the one the worktree started with unless named. */
    log,
    /** A change's busy time in ms, as `busyTime()` in timing.ts adds it up: none without a prompt in its log. */
    busy: (folder = change) =>
      log(folder).some(({ e }) => e === 'prompt')
        ? log(folder).reduce((sum, { ms }) => sum + ms, 0)
        : undefined,
    /** The events logged for a change, in order, as their names with their phase: "prompt phase:apply stop". */
    events: (folder = change) =>
      log(folder)
        .map((event) => (event.phase ? `${event.e}:${event.phase}` : event.e))
        .join(' '),
    /** The same, each run of a session's events after its letter, B for the other: "A: prompt phase:apply B: stop". */
    bySession: (folder = change) =>
      log(folder)
        .map(({ e, phase, s }, n, events) => {
          const event = phase ? `${e}:${phase}` : e
          return s === events[n - 1]?.s
            ? event
            : `${s[0].toUpperCase()}: ${event}`
        })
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
