import { assert, test } from 'orca/testing'
import { ended, installed, onMachine, orcaList } from '../testing'
import type { Ended } from './programs'
import { readHook, readLatest, readPlugin, reasonOf } from './versions'

// Rows as `claude plugin list --json` printed them on 2026-12-23 (Claude Code 2.1.357), the paths shortened.
const forUser = {
  id: 'openspec-timing@openspec-logbook',
  version: '0.4.4',
  scope: 'user',
  enabled: true,
  projectEnabled: false,
}
const forProject = { ...forUser, scope: 'local', projectPath: '/work/app' }
const fromFolder = {
  id: 'openspec-timing@inline',
  version: '0.4.4',
  scope: 'session',
  enabled: true,
}
const other = {
  id: 'design@synced',
  version: '1.2.0',
  scope: 'synced',
  enabled: true,
}

const install = [
  'claude plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook',
]
const update = (scope: string) => [
  'claude plugin marketplace update openspec-logbook',
  `claude plugin update openspec-timing@openspec-logbook --scope ${scope}`,
]
const lines = (
  commands: readonly { program: string; args: readonly string[] }[]
) => commands.map(({ program, args }) => [program, ...args].join(' '))

/** The hook's state and command lines on a machine whose Claude Code lists `rows`. */
async function hookWith(rows: unknown[]) {
  let found: unknown
  await onMachine(
    { answer: () => ended(JSON.stringify(rows)) },
    async (machine, runs) => {
      const { state, commands } = await readHook(machine, '/work/app')
      found = [state, lines(commands)]
      assert.deepEqual(runs, [
        {
          program: 'claude',
          args: ['plugin', 'list', '--json'],
          cwd: '/work/app',
        },
      ])
    }
  )
  return found
}

test('reads the hook installed for the person, and how to update it', async () => {
  assert.deepEqual(await hookWith([other, forUser]), [
    { kind: 'installed', version: '0.4.4' },
    update('user'),
  ])
})

test('reads the hook installed for the focused project alone, and updates it there', async () => {
  assert.deepEqual(await hookWith([forProject]), [
    { kind: 'installed', version: '0.4.4' },
    update('local'),
  ])
  // The person's own copy is off, and this project's is on.
  const both = [{ ...forUser, version: '0.4.0', enabled: false }, forProject]
  assert.deepEqual(await hookWith(both), [
    { kind: 'installed', version: '0.4.4' },
    update('local'),
  ])
})

test('takes a hook that only another project has, or only a session loads, for not installed', async () => {
  // Claude Code lists another project's copy as off.
  for (const rows of [
    [],
    [other],
    [{ ...forProject, enabled: false }],
    [fromFolder],
  ]) {
    assert.deepEqual(
      await hookWith(rows),
      [{ kind: 'missing' }, install],
      JSON.stringify(rows)
    )
  }
})

test('reads a hook that is turned off, with nothing to run', async () => {
  assert.deepEqual(await hookWith([{ ...forUser, enabled: false }]), [
    { kind: 'off', version: '0.4.4' },
    [],
  ])
})

test('runs nothing in a scope it does not know', async () => {
  assert.deepEqual(await hookWith([{ ...forUser, scope: '--all' }]), [
    { kind: 'installed', version: '0.4.4' },
    [],
  ])
})

test('says that Claude Code was not found, with the command to run by hand', async () => {
  await onMachine({ programs: ['orca'] }, async (machine, runs) => {
    const { state, commands } = await readHook(machine, '/work/app')
    assert.deepEqual([state, lines(commands)], [{ kind: 'no-claude' }, install])
    assert.deepEqual(runs, [])
  })
})

test("says why Claude Code's list couldn't be read", async () => {
  const answers: [Ended, string][] = [
    [ended('', 1, '\u001b[31m✘ Not logged in\u001b[0m\n'), 'Not logged in'],
    [
      { ...ended('', null), timedOut: true },
      'It took too long and was stopped.',
    ],
    [ended('no JSON'), "Claude Code's list of plugins couldn't be read."],
    [
      ended('{"plugins":[]}'),
      "Claude Code's list of plugins couldn't be read.",
    ],
  ]
  for (const [answer, message] of answers) {
    await onMachine({ answer: () => answer }, async (machine) => {
      assert.deepEqual(await readHook(machine, '/work/app'), {
        state: { kind: 'unknown', message },
        commands: [],
      })
    })
  }
})

test('keeps a reason short, and says when there is none', () => {
  assert.equal(reasonOf(ended('', 1, `x${'y'.repeat(999)}`)).length, 300)
  assert.equal(reasonOf(ended('on stdout\n', 1)), 'on stdout')
  assert.equal(reasonOf(ended('', 1)), 'It gave no reason.')
})

