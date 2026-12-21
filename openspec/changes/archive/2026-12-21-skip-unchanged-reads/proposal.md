# Proposal

## Why

While the panel shows a worktree's changes, it reads them again every 5 seconds. Each read parses every file of every change, sends the whole list to the panel, and redraws the whole panel, whether or not anything changed.

Measured on 2026-12-20 with Orca 1.4.316, on the Archived tab with this repo's 21 archived changes and nothing changing, one such read costs the worker about 25 ms of CPU and the panel's renderer process about 30 ms: a 130 KB answer and three redraws of a 31 KB tree. That is a bit over 1% of a core for as long as the tab is visible, spent to learn nothing. The cost grows with the archive, which gained 21 changes in this repo's first week: at the 100 changes one answer holds, the read alone takes 46 ms on Node against 10 ms now, for a 619 KB answer and a 126 KB tree.

The Active tab costs little today, for the same reasons at a smaller size: it has few changes, and their logs are short.

## What Changes

- Each `timing.jsonl` is parsed once per read. Today it is parsed five times, which is 65% of a read of the archive.
- The worker remembers each change it read, and reuses it for as long as the change's files read the same.
- The panel names the list it holds when it asks for one. When the worker would send that same list, it answers that nothing changed, in a few bytes.
- On such an answer the panel sets nothing, so it doesn't redraw. Starting a read no longer redraws either.
- The panel redraws when the local day changes. Until now the redraw every 5 seconds did that, which keeps a rough span such as "~3d" right past midnight.
- Refresh reads everything again, past what the worker remembers.
- Nothing changes for the person using the panel. It still reads every 5 seconds, on showing, on a focus change and on Refresh, and every view, text and remembered choice stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. No requirement changes, so the change sets `skip_specs: true`. The specs say when the panel reads and what it shows, not how much work a read that finds nothing new takes.

## Impact

- `src/shared/openspec/timing.ts`: the five summaries of a log take its parsed events. `scripts/openspec-timing.mjs` and `scripts/openspec-timing-rebuild.mjs` use none of them.
- `src/openspec-reader/scan.ts`: `readChanges()` and `readArchive()` take what the worker remembers.
- `src/shared/openspec/protocol.ts` and `src/worker.ts`: the two list requests take an input, their answers carry a version, and both can answer that nothing changed.
- `src/entities/change/data.ts`, `src/app/setup.ts`, `src/app/navigation.ts` and `src/app/panel.tsx`: the reads, the heartbeat, Refresh and the day's change.
- `CLAUDE.md`: the Data and Reading notes.
- No manifest change, no new capability to approve, no dependency.
- **Expected:** on the Archived tab with nothing changing, a read costs the worker under 10 ms and the panel's process under 8 ms, with no redraw. The last task measures both the way the numbers above were measured.
- **Not covered:**
  - watching the files and telling the panel at once, in place of reading every 5 seconds: `fs.watch` isn't verified on Orca's runtime, and it would change two requirements of `panel-data`;
  - the 5-second cadence;
  - the `openspec.mode` request every 5 seconds, and the two host calls each request makes to find the worktree's folder;
  - reading one change's time (`openspec.timing`), which already happens only when its busy time changed.
