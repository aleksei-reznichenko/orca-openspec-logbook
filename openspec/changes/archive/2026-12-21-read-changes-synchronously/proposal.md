# Proposal

## Why

After `skip-unchanged-reads`, a read that finds nothing new parses nothing, yet it still costs the worker about 18 ms of CPU every 5 seconds on the Archived tab. The archive's request accounts for 12 to 13 ms of that. Almost all of it is the reader's walk: for 21 archived changes, about 360 asynchronous file-system calls, each with its promise and its hop through Node's thread pool. Measured on Node on 2026-12-21, with this repo's 22 archived changes, a read with the reader's memory takes 3.0 ms by the clock but 11.1 ms of CPU.

That design's Open Questions left this open. In an experiment there, synchronous calls brought the archive's request down to 7.7 to 9.3 ms on Orca's runtime, and the read to 4.9 ms of CPU on Node. The same design also noted that each of the three parsed files has its state asked for twice: once in the walk, and once more before it is read.

## What Changes

- `src/openspec-reader/scan.ts` uses `lstatSync`, `readdirSync` and `readFileSync` in place of their promise forms. Its exported reads (`readChanges()`, `readArchive()`, `readTiming()`) return their results directly, and the worker and the tests stop awaiting them.
- A change's `tasks.md`, `.openspec.yaml` and `timing.jsonl` are read only when the walk of its folder listed them as regular files, without an `lstat` of their own. That is three calls fewer per change.
- The folders of one list are read one after another, not all at once.
- What the reader returns is the same. One edge changes: a folder named like one of the three files, say `tasks.md/`, now counts as absent. Before, reading it failed the whole read with `EISDIR`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The specs say what the panel shows and when it reads, not how the worker reads the files, so the change sets `skip_specs: true`. The `tasks.md/` folder edge isn't in any spec. It now behaves like any other path that is neither a file nor a link.

## Impact

- `src/openspec-reader/scan.ts`, `src/node.d.ts` (the synchronous calls of `node:fs`), `src/worker.ts`, and `src/openspec-reader/scan.test.ts` (its 64 `await`s on the reads).
- `CLAUDE.md`, where its Data note describes the reader's calls.
- No manifest change, no new capability to approve, no dependency.
- **Expected:** a read of this repo's archive with the reader's memory takes under 6 ms of CPU on Node, against 11.1 ms. The archive's request, whole or answered `unchanged`, takes under 9 ms of the worker's CPU on Orca's runtime, against 12 to 13 ms. The first and last tasks measure both the same way.
- **Trade-off:** while a read runs, about 8 ms, the worker answers no other request. Before, it could interleave them, but every request it gets is from this panel, and they arrive together on a heartbeat anyway.
- **Not covered:** trusting folder times to skip the walk, watching the files, and the worker's own `stat` calls (`isFolder()`, `readMode()`), one or two per request.
