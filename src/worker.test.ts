// Runs src/worker.ts's activate(orca) with the orca object Orca passes, over a mock host whose
// focused workspace and workspace list each test sets, and folders made for the test.
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as main from './worker'

/** The context `workspace.readContext` answers for a focused workspace with the given id. */
function focused(workspaceId?: string) {
  return { ...(workspaceId ? { workspaceId } : {}), branch: 'main', displayName: 'main', terminals: [] }
}

/** A `workspace.list` row. */
function row(id: string, path: string, hostId: string | null = 'local') {
  return { id, kind: 'worktree', name: 'main', project: 'app', path, branch: 'main', hostId }
}

/** The worker over a host focused on `context`, listing `rows`. */
function mountOver(context: unknown, rows: unknown[] = [], truncated = false) {
  const host = mockHost({
    results: { 'workspace.readContext': context, 'workspace.list': { workspaces: rows, truncated } }
  })
  return mountWorker(main, { host })
}

/** Runs `use` on a new temporary worktree folder holding `files` (path → text), and removes it after. */
async function withWorktree(files: Record<string, string>, use: (path: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(`${tmpdir()}/openspec-worker-`)
  try {
    for (const [path, text] of Object.entries(files)) {
      const full = `${root}/${path}`
      await mkdir(full.slice(0, full.lastIndexOf('/')), { recursive: true })
      await writeFile(full, text)
    }
    await use(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test("answers no-worktree when no workspace is focused, or Orca doesn't give its id", async () => {
  for (const context of [null, focused()]) {
    const worker = await mountOver(context, [row('identity:app::/repo', '/repo')])
    assert.deepEqual(await worker.request('openspec.changes'), { kind: 'no-worktree' })
    assert.deepEqual(worker.logs, [])
    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  }
})

test('answers no-worktree, and logs it, when the workspace list has no row for the focused one', async () => {
  const worker = await mountOver(focused('identity:app::/gone'), [row('identity:app::/repo', '/repo')], true)
  assert.deepEqual(await worker.request('openspec.changes'), { kind: 'no-worktree' })
  assert.deepEqual(worker.logs, ['openspec.changes: workspace.list has no workspace identity:app::/gone (the list was cut short)'])
  await worker.deactivate()
})

test('answers remote for a worktree on another host, without reading anything', async () => {
  for (const hostId of ['ssh:build-box', 'runtime:container']) {
    const worker = await mountOver(focused('identity:app::/repo'), [row('identity:app::/repo', '/nowhere', hostId)])
    assert.deepEqual(await worker.request('openspec.changes'), { kind: 'remote' })
    await worker.deactivate()
  }
})

test('answers no-openspec when the worktree has no `openspec` folder', async () => {
  await withWorktree({ 'README.md': '# App' }, async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [row('identity:app::wt', path)])
    assert.deepEqual(await worker.request('openspec.changes'), { kind: 'no-openspec' })
    await worker.deactivate()
  })
  // A file of that name is no folder either.
  await withWorktree({ openspec: 'not a folder' }, async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [row('identity:app::wt', path)])
    assert.deepEqual(await worker.request('openspec.changes'), { kind: 'no-openspec' })
    await worker.deactivate()
  })
})

test("answers the changes of a worktree on this machine, and none while `openspec` has no `changes` folder", async () => {
  await withWorktree(
    {
      'openspec/changes/add-scan/proposal.md': '# Proposal',
      'openspec/changes/add-scan/tasks.md': '## 1. Scan\n- [x] 1.1 Read\n- [ ] 1.2 Parse\n',
      'openspec/changes/archive/2026-01-01-old/tasks.md': '- [ ] 1.1 Archived\n'
    },
    async (path) => {
      // `local`, or no host at all, as for a folder of a project group on this machine.
      for (const hostId of ['local', null]) {
        const worker = await mountOver(focused('identity:app::wt'), [
          row('identity:app::other', '/elsewhere'),
          row('identity:app::wt', path, hostId)
        ])
        const answer = await worker.request('openspec.changes')
        assert.equal(answer.kind, 'changes')
        assert.deepEqual(
          answer.kind === 'changes'
            ? answer.changes.map((change) => [change.name, change.completedTasks, change.totalTasks, change.status])
            : [],
          [['add-scan', 1, 2, 'in-progress']]
        )
        await worker.deactivate()
      }
    }
  )
  await withWorktree({ 'openspec/config.yaml': 'schema: spec-driven\n' }, async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [row('identity:app::wt', path)])
    assert.deepEqual(await worker.request('openspec.changes'), { kind: 'changes', changes: [] })
    await worker.deactivate()
  })
})

test("rejects with the error's message when it can't read a folder", async () => {
  await withWorktree({ 'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Task\n' }, async (path) => {
    const changes = `${path}/openspec/changes`
    await chmod(changes, 0o000)
    try {
      const worker = await mountOver(focused('identity:app::wt'), [row('identity:app::wt', path)])
      // Orca hands the panel this message as an `action_failed` error.
      await assert.rejects(worker.request('openspec.changes'), /^Error: EACCES: permission denied, scandir '.*\/openspec\/changes'$/)
      await worker.deactivate()
    } finally {
      await chmod(changes, 0o755)
    }
  })
})
