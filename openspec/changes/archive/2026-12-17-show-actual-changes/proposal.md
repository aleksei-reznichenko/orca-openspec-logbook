# Proposal

## Why

The Changes view only shows placeholder changes. The panel can't read files, and nothing loads real data yet. To follow OpenSpec work in Orca, the panel has to show the active changes of the worktree Orca focuses, and keep them current while agents check off tasks. The sample changes are still useful for trying out the list's cases, so they stay, one press away.

## What Changes

- A new button in the header, right before Refresh, switches the Changes view between the sample changes and the focused worktree's active changes. It's filled while the worktree's changes show. Its tooltip and accessible name say what a press shows: "Show this worktree's changes" or "Show sample changes".
- The panel opens on the sample changes until the person first switches. From then on it opens on whichever they chose last, across panel reloads and Orca restarts.
- While the sample changes show, the header reads "OpenSpec · Sample" and the title row reads "Sample changes" in place of the worktree's name.
- The worktree's changes come from its `openspec/changes` folder, one per folder, leaving out `archive`. Each change's task counts, groups and tasks come from its `tasks.md`, and its artifacts' states from which of its files exist, matching what `openspec list` and `openspec status` report for the spec-driven schema. Changes are listed newest first, as `openspec list` sorts them. A change on another schema shows its tasks but no artifact strip.
- While the worktree's changes show and the panel is visible, the panel reads them again every 5 seconds, without the busy indicator. It reads them at once when the person switches to them or Orca focuses another worktree, and within a second of the panel becoming visible. Until the first read for a worktree finishes, the view shows a busy indicator instead of an empty list. Focusing another worktree also closes an open change's page.
- When there's nowhere to read changes from, the empty state says why: no worktree is focused, the worktree has no `openspec` folder, or the worktree is on another machine. When a read fails, a warning with the reason shows above the changes from the last read that worked.
- Switching between the sample changes and the worktree's changes closes an open change's page.
- The Archive and Specs views stay as they are with either data.
- **BREAKING** (for the spec): reading the worktree's files takes a worker, the plugin's own code running in a separate process with the person's access. Orca asks for approval again, and the "No capabilities requested" requirement goes.

## Capabilities

### New Capabilities

- `panel-data`: where the panel's data comes from, either the sample changes or the `openspec` folder of the worktree focused in Orca. It covers the switch between them and the remembered choice, how the sample changes are marked, how the worktree's changes are read, ordered and kept current, and what shows while they load or when a read fails.

### Modified Capabilities

- `sidebar-panel`:
  - "Views": the views row sits under the title row while one shows, rather than directly under the header.
  - "Empty state": while the worktree's changes show, the description says why there's nothing to read. The panel opens on the sample changes, so its first show is no longer empty.
  - "No capabilities requested" is removed. A new "Requested access" says what the approval grants and what the plugin reads.
- `change-list`: a new "Changes without artifacts" requirement: a change on a schema other than spec-driven shows no artifact strip, in the list or on its page.

## Impact

- `orca-plugin.json`: `"main": "src/worker.ts"` and `"execution": "trusted-worker"`. `workspace:read` stays, since the worker needs it to find the focused worktree's folder. Loading the plugin needs the person's approval again.
- New `src/worker.ts` (answers the panel's request), `src/scan.ts` (reads a worktree's `openspec/changes`) and `src/protocol.ts` (the request's types), each with tests.
- `src/panel.tsx`: the data switch and its remembered choice, the sample marking, polling, following the focused worktree, the busy indicator, the warning and the empty state's reasons. `loadNothing` goes.
- `src/change-list.tsx`: no artifact strip for a change without artifacts.
- `src/changes.ts`, `CLAUDE.md` and `README.md`: describe where the data now comes from.
- `src/panel.test.tsx`: tests that expect the worktree's name in the title row now switch to the worktree's changes first.
- **Ordering:** the worktree overview follow-up named in `open-change-view`'s tasks is still unspecified, and it modifies the same `sidebar-panel` and `change-list` requirements. Archive this change first, so the follow-up builds on these versions. It no longer needs to cover the plugin's access.
- **Not covered:** archived changes and specs read from the worktree, worktrees on other machines, artifact states for schemas other than spec-driven, and OpenSpec folders anywhere but the worktree's top folder.
