# Design

## Context

See proposal.md for why. What shapes the approach:

- The hook (`claude-plugin/hooks/openspec-timing.mjs`) keeps three things once for a whole worktree: `current`, the change that events without one of their own go to; `pending.jsonl`, what waits for a change; and `files`, what its last scan found in the changes' folders. Turns, queued prompts and transcript cursors it already keeps for each session, and each line of a log names its session.
- Every hook event names its session. A `PostToolUse` event also has the call's input, the path of a Write or an Edit or a Bash command, the folder that the session is in after the call, and how long the call ran. The hook's own tests leave the input out. A call that fails gets a `PostToolUseFailure` event in its place, with the same fields.
- `/clear` starts a session with a new id, and a resumed session keeps the one it had, as in all 5 `/clear`s and 12 resumed sessions among this project's transcripts.
- How sessions show which change they work on, in this project's 68 transcripts and 23 logs:
  - Of 582 logged edits, ticks and archives, 555 came from a call that names the change, 247 by the file's path and 308 in a command. The other 27, most of them ticks by a script, came from a session that already worked on that change.
  - Of 86 commands for an existing change (apply, verify, update, sync, archive), 69 named it, and one was cancelled before any answer. After the other 16 the session ran `openspec` with `--change <name>`, 6 seconds later in the median and 87 at most. In 15 of those 16 cases the session already worked on that change.
  - 38 of the 40 sessions that touched OpenSpec wrote to at most one active change.
- Tried in throwaway projects:
  - 37 cases with one or two sessions, among them every scenario of the delta that the hook's tests didn't have. The hook of `main` differs from what is wanted in 27 of them, the new one in none.
  - 168 random runs of three sessions and a person who ticks tasks by hand. The new hook logged each tick of a session once, as that session's, and none of the person's. The runs leave out the limits that "Risks / Trade-offs" lists.
  - 91 random projects of up to six sessions and a person in a Git repository, also with archives, merges that the same command reads, and prompts that wait, that the running turn takes in or that the person takes back. All 2,315 lines of their logs came out as predicted from the spec, with their times. The hook as section 2 of `tasks.md` left it got 3 of 16 of them right. These runs leave out the same limits.
  - Two real sessions that got a prompt while a command of theirs ran, one that the turn took in and one that waited. The logs hold what they should, each line once, and neither session was under way after its last stop.
  - With the calls' input added to their events, the 94 tests of the hook and its transcript reader pass on the hook of `main`. On the new one, one of them failed: it expected the prompt of a side question in the change's log.
- A review of the code then found 15 cases that these runs don't have, and all of them could be reproduced. In 11 the new hook did worse than the one of `main`, in 4 both went wrong. In this project's 19 saved chats, 8 edits were at risk, all from two of the cases: a command that fails after it wrote, and calls of one session that run at the same time. Section 4 of `tasks.md` fixes all 15.
- Tried again after that, in throwaway projects:
  - 264 random projects that also have what the first ones lacked: commands that fail, calls at once, a subagent's calls, edits from a change's folder, loops, a commit and a pull in one command, several prompts that wait next to notices, sessions closed while one waits, interrupts, and a transcript that is written late. All 7,248 lines came out as predicted, with their times. The hook as section 3 left it got none of 40 right. 138 more projects, 6 with each of these situations alone and 6 with none, came out right as well.
  - On the way there, these projects, the docs of Claude Code and the tests on a busy machine showed nine more errors. Section 4 fixes them too.
  - A real session in which a command fails, calls run at the same time, also a subagent's, and two prompts come in while it works. The two logs hold what they should, each line once, with the time that the calls took.
  - A run of the hook takes some 95 ms after a command, 83 of them for Node itself, as on `main`.
