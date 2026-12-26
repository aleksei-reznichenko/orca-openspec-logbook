// Tests for the transcript reading, which `pnpm run test:hooks` runs. Each one writes a transcript's entries
// as Claude Code does, as far as the reading looks at them and in the order Claude Code writes them, and
// checks what `spent()` counts.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import {
  appendFileSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { awaitEnd, spent } from './openspec-transcript.mjs'

const scratch = mkdtempSync(join(tmpdir(), 'openspec-transcript-'))
const summary =
  'This session is being continued from a previous conversation that ran out of context.'
const interrupt = [{ type: 'text', text: '[Request interrupted by user]' }]
let written = 0

after(() => rmSync(scratch, { recursive: true, force: true }))

/** The instant `seconds` after 10:00, in ms. */
const at = (seconds) => Date.parse('2026-12-19T10:00:00.000Z') + seconds * 1000
/** A cursor at a transcript's top that counts from 10:00. */
const top = { offset: 0, at: at(0) }

test("counts the time between a turn's entries, and not the gap before the turn's start", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(5, { id: 'r1', calls: { a: 'Bash' } })
  session.started(5.1, 'a')
  session.result(8, 'a')
  session.answer(12, { id: 'r2' })
  session.prompt(600)
  session.answer(603, { id: 'r3' })
  assert.equal(spent(session.path, top).ms, 15_000)
})

test('counts nothing for the gap before a local command, a "!" command or an answer Claude Code wrote itself', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  session.input(
    600,
    '<local-command-caveat>The command below was run directly</local-command-caveat>',
    {
      isMeta: true,
    }
  )
  session.input(600, '<command-name>/model</command-name>')
  session.input(
    600,
    '<local-command-stdout>Set model to Fable 5.2</local-command-stdout>'
  )
  session.input(900, '<bash-input>ls</bash-input>')
  session.input(901, '<bash-stdout>src</bash-stdout>')
  // What Claude Code before 2.1.352 wrote when the next prompt followed an interrupt.
  session.answer(1500, { model: '<synthetic>' })
  session.prompt(1500)
  session.answer(1505, { id: 'r2' })
  const { ms, use } = spent(session.path, top)
  assert.equal(ms, 15_000)
  assert.equal(use[0].req, 2, 'the answer Claude Code wrote is no request')
})

test('passes over a meta entry and a compact summary, whatever their stamps', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(20, 'a')
  // Stamped five minutes before the entries around it, as a summary made in the background is.
  session.input(-300, summary, { isCompactSummary: true })
  session.input(19.9, 'Base directory for this skill', { isMeta: true })
  session.answer(80, { id: 'r2' })
  // Written while nothing ran, an hour later.
  session.input(4000, summary, { isCompactSummary: true })
  session.prompt(5000)
  session.answer(5010, { id: 'r3' })
  assert.equal(spent(session.path, top).ms, 90_000)
})

test('leaves out the wait of a call the person approved, from its request to its start', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.started(70, 'a')
  session.result(75, 'a', 'user_temporary')
  assert.equal(spent(session.path, top).ms, 15_000)
})

test('keeps the time of a call the settings approved, however late it started', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.started(70, 'a')
  session.result(75, 'a', 'config')
  assert.equal(spent(session.path, top).ms, 75_000)
})

test("leaves out a question's wait, which runs to its result", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { q: 'AskUserQuestion' } })
  session.result(130, 'q', 'user_temporary')
  session.answer(133, { id: 'r2' })
  assert.equal(spent(session.path, top).ms, 13_000)
})

test("counts no wait for a call the person approved whose start isn't recorded", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(75, 'a', 'user_temporary')
  assert.equal(spent(session.path, top).ms, 75_000)
})

test('counts a request written as three entries once', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  session.answer(10.5, { id: 'r1' })
  session.answer(11, { id: 'r1', calls: { a: 'Bash' } })
  const { ms, use } = spent(session.path, top)
  assert.equal(ms, 11_000)
  assert.deepEqual(use, [
    {
      model: 'claude-opus-5-5',
      effort: 'high',
      req: 1,
      in: 10,
      out: 100,
      think: 40,
      read: 1000,
      w1h: 50,
    },
  ])
})

