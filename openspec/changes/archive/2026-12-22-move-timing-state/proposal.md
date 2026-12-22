# Proposal

## Why

The timing hook keeps its own files in `.orca/openspec-timing/`. `.orca/` is Orca's folder, but the hook is a Claude Code plugin that also logs projects that never open in Orca, and it leaves an `.orca/` folder in them. The OpenSpec CLI has a folder for this kind of state, `openspec/.local/`, and the plugin was first released in 0.4.0 on 2026-12-22, so few projects hold any state to move yet.

## What Changes

- The hook keeps its own files (`pending.jsonl`, `state.json`, `errors.log` and its lock) in `openspec/.local/timing/` instead of `.orca/openspec-timing/`. The folder still ignores itself in Git.
- On its first run in a project that has the old folder, the hook moves it, so a turn under way and explore time that waits for its change aren't lost. The rest of `.orca/` stays as it is, and `.orca/` goes only if nothing is left in it.
- `pnpm run timing:rebuild` looks for the waiting events in the new folder.

The logs, `openspec/changes/<name>/timing.jsonl`, stay where they are and say what they said. The panel doesn't change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timing-log`: where the hook keeps its own files, that they stay out of Git there, and that an update takes over what an earlier version kept elsewhere.

## Impact

- Code: `claude-plugin/hooks/openspec-timing.mjs` and its tests, and the path in `scripts/openspec-timing-rebuild.mjs`.
- `README.md` and `CLAUDE.md`, and a changeset: people get a change to the hook only with a new version.
- Working on this repository: Orca skips `.orca/` in a development folder, but not `openspec/`. A plugin loaded from the repo root would reload at every run of the hook. `pnpm run dev` loads a copy without `openspec/`, so it isn't affected.
- The Orca plugin's manifest, worker and panel stay as they are, so there is nothing new to approve.
