// Runs src/worker.ts's activate(orca) with the orca object Orca passes, over a mock host whose
// focused workspace and workspace list each test sets, and folders made for the test.
import {
  chmod,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { homedir } from 'node:os'
import { env } from 'node:process'
import { assert, hostError, mockHost, mountWorker, test } from 'orca/testing'
import type {
  ArchiveAnswer,
  ChangesAnswer,
  ChatsAnswer,
  ListInput,
  Unchanged,
} from './shared/openspec'
import { withWorktree } from './testing'
import * as main from './worker'
import { readMode, readOwnVersion } from './worker'

/** The context `workspace.readContext` answers for a focused workspace with the given id. */
function focused(workspaceId?: string) {
  return {
    ...(workspaceId ? { workspaceId } : {}),
    branch: 'main',
    displayName: 'main',
    terminals: [],
  }
}

/** A `workspace.list` row. */
function row(id: string, path: string, hostId: string | null = 'local') {
  return {
    id,
    kind: 'worktree',
    name: 'main',
    project: 'app',
    path,
    branch: 'main',
    hostId,
  }
}

/** The id of the worktree most tests focus, which every answer about it names. */
const wt = 'identity:app::wt'

/** The worker over a host focused on `context`, listing `rows`. */
function mountOver(context: unknown, rows: unknown[] = [], truncated = false) {
  const host = mockHost({
    results: {
      'workspace.readContext': context,
      'workspace.list': { workspaces: rows, truncated },
    },
  })
  return mountWorker(main, { host })
}

/** Both requests: they look the focused worktree up the same way. */
const requests = ['openspec.changes', 'openspec.archive'] as const

type ListAnswer = ChangesAnswer | ArchiveAnswer | Unchanged

/** An answer without the version that names its list, which differs with every run of the worker. */
function unversioned(answer: ListAnswer): ListAnswer {
  if (answer.kind !== 'changes') return answer
  const { version: _, ...rest } = answer
  return rest
}

test("answers no-worktree when no workspace is focused, or Orca doesn't give its id", async () => {
  for (const context of [null, focused()]) {
    const worker = await mountOver(context, [
      row('identity:app::/repo', '/repo'),
    ])
    for (const request of requests) {
      assert.deepEqual(await worker.request(request), {
        kind: 'no-worktree',
        workspaceId: null,
      })
    }
    assert.deepEqual(worker.logs, [])
    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  }
})

test('answers no-worktree, and logs it, when the workspace list has no row for the focused one', async () => {
  const worker = await mountOver(
    focused('identity:app::/gone'),
    [row('identity:app::/repo', '/repo')],
    true
  )
  for (const request of requests) {
    assert.deepEqual(await worker.request(request), {
      kind: 'no-worktree',
      workspaceId: 'identity:app::/gone',
    })
  }
  assert.deepEqual(
    worker.logs,
    requests.map(
      (request) =>
        `${request}: workspace.list has no workspace identity:app::/gone (the list was cut short)`
    )
  )
  await worker.deactivate()
})

test('answers remote for a worktree on another host, without reading anything', async () => {
  for (const hostId of ['ssh:build-box', 'runtime:container']) {
    const worker = await mountOver(focused('identity:app::/repo'), [
      row('identity:app::/repo', '/nowhere', hostId),
    ])
    for (const request of requests)
      assert.deepEqual(await worker.request(request), {
        kind: 'remote',
        workspaceId: 'identity:app::/repo',
      })
    await worker.deactivate()
  }
})

test('answers no-openspec when the worktree has no `openspec` folder', async () => {
  await withWorktree({ 'README.md': '# App' }, async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [
      row('identity:app::wt', path),
    ])
    for (const request of requests)
      assert.deepEqual(await worker.request(request), {
        kind: 'no-openspec',
        workspaceId: wt,
      })
    await worker.deactivate()
  })
  // A file of that name is no folder either.
  await withWorktree({ openspec: 'not a folder' }, async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [
      row('identity:app::wt', path),
    ])
    for (const request of requests)
      assert.deepEqual(await worker.request(request), {
        kind: 'no-openspec',
        workspaceId: wt,
      })
    await worker.deactivate()
  })
})

test('answers the changes of a worktree on this machine, and none while `openspec` has no `changes` folder', async () => {
  await withWorktree(
    {
      'openspec/changes/add-scan/proposal.md': '# Proposal',
      'openspec/changes/add-scan/tasks.md':
        '## 1. Scan\n- [x] 1.1 Read\n- [ ] 1.2 Parse\n',
      'openspec/changes/archive/2026-01-01-old/tasks.md':
        '- [ ] 1.1 Archived\n',
    },
    async (path) => {
      // `local`, or no host at all, as for a folder of a project group on this machine.
      for (const hostId of ['local', null]) {
        const worker = await mountOver(focused('identity:app::wt'), [
          row('identity:app::other', '/elsewhere'),
          row('identity:app::wt', path, hostId),
        ])
        const answer = await worker.request('openspec.changes')
        assert.equal(answer.kind, 'changes')
        assert.deepEqual(
          answer.kind === 'changes'
            ? answer.changes.map((change) => [
                change.name,
                change.completedTasks,
                change.totalTasks,
                change.status,
              ])
            : [],
          [['add-scan', 1, 2, 'in-progress']]
        )
        await worker.deactivate()
      }
    }
  )
  await withWorktree(
    { 'openspec/config.yaml': 'schema: spec-driven\n' },
    async (path) => {
      const worker = await mountOver(focused('identity:app::wt'), [
        row('identity:app::wt', path),
      ])
      assert.deepEqual(unversioned(await worker.request('openspec.changes')), {
        kind: 'changes',
        changes: [],
        workspaceId: wt,
      })
      await worker.deactivate()
    }
  )
})

test("rejects with the error's message when it can't read a folder", async () => {
  await withWorktree(
    { 'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Task\n' },
    async (path) => {
      const changes = `${path}/openspec/changes`
      await chmod(changes, 0o000)
      try {
        const worker = await mountOver(focused('identity:app::wt'), [
          row('identity:app::wt', path),
        ])
        // Orca hands the panel this message as an `action_failed` error.
        await assert.rejects(
          worker.request('openspec.changes'),
          /^Error: EACCES: permission denied, scandir '.*\/openspec\/changes'$/
        )
        await worker.deactivate()
      } finally {
        await chmod(changes, 0o755)
      }
    }
  )
})

