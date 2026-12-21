# Tasks

## 1. One parse per log

- [x] 1.1 Save a baseline before any code changes. The live requests need the development plugin loaded from this worktree and this worktree focused in Orca: check that `orca plugin dev request . openspec.mode --json` answers, and if it reports `plugin_not_found` or `approval_required`, tell the person what loading grants and load only once they agree. Then:
  - save the answers of `orca plugin dev request . openspec.archive --json` and `orca plugin dev request . openspec.changes --json` to `.orca/baseline/`;
  - save the output of `pnpm run timing` there too;
  - run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check` and `pnpm run validate`.

  Verify that the three files exist and each command exits 0, and write the number of tests `pnpm test` reports at the end of this line, as the baseline count later tasks compare with. Baseline: 363 tests. The report is saved whole (`timing.txt`) and for the archived changes alone (`timing-archive.txt`, from `pnpm run timing archive/`), as this change's own log grows while it is applied.
- [x] 1.2 In `src/shared/openspec/timing.ts`, have `busyTime()`, `logCost()`, `taskTimes()`, `taskCosts()` and `archiveTime()` take a log's parsed events, and have `readChange()` in `src/openspec-reader/scan.ts` parse the log once and pass the events to all five (design: "A log's summaries take its parsed events"). In `timing.test.ts`, wrap each log in `readTimingLog()` and change no assertion. Bring the comments that describe the five up to date.

  Verify:
  - `pnpm run typecheck` and `pnpm run lint` pass, and `pnpm test` passes with the baseline count;
  - `grep -n "readTimingLog(" src/openspec-reader/scan.ts` finds two calls, one in `readChange()` and one in `readTiming()`;
  - `pnpm run timing archive/` prints exactly the saved output (`diff`), and so does `pnpm run timing` from its first archived change on.

## 2. The worker remembers what it read

- [x] 2.1 Give the reader a memory (design: "The worker remembers each change by what it read, not by when it was written"): `readChanges()` and `readArchive()` take one, `readChange()` returns the remembered `Change` when the three texts, the sorted file list and the last-modified time are the same, each read of a list builds that list's next memory, and `readArchive()` remembers each change's weight. Export the memory's type from `src/openspec-reader/index.ts`.

  Verify with new tests in `src/openspec-reader/scan.test.ts`:
  - a second read with the same memory returns the same objects, for active and for archived changes;
  - a tick that keeps `tasks.md`'s size shows in the next read, with the file's time set back with `utimes` to what it was;
  - a line added to the log changes the busy time, and a file added or removed changes the artifacts;
  - a change whose newest file only got a later time is read with the new `lastModified`;
  - a change that went away is no longer in the memory, nor is an archived change past the newest 100;
  - every existing test passes as it is, as none passes a memory.

  `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 2.2 In `src/shared/openspec/protocol.ts` and `src/worker.ts`, add the input of `openspec.changes` and `openspec.archive`, the `version` of their `changes` answers and the `unchanged` answer, and have the worker keep the memories and the last lists of the four worktrees read last (design: "A version names a list, and a request that holds it is answered "unchanged"", "Refresh reads past the memory").

  Verify with new tests in `src/worker.test.ts`:
  - an answer carries a version, and a second read of folders that didn't change carries the same one;
  - a request whose `have` is that version is answered `unchanged`, for each of the two requests, and one with the other list's version, or any other text, is answered in full;
  - after a tick, a request with the old version gets the whole list and a new version;
  - a request with `fresh` is answered in full with a new version though nothing changed;
  - `no-worktree`, `no-openspec` and `remote` carry no version and are never `unchanged`;
  - an input that isn't an object, or whose `have` isn't text, reads as no input;
  - once four other worktrees were read, the first one's old version no longer answers `unchanged`.

  The two tests that compare a whole answer take `version` out first. `pnpm run typecheck`, `pnpm run lint` and `pnpm test` pass.
