# Tasks

## 1. Baseline

- [x] 1.1 From a clean `git status`, run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check` and `npm run validate`, and save the test names with `grep -rhE "^test\(" src | sort > .orca/test-names-before.txt`. Verify that each command exits 0, and write the number of tests `npm test` reports at the end of this line, as the count task 2.5 compares with. Baseline: 179 tests in 17 files, on commit `130e072` with only this change's folder untracked.
- [x] 1.2 Take "before" shots of four views: the Active tab with its first incomplete change's details shown, the Archived tab with one change's details shown, an active change's page (`add-data-worker`) and an archived change's page (`archive/2026-12-09-try-html-panel`). Use the sample changes, at `--width` 241, 280, 313 and 330, with `orca plugin shot local.openspec-tracker --width <w> --out .orca/shots/before-<view>-<w>.png --json`.

  First load the plugin from this folder with `orca plugin dev watch . --check --shot .orca/shots`. If Orca asks for approval, show the person what it grants, and approve only after they agree. To reach a view, swap the `route` derived in `src/app/routes.ts` for a fixed route, then take the shot and restore the file. Leave the person's own choices as they were. Verify that the 16 images exist and that each shows its view, with a group open in each. Taken with two swaps, both restored afterwards: in `src/entities/change/data.ts`, `dataSource` became a plain atom set to `'sample'`, so the person's saved choice stayed untouched; in `src/app/routes.ts`, `changesList` started with `detailChoices` showing `archive/2026-12-09-try-html-panel`, for the Archived tab.

## 2. The tree node, drawing today's rows exactly

- [x] 2.1 Add `src/shared/ui/tree.tsx` with `treeNode()`, `childInset()` and their constants, and move `expanderTooltip()` and a task's mark there from `src/widgets/changes/details.tsx`. Export them from `src/shared/ui/index.ts` (design: "One node, a branch or a leaf" and "The children learn where the text starts"). In the first step, `treeNode()` returns its row and, while it is open, its children as one flat array. Add `src/shared/ui/tree.test.ts` for `childInset()`: 24 gives 14 for a chevron and 38 gives 37 for a mark, and a chevron at 0 stays at 0. Verify that `npm run typecheck`, `npm run lint` (`shared/ui` may import only `orca` and its own files) and the new test pass.
- [x] 2.2 Draw the group and task rows of `changeDetails()` with `treeNode()`. Groups are branches whose children are their tasks. Tasks are leaves, ending in their details expander and followed by their details line. Place the artifact strip, the progress row and "No tasks yet." from the parent's `labelStart`, and remove `detailIndents()`. Verify that `npm test` and `npm run check` pass, and that `git diff --stat` lists no test file.
- [x] 2.3 Draw the change rows of `changeList()` with `treeNode()`: each change's details are its children, and the divider follows them, with every key as it is now. Verify as in 2.2.
- [x] 2.4 In `CLAUDE.md`, name `src/shared/ui/tree.tsx` under Architecture as the node that draws the rows of `widgets/changes`. In "Orca limits", say that `countThatFit()`'s counts follow how the rows draw in `tree.tsx`, `list.tsx` and `details.tsx`. Verify that every path the edited lines name exists, and that `npm run lint` passes.
- [x] 2.5 Check the first step as a whole. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check` and `npm run validate`, and verify:
  - each command exits 0;
  - `npm test` reports the count from 1.1 plus the tests of `tree.test.ts`, and `grep -rhE "^test\(" src | sort | diff .orca/test-names-before.txt -` shows only those;
  - shots taken as in 1.2, named `step1-<view>-<w>.png`, match their "before" shots, where only time-based text such as "Updated … ago" may differ.

## 3. Guides under open chevrons

- [x] 3.1 Draw one guide first. In `treeNode()`, put an open branch's children in a row box of their own with `align="stretch"`. It holds the guide's box, the node's inset plus 13px wide, with a vertical Separator at its right end, then the children's box (design: "The guide is a separator in a stretched box"). Verify with a shot of the Active tab at 280px that a line runs under the middle of the open change's chevron for the whole height of its details. If no line shows, stop and ask the person which fallback to take, and record the choice in `design.md`. The structural tests fail until 3.2.
- [x] 3.2 Finish the nesting:
  - measure the children's `labelStart` from their box;
  - key the boxes `<id>-children-<change>` and `<id>-guide-<change>`, with `:<n>` after them for a group's;
  - keep the divider after a change's box.

  Add `startOf(view, key)` to `src/testing/` (design: "Tests"). Move the tests that read the rows as siblings in `changes-rows`, or read an indent from a row's first child, onto the new structure and onto `startOf()`, so they assert the same places: 14 and 37 in the list, 0 and 23 on a change's page. Verify that `npm test` and `npm run check` pass.
- [x] 3.3 Have `tree.tsx` export the 4 nodes an open branch adds, and have `countThatFit()` add them for each change whose details it counts and for each open group (design: "Counting the guides"). Verify that "expands only the first changes that fit" still lands between 3,500 and 4,500, and that the test with 100 archived changes reports no refused layout.
- [x] 3.4 Add a test for each scenario of the two deltas, named after it. From `change-list`: an open change, an open group, a task's details, nothing open, several changes open, a change without tasks, an archived change, under the dashboard's first line, and beside the rows. From `change-page`: an open group, beside the groups, and every group collapsed. Verify that `npm test` passes and that each scenario has its test.
- [x] 3.5 Take shots as in 1.2, named `step2-<view>-<w>.png`, and verify each against its "before" shot:
  - only the lines are new;
  - measured, and divided by Orca's zoom of about 1.095, each line's left edge is 12px in for a change and 26px in for a group in the list, and 12px in for a group on a change's page;
  - at the top level the lines stand in the column of the dashboard's first line.

  Measured from the divider's left end, a change's line and a page's group line are 11.4 to 11.8px in, and a list's group line 25.5px. The dashboard's first line, 12px in by the tests, measures the same 11.4 to 11.8, so from it the lines are at +0.00, +13.7 to +14.2 and within ±0.17. Besides the lines, only text beside a change's line differs, by anti-aliasing of at most 36/255. Every `step2-` shot also has a picture that Orca drew at the panel's bottom right, which no `before-` shot has and the plugin doesn't draw: it was left out of the comparison.

## 4. Integration

- [x] 4.1 Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run check`, `npm run validate` and `openspec validate add-tree-guides --strict`. Verify that each exits 0.

## Workflow follow-up

- Commit `openspec/changes/add-tree-guides/timing.jsonl` with the change.
- Verify the change against its specs, then archive it with the `openspec-archive-change` skill once the person agrees.
