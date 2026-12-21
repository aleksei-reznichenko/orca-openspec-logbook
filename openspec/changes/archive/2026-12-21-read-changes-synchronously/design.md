# Design

## Context

See `proposal.md` for the motivation. How `src/openspec-reader/scan.ts` reads today:

- **Calls:** everything goes through `node:fs/promises`: `lstat`, `readdir` with file types, and `readFile`.
- **Per change folder:** `readChange()` calls `listFiles()`, which walks the folder. It makes one `readdir` per folder and one `lstat` per file, for the newest time and to tell a file from anything else, and passes links over using the `readdir` entry's type. Then it calls `readOptional()` on `tasks.md`, `.openspec.yaml` and `timing.jsonl`: an `lstat` to pass a link over, then a `readFile`. A folder with no file gets one more `lstat`, of the folder itself.
- **Per list:** `readFolders()` starts every folder's read at once (`Promise.all`). `listFolders()` makes an `lstat` and a `readdir` per list folder, and `readArchive()` lists `changes` first to find `archive` in it.
- **Timing:** `readTiming()` lists the folders and reads one log through `readOptional()`.
- **Callers:** the worker (`src/worker.ts`) awaits the three reads, and so does `scan.test.ts`, 64 times.
- **Typings:** `src/node.d.ts` declares only `node:fs/promises`, as Orca's typings have no Node modules.
- **What it costs:** 22 archived changes on Node, 60 runs, medians, measured on 2026-12-21. With the reader's memory (the heartbeat's read): 11.1 ms of CPU, 3.0 ms by the clock. Without (a fresh read): 19.6 ms of CPU, 8.5 ms by the clock. On Orca's runtime, `skip-unchanged-reads` measured the archive's request at 12.2 to 12.8 ms of the worker's CPU when answered `unchanged`. A synchronous version measured 7.7 to 9.3 ms.

## Goals / Non-Goals

**Goals:**

- Less CPU per read of a list, by the numbers the proposal expects, with every existing assertion on what the reader returns unchanged.
- The same answers on Orca's runtime, but for `version`.

**Non-Goals:**

- Reading fewer files or folders: the walk still lists every folder and file, and the memory still compares the three texts.
- The worker's own `stat` calls, and the panel.

## Decisions

### Synchronous calls, and synchronous reads

`scan.ts` imports `lstatSync`, `readdirSync` and `readFileSync` from `node:fs`, which `src/node.d.ts` declares beside `node:fs/promises`. The tests keep `node:fs/promises` to build their folders. `readChanges()`, `readArchive()` and `readTiming()` return their results directly. The worker and `scan.test.ts` drop the `await`s, `readFolders()` becomes a loop in order, and `readTiming()`'s callers take a plain value.

- **Why:** each asynchronous call costs a promise, a task on Node's thread pool and a return to the event loop, and on Node they also run on other threads at once. That is why the clock reads 3.0 ms and the CPU 11.1 ms. A synchronous call is one call into the runtime on the worker's own thread.
- **Alternative: keep the exported reads `async`, with synchronous bodies.** The callers would stay as they are, but each read would be an `async` function that awaits nothing. The type would say "this takes time" of a read that blocks.
- **Alternative: a worker thread or a batch of calls.** Orca's plugin runtime offers neither, and it would cost more than it saves at this size.
- **What it gives up:** the worker answers nothing else during a read, about 8 ms at today's archive and about 40 ms at the 100 archived changes an answer holds. The panel's requests come together on a heartbeat anyway, and the worker serves only this panel.

### The three files are read only where the walk found them

`listFiles()` already lists the regular files of the folder, links passed over. `readChange()` reads `tasks.md`, `.openspec.yaml` and `timing.jsonl` only when they are in that list, at the folder's top level, with `readFileSync` alone. A file that went away since the walk reads as missing (`ENOENT`), as today. That drops three `lstat` calls per change: 66 of about 400 calls for this repo's archive. It also skips the read of a file that isn't there, which today is an `lstat` that throws `ENOENT`, error object and all.