- [x] 2.3 Check the worker on Orca's own runtime, which the tests don't use. Run the requests in one command that saves nothing in the plugin's folder: Orca loads the plugin again on every save there, with a new worker that remembers nothing, and the timing hook saves a line in this change's log after a tool call that wrote an artifact or ticked a task. Verify:
  - `orca plugin dev request . openspec.archive --json` gives the saved baseline answer, but for its `version` (`diff` after taking the field out);
  - the same request with `--data '{"have":"<that version>"}'` answers `{ "kind": "unchanged" }`, and with `--data '{"fresh":true}'` the whole list with another version;
  - `orca plugin dev request . openspec.changes --json` gives the names and task counts `openspec list --json` reports;
  - `orca plugin logs local.openspec-tracker` shows no error.

  Checked on this worktree and on `readme`, each against its own saved answer. The log's two error lines are from 17:22 and 18:35 UTC on 2026-12-20, before this change's first edit; it has none since.
- [x] 2.4 In `CLAUDE.md`'s Data note, say what the worker remembers, what a list's version is, when it answers `unchanged`, and what `fresh` does. Verify each statement against `src/worker.ts` and `src/openspec-reader/scan.ts`, and that every `src/` path the file names exists; this is the path check later tasks reuse:

  ```bash
  grep -oE 'src/[^` )]+' CLAUDE.md | sort -u | while read -r p; do test -e "$p" || echo "missing: $p"; done
  ```

  It should print nothing.

## 3. The panel sets nothing when a read learns nothing

- [x] 3.1 In `src/entities/change/data.ts`, take `reading` and `finished` out of `worktreeData` into plain variables that `dropReads()` clears, and have the heartbeat in `src/app/setup.ts` read them through a function (design: "The panel sets nothing when a read learns nothing"). Add a test helper that mounts the panel with its default export wrapped to count its draws (design: "How the result is checked"): in the test file that first needs it, and in `src/testing/` once a second one does.

  Verify:
  - a new test counts no draw between the heartbeat that starts a read and its answer, which the test holds back;
  - `pnpm test` passes with every existing assertion as it is, the heartbeat's tests among them;
  - `pnpm run typecheck` and `pnpm run lint` pass.
- [x] 3.2 Have `readWorktree()` and `readArchived()` send the version they hold as `have`, and set nothing on `unchanged`, on an answer of the kind already held that isn't `changes`, and on a failed read whose message already shows, while still clearing an error and forgetting the choices about changes gone (design: same decision).

  Verify with new tests, over a mock worker that gives versions:
  - the second request for each list carries the version of the answer held, and the first after a focus change or a data switch carries none;
  - over reads answered `unchanged`, the rows stay, nothing is drawn, and the next read comes five heartbeats after each;
  - the warning of a failed read goes on `unchanged`, and a second failed read with the same message draws nothing;
  - `no-openspec` answered twice draws once;
  - the choices about a change that went away while its page showed are forgotten by the first `unchanged` read after the page closes;
  - an answer without a version lands every time, as the existing tests' answers do.
- [x] 3.3 Have the Refresh button's read send `fresh` and no `have`, for the archive too while the Archived tab shows, and no other read (design: "Refresh reads past the memory"). Verify with tests: a press on Refresh asks with `{ fresh: true }` for each list it reads, and the reads of the heartbeat, of a tab's press and of a focus change never send `fresh`.
- [x] 3.4 Add the atom that holds the local day: `setup` sets it, the heartbeat sets it again when the day differs, and `Panel()` reads it (design: "The day's change draws the panel again"). Verify with a test in a file that pins the time zone (`pinTimeZone()`), with Node's fake `Date` and `setInterval`: a change without a log reads "~3d", the worker answers `unchanged` from then on, and once the clock passes midnight and a heartbeat runs, the row reads "~4d" and the panel drew once.
- [x] 3.5 In `CLAUDE.md`'s Reading note, say that a read names the list it holds, what the panel does on `unchanged`, where `reading` and `finished` are kept, that Refresh asks afresh, and that the day's change draws the panel. Verify each statement against `src/entities/change/data.ts` and `src/app/setup.ts`, and with the path check of task 2.4.

## 4. Integration checks

- [x] 4.1 Run `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate` and `openspec validate skip-unchanged-reads --strict`. Verify that each exits 0, that the test count is the baseline plus the tests this change added, and that nothing reports a refused layout or a dropped prop.

  Checked on 2026-12-20 at 23:20, after the last change to the code: 389 tests, the baseline's 363 and the 26 this change adds (8 in `scan.test.ts`, 8 in `worker.test.ts`, 9 in `panel.test.tsx`, 1 in the new `setup.test.ts`). Strict validation exited 1 then, for one finding: `pin: true` in `.openspec.yaml`, the pin of another OpenSpec plugin's board, which it reports as an unknown key. The person chose to take the line out, and it exits 0. Run again after midnight, `pnpm test` fails one test of `src/pages/active-change/page.test.tsx`, a file this change leaves alone, and the code before this change fails it the same way: the test takes a change's `created` from the UTC day and its last-modified time from the local one, so from 00:00 to 02:00 here its span reads "~4d" where "~3d" is expected. Under `TZ=UTC`, `src/entities/change/samples.test.ts` fails in those hours for the same reason.
- [x] 4.2 Check live that a change still shows within 5 seconds, with the worktree's active changes showing. Two things would spoil the check: Orca loads the plugin again on every save in its folder, which reads in place of the heartbeat, and after each tool call the timing hook logs what it finds written or ticked in every change folder but the archive, a throwaway one too. So use a throwaway change the reload leaves out, `openspec/changes/node_modules/`, holding a `tasks.md` with two tasks, and create it, tick a task and remove it in one command, so that no tool call ends while it is there, with an `orca plugin shot local.openspec-tracker` 6 seconds after each step. Verify:
  - the first shot shows the throwaway change, the second counts its ticked task, and the third no longer shows it;
  - `devChangeCount` in `orca plugin list --json` is the same before and after, so no reload did the reading;
  - `git status` shows nothing of the folder, and no `timing.jsonl` got a line for it.

  If the reload doesn't leave `node_modules` out in this Orca, run the same steps on a throwaway change in another worktree, focused for the check: tell the person first that their view will move, and put it back.

  Checked on 2026-12-20 at 23:55, with Orca's window in front and the panel open in its sidebar (`orca plugin open`). The shot half a second after each step still shows the state before it, and the one 6 seconds after it shows the new change, then its ticked task counted (1/2), then the list without it. `devChangeCount` stayed at 147, the logs kept their 918 lines, and `git status` showed nothing of the folder. Two runs before it showed a step only later: in one the panel wasn't open in the sidebar, in the other another app had come in front of Orca. A panel nobody can see reads nothing, as before this change, and a shot wakes it for the moment of the capture alone.

  Ticked late: 4.2's check passed at 23:55, but the task was ticked at 00:10 on 2026-12-21, after 4.3's measurements and after 4.1's checks ran again, against `CLAUDE.md`'s rule to tick a task as soon as its checks pass. So `pnpm run timing` counts the work on 4.2 and 4.3 before then, the live checks, the scripts written for them and the measurements, toward 4.1, which shows 39m, and gives 4.2 12s and 4.3 1m 24s.
- [x] 4.3 Measure a read that finds nothing new, as the design's "Context" describes, with the panel visible on the Archived tab of this worktree's changes: ask the person to leave it there for three minutes. Take the CPU time of the worker and of the panel's process twice, two minutes apart, in one command that first waits 15 seconds: ticking the task before it makes the timing hook write a line in this change's log, a save that loads the plugin again, and no tool call may write an artifact or tick a task meanwhile. Also time 80 runs of `orca plugin dev request . openspec.archive`, with and without the current version as `have`.

  Verify that a read costs the worker under 10 ms and the panel's process under 8 ms, and add the numbers to `design.md` under "How the result is checked". If either is higher, add what it is spent on, from the per-request numbers, in the same place.

  Measured around midnight after 2026-12-20, over 20 rounds of the heartbeat: the panel's process 2.4 ms a read, from about 30, and the worker about 18 ms, from 22 to 25, which is over the 10 ms expected. `design.md` has the numbers, what the worker's are spent on (the walk and the reads, about 360 file-system calls a read of the archive) and why the expectation was off. The CPU times were read twice a second for the two minutes, not only at their ends, so that the reads could be counted: the person pressed in the panel meanwhile, and a first run lost its tab to such a press.

## Workflow follow-up

- Archive the change with the `openspec-archive-change` skill. It has no spec deltas, so no spec changes.
- Watching the files and telling the panel at once would be a change of its own. It first needs a check that `fs.watch` works on Orca's runtime, and it changes `panel-data`'s "Keeping the worktree's changes current" and "Keeping the Archived tab current".
- The `openspec.mode` request every 5 seconds, and the two host calls each request makes to find the worktree's folder, stay as they are.
