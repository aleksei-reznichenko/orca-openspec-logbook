# Design

## Context

- `.claude/settings.json` runs `.claude/hooks/openspec-timing.mjs` on `UserPromptSubmit`, `PreToolUse` (Skill), `PostToolUse` (Write, Edit, MultiEdit, NotebookEdit, Bash), `Stop` and `Interrupt`. The script imports only `node:*` and `openspec-transcript.mjs` beside it, finds the project by `CLAUDE_PROJECT_DIR` and stops at once where there is no `openspec/changes`.
- `scripts/openspec-timing-rebuild.mjs` imports `openspec-transcript.mjs` too, and the panel and `pnpm run timing` read what the hook writes: 4 of the 5 commits that changed the hook changed a reader as well.
- Claude Code's documentation says of plugins:
  - a plugin's hooks are in `hooks/hooks.json`, under a top-level `hooks` key, and run beside the project's; a plugin's copy of a hook is never merged with the project's;
  - its commands get `CLAUDE_PLUGIN_ROOT`, the installed copy's folder, and `CLAUDE_PROJECT_DIR`;
  - a marketplace entry's `source` can be a folder of the marketplace's own repository;
  - a `version` in `plugin.json` holds people on their copy until that string changes, and marketplaces other than Anthropic's don't update by themselves unless the person turns it on;
  - `/plugin install <plugin> --marketplace <owner/repo>` needs Claude Code 2.1.275, and from 2.1.339 installs for the user without asking. The `Interrupt` event needs 2.1.335.
- Tried in a scratch copy of this repository, with Claude Code 2.1.354 on a configuration folder of its own and Orca 1.4.317:
  - `claude plugin validate --strict` accepts the plugin with its five hooks. For the marketplace it asks for a `description`.
  - Installing copies only `claude-plugin/` into Claude Code's cache.
  - Two runs of the hook per event log `prompt phase prompt phase stop` for a turn that one run logs as `prompt phase stop`.
  - `orca plugin validate` passes with the new folders. `orca plugin test` runs `.mjs` tests outside dot-folders: 29 test files in place of 27, all passing.
  - A hook call that finds no `openspec/changes` takes about 0.1 s.
  - `claude plugin update` alone calls an outdated copy the latest version: the marketplace has to be refreshed first, with `claude plugin marketplace update` (tried on a marketplace cloned over HTTP).
- Not tried while planning: a real session with the plugin enabled. Task 3.1 does that.

## Goals / Non-Goals

**Goals:**
- One copy of the hook, for this repository and for the plugin.
- Work on this repository keeps being logged from a fresh clone, with nothing installed.
- Nobody gets doubled lines, whichever way they installed the hook.

**Non-Goals:**
- No change to what a line of the log says, or to how it is read.
- No `pnpm run timing` in the plugin: the panel shows the same numbers.
- No other agents. The amounts come from Claude Code's own transcripts.
- No listing in Anthropic's plugin directory. It also wants an icon and a review.

## Decisions

### The plugin is a folder of this repository

```text
.claude-plugin/marketplace.json      the marketplace openspec-logbook, listing ./claude-plugin
claude-plugin/
  .claude-plugin/plugin.json         name, version, description, author, homepage, repository, license
  hooks/hooks.json                   the five events
  hooks/openspec-timing.mjs          moved, with its test
  hooks/openspec-transcript.mjs      moved, with its test
  hooks/hooks.test.mjs               the two lists of events agree
```

The writer and the readers of `timing.jsonl` change together, so they stay in one repository and one pull request. The tests sit next to the code, as elsewhere in the repository, and so are installed with it (57 KB).

*Alternatives:* a repository of its own (a format change would take two pull requests and two releases in the right order, and `timing:rebuild` a copy of the transcript reader; `marketplace.json` can point to one later, with the install command unchanged); the repository root as the plugin (Claude Code would copy the panel, `openspec/` and the images into its cache).

### This repository runs the scripts by path and doesn't install the plugin

`.claude/settings.json` runs `node "$CLAUDE_PROJECT_DIR/claude-plugin/hooks/openspec-timing.mjs"`. An edit to the hook works on its next run, and a clone logs with nothing installed.