- **Links:** the walk passes a link over by its `readdir` entry, so a link in place of one of the three files is never read, as the spec "Symbolic links" requires. A file swapped for a link between the walk and the read would be followed. Before, that window lay between `readOptional()`'s `lstat` and its `readFile`. Now it runs from the file's `lstat` in the walk to its read, through the rest of the walk, a few milliseconds. Corrected after the PR's review: this said the window was no wider. Only someone who can already write in the worktree as the person's account could make that swap, and closing the window (`openSync` with `O_NOFOLLOW`, `fstatSync`, `closeSync`) would cost more calls than this decision saves.
- **A folder named like one of the three:** today `readOptional()` sees no link and reads it, and the whole read fails with `EISDIR`. Now it isn't among the regular files and counts as missing, as a socket or other special file does. No spec covers it. A test pins the new behavior.
- **Alternative: open with `O_NOFOLLOW` to close the window.** That is three calls per file (`openSync`, `readFileSync` on the descriptor, `closeSync`) where this change makes one. The window it would close is the one the code has always had.
- `readTiming()` has no walk, so it keeps its own check: an `lstatSync`, then `readFileSync`. Since the PR's review, that check reads only a regular file. Before, it passed over links only, so a folder named `timing.jsonl` failed a change's Spent view with `EISDIR`, and a named pipe would have held up the worker, now that the read is synchronous.

### How the result is checked

- **The same results:** every test in `scan.test.ts` and `worker.test.ts` passes with its assertions as they are, only the `await`s gone. New tests cover a folder named `tasks.md/`, `.openspec.yaml/` or `timing.jsonl/`, which reads as missing.
- **On Orca's runtime:** before any code changes, the answers of `openspec.changes`, `openspec.archive` and `openspec.timing` are saved with `orca plugin dev request`. After the change they must be the same but for `version`.
- **The cost:** on Node, the medians of 60 reads of this repo's archive, by `process.cpuUsage()` and `performance.now()`, from a throwaway test file in `src/`, as Orca's test loader resolves only the plugin's own files. On Orca's runtime, the worker's CPU time (`ps -o cputime=`) before and after 100 `openspec.archive` requests, whole and answered `unchanged`, in one command that saves nothing in the plugin's folder: a save there reloads the plugin and starts a new worker. Both are measured before any code changes and after.

What task 3.2 found, on 2026-12-21 between 06:40 and 06:50 UTC, against task 1.1's baseline. Same Mac on battery in low power mode, Orca loading the plugin from this worktree, 23 archived changes:

| On Node, `readArchive()`, medians of 60 reads, two runs | Before | After |
|---|---|---|
| With the reader's memory (the heartbeat's read): CPU | 11.4 ms | 5.4 to 5.6 ms |
| The same, by the clock | 3.0 ms | 5.3 to 5.4 ms |
| Without it (a fresh read): CPU | 15.2 to 19.8 ms | 8.6 to 9.8 ms |
| The same, by the clock | 6.0 to 8.3 ms | 7.9 to 9.3 ms |

| On Orca's runtime, the worker's CPU per `openspec.archive` request, rounds of 100 | Before (2 rounds) | After (4 rounds) |
|---|---|---|
| The whole list (200 KB) | 18.1 to 19.3 ms | 6.4 to 6.6 ms |
| Answered `unchanged` | 13.0 to 13.2 ms | 6.9 to 7.5 ms |

- **Both targets are met:** under 6 ms of CPU on Node with the memory, and under 9 ms per archive request on Orca's runtime. On Orca the archive's request costs about half of what it did, or a third for a whole answer.
- **The clock on Node went up**, from 3.0 to 5.4 ms with the memory: the calls now run one after another on the worker's thread instead of at once on the pool's. What the worker spends in CPU is what this change set out to lower. A read now holds up the worker's other requests for about that long, as "Risks / Trade-offs" says.
- **Not explained:** after the change, an `unchanged` answer measured about 0.5 to 1 ms above a whole one, in all four rounds, where before it was 5 to 6 ms below. Both make the same read, and `unchanged` sends 80 bytes where the whole list sends 200 KB. The `unchanged` rounds always ran second, after 200 whole requests, so the order or the Mac's low power mode may account for it. It was not looked into further: both are under the target.
- **How:** `ps -o time=` of the `plugin-host-entry` process before and after each round, the same process throughout, in one command that saved nothing in the plugin's folder (the script `live.sh` in the session's scratchpad). The Node numbers came from a throwaway `src/zz-bench.test.ts`, removed in the same command.

## Risks / Trade-offs

- [Orca's runtime, Bun, behaves differently from Node for the synchronous calls, as it did for `mtime`] → The answers are compared on Orca's runtime before and after, `lastModified` included.
- [A long read holds up the worker's other requests] → About 8 ms now and 40 ms at 100 archived changes, against a heartbeat every 5 seconds and a 120-second request timeout.
- [The CPU gain on Orca's runtime is smaller than on Node] → The design measured 7.7 to 9.3 ms with synchronous calls and the old count of calls. If the new count gives no less, that is recorded here and the change still stands on the Node numbers and the simpler code. The last task adds the numbers either way.
