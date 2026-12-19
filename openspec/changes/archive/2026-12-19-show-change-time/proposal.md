# Proposal

## Why

The timing hook records how long the agent works on each change, in the change's `timing.jsonl`, but only `npm run timing` shows it. The panel says how far a change has got, not how long it took. Changes from before the hook, or worked on without it, have no log, and their folder's file times can't stand in for one: a checkout or a merge rewrites every one of them.

## What Changes

- The row under a change's progress line, in the list and in the dashboard on its page, starts with the change's time.
- With a `timing.jsonl`, the time is the agent's busy time: the sum of its turns, from a prompt to the end of the turn, as `npm run timing` counts it, written as the report writes it ("37s", "2m 05s", "13m", "1h 13m").
- Without one, the time is a rough span in whole days, marked with "~" ("~3d", "<1d"), from the `created:` date in the change's `.openspec.yaml` to the date its archive folder starts with. An unarchived change with every task checked ends when a file in its folder last changed, and any other change ends today. A change with neither a log nor a `created:` date shows no time.
- The same row ends with the task count beside the percentage ("2/11 · 18%", "16 · 100%") under the line, instead of the percentage alone after it.
- The worker sends each change's busy time and `created:` date along with the rest of the change. It sends the time, never the log's events.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the change progress row gets its new layout, with the time at the start and the count and percentage at the end, under the line. A new requirement says which time it shows and how it's written.
- `change-page`: the dashboard's progress row reads as the list's does.
- `panel-data`: a new requirement says where a change's time comes from (`timing.jsonl`, `.openspec.yaml`'s `created:`, the archive date, the last change to a file) for the worktree's changes, active and archived.

## Impact

- `src/shared/openspec/`: `Change` gains the busy time and the creation date. The busy-time sum and its format move here from `scripts/openspec-timing.mjs`, which imports them, so the panel and the report never disagree.
- `src/openspec-reader/scan.ts`: reads `timing.jsonl` and `created:` for each change, active and archived.
- `src/shared/ui/progress.tsx` (`progressRow`), `src/shared/ui/dashboard.tsx`, `src/widgets/changes/details.tsx`: the row's new layout and its time. `src/entities/change/`: the fallback span and the time's label. `src/entities/change/samples.ts`: times for the sample changes, of both kinds.
- No new dependency. The worker's answer grows by two small fields per change.