test("answers a worktree's archived changes, with how many older ones are left out, and none without an `archive` folder", async () => {
  await withWorktree(
    {
      'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Not archived\n',
      'openspec/changes/archive/2026-01-01-old/tasks.md':
        '- [x] 1.1 Done\n- [ ] 1.2 Left\n',
      'openspec/changes/archive/2026-01-02-newer/proposal.md': '# Proposal',
    },
    async (path) => {
      const worker = await mountOver(focused('identity:app::wt'), [
        row('identity:app::wt', path),
      ])
      const answer = await worker.request('openspec.archive')
      assert.deepEqual(
        answer.kind === 'changes'
          ? [
              answer.changes.map((change) => [
                change.name,
                change.archived,
                change.completedTasks,
                change.totalTasks,
              ]),
              answer.older,
            ]
          : answer,
        [
          [
            ['2026-01-02-newer', true, 0, 0],
            ['2026-01-01-old', true, 1, 2],
          ],
          0,
        ]
      )
      await worker.deactivate()
    }
  )
  // One more than an answer holds (see src/scan.test.ts).
  const many = Array.from({ length: 101 }, (_, i) => [
    `openspec/changes/archive/change-${i}/tasks.md`,
    '- [x] 1.1 Done\n',
  ])
  await withWorktree(Object.fromEntries(many), async (path) => {
    const worker = await mountOver(focused('identity:app::wt'), [
      row('identity:app::wt', path),
    ])
    const answer = await worker.request('openspec.archive')
    assert.deepEqual(
      answer.kind === 'changes'
        ? [answer.changes.length, answer.older]
        : answer,
      [100, 1]
    )
    await worker.deactivate()
  })
  await withWorktree(
    { 'openspec/changes/add-scan/proposal.md': '# Proposal' },
    async (path) => {
      const worker = await mountOver(focused('identity:app::wt'), [
        row('identity:app::wt', path),
      ])
      assert.deepEqual(unversioned(await worker.request('openspec.archive')), {
        kind: 'changes',
        changes: [],
        older: 0,
        workspaceId: wt,
      })
      await worker.deactivate()
    }
  )
})

test("still answers the active changes when it can't read the archive", async () => {
  await withWorktree(
    {
      'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Task\n',
      'openspec/changes/archive/2026-01-01-old/tasks.md': '- [x] 1.1 Done\n',
    },
    async (path) => {
      const archive = `${path}/openspec/changes/archive`
      await chmod(archive, 0o000)
      try {
        const worker = await mountOver(focused('identity:app::wt'), [
          row('identity:app::wt', path),
        ])
        await assert.rejects(
          worker.request('openspec.archive'),
          /^Error: EACCES: permission denied, scandir '.*\/openspec\/changes\/archive'$/
        )
        const answer = await worker.request('openspec.changes')
        assert.deepEqual(
          answer.kind === 'changes'
            ? answer.changes.map((change) => change.name)
            : answer,
          ['add-scan']
        )
        await worker.deactivate()
      } finally {
        await chmod(archive, 0o755)
      }
    }
  )
})

test('answers openspec.mode with dev while the marker `pnpm run dev` writes is a file', async () => {
  await withWorktree(
    { '.orca/dev-tools': 'marker\n', '.orca/shots/panel.png': '' },
    async (root) => {
      assert.deepEqual(await readMode(`${root}/.orca/dev-tools`), { dev: true })
      assert.deepEqual(
        await readMode(`${root}/.orca/gone`),
        { dev: false },
        'no marker'
      )
      assert.deepEqual(
        await readMode(`${root}/.orca/shots`),
        { dev: false },
        'a folder'
      )
      assert.deepEqual(
        await readMode(`${root}/nowhere/dev-tools`),
        { dev: false },
        'no .orca'
      )
    }
  )
  // The worker looks in its own plugin folder, whose marker a `pnpm run dev` may be holding right now.
  const worker = await mountOver(null)
  const answer = await worker.request('openspec.mode')
  assert.equal(typeof answer.dev, 'boolean')
  assert.match(
    answer.version ?? '',
    /^\d+\.\d+\.\d+/,
    "the version in this repository's manifest"
  )
  await worker.deactivate()
})

test("reads the plugin's version from its manifest, and none from one it can't read", async () => {
  const files = {
    'good/orca-plugin.json': '{"manifestVersion":2,"version":"0.5.0"}',
    'bad/orca-plugin.json': '{',
  }
  await withWorktree(files, async (root) => {
    assert.equal(await readOwnVersion(`${root}/good/`), '0.5.0')
    assert.equal(await readOwnVersion(`${root}/bad/`), undefined)
    assert.equal(await readOwnVersion(`${root}/gone/`), undefined)
  })
})

// The About page's requests, on a `PATH` whose `claude` is a script that answers with the folder it ran in, as
// the version of a hook that is on there. GitHub is never asked: `fetch` is the test's own.

/** Runs `use` with that `claude` alone on the `PATH`, and with GitHub answering release 0.5.0. */
async function withClaude(use: (root: string) => Promise<void>): Promise<void> {
  const row =
    '{"id":"openspec-timing@openspec-logbook","version":"%s","scope":"user","enabled":true}'
  const script = `#!/bin/sh\nprintf '[${row}]' "$(/bin/pwd -P)"\n`
  await withWorktree(
    { 'bin/claude': script, 'app/README.md': '# App' },
    async (root) => {
      await chmod(`${root}/bin/claude`, 0o755)
      const { PATH } = env
      const { fetch } = globalThis
      env.PATH = `${root}/bin`
      globalThis.fetch = (() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ tag_name: 'v0.5.0' }),
        })) as unknown as typeof fetch
      try {
        await use(root)
      } finally {
        env.PATH = PATH
        globalThis.fetch = fetch
      }
    }
  )
}

/** The folder that the worker had Claude Code list its plugins in, over a host focused on the worktree of `rows`. */
async function hookFolder(
  rows: unknown[],
  context: unknown = focused(wt)
): Promise<string> {
  const worker = await mountOver(context, rows)
  const answer = await worker.request('openspec.versions')
  await worker.deactivate()
  assert.deepEqual([answer.origin, answer.latest], ['development', '0.5.0'])
  return answer.hook.kind === 'installed'
    ? answer.hook.version
    : answer.hook.kind
}

test('answers openspec.versions for the focused worktree, or for the home folder without one here', async () => {
  await withClaude(async (root) => {
    assert.match(await hookFolder([row(wt, `${root}/app`)]), /\/app$/)
    const home = await hookFolder([], null)
    assert.ok(home.endsWith(homedir()), `${home}, with no worktree focused`)
    assert.equal(
      await hookFolder([row(wt, `${root}/app`, 'ssh:build-box')]),
      home,
      'on another machine'
    )
    assert.equal(
      await hookFolder([row(wt, `${root}/gone`)]),
      home,
      'a folder that is gone'
    )
  })
})

