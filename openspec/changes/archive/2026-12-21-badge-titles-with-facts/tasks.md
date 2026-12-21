# Tasks

The code for groups 1 to 3 is in commit bc8c609. Their tasks check it against the specs, and fix what doesn't match; only 3.3 writes something new.

## 1. The title rows' badge

- [x] 1.1 Check that `badgedTitle()` (`src/shared/ui/text.tsx`) draws the name truncated in a box that may shrink to nothing, the badge after it in a box that keeps its size, and the facts under them with no gap, and leaves the facts out when they are ''; that `tabsLayout()` (`src/app/layouts.tsx`) draws it with "Workspace" and `changePageTitle()` (`src/widgets/changes/page-parts.tsx`) with "Active" or "Archived", its back button and groups button aligned to the row's top. Verify with the title tests in `src/app/panel.test.tsx`, `src/widgets/changes/page-parts.test.tsx` and `src/pages/archived-change/page.test.tsx` (specs: sidebar-panel "Title row above the tabs", change-page "Change page title row"); `pnpm test`, `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 1.2 Check the rows' fit in shots of the live panel at 240, 280 and 360 px (`orca plugin shot local.openspec-logbook --width <w>`), on a tab and on a change's page, with a long name. Verify that the name truncates, the badge shows whole right after it, the facts wrap under the name, and the back button lines up with the name's line.

  Checked on 2026-12-21 at the three widths, with the person's `pnpm run dev` running: the live panel showed this change's page, on the worktree's changes. At 240 px the name read "badge-titles-wi…" and at 280 px "badge-titles-with-fac…", each with the "Active" badge whole right after it and "Created Dec 21 · 4/4 artifacts · synced 11:57" wrapping onto a second line under the name; at 360 px the name and the facts each fit on one line. The back button lined up with the name's line at each width. The tabs weren't shot at these widths, as a shot can't press in the person's panel; their row draws the same `badgedTitle()`, and an earlier shot at 263 px showed "Sample changes", its "Workspace" badge and "5 active · 4 archived · loaded 11:53" under it, wrapping the same way.

## 2. The facts

- [x] 2.1 Check that `changeFacts()` and `factsLine()` (`src/entities/change/labels.ts`) give a change's creation day, an archived change's days open ("archived after 3 days", "archived the same day", none without both dates or with a creation day after the folder's) and its done artifacts, leave out what has no data, and join them with " · ", the first with a capital. Verify with `src/entities/change/labels.test.ts` (spec: change-page "Facts under a change's name").
- [x] 2.2 Check that `workspaceFacts()` (`src/app/layouts.tsx`) gives the branch only where the title shows another name, the active count once read, the archived count, with the older changes the worker left out, once the archive is read, and no branch for the sample changes. Verify with the worktree title test and "marks the sample changes" in `src/app/panel.test.tsx` (spec: sidebar-panel "Facts under the title row").

  Two of the spec's scenarios had no test: `src/app/panel.test.tsx` now checks that a worktree shown by its branch has no "Branch" in its facts, and, in "counts the archived changes under the title", that the archived count, older changes included, shows only once the Archived tab has read the archive.

## 3. Sync and load times

- [x] 3.1 Check that `syncedAt` (`src/entities/change/data.ts`) is noted by every read that lands for the focused worktree, `unchanged` too, and by no failed read, set only when the minute differs, kept per list, and cleared by `forgetWorktree()`; that `timeFact()` writes "synced 14:32", with the day when it isn't today. Verify with `src/entities/change/labels.test.ts` and the midnight test in `src/app/setup.test.ts`, which counts one draw for the first read in a new minute and none for the next (spec: panel-data "Time of the last sync").

  The spec's "A failed read" had no test: `src/app/panel.test.tsx` now checks, on a faked clock, that a minute of failing reads leaves "synced 12:00" and the next read that works moves it to "synced 12:01". Each list's own time and `forgetWorktree()` clearing both were checked in the code (`changePageTitle()` reads `syncedAt.archive` for an archived change).
- [x] 3.2 Check that `samplesLoadedAt` is noted as `setup()` shows the sample changes, by `switchData()` and by Refresh, which still reads nothing and leaves `panelData` as it is. Verify with "notes when the sample changes were loaded" and "shows the empty state without changes, the same after a refresh" in `src/app/panel.test.tsx` (spec: panel-data "Time the sample changes were loaded").
- [x] 3.3 Update `CLAUDE.md`: in the Reading note, say that a read that learns nothing sets no atom but `syncedAt`, once a minute, and that the sample changes note `samplesLoadedAt`; in the Architecture notes, name `badgedTitle()` among `shared/ui`'s parts and the facts lines among what the title rows draw. Verify by reading the notes against the code, and that `pnpm run lint` passes.

## 4. Integration checks

- [x] 4.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate badge-titles-with-facts --strict`. Verify that each exits 0 and that nothing reports a refused layout or a dropped prop.
- [x] 4.2 Check that `.changeset/title-badge-and-facts.md` describes the badge, the facts and the sync and load times. Verify that `pnpm run release:check` passes.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill, which merges the three deltas into `openspec/specs/`.
