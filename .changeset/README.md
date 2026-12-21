# Changesets

Each Markdown file here is a changeset: a release note for the next version of the Orca plugin and the
Claude Code plugin, which share one, and the semver bump it asks for (`patch`, `minor` or `major`). Add one
with `pnpm changeset`, in the pull request whose change it describes, when that change is worth a line in
`CHANGELOG.md`. Changes to tests, docs or tooling need none. A change to what the timing hook
(`claude-plugin/`) does needs one: people get it only with a new version.

On `main`, the Release workflow (`.github/workflows/release.yml`) gathers them into a "Version Packages" pull
request: `pnpm run release:version` bumps `package.json`, copies the version into both plugins' manifests and
writes `CHANGELOG.md`. Merging that pull request tags `v<version>` and creates a GitHub Release from its
changelog section. See https://changesets.dev.
