# Design

## Context

- The hook (`.claude/hooks/openspec-timing.mjs`) runs as its own Node process on `UserPromptSubmit`, `PreToolUse` (Skill), `PostToolUse` (Write, Edit, MultiEdit, NotebookEdit, Bash) and `Stop`. It appends events stamped with its own clock and keeps its state in `.orca/openspec-timing/state.json`. It never blocks Claude: it prints nothing and logs its own errors to `errors.log`.
- Readers work the time out from those events. `busyIntervals()` (`src/shared/openspec/timing.ts`) runs a turn from a prompt to its session's last event before the next prompt and merges turns that overlap. The worker's `busyTime()` and `npm run timing` both use it. So does `taskTimes()`, which main gained while this change was applied (show-spent-times): it gives each ticked task its stretch of those turns, and the panel shows it at the end of the task's row. `timing.ts` is erasable TypeScript that imports nothing, as Node runs the report by stripping its types.
- Claude Code's transcript of a session, named by `transcript_path` in every hook's input, holds what the log lacks:
  - each request as `assistant` entries with `message.model`, an `effort` and `message.usage` (input, output, cache-read and cache-write tokens);
  - an `origin` on each input that starts a turn;
  - a `permissionDecision` on each tool result, whose `source` is `config` or `user_temporary`;
  - from Claude Code 2.1.350, a `call-started` entry when a call starts to run: not for every call, but for each one the person approved in the sessions on 2.1.352 and later.
- Claude Code writes an answer's entries only once the answer is complete, and a `call-started` as the call starts. So a call's start can come before its request in the file (2,339 of 2,453 starts do), and a hook that a call runs can find none of that call's request written yet.
- No hook's input carries tokens or cost. The transcript's format is Claude Code's own and changes between versions. Transcripts are kept 30 days; this project's are 8 MB at the median and 63 MB at most.
- Measured on the six archived logs and this project's 27 session transcripts:
  - Counting each line by the clock, as the time since its session's previous line, gives today's busy time exactly for all six logs.
  - The 2,204 calls the settings approved started a median 0.07 s after their request. Of the 91 the person decided, 74 waited from 2 s to 54 minutes and the other 17 started within 2 s. The 27 questions put to the person took 2.5 s to 4 minutes.
  - A tool result is written after its `PostToolUse` hooks have run: on all 117 task, artifact and archive lines, the result's entry is stamped 3 to 30 ms after the hook's clock.
  - A request written as several entries repeats one usage: 501 such requests in three sessions, none with differing counts.
  - Claude Code's own cost of a session (`cost-state`, written when the session ends) is its token totals times five rates per model: exact in 24 of 24 sessions for Opus 5.5. The requests a transcript records add up to 95 to 98% of that total.
- Probed in this change's own session while applying, with commands that looked for their own request in the transcript as they ran:
  - With two calls in one answer, the first call ran for 30 s. None of the request's entries were written until the second call's block was complete, 12 s in.
  - With one call, the request was written by 64 ms after the call started, which is 142 ms after its block was complete. The probe couldn't look sooner. A hook's own clock starts about 90 ms after Claude Code runs it, so that is a close race.

## Goals / Non-Goals

**Goals:**
- A line says what its session spent, so no reader works out time or usage from the gaps between events.
- One rule for both readers, under which the logs written so far read as they do today.
- Exactness depends on the transcript, and the log doesn't: when the hook can't trust a transcript, it writes the line as it does today.
- The hook stays fast: it reads what the transcript gained, not the whole transcript.

**Non-Goals:**
- No tokens or cost in the panel. The worker sends the busy time alone.
- No time outside a change's phases: the turns before its first OpenSpec phase and after its archive stay out, as today.
- No subagents' requests. They are in files of their own: a subagent's time inside a turn is counted, its tokens aren't.
- No live state of the agent, and no full session id in `s`. Both belong to a change that joins a change to its agent through Orca.
- No OpenTelemetry.

## Decisions

### A line carries what its session spent since its previous line

```
{"t":"2026-12-19T09:55:45.313Z","s":"f07432e3","e":"task","id":"2.3","done":true,"ms":136097,
 "use":[{"model":"claude-opus-5-5","effort":"high","req":14,"in":28,"out":12976,"think":3510,"read":2537417,"w1h":21293}]}
```

