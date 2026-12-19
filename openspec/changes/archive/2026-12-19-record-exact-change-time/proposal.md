# Proposal

## Why

The timing log records when things happened and leaves its readers to work out how long the agent worked: from a prompt to the last event of its turn. That count includes the time the agent waited for the person (5m 46s of add-tree-guides's 1h 13m), loses the end of a turn that was interrupted (6 of the 67 logged turns never got a stop) and misses whole turns the hook didn't log (three, 39 minutes, in refine-dashboards-and-active-tab). It also says nothing of what the work cost. The tokens, the model and the effort of every request are in Claude Code's own record of the session, which it keeps for 30 days.

## What Changes

- Each line of `timing.jsonl` records what its session spent since its previous line: its working time (`ms`), without the waits for the person, and its requests' tokens by model and effort (`use`). The hook reads both from the session's transcript when it writes the line.
- **BREAKING** A change's busy time becomes the sum of its lines' working time. Sessions that work at the same time each count; today that time counts once.
- **BREAKING** A task's busy time, which main's rows have shown since show-spent-times, follows: it is the working time of the lines up to the task's tick, by the split `npm run timing` prints. Today it is the task's stretch of the clock, cut out of the turns.
- A line that records no working time, as every line written before this change, counts by the clock: the time since its session's previous line. Today's logs keep the times they show until their amounts are filled in.
- `npm run timing` reports, beside the time, the requests, the tokens and a cost for each change, phase, artifact and task. It works the cost out from the tokens and a table of prices when it runs; the log stores none.
- `npm run timing:rebuild` learns to fill in the amounts of lines that record none, from the transcripts Claude Code still has. Run in this change, it makes the eight archived logs exact while their transcripts last (the oldest until about 17 January 2027).
- The hook closes a turn that the person interrupts, on Claude Code's `Interrupt` event, so its time shows at once and not with the session's next line.
- The panel draws the same rows. Only the times in them can differ, a change's and a task's, and it shows no tokens or cost.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-data`: "A change's busy time" becomes the sum of the working time its log's lines record, each session counting. "A task's busy time" becomes the working time of the lines up to its tick. A new requirement says what a line that records none counts.

## Impact

- `.claude/hooks/openspec-timing.mjs` writes the amounts and keeps, for each session, how far into its transcript it has counted. A new `.claude/hooks/openspec-transcript.mjs` reads a transcript's working time and usage; the rebuild script shares it. `.claude/settings.json` gains the `Interrupt` event.
- `src/shared/openspec/timing.ts`: the busy time adds up lines, and `busyIntervals()` goes. `taskTimes()`, which main built on it, adds up the lines of each task's item, and a new `itemEnds()` holds the split into items for it and for the report. `archiveTime()` stays as it is. The worker calls the same functions and still sends only times.
- `scripts/openspec-timing.mjs` sums lines by phase and item, the items from `itemEnds()`, and prints usage and cost, from a new price table beside it. `scripts/openspec-timing-rebuild.mjs` gains `--amounts`, and the turns it rebuilds carry amounts too.
- The eight logs under `openspec/changes/archive/` are rewritten with amounts: six as the change was applied, and show-spent-times and sort-archive-by-archive-time after the rebase onto main that brought them. Three of the busy times shown change: add-tree-guides from 1h 13m to 1h 08m, refine-dashboards-and-active-tab from 1h 50m to 2h 34m and remember-panel-state from 36m to 35m. The other five move by seconds or not at all, and tasks' times move with them.
- `CLAUDE.md`'s Timing notes.
- A new dependency on the format of Claude Code's transcripts, which is internal and changes between versions. No new package.
