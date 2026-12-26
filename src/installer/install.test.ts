import { assert, test } from 'orca/testing'
import type { Run } from '../testing'
import { deferred, ended, installed, onMachine, orcaList } from '../testing'
import { installer, readVersions } from './install'
import type { Ended } from './programs'

const line = ({ program, args }: Run) => [program, ...args].join(' ')

/** What `claude plugin list --json` prints for the hook in `scope`, or for none. */
const hookList = (scope?: string, enabled = true) =>
  ended(
    JSON.stringify(
      scope
        ? [
            {
              id: 'openspec-timing@openspec-logbook',
              version: '0.4.3',
              scope,
              enabled,
            },
          ]
        : []
    )
  )

/** Answers both lists as `claude` and `orca` say, and every other command as `rest` says, by its line. */
const answering =
  (
    claude: Ended,
    orca: Ended,
    rest: (command: string) => Ended = () => ended('')
  ) =>
  (run: Run): Ended => {
    if (run.args[1] !== 'list') return rest(line(run))
    return run.program === 'claude' ? claude : orca
  }

const listHook = 'claude plugin list --json'
const listPlugins = 'orca plugin list --json'
const git = orcaList({ kind: 'git' })

test('installs the hook for the person when it is missing', async () => {
  await onMachine(
    { answer: answering(hookList(), git) },
    async (machine, runs) => {
      assert.deepEqual(await installer(machine)('hook', '/work/app'), {
        kind: 'done',
      })
      assert.deepEqual(runs.map(line), [
        listHook,
        'claude plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook',
      ])
      assert.deepEqual(
        new Set(runs.map((run) => run.cwd)),
        new Set(['/work/app'])
      )
    }
  )
})

test('updates the hook where it is installed, once the marketplace is refreshed', async () => {
  for (const scope of ['user', 'project', 'local', 'managed']) {
    await onMachine(
      { answer: answering(hookList(scope), git) },
      async (machine, runs) => {
        assert.deepEqual(await installer(machine)('hook', '/work/app'), {
          kind: 'done',
        })
        assert.deepEqual(runs.map(line), [
          listHook,
          'claude plugin marketplace update openspec-logbook',
          `claude plugin update openspec-timing@openspec-logbook --scope ${scope}`,
        ])
      }
    )
  }
})

test('updates the plugin by the key that Orca installed it under', async () => {
  const root = installed('someone.openspec-logbook')
  const answer = answering(
    hookList(),
    orcaList({ kind: 'git' }, 'someone.openspec-logbook')
  )
  await onMachine({ root, answer }, async (machine, runs) => {
    assert.deepEqual(await installer(machine)('plugin', '/work/app'), {
      kind: 'done',
    })
    assert.deepEqual(runs.map(line), [
      listPlugins,
      'orca plugin update someone.openspec-logbook',
    ])
  })
})

test('leaves an update that asks for more access to the person, and never approves one', async () => {
  const answer = answering(hookList(), git, () =>
    ended('', 3, 'arigalil.openspec-logbook 0.5.0 needs approval')
  )
  await onMachine({ answer }, async (machine, runs) => {
    assert.deepEqual(await installer(machine)('plugin', '/work/app'), {
      kind: 'needs-approval',
    })
    assert.equal(runs.length, 2, 'nothing runs after it')
    assert.ok(
      !runs.some((run) => run.args.some((arg) => arg.startsWith('--approve')))
    )
  })
  // The same exit code of Claude Code's CLI means nothing of the kind.
  await onMachine(
    { answer: answering(hookList(), git, () => ended('', 3, 'No')) },
    async (machine) => {
      assert.deepEqual(await installer(machine)('hook', '/work/app'), {
        kind: 'failed',
        message: 'No',
      })
    }
  )
})

test('stops at the first command that fails, with its reason', async () => {
  const offline = ended(
    '',
    1,
    '✘ Failed to update marketplace: could not reach github.com\n'
  )
  await onMachine(
    { answer: answering(hookList('user'), git, () => offline) },
    async (machine, runs) => {
      const message = 'Failed to update marketplace: could not reach github.com'
      assert.deepEqual(await installer(machine)('hook', '/work/app'), {
        kind: 'failed',
        message,
      })
      assert.equal(runs.length, 2)
    }
  )
})

