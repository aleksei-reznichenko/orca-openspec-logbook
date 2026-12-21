// Tests for how the timing hook is wired up, which `pnpm run test:hooks` runs: this repo's settings run it by
// its path, and the plugin's hooks.json runs the installed copy, on the same events.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const plugin = `${root}claude-plugin`
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const settings = read(`${root}.claude/settings.json`).hooks
const pluginHooks = read(`${plugin}/hooks/hooks.json`).hooks

/** The commands of a list of hooks. */
const commands = (hooks) =>
  Object.values(hooks).flatMap((groups) => groups.flatMap((group) => group.hooks.map((hook) => hook.command)))

/** A list of hooks with its commands taken out. */
const wiring = (hooks) => JSON.parse(JSON.stringify(hooks, (key, value) => (key === 'command' ? undefined : value)))

test("runs the hook on the same events from the plugin as from this repo's settings", () => {
  assert.deepEqual(wiring(pluginHooks), wiring(settings))
})

test("runs one script, the installed copy with --plugin and this repo's without", () => {
  const script = 'hooks/openspec-timing.mjs'
  assert.deepEqual([...new Set(commands(pluginHooks))], [`node "\${CLAUDE_PLUGIN_ROOT}/${script}" --plugin`])
  assert.deepEqual([...new Set(commands(settings))], [`node "$CLAUDE_PROJECT_DIR/claude-plugin/${script}"`])
  assert.ok(existsSync(`${plugin}/${script}`))
})

test('lists the plugin in the marketplace under its own name, from its own folder', () => {
  const { plugins } = read(`${root}.claude-plugin/marketplace.json`)
  const { name } = read(`${plugin}/.claude-plugin/plugin.json`)
  assert.deepEqual(
    plugins.map((entry) => [entry.name, entry.source]),
    [[name, './claude-plugin']]
  )
})
