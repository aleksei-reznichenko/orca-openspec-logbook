// Loads the plugin into Orca with its developer tools: the About page's switches, in the header, to the
// component gallery and to the sample changes, which an installed copy never draws.
//
// Orca reloads the whole plugin, its worker and its panel, when any file of the folder it loaded changes,
// but for those under `.git`, `.orca` and `node_modules`. This repo's root also holds `openspec/`, so
// loading the root would start the panel over at every task ticked in a `tasks.md` and every run of the
// timing hook, which keeps its state there, where an installed copy redraws the ticked rows alone. So this
// loads a copy of only what the plugin is made of (`parts`), in `.orca/dev/`, and copies each save there
// while it runs.
//
// The copy also gets `.orca/dev-tools`, the marker the worker's `openspec.mode` looks for, until `orca
// plugin dev watch` ends: then the panel hides the tools from its next show. `.orca/` is gitignored, so no
// installed copy has the marker, and left out of the plugin's fingerprint, so writing it asks for no
// new approval. Orca ties an approval to the folder, so the copy has its own, asked for once.
// Usage: pnpm run dev [<dev watch options>]: by default `--check --shot .orca/shots`; `--approve <fingerprint>`
// and other options are passed on.
import { spawn } from 'node:child_process'
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  watch,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const copy = join(root, '.orca', 'dev')
const marker = join(copy, '.orca', 'dev-tools')
/** What Orca loads: the manifest, and the panel's and the worker's code. */
const parts = ['orca-plugin.json', 'src']

/** The files among `parts` in the folder `base`, by their paths in it. */
function filesIn(base) {
  return parts.flatMap((part) => {
    const stat = statSync(join(base, part), { throwIfNoEntry: false })
    if (!stat?.isDirectory()) return stat ? [part] : []
    return readdirSync(join(base, part), {
      recursive: true,
      withFileTypes: true,
    })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        join(entry.parentPath, entry.name).slice(join(base, '/').length)
      )
  })
}

/** Makes the copy hold what the repo holds, writing only the files that differ, as Orca reloads at each write. */
function sync() {
  const files = new Set(filesIn(root))
  for (const file of filesIn(copy))
    if (!files.has(file)) rmSync(join(copy, file))
  for (const file of files) {
    const [from, to] = [join(root, file), join(copy, file)]
    const text = readFileSync(from)
    if (
      statSync(to, { throwIfNoEntry: false })?.isFile()
      && readFileSync(to).equals(text)
    )
      continue
    mkdirSync(dirname(to), { recursive: true })
    writeFileSync(to, text)
  }
}

/** Syncs once a save's events are over. A file that goes away in the middle has an event of its own. */
let pending
function syncSoon() {
  clearTimeout(pending)
  pending = setTimeout(() => {
    try {
      sync()
    } catch (error) {
      process.stderr.write(
        `pnpm run dev: couldn't copy a save: ${error.message}\n`
      )
    }
  }, 50)
}

sync()
mkdirSync(dirname(marker), { recursive: true })
writeFileSync(
  marker,
  'Written by pnpm run dev while it runs: the panel draws its developer tools.\n'
)
watch(join(root, 'src'), { recursive: true }, syncSoon)
// The folder, not the manifest itself: an editor that saves by replacing the file would end a watch on it.
watch(root, (_, name) => {
  if (name === 'orca-plugin.json') syncSoon()
})

const options = process.argv.slice(2)
const args = [
  'plugin',
  'dev',
  'watch',
  copy,
  '--check',
  '--shot',
  '.orca/shots',
  ...options,
]
const orca = spawn('orca', args, { cwd: root, stdio: 'inherit' })

// Ctrl-C reaches `dev watch` from the terminal too, and it unloads the plugin and exits: wait for that,
// then clean up. Passing it on would be a second Ctrl-C, which ends `dev watch` before it unloads.
process.on('SIGINT', () => {})
for (const signal of ['SIGTERM', 'SIGHUP'])
  process.on(signal, () => orca.kill(signal))
orca.on('error', (error) => {
  rmSync(marker, { force: true })
  process.stderr.write(`pnpm run dev: couldn't start orca: ${error.message}\n`)
  process.exit(1)
})
orca.on('exit', (code, signal) => {
  rmSync(marker, { force: true })
  process.exit(code ?? (signal ? 1 : 0))
})
