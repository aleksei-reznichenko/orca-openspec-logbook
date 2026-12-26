# Tasks

## 1. The room for rows

- [x] 1.1 Add `src/widgets/changes/room.ts` with Orca's limit, `pageNodes`, `rowsThatFit()` and the line that counts rows left out, as design.md describes, and move `sessionsNodes()` there from `list.tsx`, which takes the limit from it too. Verify with a new `room.test.ts`: every row while all fit, else the first branch's before the others' from the top, with room kept for each open branch's line; a collapsed branch takes its own row alone; and no more branches than fit with all of them open. Verify that `list.test.tsx` passes unchanged

## 2. The Tasks view

- [x] 2.1 Cut a group's title, also in its chevron's name, and a task's first line after 300 characters, and a task's full text after 10,000 characters or 200 lines. Verify with `details.test.tsx` on "Long texts in a task list", and that a title of 20,000 characters keeps the page drawn, its chevron named
- [x] 2.2 Draw only the tasks that fit, with the line under each open group that leaves some out, and only the groups that fit. Verify with `details.test.tsx` on "Tasks that don't fit", "Which tasks show first" and "A task list of any length", with `remount()` for a hidden panel
- [x] 2.3 Hold the counts to what is drawn. Verify with `details.test.tsx` that a group's and a task's row never draw more than their count, and at most 2 nodes less where a task's details are hidden, for groups with and without a number, a checked task and a time, and for tasks with and without a time and open details; that a page with all it can show takes at most `pageNodes` around its rows; and that 1,000 tasks of 2,000 characters each, with and without times and details, stay within Orca's limits over no Sessions footer and the longest one
- [x] 2.4 Add a scenario "change page, more tasks than fit" to `src/panel.check.ts`: 50 groups of 10 tasks, all open, but for the second, the one at work, which has 500, so that the first group's line is at the top of the page, where a shot shows it, with two sessions. Verify with `pnpm run check` that Orca takes it
- [x] 2.5 Describe `room.ts` in CLAUDE.md (`src/widgets/changes/` and "Orca limits", which says that a page isn't counted), and add a changeset, a patch. Verify with a search that CLAUDE.md names `sessionsNodes()` where it is now, and with `pnpm run lint`

## 3. The Spent view

- [x] 3.1 Draw only the items that fit, less the room of the view's footer, with the line under each open phase that leaves some out. Verify with `spent-view.test.tsx` on "Spent items that don't fit" and "A Spent view of any length"
- [x] 3.2 Hold the counts to what is drawn. Verify with `spent-view.test.tsx` that a phase's row, each kind of item, with busy times, costs and shares alone, and the footer, its branches open and collapsed, never draw more than their count; and that 1,000 items stay within Orca's limits over no Sessions footer and the longest one
- [x] 3.3 Add the Spent view to CLAUDE.md's text and to the changeset. Verify that both name the two views

## 4. Integration checks

- [x] 4.1 Run `pnpm run types`, `typecheck`, `lint`, `test`, `check` and `validate`; all pass
- [x] 4.2 Once the person has hidden Orca's window, take shots of "change page, more tasks than fit" at 220px and 280px in light and dark. Verify that the line starts where the tasks' text does, wraps under its own start, and has the group's guide beside it
- [x] 4.3 Run `openspec validate limit-change-page-rows --strict`; it passes

## 5. What the code review found

- [x] 5.1 Have `rowsThatFit()` count each branch for what it takes now, draw those that are first in any case, with up to a quarter of the room for their rows, and give `undefined` for a branch left out. Draw both views by it, and have the lines about groups and phases left out name the way out while one is open. Verify with `room.test.ts`, whose test of branches that all count as open this replaces: each branch at its own cost, the first one with its rows however many stand before it, and, on many trees, that no press on a row or a chevron takes that row away. Verify with `details.test.tsx` on "Groups that don't fit" and `spent-view.test.tsx` on "Phases that don't fit"
- [x] 5.2 Count the Sessions footer for a change's page as it shows now, and for the lists as all open, as before. Verify that it never draws more than its count, collapsed and open, with and without its earlier sessions, and with a session's changes hidden; with `details.test.tsx` on "Sessions collapsed"; and that `list.test.tsx` passes unchanged
- [x] 5.3 Count long texts for more in every row of both views (`rowNodes()`). Verify that each kind of row keeps to 104 characters and 131 bytes for each node it counts for, with short, long and Chinese texts, in a change with a name of 255 characters; and that 1,000 tasks and 1,000 items in Chinese stay within the 640 KiB that Orca takes in a layout's message, which a new helper in `src/testing/` measures as Orca does
- [x] 5.4 Measure the 98 public lists again, with the sessions collapsed, as they start, and all open, and correct the numbers in design.md. Verify that no list that Orca draws today loses more than its last few tasks
- [x] 5.5 Bring CLAUDE.md up to date (`src/widgets/changes/` and "Orca limits", with the limit on a layout's message), and check the changeset. Verify with a search that every function CLAUDE.md names there exists, and with `pnpm run lint`
- [x] 5.6 Run `pnpm run types`, `typecheck`, `lint`, `test`, `check`, `validate` and `release:check`, and `openspec validate --all --strict`; all pass

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it is reviewed.
