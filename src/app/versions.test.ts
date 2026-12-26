// When the panel asks for versions by itself (about-page, "Checking for a new release"), and the About page
// after the plugin's own update ("Updating the plugin"): `setup` and its heartbeat, in the mounted panel.

import type { MockRequests, TestPanel } from 'orca/testing'
import { assert, hostError, mockHost, test } from 'orca/testing'
import type { VersionsAnswer } from '../shared/openspec'
import {
  aboutRequests,
  done,
  hookAt,
  mountCounting,
  mountPanel,
  pressAbout,
  remount,
  rootKeys,
  tabs,
  tabsOn,
  text,
  versions,
  withHeartbeats,
} from '../testing'

const DAY_MS = 24 * 60 * 60 * 1000

/** What the panel persists of a check made `ago` ms ago that found `found`. */
const checked = (
  ago: number,
  { latest, ...installed }: VersionsAnswer = versions('0.5.0')
) => ({
  versions: {
    askedAt: Date.now() - ago,
    latest: latest ?? '',
    failed: latest === null,
    installed,
  },
})

/** A host whose worker runs version `own` of the plugin and answers `requests`. */
const hostOver = (requests: MockRequests, own = '0.5.0') =>
  mockHost({
    requests: { 'openspec.mode': { dev: true, version: own }, ...requests },
  })

const checks = (view: TestPanel) => aboutRequests(view.host).length
const aboutLabel = (view: TestPanel) =>
  view.find({ testId: 'about-button' })?.label

const workspace = (name: string) => ({
  context: {
    workspaceId: `workspace-${name}`,
    branch: name,
    displayName: name,
    terminals: [],
  },
})

test('checks for a new release once the last check is a day old, and then not for another day', async () => {
  await withHeartbeats(async (beat) => {
    const host = hostOver({ 'openspec.versions': versions('0.5.1') })
    const view = await mountPanel({
      host,
      persisted: { plugin: checked(DAY_MS - 10_000) },
    })
    beat(9)
    await view.settled()
    assert.deepEqual([checks(view), aboutLabel(view)], [0, 'About'])
    beat()
    await view.settled()
    assert.deepEqual(
      [checks(view), aboutLabel(view)],
      [1, 'Update available: 0.5.1']
    )
    beat(120)
    await view.settled()
    assert.equal(checks(view), 1)
    // Nor after the panel was hidden, or Orca restarted: each mount has a host, and so a count, of its own.
    const again = await remount(view, {
      options: { host: hostOver({ 'openspec.versions': versions('0.5.1') }) },
    })
    beat(120)
    await again.settled()
    assert.deepEqual(
      [checks(again), aboutLabel(again)],
      [0, 'Update available: 0.5.1']
    )
    await done(again)
  })
})

test('checks on the first heartbeat of a panel that never checked, on the sample changes too', async () => {
  await withHeartbeats(async (beat) => {
    const never = { askedAt: 0, latest: '', failed: false, installed: null }
    const host = hostOver({ 'openspec.versions': versions('0.5.0') })
    const view = await mountPanel({
      host,
      persisted: { plugin: { dataSource: 'sample', versions: never } },
    })
    assert.equal(checks(view), 0, 'the panel draws first')
    beat()
    await view.settled()
    assert.equal(checks(view), 1)
    await done(view)
  })
})

test('counts a check that failed as the one of its day, with no warning and the last release kept', async () => {
  await withHeartbeats(async (beat) => {
    const host = hostOver({
      'openspec.versions': () => {
        throw hostError('unavailable', 'no worker')
      },
    })
    const view = await mountPanel({
      host,
      persisted: { plugin: checked(DAY_MS) },
    })
    beat(120)
    await view.settled()
    assert.deepEqual([checks(view), aboutLabel(view)], [1, 'About'])
    await done(view)
  })
})

test('never checks while the panel is hidden, but on the first heartbeat after it shows', async () => {
  await withHeartbeats(async (beat) => {
    const host = hostOver({ 'openspec.versions': versions('0.5.0') })
    const view = await mountPanel({
      host,
      persisted: { plugin: checked(DAY_MS - 10_000) },
    })
    await view.setVisible(false)
    beat(60)
    await view.settled()
    assert.equal(checks(view), 0)
    await view.setVisible(true)
    beat()
    await view.settled()
    assert.equal(checks(view), 1)
    await done(view)
  })
})

