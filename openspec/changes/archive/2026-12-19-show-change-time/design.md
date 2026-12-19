# Design

## Context

- The worker (`src/openspec-reader/scan.ts`) builds each `Change`, active and archived, from the change's folder. It already reads `.openspec.yaml` (`readMetadata()`: `schema:` and `skip_specs:`) and finds `lastModified` from the newest file. It can import only `node:*` and `src/shared/openspec/`.
- The busy time is defined by `busyIntervals()` in `scripts/openspec-timing.mjs`, the report behind `npm run timing`. A `prompt` event opens a turn for its session, any later event of that session moves the turn's end, and overlapping turns merge. The report's `duration()` writes the time.
- On disk, folder and file times are useless across checkouts: in this worktree, every change folder and file has the time of the worktree's creation. That is why the fallback reads dates written into files and names.
- The CLI writes `created:` as the local date (`formatLocalDate()` in `@fission-ai/openspec`'s `change-utils.js`). The archive folder's date is the local date of archiving.
- `progressRow()` (`src/shared/ui/progress.tsx`) draws the row under a change's artifacts in the list (`details.tsx`) and under the cells in the page's dashboard (`dashboard.tsx`). Uncommitted work on this branch already moved its label under the line and made it "<count> · <percent>%". The tests in `details.test.tsx`, `page-parts.test.tsx` and the two change pages' tests already expect that.
- `countThatFit()` (`src/widgets/changes/list.tsx`) budgets 18 nodes per change for "the rest", the progress row included. Any node the row gains must be counted there.

## Goals / Non-Goals

**Goals:**
- One definition of the busy time, shared by the worker and `npm run timing`, so the two never disagree.
- Keep the worker's answer small: one number and one date per change.
- The rough span depends on "today", so the panel computes it at render, never the worker.

**Non-Goals:**
- No phase or task breakdown in the panel. That stays in `npm run timing`.
- No tooltip explaining "~", and no setting to hide the time.
- No reading of git history for dates.

## Decisions

### `Change` gains `busyMs` and `created`

`Change` (`src/shared/openspec/change.ts`) gets `busyMs?: number`, set when the change's log has at least one turn, and `created?: string`, the `YYYY-MM-DD` of `.openspec.yaml`'s `created:` line. A value that isn't such a date is left out. The worker fills both, and the sample changes set them by hand.

*Alternative:* a ready-made `time: { kind, value }` from the worker. Rejected: the span's end for an open change is today, which a cached answer would get wrong once the day changes, and the samples would need a second path.

### The busy time lives in `src/shared/openspec/timing.ts`

The new module holds `readTimingLog(text)` (lines to timed events, passing over unreadable lines as the report does), `busyIntervals(events)`, `busyTime(text): number | undefined` (`undefined` without a turn) and `formatDuration(ms)`, the report's `duration()`. It imports nothing, as everything in `shared/openspec` must. `scripts/openspec-timing.mjs` drops its own copies and imports them from `../src/shared/openspec/timing.ts`, which Node 26 runs by stripping its types. The module must therefore stay in erasable TypeScript: no enums, no parameter properties.

*Alternatives:* a second copy in the worker with a test that the two agree (two places to edit and a test to keep); or the script calling the worker (it can't, as the worker needs Orca).

### The worker reads the log as it reads `tasks.md`

`readChange()` adds `readOptional(`${dir}/timing.jsonl`)`, so a linked log counts as absent like any link, then `busyTime()`. `readMetadata()` learns `created:` the way it reads `schema:`, unquoting a quoted value. Archived changes go through the same `readChange()`, so they get both. Logs are a few KB, and `readArchive()` reads at most 100 changes.

### The panel computes the time in `src/entities/change/time.ts`

`changeTime(change, today)` returns `{ busyMs }`, `{ days }` or `undefined`, following panel-data's "A change's rough span":

```
busyMs set                         -> { busyMs }
no created                         -> undefined
archived, name starts with a date  -> end = that date
archived without one,
  or active with every task done   -> end = local date of lastModified
otherwise                          -> end = today (local)
days = max(0, whole days from created to end)
```

Dates are compared as calendar dates: both parsed as midnight UTC and subtracted, so no clock shift can make a day of 23 or 25 hours. `today` is passed in, so tests fix it. `changeTimeLabel()` in `labels.ts` writes `formatDuration(busyMs)`, `~<days>d` or `<1d`. Whether a folder's date is a real one (`2026-13-01` isn't) is decided by `isCalendarDate()`, which moves from the worker's scan to `src/shared/openspec/change.ts`, so the worker's `created:` check and the panel's archive date use the same one. `changeTimeText(change, today)` in `labels.ts` combines the two for the callers.

### `progressRow()` takes a plain `start` text

`shared/ui` knows nothing of changes, so `progressRow()` gets `start?: string`. The row under the line becomes `direction="row" justify="between" gap="sm"`, with the start text (muted, `xs`) and then the count text. With no start it stays `justify="end"`, with the count alone, so a change without a time draws no extra node. `details.tsx` and the two change pages pass `changeTimeText()`, the pages through `dashboard()`'s `progress` argument. The time never turns green: only the count says the work is done.

### Counting nodes

Orca counts every element and every text string. The start text adds 2, its `Text` and its string, so the 18 in `countThatFit()` becomes 20, and its comment names the progress row with the change's time. The label change of task 1.1 added none: its row under the line replaced the box beside it one for one.

## Risks / Trade-offs

- [Node can't import the `.ts` from the `.mjs` script, or a future syntax isn't erasable] → Task 2 checks `npm run timing` against its output from before the move. If the import fails, keep the copy in the script and add a hook test that both give the same busy time for the same log. (It works; Node warns that it reparses the `.ts` file as an ES module, so the `timing` script passes `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON` rather than setting `"type": "module"`, which could change how Orca's test loader treats every `.ts` file.)
- [A log started late gives too low a time, as adopt-feature-sliced-layout's 1m 28s does] → Accepted. `npm run timing:rebuild` can fill the turns from transcripts.
- [Busy time and a rough span side by side read as one measure] → "~" and "<" mark the span, and the units differ (h/m/s against d).
- [The span of a finished change that isn't archived ends at `lastModified`, which a checkout resets] → Accepted as rough. Archiving fixes the end to the archive date.
- [The open span changes at midnight with no re-read] → The heartbeat re-reads every few seconds while the panel shows, so the panel draws again with the new day.
- [A narrow panel: "1h 13m" and "299/300 · 99%" together] → Both are short. Shots at 220 and 280 px check that neither is cut.

## Migration Plan

None: the new fields are optional, and an older answer without them shows no time.