test('splits the usage by model, by effort and by fast mode, and leaves out counts of zero', () => {
  const session = transcript()
  const usage = {
    input_tokens: 3,
    output_tokens: 20,
    cache_read_input_tokens: 0,
    cache_creation: {},
  }
  session.prompt(0)
  session.answer(1, { id: 'r1', usage })
  session.answer(2, { id: 'r2', usage, effort: 'max' })
  session.answer(3, { id: 'r3', usage, model: 'claude-fable-5-2' })
  session.answer(4, { id: 'r4', usage: { ...usage, speed: 'fast' } })
  session.answer(5, {
    id: 'r5',
    usage: {
      ...usage,
      speed: 'standard',
      cache_creation: { ephemeral_5m_input_tokens: 7 },
    },
  })
  assert.deepEqual(spent(session.path, top).use, [
    {
      model: 'claude-opus-5-5',
      effort: 'high',
      req: 2,
      in: 6,
      out: 40,
      w5m: 7,
    },
    { model: 'claude-opus-5-5', effort: 'max', req: 1, in: 3, out: 20 },
    { model: 'claude-fable-5-2', effort: 'high', req: 1, in: 3, out: 20 },
    {
      model: 'claude-opus-5-5',
      effort: 'high',
      fast: true,
      req: 1,
      in: 3,
      out: 20,
    },
  ])
})

test("passes over a subagent's entries, and counts no usage for an entry that records none", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  session.answer(500, { id: 'side', isSidechain: true })
  session.input(
    501,
    [{ type: 'tool_result', tool_use_id: 'x', content: 'ok' }],
    { isSidechain: true }
  )
  session.answer(12, { usage: undefined })
  const { ms, use } = spent(session.path, top)
  assert.equal(ms, 12_000)
  assert.equal(use.length, 1)
  assert.equal(use[0].req, 1)
})

test("passes over the entries stamped before the cursor's instant", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  // A turn's start is stamped just before its hook's clock, which the cursor counts from.
  session.prompt(99.9)
  session.answer(105, { id: 'r2' })
  const { ms, use } = spent(session.path, { offset: 0, at: at(100) })
  assert.equal(ms, 5000)
  assert.equal(use[0].req, 1)
})

test('gives the same amounts in two reads as in one', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  session.answer(11, { id: 'r1', calls: { a: 'Bash' } })
  session.started(11.1, 'a')
  session.result(20, 'a')
  session.answer(30, { id: 'r2' })
  const whole = spent(session.path, top)
  // Cut between two entries of one request.
  const first = spent(session.path, top, { until: at(10) })
  const second = spent(session.path, first.cursor)
  assert.equal(whole.ms, 30_000)
  assert.deepEqual([first.ms, second.ms], [10_000, 20_000])
  assert.deepEqual(
    [first.use[0].req, second.use[0].req],
    [1, 1],
    'the request cut in two counts once'
  )
  assert.equal(whole.use[0].out, first.use[0].out + second.use[0].out)
  assert.deepEqual(second.cursor, whole.cursor)
})

test("counts up to the request of a call still unanswered, and leaves the call's wait out on the next read", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.started(70, 'a')
  const first = spent(session.path, top)
  assert.equal(first.ms, 10_000)
  assert.equal(first.use[0].req, 1, "the request's tokens are counted with it")
  assert.deepEqual(first.cursor.calls, {
    a: { at: at(10), name: 'Bash', started: at(70) },
  })
  session.result(75, 'a', 'user_temporary')
  session.answer(80, { id: 'r2' })
  const second = spent(session.path, first.cursor)
  assert.equal(second.ms, 10_000)
  assert.equal(second.cursor.calls, undefined)
})

test('leaves the entries later than an instant for the next read', () => {
  const session = transcript()
  session.prompt(0)
  // Claude Code writes an answer's entries after the start of a call that needed no approval.
  session.started(10.07, 'a')
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(12, 'a')
  session.answer(20, { id: 'r2' })
  const first = spent(session.path, top, { until: at(10.05) })
  assert.equal(
    first.ms,
    10_000,
    "a call's start stamped later doesn't end the read before the call's answer"
  )
  assert.equal(first.use[0].req, 1)
  const second = spent(session.path, first.cursor, { until: at(12) })
  assert.equal(second.ms, 2000)
  assert.deepEqual(second.use, [])
  assert.equal(spent(session.path, second.cursor).ms, 8000)
})

test('tells the wait of a call whose start is written before its request', () => {
  const session = transcript()
  session.prompt(0)
  // The person approved the first call while the answer went on to its second. Each start is written as
  // the call starts, and the answer's entries once the answer is complete.
  session.started(70, 'a')
  session.started(90.07, 'b')
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(75, 'a', 'user_temporary')
  session.answer(90, { id: 'r1', calls: { b: 'Write' } })
  session.result(92, 'b')
  assert.equal(
    spent(session.path, top).ms,
    32_000,
    'all but the minute from the request to the start'
  )
  // A read that ends between the starts and their request keeps them for it.
  const first = spent(session.path, top, { until: at(5) })
  assert.deepEqual(first.cursor.calls, {
    a: { started: at(70) },
    b: { started: at(90.07) },
  })
  assert.equal(first.ms + spent(session.path, first.cursor).ms, 32_000)
})

