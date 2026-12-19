# Design

## Context

See proposal.md for why. Today `readArchive()` (`src/openspec-reader/scan.ts`) sorts the archive's folder names with `byArchiveDate` (the date, then the name), keeps the first 100, and only then reads them. So the order can't depend on anything inside a folder. `readChange()` already reads each change's `timing.jsonl` for its busy time, so the archive time needs no extra file read.

The OpenSpec CLI names an archived folder with the **local** date of the machine that ran `openspec archive` (`formatLocalDate()` in its `dist/utils/date.js`). The archive phase's start is logged a minute or two before the CLI runs, by the hook in `.claude/hooks/openspec-timing.mjs` (`"e":"phase","phase":"archive"`). So the folder's date and the archive time's local day match almost always. They differ only near midnight, when the change was archived in another time zone, when a log has no archive phase and its last event is later, or when a folder was renamed.

The panel's date texts live in `src/entities/change/labels.ts`: `archiveDate()` writes a folder's date ("Dec 17", in UTC, since it is a calendar date and not an instant), and `progressStartText()` writes the start of the progress row, which the list rows and the change page share.

## Goals / Non-Goals

**Goals:**
- One archive time per archived change, worked out once in the worker, both to sort by and to show.
- The cut at 100 decided by the full order, not by name.

**Non-Goals:**
- `npm run timing` doesn't report or sort by the archive time.
- Active changes' order and the month dividers don't change. The folder's date alone still decides the month, as the specs say.
- No archive time for changes without a log: no git history, no file times.

## Decisions

### The archive time is the latest archive phase start, else the last event

`archiveTime(text)` in `src/shared/openspec/timing.ts` returns, in milliseconds, the time of the latest event with `e: "phase"` and `phase: "archive"` in `readTimingLog(text)`. Failing that it returns the last event's time, and `undefined` for a log with no timed event. The latest phase start, not the first, so that a change archived, restored and archived again sorts by its last archive.

- *The log's last event* was the first plan. Anything logged into the folder after archiving (a session that touches the archived change, or `timing:rebuild --write` with later turns) would move the change within its day.
- *File modification times* change with every fresh checkout. That is the very reason the current spec rules them out.
- *Git history* (`git log` on the folder): the worker doesn't run processes, and it would be slow on every 5-second read.

The function lives with the rest of the log reading, so `npm run timing` could use it later. It stays erasable TypeScript that imports nothing, as the script requires.

### `archivedAt` on `Change`

`Change` (`src/shared/openspec/change.ts`) gains `archivedAt?: string`, an ISO time like `lastModified`, and it is set only on archived changes. `readChange()` takes an option saying the change is archived, sets `archived: true` and `archivedAt` from the log it already reads, and leaves active changes without either. The marking moves there from `readArchive()`. `weigh()` counts the new field like any other: about 30 bytes per change.

### Read the boundary day whole, then sort, then cut

```
  names --sort by date only--> [ d1 d1 d2 ... d9 | d9 d9 d10 ... ]
                                           100th ^
  read: the first 100, plus every further name dated d9
  sort what was read: date desc, archivedAt desc, no archivedAt after, name
  keep the first 100, then apply ANSWER_LIMIT as today
  older = names.length - kept
```

Undated folders share one group (an empty date), so they are ordered the same way among themselves. A boundary that falls in the undated group reads all of them.

- *Reading every archived change's log before cutting* would cost a read per change on every heartbeat for archives far over 100, to decide only the boundary.
- *Cutting by name and sorting after* is the bug this change fixes, moved to the boundary.

### The time in the page's progress row, not the "Archived" cell

The first plan put the time in the "Archived" cell: "Dec 19, 13:57", or "Dec 19 → Dec 20, 00:03". Live shots showed a third of the row has no room for it. At the person's usual width, about 348 px, the cell read "Dec 19, 15:…", and the two-day form was cut even at 480 px. The person chose to keep the cell to the folder's date, as before, and give the time to the page's progress row, which spans the width. A second, muted line in the cell was turned down: it would make every cell taller.

So the page's progress row may differ from the list row's. `progressStartText()` takes an option to add the time, which only the archived change's page passes. A change without tasks has no progress row, so its archive time shows nowhere. That is accepted, as such changes are rare in the archive.

### Labels in local time, compared by calendar day

`progressStartText()` writes the arrow and the other day, and on a change's page the time. It compares the folder's date string (`YYYY-MM-DD`) with the archive time's local calendar day, built from the `Date`'s local getters, and writes that day with `archiveDate()`, so the year rule stays the same for both days. The time is the local hours and minutes, zero-padded and joined by `:`, and builds no locale text, so it reads "00:03" on any machine. A folder date that isn't a real one ("2026-13-01") never equals a real day, so it shows with the arrow, as the folder has it. The arrow is `→` (U+2192) between spaces.

- *Intl with a time-zone parameter* would let tests pass a zone. But every page test mounts the whole panel and can't pass one, so tests pin the zone instead (see Risks).

### Samples

`try-html-panel` (folder `2026-12-09`) gets an `archivedAt` of `2026-12-10T12:00:00Z`, which falls on Dec 10 in every zone from UTC−11 to UTC+11. It has tasks and a busy time, so the arrow shows in its list row and, with the time, on its page. The others keep no log and no time: `note-panel-limits` has no tasks, so its page has no progress row to show a time in. Their order, which differs by date, stays as written by hand.

## Risks / Trade-offs

- [Tests see the machine's time zone] → test files that check archive texts set `process.env.TZ` (for example to `Europe/Kyiv`) at their top. `node --test` runs each file in its own process and Node honours a runtime `TZ` change. A task checks this first.
- [Orca's panel runtime may not report the machine's local zone] → the live check compares the shot's time with the log's `t` converted to local time. If they disagree, stop and raise it, rather than switching to UTC silently.
- [The page's progress row at 280 px] → "Dec 19 → Dec 20, 00:03 · Spent 1h 13m" shares the row with the info button and the count. Live shots show it on one line from about 360 px, the person's usual width being about 348 px, and wrapped onto two lines, the count too, at 280 px. Accepted: the two-day form is rare, and the common same-day form is shorter.
- [A large boundary day or undated group] → reading more than 100 changes on such a heartbeat. This is rare, the reads are small files, and the answer stays capped by `ANSWER_LIMIT`.
- [A log whose archive phase belongs to an attempt that failed] → the change sorts by that start, a minute or two off at most. Accepted.

## Migration Plan

None. `archivedAt` is optional, and the panel and the worker ship together in one plugin. Without it, a change shows exactly as today.