- `ms` is the session's working time since its previous line, in whole milliseconds. `0` is a count. A line without `ms` is one the hook couldn't count (see "When the hook can't tell").
- `use` has one row for each model and effort the session's requests used in that time: `req` requests, `in` input tokens, `out` output tokens, `think` the thinking tokens among them, `read` cache-read tokens, and `w5m` and `w1h` tokens written to the 5-minute and the 1-hour cache. `fast: true` marks requests made in fast mode. Counts of zero and an empty `use` are left out.
- Every kind of token is kept, as output alone says little about cost: in show-full-task-text, cache reads were 56% of the cost and output 22%.
- The line stores no cost (see "The report works out cost when it runs").
- Lines that wait in `pending.jsonl` carry their amounts along.

*Alternatives:* amounts on `stop` lines only, which the readers would split by time (keeps today's guess at which task a minute belongs to); a second file for usage (two files to commit and to move on archive); a `wait` event for each wait (readers would still subtract).

### The hook reads the amounts from the session's transcript

The hook knows where a task or a phase ends, and its input names the transcript. So it reads the amounts when it writes a line. The reading lives in a new `.claude/hooks/openspec-transcript.mjs`, which `scripts/openspec-timing-rebuild.mjs` shares and `npm run test:hooks` tests.

*Alternatives:* Claude Code's OpenTelemetry export (needs a collector running, and its numbers have no task boundaries); Orca's `agent.listSessions` (one token total per session, for a worker that would have to keep running); the `cost-state` entry (exact, but written only when a session ends); the status line's JSON (a running cost total, outside any hook).

### What counts as working time

The module walks the main conversation's `user` and `assistant` entries (never `isSidechain`) in the file's order:

```
an entry that starts a turn: a user entry with an origin,  -> nothing: the gap before it is idle
  not a tool result and not isMeta
a local command (`/model`, `/clear`), a `!` shell command  -> nothing, for the same reason
  or their output, and an answer Claude Code wrote
  itself (`<synthetic>`)
a meta entry or a compact summary                          -> passed over: it counts nothing, and the
                                                              entry after it counts from the one before
any other entry: an answer, a tool result, an interrupt    -> the time since the entry before it
a wait for the person inside that time                     -> left out
```

The middle two rows come from the transcripts, which the first draft of this rule didn't fit (found while applying, before any code read a transcript):

- A local command is written as a meta entry (its caveat), the command and its output, none with an origin. Counted as "any other entry", the first of them would take the idle time before it for work. A `!` shell command is written the same way, and one began a turn 18 minutes after the turn before it ended.
- Claude Code before 2.1.352 wrote "No response requested." itself when the next prompt followed an interrupt, up to 6 minutes later.
- None of the 40 compact summaries here is stamped within 5 s of the entry before it. 22 are stamped 1.5 to 28 minutes earlier than that entry, and one was written 55 minutes into an idle gap of this change's own session. Passed over, a summary leaves the time it took to the entry after it.

A wait belongs to a call the person decided: its result's `permissionDecision.source` starts with `user`. It runs from the request's entry to the call's `call-started`. For a question to the person (`AskUserQuestion`, `ExitPlanMode`), it runs to the result. A call the person approved that has no recorded start counts no wait, as Claude Code before 2.1.350 wrote none. A start that comes before its request in the file is kept for that request: 29 of the calls the person approved here are written that way.

Entries bound the time, not the hook's clock: at a stop, the turn ends at its last entry, not 0.1 s later when the hook starts.

*Alternative:* take any long gap before a call for a wait. Rejected: a slow hook, or a call queued behind another, leaves the same gap.

### What counts as usage

Each request counts once, by `message.id`, at its first entry: `input_tokens`, `output_tokens`, `output_tokens_details.thinking_tokens`, `cache_read_input_tokens`, and `cache_creation`'s `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`, under `message.model`, the entry's `effort` and `usage.speed`. An entry without usage, such as the synthetic one Claude Code writes for an error, is passed over.

### A line counts up to the request whose calls are unanswered

Most lines are written on `PostToolUse`, when the transcript doesn't hold the call's result yet, and the result is what says who approved the call. So such a line counts up to the request that made the call, its tokens included. The call's own wait and run go on the session's next line, by when the result is written.

That request may not be written yet either, as when its answer goes on to make another call (see Context). The answer is then still being made, which is work. So the line counts on to the hook's own clock, from its turn's start at the earliest, and the cursor keeps that instant: the entries written later count no time before it. The request's tokens go on the line that first reads them.

*Alternative:* count up to the hook's clock on every line and correct the next one. Rejected: once the request is written, the time up to the clock holds the call's wait for the person, and the correction could be larger than what the next line counts.

*Alternative:* count only what is written. Rejected: of two artifacts that one answer writes, the first would show no time and the second the time of both.

### The hook keeps a cursor for each session

`state.spent[session]` holds `{ offset, at }`: the byte of the transcript to read on from, and the instant counted up to. While calls are unanswered there, it also holds them as `calls`, each with its request's time, its tool and its start, so the next read can tell a call's wait without reading its request again. It holds the request counted last as `id`, whose entries may go on in the next read, and, while the clock has counted further than the entries, that instant as `ahead`. Parsing the newest 512 KB of a 63 MB transcript takes 2.5 ms; reading and parsing all of it takes 215 ms.

- For a turn's first line, a session without a cursor starts one at the turn's start. The hook notes the transcript's size on `UserPromptSubmit`, when the prompt is sent, so it needn't search for that start. A queued prompt's turn starts further on in the file: the entries before its start are passed over.
- A line at the instant its cursor has counted up to, as a turn's prompt and the phase it starts are on a new cursor, counts nothing, and nothing is read for it. A new session has no transcript yet when its first prompt's hook runs: Claude Code created the file 17 ms after that hook's clock.
- A line counts entries up to its own `t`. So a prompt written late, with its turn's first kept event, counts what came before the turn, and the event counts the rest.
- The cursor outlives its turn. The end of an interrupted turn that got no stop, as where no `Interrupt` hook ran, lands on the session's next line: the next turn's prompt.
- A turn of the session that ends, or is replaced by the next one, with no line written drops the cursor. That is what happens after an archive, so the next change doesn't inherit the work in between.
- A turn the hook didn't see start gets no `stop`. At its `Stop` or `Interrupt` the cursor moves to the transcript's end, so what the turn did after its last line is counted on no line: the session's next line is a later turn's prompt, maybe in another change's log. The lines the turn wrote keep their amounts.
- A cursor older than 30 days is dropped: its transcript is gone.
- The hook saves its state, the cursors with it, before it appends a run's lines. A run that fails before that writes none of them, so the next run counts their time once. One that fails after it loses lines, which beats lines that count twice.

### When the hook can't tell, the line carries no amounts

The hook writes a line as it does today, without `ms` or `use`, when:

- the transcript is missing, can't be read, or is shorter than the cursor says;
- an input in it has none of the marks the walk knows (a turn's start, a tool result, a meta entry, a compact summary, an interrupt, a local command), which means the format has changed. Before 2.1.352, Claude Code gave most typed prompts no origin, so its transcripts read this way;
- at a `Stop`, the transcript's newest entry is more than 5 s older than the hook's clock (at 57 logged stops it was 0.09 to 0.2 s older). An interrupt isn't checked this way: a turn is often interrupted long after its last entry;
- the session has no cursor and its turn is already logged, as on the first line this hook writes in a turn the old one began;
- the run didn't get the hook's lock within 2 s, after which it runs without it: another run may be reading the same cursor, and the two would count the same stretch.

It logs the reason to `errors.log` once per turn and counts on from the transcript's end. The other lines the hook writes in that run carry no amounts either, as what they would count was passed by. Readers count such a line by the clock, so the worst case is today's number.

Before it reads at a `Stop`, the hook waits until the transcript ends in an answer, for 1 s at most: Claude Code writes the turn's last answer a moment after it is complete, which can be after the Stop hooks start. At an `Interrupt` it waits the same way for the interrupt's mark, the input "[Request interrupted by user]", which Claude Code writes last, after the answer it cut short. The hook reads its clock first, so the wait doesn't move the line's time.

### Readers add up lines

`timing.ts` gives each event its working time: `ms` when the line records it, and by the clock otherwise, as panel-data's "A line that records no working time" says. `busyTime()` sums them. `busyIntervals()` goes, and the merging of turns that overlap goes with it: two sessions' tokens add up, so their time does too. No archived log has sessions that overlap; this change's own log does (see Risks). `readTimingLog()` keeps a line's `ms` and `use` only when they are well formed: a number that isn't negative, and rows that name a model.

The report takes the lines in time order. A phase gets the lines after its phase line, up to and including the next phase line, since a line counts what came before it. An item, an artifact or a task, gets the lines since the previous item, itself included. So the end of an interrupted turn goes to the item finished next. Wall time stays as it is.

`itemEnds()` in `timing.ts` holds that split into items: for each line, the line that ends its item, and none for a phase's own line or for the lines after a phase's last item. The report takes its items from it, and so does `taskTimes()`, which gives the worker each ticked task's busy time: the working time of its item's lines. So the panel and the report can't split a log differently, and a task's time follows the lines as the change's does:

- It leaves out the person's waits and counts every session's lines. Main's `taskTimes()` cut the task's stretch of the clock out of the merged turns.
- A line counts where it is written. A line of another session that follows a tick carries what its session spent since that session's previous line, some of it from before the tick, and all of it goes to the next item.
- For a log whose lines record no amounts and whose sessions don't overlap, both give the same times: main's test of the split passes unchanged.

`archiveTime()`, also main's, reads when lines were written, not what they record, and stays as it is.

The report also says how many lines of a log it counted by the clock, so a hook that has stopped trusting its transcripts shows.

### The report works out cost when it runs

A new `scripts/openspec-rates.mjs` holds dollars per million tokens for each model: `in`, `out`, `read`, `w5m` and `w1h`. A row is added only once a finished session's own total confirms it. Today that is Opus 5.5: 4, 20, 0.20, 5 and 8, and Fable 5.2: 8, 40, 0.20, 10 and 16, each exact in every finished session here that used the model (60 and 3). A change with a request the table can't price, for its model or for fast mode, shows its tokens and no cost, and so does each phase and item with such a request.

The cost prints with "~". It is the API's price for the tokens: 2 to 5% under Claude Code's own total, and not a bill on a subscription.

```
archive/2026-12-19-show-full-task-text
  1 session · busy 22m · 2026-12-19 10:39 → 11:22 (43m wall)
  claude-opus-5-5 high · 137 requests · 104,019 output tokens (25% thinking) · ~$9.43
  phase                                                    busy      wall      cost
```

*Alternative:* store the cost on the line. Rejected: prices and the table change, and the counts don't.

### `npm run timing:rebuild -- --amounts` fills in the lines that record none

For each line without `ms` whose session's transcript is still under `~/.claude/projects/` (in any folder, found by the id's first 8 characters), it counts the stretch since that session's previous line and rewrites the line with `ms` and `use`. Without `--write` it prints each change's time before and after.

- It cuts the transcript at each line's `t`. Afterwards the whole transcript is there, so it knows who approved each call, and every request is written. A rebuilt line and a line the hook wrote can so split one answer's time differently; their sum is the same.
- A session's first line counts nothing.
- When the session's previous line is in another change's log, the stretch starts no earlier than the line's own turn, so work logged elsewhere isn't counted twice.
- A line whose session has no transcript stays as it is.

The turns the script already rebuilds, marked `"src":"transcript"`, get amounts the same way.

Expected for the six archived logs:

| Change | Busy today | With amounts | Requests | Cost |
|---|---|---|---|---|
| add-tree-guides | 1h 13m | 1h 08m | 223 | ~$26.08 |
| adopt-feature-sliced-layout | 1m 28s | 1m 28s | 10 | ~$0.68 |
| refine-dashboards-and-active-tab | 1h 50m | 2h 34m | 374 | ~$51.24 |
| remember-panel-state | 36m | 35m | 205 | ~$16.22 |
| show-change-time | 22m | 22m | 138 | ~$9.61 |
| show-full-task-text | 22m | 22m | 137 | ~$9.43 |

refine-dashboards-and-active-tab gains 44 minutes the hook didn't log: 39 minutes of three whole turns before one prompt, and 5 minutes before another. Why it logged none of them isn't known; that session was also reworking the hook. add-tree-guides loses 5m 46s of waiting for the person.

The rebase onto main brought two more archived logs, written by the hook as it was before this change, so without amounts. A second run fills them. Run on copies of the two, it found a transcript for each of their 147 lines:

| Change | Busy today | With amounts | Requests | Cost |
|---|---|---|---|---|
| show-spent-times | 59m | 59m | 408 | ~$26.60 |
| sort-archive-by-archive-time | 28m | 28m | 156 | ~$11.46 |

### The hook closes an interrupted turn on `Interrupt`

Claude Code documents an `Interrupt` hook event from 2.1.335: it fires once when an interrupt ends the main conversation's turn. The hook runs on it and writes the turn's `stop`, so the turn's time shows at once. Where it doesn't run, the turn's end lands on the session's next line.

Task 5.2 saw it run in Claude Code 2.1.353, for a turn interrupted while its answer was being made and for one interrupted during a tool call: the `stop` was in the log 0.2 to 0.3 s after the Escape, with the turn's time. Two things showed there:

- Claude Code writes the answer it cut short and the interrupt's mark as its Interrupt hooks start: the file changed 16 ms after the hook's clock. A hook that reads at once finds neither and writes a `stop` that counts nothing, so it waits for the mark (see "When the hook can't tell").
- A request that is interrupted records its input and cache tokens, but of its output only the count its stream began with: 1 to 6 tokens here, where one answer had written over 200 lines. So an interrupted request's cost is a little low.

A turn that the person cancels while it waits for the model is different. It gets no mark, and the transcript nothing of the answer that was being made: it still ends in the input that answer was for, the turn's prompt or a call's result. That is how the hook knows such a turn, once it has waited for the mark in vain. Its `stop` then counts on to the hook's own clock, as a line does whose call's request isn't written, and records no tokens, as the transcript has none for a request that was cancelled. An interrupt whose transcript ends in anything else counts only what is written, and the rest goes on the session's next line, which reads the mark. The review of this change found the case: two `stop` lines of this change's own log, written before the hook counted on, record 0 for turns of 21 s and 58 s.

## Risks / Trade-offs

- [The transcript's format changes] → the checks in "When the hook can't tell" turn a line back into today's, `errors.log` says why, and the report counts the lines it read by the clock.
- [`call-started` isn't written] → the wait before a call the person approved counts as work, as it does today. Questions are still left out.
- [A wait and a running call overlap] → the whole wait is left out, though another call of the same request ran meanwhile.
- [A line's edge] → the call that writes a line lands on the next line. That is tens of milliseconds, unless the person approved the call. The tokens of a request that isn't written when its call's hook runs land on the next line too.
- [The person is asked while an answer is still being made] → a line written meanwhile counts that time as work, which it is. The entries alone would leave the whole wait out. A line that a subagent's call writes while the person is asked counts their wait up to it in the same way: that call's request is in the subagent's own transcript and never in the session's, and the subagent was working then. Claude Code marks such a hook run with an `agent_id`, which the hook doesn't read.
- [An interrupted request's output isn't recorded] → its line has the request and its input, and a cost low by the output made before the interrupt.
- [The cost is an estimate] → it prints with "~". It leaves out fees that aren't tokens, such as web searches, and the higher rate some models charge for long prompts, and a request in fast mode has no price until a session's total confirms one.
- [Sessions at the same time add up] → deliberate, and stated in the spec.
- [A task's time is counted where its lines are written] → with sessions that work at the same time, a line can carry time from before the tick it follows, and that time goes to the next task. No archived log has such sessions. This change's own log has three beside the one that applied it, as a session's turns go to the change worked on last in its worktree: the two that task 5.2 ran for its check, whose 28 s are in that task's time, and one the person ran here while the branch was rebased, whose 66 s fell in the verify phase and on the first artifact of the propose phase after it. No task got another's time.
- [Archived logs are rewritten] → the dry run comes first, `--write` only adds fields to lines, and the diff is reviewed before it is committed.
- [The hook's time] → it reads only what the transcript gained since the cursor, or since the turn's prompt was sent. At a `Stop` it may wait for the last answer, 1 s at most.
- [A run without the lock] → it still saves its state, as it always did, so it can undo what a run that holds the lock saved meanwhile, and a later line then counts a stretch again. Not seen: a run takes about 0.1 s, and `errors.log` now says when one got no lock.
- [A call the person turns down] → its result names no decision, so its wait counts as work, as it does today: 5 s and 10 s for the two such calls in this project's transcripts, and 98 s for one of the two in the other transcripts on this machine. The walk has no rule for such a call, as every decision of the person's that a result names is `accept`: 262 of 262.

## Migration Plan

1. The readers come first. `timing.ts` and the report read lines of both kinds, and every time stays as it is.
2. Then the hook and its settings. From here on, new lines carry amounts.
3. Then the six logs: `--amounts` as a dry run, compared with the table above, then `--write`. The oldest transcript is from 18 December 2026, so this has to happen before about 17 January 2027.
4. After the rebase onto main: `taskTimes()` moves to the lines' times, and `--amounts` runs once more, for the two logs that came with main.

Rollback: revert the hook and the settings. A line with amounts stays readable both ways, as a reader that doesn't know `ms` counts the line by the clock.

## Open Questions

- Whether the panel should show a change's cost. Nothing here depends on the answer.
