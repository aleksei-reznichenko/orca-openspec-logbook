# Tasks

## 1. Dashboards

- [x] 1.1 In `src/shared/ui/dashboard.tsx`, make every cell grow from a width of 0, with no minimum and texts that end in an ellipsis, and have the Active and Archived pages pass no progress (design: "The dashboard's layout"). Verify that the dashboard tests check equal cells and no progress row in the lists, and that `npm test` passes.
- [x] 1.2 Give each cell 8px above and below its text, in a row 56px tall, and drop the divider under the cells tried in 1.1. Verify in the dashboard tests and in a shot of the live panel.
- [x] 1.3 Add `inset` to `dashboard()`, with a line before the first cell as before the others, and pass `slot / 2` from the Active and Archived pages, so that the first line stands over the middle of the rows' chevrons. Verify with a shot of the live panel, measured against the chevrons.
- [x] 1.4 Keep 8px before each line and 11px after it, so that the first cell's text starts where the rows' names do. Verify that the tests check those spaces, and that a measured shot shows the text over the names.
- [x] 1.5 Pass the same inset from the active and archived change pages, with their progress row from the left edge. Verify that the change page's dashboard test passes, and that shots of both pages line up with the title row and the groups.

## 2. The Active tab's states

- [x] 2.1 Give the Active tab two states, every active change and "Todo", stepped by a press on the selected tab and starting on "Todo" while a change isn't done, with "Nothing to do" when no change is left for it (`src/app/navigation.ts`, `routes.ts` and `layouts.tsx`, `src/pages/active/page.tsx`). Verify with the new tests in `src/app/layouts.test.tsx` and `src/pages/active/page.test.tsx`, the tests that now step the tab to every change first, and shots of both states.
- [x] 2.2 Name the full list "All", add "Done" with "Nothing done yet" (`isDone()`), and step the tab from "All" to "Todo", "Done" and "All" again. Verify with the test of the order, the test of "Done", and shots of "Done" and its empty state.
- [x] 2.3 List on "Todo" only the changes with an unchecked task (`hasTasksLeft()`), and give each state a dashboard of the changes it lists, its third cell "Done", "Left" or "Oldest". Verify with the dashboard test of each state, `npm run check`, and shots of the three states and of Todo's empty state.
- [x] 2.4 Rename "All" to "Active" in `activeViewNames`, and the Todo and Done empty states' button to "Active changes". Update the tests and test helpers that name "All" (`tabsOn`, `showAll`) and the comments that do, and in `CLAUDE.md`'s "Views" say that a press on the selected Active tab steps it through its states, which aren't persisted. Verify that `grep -rn "'All'\|All changes" src` finds nothing, that `npm run typecheck`, `npm run lint`, `npm test` and `npm run check` pass, and that shots of the live panel at 280px and at its usual width read "Active".

## Workflow follow-up

- Verify the change against its specs, then archive it with the `openspec-archive-change` skill once the person agrees.
