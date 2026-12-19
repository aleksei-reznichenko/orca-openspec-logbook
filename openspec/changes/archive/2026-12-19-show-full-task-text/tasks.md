# Tasks

## 1. Baseline

- [x] 1.1 From a clean `git status` (only this change's folder new), run `npm run types`, then `npm run typecheck`, `npm run lint`, `npm test`, `npm run check` and `npm run validate`. Verify that each exits 0, and write at the end of this line the number of tests `npm test` reports and the commit it ran on. Baseline: 219 tests in 19 files, on commit `0ef49f6`.

## 2. The full text in the row

- [x] 2.1 Add `taskText(task)` to `src/widgets/changes/details.tsx`: the task's full text without backticks, its lines kept. Make `taskLine(task)` its first line (design: "`taskText()` beside `taskLine()`"). Add a test next to `splitGroupTitle`'s (`taskLine` had none of its own): a task of three lines keeps them, backticks go from every line, and `taskLine` still gives the first line. Verify that the new tests and `npm run typecheck` pass.
- [x] 2.2 Give `treeNode()` in `src/shared/ui/tree.tsx` the `wrap: { key }` option: the text split on line breaks, blank lines skipped, one untruncated `xs` `Text` per line in a column keyed `wrap.key`; the label's box with `paddingY="xs"`, number included; and `align="start"` on the row and on the prefix's box in `src/shared/ui/text.tsx` (design: "`treeNode()` gets `wrap`"). Update `treeNode`'s doc comment to match. Nothing passes `wrap` yet, so verify that `npm run typecheck`, `npm run lint`, `npm test` and `npm run check` pass with no test changed. Revised on 2026-12-19 at the person's ask: the number now starts the first line inside the column, as one block with the text, so `prefixedText()` is back as it was; checked again with tests and shots at 241, 280 and 330px. Then, at the same ask, collapsed task and group rows became one line too (`inlinePrefix`), so the gap after the number is the same space in both states, and the task expander shows a plus and a minus; checked the same way.
- [x] 2.3 In `taskNode` (`details.tsx`), pass the full text with `wrap: { key: '<id>-task-details-<taskKey>' }` while the task's details show, and drop the placeholder line. Update `changeDetails()`'s doc comment, which describes the placeholder. Then update the tests in `src/widgets/changes/details.test.tsx`, `list.test.tsx` and `page-parts.test.tsx` that read the placeholder, its place under the row or its inset, so they check that:
  - while the details show, the `changes-task-details-…` column sits inside the task's row and holds one `Text` per line, none truncated;
  - while they are hidden, the row shows one truncated first line, as before;
  - no "Details will show up here." line shows;
  - the expander's names and tooltips are as they were;
  - a task whose details were left showing shows its full text after `remount()`.

  Verify that `npm test` and `npm run check` pass.

## 3. In Orca

- [x] 3.1 Load the plugin with `orca plugin dev watch . --check --shot .orca/shots`. If Orca asks for approval, show the person what it grants, and approve only after they agree. On the sample changes, show the details of `add-data-worker`'s task 2.1 (several lines) and of a task with a long first line. Take shots of the Active tab and of `add-data-worker`'s page at `--width` 241, 280 and 330 (`orca plugin shot local.openspec-tracker --width <w> --out .orca/shots/full-task-<view>-<w>.png`). Verify in each shot that:
  - the text wraps across the row's free width, not one word to a line;
  - each line of the task starts on its own line, under the first line's start;
  - the mark, the number and the expander sit level with the first line;
  - the group's guide runs past the full text to the group's last task;
  - a task whose details are hidden looks as it did.

  If the text is squeezed, apply the fallback in design.md's Risks, record what was done there, and take the shots again. Done on 2026-12-19 with tasks 2.1 and 2.2 open, by swapping `dataSource` (not persisted), `taskDetails` and the route, restored afterwards: no refused layout, the text wraps across the full width (no fallback needed), 2.2's lines each start their own line, the mark, number and expander sit on the first line, and the group's guide runs past both.
- [x] 3.2 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check`, `npm run validate` and `openspec validate show-full-task-text --strict`. Verify that each exits 0, and that `npm test` reports at least the count from 1.1.

## Workflow follow-up

- Verify the change with `openspec-verify-change`, then archive it with `openspec-archive-change`, which merges the `change-list` deltas into `openspec/specs/`.
