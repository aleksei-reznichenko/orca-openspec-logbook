# Design

## Context

See proposal.md for why. Today:
- `scripts/openspec-timing.mjs` builds the per-phase and per-item breakdown itself, in `report()`, from `readTimingLog()`, `workingTimes()` and `itemEnds()` in `src/shared/openspec/timing.ts`. Only `itemEnds()` is shared, and the panel gets only its results: `Change.busyMs` and each task's `busyMs`. The rates and `costOf()` live in `scripts/openspec-rates.mjs`.
- `timing.ts` imports nothing and stays erasable TypeScript, because the script loads it by Node's type stripping.
- The worker answers `openspec.changes` and `openspec.archive` (`src/worker.ts`). Orca's requests can also take input (`PluginRequests[k].input`). An answer is capped at 1 MiB and 10,000 objects, which `readArchive()` already works around.
- `shownView()` in `src/widgets/changes/details.tsx` resolves a change's view. For `time`, `changeDetails()` draws one `mutedLine()` keyed `<id>-view-<change>`, and `countThatFit()` counts it as one line.
- `treeNode()` (`src/shared/ui/tree.tsx`) draws every row of the change tree. A leaf's lead is `{ mark: { done } }` only. `countBadge()` and `progressLine()` (`src/shared/ui/progress.tsx`) draw the 24px count line, labelled "x of y tasks done".
- `panelMemory` keeps `rowTimes` per scope (`ScopeMemory`) and groups, tasks and views per change (`ChangeMemory`).

## Goals / Non-Goals

**Goals:**
- One breakdown function for the report and the worker, so the panel's tree and `pnpm run timing` never disagree.
- The Time view built from the same `treeNode()` rows as the task tree, extended rather than forked.
- No timing payload on `openspec.changes` or `openspec.archive`, whose size limits the archive already strains.

**Non-Goals:**
- Changing the report's output: its rows and numbers stay as they are.
- Phase wall times, tokens, sessions or models in the panel.

## Decisions

### `timingBreakdown()` moves into `timing.ts`

`timingBreakdown(events, price)` builds what `report()` builds today: the phases in first-start order, each with its busy time, wall time, usage and items (`itemEnds()` and the same "with" rule for ticks in one edit), the time after the last item, the change's wall time, and the phase that started last (`current`). `report()` then only formats it. The check is that `pnpm run timing` prints the same text before and after, for every log in the repo.

`price` is the pricing function, passed in so `timing.ts` still imports nothing: `(rows: TimingUse[]) => number | undefined`. The breakdown gives each part a `cost` only when `price` prices all of its rows, as the report does. It also gives the change's `pricedCost`, the sum over every row that can be priced, and whether any could be. The view's Cost bars divide by `pricedCost`, which equals the change's cost when everything is priced. The Cost entry is disabled when nothing could be priced.

- Alternative: put the rates in `timing.ts`. Rejected, because the rates table changes on its own schedule and carries its own confirmation notes.

### The rates move to `src/shared/openspec/rates.ts`

`rates` and `costOf()` move from `scripts/openspec-rates.mjs` to `src/shared/openspec/rates.ts`, header included, as erasable TypeScript that imports nothing. The script imports it by type stripping, as it does `timing.ts`, and the worker imports it normally. `scripts/openspec-rates.mjs` goes, and `CLAUDE.md`'s "Cost" note points to the new file.

### Wire types

