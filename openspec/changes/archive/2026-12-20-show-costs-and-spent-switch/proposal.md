# Proposal

## Why

The panel's work time now has a price: each change's timing log records its requests' tokens, which the Spent view prices. But a cost showed only inside that view, behind a Busy/Cost row of its own, while every other place showed time alone. A run of small UI tweaks has since brought costs to the dashboards, rows, progress rows and month dividers, under one switch, and tidied the trees around them. They were made straight in the code, so `openspec/specs/` no longer says what the panel does: this change records them after the fact, so the specs match the panel again.

## What Changes

- **List dashboards:** the Active tab's "Done" and Todo's "Left" cells are gone. "Changes" counts the changes with every task checked of those listed, and "Tasks" the checked tasks of all of them, both as a row counts its tasks: the number alone once all are done, else `<done>/<total>` in the warning color with "+<left>" in red at the cell's right end. "Spent" shows the listed changes' costs added up, small and green, at its right end. **BREAKING** for the Archived tab: "Changes" no longer counts the older changes left out of the list.
- **Change pages' dashboards:** the same "Spent" and "Tasks" cells. An active change's "Tasks" no longer shows a muted total before any is checked.
- **Costs everywhere time shows:** each change's and each ticked task's cost is read with the changes, from the log. A cost is written "$" and whole dollars from $1 on, rounded, and two decimals under it, without the "~" that `pnpm run timing` prints.
- **Progress rows:** under a change's progress line, its time and cost, a dot apart, without the "Spent" label, at the start; an archived change's days in the middle; the count at the end.
- **Month dividers:** the month's costs after its busy times.
- **The Spent cell's button:** it steps what rows show at their end, busy times, costs, then nothing, one choice for the whole panel, every list, page and set of changes, kept across restarts. The cell follows it: "Spent" with time and cost, "Busy" with time alone, "Cost" with cost alone. Groups' and tasks' rows show costs too.
- **The Spent view:** it follows the same choice: costs while rows show costs, else busy times. Its Busy/Cost row is gone (**BREAKING**: the measure chosen there is no longer read), and the wall time is the tree's last row, drawn as an item. While rows show nothing, each phase and item shows what its requests ran on and its share, as "Opus max +1 · 24%". An artifact item's mark says how it was written: "+" created, "~" edited.
- **Expanding phases:** while the Spent view shows, the strip ends with a button that expands every phase, or collapses them all.
- **Trees:** an open group or phase ends with a divider, as an open change does, the last group's giving way to the change's. A branch with nothing under it, such as a phase without items, has its chevron disabled.
- **Tabs:** the selected entry of each tab row, the views', a change's strip and its Artifacts row, is bold.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `change-list`: the list dashboards' cells and values, progress rows, month dividers, the Spent cell's button and what rows show at their end, the Spent view's amounts, measure and rows, expanding phases, dividers under open groups and phases, empty branches, and the bold selected entry of the strip and the Artifacts row.
- `change-page`: the change dashboard's cells and progress row, the Spent cell's button on a page, and the page's Spent view.
- `panel-data`: a change's and a task's cost read with the changes.
- `sidebar-panel`: the selected tab's label is bold.

## Impact

- Already in the code, uncommitted on `aleksei-reznichenko/ui-improvements`: `src/shared/openspec/timing.ts` (`logCost()`, `taskCosts()`, `costText()`), `src/openspec-reader/scan.ts`, `src/shared/openspec/change.ts`, `src/entities/change/` (`memory.ts`: `rowAmountChoice`; `labels.ts`: `costTotal()`, `archivedDayText()`; `samples.ts`), `src/widgets/changes/` (`details.tsx`, `list.tsx`, `spent-view.tsx`, `state.ts`), `src/shared/ui/` (`dashboard.tsx`, `progress.tsx`, `tab-strip.tsx`, `tree.tsx`), the four list and change pages, their tests, and `CLAUDE.md`.
- Persisted state: a new panel-wide `rowAmount` choice. A scope's old `rowTimes` flag is read as busy times until the button is first pressed; a scope's old `measure` is no longer read.
- The worker's answer to `openspec.changes` grows by a cost per change and per ticked task.
