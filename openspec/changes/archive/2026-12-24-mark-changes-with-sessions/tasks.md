# Tasks

## 1. Baseline

- [x] 1.1 Run `pnpm run types`, then `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`. Verify that each exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count. Baseline: 833 tests.

## 2. The small gray dot

- [x] 2.1 Make `src/shared/ui/gray-dot.png` from `blue-dot.png` with a throwaway script in the scratchpad: the same size and alpha, every pixel `#808080` (design: "The gray dot is an image too"). In `src/shared/ui/tree.tsx`, replace `{ dot: 'muted' }` with `{ dot: 'gray' }`, drawn 7px wide in the 10px box, and have an idle chat's mark use it in `src/app/sessions.tsx`. Test in `tree.test.tsx` that the gray dot has the box and the width of the small blue one, and in `sessions.test.tsx` the scenarios of sessions' "Status of an open session" and "The agent is done", with the title and the heading's boxes where they were. Verify that `pnpm test`, `pnpm run typecheck`, `pnpm run lint` and `pnpm run check` pass, and that the test of the longest footer still counts 1,714 nodes.
- [x] 2.2 In `CLAUDE.md`, have the note on Orca's tones under "Orca limits" name both images and why the gray one is one. Verify it against the code.

## 3. The dot on a change's row

- [x] 3.1 Add `statusOn()` to `src/entities/chat/data.ts` and export it (design: "The panel turns the answer around"). Test in `data.test.ts`: a chat's first change alone counts, a chat whose first change is archived marks no active one, the most urgent of several chats on one change wins, no chat gives `undefined`, as does an answer with nowhere to read from, and the sample chats answer for the sample changes. Verify that `pnpm test` passes.
- [x] 3.2 Add `tail` to `treeNode()` in `src/shared/ui/tree.tsx`, with its doc comment (design: "The dot stands after the name"). Test in `tree.test.tsx` that the name's box shrinks and the mark's 12px box doesn't, that a blank mark keeps its box, and that a node without `tail` draws the same tree as before. Verify that `pnpm test` and `pnpm run typecheck` pass.
- [x] 3.3 Move `chatMark()` and the marks by status to `src/widgets/changes/list.tsx`, export `chatMark()`, and have `changeList()` pass the mark of the session on an active change as `tail`. Test in `list.test.tsx` the scenarios of change-list's four new requirements: each status, two steps of the pulse and the blink with `withHeartbeats()` in step with the footer's mark, the footer collapsed, a session closed, another worktree focused, a session that moved on, one that archived its change, several sessions on one change, an archived change's row, and the sample changes. With `mountCounting()`, verify that a heartbeat draws the panel no more often than before while a session works, and not at all while the only session is idle and its reads find nothing new. Add a state to `src/panel.check.ts` with an idle, a working and a waiting session on three changes, one with a name too long for its row. Verify that `pnpm test`, `pnpm run typecheck`, `pnpm run lint` and `pnpm run check` pass.
- [x] 3.4 Count the dot in `countThatFit()` (design: "Room in the layout") and bring its doc comment up to date. Test with enough active changes that not all fit, ten of them with a working session, that the layout after "Expand first <number>" stays within what `countThatFit()` allows, and that without sessions the number is what it was. Correct the 5 nodes in the design if the test counts another number. Verify that `pnpm test` and `pnpm run check` pass.
- [x] 3.5 In `CLAUDE.md`, describe the dot on a change's row in the notes on `src/widgets/changes/` and `src/entities/chat/`, and add `tail` to what is said of `treeNode()`. Verify each statement against the code.

## 4. What people are told

- [x] 4.1 In `README.md`, say what the dot on a change's row means, that it comes from the timing hook's logs, and that an idle session's circle is small and gray. Add a minor changeset, `.changeset/session-dots-on-changes.md`, for the dots in the list and the smaller gray one. Verify that each statement matches the code, and that `pnpm exec changeset status` shows a minor bump.
- [x] 4.2 Make the README's picture, `images/panel.png`, again over the sample changes, with the same three views and callouts. Ask the person to hide or minimize Orca's window for that. Verify by looking at the picture that the dots show on the sample changes' rows, that each callout sits on what the legend names, and that the alt text still describes it.

## 5. Integration checks

- [x] 5.1 Check shots at 220, 280 and 350 px, in light and dark, of the state added in 3.3. Verify that names start in one column with and without a dot, a long name ends in an ellipsis before its dot, the progress lines line up, the gray dot is as small as the blue one at its smallest and easy to see in both themes, and the footer's heading keeps its dots evenly spaced.
- [x] 5.2 With the panel loaded by `pnpm run dev`, go through a session's turn on the live panel, on a change of this worktree. If loading exits 3 with `approval_required`, tell the person what it grants, and load only once they agree. Verify that the row's dot follows the footer's from working to needs you, working and idle, that it goes when the session is closed, that no block flashes as the dot turns from blue to gray and back, and that `orca plugin logs local.openspec-logbook` shows no new error.
- [x] 5.3 Run the commands of task 1.1 again, with `pnpm run release:check` and `openspec validate mark-changes-with-sessions --strict`. Verify that each exits 0, that the test count is the baseline plus this change's new tests, and that `git status` shows nothing left over from the trials.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill and commit it in the same turn. While it is applied, its own row should show this session's dot.