test('refuses openspec.install for anything but the plugin or the hook, and a development copy', async () => {
  await withClaude(async (root) => {
    const worker = await mountOver(focused(wt), [row(wt, `${root}/app`)])
    for (const input of [
      undefined,
      null,
      'other',
      '--approve',
      { what: 'hook' },
    ]) {
      await assert.rejects(
        worker.request('openspec.install', input as 'hook'),
        (error) => (error as { code?: unknown }).code === 'invalid_params'
      )
    }
    assert.deepEqual(await worker.request('openspec.install', 'plugin'), {
      kind: 'failed',
      message: "This copy wasn't installed from its Git URL.",
    })
    await worker.deactivate()
  })
})

// The workspace's note, on a `PATH` whose `orca` is a script that notes its arguments and answers with what the test
// put in a file, by the exit code in another.

/** Runs `use` in a folder with that `orca` alone on the `PATH`, by both names that Orca's CLI has. */
async function withOrca(use: (root: string) => Promise<void>): Promise<void> {
  const script = [
    '#!/bin/sh',
    'root="$(/usr/bin/dirname "$0")/.."',
    'echo "$@" >> "$root/runs"',
    '/bin/cat "$root/answer"',
    'exit "$(/bin/cat "$root/code")"',
    '',
  ].join('\n')
  await withWorktree(
    {
      'bin/orca': script,
      'bin/orca-ide': script,
      runs: '',
      answer: noteAnswer('Payment retries\n\nUse the mock bank.'),
      code: '0',
    },
    async (root) => {
      await chmod(`${root}/bin/orca`, 0o755)
      await chmod(`${root}/bin/orca-ide`, 0o755)
      const { PATH, ORCA_APP_RESOURCES_PATH } = env
      env.PATH = `${root}/bin`
      // Orca's own terminals have it, and the worker looks there first.
      delete env.ORCA_APP_RESOURCES_PATH
      try {
        await use(root)
      } finally {
        env.PATH = PATH
        if (ORCA_APP_RESOURCES_PATH !== undefined)
          env.ORCA_APP_RESOURCES_PATH = ORCA_APP_RESOURCES_PATH
      }
    }
  )
}

/** As much of what `orca worktree show --json` answers as the worker reads. */
const noteAnswer = (comment: string) =>
  JSON.stringify({ ok: true, result: { worktree: { comment } } })

test("answers openspec.note with the first paragraph of the focused workspace's notes, and logs none of it", async () => {
  await withOrca(async (root) => {
    // The folder has no `openspec`: a workspace has a note with or without one.
    const worker = await mountOver(focused(wt), [row(wt, root)])
    assert.deepEqual(await worker.request('openspec.note'), {
      note: 'Payment retries',
      workspaceId: wt,
    })
    await writeFile(`${root}/answer`, noteAnswer(''))
    assert.deepEqual(await worker.request('openspec.note'), {
      note: '',
      workspaceId: wt,
    })
    const command = `worktree show --worktree ${wt} --json\n`
    // That command, which only shows a workspace, is all that ran.
    assert.equal(await readFile(`${root}/runs`, 'utf8'), command.repeat(2))
    assert.deepEqual([worker.logs, worker.refusals], [[], []])
    await worker.deactivate()
  })
})

test('asks Orca for no note without a focused workspace on this machine', async () => {
  await withOrca(async (root) => {
    for (const [context, rows, workspaceId] of [
      [null, [], null],
      [focused(), [], null],
      [focused(wt), [], wt],
      [focused(wt), [row(wt, root, 'ssh:build-box')], wt],
    ] as const) {
      const worker = await mountOver(context, [...rows])
      assert.deepEqual(await worker.request('openspec.note'), {
        note: '',
        workspaceId,
      })
      await worker.deactivate()
    }
    assert.equal(await readFile(`${root}/runs`, 'utf8'), '', 'nothing ran')
  })
})

test("rejects openspec.note when Orca's command fails, and logs the reason once while it stays the same", async () => {
  await withOrca(async (root) => {
    const worker = await mountOver(focused(wt), [row(wt, root)])
    const fails = async (reason: string) => {
      await assert.rejects(
        worker.request('openspec.note'),
        (error) => error instanceof Error && error.message === reason
      )
    }
    const [silent, formless] = [
      'It gave no reason.',
      "Orca's command answered without the workspace's notes.",
    ]
    // The answer still holds a note, which goes into no reason.
    await writeFile(`${root}/code`, '1')
    await fails(silent)
    await fails(silent)
    assert.deepEqual(worker.logs, [`openspec.note: ${silent}`])
    await writeFile(`${root}/code`, '0')
    await writeFile(`${root}/answer`, 'Payment retries')
    await fails(formless)
    await fails(formless)
    assert.deepEqual(worker.logs, [
      `openspec.note: ${silent}`,
      `openspec.note: ${formless}`,
    ])
    await worker.deactivate()
  })
})

// What the worker remembers of the lists it answered: a version names a list, and a request that holds
// that list is told that nothing changed.

/** The version of a list the worker answered: any other answer fails the test. */
function versionOf(answer: ListAnswer): string {
  if (answer.kind !== 'changes' || answer.version === undefined)
    assert.fail(`no version in ${JSON.stringify(answer)}`)
  return answer.version
}

/** A worktree with an active change of two tasks and an archived one. */
const twoLists = {
  'openspec/changes/add-scan/tasks.md':
    '## 1. Scan\n- [ ] 1.1 Read\n- [ ] 1.2 Parse\n',
  'openspec/changes/archive/2026-01-01-old/tasks.md': '- [x] 1.1 Done\n',
}

/** The worker over a host focused on the worktree at `path`. */
const mountOn = (path: string) =>
  mountOver(focused('identity:app::wt'), [row('identity:app::wt', path)])

/** The other of the two requests. */
const otherOf = (request: (typeof requests)[number]) =>
  request === 'openspec.changes' ? 'openspec.archive' : 'openspec.changes'

test('names each list it answers with a version, the same one while its folders read the same', async () => {
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    const versions: string[] = []
    for (const request of requests) {
      const first = versionOf(await worker.request(request))
      assert.equal(
        versionOf(await worker.request(request)),
        first,
        `${request}, read again`
      )
      versions.push(first)
    }
    assert.notEqual(versions[0], versions[1], 'each list has its own')
    await worker.deactivate()
  })
  // A worktree without a `changes` folder has two lists too, both empty.
  await withWorktree(
    { 'openspec/config.yaml': 'schema: spec-driven\n' },
    async (path) => {
      const worker = await mountOn(path)
      for (const request of requests) {
        const have = versionOf(await worker.request(request))
        assert.deepEqual(
          await worker.request(request, { have }),
          { kind: 'unchanged', workspaceId: wt },
          request
        )
      }
      await worker.deactivate()
    }
  )
})

