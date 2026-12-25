# Tasks

## 1. What a list's rows show

- [x] 1.1 Add `rowTasksChoice` to `src/entities/change/memory.ts` and, in `src/widgets/changes/state.ts`, `rowEnd()` and the press that switches the choice; have `nextRowAmount()` skip `none` while tasks are hidden (design: "A choice of its own, beside the one for times and costs", "What a list's rows show is worked out, not stored"). Verify with tests in `state.test.ts`: tasks shown by default, times in place of nothing while hidden, the stored choice untouched by hiding and showing, two steps while hidden, and a list without a busy time that keeps its tasks.
- [x] 1.2 Add `largestAmounts` to `src/entities/change/`, for the active changes and the archived ones apart (design: "A full bar is the largest change"). Verify with tests: the largest time and the largest cost from two different changes, changes without a log left out, and no amount where none has one.
- [x] 1.3 Move the filter of the Active tab's states into `listedActive()` in `src/entities/change/progress.ts` and use it in `src/pages/active/page.tsx`. Verify that the Active page's tests pass unchanged, and that `pnpm run lint` passes, layer rules included.

## 2. Rows without their tasks

- [x] 2.1 Give `shareBadge()` its optional `tone`, and move a count's words out of `countText()` (design: "One more way to draw a badge"). Verify with tests in `progress.test.tsx`: the success text over an accent line, the warning text over a warning line, and the badge without a `tone` as before.
- [x] 2.2 Draw the hidden-tasks form in `changeStatus()`, with the bar's accessible name, and give `changesContent()` and `changeList()` what `rowEnd()` returns. Verify with a test for each scenario of change-list's "Rows while tasks are hidden", "Colors of a time or a cost while tasks are hidden" and "Bar of a time or a cost" and of the changed "Count colors", and that the list's tests with tasks shown pass unchanged.
- [x] 2.3 Count the strips of a time's bar in `countThatFit()`, with its comment (design: "The count of what fits"). Verify with tests, with tasks hidden and times shown, that expanding what it says fits stays at or under 4,500 nodes for 100 archived changes with goals and logs, for changes with a log and no task checked, and above the longest Sessions footer.

## 3. The buttons

- [x] 3.1 Add `tasksCell()` next to `spentCell()` in `src/widgets/changes/details.tsx`, its button keyed `changes-tasks-info`, and use it in the dashboards of the Active and the Archived tab, while "Spent" has a time. Verify with tests for change-list's "Tasks button in a list's dashboard", "Lists that keep their tasks" and "Remembered choice of tasks", the last with `remount()` and a second worktree.
- [x] 3.2 Have `spentCell()` and `spentInfo()` take what their rows show: from `rowEnd()` in the lists, and with tasks shown on a change's page. Verify with tests for change-list's "Times or costs while tasks are hidden" and "Pages while tasks are hidden", and that the tests of the "Spent" button with tasks shown pass unchanged.
- [x] 3.3 Have the footer's change rows in `src/app/sessions.tsx` end as the Active tab's do, by `listedActive()` and `rowEnd()` (design: "The footer asks the Active tab's list"). Verify with a test for each scenario of sessions' "A session's change while tasks are hidden", one that compares a change's row in the list and in the footer on each state of the Active tab, and one with an archived change, which still ends with "archived".
- [x] 3.4 Add the scenario "changes, tasks hidden" to `src/panel.check.ts`: finished changes, ones with tasks left, one without a log, one without tasks, and a session on one of them. Verify that `pnpm run check` passes.

## 4. What people read

- [x] 4.1 Update `README.md`: the "Change rows" and "Time and cost" features, for the button, what a full bar means and the colors. Verify that it names the button as the panel does, "Hide tasks" and "Show tasks".
- [x] 4.2 Update `CLAUDE.md`: the parts on `src/widgets/changes/`, `src/shared/`, Memory and "In the panel", for the choice, `rowEnd()`, `largestAmounts` and the footer. Verify with `grep` that every function named there exists.
- [x] 4.3 In the Purpose of `openspec/specs/change-list/spec.md`, say that the lists show each change's progress or what it took, as a delta can't. Verify that `openspec validate --specs --strict` passes.
- [x] 4.4 Add a changeset (`pnpm changeset`, minor) that says what the button does and what the bars mean. Verify that `pnpm run lint` passes.

## 5. Checks of the whole

- [x] 5.1 With the person's approval of the development copy, run `pnpm run dev` and take shots at `--width 220`, `280` and `320`, in light and dark, of the Active and the Archived tab with tasks shown and hidden, over times and over costs, with the samples and with this worktree's archive. Verify that:
  - the bars, the texts before them and the open buttons each line up in a column, in the list and in the Sessions footer;
  - the muted count, the time or cost and the bar read apart, green for finished changes and yellow for the others;
  - "Tasks" and its button stand beside "Spent" at every width, also while "Spent" is wide with a time and a cost;
  - with tasks shown, the rows look as they did before the change.
- [x] 5.2 Replace `images/panel.png` with a picture that shows the new button, in the form of the old one, and check its description in `README.md`. Verify by looking at it that each callout points at something that shows.
- [x] 5.3 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate toggle-task-info --strict`. Verify that all pass.

## 6. Fixes from the code review

- [x] 6.1 Have a list keep its tasks, with no "Tasks" button, while none of its changes has the time or cost that its rows would show, and have its "Spent" button still skip nothing while the person has the tasks hidden (design: "What a list's rows show is worked out, not stored"): `canHideTasks()` and `kept` in `src/widgets/changes/state.ts`, used by the two list pages. Verify with tests in `state.test.ts` and for the scenarios "A log without time yet", "No cost in a list" and sessions' "No costs on the Active tab", which fail without the fix.
- [x] 6.2 Update `CLAUDE.md` and the comments that say when a list keeps its tasks, and run every check of 5.3 again. Verify that all pass.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill once it's verified.
