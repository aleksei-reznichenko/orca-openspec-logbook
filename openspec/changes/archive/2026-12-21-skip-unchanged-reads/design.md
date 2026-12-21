# Design

## Context

See `proposal.md` for the motivation. How a read runs today, every 5 seconds while the panel is visible:

- The heartbeat (`src/app/setup.ts`) calls `readWorktree()` and, on the Archived tab, `readArchived()` (`src/entities/change/data.ts`). Each asks the worker, which finds the focused worktree's folder and reads it with `readChanges()` or `readArchive()` (`src/openspec-reader/scan.ts`).
- For each change, `readChange()` walks its folder (`listFiles()`), reads `tasks.md`, `.openspec.yaml` and `timing.jsonl`, and parses them. The log is parsed five times: `busyTime()`, `logCost()`, `taskTimes()`, `taskCosts()` and `archiveTime()` each call `readTimingLog()` on its text.
- The answer holds every change in full. The panel puts it into `panelData` and `worktreeData` (or `archiveData`) as new objects.
- Orca's `set()` skips only a value that is `Object.is` the old one, and a change to an atom the last draw read draws the whole panel again and posts the whole tree: in a microtask when the last draw is over 16 ms old, else once the 16 ms are over (`invalidate()` in Orca's `orca-runtime.mjs`). So one read draws the Archived tab three times: for `reading: true`, which `readWorktree()` sets as it starts, for the active changes' answer, and for the archive's. The Active tab draws twice.
- Only the heartbeat reads `reading` and `finished`, the two fields of `worktreeData` that change with every read. Drawing reads its `answer` and `error`, through `activeListState()` and `archiveListState()`.

What it costs, measured on 2026-12-20:

| Live, Orca 1.4.316, Archived tab, 21 archived changes, nothing changing | CPU per read |
|---|---|
| The worker (`openspec.archive` 25 ms, `openspec.changes` with no active change 1 ms, `openspec.mode` 0.5 ms) | 22 to 25 ms |
| The panel's own renderer process | about 30 ms |
| The same two with the sample changes showing, where only `openspec.mode` is asked and nothing is set | 0.8 ms and 2.5 ms |

