// Copies package.json's version into orca-plugin.json, the version Orca reads. Changesets keeps the
// version in package.json (`changeset version` bumps it there and writes CHANGELOG.md), so
// `pnpm run release:version` runs this right after it, and the release tags `v<version>` from it.
// Only the manifest's "version" line changes, so the rest keeps its formatting.
// Usage: node scripts/sync-version.mjs [--check]: with --check it changes nothing and exits 1 while the
// two versions differ, as CI runs it.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const packageFile = fileURLToPath(new URL('../package.json', import.meta.url))
const manifestFile = fileURLToPath(new URL('../orca-plugin.json', import.meta.url))
const check = process.argv.includes('--check')

const { version } = JSON.parse(readFileSync(packageFile, 'utf8'))
const manifest = readFileSync(manifestFile, 'utf8')
const current = JSON.parse(manifest).version

if (typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
  fail(`package.json has no semver "version" (found ${JSON.stringify(version)})`)
}
if (current === version) {
  process.stdout.write(`orca-plugin.json is at ${version}, as package.json\n`)
  process.exit(0)
}
if (check) {
  fail(`orca-plugin.json is at ${current}, package.json at ${version}: run node scripts/sync-version.mjs`)
}

// The first line that starts with the key: "manifestVersion" doesn't match. Parsed back before writing,
// so a nested "version" above the top-level one would stop it rather than change the wrong value.
const updated = manifest.replace(/^(\s*"version":\s*)"[^"]*"/m, `$1"${version}"`)
if (JSON.parse(updated).version !== version) fail('found no top-level "version" line in orca-plugin.json to update')
writeFileSync(manifestFile, updated)
process.stdout.write(`orca-plugin.json: ${current} → ${version}\n`)

function fail(message) {
  process.stderr.write(`sync-version: ${message}\n`)
  process.exit(1)
}