*Alternative:* enabling the plugin in the project's settings (Claude Code runs the cached copy, so an edit would need a new version to be tried, and each contributor would have to install it).

### The plugin's copy steps aside for the project's own

`hooks.json` passes `--plugin` to the script. With it, the script reads the `hooks` of `.claude/settings.json` and `.claude/settings.local.json` in the project and stops if one of their commands names `openspec-timing.mjs`. It looks in `hooks` alone, as a permission may name the script too. A file that is missing or can't be parsed counts as none.

This covers the person who installs the plugin for all their projects and works on this repository, and the one who followed the README's manual steps.

*Alternatives:* `"openspec-timing@openspec-logbook": false` under `enabledPlugins` in this repository's settings (no help to projects with a manual copy); dropping doubled events by their time or content (two runs of one event have different clocks, and a real repeat looks the same); `CLAUDE_PLUGIN_ROOT` in place of `--plugin` (it depends on what else sets that variable, and a test or a reader of `hooks.json` can't see it).

### The state folder ignores itself

On each run, the hook gives `.orca/openspec-timing/` a `.gitignore` that holds `*` if it has none, so folders made before this change get one too. Git then lists nothing in the folder, the `.gitignore` included, and the project's own `.gitignore` stays as it is.

*Alternatives:* a README step (what this change removes); the plugin's data folder under `~/.claude` (the state belongs to a worktree, and `timing:rebuild` reads `pending.jsonl` from it).

### `hooks.json` and `settings.json` list the same events, checked by a test

The two files differ only in the command. `hooks.test.mjs` compares them with the commands taken out, and checks that each command's script exists, that the marketplace's entry and `plugin.json` have one name, and that the entry's `source` is the folder that holds `plugin.json`.

*Alternatives:* writing one file from the other (a build step for five entries); `claude plugin validate` in CI (it would install Claude Code there; it is run by hand in this change instead).

### One version for both plugins

`scripts/sync-version.mjs` copies `package.json`'s version into `orca-plugin.json` and `claude-plugin/.claude-plugin/plugin.json`, and `--check` names each file that differs. The marketplace's entry gets no version, as `plugin.json` has it.

So a fix to the hook reaches people with the next release only, and needs a changeset, which `CLAUDE.md` and `.changeset/README.md` will say.

*Alternatives:* no `version` (Claude Code would take each commit on `main` as an update, those that don't touch the hook too); a version of its own (a second Changesets package, whose tags and changelog would need a release flow of their own).

### Orca's test run covers the hook's tests

Outside a dot-folder, `pnpm test` runs them, so CI's step for `test:hooks` goes. The script stays, for running them alone, with its path changed.

## Risks / Trade-offs

- [Between the move and the settings' new path, this repository's hook fails and events are lost] → Task 1.1 makes both in one command, and checks that the change's own log goes on. If the running session keeps the old settings, a new session takes the new ones.
- [A branch from before the move has the old layout] → Each branch has the settings that match its scripts, so both work. A rebase moves both.
- [Installed for the user, the plugin starts Node on each prompt, file change and Bash call in every project] → About 0.1 s where there is no OpenSpec. Someone who minds can install it for one project.
- [Claude Code before 2.1.335 has no `Interrupt`, and its documentation doesn't say how it treats an unknown event in a plugin] → The README names 2.1.335 as the oldest version.
- [A manual copy kept beside the plugin stays in charge, and goes stale] → The README says what to remove.
- [The names `openspec-logbook` and `openspec-timing` are hard to change once people have installed them] → Settled here, before the first release.
- [Someone who installs from `main` between releases gets unreleased code under the last version's number] → The Orca plugin's Git URL has the same limit. The next release updates them.

## Migration Plan

1. Merge to `main`. The install command works from then on.
2. The next release raises both versions.
3. A person with a manual copy installs the plugin, then removes the copy's hooks from their settings and its two scripts. Until they do, their copy goes on logging. The state folder and the logs stay.

To roll back, revert the change. Whoever installed the plugin keeps the cached copy, which writes the same log, until they uninstall it.
