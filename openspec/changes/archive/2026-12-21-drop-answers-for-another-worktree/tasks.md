# Tasks

## 1. Baseline and the bug in a test

- [x] 1.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`. If `.orca/types` is missing, run `pnpm run types` first. Verify that each exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count. Baseline: 390 tests.
- [x] 1.2 In `src/app/panel.test.tsx`, add the test of the spec's scenario "A read answered for the newly focused worktree". The mock worker answers with `workspaceId` set to the id of `workspace('main')` and the changes of "main" while the panel still follows "show-actual-changes", where the person collapsed the current group of "add-data-worker". Verify that it fails on today's code at the assertion that the list of "show-actual-changes" still shows, or at the one that the group is still collapsed after focusing back. This proves it reproduces the review's bug. Leave it failing for group 2. It failed at the first: the list of "main" showed. Without that assertion, it failed at the second: the group came back open.

## 2. The worker names the workspace and the panel drops another's answers

- [x] 2.1 In `src/shared/openspec/protocol.ts` and `src/worker.ts`, add `workspaceId?: string | null` to every answer of `openspec.changes`, `openspec.archive` and `openspec.timing`, `unchanged` included. Have `findOpenspec()` return the id it read, and each handler put it in its answer (design: "The worker names the workspace it read"). Verify with `src/worker.test.ts`:
  - the 11 places that compare a whole answer expect the id, or `null` for no context or a context without an id;
  - a new test checks each kind (`changes`, `unchanged`, `no-worktree` with and without a row in `workspace.list`, `no-openspec`, `remote`, `timing`, `no-log`) names the focused id;
  - `pnpm run typecheck`, `pnpm run lint` and `pnpm test` pass, but for task 1.2's test.
- [x] 2.2 In `src/entities/change/data.ts`, add `isForAnotherWorktree()`, and have `readWorktree()`, `readArchived()` and `readChangeTime()` drop such an answer before `forgetGone()` and any `set()`, counting the read as finished (design: "The panel drops an answer for another workspace"). Verify:
  - task 1.2's test passes;
  - new tests in `src/app/panel.test.tsx` cover the scenarios "The archive answered for the newly focused worktree" and "No worktree focused any more" (`workspaceId: null`);
  - a change's time answered for another workspace leaves its Spent view as it was, and is read again on the next heartbeat;
  - a warning that shows stays over a dropped answer;
  - the heartbeat's next read comes 5 beats after a dropped one;
  - answers that name the followed workspace land, and so do those that name none, those that come before the first context, and those for a context without an id;
  - every existing test passes as it is, and `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 2.3 In `CLAUDE.md`, say in the Data note that the answers name the workspace read, and in the Reading note that the panel drops an answer for another workspace and when it can't tell. Verify each statement against `src/worker.ts` and `src/entities/change/data.ts`. Also check that every `src/` path the file names exists:

  ```bash
  grep -oE 'src/[^` )]+' CLAUDE.md | sort -u | while read -r p; do test -e "$p" || echo "missing: $p"; done
  ```

  It should print nothing.

## 3. Integration checks

- [x] 3.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate drop-answers-for-another-worktree --strict`. Verify that each exits 0, that the test count is the baseline plus this change's new tests, and that nothing reports a refused layout or a dropped prop. 397 tests: the baseline's 390 and 7 new (1 in `worker.test.ts`, 5 in `panel.test.tsx`, 1 in `spent-view.test.tsx`).
- [x] 3.2 Check the worker on Orca's own runtime. This needs the development plugin loaded from this worktree and this worktree focused in Orca. If `orca plugin dev request . openspec.mode --json` reports `plugin_not_found` or `approval_required`, or another worktree's `dev watch` holds the plugin, tell the person what loading grants and load only once they agree. Verify:
  - `orca plugin dev request . openspec.changes --json`, `openspec.archive` and `openspec.timing` (with the key of an archived change) each carry a `workspaceId`;
  - that id is the `workspaceId` of the context `orca` reports for this worktree, as the panel receives it (`orca workspace` or `workspace.readContext`, whichever the CLI offers). If the two differ, stop and report it (design: "Risks / Trade-offs");
  - `orca plugin logs local.openspec-logbook` shows no new error.

  Checked on 2026-12-21 at 06:36 UTC, Orca loading the plugin from this worktree. All three answers name `identity:wt2:local:3d3d81c3-…`, the timing one for the newest archived change. The panel's saved state (`plugins-data/local.openspec-logbook/panel-state.json`) keeps this worktree's choices under `worktree:` and the same id, taken from the context the panel receives. The log has only an idle reap from 06:21.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill. Its delta adds "Answers for another worktree" to `panel-data`.
- Update the memory `focus-race-forgets-choices` once the fix is merged.
- Making the reader's file calls synchronous stays open, as a change of its own.
