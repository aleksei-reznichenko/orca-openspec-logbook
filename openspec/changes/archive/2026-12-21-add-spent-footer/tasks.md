# Tasks

The code for groups 1 to 3 is in place on this branch, not yet committed. Their tasks check it against the specs, add the tests that are missing, and fix what doesn't match.

## 1. The footer and its choices

- [x] 1.1 Check that `spentFooter()` (`src/widgets/changes/spent-view.tsx`) draws the divider and then "Models", "Tokens" and "Wall time", collapsed at first, chevrons in the phases' column, and leaves the first two out for a log without requests. Add a test that "Expand all phases" leaves the footer's branches as they are. Verify with `src/widgets/changes/spent-view.test.tsx` (spec: change-list "Footer of the Spent view").
- [x] 1.2 Check that a branch's choice is kept in `ChangeMemory.footer` (`src/entities/change/memory.ts`), shown again after a remount, shared by the list and the page, and forgotten with the change. Add a test that opens "Tokens" in the list and finds it open on the change's page. Verify with `src/entities/change/memory.test.ts` and `src/widgets/changes/spent-view.test.tsx` (specs: change-list "Remembered footer choices", change-page "Spent view on a change's page").
- [x] 1.3 Check that no two dividers meet: the last phase open, and the wall time open in the list and on the page. Add a test that the footer's divider starts at the page's left edge. Verify with "ends with a footer under a divider across the view, its wall time split by phase" and the new test (spec: change-list "Dividers under open groups and phases").

## 2. The branches

- [x] 2.1 Check `modelsPart()` against "Models in the Spent view", "Models by output tokens" and "Models by cost" (change-list): names with version, effort and "fast", the order, the amounts and shares, and nothing for a row that can't be priced. Verify with "names a run by its model, version, effort and speed" and "lists the models under "Models" in the footer, each with its requests, amount and share".
- [x] 2.2 Check `tokensPart()` and `tokensText()` against "Tokens in the Spent view" and "Token counts in words" (change-list): the kinds add up to the priced cost, show costs while rows show times, fall back to counts without a price, and leave out one under 0.5%. Verify with "splits the cost by kind of token under "Tokens", whatever rows show", "counts the tokens by kind when none of the requests can be priced" and the `tokensText` test in `src/shared/openspec/timing.test.ts`.
- [x] 2.3 Check `wallPart()` against "Wall time in the Spent view" and "Wall time by phase" (change-list): the busy share, over 100% too and none without a wall time, and a row for each phase. Verify with the footer test and "says more than 100% busy when sessions worked at once, and nothing for a log of one moment".
- [x] 2.4 Add a test that, while rows show nothing, the wall time's row keeps its time and the rows under it end with their shares alone. Verify that it passes in `src/widgets/changes/spent-view.test.tsx` (spec: change-list "Footer shares alone").
- [x] 2.5 Add a test that two phases' wall times run from one phase's line to the next and add up to the change's, beside the one for a phase started again. Verify that both pass in `src/shared/openspec/timing.test.ts` (spec: panel-data "A phase's wall time").

## 3. File rows and the count of nodes

- [x] 3.1 Check that every artifact item starts with a muted bullet, however it was written, and that `src/` holds no trace of the old marks. Verify with the "Spent items" test in `src/widgets/changes/spent-view.test.tsx`, the bullet test in `src/shared/ui/tree.test.tsx`, and a search for `writeMarks` and "◇" that finds nothing (spec: change-list "Spent items").
- [x] 3.2 Check that `spentViewNodes()` (`src/widgets/changes/list.tsx`) counts at least what a footer draws, open and collapsed. Verify with the test of a hundred Spent views in `src/widgets/changes/list.test.tsx`, which opens every branch on each.
- [x] 3.3 Check that `CLAUDE.md`'s notes on the Spent view and on the panel's memory describe the footer and `footer`. Verify by reading them against the code.

## 4. Integration checks

- [x] 4.1 Check the footer's fit in shots of the live panel at 240, 280 and 360 px (`orca plugin shot local.openspec-logbook --width <w>`), its three branches open. Verify that the names are shortened with an ellipsis, the amounts and lines stay whole and in one column, and the divider reaches both edges. Opening the branches is the person's to do, as a shot can't press while Orca's window shows.

  Checked on 2026-12-21 at the three widths, on the page of the archived `record-exact-change-time`, its three branches open and rows showing costs. At 280 and 360 px every row fit whole, but for "Fable 5.2 max · 434 requ…" at 280. At 240 px the names stayed whole and only the muted text after them was shortened, as in "Wall time · 43% b…" and "Fable 5.2 max · 4…". At each width the amounts and lines stood whole in the phases' columns, and the footer's divider ran from the page's left edge to its right one. In the list, only the footer's first form was seen in a shot, at 330 px; its dividers there are covered by the tests.
- [x] 4.2 Add a changeset for the footer and the bullets with `pnpm changeset`, a minor bump. Verify that `pnpm run release:check` passes.
- [x] 4.3 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate add-spent-footer --strict`. Verify that each exits 0 and that nothing reports a refused layout or a dropped prop.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill, which merges the three deltas into `openspec/specs/`.
