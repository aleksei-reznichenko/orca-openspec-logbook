# Proposal

## Why

Archived changes that share a date are listed by name, so the change archived last on a day can show below the others of that day: on 2026-12-19, "show-spent-times", archived last, is listed fourth of four. A folder's name gives only the day, and files' times are no help, as a fresh checkout gives every file the same one. A change's `timing.jsonl`, committed with it, records when its archive step ran.

## What Changes

- Within a date, archived changes are listed newest first by when they were archived: the latest archive phase in their `timing.jsonl`, or, in a log without one, its last event. Those with no such time follow, by name. Undated folders still come last, ordered the same way among themselves.
- Which changes make the 100 newest is decided after that order, so a day that straddles the limit keeps the ones archived last.
- Each archived change with such a time carries it to the panel, as `archivedAt`.
- The archived change's page shows that time at the start of its progress row, after the date: "Dec 19, 13:57 · Spent 1h 13m". Its "Archived" cell keeps the date alone, as a third of a narrow panel has no room for the time.
- Where the day of that time, in the panel's time zone, differs from the folder's date, both show, the folder's first: "Dec 19 → Dec 20, 00:03 · Spent 1h 13m" on the page, and "Dec 19 → Dec 20 · Spent 1h 13m", without the time, in the list's rows. Where they match, the list's rows stay as they are.
- The folder's date alone still decides an archived change's month in the list and the day it sorts under.
- An archived sample change gets an archive time on a day other than its folder's.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `panel-data`: the order of archived changes within a date, and the archive time read from each archived change's log.
- `change-page`: the page's progress row shows the archive time, and both days where they differ.
- `change-list`: the archive date at the start of the progress row shows both days where they differ.

## Impact

- `src/shared/openspec/`: `Change` gains an optional `archivedAt`, part of the panel–worker protocol; `timing.ts` gains the reading of the archive time from a log.
- `src/openspec-reader/scan.ts`: `readArchive()` orders by date, then archive time, then name, and reads the whole day at the 100-change limit before cutting.
- `src/entities/change/labels.ts` and the change pages: the archive date text of the progress row, with the time on a change's page.
- `src/entities/change/samples.ts`: an archive time on an archived sample.
- Tests in `src/openspec-reader/scan.test.ts`, the labels' and the pages' tests; a live check with `orca plugin dev request . openspec.archive`.
