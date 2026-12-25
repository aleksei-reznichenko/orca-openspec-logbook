# Tasks

## 1. The tests of a change's content go through its page

- [x] 1.1 In `src/testing/panel.ts`, make `pressChevron()`, `openGroups()` and the other helpers for a change's groups, tasks and views work on its page (`change-page-` keys), and add what the moved tests share. Verify that `pnpm run typecheck` passes, and that the helpers' own callers still pass in `pnpm test`.
- [x] 1.2 Move the tests of the strip, the views, the task groups and the tasks in `details.test.tsx` to the page, against today's code (design: "Tests move first, while both places still work"). Verify that `pnpm test` passes with no change under `src/` outside test files and `src/testing/`.
- [x] 1.3 Move `spent-view.test.tsx` and `proposal-view.test.tsx` to the page in the same way, and drop the cases that only the list has: the last branch without its divider, and views of two changes at once. Verify that `pnpm test` passes.
- [x] 1.4 Compare the 55 requirements that `specs/change-page/spec.md` adds with the tests, scenario by scenario, and add a test on the page for each scenario without one. Verify by listing each scenario with the test that covers it, none left out, and that `pnpm test` passes.

## 2. The open button on every row

- [x] 2.1 Draw the open button in the `end` slot of a change's row in `changeList()`, active or archived, expanded or not, and take it out of the strip in the list (design: "The open button is the row's `end`"). Count it in `countThatFit()`. Make `openPage()` one press. Verify with `list.test.tsx` tests for change-list's "Change rows", "Open button", "Archived change rows" and "Progress lines in one column", and that the tests against the 5,000 nodes pass.
- [x] 2.2 Update the comments of `changeList()` and the "`src/widgets/changes/`" part of `CLAUDE.md` for the button's place. Verify that `pnpm run lint` passes and that neither still says the button is in the details' strip.

## 3. The short details

- [x] 3.1 Add `nextTask()` to `src/entities/change/progress.ts` and use it in the dashboard of an active change's page. (Done, and taken out again in 3.2: the list has no "Next" line any more, so nothing shares it.)
- [x] 3.2 Add `changeSummary()` in `src/widgets/changes/summary.tsx` with the goal and the change's days, as in the page's header, "No tasks yet." and "No goal recorded.", draw it in `changeList()` in place of `changeDetails()` (design: "The list gets a function of its own", "An expanded row is the goal and its days"), and take out `nextTask()`. Verify with tests for change-list's "What a change's details hold", "Changes without tasks", "A change's goal under its row", "Guide under an open change", "Guides take no room" and "Details divider", and with tests on the page for the four requirements about the progress row that move to `change-page`.
- [x] 3.3 Rewrite `countThatFit()` to take the changes alone, and remove `spentViewNodes()`, `proposalViewNodes()` and what only they used (design: "The count of what fits depends on the changes alone"). Verify that drawing the changes that it says fit stays under 5,000 nodes for 100 archived changes of this repository's size, with goals, busy times shown, ten marks and the longest Sessions footer, and that all 100 fit without a footer.
- [x] 3.4 Remove `head`, `openButton`, `closed` and `labelStart` from `changeDetails()`, `closed` and `labelStart` from `spentView()` and `proposalView()`, and `inset` and `paddingY` from `progressRow()` and `tabStrip()`, with their comments. Verify that the tests of group 1 pass with no other change than for the empty box and the padding of none that `progressRow()` and `tabStrip()` no longer draw, and that `grep -rn "closed" src/widgets/changes` finds none of them.
- [x] 3.5 Check that the list reads neither times nor proposals: a test with a change left on its Spent view and one on its Proposal view, both expanded in the list, steps the heartbeats and counts no `openspec.timing` and no `openspec.proposal` request until a page opens. Verify that it passes.
- [x] 3.6 In `src/panel.check.ts`, replace "proposal in the list" with a scenario of expanded rows (one with a goal, one with a long goal, one without a goal, one without tasks, one with nothing to say), and put "proposal not read yet" on a page. Verify that `pnpm run check` passes.
- [x] 3.7 Update `CLAUDE.md`: the parts on `src/widgets/changes/`, Reading, Memory, "In the panel" and Orca limits, for what the list and the page each draw and for the shorter count. Verify that every function that `CLAUDE.md` names there exists (`grep`).
- [x] 3.8 End the text under a title 12px before the right edge, in `underTitle()`, and count the box in `countThatFit()` (design: "Room at the end of the text under a title"). Verify with tests of the worktree's title, a change's page and an expanded row that the box is there, and that `pnpm test` passes but for what 4.1 changes.
- [x] 3.9 Give the number left in a dashboard's cell the warning tone of the count, in `countCell()`, with the comments and tests that say red (design: "One yellow for a count and what is left"). Verify that the dashboards' tests pass and that no comment under `src/` says red.

## 4. The changes button

- [x] 4.1 Give `changesToggle()` two steps, "Expand all" and "Collapse all", with "Expand first <number>" where not all fit, and remove the call of `chooseGroups()` (design: "Two steps for the changes button"). Update its comment. Verify with tests for change-list's "Changes button", "Changes button's tooltip and name", "Expanding only what fits" and "Archived changes start closed", and with one that the first incomplete change still starts expanded.

## 5. What people read

- [x] 5.1 Update `README.md`: "Change rows", "Each change's proposal", "A goal for each change", "A page per change" and "Remembers your view", for what the lists show and what a page does. Verify that no sentence says that tasks, artifacts or a proposal open in a list.
- [x] 5.2 Replace `images/panel.png` with one of the new lists and a change's page over the sample changes, in the form of the old one, and rewrite its description in `README.md`. Verify by looking at it that each callout points at something that shows.
- [x] 5.3 Update the Purpose of `openspec/specs/change-list/spec.md` (the goal on request) and of `openspec/specs/change-page/spec.md` (the only place for a change's tasks, time and artifacts), as a delta can't. Verify that `openspec validate --specs --strict` passes.
- [x] 5.4 Add a changeset (`pnpm changeset`, minor) that says what moved to the page, where the open button is and what the changes button does. Verify that `pnpm run lint` passes.

## 6. Live checks

- [x] 6.1 With the person's approval of the development copy, run `pnpm run dev` and take shots at `--width 220`, `280` and `320`, in light and dark, of the Active and the Archived tab with expanded and collapsed rows and of a change's page on each view, with the samples and with this worktree's changes. Verify that:
  - the open buttons and the progress lines each sit in one column, in line with those of the Sessions footer;
  - a long name ends in an ellipsis, a long goal shows whole, and the count and the button show whole;
  - "Expand all" on the Archived tab draws, and the panel goes on updating;
  - the text under each title ends under the middle of the button above it, and the numbers left are yellow;
  - the pages otherwise look as they did before the change.
- [x] 6.2 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate simplify-change-list --strict`. Verify that all pass.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it's verified.
