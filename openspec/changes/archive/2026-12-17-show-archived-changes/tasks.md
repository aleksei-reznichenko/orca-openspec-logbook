# Tasks

## 1. The overall progress row goes

- [x] 1.1 In `src/change-list.tsx`, stop drawing the overall row and the space under it, and drop the `label` option of `progressRow` and `progressLine`, which only that row used (design: "The overall row and the Archive tab go"). Keep `topLineSpace`, which a change's page still needs. Update the comments that describe the row, in `src/panel.tsx` too. In the tests:
  - delete "shows the cumulative progress of every change above the list…";
  - in "keeps the top progress line 4px…", keep the page's and the tree's parts, and check that the list now starts with the first change's row;
  - drop `changes-overall` and `changes-overall-space` from what the other tests expect.

  Verify that `orca plugin test .` passes, and that `grep -rniE "overall|cumulative" src` finds nothing.

## 2. The Archive tab goes

- [x] 2.1 In `src/panel.tsx`, remove `archive` from `View`, `views` and `viewContent`, and with it `archiveTable` and the `listRowTable` import. Keep `panelData.archive`, which the list uses from task 4.2 on, and `src/list-row-table.tsx`, which the gallery draws. Change the tests that press `top-view-archive` or expect three views, in `src/panel.test.tsx` and `src/change-list.test.tsx`, to cover the `sidebar-panel` scenarios "Views on first show", "Switching views", "Marking the selected view" and "Empty state for each view". In `CLAUDE.md`, say that only Specs has no data yet. Verify that `orca plugin test .` and `npx -p typescript tsc -p .` pass, and that `grep -rn "top-view-archive" src` finds nothing.

## 3. Reading the archive

- [x] 3.1 In `src/changes.ts`, add `archived?: true` to `Change`, `changeKey(change)` and `splitArchiveName(name)` (design: "A change's key is its folder's path under `openspec/changes`" and "The date is split off where it is drawn"). In a new `src/changes.test.ts`, test:
  - the keys of an active and an archived change in folders of the same name;
  - a name with a date, one without, and names that only look dated: `2026-12-17-`, `2026-1-7-foo` and `20261217-foo`.

  Verify with `orca plugin test .`.
- [x] 3.2 Add `readArchive(changesDir)` to `src/scan.ts` (design: "The newest 100, within Orca's limits"), sharing the link check and the folder listing with `readChanges`. Test on temporary folders, with the `panel-data` scenarios of "Reading the archived changes" and "Order of archived changes", and the `change-list` scenarios of "Limit on archived changes":
  - dot-named folders and plain files are left out, and every change has `archived: true`, which those from `readChanges` lack;
  - the order: by date, by name on the same date, undated ones last, and unmoved by a file changed later (`utimes`);
  - a missing `archive` gives none, and so does a link in place of `archive` or of `changes`; a link inside an archived change is passed over;
  - of 112 folders, the newest 100 come back with `older: 12`, and the rest are never opened: one the test can't read (`chmod`) doesn't fail the read;
  - with large task lists, the answer stays under 1 MiB and under 10,000 objects, counted as Orca counts them, and `older` counts the rest: one case that reaches the bytes first and one that reaches the objects first.

  Verify with `orca plugin test .`.
- [x] 3.3 Declare `openspec.archive` in `src/protocol.ts` and answer it in `src/worker.ts`, where both handlers share the lookup of the focused worktree's `openspec` folder (design: "A second request reads the archive"). In `src/worker.test.ts`, test each kind of answer, and an archive folder the worker can't read: `openspec.archive` rejects with the error's message while `openspec.changes` still answers. In `CLAUDE.md`, name both requests where it describes the worker, and list the new one among the commands. Verify:
  - `orca plugin test .` passes;
  - `orca plugin dev request . openspec.archive` answers with `older: 0` and the names and counts `openspec list --archived --json` reports for this worktree. It runs the worker on Orca's own runtime, which the tests don't. If Orca asks for approval again, show the person what it grants, and approve only after they agree.
- [x] 3.4 Add `sampleArchivedChanges` to `src/sample-changes.ts` (design: "The archived sample changes cover the cases that differ"). In `src/sample-changes.test.ts`, test that their counts match their tasks, that they cover the three cases, that each is marked archived and has a date in its name, and that they come newest first. Verify with `orca plugin test .`.

## 4. The Archive button and the archived rows

- [x] 4.1 Key everything by `changeKey` instead of the change's name: the elements and the remembered choices in `src/change-list.tsx` and `src/change-page.tsx`, and `openChange` in `src/panel.tsx`. Nothing changes on screen, and an active change's keys stay as they are. Verify that `orca plugin test .` passes with no test changed.
- [x] 4.2 In `src/panel.tsx`, add the `showArchive` atom and the "Archive" `Button`, keyed `archive-switch`, before the changes button in the Changes view's title row (design: "The Archive button is a text button before the changes button"). Put `sampleArchivedChanges` in `panelData.archive` wherever `sampleChanges` goes into `panelData.changes`. While the button is on, pass the archived changes to `changeList`, which draws their rows after the active ones, or alone when there are none. Test the `change-list` scenarios of "Archive button", and "First show" and "After a restart" of "Remembered Archive choice", and the `panel-data` scenario "Showing them":
  - the button's place, with and without a changes button, and its size, variant and tooltip, on and off;
  - that it shows in the Changes view only, and on no page;
  - the rows a press adds and takes away;
  - a panel mounted with `persisted: { plugin: { showArchive: true } }`.

  The test that expects no `Button` in the panel now allows this one. Verify with `orca plugin test .`.
