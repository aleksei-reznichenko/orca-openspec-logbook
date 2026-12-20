// Loads the plugin into Orca with its developer tools: the header's switches to the component gallery
// and to the sample changes, which an installed copy never draws. It writes .orca/dev-tools, the
// marker the worker's `openspec.mode` looks for, runs `orca plugin dev watch` until it ends, and then
// deletes the marker, so the panel hides the tools from its next show. `.orca/` is gitignored, so no
// installed copy has the marker, and left out of the plugin's fingerprint, so writing it asks for no
// new approval.
// Usage: pnpm run dev [<dev watch options>]: by default `--check --shot .orca/shots`; `--approve <fingerprint>`
// and other options are passed on.
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const marker = fileURLToPath(new URL('../.orca/dev-tools', import.meta.url))
const options = process.argv.slice(2)
const args = ['plugin', 'dev', 'watch', '.', '--check', '--shot', '.orca/shots', ...options]

mkdirSync(fileURLToPath(new URL('../.orca/', import.meta.url)), { recursive: true })
writeFileSync(marker, 'Written by pnpm run dev while it runs: the panel draws its developer tools.\n')
const watch = spawn('orca', args, { cwd: root, stdio: 'inherit' })

// Ctrl-C reaches `dev watch` from the terminal too, and it unloads the plugin and exits: wait for that,
// then clean up. Passing it on would be a second Ctrl-C, which ends `dev watch` before it unloads.
process.on('SIGINT', () => {})
for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => watch.kill(signal))
watch.on('error', (error) => {
  rmSync(marker, { force: true })
  process.stderr.write(`pnpm run dev: couldn't start orca: ${error.message}\n`)
  process.exit(1)
})
watch.on('exit', (code, signal) => {
  rmSync(marker, { force: true })
  process.exit(code ?? (signal ? 1 : 0))
})