test('tells where an installed copy comes from, and updates only one from its Git URL', async () => {
  const cases: [Ended, string, string[]][] = [
    [
      orcaList({ kind: 'git' }),
      'git',
      ['orca plugin update arigalil.openspec-logbook'],
    ],
    [orcaList({ kind: 'marketplace' }), 'catalog', []],
    [orcaList({ kind: 'local-path' }), 'folder', []],
    [orcaList({ kind: 'something new' }), 'unknown', []],
    [orcaList(undefined), 'unknown', []],
    [orcaList({ kind: 'git' }, 'local.openspec-logbook'), 'unknown', []],
    [ended('', 1, 'Orca is not running'), 'unknown', []],
  ]
  for (const [answer, origin, commands] of cases) {
    await onMachine({ answer: () => answer }, async (machine, runs) => {
      const found = await readPlugin(machine)
      assert.deepEqual(
        [found.origin, lines(found.commands)],
        [origin, commands],
        answer.stdout
      )
      assert.deepEqual(runs, [
        { program: 'orca', args: ['plugin', 'list', '--json'], cwd: undefined },
      ])
    })
  }
  await onMachine({ programs: [] }, async (machine) => {
    assert.deepEqual(
      await readPlugin(machine),
      { origin: 'unknown', commands: [] },
      'no orca'
    )
  })
})

test("asks Orca by the name its command has on Linux, where orca is GNOME's screen reader", async () => {
  const answer = () => orcaList({ kind: 'git' })
  await onMachine(
    { programs: ['orca', 'orca-ide'], answer },
    async (machine, runs) => {
      const { origin, commands } = await readPlugin({
        ...machine,
        platform: 'linux',
      })
      assert.deepEqual(
        [origin, lines(commands)],
        ['git', ['orca-ide plugin update arigalil.openspec-logbook']]
      )
      assert.deepEqual(runs, [
        {
          program: 'orca-ide',
          args: ['plugin', 'list', '--json'],
          cwd: undefined,
        },
      ])
    }
  )
  await onMachine({ programs: ['orca'], answer }, async (machine, runs) => {
    assert.deepEqual(await readPlugin({ ...machine, platform: 'linux' }), {
      origin: 'unknown',
      commands: [],
    })
    assert.deepEqual(runs, [], 'the screen reader is never started')
  })
})

test('takes a copy that runs from any other folder for a development copy, without asking Orca', async () => {
  for (const root of [
    '/repo/',
    '/repo/.orca/dev/',
    '/repo/plugins/openspec-logbook/',
  ]) {
    await onMachine({ root }, async (machine, runs) => {
      assert.deepEqual(await readPlugin(machine), {
        origin: 'development',
        commands: [],
      })
      assert.deepEqual(runs, [])
    })
  }
})

test('knows an installed copy by its folder on Windows too', async () => {
  const root = installed().replaceAll('/', '\\')
  await onMachine(
    { root, answer: () => orcaList({ kind: 'git' }) },
    async (machine) => {
      assert.equal((await readPlugin(machine)).origin, 'git')
    }
  )
})

test('asks GitHub for the latest release, and says nothing of the person or the project', async () => {
  const requests: unknown[] = []
  const latest = await readLatest({
    fetch: (url, { headers, signal, ...rest }) => {
      requests.push({ url, headers, rest, aborted: signal.aborted })
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ tag_name: 'v0.10.2', draft: false }),
      })
    },
  })
  assert.equal(latest, '0.10.2')
  assert.deepEqual(requests, [
    {
      url: 'https://api.github.com/repos/arigalil/orca-openspec-logbook/releases/latest',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'openspec-logbook',
      },
      rest: {},
      aborted: false,
    },
  ])
})

test('knows no latest release when GitHub fails, refuses, or names no version', async () => {
  const answering = (release: unknown, ok = true) => ({
    fetch: () => Promise.resolve({ ok, json: () => Promise.resolve(release) }),
  })
  assert.equal(
    await readLatest({ fetch: () => Promise.reject(new Error('offline')) }),
    null
  )
  assert.equal(
    await readLatest(answering({ tag_name: 'v0.5.0' }, false)),
    null,
    'refused'
  )
  for (const tag_name of [
    undefined,
    5,
    '0.5.0',
    'v0.5',
    'v0.5.0-beta.1',
    'v0.5.0; rm -rf ~',
  ]) {
    assert.equal(
      await readLatest(answering({ tag_name })),
      null,
      String(tag_name)
    )
  }
  assert.equal(await readLatest(answering(null)), null)
  const notJson = {
    fetch: () =>
      Promise.resolve({
        ok: true,
        json: () => Promise.reject(new Error('not JSON')),
      }),
  }
  assert.equal(await readLatest(notJson), null)
})