- [x] 4.3 In `src/change-list.tsx`, complete the archived part of the list (design: "Archived changes are a list of their own, beside the active ones"): the date before the name, the whole folder name in the details button's accessible name, the lines for no archived change and for older ones, the `note` above the rows, and the empty state only when nothing else shows. Test:
  - the `change-list` scenarios of "Archived change rows" except "Opening its page", and those of "Archived changes start closed" and "No archived changes";
  - the older line of "Limit on archived changes" and the `note`'s place, on a `changeList` mounted by itself, since the panel passes them only from group 6 on;
  - the `sidebar-panel` scenario "Empty state with the Archive button on";
  - 100 archived changes the size of this repository's, which Orca wouldn't refuse (`view.errors`, where the test kit reports a refused layout, stays empty).

  Verify with `orca plugin test .`.
- [x] 4.4 In `changesToggle`, close the archived changes and say "Expand all active" while they show (design: the decision on "Expand all"). Test the `change-list` scenarios of "Changes button" and "Changes button and archived changes", and a single active change, whose "Expand all active" press leaves an archived change's details showing. Verify with `orca plugin test .`.

## 5. An archived change's page

- [x] 5.1 Look the open change up by its key in both lists, show the archive date in the page's title row, and give an archived change that is gone a warning of its own (design: "A change's key is its folder's path under `openspec/changes`" and "The date is split off where it is drawn"). In `src/change-page.test.tsx`, test the scenarios of "An archived change's page" and "A change no longer in the archive", and the `change-list` scenario "Opening its page"; the tests of "A change no longer active" stay as they are. Verify with `orca plugin test .`.

## 6. Reading the archive in the panel

- [x] 6.1 In `src/panel.tsx`, add `archiveData` and the numbered read of `openspec.archive` (design: "The archive is read when the active changes are, with a state of its own" and "What the Changes view shows while the button is on"). A press on "Archive", the panel opening on the worktree's changes, the data switch and another focused worktree each start it at once. Until a first answer, `note` is a `Spinner` labeled "Reading archived changes". Test with deferred answers:
  - the `panel-data` scenarios of "First read of the archived changes" and "Switching to the worktree's changes", and the `change-list` scenario "Switching the data";
  - "Reading changes" alone until the active changes are read, even when the archive's answer is there first;
  - the older line, from the answer's `older`;
  - no `openspec.archive` request while the button is off or the sample changes show;
  - an answer for a worktree no longer focused, which is dropped.

  Verify with `orca plugin test .`.
- [x] 6.2 Show a failed read of the archive in `note`: a warning `Callout` titled "Couldn't read archived changes" that holds the reason. Test the `panel-data` scenarios of "Archive read failures", and both requests failing on the first read. Verify with `orca plugin test .`.
- [x] 6.3 Read the archive again on Refresh, whose spinner waits for both reads, and on each heartbeat that reads the active changes, unless the archive's last read still runs. Test the `panel-data` scenarios of "Keeping the archived changes current", that a slow archive doesn't hold back the next read of the active changes, and that a hidden panel reads neither. Verify with `orca plugin test .`.
- [x] 6.4 In `CLAUDE.md`, describe the Archive button and `showArchive`, when the archive is read, `changeKey`, and why the list stops at 100 and "Expand all" leaves archived changes closed. In `README.md`, say that the Archive button adds the worktree's archived changes to the list. Verify by checking each statement against `src/panel.tsx`, `src/change-list.tsx` and `src/scan.ts`.

## 7. Integration checks

- [x] 7.1 Run `npx -p typescript tsc -p .`, `orca plugin validate .`, `orca plugin test .`, `orca plugin check .` and `openspec validate show-archived-changes --strict`. Verify that each exits 0, with no refused layout and no dropped prop.
- [x] 7.2 Look at the panel in Orca, loaded with `orca plugin dev watch . --check --shot .orca/shots`. `orca plugin shot local.openspec-tracker --act '[{"press":{"testId":"archive-switch"}}]'` presses the button for a shot, but only while Orca's window is hidden or minimized. Otherwise, ask the person for that one press and take plain shots. Verify:
  - with the sample changes and with this worktree's, button off and on: the list starts right under the views, the button is as tall as the changes button, and neither moves when it is pressed;
  - at `--width 280`, long names are cut off while dates and counts stay whole;
  - an archived change's page shows its date before its name;
  - with the button on, a throwaway `openspec/changes/archive/node_modules/tasks.md` (Orca's reload ignores folders of that name) shows as a row within about 5 seconds, and goes once it is deleted;
  - hidden and shown again, the panel opens with the button as it was left.

## Workflow follow-up

- Archive this change with the `openspec-archive-change` skill.
- Archiving leaves the Purpose of an existing spec as it is, so edit four by hand afterwards:
  - `sidebar-panel`: the Changes and Specs views, without Archive;
  - `change-list`: the active changes and, while the Archive button is on, the archived ones;
  - `change-page`: the page for one change, active or archived;
  - `panel-data`: the active changes and, while the Archive button is on, the archived ones.
- The worktree overview follow-up named in `open-change-view`'s tasks no longer covers the overall progress row, which is gone, or the changes button's steps, which "Changes button" now describes. It still covers that button's other tooltips and what it does to task groups, the details the list opens with, green counts and the artifact strip's order.