These live in `src/shared/openspec/timing.ts` (types only, so they're shared without imports):

```ts
type TimingAmounts = { ms: number; use: TimingUse[]; cost?: number }
type TimingItem = TimingAmounts &
  ({ kind: 'task'; id: string; with?: string } | { kind: 'artifact'; file: string; op: string } | { kind: 'rest' })
type TimingPhase = TimingAmounts & { phase?: string; wallMs: number; items: TimingItem[] }
type TimingBreakdown = TimingAmounts & {
  wallMs: number; pricedCost: number; anyPriced: boolean; current?: string; phases: TimingPhase[]
}
```

Each part keeps its `use`, summed by model, effort and speed, because the report prints it. The panel draws only the amounts, and a part holds one or two rows, so one change's answer stays small. A phase without a name holds the lines before the first phase, which the panel draws as "Before a phase". Task titles aren't sent: the panel has them in `change.taskGroups`, and an id it can't find shows the number alone.

### A request of its own: `openspec.timing`

`openspec.timing` takes `{ key }`, a change's key (`<name>` or `archive/<name>`). It answers `{ kind: 'timing'; breakdown }`, `{ kind: 'no-log' }`, or the same nowhere-to-read answers as `openspec.changes`. The worker splits the key and accepts the name only when it equals an entry of `openspec/changes` (or `changes/archive`) that is a real folder, checked with `lstat` and following no links, as `scan.ts` does. It never joins the raw key into a path, so `../specs` reads as `no-log`. It then reads `timing.jsonl` in that folder and answers with `timingBreakdown(readTimingLog(text), costOf)`.

- Alternative: a `timing` field on every `Change`. Rejected: about 30 objects per change, times 100 archived changes, would cut how many the archive can return, and each heartbeat would send it all again for views that aren't shown.

### Reading only what shows

`src/entities/change/data.ts` gets a `timingData` atom: a record by change key of `{ answer?, error, readAt: number | undefined | null /* busyMs it was read at; null once marked to be read again */, reading }`. Reads are numbered per key, and only the newest answer lands. It is cleared with the worktree's other data (`forgetWorktree`, a switch of the data source).

Which Time views show is what the panel draws, so the views say so as they draw: `timeView()` calls `noteTimeView(key, busyMs)`, which records the key in a plain map (drawing can't set atoms), and `Panel()` calls `startDrawing()` first, so the map holds only the last pass's views. `refreshTimes()` reads each noted change that was never read, whose busy time differs from `readAt`, or that `staleTimes()` marked, unless a read of it runs. It's called:
- by the heartbeat in `src/app/setup.ts`, every beat while the panel is visible, so a view shown by a press, or a grown busy time found by a read of the changes, reads within a second;
- by `readShown()` (`src/app/navigation.ts`) after its reads, which first marks every answer stale, so Refresh reads the shown views again while keeping them on screen.

The heartbeat's own rules carry over: no reads while hidden, and none on sample data. With sample data, `timingOf()` takes the breakdown from `src/entities/change/samples.ts` (`sampleTimings`, by key) and nothing is requested. `show-change-time` gets the breakdown of its real log cut at task 4.2, matching its task times, and `add-openspec-panel` and the archived samples with a busy time get one each.

- Alternative: work out the shown Time views from the route, the lists' filters, the details choices and the current-change rule. Rejected, because it would repeat what the pages and `changeList()` already decide, and could drift from what is drawn.

### Memory

- `ScopeMemory.measure?: 'busy' | 'cost'`, next to `rowTimes`, written by `chooseMeasure()` in `state.ts` and read back as a derived `measure` atom on `ChangeListState`. A missing value is Busy, so the memory's `version` stays 1.
- `ChangeMemory.phases?: Record<string, boolean>`, by phase name (`''` for "Before a phase"), written by `choosePhase()` in `state.ts` through `rememberChange()`, so `forgetGone()` drops it with the rest. A phase without an entry is open exactly when it is the breakdown's `current`.
- The measure shown is resolved at read time: Cost only while the change's `anyPriced`, else Busy. Memory isn't rewritten, as with `shownView()`.

### The view's rows, through shared parts

`timeView()` in `src/widgets/changes/` (a new `time-view.tsx`, since `details.tsx` is already 475 lines) draws:
- **The measure row:** a row box holding `tabStrip()` with two tabs, "Busy <busy>" and "Cost <cost>" (or "Cost", disabled per the spec), and no end buttons. Its width is `entriesWidth()`, an estimate of what the entries' names need (a panel can't learn its width), so they keep their amounts and shrink only in a row narrower than that; the wall time, muted 12px text, takes the room left at the right end and is truncated first. With no end buttons, the strip draws no divider.
- **Phase rows:** `treeNode()` branches keyed `<id>-phase-<change>:<n>`, with chevrons named "Expand/Collapse <Phase>", trailing a share badge, and no `end`, as a group's row has none: the badges' lines end at the right edge, in the column of the groups' count lines. An open phase passes its items as `children.rows`, so guides come for free.
- **Item rows:** `treeNode()` leaves: a task with the done mark, its number as `prefix` and its first line as `text`; an artifact with the new artifact mark, its file as `text` and its op muted after it (`inlineLine`'s `after`); the rest row with a blank mark and muted text.

The shared UI grows in two places:
- `TreeLead`'s mark becomes `{ done: boolean } | { kind: 'artifact' | 'blank' }`. The artifact mark is a muted 12px glyph in the same 16px box, a small hollow square to start with, settled in shots. A blank keeps the box empty so the text lines up. The `done` form and its pixels don't change.
- `progress.tsx` gets `shareBadge({ key, text, share, label })`: muted text, then the 24px line from `progressLine()`, which takes its accessible label as a parameter instead of building "x of y tasks done". `progressPercent()` gives the fill, so a share above 0 never shows empty and one under 1 never shows full. A "with 1.2" row passes text only, with no line, and keeps the line's place empty.

Amounts use `formatDuration()` for busy time and `~$` with `toFixed(2)` for cost, the report's format.

### `countThatFit()` counts the Time view

For a change on `time`: the measure row's nodes, each phase row, and each open phase's guide boxes (`openBranchNodes`) and item rows. An unread view counts as the phases and items it could show at most: 6 phases and `totalTasks` + 12 items. The real count may be lower, but an answer landing after the press can't push the layout past Orca's limit. The node constants for the measure row and a share badge live beside `countThatFit()`, and its tests cover a change on `time`.

## Risks / Trade-offs

- [Lines that record no amounts add no tokens, so a change logged partly by the clock shows a cost below what it spent] → The report shows the same number. `pnpm run timing:rebuild --amounts` fills such lines in while the transcripts last. The panel doesn't flag it, which is acceptable for now.
- [The measure row crowds a 220px panel: two tabs with amounts plus "59m wall"] → the first shots showed "Busy …" and "Cost …" at 220px, and the cost cut at 280px once the wall time read "1h 00m wall". The entries now keep `entriesWidth()` and the wall time shortens first; at 220px in the list, where the details are indented, the cost still shortens a little.
- [`countThatFit()` estimates unread views] → The estimate is an upper bound. The tests check that a change on `time` never lets expand-all exceed the limit.
- [The breakdown refactor changes the report] → Diff `pnpm run timing` across every log in the repo, active and archived, before and after.
- [The worker runs on Orca's runtime, not the tests' Node] → Verify `openspec.timing` live with `orca plugin dev request`, on an active change and an archived one.
- [A stale answer shows after a change's log changes without its busy time changing, such as a rebuild that only adds usage] → The Refresh button marks every answer to be read again (`staleTimes()`), keeping it on screen until the new one lands.

## Migration Plan

No data migration: both memory fields are optional, and an old panel ignores them. `scripts/openspec-rates.mjs` is removed in the same commit that moves its contents, so nothing imports it afterwards.
