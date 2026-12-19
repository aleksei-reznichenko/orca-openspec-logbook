# Tasks

The code for these tasks is already on the branch (uncommitted). Each task checks one part against the specs and ticks once its checks pass. A task that finds a gap fixes it first.

## 1. Per-task busy times in the worker

- [x] 1.1 Check that `taskTimes()` in `src/shared/openspec/timing.ts` splits busy time as the `panel-data` delta's "A task's busy time" says: in turn, across turns, in the same edit, never ticked. Verify the `taskTimes` test in `src/shared/openspec/timing.test.ts` passes, and that `npm run timing -- show-full-task-text` gives the same per-task times.
- [x] 1.2 Check that `readChange` in `src/openspec-reader/scan.ts` sets `Task.busyMs` for ticked tasks and leaves it out without a log. Verify the "gives each task ticked…" test in `src/openspec-reader/scan.test.ts` passes, and that `orca plugin dev request . openspec.archive` returns per-task `busyMs` on Orca's runtime.

## 2. Counts, progress row and archived rows

- [x] 2.1 Check the count colors in change and group rows, active and archived ("Count colors", "Change rows", "Task groups"). Verify the orange-counts test in `src/widgets/changes/list.test.tsx` and the group-row tests in `details.test.tsx` pass.
- [x] 2.2 Check the progress row: "Spent <time>", the archive date first for archived changes, the muted count, and the placeholder (i) named "Time details" that does nothing ("Change progress row", "Change time", "Archive date in the progress row", "Time details button"). Verify the progress-row tests in `details.test.tsx` and the change pages' tests pass.
- [x] 2.3 Check that archived rows show the name without a date ("Archived change rows"), and the month dividers with their spent totals ("Archive months"). Verify the month-divider test in `list.test.tsx` passes, and check a live shot of the Archived tab at 280 and 360px.

## 3. Dashboards

- [x] 3.1 Check the list dashboards' cells: "Spent" in place of "Updated" and "Last archived", no "Oldest" on Done, and orange "Tasks" while tasks are left ("List dashboard", "List dashboard's values", "List dashboard of each Active state", "Tasks left in a list dashboard"). Verify `src/pages/active/page.test.tsx` and the Archived tab's dashboard tests pass.
- [x] 3.2 Check the change pages' dashboards: active "Spent", "Tasks", "Next"; archived "Spent", "Archived", "Tasks"; the "Tasks" colors; the 8px space above the progress row ("Change dashboard", "Change dashboard's values", "Tasks on a change's page"). Verify `src/pages/active-change/page.test.tsx` and `src/pages/archived-change/page.test.tsx` pass.

## 4. Times at the end of rows

- [x] 4.1 Check the Spent cells' info buttons in every list and on both change pages: shown only with something to show, named "Show times" / "Hide times", outlined while on, one shared choice ("Times button in a list's Spent cell", "Times button in a change's Spent cell"). Verify the times test in `src/widgets/changes/details.test.tsx` passes.
- [x] 4.2 Check the times at the end of change, group and task rows, and at the end of an open task's full text with no-break spaces ("Times at the end of rows", "An open task's time"). Verify the same test's row and full-text assertions pass, and check a live shot with times on.
- [x] 4.3 Check that the choice is remembered per scope and across a remount ("Remembered times"). Add a test to `src/widgets/changes/details.test.tsx` that shows the times, calls `remount()`, and finds them still shown, and that a different scope starts with them hidden. Verify it passes.
- [x] 4.4 Check that "expand all" counts the time nodes. Verify the "counts the busy times of archived rows that show" test in `list.test.tsx` passes, with the drawn size between 3,500 and 4,500.

## 5. Docs and integration

- [x] 5.1 Update CLAUDE.md: add the times choice (`rowTimes`) to the person's choices under "Memory", and per-task `busyMs` to "Data" and "Timing". Verify that `npm run lint` passes and that CLAUDE.md names `rowTimes` and `taskTimes`.
- [x] 5.2 Run the full checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run check`, and `openspec validate show-spent-times --strict`. Verify that all pass.

## Workflow follow-up

- Rebuild this session's turns for the change from its transcript with `npm run timing:rebuild -- show-spent-times <session>` (dry run first), then `--write`.
- Archive with the `openspec-archive-change` skill once applied, so the deltas merge into `openspec/specs/`.