| On Node 26, median of 60 runs | 21 archived (this repo) | 100 archived (this repo's, repeated) |
|---|---|---|
| `readArchive()` today | 10.5 ms | 46 ms |
| Of that, the five summaries of each log | 6.8 ms | 31 ms |
| One parse of each log | 1.3 ms | 5.9 ms |
| The walk and the three reads of each change, nothing parsed | 2.9 ms | 8.9 ms |
| The walk alone | 1.8 ms | 8.4 ms |
| The answer as JSON | 130 KB | 619 KB |
| The drawn tree | 31 KB | 126 KB |

The live numbers are differences of `ps -o cputime= -p <pid>`: for the worker (`orca-runtime --orca-internal-child plugin-host-entry`) and for Orca's second `Orca Helper (Renderer)` process, which is the panel's frame, as it starts again with the worker on every reload. The per-request numbers come from 80 to 150 runs of `orca plugin dev request . <name>`. What Orca's own window spends applying each posted tree wasn't measured.

What shapes the approach:

- Orca stops a worker that has had no request for 5 minutes, and starts a new one on every reload, so what a worker remembers is short-lived and is never the only copy of anything.
- Orca unloads a hidden panel, so the panel holds no list when it shows again. The worker may still be running then.
- The tests run on Node and the worker on Orca's own runtime, where a file's modified time is cut to the millisecond, not rounded. A check that reads file times can pass in one and fail in the other.
- The tests' mock workers answer with lists written by hand, 25 of them.

## Goals / Non-Goals

**Goals:**

- A read that finds nothing new parses nothing, sends a few bytes and draws nothing.
- The first read after the panel shows, or of a worktree focused before, parses only what changed since the worker last read it.
- The panel shows exactly what it shows today, at the same moments. The existing tests pass with their assertions as they are, but for the worker's tests that compare a whole answer, which gains a field.

**Non-Goals:**

- Reading less often, or only when a file changes.
- Skipping the walk of the folders, or the reads of the three files.
- Sending only the changes that differ.
- Keeping the lists across panel runs.

## Decisions

### A log's summaries take its parsed events

`busyTime()`, `logCost()`, `taskTimes()`, `taskCosts()` and `archiveTime()` take the events `readTimingLog()` gives, as `workingTimes()`, `itemEnds()` and `timingBreakdown()` already do. `readChange()` parses the log once and passes the events to all five. Their tests wrap their logs in `readTimingLog()`.

This alone takes a read of the archive from 10.5 ms to under 5 ms on Node, and it is what every first read gains.

Alternatives considered:
- **One new function that returns all five results:** the text-taking five would stay for their tests alone.
- **Remembering only (see the next decision):** the first read, after a reload or 5 idle minutes, would still parse each log five times.

### The worker remembers each change by what it read, not by when it was written

The worker keeps, for each change folder, the texts of the three files `readChange()` parses, the sorted list of the folder's files, its last-modified time, and the `Change` made from them. On the next read of that folder, `readChange()` walks and reads as it does today. When all of those are the same, it returns the remembered `Change`, the same object, and parses nothing.

- The reader takes the memory as an argument: `readChanges(changesDir, memory)` and `readArchive(changesDir, memory)`. Without one it reads as it does today, so its tests stay as they are.
- A memory serves one list: a `changes` folder's active changes, or its archived ones. Each read of a list builds that list's next memory from the last, so a change that is no longer read, one that went away or fell out of the archive's newest 100, is forgotten.
- The worker owns the memories, two for each `changes` folder, and keeps those of the four worktrees read last.
- `readArchive()` also remembers what each change weighs toward the answer's limit, beside the change, as `weigh()` walks the whole change.
- The file list is sorted before it is compared, as nothing promises the order `readdir` gives.

Comparing the texts costs almost the same as trusting the files' sizes and times, 8.9 ms against 8.4 ms at 100 archived changes, because the walk is most of both. It can't be wrong: the same texts parse to the same change.

Alternatives considered:
- **Trusting each file's size and modified time, and reading nothing that kept both:** a tick turns `- [ ]` into `- [x]`, so `tasks.md` keeps its size and the time alone tells. A file system that keeps whole seconds, or a tool that restores times, would hide a tick until the next write. File times are also where Orca's runtime and Node differ.
- **Hashing the texts:** comparing two equal strings is as fast, and the plugin has no package to hash with.
- **Remembering in the panel:** the panel is unloaded each time it hides, and the parse it would save is the worker's.

### A version names a list, and a request that holds it is answered "unchanged"

The worker keeps the list it last answered for each worktree, active and archived apart, with a version. A read that gives the same `Change` objects in the same order, and for the archive the same `older`, keeps that version. Any other list gets a new one: the worker run's random id and a counter shared by every list, so no two lists, worktrees or worker runs share a version.

The protocol (`src/shared/openspec/protocol.ts`):

- `openspec.changes` and `openspec.archive` take an optional input, `{ have?: string; fresh?: true }`.
- Their `changes` answers carry `version`.
- Both may answer `{ kind: 'unchanged' }`, and do only when `have` is the version of the list the worker would send.
- `version` is optional in the type, and an answer without one always lands. That keeps the tests' hand-written answers valid, and a panel working while a reload brings an older worker.

`no-worktree`, `no-openspec` and `remote` carry no version. The panel treats one as nothing new when it holds an answer of the same kind.

Alternatives considered:
- **Comparing in the panel:** the whole list would still cross Orca's main process and be weighed there on every read, 130 KB now and 619 KB at 100 changes.
- **A version made from the answer's text:** serializing takes 0.5 to 2 ms a read, where comparing the objects is free, since an unchanged change is the same object.
- **Sending only the changes that differ:** a second protocol and a merge in the panel, to save one answer of at most 130 KB when a task is ticked.

### The panel sets nothing when a read learns nothing

- `reading` and `finished` leave `worktreeData` and become plain variables, as `archiveReading` already is. The heartbeat reads them through a function. `dropReads()`, which `setup` calls first, clears `reading`: in the tests the module is loaded once, so a plain variable outlives a panel run where an atom starts over.
- `readWorktree()` and `readArchived()` send the version of the answer they hold as `have`, when they hold one.
- On `unchanged`, or an answer of the kind already held that isn't `changes`, the panel leaves `panelData` and the answer as they are. It clears the error if one shows.
- It still forgets the choices about changes the list it holds doesn't have (`forgetGone()`). Such a read is a read that worked, and "Forgetting the choices about changes gone" in `change-list` counts every one: a change whose page was open when it went away is forgotten by the first read after its page closes.
- A failed read with the message that already shows sets nothing.

With that, a read that learns nothing sets no atom the drawing reads. `learnMode()` sets `devTools` to the boolean it has, which Orca skips, and `refreshTimes()` sets only when a Spent view needs a read.

Alternative considered: **an atom of its own for `reading` and `finished`.** Nothing draws them, so nothing needs to be told when they change.

### Refresh reads past the memory

The Refresh button's read sends `fresh: true` and no `have`. The worker first forgets what it remembers of the list asked for, so it parses every file of it again and answers in full with a new version. Every other read uses the memory: the heartbeat's, the first one after the panel shows, a tab's press, a focus change, a data switch.

Each list is forgotten alone. On the Archived tab Refresh asks for both lists at once, and a request that forgot the whole worktree would throw away what the other one is reading, which the next read would then parse a second time. Found while applying task 2.2: the first draft of this decision forgot the whole worktree.

The memory can't go stale by design, as it compares what it reads. Refresh is the person's way out if it is ever wrong, and it costs one read as today's.

### The day's change draws the panel again

`changeTimeText()` works out a rough span such as "~3d" from the clock as the panel draws, and `src/entities/change/labels.ts` leaves out the current year the same way. Today the draw every 5 seconds keeps both right past midnight. An atom holds the local day: `setup` sets it, the heartbeat sets it again when the day differs, and `Panel()` reads it, so the panel draws once when the day changes.

A search of the drawing code for the clock found these two and nothing else outside the gallery.

Found by a review after the change was archived: the drawing reads the time zone too. An archived change's day and time, and the day a change with every task checked ends on, are local times, so a change of zone that keeps the date drew nothing until something else drew the panel, where before this change the next read drew it within 5 seconds. The atom holds the zone's name beside the day, and the heartbeat sets it when either differs. The name, not the offset: two zones with the same offset today may have had different ones on the days the panel draws.

### How the result is checked

- **No draw:** a test mounts the panel module with its default export wrapped to count its calls, and counts none over reads that are answered `unchanged`. The harness draws only on a change, as Orca does, though it batches the draws of one read into one.
- **On Orca's runtime:** before any code changes, the answers of `openspec.changes` and `openspec.archive` are saved with `orca plugin dev request`. After the worker's tasks they must be the same but for `version`, and a request with that version as `have` must answer `unchanged`.
- **The cost:** the last task measures the worker and the panel's process as "Context" describes, against the proposal's expected numbers, and adds what it finds to this file.

What task 4.3 found, around midnight after 2026-12-20, on the same Mac (on battery, in low power mode), with Orca 1.4.316 in front and the panel on the Archived tab of this worktree: 21 archived changes, one active, nothing changing.

| CPU per read | Before ("Context") | With this change |
|---|---|---|
| The worker | 22 to 25 ms | about 18 ms (20 rounds of the heartbeat: 13 to 25 ms, median 17.7) |
| The panel's own renderer process | about 30 ms | 2.4 ms (the 13 rounds in which nothing drew: 2.0 to 3.2 ms) |

| The worker's CPU per request, 80 runs each | Before, timed again that night | With this change |
|---|---|---|
| `openspec.archive`, the whole list (133 KB) | 25.0 ms | 12.9 to 16.7 ms |
| `openspec.archive`, answered `unchanged` (20 bytes) | | 12.2 to 12.8 ms |
| `openspec.changes`, one active change (7 KB, or `unchanged`) | 2.1 to 2.2 ms | 1.6 to 2.0 ms |
| `openspec.mode` | 0.5 ms | 0.5 ms |

- **How:** the CPU time of the two processes, read twice a second from `proc_pid_rusage`, which counts in nanoseconds where `ps` shows hundredths of a second. A read shows as a step in the worker's time, so the reads are counted, not assumed: a panel behind another app reads nothing, and would otherwise look cheap. The 20 rounds are 100 seconds without a gap.
- **The panel's process is where the proposal expected it**, under 8 ms: no read drew. The other 7 rounds held draws, about 20 ms each: presses in the panel while it was measured, and the day's change at 00:00, which fell inside the measurement.
- **The worker isn't**: under 10 ms was expected. About 15 of its 18 ms are the three requests, and 12 to 13 of those the archive's. None of that is parsing any more, and little of it is sending: `unchanged` costs 12.2 to 12.8 ms where the whole list costs 12.9 to 16.7. It is the walk and the reads this design keeps: for 21 changes, 94 folders listed, 214 files' states and 55 texts read (289 KB), about 360 file-system calls.
- **Why the expectation was off:** the Node numbers in "Context" are clock times, and these calls run on other threads at once. The same read on Node, with its memory and nothing parsed, takes 2.4 ms by the clock and 9 to 10 ms of CPU (`process.cpuUsage()`): about what it takes on Orca's runtime.
- **What would lower it**, tried and put back: with the synchronous calls (`lstatSync`, `readdirSync`, `readFileSync`) the archive's request took 7.7 to 9.3 ms on Orca's runtime, and the read 4.9 ms of CPU on Node. Fewer calls would lower it more: each of the three files is asked for its state twice, once in the walk and once before it is read.

## Risks / Trade-offs

- [The memory returns a wrong change] → it returns one only when everything the parse reads is the same. Refresh reads past it, and it goes with the worker: after 5 idle minutes and on every reload.
- [The walk and the reads still run every 5 seconds] → 2.9 ms on Node for this repo's archive and 8.9 ms for 100 changes, against 10.5 and 46 ms today. Those are clock times: in CPU time the walk and the reads of this repo's archive take 12 ms a read on Orca's runtime, most of what the worker still spends (see "How the result is checked"). Removing them means trusting file times or watching the files, which this change leaves out.
- [The memory's size] → the three texts and the change, for each change: about 0.3 MB for this repo's archive and 1.3 MB at 100 archived changes, for each of the four worktrees kept.
- [A new version for a list that reads the same] → when a file changes without changing the change made from it, or two reads of one list overlap and both parse a changed file. The panel gets one full answer and draws once.
- [`unchanged` for a list the panel doesn't hold] → the worker answers it only to the version it gave, and the panel drops what it holds, with its version, on a focus change and a data switch. A `have` that reaches the worker after the focus moved matches no list of the new worktree.
- [Something else relied on the draw every 5 seconds] → the day's change is the only reader of the clock found. The Spent views noted by the last draw (`noteSpentView()`) stay as that draw left them, which is what shows.
- [Reads that overlap] → as today, each stands alone and only the newest answer lands. Each builds the next memory from the one it started with, and the last to finish is kept. An entry is never wrong, only sometimes parsed twice.
- [The tests can't see Orca's main process or its window] → the live checks measure the worker and the panel's process only. Both of the others do less than today: a smaller answer and no tree.

## Open Questions

- Whether the archive's walk should later trust the folders' times, to drop the 8.9 ms a read of 100 archived changes still takes. It can wait for a measurement on a worktree with such an archive.
- Whether the reader should make its file calls synchronous and fewer, now that the walk is most of a read's cost in the worker: 12 ms of CPU for 21 archived changes, 7.7 to 9.3 ms with the synchronous calls. The worker would then do nothing else for those milliseconds, which the parse took before this change too.
