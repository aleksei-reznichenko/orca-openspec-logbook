# Design

## Context

- The hook (`claude-plugin/hooks/openspec-timing.mjs`) learns of an archive after a tool call or at a turn's end: `scan()` finds a change gone from `openspec/changes/` and a folder for it in the archive. It writes the `archived` line there, then makes `archive/<folder>` the worktree's current change, the one that events without a change of their own go to.
- That lasts until a prompt is sent or another change is worked on. Until then three kinds of line can follow `archived`: the turn's own stop, the lines of a turn whose prompt was sent before the archive, and the stop of another session in the worktree.
- A line counts what its session spent since its previous one, from a cursor in `state.json` that outlives the turn. Only a turn that left no line drops its cursor.
- A phase that starts while no change is current waits in `pending.jsonl`, and all the session's later events with it, until a change is worked on.
- The archive skills move the folder with a plain `mv`. All 17 such calls found in this repository's sessions moved it without staging or committing anything, so `archived` is written before the commit.
- Nothing needs a line after `archived`. A change's archive time is the start of its archive phase, and the log of `package-timing-hook`, which ends at its archive already, reads as it should in `pnpm run timing`.
- Other projects run an installed copy of `claude-plugin/` alone, so the hook can't import from `src/`.
- Tried on a scratch copy of the hook, in throwaway Git repositories:
  - 27 cases, among them every scenario of the delta. The hook as it is differs from what is wanted in 25 of them. With the decisions below all 27 come out as expected: 26 as wanted, and a merge that stops on a conflict as under Risks.
  - The 72 hook tests pass, once the one that expects a stop after `archived` no longer does.
  - Asking Git takes about 14 ms here.

## Goals / Non-Goals

**Goals:**
- A log that is committed with its archive stays as it was committed.
- What the archive itself took stays in the change's log: its phase, and its time and tokens up to the `archived` line.

**Non-Goals:**
- No change for active changes: a turn that commits still logs its stop after the commit. The change's next commit takes it, at the latest the one of its archive.
- No change to how other events find their change. They go to the one worked on last in the worktree, and so does an archive phase that names none while there is one.
- No clean-up of the logs that have lines after their archive.

## Decisions

### `archived` ends the log

Once the current change is archived, `scan()` leaves the worktree without one, so a queued prompt's turn and another session's stop find no log. Two things follow from that:

- **The rest of the turn.** A turn whose last line is that `archived` gets no stop, not even in `pending.jsonl`, where a session that explored the next idea would otherwise put it. A turn that archives a change on the way, while it works on another, still has that other one as the current change: its stop goes there, as before. Whenever no log takes a turn's stop, the session's cursor goes. Without that, the commit would count on the first line of the next change that the session works on.
- **A phase found late.** A typed command can reach `UserPromptSubmit` already expanded. The hook then finds its phase in the transcript, so far at the turn's stop. That is too late for a closed log, so it looks before it writes `archived`.

A state file of the version before can hold an archived change as the current one. Every run clears that first, where so far only a prompt's did.

*Alternatives:*
- Writing the stop before the commit: the hook can't tell that a turn is about to end.
- Keeping what follows in `openspec/.local/timing/`: the panel and the report would read two places, and a clone would have only one of them.
- Amending the commit from the `Stop` hook: a logger must not rewrite the person's commits, least of all pushed ones.
- Telling people to commit in the next turn: a queued prompt or another session still gets in between.

### Git says whether an archive is committed

Before it writes `archived`, the hook asks `git cat-file -e HEAD:./<folder>` in `openspec/changes/archive/`. If the last commit has the folder, the hook writes nothing. Any other outcome counts as not committed: no Git, no repository, no commit yet, an ignored folder, or no answer within a second.

This reads the commit and not the index, so it takes no lock and no setting of the project's changes what it says. It runs only when a change has gone to the archive.

*Alternatives:*
- Looking for an `archived` line at the log's end: needs no Git, but misses an archive made by hand or without the hook, and one committed by the same command.
- `git status`: an ignored folder reads as clean as a committed one, so it takes a second question, and the project's settings change its answer.
- Leaving these cases as they are: rare in this repository, but a team pulls each other's archives all the time, and `git pull --rebase` refuses to start while a file is modified.

### An archive phase waits in its turn

`pending.jsonl` is for a change that doesn't exist yet. The change of an archive does, so an archive phase that starts without a current change is kept with its turn in `state.json` instead. It is written ahead of the turn's `archived` line, and goes with the turn if none comes. Where the turn edits the change first, the phase follows that edit's line in the file: the panel and the report sort a log's lines by time, so it still reads as the start of the archive.

The first decision needs this: after the first of two archives in one turn no change is current, so the second one's phase would wait in `pending.jsonl`, and with it every later turn of the session, until all of it lands in the next change's log.

*Alternatives:*
- Moving the waiting events into the archived change's log, as an active change's gets them: that also takes the explore time of an idea that still waits for its change.
- Writing the phase ahead of the turn's next line in any change's log: a turn that edits one change and then archives another would log it to the first.

### Names are matched whole

`archive` is never the change that a command names. An archived folder belongs to a change when its name after the date is the change's name, not when it only ends the same. A change whose own name starts with a date keeps that name in the archive, as the CLI adds no second date, so a folder with the change's whole name is its own too. So far the hook didn't find such an archive.

## Risks / Trade-offs

- [What a turn does after the archive no longer counts, such as the commit and the summary] → In the 22 logs of this repository, 10 seconds in the median, 80 at most, and 0.65% of all the time.
- [One command that archives and commits leaves the archive phase without its time, as nothing follows the phase's line] → None of the 17 calls did that, and the alternative is a modified file.
- [A command that archives and stages, as `git mv` does, with the commit in a later command that stages nothing more: `archived` comes after the staging and stays out of that commit] → None of the 17 calls staged anything, and a logger has no business in the person's index. The next commit that stages everything takes the line along.
- [A merge that stops on a conflict elsewhere can bring an archive that isn't committed yet, so the hook logs it a second time] → As today, and the merge's own commit takes the line along.
- [A change moved back from a committed archive and archived again on the same day, with no commit in between: the last commit still has a folder of that name, so the second `archived` isn't written] → Its log still has all other lines of that work.
- [The hook runs another program for the first time] → Only after an archive, for a second at most, and any failure leaves it logging as before.
- [In this repository the hook is live while it is edited] → Each task makes its change to the hook in one edit, and the last one checks `errors.log`.

## Migration Plan

1. Merge, with a patch changeset. The next release brings it to the plugin.
2. Nothing to convert: the first run clears an archived current change from the state, and logs already written stay as they are.

To roll back, revert the change. The version before reads the same state and the same logs.
