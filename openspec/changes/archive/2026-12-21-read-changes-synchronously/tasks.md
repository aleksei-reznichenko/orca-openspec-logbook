# Tasks

## 1. Baseline

- [x] 1.1 Save a baseline before any code changes. The live requests need the development plugin loaded from this worktree and this worktree focused in Orca. Check that `orca plugin dev request . openspec.mode --json` answers; if it reports `plugin_not_found` or `approval_required`, or another worktree's `dev watch` holds the plugin, tell the person what loading grants and load only once they agree. Then:
  - save to `.orca/baseline/` the answers of `orca plugin dev request . openspec.changes --json`, `openspec.archive`, and `openspec.timing` for the newest archived change's key;
  - measure on Node (design: "How the result is checked") with a throwaway `src/zz-bench.test.ts`, removed in the same command: the CPU and clock medians of 60 reads of `openspec/changes`' archive, with the reader's memory and without;
  - measure on Orca's runtime: the worker's CPU time over 100 `openspec.archive` requests whole and 100 answered `unchanged` (`--data '{"have":"<version>"}'`), in one command that saves nothing in the plugin's folder and first waits 10 seconds for any reload to finish;
  - run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`.

  Verify that the three answers are saved and each command exits 0. Write the numbers and the test count at the end of this line. Baseline, 2026-12-21, 23 archived changes: on Node, CPU 11.4 ms (clock 3.0) with the memory, 15.2 to 19.8 ms (clock 6.0 to 8.3) without, two runs. On Orca's runtime, the worker's CPU per `openspec.archive` request: 18.1 to 19.3 ms whole, 13.0 to 13.2 ms `unchanged`, two rounds of 100 each, one worker throughout. 397 tests. The answers are in `.orca/baseline/read-changes-synchronously/`, and the live measurement is a script in the session's scratchpad (`live.sh`).

## 2. The reader reads synchronously

- [x] 2.1 In `src/node.d.ts`, declare `node:fs` with the `lstatSync`, `readdirSync` (with file types) and `readFileSync` (UTF-8) that `scan.ts` uses. In `src/openspec-reader/scan.ts`, use them in place of `node:fs/promises`: `readChanges()`, `readArchive()` and `readTiming()` return their results directly, and `readFolders()` reads in order (design: "Synchronous calls, and synchronous reads"). Drop the `await`s on the three in `src/worker.ts` and `src/openspec-reader/scan.test.ts`, and bring the comments that say "async" or "at once" up to date. Verify:
  - `pnpm run typecheck` and `pnpm run lint` pass;
  - `pnpm test` passes with the baseline count, no assertion changed;
  - `grep -n "fs/promises\|await \|Promise" src/openspec-reader/scan.ts` finds nothing. Two assertions changed form only: `assert.rejects` on the read became `assert.throws`, with the same `EACCES` message.
- [x] 2.2 Have `readChange()` read `tasks.md`, `.openspec.yaml` and `timing.jsonl` only when the walk listed them as regular files at the folder's top level, with `readFileSync` and no `lstat` of their own, a missing file (`ENOENT`) reading as absent (design: "The three files are read only where the walk found them"). `readTiming()` keeps its link check. Verify:
  - a new test in `scan.test.ts`: a change whose `tasks.md`, `.openspec.yaml` and `timing.jsonl` are folders reads with no tasks, the default metadata and no busy time, and the read doesn't fail;
  - the tests of "Symbolic links" and of entries that go away during a read pass as they are;
  - `pnpm run typecheck`, `pnpm run lint` and `pnpm test` pass.
- [x] 2.3 Check the worker on Orca's own runtime, in one command that saves nothing in the plugin's folder. Verify:
  - `openspec.changes`, `openspec.archive` and `openspec.timing` (the same key) give the saved baseline answers, but for `version` (`diff` after taking the field out);
  - a request with the archive's `version` as `have` answers `unchanged`;
  - `orca plugin logs local.openspec-logbook` shows no new error.

  Checked at 06:46 UTC: the archive (23 changes) and the timing answer equal the baseline but for `version`, and `have` with the version answers `unchanged`. The active list differs only in this change, which ticked 3 tasks since the baseline; its counts and `lastModified` match `openspec list --json`. The log has three worker crashes from 06:44:21 to 06:44:24 ("`await` can only be used inside an `async` function"): Orca reloaded an intermediate save of task 2.1, in which one `await readFolders(…)` was left in a function made synchronous, and the next command fixed it. Nothing since.
- [x] 2.4 In `CLAUDE.md`'s Data note, say that the reader's file calls are synchronous, and that it reads the three parsed files only where the walk listed them. Verify each statement against `scan.ts`. Also check that every `src/` path the file names exists:

  ```bash
  grep -oE 'src/[^` )]+' CLAUDE.md | sort -u | while read -r p; do test -e "$p" || echo "missing: $p"; done
  ```

  It should print nothing.

## 3. Integration checks

- [x] 3.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate read-changes-synchronously --strict`. Verify that each exits 0 and that the test count is the baseline plus the new test. 398 tests: the baseline's 397 and the new one.
- [x] 3.2 Measure again as task 1.1 did, on Node and on Orca's runtime, and add both tables, before and after, to `design.md` under "How the result is checked". Verify against the proposal's expectations: under 6 ms of CPU on Node with the memory, and under 9 ms of the worker's CPU per `openspec.archive` request on Orca's runtime. Where a number misses, add what the time now goes to, as `skip-unchanged-reads` did. Both met: 5.4 to 5.6 ms on Node, from 11.4; on Orca 6.4 to 6.6 ms whole and 6.9 to 7.5 ms `unchanged`, from 18.1 to 19.3 and 13.0 to 13.2. `design.md` has the tables, the clock time that rose on Node, and one thing not explained.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill. It has no spec deltas, so no spec changes.
- Trusting folder times to skip the walk stays open. It needs a worktree with a larger archive to measure on.