test('answers `unchanged` to the version of the list it would send again, and the list to any other', async () => {
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    const held = {
      'openspec.changes': versionOf(await worker.request('openspec.changes')),
      'openspec.archive': versionOf(await worker.request('openspec.archive')),
    }
    for (const request of requests) {
      assert.deepEqual(
        await worker.request(request, { have: held[request] }),
        { kind: 'unchanged', workspaceId: wt },
        request
      )
      // The other list's version, and texts that name no list.
      for (const have of [held[otherOf(request)], 'made-up', '']) {
        assert.equal(
          versionOf(await worker.request(request, { have })),
          held[request],
          `${request} with "${have}"`
        )
      }
    }
    await worker.deactivate()
    // Another run of the worker counts its versions from one again, yet gives others: a version the
    // panel kept from the last run names no list in this one.
    const next = await mountOn(path)
    for (const request of requests) {
      const answer = await next.request(request, { have: held[request] })
      assert.notEqual(
        versionOf(answer),
        held[request],
        `${request}, in another run`
      )
    }
    await next.deactivate()
  })
})

test('answers the whole list under a new version once a folder of it reads differently', async () => {
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    const before = versionOf(await worker.request('openspec.changes'))
    const archive = versionOf(await worker.request('openspec.archive'))
    // A tick: the file keeps its size.
    await writeFile(
      `${path}/openspec/changes/add-scan/tasks.md`,
      '## 1. Scan\n- [x] 1.1 Read\n- [ ] 1.2 Parse\n'
    )
    const after = await worker.request('openspec.changes', { have: before })
    assert.deepEqual(
      after.kind === 'changes'
        ? after.changes.map((change) => [change.name, change.completedTasks])
        : after,
      [['add-scan', 1]]
    )
    assert.notEqual(versionOf(after), before)
    assert.deepEqual(
      await worker.request('openspec.changes', { have: versionOf(after) }),
      {
        kind: 'unchanged',
        workspaceId: wt,
      }
    )
    assert.deepEqual(
      await worker.request('openspec.archive', { have: archive }),
      { kind: 'unchanged', workspaceId: wt },
      'not the archive'
    )
    // A change archived: the archive's list is another, and the active changes' one too.
    await mkdir(`${path}/openspec/changes/archive/2026-01-02-add-scan`)
    await rm(`${path}/openspec/changes/add-scan`, { recursive: true })
    const archived = await worker.request('openspec.archive', { have: archive })
    assert.deepEqual(
      archived.kind === 'changes'
        ? archived.changes.map((change) => change.name)
        : archived,
      ['2026-01-02-add-scan', '2026-01-01-old']
    )
    assert.notEqual(versionOf(archived), archive)
    const none = await worker.request('openspec.changes', {
      have: versionOf(after),
    })
    assert.deepEqual(unversioned(none), {
      kind: 'changes',
      changes: [],
      workspaceId: wt,
    })
    assert.notEqual(versionOf(none), versionOf(after))
    await worker.deactivate()
  })
})

test('answers the list under a new version once an agent writes a goal, and then with the same change', async () => {
  // "A goal written while the panel shows": the panel's next read, which names the list it holds, gets it.
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    const before = versionOf(await worker.request('openspec.changes'))
    await writeFile(
      `${path}/openspec/changes/add-scan/.openspec.yaml`,
      'schema: spec-driven\ngoal: Read the changes\n'
    )
    const after = await worker.request('openspec.changes', { have: before })
    assert.deepEqual(
      after.kind === 'changes'
        ? after.changes.map(({ name, goal }) => [name, goal])
        : after,
      [['add-scan', 'Read the changes']]
    )
    assert.notEqual(versionOf(after), before)
    assert.deepEqual(
      await worker.request('openspec.changes', { have: versionOf(after) }),
      { kind: 'unchanged', workspaceId: wt },
      'nothing new while the goal stays'
    )
    await worker.deactivate()
  })
})

test("counts the older archived changes left out into the archive's version", async () => {
  // One more than an answer holds, a day apart, then one older than them all.
  const day = (n: number) =>
    new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10)
  const many = Array.from({ length: 101 }, (_, n) => [
    `openspec/changes/archive/${day(n + 1)}-change/tasks.md`,
    '- [x] 1.1 Done\n',
  ])
  await withWorktree(Object.fromEntries(many), async (path) => {
    const worker = await mountOn(path)
    const first = await worker.request('openspec.archive')
    assert.deepEqual(
      first.kind === 'changes' ? [first.changes.length, first.older] : first,
      [100, 1]
    )
    await mkdir(`${path}/openspec/changes/archive/${day(0)}-change`)
    const second = await worker.request('openspec.archive', {
      have: versionOf(first),
    })
    assert.deepEqual(
      second.kind === 'changes'
        ? [second.changes.length, second.older]
        : second,
      [100, 2]
    )
    assert.notEqual(versionOf(second), versionOf(first))
    await worker.deactivate()
  })
})

test('reads a list afresh when asked to, under a new version, and not the other list', async () => {
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    for (const request of requests) {
      const held = versionOf(await worker.request(request))
      const other = versionOf(await worker.request(otherOf(request)))
      const fresh = await worker.request(request, { fresh: true })
      assert.notEqual(
        versionOf(fresh),
        held,
        `${request}: a new version, though nothing changed`
      )
      // Afresh even for the list the panel holds.
      const again = await worker.request(request, {
        have: versionOf(fresh),
        fresh: true,
      })
      assert.notEqual(
        versionOf(again),
        versionOf(fresh),
        `${request}, with the version held`
      )
      assert.deepEqual(
        await worker.request(request, { have: versionOf(again) }),
        { kind: 'unchanged', workspaceId: wt },
        request
      )
      assert.deepEqual(
        await worker.request(otherOf(request), { have: other }),
        { kind: 'unchanged', workspaceId: wt },
        `${otherOf(request)} is as it was remembered`
      )
    }
    await worker.deactivate()
  })
})

