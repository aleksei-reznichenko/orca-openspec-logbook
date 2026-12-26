import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { read, set } from 'orca'
import type { MockRequests } from 'orca/testing'
import { assert, mockHost, test } from 'orca/testing'
import type { InstallAnswer, VersionsAnswer } from '../../shared/openspec'
import {
  aboutRequests,
  deferred,
  hookAt,
  mountPanel,
  versions,
} from '../../testing'
import { pluginName, pluginSentence, repositoryUrl } from './about'
import {
  availableUpdate,
  checking,
  checkVersions,
  install,
  installing,
  isCheckDue,
  isOlder,
  knownVersions,
  outcomes,
  pluginVersion,
  standing,
} from './versions'

test("names the plugin as its manifest does, which the panel can't read", () => {
  const manifest = JSON.parse(
    readFileSync(
      fileURLToPath(new URL('../../../orca-plugin.json', import.meta.url)),
      'utf8'
    )
  )
  assert.deepEqual(
    [pluginName, pluginSentence, repositoryUrl],
    [manifest.name, manifest.description, manifest.repository]
  )
})

test('compares versions by their numbers, and says nothing of what is no version', () => {
  const older: [string, string][] = [
    ['0.9.0', '0.10.0'],
    ['0.4.4', '0.5.0'],
    ['0.5.9', '0.5.10'],
    ['0.99.99', '1.0.0'],
  ]
  for (const [one, other] of older) {
    assert.deepEqual(
      [isOlder(one, other), isOlder(other, one), isOlder(one, one)],
      [true, false, false],
      one
    )
  }
  for (const other of ['', 'unknown', '0.5', 'v0.5.0', '0.5.0-beta.1']) {
    assert.deepEqual(
      [isOlder('0.5.0', other), isOlder(other, '0.5.0')],
      [null, null],
      other
    )
  }
})

/** The warning, and how the plugin and the hook stand, with the plugin at `own` and the last check's `answer`. */
function known(own: string, { latest, ...installed }: VersionsAnswer) {
  set(pluginVersion, own)
  set(knownVersions, {
    askedAt: 0,
    latest: latest ?? '',
    failed: latest === null,
    installed,
  })
  return [read(availableUpdate), read(standing).plugin, read(standing).hook]
}

// about-page, "Warning of an outdated version"

test('warns of an outdated plugin from its Git URL, and of an outdated hook, by the latest release', () => {
  assert.deepEqual(
    known('0.5.0', versions('0.5.1', { hook: hookAt('0.5.1') })),
    ['0.5.1', 'outdated', 'latest']
  )
  assert.deepEqual(
    known('0.5.1', versions('0.5.1')),
    ['0.5.1', 'latest', 'outdated'],
    'the hook alone'
  )
  assert.deepEqual(
    known('0.5.1', versions('0.5.1', { hook: hookAt('0.5.1') })),
    ['', 'latest', 'latest']
  )
})

test("warns of no plugin that isn't updated from here, but of its hook", () => {
  for (const origin of [
    'catalog',
    'folder',
    'development',
    'unknown',
  ] as const) {
    const upToDate = versions('0.5.1', { origin, hook: hookAt('0.5.1') })
    assert.deepEqual(known('0.5.0', upToDate), ['', null, 'latest'], origin)
    assert.deepEqual(
      known('0.5.0', versions('0.5.1', { origin })),
      ['0.5.1', null, 'outdated'],
      origin
    )
  }
})

test("warns of no hook that isn't installed, is turned off, or can't be read", () => {
  for (const hook of [
    { kind: 'missing' },
    { kind: 'off', version: '0.4.0' },
    { kind: 'no-claude' },
    { kind: 'unknown', message: 'broken' },
    { kind: 'installed', version: 'unknown' },
  ] as const) {
    assert.deepEqual(
      known('0.5.1', versions('0.5.1', { hook })),
      ['', 'latest', null],
      hook.kind
    )
  }
})

test('warns of nothing before a check found a release or the worker said the version', () => {
  assert.deepEqual(known('0.5.0', versions(null)), ['', null, null])
  assert.deepEqual(known('', versions('0.5.1', { hook: hookAt('0.5.1') })), [
    '',
    null,
    'latest',
  ])
})

test('finds the check due a day after the last, and after a clock that was set back', () => {
  const day = 24 * 60 * 60 * 1000
  const due = (ago: number) => {
    set(knownVersions, { ...read(knownVersions), askedAt: Date.now() - ago })
    return isCheckDue()
  }
  assert.deepEqual(
    [due(0), due(day - 1000), due(day), due(9 * day), due(-day)],
    [false, false, true, true, true]
  )
  set(knownVersions, { ...read(knownVersions), askedAt: 0 })
  assert.equal(isCheckDue(), true, 'before the first')
})

