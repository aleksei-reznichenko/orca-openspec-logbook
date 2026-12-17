# Tasks

## 1. Worker entry

- [x] 1.1 Add `"main": "src/worker.ts"` and `"execution": "trusted-worker"` to `orca-plugin.json`, keeping `workspace:read`. Add `src/protocol.ts`, which declares the `openspec.changes` request with the answer types from design "The answer says what was found". Add a first `src/worker.ts` whose handler calls `workspace.readContext` and `workspace.list`, finds the focused worktree's row, logs the folder names in `<path>/openspec/changes` with `orca.log` (read with `node:fs/promises`), and answers `{ kind: 'changes', changes: [] }`. This proves that Orca's transpiled worker can import `node:` modules (design: "Risks / Trade-offs"). Verify:
  - `orca plugin validate .` exits 0.
  - `orca plugin dev watch .` stops with `approval_required`. Show the person what the approval grants, and re-run with `--approve <fingerprint>` only after they agree, changing nothing in between.
  - `orca plugin dev request . openspec.changes` answers, and `orca plugin logs` lists this worktree's change folders.
- [x] 1.2 In `CLAUDE.md`, replace the paragraph on the planned worker:
  - `src/worker.ts` answers `openspec.changes`;
  - `src/protocol.ts` types the request for both sides;
  - the plugin now runs at `trusted-worker`, which changes what the approval grants;
  - `orca plugin dev request . openspec.changes` calls the worker as the panel does.

  Verify that every command the new text gives runs as written.

## 2. Reading a worktree's changes

- [x] 2.1 In a new `src/scan.ts`, add `parseTasks(text)` (design: "Scanning copies the CLI's rules instead of running the CLI" and "Groups, task numbers and text come from `tasks.md`"):
  - the task-line and text-break patterns copied from OpenSpec CLI 2.4.1's `dist/utils/task-progress.js`, with a comment naming the version and file;
  - groups from `## ` headings, with tasks before the first heading in a leading "Tasks" group;
  - task numbers and continuation lines joined with line breaks;
  - the counts and `status`.

  In a new `src/scan.test.ts`, test:
  - the CLI's cases: `[x]`, `[X]`, `[ ]`, `[~]`, `[]`, `[ x ]`, a nested `  - [ ] 1.1.1`, `1. [ ]` and `+ [ ]` count, while `- [A](https://example.com)` doesn't;
  - CRLF line endings;
  - a notes-only group, `#` and `###` headings, and tasks before the first heading;
  - where continuation lines stop;
  - numbers with and without a trailing dot, and tasks without a number.

  Verify with `orca plugin test .`. Then check parity once by hand: run `parseTasks` over each `tasks.md` under `openspec/changes/archive/`, and compare its counts with `openspec list --archived --json`.
- [x] 2.2 Add `artifactStates` and the line-by-line `.openspec.yaml` reading to `src/scan.ts` (design: "Artifact states for spec-driven only, from `.openspec.yaml` read by line"). Test, with the `panel-data` scenarios "Artifacts still to write" and "Specs skipped":
  - each artifact done or not;
  - a ready specs entry, and a blocked tasks entry;
  - `skip_specs: true` with no spec files (specs `skipped`, tasks `ready`), and with spec files (specs `done`);
  - a missing `.openspec.yaml`;
  - a schema other than spec-driven giving no artifacts.

  Verify with `orca plugin test .`.
- [x] 2.3 Add `readChanges(changesDir)` to `src/scan.ts`. It gives one `Change` per folder except `archive`, takes `lastModified` from the newest file at any depth (or the folder's own when it holds none), and lists the changes newest first, then by name. A missing folder gives `[]`, and a file gone mid-read (`ENOENT`) counts as absent. Test on temporary folders (`fs.mkdtemp`, with times set by `fs.utimes`):
  - `archive` and plain files are left out;
  - a nested file's time counts;
  - the order, ties included;
  - a missing `changes/`.

  In `src/changes.ts`, say that the fields now come from the worker's read, matching the CLI's JSON. Verify with `orca plugin test .`.

## 3. The worker's answer

- [x] 3.1 Finish the `openspec.changes` handler in `src/worker.ts` (design: "The worker finds the focused worktree itself" and "The answer says what was found"). It answers:
  - `no-worktree` with no context, no `workspaceId`, or no matching row (logged);
  - `remote` for a `hostId` other than `null` or `local`;
  - `no-openspec` when `<path>/openspec` is missing;
  - otherwise `changes` from `readChanges`, throwing any other error with its message.

  In a new `src/worker.test.ts`, run it with `mountWorker` over `mockHost({ results: { 'workspace.readContext': …, 'workspace.list': … } })`, covering each answer and a folder the worker can't read (the request rejects with the error's message). Verify:
  - `orca plugin test .` passes;
  - `orca plugin dev request . openspec.changes` answers with this worktree's `show-actual-changes`, with the counts `openspec list --json` reports.

## 4. Changes without artifacts

