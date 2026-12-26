// Copies package.json's version into the manifests that Orca and Claude Code read: orca-plugin.json, and the
// timing hook's plugin.json, whose installed copies Claude Code updates only when its version changes.
// Changesets keeps the version in package.json (`changeset version` bumps it there and writes CHANGELOG.md),
// so `pnpm run release:version` runs this after it, and the release tags `v<version>` from it.
// Only a manifest's "version" line changes, so the rest keeps its formatting.
// Usage: node scripts/sync-version.mjs [--check]: with --check it changes nothing and exits 1 while a
// manifest's version differs from package.json's, as CI runs it.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const manifests = [
  'orca-plugin.json',
  'claude-plugin/.claude-plugin/plugin.json',
]
const inRepo = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))
const check = process.argv.includes('--check')

const { version } = JSON.parse(readFileSync(inRepo('package.json'), 'utf8'))
if (
  typeof version !== 'string'
  || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)
) {
  fail(
    `package.json has no semver "version" (found ${JSON.stringify(version)})`
  )
}

const behind = []
for (const path of manifests) {
  const manifest = readFileSync(inRepo(path), 'utf8')
  const current = JSON.parse(manifest).version
  if (current === version)
    process.stdout.write(`${path} is at ${version}, as package.json\n`)
  else if (check) behind.push(`${path} is at ${current}`)
  else {
    writeFileSync(inRepo(path), withVersion(manifest, path))
    process.stdout.write(`${path}: ${current} → ${version}\n`)
  }
}
if (behind.length > 0) {
  fail(
    `${behind.join(' and ')}, package.json at ${version}: run node scripts/sync-version.mjs`
  )
}

/**
 * The manifest with package.json's version on the first line that starts with the key: "manifestVersion"
 * doesn't match. Parsed back before it is written, so a nested "version" above the top-level one would stop
 * it rather than change the wrong value.
 */
function withVersion(manifest, path) {
  const updated = manifest.replace(
    /^(\s*"version":\s*)"[^"]*"/m,
    `$1"${version}"`
  )
  if (JSON.parse(updated).version !== version)
    fail(`found no top-level "version" line in ${path} to update`)
  return updated
}

function fail(message) {
  process.stderr.write(`sync-version: ${message}\n`)
  process.exit(1)
}