/** Mounts the panel over a worker that answers the About page's requests with `requests`. */
async function mountOver(requests: MockRequests) {
  const host = mockHost({
    requests: { 'openspec.mode': { dev: true }, ...requests },
  })
  return mountPanel({ host })
}

test('keeps what a check found, and through one that fails', async () => {
  const answers: (() => VersionsAnswer)[] = [
    () => versions('0.5.1'),
    // GitHub can't be reached: the installed versions are read all the same.
    () => versions(null, { hook: { kind: 'missing' } }),
    () => {
      throw new Error('no worker')
    },
  ]
  const view = await mountOver({
    'openspec.versions': () => (answers.shift() ?? (() => versions(null)))(),
  })
  const shown = () => {
    const { latest, failed, installed } = read(knownVersions)
    return [latest, failed, installed?.hook.kind, read(checking)]
  }
  const before = Date.now()
  await checkVersions()
  assert.deepEqual(shown(), ['0.5.1', false, 'installed', false])
  assert.ok(read(knownVersions).askedAt >= before)
  await checkVersions()
  assert.deepEqual(
    shown(),
    ['0.5.1', true, 'missing', false],
    'the release found before stays'
  )
  set(knownVersions, { ...read(knownVersions), askedAt: 0 })
  await checkVersions()
  assert.deepEqual(
    shown(),
    ['0.5.1', true, 'missing', false],
    'and the hook, with no answer at all'
  )
  assert.ok(
    read(knownVersions).askedAt >= before,
    'a failed check counts as one'
  )
  await view.unmount()
})

test("lands only the newest check's answer", async () => {
  const [first, second] = [
    deferred<VersionsAnswer>(),
    deferred<VersionsAnswer>(),
  ]
  const pending = [first, second]
  const view = await mountOver({
    'openspec.versions': () => pending.shift()?.promise ?? versions(null),
  })
  const checks = [checkVersions(), checkVersions()]
  first.resolve(versions('0.5.1', { hook: { kind: 'missing' } }))
  await checks[0]
  assert.deepEqual([read(knownVersions).latest, read(checking)], ['', true])
  second.resolve(versions('0.5.2'))
  await checks[1]
  assert.deepEqual(
    [read(knownVersions).latest, read(checking)],
    ['0.5.2', false]
  )
  await view.unmount()
})

test('installs one of the two at a time, and then reads what is installed', async () => {
  const gate = deferred<InstallAnswer>()
  const answers = [
    versions('0.5.1'),
    versions('0.5.1', { hook: hookAt('0.5.1') }),
  ]
  const view = await mountOver({
    'openspec.versions': () => answers.shift() ?? versions(null),
    'openspec.install': () => gate.promise,
  })
  await checkVersions()
  const updating = install('hook')
  await install('plugin')
  assert.deepEqual(
    [read(installing), aboutRequests(view.host)],
    ['hook', ['versions', 'install hook']]
  )
  gate.resolve({ kind: 'done' })
  await updating
  assert.deepEqual(
    [read(installing), read(outcomes)],
    [null, { hook: { kind: 'done' } }]
  )
  assert.deepEqual(aboutRequests(view.host), [
    'versions',
    'install hook',
    'versions',
  ])
  assert.deepEqual(read(knownVersions).installed?.hook, hookAt('0.5.1'))
  await view.unmount()
})

test('installs nothing while a check runs, whose answer may change what a press would run', async () => {
  const gate = deferred<VersionsAnswer>()
  const view = await mountOver({
    'openspec.versions': () => gate.promise,
    'openspec.install': { kind: 'done' },
  })
  const check = checkVersions()
  await install('hook')
  assert.deepEqual(aboutRequests(view.host), ['versions'])
  gate.resolve(versions('0.5.1'))
  await check
  await view.unmount()
})

test('keeps why an installation failed, until the next press', async () => {
  const answers: (() => InstallAnswer)[] = [
    () => ({ kind: 'failed', message: 'offline' }),
    () => {
      throw new Error('no worker')
    },
    () => ({ kind: 'needs-approval' }),
  ]
  const view = await mountOver({
    'openspec.install': () => (answers.shift() ?? (() => ({ kind: 'done' })))(),
  })
  await install('hook')
  assert.deepEqual(read(outcomes), {
    hook: { kind: 'failed', message: 'offline' },
  })
  await install('hook')
  assert.deepEqual(read(outcomes).hook, {
    kind: 'failed',
    message: 'no worker',
  })
  await install('plugin')
  assert.deepEqual(read(outcomes).plugin, { kind: 'needs-approval' })
  assert.deepEqual(
    aboutRequests(view.host),
    ['install hook', 'install hook', 'install plugin'],
    'no check after them'
  )
  await view.unmount()
})