- An independent review of that version, which set out to break the hook, found ten more errors, all of them reproduced: in turns that go on to another change, get no stop or archive another change on the way, and where the person edits or merges something between two turns. None of the 116 turns in this project's 19 saved chats goes from one change to another in the middle, so they are rare here. Task 4.10 fixes all ten.
- Tried again after that:
  - 364 random projects that have these situations too, 124 of them with one situation each. All 14,077 lines came out as predicted, with their times. The hook as 4.9 left it got none of 40 right.
  - A real session that ticks a task, archives another change and makes a new one, all in one turn of 38 seconds. The first change's log has the 28 seconds up to the new change, the new one's has the 10 after that, and the archive's line counts nothing.
  - A run takes as long as on `main` still, also with a transcript of 45 MB.

## Goals / Non-Goals

**Goals:**
- Each session's time and tokens count on its own change, or on none.
- Nobody has to do anything for it: the hook goes by what sessions do anyway.

**Non-Goals:**
- No telling apart of topics within one session. What a session does next to its change still counts on that change, until it goes on to another one or archives it.
- No change to how two sessions on one change are read. Their total is right, but `itemEnds()` and `timingBreakdown()` in `src/shared/openspec/timing.ts` read a log as one stream, so a phase or a task can get time of the other session. That is a change to the readers, for later.
- Nothing in the panel that shows a change's chats.
- No clean-up of logs already written.

## Decisions

### A change for each session

`state.json` keeps `changes`, the change that each session works on, by the session's id, in place of `current`. A session gets its change from what it does:

1. A typed `/openspec-<skill>` or a Skill call that names an existing change, as so far, also where the hook finds the command only in the transcript.
2. `openspec new change` in a Bash command that also has the change's name, once the change's folder exists, if no scan has found a file of that change before and Git's last commit doesn't have it (unless the command makes a commit). Options may come before the name, and `npx` may run the CLI. Without these two looks, a search for the words would do as well, also right after a merge.
3. An edit or a tick that the hook logs for it (see "A run logs its own session's edits").
4. Only for a session without a change whose last skill is for an existing one, such as apply, verify or archive: the first `--change <name>` in a Bash command that names an existing change. An archive phase that was held with its turn is written then.

It has none once its change is archived, or once it starts a skill that makes a new change (propose, new-change, ff-change) without naming one that exists. Its lines then wait for the new change, which makes that change's log start with the prompt and the propose phase.

**A turn that goes on to another change** in one of these ways, or that starts a skill for a new one, ends its part on the one so far with a stop at that moment. So the work before that counts there. If the turn did nothing there yet, it writes no stop, and all of its time counts on the other change. In each log that a turn goes on to it starts with a prompt, which counts nothing: without a prompt in its log, a change shows no time in the panel. That prompt is dated where the time of the line after it starts, so the change's wall time holds it too. A line outside any turn, as when another plugin's hook has Claude go on after the stop, puts a prompt first as well if the log has none.

**After an archive** a turn counts the rest of its time on the change that it goes on to, up to its stop, also when no line comes before that stop. If the archive skill took it off a change on which it had done something, it goes back to that one by itself, whichever session makes the archive, and an exploring turn goes back to its idea. With neither, it gets no stop.

**A line on the way** counts nothing, so its time stays with the change that the turn works on, or with its idea. A turn writes one when it does something for another change without going on to it: it archives one without the skill, edits one along with its own in a single command, or edits an older one while its skill has yet to make the new one.

**A turn that got no stop**, as after an API error or in a terminal that was closed, leaves its end to the session's next line, as so far, if that goes to the same change. If not, the hook writes the missing stop first, dated at the turn's last entry in the transcript. Without that, the end of the turn would count on the next one's change.

The fourth rule stops where a look could be taken for work. A session that explores or proposes reads other changes for context, and a session that has a change named its own in all 15 cases.

A session's change doesn't expire, so one resumed after weeks goes on where it was. It also stays the session's while it is only away, as with another branch checked out, and the session goes on there once it is back.