test('gives no version where there is nothing to read, and never answers `unchanged` there', async () => {
  await withWorktree({ 'README.md': '# App' }, async (path) => {
    const cases: [
      kind: string,
      context: unknown,
      rows: unknown[],
      workspaceId: string | null,
    ][] = [
      ['no-worktree', null, [], null],
      ['no-openspec', focused(wt), [row(wt, path)], wt],
      ['remote', focused(wt), [row(wt, path, 'ssh:build-box')], wt],
    ]
    for (const [kind, context, rows, workspaceId] of cases) {
      const worker = await mountOver(context, rows)
      for (const request of requests) {
        for (const input of [
          undefined,
          { have: 'made-up' },
          { have: '' },
          { fresh: true as const },
        ]) {
          const answer = await worker.request(request, input)
          assert.deepEqual(
            answer,
            { kind, workspaceId },
            `${request} ${JSON.stringify(input)}`
          )
        }
      }
      await worker.deactivate()
    }
  })
  // A worker that gave both lists a version, asked with it once there is nothing to read: no focused
  // worktree, a worktree on another host, and one without its openspec folder.
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    const versions = new Map<string, string>()
    for (const request of requests)
      versions.set(request, versionOf(await worker.request(request)))
    /**
     * Asks for both lists, each holding the version the worker gave it, and expects `kind` for both,
     * read for `workspaceId`.
     */
    const expectKind = async (
      kind: string,
      workspaceId: string | null = wt
    ) => {
      for (const request of requests) {
        const answer = await worker.request(request, {
          have: versions.get(request) ?? '',
        })
        assert.deepEqual(answer, { kind, workspaceId }, request)
      }
    }
    await expectKind('unchanged')
    worker.host.respond('workspace.readContext', null)
    await expectKind('no-worktree', null)
    worker.host.respond('workspace.readContext', focused('identity:app::wt'))
    worker.host.respond('workspace.list', {
      workspaces: [row('identity:app::wt', path, 'ssh:build-box')],
      truncated: false,
    })
    await expectKind('remote')
    worker.host.respond('workspace.list', {
      workspaces: [row('identity:app::wt', path)],
      truncated: false,
    })
    await rm(`${path}/openspec`, { recursive: true })
    await expectKind('no-openspec')
    await worker.deactivate()
  })
})

test('reads an input that says nothing it knows as no input', async () => {
  await withWorktree(twoLists, async (path) => {
    const worker = await mountOn(path)
    for (const request of requests) {
      const held = versionOf(await worker.request(request))
      // What `orca plugin dev request --data` may send: not an object, or fields of the wrong kind.
      const inputs: unknown[] = [
        null,
        'text',
        7,
        [held],
        { have: 7 },
        { have: [held] },
        { have: null },
        { fresh: 'yes' },
      ]
      for (const input of inputs) {
        const answer = await worker.request(request, input as ListInput)
        assert.equal(
          versionOf(answer),
          held,
          `${request} ${JSON.stringify(input)}`
        )
      }
    }
    await worker.deactivate()
  })
})

// Which workspace an answer was read for (see `ForWorkspace`): Orca may focus another one while the
// panel's request is on its way, and the panel drops an answer that names one it doesn't follow.

test('names the workspace it read for in every answer, and null when Orca focused none or gave no id', async () => {
  const log = [
    JSON.stringify({
      t: '2026-12-19T10:00:00.000Z',
      s: 'a',
      e: 'prompt',
      ms: 0,
    }),
    JSON.stringify({
      t: '2026-12-19T10:05:00.000Z',
      s: 'a',
      e: 'stop',
      ms: 5 * 60_000,
    }),
  ].join('\n')
  await withWorktree(
    { ...twoLists, 'openspec/changes/add-scan/timing.jsonl': log },
    async (path) => {
      const worker = await mountOn(path)
      /** The kind of each answer, and the workspace it names. */
      const named = async () => {
        const changes = await worker.request('openspec.changes')
        const archive = await worker.request('openspec.archive')
        const answers = [
          changes,
          archive,
          await worker.request('openspec.changes', {
            have: changes.kind === 'changes' ? changes.version : '',
          }),
          await worker.request('openspec.archive', {
            have: archive.kind === 'changes' ? archive.version : '',
          }),
          await worker.request('openspec.timing', { key: 'add-scan' }),
          await worker.request('openspec.timing', { key: 'gone' }),
          await worker.request('openspec.document', {
            key: 'gone',
            document: 'proposal',
          }),
        ]
        return answers.map((answer) => [answer.kind, answer.workspaceId])
      }
      assert.deepEqual(await named(), [
        ['changes', wt],
        ['changes', wt],
        ['unchanged', wt],
        ['unchanged', wt],
        ['timing', wt],
        ['no-log', wt],
        ['no-document', wt],
      ])
      // Nowhere to read from, for each reason: every request names what it found focused.
      const nowhere = async (kind: string, workspaceId: string | null) => {
        for (const request of [
          'openspec.changes',
          'openspec.archive',
        ] as const) {
          const answer = await worker.request(request)
          assert.deepEqual(
            [answer.kind, answer.workspaceId],
            [kind, workspaceId],
            `${request}: ${kind}`
          )
        }
        const ofChange = [
          await worker.request('openspec.timing', { key: 'add-scan' }),
          await worker.request('openspec.document', {
            key: 'add-scan',
            document: 'design',
          }),
        ]
        for (const answer of ofChange)
          assert.deepEqual(
            [answer.kind, answer.workspaceId],
            [kind, workspaceId],
            kind
          )
        assert.deepEqual(await worker.request('openspec.chats'), {
          kind,
          workspaceId,
        })
      }
      worker.host.respond('workspace.list', {
        workspaces: [row(wt, path, 'ssh:build-box')],
        truncated: false,
      })
      await nowhere('remote', wt)
      worker.host.respond('workspace.list', {
        workspaces: [],
        truncated: false,
      })
      await nowhere('no-worktree', wt)
      worker.host.respond('workspace.readContext', focused())
      await nowhere('no-worktree', null)
      worker.host.respond('workspace.readContext', null)
      await nowhere('no-worktree', null)
      worker.host.respond(
        'workspace.readContext',
        focused('identity:app::other')
      )
      worker.host.respond('workspace.list', {
        workspaces: [row('identity:app::other', `${path}/nowhere`)],
        truncated: false,
      })
      await nowhere('no-openspec', 'identity:app::other')
      await worker.deactivate()
    }
  )
})

test('remembers the four worktrees read last, and reads an earlier one anew', async () => {
  const names = ['first', 'second', 'third', 'fourth', 'fifth']
  const files = Object.fromEntries(
    names.map((name) => [
      `${name}/openspec/changes/add-scan/tasks.md`,
      `- [ ] 1.1 In ${name}\n`,
    ])
  )
  await withWorktree(files, async (root) => {
    const rows = names.map((name) =>
      row(`identity:app::${name}`, `${root}/${name}`)
    )
    const worker = await mountOver(focused('identity:app::first'), rows)
    /** Focuses the worktree `name` and asks for its active changes, holding `have`. */
    const ask = (name: string, have?: string) => {
      worker.host.respond(
        'workspace.readContext',
        focused(`identity:app::${name}`)
      )
      return worker.request(
        'openspec.changes',
        have === undefined ? undefined : { have }
      )
    }
    const first = versionOf(await ask('first'))
    // Three others since: the first is still one of the four.
    for (const name of ['second', 'third', 'fourth']) await ask(name)
    assert.deepEqual(await ask('first', first), {
      kind: 'unchanged',
      workspaceId: 'identity:app::first',
    })
    // Now the second was read longest ago: a fifth pushes it out, and its changes are read anew.
    const second = versionOf(await ask('second'))
    for (const name of ['third', 'fourth', 'first', 'fifth']) await ask(name)
    const anew = await ask('second', second)
    assert.deepEqual(
      anew.kind === 'changes'
        ? anew.changes.map((change) => change.taskGroups[0]?.tasks[0]?.text)
        : anew,
      ['In second']
    )
    assert.notEqual(versionOf(anew), second)
    await worker.deactivate()
  })
})