- [x] 4.1 Leave the artifact strip out for a change whose `artifacts` is empty (design: "No artifact strip for a change without artifacts"):
  - `changeDetails` in `src/change-list.tsx` skips it and spaces the progress row as without the strip;
  - `changePageArtifacts` draws nothing;
  - `src/panel.tsx` leaves it out of the page's rows.

  Test the `change-list` scenarios of "Changes without artifacts":
  - in `src/change-list.test.tsx`, the list's details start with the progress row, or show only "No tasks yet.";
  - in `src/change-page.test.tsx`, the page has no strip row under the title row.

  Verify with `orca plugin test .`.

## 5. The data switch

- [x] 5.1 In `src/panel.tsx`, add the `dataSource` atom (`persist: 'plugin'`) and the data switch, keyed `data-switch`, between `gallery-switch` and `refresh-slot` (design: "The panel keeps `panelData` and adds the worktree's answer beside it" and "Header, title row and the open page"). A press:
  - switches the data;
  - clears `openChange`;
  - writes `sampleChanges` into `panelData.changes` when it switches to the sample changes.

  In `src/panel.test.tsx`, answer `openspec.changes` through `mockHost({ requests })` and test:
  - the header's button order;
  - each mode's label, tooltip and variant;
  - that a press switches back and forth;
  - that a panel mounted with `persisted: { plugin: { dataSource: 'worktree' } }` opens on the worktree's changes;
  - that a press on a change's page closes the page.

  Verify with `orca plugin test .`.
- [x] 5.2 Mark the sample changes: "Sample" in the header's section label, and a title row reading "Sample changes" with `changesToggle` at its end in the Changes view. Worktree mode keeps "Worktree" and the worktree's name. Test the `panel-data` scenarios of "Marking the sample changes", with and without a focused worktree, and that the views row comes right under the title row ("Views": "Under a title row"). Move the test "names the focused worktree on the main layout…" into worktree mode. Verify with `orca plugin test .`.

## 6. Reading in the panel

- [x] 6.1 Add `worktreeData` and the numbered `readWorktree()` (design: "One read function, numbered, the newest wins"). It runs at once on a press toward the worktree's changes, and in `setup` when `dataSource` is already `worktree`. Show:
  - a `Spinner` labeled "Reading changes" until the first answer;
  - the answer's changes in `panelData.changes`;
  - each kind's empty-state description, per the `sidebar-panel` "Empty state" scenarios.

  Refresh in worktree mode reads through `refresh()`; in sample mode it resolves at once. Test with a deferred mock answer:
  - the spinner, with no empty state meanwhile;
  - each kind;
  - Refresh's busy indicator and its request;
  - that Refresh in sample mode makes no request (`host.callsOf('plugin.request')`).

  Verify with `orca plugin test .`.
- [x] 6.2 Show read failures: a warning `Callout` titled "Couldn't read changes", holding the error message, above the last changes. It stays until a read works, and shows alone when the first read fails. Test with a mock answer that throws `hostError('action_failed', …)`, covering the "Read failures" scenarios. Verify with `orca plugin test .`.
- [x] 6.3 Follow the focused worktree: compare `workspaceId`, branch and name, and ignore events where only the terminals changed. In worktree mode a change of worktree closes the page, clears `worktreeData` and reads at once; an older answer that lands later is dropped. Sample mode ignores it. Test with `view.emit('workspace.changed', …)` and deferred answers, covering the "Following the focused worktree" scenarios. Verify with `orca plugin test .`.
- [x] 6.4 Add the one-second heartbeat in `setup`, cleared through `ctx.subscriptions` (design: "A one-second heartbeat drives polling and visibility"). It polls after five heartbeats since the last read finished, and on the first heartbeat after the panel was hidden. It never polls while a read runs, while the panel is hidden or in sample mode. It shows no busy indicator. Count heartbeats rather than reading the clock, so tests only mock `setInterval` (`mock.timers` from `node:test`). Test the "Keeping the worktree's changes current" scenarios, using `view.setVisible`, and that unmounting stops the heartbeat. Verify with `orca plugin test .`.
- [x] 6.5 In `CLAUDE.md`, rewrite the paragraphs on `src/refresh.ts`, `loadNothing` and `panelData` to cover the data switch, `dataSource`, reads and polling. In `README.md`, say that the panel reads the focused worktree's `openspec` folder and that Orca asks for approval of a worker. Verify by checking each statement against `src/panel.tsx` and `orca-plugin.json`.

## 7. Integration checks

- [x] 7.1 Run `npx -p typescript tsc -p .` with no errors, and `orca plugin check .` with no thrown errors, refused layouts or dropped props. Load the plugin with `orca plugin dev watch . --check --shot .orca/shots`. If Orca asks for approval again, show the person what it grants and wait for their yes. Then, with the person in Orca:
  - switch this worktree to its changes and confirm that `show-actual-changes` shows with the counts `openspec list --json` reports;
  - check a task in its `tasks.md` and see the row update within about 5 seconds;
  - focus the `main` worktree and see its empty state;
  - hide and show the panel;
  - restart Orca and see the panel open on the worktree's changes;
  - look at the shots in both modes.

## Workflow follow-up

- Archive this change with the `openspec-archive-change` skill before the worktree overview follow-up, which builds on this change's `sidebar-panel` and `change-list` versions.
- That follow-up no longer needs to cover the plugin's access: "Requested access" here does.