test('draws nothing on heartbeats with no check due', async () => {
  await withHeartbeats(async (beat) => {
    // Without a worktree, as the sample chat that needs the person pulses (see `pulse`).
    const host = hostOver({
      'openspec.versions': versions('0.5.0'),
      'openspec.changes': { kind: 'no-worktree' },
    })
    const plugin = { ...checked(DAY_MS - 10_000), dataSource: 'worktree' }
    const { view, draws } = await mountCounting({ host, persisted: { plugin } })
    await view.settled()
    draws()
    beat(9)
    await view.settled()
    assert.deepEqual([checks(view), draws()], [0, 0])
    await done(view)
  })
})

test('reads the versions again when Orca focuses another worktree under the About page, whose hook may be another', async () => {
  await withHeartbeats(async (beat) => {
    const here = versions('0.5.0')
    const elsewhere = versions('0.5.0', { hook: { kind: 'missing' } })
    let answer = here
    const view = await mountPanel({
      host: hostOver({ 'openspec.versions': () => answer }),
    })
    const hook = () =>
      view.find({ testId: 'about-hook-action' })?.props.title
      ?? text(view, 'about-hook-standing')
    await view.emit('workspace.changed', workspace('main'))
    await pressAbout(view)
    assert.deepEqual([checks(view), hook()], [1, 'Up to date.'])
    // The same worktree, whose terminals changed.
    await view.emit('workspace.changed', workspace('main'))
    assert.equal(checks(view), 1)
    answer = elsewhere
    await view.emit('workspace.changed', workspace('other'))
    await view.settled()
    assert.deepEqual([checks(view), hook()], [2, 'Not installed'])
    // Hidden, it waits until the panel shows.
    answer = here
    await view.setVisible(false)
    await view.emit('workspace.changed', workspace('main'))
    beat(3)
    await view.settled()
    assert.equal(checks(view), 2)
    await view.setVisible(true)
    beat()
    await view.settled()
    assert.deepEqual([checks(view), hook()], [3, 'Up to date.'])
    // Off the page, nothing shows a hook to read again.
    await pressAbout(view)
    await view.emit('workspace.changed', workspace('other'))
    await view.settled()
    assert.equal(checks(view), 3)
    await done(view)
  })
})

/** Opens the About page on version 0.5.0 of the plugin, with 0.5.1 out, and ends that run of the panel. */
async function leaveOnAbout() {
  const view = await mountPanel({
    host: hostOver({ 'openspec.versions': versions('0.5.1') }),
  })
  await pressAbout(view)
  assert.equal(text(view, 'about-plugin-button'), 'Update to 0.5.1')
  return view
}

test('opens the About page again on the new version once the plugin was updated under it', async () => {
  await withHeartbeats(async (beat) => {
    const host = hostOver({ 'openspec.versions': versions('0.5.1') }, '0.5.1')
    const view = await remount(await leaveOnAbout(), { options: { host } })
    await view.settled()
    assert.deepEqual(
      [rootKeys(view), checks(view)],
      [['header', 'about-body'], 1]
    )
    assert.deepEqual(
      [
        text(view, 'about-plugin-title'),
        text(view, 'about-plugin-standing'),
        text(view, 'about-plugin-button'),
      ],
      ['OpenSpec Logbook v0.5.1', 'Up to date.', undefined]
    )
    // The hook that came with the last version is outdated by the new one.
    assert.equal(text(view, 'about-hook-button'), 'Update to 0.5.1')
    // Left, the page stays closed, whatever later answers say of the version.
    await pressAbout(view)
    beat(20)
    await view.settled()
    assert.deepEqual(
      [tabs(view), view.persisted.plugin.aboutVersion],
      [tabsOn('active'), '']
    )
    await done(view)
  })
})

test('stays off the About page when the panel was only hidden on it', async () => {
  const view = await remount(await leaveOnAbout(), {
    options: { host: hostOver({}) },
  })
  await view.settled()
  assert.deepEqual([tabs(view), checks(view)], [tabsOn('active'), 0])
  assert.equal(
    view.persisted.plugin.aboutVersion,
    '',
    'so a later update opens nothing'
  )
  await done(view)
})

test('opens the page again only once the worker says the version', async () => {
  await withHeartbeats(async (beat) => {
    let starting = true
    const mode = () => {
      if (starting) throw hostError('unavailable', 'starting')
      return { dev: true, version: '0.5.1' }
    }
    const answer = versions('0.5.1', { hook: hookAt('0.5.1') })
    const host = mockHost({
      requests: { 'openspec.mode': mode, 'openspec.versions': answer },
    })
    const view = await remount(await leaveOnAbout(), { options: { host } })
    await view.settled()
    assert.deepEqual(tabs(view), tabsOn('active'))
    starting = false
    beat(5)
    await view.settled()
    assert.deepEqual(
      [rootKeys(view), text(view, 'about-plugin-title')],
      [['header', 'about-body'], 'OpenSpec Logbook v0.5.1']
    )
    await done(view)
  })
})