// The Sessions footer's chats: Orca's two lists of them, joined with the sessions of the changes' logs.

/** An `agents.list` row: an agent in `state` since `since`, in a terminal of its own unless `more` says. */
const agent = (
  sessionId: string | null,
  state = 'done',
  since = 0,
  more: object = {}
) => ({
  terminalId: `terminal of ${sessionId}`,
  title: `Chat ${sessionId}`,
  agent: 'claude',
  state,
  stateStartedAt: since,
  sessionId,
  task: null,
  ...more,
})

/** An `agent.listSessions` row, last active at `updatedAt`. */
const past = (sessionId: string, updatedAt = 0, more: object = {}) => ({
  sessionId,
  agent: 'claude',
  title: `Chat ${sessionId}`,
  workspaceId: wt,
  hostId: 'local',
  branch: 'main',
  createdAt: 0,
  updatedAt,
  messageCount: 2,
  totalTokens: 100,
  running: false,
  ...more,
})

/** A log's lines, one for each session named, a minute apart from `hour` on. */
const logOf = (hour: number, ...sessions: string[]) =>
  sessions
    .map(
      (s, minute) =>
        `${JSON.stringify({ t: new Date(Date.UTC(2026, 11, 24, hour, minute)), s, e: 'prompt', ms: 0 })}\n`
    )
    .join('')

/** The worker over the worktree at `path`, where Orca lists `open` and `closed` chats. */
const mountChats = (path: string, open: unknown[], closed: unknown[] = []) =>
  mountWorker(main, {
    host: mockHost({
      results: {
        'workspace.readContext': focused(wt),
        'workspace.list': { workspaces: [row(wt, path)], truncated: false },
        'agents.list': { agents: open },
        'agent.listSessions': { sessions: closed, truncated: false },
      },
    }),
  })

/** An answer that lists chats, and a failed test for any other. */
function chatsOf(answer: ChatsAnswer): Extract<ChatsAnswer, { kind: 'chats' }> {
  if (answer.kind !== 'chats') throw new Error(`no chats: ${answer.kind}`)
  return answer
}

test('lists the open chats, those that need the person first, then the working ones, then the idle ones', async () => {
  await withWorktree(
    { 'openspec/changes/add-scan/timing.jsonl': logOf(10, 'bbbbbbbb') },
    async (path) => {
      const worker = await mountChats(path, [
        agent('aaaaaaaa-1', 'done', 5),
        agent('bbbbbbbb-2', 'working', 1),
        agent('cccccccc-3', 'waiting', 2),
        agent('dddddddd-4', 'working', 4),
        agent('eeeeeeee-5', 'blocked', 3),
      ])
      const none = { changes: [], moreChanges: 0 }
      const listed = (id: string) => ({
        id,
        title: `Chat ${id}`,
        terminalId: `terminal of ${id}`,
      })
      assert.deepEqual(await worker.request('openspec.chats'), {
        kind: 'chats',
        open: [
          { ...listed('eeeeeeee-5'), status: 'needs-you', ...none },
          { ...listed('cccccccc-3'), status: 'needs-you', ...none },
          { ...listed('dddddddd-4'), status: 'working', ...none },
          {
            ...listed('bbbbbbbb-2'),
            status: 'working',
            changes: ['add-scan'],
            moreChanges: 0,
          },
          { ...listed('aaaaaaaa-1'), status: 'idle', ...none },
        ],
        openCount: 5,
        needYou: 2,
        earlier: [],
        earlierCount: 0,
        workspaceId: wt,
      })
      // Both lists are asked for the worktree the answer names, not for whichever is focused by then.
      assert.deepEqual(worker.host.callsOf('agents.list'), [
        { workspaceId: wt },
      ])
      assert.deepEqual(worker.host.callsOf('agent.listSessions'), [
        { workspaceId: wt, limit: 200 },
      ])
      assert.deepEqual(worker.refusals, [])
      assert.deepEqual(worker.logs, [], 'no title is logged')
      await worker.deactivate()
    }
  )
})

test("names a chat's changes, the one it logged on last first, and an archived one by its archive key", async () => {
  const files = {
    'openspec/changes/archive/2026-12-24-add-about-page/timing.jsonl': logOf(
      9,
      'aaaaaaaa',
      'bbbbbbbb'
    ),
    'openspec/changes/add-session-footer/timing.jsonl': logOf(10, 'aaaaaaaa'),
  }
  await withWorktree(files, async (path) => {
    const worker = await mountChats(
      path,
      [agent('aaaaaaaa-1'), agent('ffffffff-6', 'done', -1)],
      [past('bbbbbbbb-2')]
    )
    const { open, earlier } = chatsOf(await worker.request('openspec.chats'))
    assert.deepEqual(
      [...open, ...earlier].map(({ id, changes }) => [id, changes]),
      [
        [
          'aaaaaaaa-1',
          ['add-session-footer', 'archive/2026-12-24-add-about-page'],
        ],
        ['ffffffff-6', []],
        ['bbbbbbbb-2', ['archive/2026-12-24-add-about-page']],
      ]
    )
    // A change just created: its log has the chat's lines from the start.
    await mkdir(`${path}/openspec/changes/new-one`)
    await writeFile(
      `${path}/openspec/changes/new-one/timing.jsonl`,
      logOf(11, 'ffffffff')
    )
    const next = chatsOf(await worker.request('openspec.chats'))
    assert.deepEqual(next.open[1]?.changes, ['new-one'])
    await worker.deactivate()
  })
})

