# Tasks

## 1. Baseline and the behavior in a test

- [x] 1.1 Run `pnpm run types`, `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`. Verify that each exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count. Baseline: 797 tests.
- [x] 1.2 In `src/app/panel.test.tsx`, add the test of the scenario "Archived while its page shows": the page of an active change of a worktree is open from the Active tab, the next heartbeat's read of the active changes lacks it, and `openspec.archive` answers with it in the folder `2026-12-24-add-data-worker`. Verify that it fails on today's code at the title row, which still reads "Active". Leave it failing for group 2. It failed one assertion earlier, as the warning showed at once; without that assertion, it failed at the title row, which read "add-data-worker Active".

## 2. Follow a change into the archive

- [x] 2.1 In `src/entities/change/keys.ts`, add `isArchiveOf()` (design: "What counts as the same change"). In `memory.ts`, add `movePage()`, which moves the page and the choices to a new key in one write (design: "Moving a page"). Verify with tests next to the code or through the panel: a dated folder, one of the same name, a name that starts with a date, a different name that ends alike (`tidy-up` and `2026-12-24-re-tidy-up`), choices moved whole, and those under the new key kept where the old one has none.
- [x] 2.2 In `src/entities/change/data.ts`, add the look and `missingPage` (design: "Only a read that began after the change went missing decides" and "`missingPage` says when the warning shows"), and have a followed change's time move with it. Have `src/pages/active-change/page.tsx` show the busy indicator or the warning by the new function. Verify:
  - task 1.2's test passes, and no draw between shows the warning;
  - new tests cover the scenarios of "Following a change into the archive", "Looking in the archive before the warning", "Choices that follow a change", and "Reading the archive for an open page's change";
  - a look still running is not asked again by the next reload, one whose page was closed moves nothing, and one overtaken by a press on Archived or by Refresh still decides;
  - with `mountCounting()`, further reloads under the warning draw nothing;
  - an answer of the archive for another workspace moves nothing, and the next reload looks again;
  - Refresh's busy indicator stays until the look has ended;
  - existing tests pass, and any that had to change is named at the end of this line with the reason. None had to. A press on Archived can't overtake the look of a page that shows, as a page hides the tabs: once the person went back, the look moves nothing.
- [x] 2.3 In `CLAUDE.md`, describe the look, `missingPage` and the busy indicator in the Reading note, and in the Memory note correct "Only presses write" for `forgetGone()` and `movePage()`. Verify each statement against the code.

## 3. Keep an archived page current under any tab

- [x] 3.1 In `src/app/navigation.ts`, add `showsArchive()`, and use it in `readShown()` and in both places of `src/app/setup.ts` that check for the Archived tab (design: "The tab stays, and the archive is read for the page"). Verify with tests:
  - the scenarios "An archived change's page over the Active tab" and "Another tab selected";
  - "Back from a page that followed its change", with the Active tab in its "Done" state;
  - a panel that opens on an archived page over the Active tab reads the archive on the first context, and again when Orca focuses that worktree;
  - Refresh on such a page reads both lists.
- [x] 3.2 In `src/app/navigation.ts` and `setup.ts`, read a page's list at once when the page opens on a change the list lacks (design: "A page opened on a change its list lacks"). Verify with tests: one opened from the footer for a change created since the last read shows its details once that read lands, with no request for the archive; one for a change archived since then shows its archived page; and no second read starts while one runs.
- [x] 3.3 In `CLAUDE.md`, say in the Reading and Views notes when the archive is read, and that an archived page can have any tab under it. Verify that no sentence still says that the archive is read only while the Archived tab shows, there or in the comments of `data.ts`, `navigation.ts` and `setup.ts`: `grep -rn "Archived tab" CLAUDE.md src/app src/entities`.

## 4. Follow a change back

- [x] 4.1 In `src/entities/change/data.ts`, have a page whose archived change is missing move to the active change of its name (design: "The way back"), and have `src/pages/archived-change/page.tsx` show the busy indicator or the warning as the active one does. Verify with tests:
  - the scenarios of "Following a change back from the archive" and "A change no longer in the archive";
  - the page moves whichever of the two lists lands first, within two reloads;
  - the choices made on the archived page show on the active one;
  - with an active and an archived change of one name, neither's page moves over several reloads.

## 5. Release note and integration checks

- [x] 5.1 Add a changeset, `minor`: a change's page follows it into the archive and back, and going back shows the tab the person was on. Verify that `pnpm changeset status` lists it.
- [x] 5.2 Run the commands of task 1.1 again, and `openspec validate follow-archived-change --strict`. Verify that each exits 0, that the test count is the baseline plus this change's new tests, and that nothing reports a refused layout or a dropped prop.
- [x] 5.3 Check it in Orca, with this worktree focused and the panel loaded by `pnpm run dev`. If that exits 3 with `approval_required`, tell the person what loading grants, and load only once they agree. Create a throwaway change with `openspec new change`, give it a `tasks.md` with every task checked, and open its page from the Active tab. Verify with `orca plugin shot local.openspec-logbook --width 280`:
  - after `mv` into `openspec/changes/archive/<today>-<name>`, the archived page shows within 5 seconds, and no warning before it;
  - after `mv` back, the active page shows again within 10 seconds;
  - after both, Back shows the Active tab in the state it was in;
  - `orca plugin logs local.openspec-logbook` shows no new error.

  Then remove the throwaway change, and verify that `git status` shows nothing of it.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill, with its own page open in the panel: it should follow this change into the archive.
