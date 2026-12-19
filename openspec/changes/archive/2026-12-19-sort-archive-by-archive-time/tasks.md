# Tasks

## 1. The archive time in a log

- [x] 1.1 Check that a test file can pin the time zone: in a throwaway test, set `process.env.TZ = 'Europe/Kyiv'` at the top and assert `new Date('2026-12-19T22:03:00Z').getHours()` is 0. Verify that it passes under `npm test`, then delete it. If it fails, stop and settle with the person how the tests pin the zone before going on (see design.md, Risks).
- [x] 1.2 Add `archiveTime(text)` to `src/shared/openspec/timing.ts`: the latest `phase: "archive"` start, else the last timed event, else `undefined` (design.md, "The archive time is…"). Keep it erasable TypeScript that imports nothing. Cover archived once, twice, no archive phase, unreadable lines and no timed event in `src/shared/openspec/timing.test.ts` ("An archived change's archive time" in the `panel-data` delta). Verify that the tests pass and that `npm run timing` still runs.

## 2. Archive time and order in the worker

- [x] 2.1 Add `archivedAt?: string` to `Change` in `src/shared/openspec/change.ts`, with a doc comment that says it falls back to the log's last event. Have `readChange()` in `src/openspec-reader/scan.ts` take the archived option, set `archived: true` and `archivedAt`, and leave active changes without either. Verify with tests in `src/openspec-reader/scan.test.ts`: an archived change with a log has `archivedAt`, one without has none, and an active change whose log has an archive phase has none.
- [x] 2.2 Change `readArchive()` to read the first 100 names by date plus the rest of the 100th's day, sort by date, then `archivedAt` newest first, those without one after by name, and cut to 100 before `ANSWER_LIMIT` (design.md, "Read the boundary day whole…"). Update its doc comment and `byArchiveDate`'s. Verify with tests in `scan.test.ts` for every scenario of the `panel-data` delta's "Order of archived changes", including "A day across the limit" (101 changes) and `older` still counting the ones left out, and that the existing order and limit tests still pass.
- [x] 2.3 Check the worker on Orca's runtime: `orca plugin dev request . openspec.archive` lists the 2026-12-19 changes as show-spent-times, show-change-time, show-full-task-text, remember-panel-state, each `archivedAt` matching its log's archive phase `t`, and none on the changes with no log. Verify by comparing with `grep '"archive"' openspec/changes/archive/*/timing.jsonl`.

## 3. Archive time in the panel

- [x] 3.1 Give `progressStartText()` in `src/entities/change/labels.ts` an option to add the archive time, which only `src/pages/archived-change/page.tsx` passes: the date, then ", HH:MM"; the folder's date, " → ", the other day and the time where the days differ; the day and time alone for an undated folder; the date alone without `archivedAt`. Keep the "Archived" cell to the folder's date (design.md, "The time in the page's progress row…"). Verify with tests in `src/pages/archived-change/page.test.tsx`, with `TZ` pinned, for every scenario of the `change-page` delta's "Archive time on a change's page", and that the dashboard scenarios that existed before still pass.
- [x] 3.2 Extend `progressStartText()` with " → <day>" where the archive time falls on another day than the folder's date. Verify with tests, with `TZ` pinned, in `src/widgets/changes/details.test.tsx` (the row, where the progress-row tests are) and `page.test.tsx` (the page) for "Archived the same day" and "Archived on another day", and a test that the month dividers follow the folder's date ("Archived in the next month").
- [x] 3.3 Give `try-html-panel` in `src/entities/change/samples.ts` an archive time on the day after its folder's date (`2026-12-10T12:00:00Z`), and the other archived samples none. Update the list of cases in the doc comment. Verify that `src/entities/change/samples.test.ts` passes, with a test of each sample's progress row on its page and in the list.
- [x] 3.4 Check the live panel: `orca plugin shot local.openspec-tracker` of the Archived tab and of show-spent-times' page, at 280, 360 and 480 px, on both the worktree's and the sample changes. Verify that the time in the page's progress row equals the log's `t` in local time, that the "Archived" cell shows the date alone, and that the arrow shows on try-html-panel's row and page. Note how much of the two-day form shows at 280 px.

## 4. Docs and integration

- [x] 4.1 Update CLAUDE.md: `archivedAt` with `Change`'s fields under "Data", and the order of archived changes (date, archive time, name; the boundary day read whole) where it describes `readArchive()`. Verify that `npm run lint` passes and that CLAUDE.md names `archivedAt`.
- [x] 4.2 Run the full checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:hooks`, `npm run check`, `npm run validate` and `openspec validate sort-archive-by-archive-time --strict`. Verify that all pass.

## Workflow follow-up

- Archive with the `openspec-archive-change` skill once applied, so the deltas merge into `openspec/specs/`.
- After archiving, check that this change itself sorts first among its day's in the Archived tab.