test('shows a chat without a title by its agent, and one without a session id without changes', async () => {
  await withWorktree(
    { 'openspec/changes/add-scan/timing.jsonl': logOf(10, 'terminal') },
    async (path) => {
      const worker = await mountChats(path, [
        agent(null, 'done', 4, { terminalId: 'terminal-1', title: null }),
        agent(null, 'done', 3, {
          terminalId: null,
          title: '  ',
          agent: 'codex',
        }),
        agent(null, 'done', 2, { terminalId: null, title: null, agent: null }),
      ])
      const { open } = chatsOf(await worker.request('openspec.chats'))
      assert.deepEqual(
        open.map(({ id, title, terminalId, changes }) => [
          id,
          title,
          terminalId,
          changes,
        ]),
        [
          ['terminal-1', 'claude', 'terminal-1', []],
          ['1', 'codex', undefined, []],
          ['2', 'Session', undefined, []],
        ]
      )
      await worker.deactivate()
    }
  )
})

test("shows a chat's terminal in Orca when asked to, and asks Orca for nothing else then", async () => {
  await withWorktree(
    { 'openspec/changes/add-scan/timing.jsonl': '' },
    async (path) => {
      const worker = await mountChats(path, [agent('aaaaaaaa-1')])
      worker.host.respond('terminal.focus', { focused: true })
      const calls = () =>
        ['agents.list', 'workspace.readContext'].map(
          (method) => worker.host.callsOf(method as never).length
        )
      const before = calls()
      assert.deepEqual(
        await worker.request('openspec.focusChat', {
          terminalId: 'terminal-1',
        }),
        { focused: true }
      )
      assert.deepEqual(worker.host.callsOf('terminal.focus'), [
        { terminalId: 'terminal-1' },
      ])
      assert.deepEqual(calls(), before)
      // A terminal closed since: Orca's reason reaches the panel.
      worker.host.respond('terminal.focus', () => {
        throw hostError('action_failed', 'no such terminal')
      })
      await assert.rejects(
        worker.request('openspec.focusChat', { terminalId: 'terminal-2' }),
        /no such terminal/
      )
      for (const input of [
        undefined,
        {},
        { terminalId: 7 },
        { terminalId: '' },
      ]) {
        await assert.rejects(
          worker.request('openspec.focusChat', input as never),
          /needs a terminalId/
        )
      }
      assert.equal(worker.host.callsOf('terminal.focus').length, 2)
      assert.deepEqual(
        worker.refusals,
        [],
        'the manifest asks for what it takes'
      )
      await worker.deactivate()
    }
  )
})

test('lists a closed chat that worked on a change as an earlier one, until it is opened again', async () => {
  const log = logOf(10, 'aaaaaaaa', 'bbbbbbbb', 'cccccccc')
  await withWorktree(
    { 'openspec/changes/add-scan/timing.jsonl': log },
    async (path) => {
      // The history has every chat, the open ones as running. That of `cccccccc` isn't in it: it was another
      // worktree's, whose change was merged here.
      const history = (running: string[]) => ({
        sessions: ['aaaaaaaa-1', 'bbbbbbbb-2', 'dddddddd-4'].map((id, i) =>
          past(id, i, { running: running.includes(id) })
        ),
        truncated: false,
      })
      const worker = await mountChats(path, [
        agent('aaaaaaaa-1'),
        agent('dddddddd-4'),
      ])
      worker.host.respond(
        'agent.listSessions',
        history(['aaaaaaaa-1', 'dddddddd-4'])
      )
      const ids = async () => {
        const { open, earlier, openCount, earlierCount } = chatsOf(
          await worker.request('openspec.chats')
        )
        assert.deepEqual(
          [openCount, earlierCount],
          [open.length, earlier.length]
        )
        return [
          open.map(({ id }) => id),
          earlier.map(({ id, activeAt }) => `${id} at ${activeAt}`),
        ]
      }
      assert.deepEqual(await ids(), [
        ['aaaaaaaa-1', 'dddddddd-4'],
        ['bbbbbbbb-2 at 1'],
      ])
      // Both closed: only the one that worked on a change is listed.
      worker.host.respond('agents.list', { agents: [] })
      worker.host.respond('agent.listSessions', history([]))
      assert.deepEqual(await ids(), [
        [],
        ['bbbbbbbb-2 at 1', 'aaaaaaaa-1 at 0'],
      ])
      // One opened again, which a history read a moment ago doesn't know yet.
      worker.host.respond('agents.list', { agents: [agent('bbbbbbbb-2')] })
      assert.deepEqual(await ids(), [['bbbbbbbb-2'], ['aaaaaaaa-1 at 0']])
      // One that runs, but whose agent isn't listed yet, is no closed chat either.
      worker.host.respond('agents.list', { agents: [] })
      worker.host.respond('agent.listSessions', history(['bbbbbbbb-2']))
      assert.deepEqual(await ids(), [[], ['aaaaaaaa-1 at 0']])
      await worker.deactivate()
    }
  )
})

test('lists a chat open in two terminals once, as the one that needs the person', async () => {
  await withWorktree({ 'openspec/config.yaml': '' }, async (path) => {
    const worker = await mountChats(path, [
      agent('aaaaaaaa-1', 'done', 9, { terminalId: 'one' }),
      agent('aaaaaaaa-1', 'waiting', 1, { terminalId: 'two' }),
    ])
    const { open, openCount, needYou } = chatsOf(
      await worker.request('openspec.chats')
    )
    assert.deepEqual(
      [open.map(({ status }) => status), openCount, needYou],
      [['needs-you'], 1, 1]
    )
    await worker.deactivate()
  })
})

test('lists 10 open chats, 10 earlier ones and 3 changes of each at most, and counts the rest', async () => {
  const id = (n: number, kind: string) => `${kind}${`${n}`.padStart(7, '0')}`
  const everyChat = Array.from({ length: 14 }, (_, n) => [
    id(n, 'a'),
    id(n, 'b'),
  ]).flat()
  const files = Object.fromEntries(
    Array.from({ length: 5 }, (_, n) => [
      `openspec/changes/change-${n}/timing.jsonl`,
      logOf(10 + n, ...everyChat),
    ])
  )
  await withWorktree(files, async (path) => {
    const worker = await mountChats(
      path,
      Array.from({ length: 12 }, (_, n) =>
        agent(id(n, 'a'), n < 11 ? 'waiting' : 'done', n)
      ),
      Array.from({ length: 14 }, (_, n) => past(id(n, 'b'), n))
    )
    const { open, openCount, needYou, earlier, earlierCount } = chatsOf(
      await worker.request('openspec.chats')
    )
    assert.deepEqual([open.length, openCount, needYou], [10, 12, 11])
    assert.deepEqual([earlier.length, earlierCount], [10, 14])
    assert.deepEqual([open[0]?.id, open[9]?.id], [id(10, 'a'), id(1, 'a')])
    assert.deepEqual(
      [earlier[0]?.id, earlier[9]?.id],
      [id(13, 'b'), id(4, 'b')]
    )
    for (const chat of [...open, ...earlier]) {
      assert.deepEqual(
        [chat.changes, chat.moreChanges],
        [['change-4', 'change-3', 'change-2'], 2]
      )
    }
    await worker.deactivate()
  })
})