test("counts no wait for a result whose call's request wasn't read", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  const offset = statSync(session.path).size
  session.started(70, 'a')
  session.result(75, 'a', 'user_temporary')
  assert.equal(spent(session.path, { offset, at: at(60) }).ms, 15_000)
})

test("counts up to the clock for a call whose request isn't written yet, and counts that time once", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(12, 'a')
  // The next answer makes two calls. The first has run by 40.2, while the answer is still being made.
  session.started(40.07, 'b')
  const first = spent(session.path, top, {
    until: at(40.2),
    call: 'b',
    since: at(0),
  })
  assert.equal(first.ms, 40_200, 'the entries up to 12, then the clock')
  assert.equal(first.use[0].req, 1)
  assert.equal(first.cursor.ahead, at(40.2))
  session.answer(13, { id: 'r2' })
  session.answer(40, { id: 'r2', calls: { b: 'Edit' } })
  session.result(40.23, 'b')
  session.started(100.07, 'c')
  session.answer(100, { id: 'r2', calls: { c: 'Write' } })
  const second = spent(session.path, first.cursor, {
    until: at(100.2),
    call: 'c',
    since: at(0),
  })
  assert.equal(
    second.ms,
    59_800,
    'from the clock on, and only up to the request of a call that is written'
  )
  assert.equal(
    second.use[0].req,
    1,
    'the request counts, though its first entries count no time'
  )
  assert.equal(second.cursor.ahead, undefined)
  assert.equal(
    first.ms + second.ms,
    spent(session.path, top).ms,
    'as much as the entries alone count'
  )
})

test("counts such a call's time from its turn's start, when the transcript doesn't show that start yet", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  const { cursor } = spent(session.path, top)
  // The next turn starts at 600, and none of it is written when its first call's hook runs at 605.
  assert.equal(
    spent(session.path, cursor, { until: at(605), call: 'a', since: at(600) })
      .ms,
    5000
  )
  assert.equal(
    spent(session.path, cursor, { until: at(605) }).ms,
    0,
    'a read for no call counts entries only'
  )
})

test('reads a last line that was cut short again once it is whole', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  const size = statSync(session.path).size
  const line = JSON.stringify({
    timestamp: new Date(at(25)).toISOString(),
    type: 'assistant',
    message: { id: 'r2' },
  })
  appendFileSync(session.path, line.slice(0, 40))
  const first = spent(session.path, top)
  assert.equal(first.ms, 10_000)
  assert.equal(first.cursor.offset, size)
  appendFileSync(session.path, `${line.slice(40)}\n`)
  assert.equal(spent(session.path, first.cursor).ms, 15_000)
})

test("gives a reason and no amounts for an input of a kind it doesn't know", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  // A prompt as Claude Code before 2.1.352 wrote it: with no origin, it can't be told from other inputs.
  session.input(600, 'and now the tests')
  session.answer(605, { id: 'r2' })
  const result = spent(session.path, top)
  assert.match(
    result.reason,
    /its transcript has an input of no known kind, at 2026-12-19T10:10:00/
  )
  assert.deepEqual(Object.keys(result), ['reason'])
})

test('gives a reason and no amounts when, at a stop, the newest entry is more than 5 s older than the clock', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  assert.equal(spent(session.path, top, { stoppedAt: at(14) }).ms, 10_000)
  const result = spent(session.path, top, { stoppedAt: at(16) })
  assert.match(result.reason, /newest entry is 6 s older than the stop/)
  assert.deepEqual(Object.keys(result), ['reason'])
  // Nothing new since the last read is as old as that read.
  const { cursor } = spent(session.path, top)
  assert.match(
    spent(session.path, cursor, { stoppedAt: at(16) }).reason,
    /older than the stop/
  )
})

test('trips neither check on a compact summary, a meta entry, a local command or an interrupt', () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  session.input(-60, summary, { isCompactSummary: true })
  session.input(10, 'Base directory for this skill', { isMeta: true })
  session.input(12, interrupt)
  session.input(12.5, '<command-name>/clear</command-name>')
  const result = spent(session.path, top, { stoppedAt: at(13) })
  assert.equal(result.reason, undefined)
  assert.equal(result.ms, 12_000, 'the turn ran until its interrupt')
})

