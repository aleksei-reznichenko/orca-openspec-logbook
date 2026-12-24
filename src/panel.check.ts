// The panel's states that `orca plugin check` draws, each by its name, against a stand-in for Orca and for the
// plugin's worker; `orca plugin shot . --scenario <name>` takes a picture of one. Orca never loads this file.
//
// Each answers `openspec.versions` itself, so no check starts Claude Code or asks GitHub.

import type { CheckScenario } from 'orca/testing'
import { defineCheck } from 'orca/testing'
import type { HookState, PluginOrigin, VersionsAnswer } from './shared/openspec'
import { hookAt, versions } from './testing/fixtures'

/**
 * The About page over a worker that found `answer`, with version 0.5.0 of the plugin running. A check can't press
 * the (i) button, but the page also opens by itself once the plugin was updated under it (see `resumeAbout`).
 */
const about = (answer: VersionsAnswer): CheckScenario => ({
  persisted: { plugin: { aboutVersion: '0.4.4' } },
  requests: { 'openspec.mode': { dev: false, version: '0.5.0' }, 'openspec.versions': answer },
})

/** The same, with the hook in the state `hook` and the plugin from its Git URL, up to date. */
const aboutHook = (hook: HookState) => about(versions('0.5.0', { hook }))

/** The same, with the hook up to date and a copy of the plugin from elsewhere. */
const aboutCopy = (origin: PluginOrigin) => about(versions('0.5.0', { origin }))

export default defineCheck({
  changes: { requests: { 'openspec.mode': { dev: true, version: '0.5.0' }, 'openspec.versions': versions('0.5.0') } },
  'about, up to date': aboutHook(hookAt('0.5.0')),
  'about, both outdated': about(versions('0.5.1', { hook: hookAt('0.4.4') })),
  'about, no hook': aboutHook({ kind: 'missing' }),
  'about, hook turned off': aboutHook({ kind: 'off', version: '0.4.4' }),
  'about, no Claude Code': aboutHook({ kind: 'no-claude' }),
  'about, hook unknown': aboutHook({ kind: 'unknown', message: 'Not logged in' }),
  'about, development copy': aboutCopy('development'),
  'about, check failed': about(versions(null)),
})