test("rejects the chats alone when Orca doesn't list them", async () => {
  await withWorktree(
    { 'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Task\n' },
    async (path) => {
      for (const method of ['agents.list', 'agent.listSessions']) {
        const worker = await mountChats(path, [agent('aaaaaaaa-1')])
        worker.host.respond(method, () => {
          throw hostError('action_failed', 'the list is not available')
        })
        await assert.rejects(
          worker.request('openspec.chats'),
          /the list is not available/
        )
        assert.equal((await worker.request('openspec.changes')).kind, 'changes')
        await worker.deactivate()
      }
    }
  )
})

// A change's documents (panel-data, "Reading one change's proposal", "Reading one change's design" and "Files of a change
// that the panel can ask for"; change-page, "Opening a proposal's file" and "Opening a design's file").

/** The two documents, each with its file's name. */
const documents = [
  ['proposal', 'proposal.md'],
  ['design', 'design.md'],
] as const

/** A worktree with an active and an archived change, each with both documents, and files outside the changes. */
const withDocuments = {
  'openspec/changes/add-scan/proposal.md': '# proposal\n\n## Why\n\nTo scan.\n',
  'openspec/changes/add-scan/design.md': '# design\n\n## Why\n\nTo scan.\n',
  'openspec/changes/add-scan/tasks.md': '- [ ] 1.1 Scan\n',
  'openspec/changes/archive/2026-12-20-done/proposal.md': '# Done',
  'openspec/changes/archive/2026-12-20-done/design.md': '# Done',
  'openspec/changes/bare/tasks.md': '- [ ] 1.1 Scan\n',
  'openspec/config.yaml': 'schema: spec-driven\n',
  'openspec/specs/proposal.md': '# Secret',
  'openspec/specs/design.md': '# Secret',
}

test("reads a change's document, and has Orca open its file, by the change's key", async () => {
  await withWorktree(withDocuments, async (path) => {
    for (const [document, file] of documents) {
      const worker = await mountOn(path)
      assert.deepEqual(
        await worker.request('openspec.document', {
          key: 'add-scan',
          document,
        }),
        {
          kind: 'document',
          text: `# ${document}\n\n## Why\n\nTo scan.\n`,
          workspaceId: wt,
        }
      )
      assert.deepEqual(
        worker.host.callsOf('editor.open'),
        [],
        'reading opens nothing'
      )
      worker.host.respond('editor.open', { opened: true })
      for (const key of ['add-scan', 'archive/2026-12-20-done'])
        assert.deepEqual(
          await worker.request('openspec.openDocument', { key, document }),
          { opened: true }
        )
      assert.deepEqual(worker.host.callsOf('editor.open'), [
        { workspaceId: wt, path: `openspec/changes/add-scan/${file}` },
        {
          workspaceId: wt,
          path: `openspec/changes/archive/2026-12-20-done/${file}`,
        },
      ])
      // "Another worktree focused meanwhile": the panel names the one it shows, and Orca has to show it still.
      const shown = { key: 'add-scan', document, workspaceId: wt }
      assert.deepEqual(await worker.request('openspec.openDocument', shown), {
        opened: true,
      })
      assert.equal(worker.host.callsOf('editor.open').length, 3)
      for (const workspaceId of ['another', '', null, 7])
        await assert.rejects(
          worker.request('openspec.openDocument', {
            key: 'add-scan',
            document,
            workspaceId,
          } as never),
          /Orca no longer shows this worktree/
        )
      assert.equal(worker.host.callsOf('editor.open').length, 3)
      // Orca's own reason reaches the panel.
      worker.host.respond('editor.open', () => {
        throw hostError('action_failed', 'no window to open it in')
      })
      const again = { key: 'add-scan', document }
      await assert.rejects(
        worker.request('openspec.openDocument', again),
        /no window to open it in/
      )
      assert.deepEqual(
        worker.refusals,
        [],
        'the manifest asks for what it takes'
      )
      await worker.deactivate()
    }
  })
})

test('opens no file for a key that names no change with that document', async () => {
  await withWorktree(withDocuments, async (path) => {
    for (const [document, file] of documents) {
      await symlink(
        `${path}/openspec/specs/${file}`,
        `${path}/openspec/changes/bare/${file}`
      )
      const worker = await mountOn(path)
      worker.host.respond('editor.open', { opened: true })
      const missing = new RegExp(`the change has no ${document}\\.md`)
      // "A name outside the changes", "A linked proposal" and "A linked design"
      for (const key of [
        '../specs',
        'archive',
        'archive/../../specs',
        'gone',
        '',
        'bare',
      ]) {
        assert.deepEqual(
          await worker.request('openspec.document', { key, document }),
          { kind: 'no-document', workspaceId: wt },
          key
        )
        await assert.rejects(
          worker.request('openspec.openDocument', { key, document }),
          missing
        )
      }
      for (const request of [
        'openspec.timing',
        'openspec.document',
        'openspec.openDocument',
      ] as const)
        for (const input of [
          undefined,
          null,
          {},
          { key: 7, document },
          'add-scan',
        ])
          await assert.rejects(
            worker.request(request, input as never),
            /needs a change key/
          )
      // No worktree on this machine: there is no file to open either.
      worker.host.respond('workspace.list', {
        workspaces: [row(wt, path, 'ssh:build-box')],
        truncated: false,
      })
      await assert.rejects(
        worker.request('openspec.openDocument', { key: 'add-scan', document }),
        missing
      )
      assert.deepEqual(worker.host.callsOf('editor.open'), [])
      await worker.deactivate()
    }
  })
})

test('reads and opens no other file of a change', async () => {
  await withWorktree(withDocuments, async (path) => {
    const worker = await mountOn(path)
    worker.host.respond('editor.open', { opened: true })
    const others = [
      'tasks',
      'tasks.md',
      'proposal.md',
      'constructor',
      '__proto__',
      '../../config.yaml',
      '',
      7,
      ['design'],
    ]
    for (const document of [...others, null, undefined])
      for (const request of [
        'openspec.document',
        'openspec.openDocument',
      ] as const)
        await assert.rejects(
          worker.request(request, { key: 'add-scan', document } as never),
          /needs a document: proposal or design/
        )
    assert.deepEqual(worker.host.callsOf('editor.open'), [])
    // The request fails before the worker asks Orca which worktree is focused, so nothing on disk is looked at.
    assert.deepEqual(worker.host.callsOf('workspace.readContext'), [])
    await worker.deactivate()
  })
})
