# Tasks

## 1. Shared breakdown and rates

- [x] 1.1 Save `pnpm run timing`'s full output (every log, active and archived) to the scratchpad as the baseline for 1.4
- [x] 1.2 Move `rates` and `costOf()` from `scripts/openspec-rates.mjs` to `src/shared/openspec/rates.ts` (erasable TypeScript, imports nothing, header kept), point the script's import at it, delete the `.mjs`, and update `CLAUDE.md`'s "Cost" note; verify with `pnpm run typecheck` and a `costOf` unit test in `src/shared/openspec/rates.test.ts`
- [x] 1.3 Add the wire types and `timingBreakdown(events, price)` to `src/shared/openspec/timing.ts` as design.md describes (phases in first-start order, a phase line counting to the phase before it, a phase with no name for lines before the first, items through `itemEnds()`, "with" ticks, the rest after the last item when it is 1s or more, wall times, `current`, per-part `cost` only when all rows are priced, `pricedCost`, `anyPriced`); verify with tests in `timing.test.ts` that cover every scenario of panel-data's "A change's time breakdown", "A change's wall time" and "A change's cost"
- [x] 1.4 Rewrite `report()` in `scripts/openspec-timing.mjs` to format `timingBreakdown()`'s result; verify that `pnpm run timing` prints exactly the baseline from 1.1 (`diff` empty)

## 2. Worker request

- [x] 2.1 Declare `openspec.timing` (`input: { key }`, its answer type) in `src/shared/openspec/protocol.ts`
- [x] 2.2 In `src/openspec-reader/`, add `readTiming(changesDir, key)`, which accepts a name only when it equals a real folder entry of `changes` or `changes/archive` (`lstat`, no links, no joining of the raw key) and answers the breakdown or `no-log`; verify with `scan.test.ts`-style tests for an active change, an archived one, a missing log, `../specs` and a link
- [x] 2.3 Handle `openspec.timing` in `src/worker.ts` through `findOpenspec()`; verify live with `orca plugin dev request` on an active and an archived change of this repo, and that the totals match `pnpm run timing`

## 3. Shared UI parts

- [x] 3.1 Extend `TreeLead`'s mark in `src/shared/ui/tree.tsx` with `{ kind: 'artifact' | 'blank' }` (the artifact glyph muted in the 16px box, a blank box for alignment), leaving the `done` form's output unchanged; verify with `tree.test.ts` and the existing task-row tests passing untouched
- [x] 3.2 Give `progressLine()` its accessible label as a parameter and add `shareBadge({ key, text, share, label })` to `src/shared/ui/progress.tsx`, with a text-only form that keeps the line's place empty; verify with `progress.test.tsx` (fill rule at 0, tiny, partial and whole shares, labels) and the count badges' tests passing untouched

## 4. Panel data and memory

- [x] 4.1 Add `measure` to `ScopeMemory` and `phases` to `ChangeMemory` in `src/entities/change/memory.ts`, with `chooseMeasure()` and `togglePhase()` in `src/widgets/changes/state.ts` and derived `measure` and phase choices on `ChangeListState`; verify with `memory.test.ts` (per scope, forgotten with the change) and update `CLAUDE.md`'s "Memory" bullet
- [x] 4.2 Add `timingData` and its numbered per-key reads to `src/entities/change/data.ts`, cleared with the worktree's data and marked to be read again by Refresh (`staleTimes()`), keeping what shows; verify with tests that only the newest answer lands and that a switch of source or worktree clears it
- [x] 4.3 Add `sampleTimings` to `src/entities/change/samples.ts` (`show-change-time` from its real log cut at task 4.2, consistent with its task times; `add-openspec-panel`; the archived samples with a busy time); verify with `samples.test.ts` that each total equals its change's `busyMs`
- [x] 4.4 Note the Time views as they draw (`startDrawing()` in `Panel()`, `noteTimeView()`), call `refreshTimes()` from the heartbeat in `src/app/setup.ts` and from `readShown()`, and add `timingOf()` for the views, taking samples from `sampleTimings`; verify with heartbeat tests for every scenario of change-list's "Reading a change's time"

## 5. The Time view

- [x] 5.1 Add `timeView()` in `src/widgets/changes/time-view.tsx` with the measure row, phase branches and item leaves as design.md describes, replacing the Time placeholder in `changeDetails()`; verify with panel tests for change-list's "Time view", "Time measure", "Time amounts" and "Time items", and the modified "Change views" and "Time button"
- [x] 5.2 Resolve the shown measure (Cost only while `anyPriced`) and draw unpriced rows and the Cost entry as the spec says; verify with tests for "Unpriced time"
- [x] 5.3 Open the current phase by default and keep the person's phase choices; verify with tests for "Opening and closing phases", "Remembered time measure" and "Remembered phase choices", using `remount()` for a hidden panel and a restart
- [x] 5.4 Draw the Time view on a change's page from the left edge, sharing state with the list; verify with `page-parts.test.tsx` and page tests for change-page's "Change page content" and "Time view on a change's page"
- [x] 5.5 Count the Time view in `countThatFit()` (`src/widgets/changes/list.tsx`): measure row, phases, open phases' items, an unread view's upper bound; verify with `list.test.tsx` cases where changes on `time` never let expand-all pass the limit
- [x] 5.6 Update `CLAUDE.md`'s timing "In the panel" note and the widget's description for the Time view, `openspec.timing` and `timingData`

## 6. Integration checks

- [x] 6.1 Run `pnpm run types`, `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`; all pass
- [x] 6.2 Load the plugin with `orca plugin dev watch . --check --shot .orca/shots` and take shots of the Time view at 220px and 280px, in the list and on a page, in light and dark, with Busy and with Cost, for a sample change and a worktree change; verify the measure row, the bars' column and the guides line up, and that nothing overlaps
- [x] 6.3 Run `openspec validate add-time-view --strict`; it passes
