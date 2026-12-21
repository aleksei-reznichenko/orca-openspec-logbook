# Proposal

## Why

The panel's times and costs come from `timing.jsonl`, which only this repository's Claude Code hook writes. To get them in another project, a person has to copy two scripts, merge five hook entries into the project's settings and edit its `.gitignore`, then do it again for every fix to the hook. Claude Code can install and update hooks as a plugin, from a folder of this repository.

## What Changes

- The timing hook becomes a Claude Code plugin, `openspec-timing`, in this repository's new `claude-plugin/` folder. The repository also becomes the marketplace that lists it, `openspec-logbook`. One command in a Claude Code chat installs it: `/plugin install openspec-timing --marketplace arigalil/orca-openspec-logbook`.
- The hook's two scripts and their tests move from `.claude/hooks/` to `claude-plugin/hooks/`. This repository's own `.claude/settings.json` runs them from there, so there is one copy, and work on this repository keeps being logged without the plugin.
- The plugin stays quiet in a project whose own settings already run the hook, as this repository's do and as those of anyone who followed the README do. Without that, each turn's prompt and phase would be logged twice.
- The hook keeps its state folder, `.orca/openspec-timing/`, out of Git by itself, so nobody has to edit a `.gitignore`.
- The plugin has the Orca plugin's version, and a release bumps both.
- The README's manual steps give way to the command, with how to update and what to remove after a manual copy.

What the hook logs doesn't change, and neither does the panel.

## Capabilities

### New Capabilities

- `timing-log`: how a project gets its OpenSpec changes logged: installing the plugin, which projects it logs, one log line per event, its state and its version.

### Modified Capabilities

None. `panel-data` says how the log is read, and that stays as it is.

## Impact

- New: `.claude-plugin/marketplace.json`, `claude-plugin/.claude-plugin/plugin.json`, `claude-plugin/hooks/hooks.json`, and a test that keeps `hooks.json` and `.claude/settings.json` in step.
- Moved: `openspec-timing.mjs`, `openspec-transcript.mjs` and their tests. `scripts/openspec-timing-rebuild.mjs` imports the transcript reader from its new place.
- `openspec-timing.mjs` gains the check for a project's own copy and writes its state folder's `.gitignore`.
- `scripts/sync-version.mjs` also writes and checks the Claude Code plugin's version.
- `pnpm test` now runs the hook's tests too, since Orca's test run skips only dot-folders. CI's separate step for them goes.
- `README.md`, `CLAUDE.md` and `.changeset/README.md`. A change to the hook now reaches people only with a new version, so it needs a changeset.
- People who install the Orca plugin download the new folders with it, as they do `.claude/hooks/` today. Orca runs none of it.
- The command works once this is on `main`.
