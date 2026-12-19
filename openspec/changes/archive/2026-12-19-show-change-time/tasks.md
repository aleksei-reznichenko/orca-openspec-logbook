# Tasks

## 1. Count and percentage under the line

- [x] 1.1 In `progressRow()` (`src/shared/ui/progress.tsx`), draw the line across the row and, under it at the right end, "<count> · <percent>%" (see `countLabel()`), and drop `dashboard()`'s own `Math.max(total, 1)`. Verify that the tests in `details.test.tsx`, `page-parts.test.tsx` and both change pages' `page.test.tsx` expect the new text and layout, and that `npm test`, `npm run typecheck` and `npm run lint` pass. (Done before this change was written: 219 tests passed on 2026-12-19. Its nodes are counted in 4.2, its shots taken in 5.1.)

## 2. One busy time for the panel and the report

- [x] 2.1 Save the output of `npm run timing` to the scratchpad. Add `src/shared/openspec/timing.ts` (design: "The busy time lives in `src/shared/openspec/timing.ts`") with `readTimingLog()`, `busyIntervals()`, `busyTime()` and `formatDuration()`, exported from `src/shared/openspec/index.ts`. Verify with `timing.test.ts` beside it: the scenarios of panel-data's "A change's busy time" ("Two turns", "Overlapping sessions", "A turn under way", "A log without turns"), and `formatDuration()` giving "37s", "2m 05s", "13m" and "1h 13m".
- [x] 2.2 Have `scripts/openspec-timing.mjs` import `busyIntervals()`, the log reading and `formatDuration()` from `../src/shared/openspec/timing.ts` in place of its own copies. Verify that `npm run timing` prints exactly the saved output (`diff`) and that `npm run test:hooks` passes. If Node refuses the import, follow the design's first risk instead.

## 3. The worker reads the time

- [x] 3.1 Add `created?: string` and `busyMs?: number` to `Change` (`src/shared/openspec/change.ts`), and teach `readMetadata()` (`src/openspec-reader/scan.ts`) the `created:` line, plain or quoted, leaving out a value that isn't a `YYYY-MM-DD` date. Verify with tests in `scan.test.ts`: a plain and a quoted date, a value that isn't a date, and no `created:` line or no `.openspec.yaml`.
- [x] 3.2 In `readChange()`, read `timing.jsonl` with `readOptional()` and set `busyMs` from `busyTime()`. Verify with tests in `scan.test.ts`: an active and an archived change with a log ("An archived change"), a log without turns, and a linked `timing.jsonl`, which gives no busy time. Then run `orca plugin dev request . openspec.changes` and `openspec.archive`, and check that the 4 archived changes with a log have the busy time `npm run timing` reports, and that every change has its `created:` date.

## 4. The panel shows it

- [x] 4.1 Add `src/entities/change/time.ts` with `changeTime(change, today)` (design: "The panel computes the time"), and `changeTimeLabel()` in `labels.ts`, both exported from the slice's `index.ts`. Verify with `time.test.ts`, with `today` fixed: the scenarios of panel-data's "A change's rough span" ("An open change", "An archived change", "A finished change not yet archived", "No creation date", "A log takes precedence"), a span ending before it starts, and an archive folder whose date isn't one, and the labels "~3d", "<1d" and "1h 13m".
- [x] 4.2 Give `progressRow()` a `start` text, muted, at the left end under the line (design: "`progressRow()` takes a plain `start` text"), passed by `details.tsx` and by `dashboard()` through its `progress` argument. Add the row's new nodes to `countThatFit()` (1.1 added none) in `src/widgets/changes/list.tsx`, with its comment. Verify with tests for change-list's "Change progress row" and "Change time" scenarios and change-page's "Change dashboard" scenarios, and that the tests of "expand all" against the 5,000-node limit still pass.
- [x] 4.3 Give the sample changes in `src/entities/change/samples.ts`, active and archived, a mix of busy times and `created:` dates, with one change that has neither. Verify with `samples.test.ts` and `npm run check` that the samples show "h m", "~d" and "<1d" times.
- [x] 4.4 Update `CLAUDE.md`: the "Data" bullet says `Change` carries `busyMs` and `created`, and "Timing" says the panel shows the busy time, `npm run timing` and the panel share `src/shared/openspec/timing.ts`, and a change without a log shows a rough span. Verify that `npm run typecheck`, `npm run lint` and `npm test` pass.

## 5. Live checks

- [x] 5.1 Load the plugin (`orca plugin dev watch .`) and take shots at `--width 220` and `--width 280` of the Active and Archived tabs with a change's details shown, and of an active and an archived change's page, with the worktree's changes and with the samples (see the memory on in-Orca checks). Verify that the time and "<count> · <percent>%" are both whole at both widths, that the line keeps its 4px above the texts, and that the busy times match `npm run timing`.
- [x] 5.2 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:hooks`, `npm run check`, `npm run validate` and `openspec validate show-change-time --strict`. Verify that all pass.
