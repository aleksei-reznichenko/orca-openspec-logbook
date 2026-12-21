# Design

## Context

See `proposal.md` for the motivation. Today's code:

- **Worker:** `findOpenspec()` in `src/worker.ts` calls `workspace.readContext` as each request arrives. It then finds that workspace's row in `workspace.list` and reads its folder. The answers say what was found (`changes`, `no-worktree`, `no-openspec`, `remote`, `unchanged`, `timing`, `no-log`), never for which workspace.
- **Panel:** `setup()` in `src/app/setup.ts` follows `workspace.changed`. On each new worktree it sets `focusedWorktree` (`{ id?, branch }`, or `null` for none; `undefined` until the first context) and calls `forgetWorktree()`, which drops the reads still running by bumping their numbers. Then it reads again.
- **Landing:** `readWorktree()` and `readArchived()` in `src/entities/change/data.ts` land an answer while its number is the newest. A `changes` answer, and an `unchanged` one, run `forgetGone()`. That forgets, in the scope of `focusedWorktree` (`shownScope`), every remembered choice about a change the list lacks. A `changes` answer then sets `panelData`.
- **Timing:** `readChangeTime()` lands a change's time in `timingData` under its key. `forgetWorktree()` empties it on the focus event.
- **Orca:** it posts `workspace.changed` to the panel from a 150 ms debounce in its main process. In that window the worker already answers for the new worktree, and the panel's read numbers can't tell.
- **Tests:** in `orca/testing`, the panel's tests answer with lists written by hand, none naming a workspace. The worker's tests compare whole answers in 9 places.

## Goals / Non-Goals

**Goals:**

- An answer for a workspace other than the one the panel follows sets nothing and forgets nothing (spec: "Answers for another worktree").
- The heartbeat keeps its rhythm through a dropped answer, and the focus event's own read works as before.
- No existing panel test changes. The worker's tests that compare whole answers gain the new field.

**Non-Goals:**

- Answers that arrive before Orca's first context, while the panel knows no worktree. Nothing is remembered without a scope (`writeScope()` returns early), so no choice is lost. The worst case is a wrong list for up to 5 seconds, once, as the panel opens.
- Following the focus faster than Orca's event, for instance by having the worker push it.
- Making the reader's file calls synchronous: a change of its own (see the proposal's "Not covered").

## Decisions

### The worker names the workspace it read

Each answer to `openspec.changes`, `openspec.archive` and `openspec.timing` gains `workspaceId: string | null`: the id `workspace.readContext` gave, or `null` when it gave no context or a context without an id. `findOpenspec()` returns the id with what it found, and each handler spreads it into its answer, `unchanged` included. A `no-worktree` answer for a workspace that `workspace.list` lacks carries that workspace's id.

The protocol types it as optional (`workspaceId?: string | null`). An answer without it names no workspace, as an answer without `version` names no list, so the tests' hand-written answers stay valid.

- **Alternative: the panel sends the id it expects (`ListInput.workspaceId`), and the worker answers a new kind for a mismatch.** That adds an answer kind for the panel to handle on three requests and an input to `openspec.timing`. It also spreads the panel's notion of "followed" into the worker. Naming the id keeps the worker a reader that reports what it read, and puts the check next to `forgetGone()`, where the harm is.
- **Alternative: the panel checks only `changes` answers**, the only ones that forget choices. But an answer of another kind still shows the other worktree's state for a moment, and `unchanged` would need a separate argument for why it is safe. One rule for every answer is simpler to state and test.

### The panel drops an answer for another workspace

A function in `data.ts`, `isForAnotherWorktree(answer)`, says whether an answer names a workspace the panel doesn't follow. It is false when:

- the answer has no `workspaceId` field;
- `focusedWorktree` is `undefined`, as no context has come yet;
- `focusedWorktree` has no `id`: the panel then can't compare, and keeping the answer is what happens today.

Otherwise it is true when the ids differ, including `null` against an id. A `focusedWorktree` of `null` against an answer that names an id is a mismatch too.

`readWorktree()` and `readArchived()` call it right after the read-number check. For a dropped answer they count the read as finished (`finishWorktreeRead()`, or `archiveReading = false`) and return before `forgetGone()` and any `set()`. A warning that shows stays, since the read learned nothing about this worktree. `readChangeTime()` drops such an answer too. It keeps the entry's `answer` and `error`, sets `reading: false`, and sets `readAt: null`, so `refreshTimes()` reads it again on the next heartbeat if the focus event never empties `timingData`.

- **Why "can't tell" keeps the answer:** if Orca ever gave the panel and the worker different ids for one workspace, dropping on doubt would leave the panel reading forever with nothing to show. Keeping the answer then is exactly today's behavior.
- **Why the read counts as finished:** the heartbeat starts no read while one runs. A dropped read left "running" would stall it. Counted as finished, the next heartbeat read comes 5 beats later, and the focus event, normally within 150 ms, reads at once anyway.

### How it is checked

- **Panel tests in `orca/testing`.** The mock worker answers with `workspaceId` set to the id of `workspace('main')` while the panel still follows "show-actual-changes", which is the race. The tests cover the active list (a collapsed group still collapsed after going back), the archive, `no-worktree` with `null`, and a change's time. Answers that name the followed workspace, or none, still land.
- **The bug first.** The first panel test is written before the fix and must fail on today's code, where the collapsed group comes back open. That shows it reproduces the bug the review found.
- **Worker tests.** Each kind of answer names the id, or `null`.
- **On Orca's runtime.** `orca plugin dev request . openspec.changes --json` shows the focused worktree's id, and `openspec.archive` and `openspec.timing` do the same.

## Risks / Trade-offs

- [Orca gives the panel's context and the worker's `workspace.readContext` different ids for one workspace] → Every answer would then be dropped, and the list would never land. Both come from Orca's one context store (`workspaceId` in both), and the tests use one id for both. The live check compares the id the worker reports with the one in the panel's context. If they differ, the change stops there.
- [A dropped read leaves the old list showing for up to 150 ms longer] → That is the list of the worktree the panel still names in its title. Today it shows the other worktree's list under that title.
- [The panel follows a stale focus because Orca's event never arrives] → Every heartbeat read is dropped until it does. Today those reads would land the other worktree's list under the stale scope, and forget its choices.
- [Answers grow by an id] → About 40 bytes on each answer, `unchanged` included.

## Migration Plan

None. A worker and a panel of different versions don't run together: Orca reloads both on every load. An answer without `workspaceId` still lands.