test("waits, at a stop, for the turn's last answer to be written", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1', calls: { a: 'Bash' } })
  session.result(12, 'a')
  assert.equal(
    awaitEnd(session.path, { patience: 0 }),
    false,
    'the newest entry is a result'
  )
  // Another process writes the answer in 150 ms, as the wait blocks this one.
  const answer = {
    timestamp: new Date(at(20)).toISOString(),
    type: 'assistant',
    message: { id: 'r2' },
  }
  const write = `require('node:fs').appendFileSync(${JSON.stringify(session.path)}, ${JSON.stringify(`${JSON.stringify(answer)}\n`)})`
  spawn(process.execPath, ['-e', `setTimeout(() => ${write}, 150)`], {
    stdio: 'ignore',
  })
  const began = Date.now()
  assert.equal(awaitEnd(session.path, { patience: 5000 }), true)
  assert.ok(
    Date.now() - began < 4000,
    'it stops waiting once the answer is there'
  )
  // What Claude Code writes after an answer doesn't hide it.
  session.input(20.1, 'Stop hook feedback', { isMeta: true })
  appendFileSync(
    session.path,
    `${JSON.stringify({ type: 'system', subtype: 'stop_hook_summary', timestamp: answer.timestamp })}\n`
  )
  assert.equal(awaitEnd(session.path, { patience: 0 }), true)
})

test("waits, at an interrupt, for the interrupt's mark and not for an answer", () => {
  const session = transcript()
  session.prompt(0)
  session.answer(10, { id: 'r1' })
  assert.equal(
    awaitEnd(session.path, { interrupted: true, patience: 0 }),
    false,
    'the newest entry is an answer'
  )
  session.input(12, [{ type: 'text', text: '[Request interrupted by user]' }])
  assert.equal(awaitEnd(session.path, { interrupted: true, patience: 0 }), true)
  assert.equal(
    awaitEnd(session.path, { patience: 0 }),
    false,
    'a turn that ended by itself ends in an answer'
  )
})

test("gives up waiting for a turn's last answer after its patience, and at once without a transcript", () => {
  const session = transcript()
  session.prompt(0)
  let began = Date.now()
  assert.equal(awaitEnd(session.path, { patience: 120 }), false)
  const waited = Date.now() - began
  assert.ok(waited >= 100 && waited < 1000, `waited ${waited} ms`)
  began = Date.now()
  assert.equal(awaitEnd(join(scratch, 'none.jsonl'), { patience: 5000 }), false)
  assert.ok(Date.now() - began < 1000)
})

test('gives a reason for a transcript that is missing, or shorter than the cursor says', () => {
  assert.match(
    spent(join(scratch, 'none.jsonl'), top).reason,
    /can't be read \(ENOENT\)/
  )
  const session = transcript()
  session.prompt(0)
  assert.match(
    spent(session.path, { offset: 100_000, at: at(0) }).reason,
    /shorter than when it was last read/
  )
})

/**
 * A transcript in the scratch folder. Its methods each add an entry stamped `seconds` after 10:00, with the
 * fields the reading looks at.
 */
function transcript() {
  written += 1
  const path = join(scratch, `${written}.jsonl`)
  const write = (seconds, entry) =>
    appendFileSync(
      path,
      `${JSON.stringify({ timestamp: new Date(at(seconds)).toISOString(), ...entry })}\n`
    )
  const input = (seconds, content, more) =>
    write(seconds, {
      type: 'user',
      message: { role: 'user', content },
      ...more,
    })
  writeFileSync(path, '')
  return {
    path,
    /** An input with the given content, and `more` as its other fields. */
    input,
    /** A prompt the person typed, which starts a turn. */
    prompt: (seconds) => input(seconds, 'go on', { origin: { kind: 'human' } }),
    /**
     * An entry of an answer to the request `id`, with its `calls` as { id: tool }. Unless given otherwise,
     * it is Opus 5.5's at high effort and records a usage.
     */
    answer(
      seconds,
      {
        id,
        calls = {},
        model = 'claude-opus-5-5',
        effort = 'high',
        isSidechain,
        ...more
      } = {}
    ) {
      const usage = 'usage' in more ? more.usage : standardUsage
      const content = [
        { type: 'text', text: 'On it.' },
        ...Object.entries(calls).map(([call, name]) => ({
          type: 'tool_use',
          id: call,
          name,
          input: {},
        })),
      ]
      write(seconds, {
        type: 'assistant',
        effort,
        isSidechain,
        message: { role: 'assistant', id, model, content, usage },
      })
    },
    /** The start of a call. */
    started: (seconds, id) =>
      write(seconds, { type: 'call-started', toolUseId: id }),
    /** A call's result, approved by the settings ("config") unless `source` says the person did. */
    result: (seconds, id, source = 'config') =>
      input(
        seconds,
        [{ type: 'tool_result', tool_use_id: id, content: 'ok' }],
        {
          permissionDecision: { source, decision: 'accept' },
        }
      ),
  }
}

const standardUsage = {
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