A command that is sent while a turn runs counts from its own turn on. The rest of the running turn stays with the change it was on. What the command's turn starts, the hook reads from the turn's first entry in the transcript. As prompts are sent it notes only the first one, and the running turn may take that in, or the person may take it back and send another. Several can also wait at once, and the notice of a background task can get its turn before them. So once a turn has started, the hook looks in the transcript's queue for prompts that still wait, and as long as there is one, it goes on looking for its turn. It counts what went in and what left, back to the last turn that didn't come from the queue. Nothing waited when that one started: closing a session loses what waits, and the transcript doesn't say so. A headless session gets every prompt through the queue, so if it is closed while one waits and resumed later, it counts as under way for an hour after each stop. The transcript can date a turn a moment after the hook's clock, by 32 ms at most in 38 of this project's turns. So a turn that starts within a second of one that the hook has begun is that same one. Without that, a prompt sent in the first seconds of a turn could have it logged twice, as on `main`.

*Alternatives:*
- The worktree's change for sessions that have none, as a fallback: it is what counts a side question on the change in progress.
- A command with which the person ties a chat to a change: one more thing to remember, for what the sessions show by themselves.
- Leaving it at one worktree per change: it stays the better way to work on two changes, as their code and commits stay apart too, but the hook can't see to it, and a side question needs no second worktree.
- Taking the change from the terminal or from Orca: the plugin logs chats outside Orca too.
- Having the panel take the time of a log without a prompt: that changes the panel's data and its worker for what only the hook writes.
- A stop only where a skill takes the session to another change, as 4.7 had it: the work before an `openspec new change` or an edit then counted on the wrong change.
- A stop and a prompt in the turn's own log around each line on the way, to count an archive's few seconds where they belong: more lines than the time is worth.

### What waits stays with its session

`pending.jsonl` stays one file, as each of its lines names its session. When a session gets a change, only its own lines move into that change's log, and the others stay. Its own stay too when it takes a change only to archive it, as what it explored is for one still to come. That holds for a change it edits in the turn of an archive command without a name too. The command's phase is written once `--change` names a change, whether or not the session has edited it by then, or else with the archive. And they stay when the session, after a skill that makes a change, edits one that was there before, as with a last tick. For that, `state.json` notes the changes that were there as the skill started. The note goes once the session starts a skill for an existing change without naming it. A command or a skill that names a change for anything but an archive takes along what waits, also where the session is on that change already, as after an archive that it put off. For each session that waits, `state.json` keeps the phase it started last, for the fourth rule above, and the time of its last line. Every run drops the lines of sessions whose last one is more than 30 days old, as it drops their cursors: by default, Claude Code doesn't keep a transcript for longer either.

*Alternative:* a file for each session. It saves filtering one small file, and leaves files behind that need cleaning up.

### `/clear` is a clean cut

A session that starts with `/clear` has an id of its own, so with the two decisions above it takes over nothing. That is the person's decision, not a side effect. Claude Code notes at the start of the new transcript which session it came from (`derived-from`, with `"via": "clear"`), so the hook could follow it.

*Alternative:* taking over what the earlier session has waiting. In this project the next session went on with the same idea two times out of three, and that time is now lost to the change unless the earlier session is resumed. The person prefers that to time of another idea on the change.

### A run logs its own session's edits

A scan compares all changes with one baseline, so a run also finds what other sessions, a merge or the person did. So far it logged all of it as its own. Now it first asks whose an edit is:

| The edit, or the archive | What the run does |
|---|---|
| Its call names it: a Write or an Edit the file, a command the change's folder, by its path, by its name where it works in `openspec/changes`, or by running in that folder | Logs it |
| Its command archives the change: it says `archive` and names the change, or it names no change in the archive and the turn is in an archive phase | Logs it |
| It is in the change that the session worked on before the call, or that the call makes, and no other session under way works on that one | Logs it |
| Any other, while another session is under way, or a call of this one may still run | Leaves it: the baseline stays as it was there, so the run of the call that made it finds it |
| Any other, once the session's turn has ended | Takes it into the baseline without a line |

