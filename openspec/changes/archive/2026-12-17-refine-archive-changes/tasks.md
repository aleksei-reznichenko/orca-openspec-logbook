# Tasks

## 1. The tabs and their lists

- [x] 1.1 In `src/panel.tsx`, put the `shownTab` atom and the tabs Active, Archived and Specs in place of the Changes and Specs views and the Archive button, and have `changeList` draw one kind of change (design: "Three tabs, and one kind of change per list"). Give each tab's body a key of its own. Test the `sidebar-panel` scenarios of "Views" and "Remembered tab". Verify with `orca plugin test .`, and that `grep -nE "showArchive|selectedView"` finds nothing in `src/panel.tsx`, `src/change-list.tsx` and `src/change-page.tsx`.
- [x] 1.2 Read the archive while the Archived tab is selected: at once on a press, then whenever the active changes are read. Keep each list's busy indicator and warning on its own tab. Test the `panel-data` scenarios of "First read of the archive", "Keeping the Archived tab current", "Read failures", "Archive read failures" and "Archived sample changes", with deferred answers. Verify with `orca plugin test .`.
- [x] 1.3 Give each list an empty state of its own, with a button to the other (design: "An empty list leads to the other one"). Test the `sidebar-panel` scenarios of "Empty states" and "Nowhere to read changes from". Verify with `orca plugin test .`.
- [x] 1.4 Describe the tabs, the remembered choice and when the archive is read in `CLAUDE.md`, and the tabs in `README.md`. Verify each statement against `src/panel.tsx`.

## 2. The rows

- [x] 2.1 In `src/change-list.tsx`, draw names as plain text that ends in an ellipsis, and end each row with the open button (design: "A button opens a change's page, not its name"). Move the counts and the groups' counts in by the button's width. Show an archived change's name without its date in its page's title row. Test the `change-list` scenarios of "Change rows", "Open button" and "Archived change rows", and the `change-page` scenarios of "Opening a change's page" and "An archived change's page". Verify with `orca plugin test .`.
- [x] 2.2 Show the percentage alone in progress rows, green once every task is checked. Test the `change-list` scenarios of "Change progress row" and "Changes without artifacts". Verify with `orca plugin test .`.

## 3. The strips and their expanders

- [x] 3.1 Add `tabStrip()` to `src/change-list.tsx`, and draw the panel's tabs and a change's artifacts with it (design: "One strip for the tabs and the artifacts"). Test that both are drawn alike, and that the room for the button stays without it. Verify with `orca plugin test .`.
- [x] 3.2 Move the groups button from the page's title row to the end of the artifacts, on the page and in the list. Keep it in the title row for a change without artifacts. Test the `change-page` scenarios of "Expanding the change's groups" and the `change-list` ones of "Groups button in the list". Verify with `orca plugin test .`.
- [x] 3.3 Move the changes button to the end of the tabs, for the active and the archived changes, and expand only what fits (design: "The changes button expands only what fits"). Test the `change-list` scenarios of "Changes button", "Changes button's next step", "Changes button's tooltip and name" and "Expanding only what fits", the last with 100 changes of several shapes whose layouts Orca has to accept. Say in `CLAUDE.md` that `countThatFit()` has to follow a change to how rows are drawn. Verify with `orca plugin test .`.

## 4. The dashboards

- [x] 4.1 Add `src/dashboard.tsx` with the dashboard of a change's page, between its title row and its artifacts, and move the change's progress row into it (design: "What the dashboards show"). Test the `change-page` scenarios of "Change dashboard", "Change dashboard's values" and "Change page content". Verify with `orca plugin test .`.
- [x] 4.2 Add the dashboard of each list, under the tabs, once the list has been read. Test the `change-list` scenarios of "List dashboard", "List dashboard's values" and "When the list dashboard shows". Describe both dashboards in `CLAUDE.md`. Verify with `orca plugin test .`.
- [x] 4.3 Keep the distances around the dashboards the same on every page (design: "The dashboard is under the tabs on the lists, and above them on a change's page"). Test them on both lists and on both kinds of change's page. Verify with `orca plugin test .`, and by measuring a screenshot of each in Orca.
- [x] 4.4 Show the dashboards' values in Orca's largest text, and archive dates as "Dec 17" (design: "What the dashboards show"). Test the `change-page` scenarios of "Archive dates in words", with dates built from the current year. Verify with `orca plugin test .`, also with `TZ` set to `America/Los_Angeles` and to `Pacific/Kiritimati`, and in screenshots of every dashboard from 220px to 330px wide.

## 5. Integration checks

- [x] 5.1 Run `npx -p typescript tsc -p .`, `orca plugin validate .`, `orca plugin test .`, `orca plugin check .` and `openspec validate refine-archive-changes --strict`. Verify that each exits 0, with no refused layout and no dropped prop.
- [x] 5.2 Look at the panel in Orca with `orca plugin shot local.openspec-tracker`, at its usual width and at `--width 278` and `--width 230`. Verify:
  - with the sample changes and with this worktree's: each tab, and the page of an active and of an archived change;
  - the tabs stay in place from one tab to the next, with and without the button at their end;
  - in a narrow panel, "Archived" is shortened before "Active" and "Specs", and the time under "Updated" before any number;
  - with 100 archived changes, the changes button expands the first ones and Orca draws them.

## Workflow follow-up

- Archive this change with the `openspec-archive-change` skill once it is reviewed.
- The main specs are already synced with this change. The Purposes of `change-list`, `panel-data` and `sidebar-panel`, which a sync leaves alone, were updated by hand.
- The worktree overview follow-up named in earlier changes no longer covers green counts, the artifact strip's order, or the changes button's tooltips and what it does to task groups. It still covers the worktree's name in the title row, "· Worktree" in the header and the details the list opens with.
