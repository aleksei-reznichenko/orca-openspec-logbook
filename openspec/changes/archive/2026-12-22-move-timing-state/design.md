# Design

## Context

- The hook (`claude-plugin/hooks/openspec-timing.mjs`) names its folder once, in `stateDir`. The folder holds:
  - `pending.jsonl`, the events of sessions that started a phase before their change exists;
  - `state.json`, with each session's open turn and its place in the transcript, the change worked on last, and the artifacts as the last run saw them;
  - `errors.log`, the `lock` folder while a run holds it, and a `.gitignore` that holds `*`.
- Every run writes `state.json`, and makes and removes the lock.
- `scripts/openspec-timing-rebuild.mjs` reads `pending.jsonl` by a path of its own. Nothing else reads the folder: the panel's worker reads `openspec/changes` alone.
- This repository's `.claude/settings.json` runs the hook from the working tree, so an edit to it works from the next tool call on, in the session that makes it too. Other projects run the copy the plugin installed, and a session takes an update with `/reload-plugins` or when a new one starts.
- Since 2.4.0, the OpenSpec CLI keeps state that belongs to one machine in `openspec/.local/`: so far, which checkout `openspec store bind` chose. Binding also writes a `.gitignore` there that holds `*`, unless there is one. In 2.4.1's code, nothing lists or clears the folder, and `openspec store unbind` removes its own file alone.
- For a development folder, Orca 1.4.317 watches every file but those under `.git`, `.orca` and `node_modules`. Any write there starts the plugin's panel over, even one that leaves a file as it was, and one that changes a file's contents also restarts its worker (read in its code).
- Tried on scratch copies, with OpenSpec CLI 2.4.1:
  - `openspec list`, `openspec view`, `openspec doctor` and `git status` show nothing of an `openspec/.local/timing/` with the hook's files in it. `openspec list` and `openspec view` take an `openspec/changes/.timing/` for a change.
  - With only the path changed, in the hook and in its tests, all 37 tests pass.
  - With the move below added, a turn under way and waiting explore time are carried over. In 40 rounds of six runs that found the old folder at once, the state was kept each time, with no error and no `.orca/` left.
  - With one session on the old version and one on the new, in one project, the old version made its folder anew. It didn't log the first tick it saw, as a first scan only records what is there. The next tick was logged under both sessions.

## Goals / Non-Goals

**Goals:**
- One place for the hook's own files, which the CLI, Git and a person looking into `openspec/` take for what it is.
- An update that loses nothing and asks nothing of the person.

**Non-Goals:**
- No change to the logs, to what a line says or to the state's format.
- No second place for `timing:rebuild` to look: in this repository the hook has moved the folder by the time a person runs it.
- No fewer writes to the state. `pnpm run dev` already avoids the reloads they cause.

## Decisions

### The folder is `openspec/.local/timing/`

OpenSpec already keeps one machine's state there, out of Git by the same means, so whoever knows the CLI knows what the folder is. The subfolder is named like the log. It keeps a `.gitignore` of its own, as the CLI writes the one above it only when it binds a store, and versions before 2.4.0 never do.

*Alternatives:*
- `openspec/timing/`: works, but looks like content of the project, next to `specs/` and `changes/`.
- `openspec/changes/.timing/`: the CLI takes it for a change.
- `openspec/.timing/`: works, but makes a second place for local state beside the CLI's own.
- The plugin's data folder under `~/.claude`: ruled out in `package-timing-hook`, as the state belongs to a worktree and `timing:rebuild` reads `pending.jsonl` from it.
- Staying in `.orca/`: Orca skips it in a development folder, which is the one thing the move gives up. But it puts Orca's folder into projects that never open in Orca.

### The first run moves the old folder

Before it makes its folder, a run that finds `.orca/openspec-timing/` and no `openspec/.local/timing/` renames the one to the other, then removes `.orca/` if that left it empty. A rename carries everything at once, and there is nothing to merge.

Nothing that goes wrong here stops the run. The lock can't guard the move, as it is in the folder itself, and Claude Code runs the hooks of tool calls made together at the same time, so another run may move the folder between the look and the rename. Or the rename fails for good, as when `openspec/` is on another volume. In both cases the run goes on with the new folder, making it if it isn't there. Since the folder exists from then on, no later run tries the move again.

*Alternatives:*
- Reading both folders: two states to merge at every run, for good.
- Copying: leaves the old files behind, and two runs at once could copy half a state.
- No move: an open turn loses its stop, waiting explore time never reaches its change, and each project keeps a folder that nothing reads.
- A step in the README: most people don't know that the folder exists.

## Risks / Trade-offs

- [A plugin loaded from the repo root reloads at every run of the hook: each prompt, edit, Bash call and turn end, where so far only the lines logged and the files edited did that] → `pnpm run dev` loads a copy without `openspec/`. `CLAUDE.md` will say so where it describes both.
- [`CLAUDE.md` said that changing any file between `approval_required` and the re-run gives `approval_stale`. The repo root could then not be approved any more, as the person's yes is a prompt, which runs the hook] → It isn't so. Task 2.1 tried it on Orca 1.4.317: a development approval covers the folder, the plugin's version and what it grants. An edit under `openspec/` or `src/`, or to the manifest's description, leaves the fingerprint as it was, and `CLAUDE.md` now says so.
- [`openspec/.local/` is the CLI's, and a later version could clear it] → That would lose an open turn's unlogged time and waiting explore time, never a change's log. The next run makes a new folder.
- [Where one session still runs the old version, an artifact or a tick can be logged under two sessions, and the old session's next line has no amounts] → It ends when that session does, or runs `/reload-plugins`. No time counts twice, as a session's lines count its own time alone. The folder it leaves in `.orca/` is ignored by Git and safe to delete.
- [In this repository the hook is live while it is edited. If the path changed first, the next run would make the new folder, and the move would never find it missing] → Task 1.1 makes both in one edit.

## Migration Plan

1. Merge, with a patch changeset. The next release brings it to the plugin.
2. A worktree of this repository moves its folder at the hook's first run after it has the commit. Another project does at the first run after the plugin's update.
3. A later release can drop the move, and its requirement with it, once updates from 0.4.1 or before are no longer expected.

To roll back, revert the change: the hook makes `.orca/openspec-timing/` anew. To keep an open turn and waiting explore time, first move the folder back by hand.