- **Under way** is a session for which the hook ran in the last hour, and not for a stop since. The hour is for sessions that died in the middle of a turn. A stop doesn't count while an agent of the session works on in the background, which Claude Code says with the stop. Nor does it while a prompt of the session still waits: its turn starts right then, and where the hook ran for the prompt as it was sent, it runs again only after that turn's first call. (In headless sessions of Claude Code 2.1.356 it runs as the turn starts, so there every stop counts.) Whether a prompt still waits, the hook reads from the transcript, where Claude Code notes what goes into its queue and what leaves it (`queue-operation`): most prompts leave it for the running turn, at a tool call, and some go back to the input box, to be edited. Without that look, many an idle session would stay under way for an hour.
- **What a run leaves isn't its session's own later**, but for a call that was running by then. A session can make calls at the same time, as a subagent does next to it, and the hook may run for one while another has just made an edit. So for each session, `state.json` keeps the file as that session left it, with the time, and compares each call's edits with what the session had seen when that call began, not with the baseline. When it began follows from how long it ran and how long the hook takes to start, to within some 20 ms. So what a merge changed, and a run left, isn't logged once the session works on that change. While other sessions stay at work, a change that a merge brought is in no baseline, only among what they left. So a run looks in both for changes that were archived since.
- **The run for a prompt** compares too, also when the turn before got no stop, and logs nothing: what it finds is older than the turn's work. So does one before a Skill call, as that may take the session to a change that the person has just edited. What is in the session's own change waits for its next run, and the rest is left, or taken into the baseline, as the table says. So a merge in a terminal isn't logged either, once the session goes on to the change it brought. If the prompt or the skill takes the session off its change, the run compares once more, now with that one among the rest. So a tick by hand there doesn't take the session back when a command reads the file.
- **The session's own change comes first** in a scan, and stays its change when a command edits another one as well, unless the command makes a new one. A Write or an Edit makes only the edit that it names. So when one edits another change, the session goes on there, whatever the person did in its own.
- **A call that takes the session to a change** logs there only what it names. So when a command pulls a change and edits one file of it, the other files aren't logged, neither then nor later.
- **An archive takes the last edits along.** No later run finds them in `openspec/changes/`, so before the archive's line the hook compares the change's files in the archive with the baseline. What Git brought with the same command, as in `git pull && openspec archive …`, doesn't count there either.
- **A file that can't be read** is passed over and stays as the last scan had it. So a run still finds the other edits, and a turn still starts.
- **The bare name doesn't count** in a command, but for one that archives, or one that works in `openspec/changes`, such as `cd openspec/changes && mv add-view add-list`. A branch is often named after its change, so `git merge add-view` would log a colleague's work.
- **What Git brought doesn't count either**, as in `git merge add-view && cat openspec/changes/add-view/proposal.md`. When a command calls Git, or `gh`, which can check a branch out, and makes no commit, a file that is as Git's last commit has it came with one. After a command that commits, it may be the command's own edit. There it counts if the last commit that changed the file was made while the command ran, so not after `git commit … && git pull && cat …`. Git gives that time in whole seconds, so up to 1.5 seconds before counts as well.

*Alternatives:*
- Logging what a call's input says, without a scan: it misses the ticks by scripts that name no change.
- A baseline for each session, in place of the common one: each would still find the edits of the others, and have to tell them apart.
- One note, common to all sessions, of what they left. Tried first: when a third session's run came between an edit and its own hook, the note started over, and a tick that a merge had brought was logged as well.
- Taking a change into the baseline once a session names it: that loses the tick of the very call that names it.
- Going by a file's time: it goes wrong for a change that is moved back from the archive.
- Asking Git about every edit whether it came with a commit, as for archives: a call for each file, and it can't tell an edit by hand. It is asked only where a command calls Git and names the file.
- Passing over commands that only read, such as `cat` and `grep`: that takes a list of them, and an eye for where they write after all.
- Running the hook before each call too, to know which ones run at the same time: every call would wait for one more process.
- Leaving an edit to every later call of the turn: the first look at a file that a merge brought would log it.

## Risks / Trade-offs

