import {
  appendFile,
  chmod,
  mkdir,
  rm,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises'
import { assert, test } from 'orca/testing'
import { withWorktree } from '../testing'
import { readSessions, sessionsMemory } from './sessions'

/** A log's line of the session `s` at `time` on 2026-12-24. */
const line = (s: string, time: string, e = 'prompt') =>
  `${JSON.stringify({ t: `2026-12-24T${time}:00.000Z`, s, e, ms: 0 })}\n`

/** What `readSessions` finds in the worktree at `path`, as plain JSON, with a memory of its own unless given. */
const sessionsIn = (path: string, memory = sessionsMemory()) =>
  Object.fromEntries(readSessions(`${path}/openspec/changes`, memory))

test('gives each session its changes, active and archived, the one it logged on last first', async () => {
  await withWorktree(
    {
      'openspec/changes/add-scan/timing.jsonl':
        line('aaaaaaaa', '10:00') + line('aaaaaaaa', '12:00', 'stop'),
      'openspec/changes/add-panel/timing.jsonl':
        line('aaaaaaaa', '11:00') + line('bbbbbbbb', '09:00'),
      'openspec/changes/no-log/proposal.md': '# Proposal',
      'openspec/changes/archive/2026-12-20-old/timing.jsonl':
        line('bbbbbbbb', '08:00') + line('cccccccc', '08:30'),
    },
    async (path) => {
      assert.deepEqual(sessionsIn(path), {
        aaaaaaaa: ['add-scan', 'add-panel'],
        bbbbbbbb: ['add-panel', 'archive/2026-12-20-old'],
        cccccccc: ['archive/2026-12-20-old'],
      })
    }
  )
})

test("passes over a log's broken lines, and a log without a good one", async () => {
  await withWorktree(
    {
      'openspec/changes/mixed/timing.jsonl': `{"t":"2026-12-24T1\nnull\n{"s":"dddddddd"}\n${line('aaaaaaaa', '10:00')}`,
      'openspec/changes/broken/timing.jsonl': 'not JSON\n',
      'openspec/changes/empty/timing.jsonl': '',
    },
    async (path) => assert.deepEqual(sessionsIn(path), { aaaaaaaa: ['mixed'] })
  )
})

test('gives none without a `changes` folder', async () => {
  await withWorktree({ 'openspec/config.yaml': '' }, async (path) =>
    assert.deepEqual(sessionsIn(path), {})
  )
})

test('follows no link, to a log, a change, the archive or the changes, and reads no folder as a log', async () => {
  const log = line('aaaaaaaa', '10:00')
  await withWorktree(
    {
      'outside/timing.jsonl': log,
      'outside/2026-12-20-old/timing.jsonl': log,
      'openspec/changes/real/proposal.md': '# Proposal',
      'openspec/changes/folder/timing.jsonl/notes.md': log,
      'openspec/changes/timing.jsonl': log,
    },
    async (path) => {
      const changes = `${path}/openspec/changes`
      await symlink(
        `${path}/outside/timing.jsonl`,
        `${changes}/real/timing.jsonl`
      )
      await symlink(`${path}/outside`, `${changes}/linked`)
      await symlink(`${path}/outside`, `${changes}/archive`)
      assert.deepEqual(sessionsIn(path), {})
      await symlink(`${path}/outside`, `${path}/linked-changes`)
      assert.deepEqual(
        [...readSessions(`${path}/linked-changes`, sessionsMemory())],
        []
      )
    }
  )
})

test('opens no log again that is as the last read found it, and reads one that changed', async () => {
  const [scan, panel] = [
    'openspec/changes/add-scan/timing.jsonl',
    'openspec/changes/archive/old/timing.jsonl',
  ]
  await withWorktree(
    { [scan]: line('aaaaaaaa', '10:00'), [panel]: line('bbbbbbbb', '10:00') },
    async (path) => {
      const memory = sessionsMemory()
      const before = sessionsIn(path, memory)
      assert.deepEqual(before, {
        aaaaaaaa: ['add-scan'],
        bbbbbbbb: ['archive/old'],
      })
      // Opening either would fail now.
      for (const log of [scan, panel]) await chmod(`${path}/${log}`, 0o000)
      assert.deepEqual(sessionsIn(path, memory), before)
      // A read without the memory opens them.
      assert.throws(() => sessionsIn(path), /EACCES/)
      // A line more, as the hook adds them: only that log is opened.
      await chmod(`${path}/${scan}`, 0o644)
      await appendFile(`${path}/${scan}`, line('bbbbbbbb', '11:00'))
      assert.deepEqual(sessionsIn(path, memory), {
        aaaaaaaa: ['add-scan'],
        bbbbbbbb: ['add-scan', 'archive/old'],
      })
      // As long as before, but written later.
      await writeFile(
        `${path}/${scan}`,
        line('aaaaaaaa', '10:00') + line('cccccccc', '11:00')
      )
      await utimes(`${path}/${scan}`, new Date(), new Date(Date.now() + 5000))
      assert.deepEqual(sessionsIn(path, memory), {
        aaaaaaaa: ['add-scan'],
        bbbbbbbb: ['archive/old'],
        cccccccc: ['add-scan'],
      })
    }
  )
})

test('forgets a log that went away, also as its change is archived', async () => {
  const log = line('aaaaaaaa', '10:00')
  await withWorktree(
    { 'openspec/changes/add-scan/timing.jsonl': log },
    async (path) => {
      const changes = `${path}/openspec/changes`
      const memory = sessionsMemory()
      assert.deepEqual(sessionsIn(path, memory), { aaaaaaaa: ['add-scan'] })
      await rm(`${changes}/add-scan`, { recursive: true })
      assert.deepEqual(sessionsIn(path, memory), {})
      assert.equal(memory.logs.size, 0)
      await mkdir(`${changes}/archive/2026-12-24-add-scan`, { recursive: true })
      await writeFile(
        `${changes}/archive/2026-12-24-add-scan/timing.jsonl`,
        log
      )
      assert.deepEqual(sessionsIn(path, memory), {
        aaaaaaaa: ['archive/2026-12-24-add-scan'],
      })
    }
  )
})
