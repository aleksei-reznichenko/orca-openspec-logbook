# Tasks

The code below was written before this change, as direct UI tweaks; each task is checked as done, with the checks that cover it.

## 1. Costs in the data

- [x] 1.1 Add `logCost()` and `taskCosts()` to `src/shared/openspec/timing.ts`, `cost` to `Change` and `Task`, and set them in `src/openspec-reader/scan.ts`: `scan.test.ts` covers a change's and its tasks' costs, and `timing.test.ts` a request in fast mode
- [x] 1.2 Give the sample changes and their timings costs and `use` rows (`src/entities/change/samples.ts`): `samples.test.ts` passes
- [x] 1.3 Write costs with `costText()`: whole dollars from $1 on, two decimals under, no "~": its unit test covers $0.994, $0.995, $1.49, $1.50 and $340.86

## 2. Dashboards

- [x] 2.1 Add cell additions (`cellAddition()`, `countCell()`) to `src/shared/ui/dashboard.tsx`, the value keeping its width and the addition truncating: the list and page tests assert the additions' text and tone
- [x] 2.2 Drop "Done" and "Left" from the Active tab's dashboard; count "Changes" and "Tasks" with `countCell()` on the Active and Archived tabs, the Archived tab's "Changes" without the older changes: `src/pages/active/page.test.tsx` and the archived page's tests pass
- [x] 2.3 Add `spentCell()` and `costTotal()`: "Spent" with its green cost, "Busy" or "Cost" while rows show them, used by the four pages: `details.test.tsx` and the page tests pass
- [x] 2.4 Give the change pages' dashboards the same "Spent" and "Tasks" cells: `src/pages/active-change/page.test.tsx` and `src/pages/archived-change/page.test.tsx` pass

## 3. Progress rows and dividers

- [x] 3.1 Add `middle` to `progressRow()`, and `timeAndCost()` and `archivedDayText()` in place of `progressStartText()`: progress rows show time · cost at the start and an archived change's days in the middle, in the lists and on the pages: `list.test.tsx`, `page-parts.test.tsx` and the page tests pass
- [x] 3.2 Add the month's costs to the archive's month dividers: `list.test.tsx` passes

## 4. What rows show

- [x] 4.1 Add the panel-wide `rowAmountChoice`, read through `rowAmount()` with the old `rowTimes` as times, and `stepRowAmount()`, `nextRowAmount()` and `spentInfo()`'s three names: `details.test.tsx` covers the steps, the names, the old `rowTimes` and a restart with `remount()`
- [x] 4.2 Show costs at the end of change, group and task rows while rows show costs (`rowAmountText()`): `list.test.tsx` and `details.test.tsx` pass

## 5. Spent view

- [x] 5.1 Drop the Busy/Cost measure row, `measure` and `chooseMeasure()`; follow `rowAmount` through `shownMeasure()`; draw the wall time as the tree's last row: `spent-view.test.tsx` passes
- [x] 5.2 While rows show nothing, end each phase and item row with what its requests ran on and its share (`useLabel()`, `amountBadge({ shareOnly })`): `spent-view.test.tsx` covers the model labels and shares
- [x] 5.3 Mark artifact items "+" created, "~" edited, "◇" otherwise, with their text kept: `spent-view.test.tsx` covers the marks
- [x] 5.4 Add the phases button (`phasesToggle()`) to the strip while the Spent view shows, counting only phases with items: `spent-view.test.tsx` covers expanding, collapsing and an empty phase

## 6. Trees and tabs

- [x] 6.1 End open groups and phases with a divider (`children.end` in `treeNode()`), the last group's giving way to the change's, and keep `openBranchNodes` and `countThatFit()` in step: `list.test.tsx` and `details.test.tsx` pass
- [x] 6.2 Disable the chevron of a branch with nothing under it, pointing right, with no guide: `spent-view.test.tsx` covers "Before a phase"
- [x] 6.3 Make the selected entry of every tab strip bold (`tab-strip.tsx`): `layouts.test.tsx` passes

## 7. Checks

- [x] 7.1 Update `CLAUDE.md` for costs, the panel-wide choice and the Spent view, then run `pnpm run typecheck`, `pnpm run lint`, `pnpm test` (354 pass) and `pnpm run check` (clean), and take 280px shots of the Archived tab and a Spent view