- [A session that is about a change but never names or edits it isn't logged, such as a plain code review of it] → Naming the change in an OpenSpec command is enough. In this repository `pnpm run timing:rebuild <change> <session>` adds such turns afterwards.
- [A session's turns before the one in which it first shows its change aren't logged, unless it started an OpenSpec phase, as after a `/clear` in the middle of a change] → The turn that shows it counts from its start, and in this project sessions showed theirs within seconds of a command.
- [With two sessions on one change, a tick by a script that names nothing is logged only once one of them stops, and then maybe as the other one's. It isn't logged at all if a session logs an edit of the same file before that] → None of the 582 edits was such a case, and no time is lost or counted twice: a session's lines count its own time alone.
- [The first edit that a session makes in a change that another one works on is logged as the other one's, if the hook runs for that one between the edit and its own run. So is one that it makes there while another call takes it to another change] → Both work on that change. Once the session makes another edit there or names it, its turn counts from the start, so the total is right, and only the split between the tasks can shift. If it was the turn's only edit, the turn isn't logged.
- [Some edits aren't logged in a change that the session doesn't work on: by a command that builds the path from a variable, as in `changes/$c`, by one that leaves the change's folder after the edit, and by one that goes on in the background] → In the session's own change they are.
- [The hook runs after failed calls too] → Such a run takes about a tenth of a second, as after any other call.
- [An edit by hand, or a merge, in the change that a session works on is logged as that session's, as so far. So is one from just before the session came to that change, if a call that began before it ends after it] → The line's time is the session's own, so nobody's time goes astray.
- [A command that only reads a change by its path logs an edit there that another session made a moment ago, or the person since the session's last call] → For another session's edit, the command has to end between that edit and its own hook, which runs as soon as the edit is made. One by the person has to fall into a running turn, right before the call that reads it.
- [In an archive phase, a command that says `archive` and names no change also logs an archive that another session is just making, or that the person made since the session's last call] → The archive skill's own commands name the change.
- [What a merge brings without a commit, as on a conflict, is logged as the session's if the command that merges names it too] → Git can't tell it from an edit of that command. After a merge in a command of its own it isn't logged.
- [The first edit of a turn isn't logged if the hook runs for another session between the edit and its own run, and it didn't see the turn coming, as after `/reload-plugins`] → Only that one edit is lost, and none of the turn's time.
- [The hook sees the turn of a prompt that waited only after its first call. If that call archives the change that a waiting archive command names, the turn's prompt and archive phase go to the change that the session worked on before] → The archive skill asks for the change's status first, and the hook sees the turn then.
- [A prompt that is sent in the first 10 seconds of such a turn, before its first call, is taken for the one that started it] → As so far. The turn then counts from up to 10 seconds later on.
- [When a command edits another change, and the person has just edited the session's own by hand, the session stays on its own] → The hook can't tell whose that edit is. The next edit or command for the other change takes the session there.
- [What a session does after its turn's stop, for another plugin's hook or by an agent in the background, counts up to its last line there and no further] → As so far. No second stop is written, as the hook didn't see a turn start.
- [Where one command archives the session's change and commits it, what the session spent since its last line counts nowhere] → A line for it would change the committed log. What came before is in there, such as the archive phase.
- [A session that works on a change and explores another idea counts that on its change, up to where it makes the new one] → As so far. `/openspec-propose` takes the session off its change at once, and so does `/clear`.
- [Changes can show less time than they would have so far] → That is the point: the rest was never theirs.
- [Where one session still runs the old version, it goes on with a `current` of its own, and takes all that waits] → It ends when that session does, or runs `/reload-plugins`.
- [In this repository the hook is live while it is edited] → Each task makes its change to the hook in one edit, and the last one checks `errors.log`.

## Migration Plan

1. Merge, with a patch changeset. The next release brings it to the plugin.
2. The first run in a project finds a state without `changes`. It gives the old `current` to the session that logged last, by the newest cursor, and drops it. Any other session shows its change again. What waits in `pending.jsonl` goes to its own sessions from then on.
3. Logs already written stay as they are.

To roll back, revert the change. The version before passes over the new fields and starts without a current change, as in a new worktree.