test('updates the plugin with orca-ide on Linux, and leaves more access to the person there too', async () => {
  const programs = ['claude', 'orca', 'orca-ide']
  for (const [code, kind] of [
    [0, 'done'],
    [3, 'needs-approval'],
  ] as const) {
    await onMachine(
      { programs, answer: answering(hookList(), git, () => ended('', code)) },
      async (machine, runs) => {
        assert.deepEqual(
          await installer({ ...machine, platform: 'linux' })(
            'plugin',
            '/work/app'
          ),
          { kind }
        )
        assert.deepEqual(runs.map(line), [
          'orca-ide plugin list --json',
          'orca-ide plugin update arigalil.openspec-logbook',
        ])
      }
    )
  }
})

test('runs nothing where there is nothing to install or update', async () => {
  const cases: [Parameters<typeof onMachine>[0], 'plugin' | 'hook', string][] =
    [
      [
        { answer: answering(hookList('user', false), git) },
        'hook',
        'The hook is turned off in Claude Code.',
      ],
      [{ answer: answering(ended('', 1, 'broken'), git) }, 'hook', 'broken'],
      [
        { answer: answering(hookList('new'), git) },
        'hook',
        "Claude Code doesn't say where the hook is installed.",
      ],
      [
        { programs: ['orca'] },
        'hook',
        "Claude Code wasn't found on this machine.",
      ],
      [
        { answer: answering(hookList(), orcaList({ kind: 'marketplace' })) },
        'plugin',
        "This copy wasn't installed from its Git URL.",
      ],
      [
        { root: '/repo/' },
        'plugin',
        "This copy wasn't installed from its Git URL.",
      ],
    ]
  for (const [options, what, message] of cases) {
    await onMachine(options, async (machine, runs) => {
      assert.deepEqual(await installer(machine)(what, '/work/app'), {
        kind: 'failed',
        message,
      })
      assert.ok(
        runs.every((run) => run.args[1] === 'list'),
        message
      )
    })
  }
})

test('runs one installation at a time, and another one after it', async () => {
  await onMachine(
    { answer: answering(hookList(), git) },
    async (machine, runs) => {
      const gate = deferred<void>()
      const install = installer({
        ...machine,
        run: async (...call) => {
          await gate.promise
          return machine.run(...call)
        },
      })
      const first = install('hook', '/work/app')
      const message = 'Another installation is still running.'
      assert.deepEqual(await install('plugin', '/work/app'), {
        kind: 'failed',
        message,
      })
      gate.resolve()
      assert.deepEqual(await first, { kind: 'done' })
      assert.deepEqual(await install('plugin', '/work/app'), { kind: 'done' })
      assert.equal(runs.length, 4)
    }
  )
})

test('lets another installation start after one that broke', async () => {
  await onMachine({ answer: answering(hookList(), git) }, async (machine) => {
    let broken = true
    const run: typeof machine.run = (...call) =>
      broken ? Promise.reject(new Error('broken')) : machine.run(...call)
    const install = installer({ ...machine, run })
    await assert.rejects(install('hook', '/work/app'))
    broken = false
    assert.deepEqual(await install('hook', '/work/app'), { kind: 'done' })
  })
})

test('gives all its commands together less time than Orca gives the request', async () => {
  await onMachine(
    { answer: answering(hookList('user'), git) },
    async (machine) => {
      const times: number[] = []
      const run: typeof machine.run = (file, args, options) => {
        times.push(options.timeoutMs)
        return machine.run(file, args, options)
      }
      await installer({ ...machine, run })('hook', '/work/app')
      const [, marketplace = 0, update = 0] = times
      assert.ok(
        marketplace <= 110_000 && update <= marketplace && update > 100_000,
        times.join(' ')
      )
    }
  )
})

test('reads both versions and the latest release, with the lines that a press would run', async () => {
  await onMachine(
    { answer: answering(hookList('user'), git) },
    async (machine, runs) => {
      const fetch = () =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ tag_name: 'v0.5.0' }),
        })
      assert.deepEqual(await readVersions({ ...machine, fetch }, '/work/app'), {
        origin: 'git',
        hook: { kind: 'installed', version: '0.4.3' },
        commands: {
          plugin: ['orca plugin update arigalil.openspec-logbook'],
          hook: [
            'claude plugin marketplace update openspec-logbook',
            'claude plugin update openspec-timing@openspec-logbook --scope user',
          ],
        },
        latest: '0.5.0',
      })
      assert.deepEqual(
        runs.map(line).sort(),
        [listHook, listPlugins],
        'it only lists'
      )
      assert.equal(
        (await readVersions(machine, '/work/app')).latest,
        null,
        'without a network'
      )
    }
  )
})
