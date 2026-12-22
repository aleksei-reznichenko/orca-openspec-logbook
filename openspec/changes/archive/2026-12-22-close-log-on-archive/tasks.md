# Tasks

## 1. End the log with the archive

- [x] 1.1 In one edit of `claude-plugin/hooks/openspec-timing.mjs`, make `archived` the last line of a change's log (design: "`archived` ends the log"). Say so in the header comment, where it describes `archived` and where it says which change a turn's events go to. In `openspec-timing.test.mjs`, have "counts a turn that no change logged on no later line, as after a change's archive" expect no stop after `archived`. Add a test for each scenario of timing-log's "An archived change's log is closed", in a scratch Git repository where it names `git status`, one for a typed command that reaches the hook expanded, and one for a state file whose current change is an archived one. Verify that `pnpm run test:hooks` passes, and that with the hook of `main` in a scratch copy of `claude-plugin/` the new tests fail, all but the one for "The next change in the same session", which guards against the rest of the turn counting on the next change.
- [x] 1.2 In one edit of the hook, keep an archive phase that starts without a current change with its turn (design: "An archive phase waits in its turn"). Add a test for each scenario of "An archive phase waits for no later change", and one for specs synced only after the archive, which leave nothing in `pending.jsonl`. Verify that `pnpm run test:hooks` passes, and that the new tests fail in a scratch copy with the hook as 1.1 left it.
- [x] 1.3 In one edit of the hook, match names whole (design: "Names are matched whole"). Add a test for each scenario of "Names that aren't a change's". Verify that `pnpm run test:hooks` passes, and that the new tests fail in a scratch copy with the hook as 1.2 left it.
- [x] 1.4 Update the documents and add a patch changeset. In `README.md`'s "Time and cost", say that archiving ends the log, so one prompt can archive a change and commit it. In `CLAUDE.md`'s Timing notes, say that `archived` is a log's last line, and that what the turn does after it counts towards the change it goes on to, or none. Verify that `pnpm exec changeset status` shows a patch, and that no sentence in either file still says otherwise.

## 2. Leave committed archives alone

- [x] 2.1 In one edit of the hook, ask Git before writing `archived` (design: "Git says whether an archive is committed"), and say so in the header comment and in `CLAUDE.md`'s Timing notes, with the merge that stops on a conflict as the known limit. Add a test for each scenario of "A committed archive stays as it is", one for an archive in a linked worktree that isn't committed yet, and one without `git` on the `PATH`: those two, and the one for a project whose changes aren't in Git, expect the archive's line. Verify that `pnpm run test:hooks` passes, and that the tests for a pull, for an archive by hand and for one command fail in a scratch copy with the hook as 1.3 left it.

## 3. Check it in use

- [x] 3.1 In a scratch Git project with an OpenSpec change of one task, run a real session with `claude --plugin-dir <repo>/claude-plugin`: one prompt applies the change, and the next archives it and commits in the same turn. Verify that `git status --porcelain --untracked-files=all` prints nothing after that turn, that the change's log ends with the archive's line, and that it holds each turn's prompt, the apply phase and the archive phase once.
- [x] 3.2 Run `pnpm run types`, then side by side `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run check`, `pnpm run validate`, `pnpm run release:check` and `openspec validate close-log-on-archive --strict`. Verify that all pass, and that `openspec/.local/timing/errors.log` holds nothing from this change.

## Workflow follow-up

- Archive this change with `openspec-archive-change` and commit it in the same turn. `git status` should list nothing afterwards.
