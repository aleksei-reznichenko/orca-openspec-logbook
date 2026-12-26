// Tests for how the plugin wires up the timing hook, which `pnpm run test:hooks` runs. After changing a manifest
// or hooks.json, also run `claude plugin validate --strict` on the repo's root and on claude-plugin/.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const plugin = `${root}claude-plugin`
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const { hooks } = read(`${plugin}/hooks/hooks.json`)

test('runs the hook on each prompt, Skill call, call that can change a file, failed or not, and end of a turn', () => {
  const matchers = Object.entries(hooks).map(([event, groups]) => [
    event,
    groups.map((group) => group.matcher),
  ])
  assert.deepEqual(Object.fromEntries(matchers), {
    UserPromptSubmit: [undefined],
    PreToolUse: ['Skill'],
    PostToolUse: ['Write|Edit|MultiEdit|NotebookEdit|Bash'],
    PostToolUseFailure: ['Write|Edit|MultiEdit|NotebookEdit|Bash'],
    Stop: [undefined],
    Interrupt: [undefined],
  })
})

test('runs one script, the installed copy, with --plugin', () => {
  const script = 'hooks/openspec-timing.mjs'
  const commands = Object.values(hooks).flatMap((groups) =>
    groups.flatMap((group) => group.hooks.map((hook) => hook.command))
  )
  assert.deepEqual(
    [...new Set(commands)],
    [`node "\${CLAUDE_PLUGIN_ROOT}/${script}" --plugin`]
  )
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
