# Tasks

## 1. Change data and sample changes

- [x] 1.1 Create `src/changes.ts` with the `ArtifactStatus`, `Task`, `TaskGroup` and `Change` types from design decision 2. Verify that `npx -p typescript tsc -p .` exits 0.
- [x] 1.2 Rewrite `src/sample-changes.ts` as the four sample changes of design decision 5:
  - `add-data-worker`, mid-apply;
  - `add-openspec-panel`, complete, with its groups copied from the archived change's `tasks.md`, including the notes-only "Workflow follow-up" group;
  - `add-view-switcher`, planning only;
  - `update-readme`, specs skipped.

  Add `src/sample-changes.test.ts`, which checks that every sample's `completedTasks` and `totalTasks` equal the checked and total tasks in its `taskGroups`. Verify that `orca plugin test . --json` passes.
- [x] 1.3 Replace `ListRowTableRow` with `Change` in `src/list-row-table.tsx` (the Archive view), in `panelData` in `src/panel.tsx`, and in the gallery's Table and list-row samples. Read `completedTasks`, `totalTasks` and `Date.parse(lastModified)`, then delete `ListRowTableRow`. Update the fixtures in `src/panel.test.tsx` and `src/gallery.test.tsx`. Verify that `tsc` exits 0 and `orca plugin test . --json` passes.
- [x] 1.4 In `CLAUDE.md`, next to the note on `src/refresh.ts`, say that the data change fills `panelData` (`src/panel.tsx`) with `Change` values from `src/changes.ts`, which mirror `openspec list` and `openspec status` JSON. Verify that the note names both files.

## 2. Views and per-view empty states

- [x] 2.1 Check the views row already in `src/panel.tsx` against the `sidebar-panel` delta's Views, Selected view marking and Fixed views requirements. Add panel tests for any scenario not yet covered, including that the header and views row have no scrolling ancestor. Verify that `orca plugin test . --json` passes with no errors or warnings.
- [x] 2.2 Cover the modified Empty state requirement in the panel tests:
  - the first show with no active changes shows "Active changes will show up here.";
  - each view's description is correct;
  - the empty state is the same after a reload;
  - a view with content shows no empty state.

  Verify that `orca plugin test . --json` passes.

## 3. Expandable change list

- [x] 3.1 Move `src/link-list.tsx` to `src/change-list.tsx` as `changeList()`, which takes `Change` values (design decision 1). Keep the row's mark, name `Link`, count and details button, with the accessible names "Show details for <name>" and "Hide details for <name>". Update `src/panel.tsx` and the test ids. Add `src/change-list.test.tsx`, which mounts the panel with chosen `panelData` and covers the Change rows, Change done mark and Expanding a change scenarios, including a change with no tasks and two changes expanded at once. Verify that `orca plugin test . --json` passes.
- [x] 3.2 Replace the "Details will show up here." placeholder with the artifact strip of design decision 4: a wrapping row with the artifacts in their given order, the marks for done, ready, blocked and skipped, and muted labels for blocked and skipped. Add tests for the Artifact strip scenarios. Verify that `orca plugin test . --json` passes.
- [x] 3.3 Add the group and task rows under the strip (design decision 1):
  - a group row has an `xs` chevron `IconButton` labeled "Expand <title>" or "Collapse <title>", then the title and the count;
  - groups without tasks are hidden;
  - a task row is plain text with a mark, the task number and the first line of its text with backticks removed, cut to one line;
  - a change without task groups shows "No tasks yet.".

  Add tests for the Task groups, Task rows, Read-only checklist, Changes without tasks and Opening and closing groups scenarios. Include a check that task rows hold no controls. Verify that `orca plugin test . --json` passes.
- [x] 3.4 Add the open-group state of design decision 3: a `groupChoices` atom keyed by change and group title, with the current group derived on render. Add tests for the Current group open and Remembered group choices scenarios. Simulate a reload by setting `panelData` to the change with group 2 complete. Verify that `orca plugin test . --json` passes.
- [x] 3.5 Check the panel's render with the sample changes, both collapsed and expanded:
  - Run `orca plugin check . --json` in its default state, with every change collapsed. `check` can only seed keyed atoms and host storage, and the details state is unkeyed, so it cannot start expanded.
  - In `src/change-list.test.tsx`, expand all four sample changes in a test that asserts no errors and no warnings, which are the same refused layouts and dropped props.

  Verify that the check reports no issues or warnings and that the test passes.
- [x] 3.6 Key task rows by position (`<id>-task-<name>:<group n>:<task i>`) rather than by task number. A `tasks.md` that repeats a number would otherwise give two rows the same key, which Orca refuses ("duplicate key"), and the change's details would not render. Add a test with a repeated number. Verify that it shows every task with no errors and that `orca plugin test . --json` passes.

## 4. Integration check

- [x] 4.1 Run the full set of checks:
  - `npx -p typescript tsc -p .`
  - `orca plugin validate . --json`
  - `orca plugin test . --json`
  - `orca plugin check . --json`
  - `openspec validate add-change-list --strict`

  Verify that every command exits 0.
- [x] 4.2 Load the plugin with `orca plugin dev watch . --check --shot .orca/shots --json`. If it stops with `approval_required`, show the person what the approval would grant, and re-run with `--approve <fingerprint>` only after they agree. With the person, in light and dark themes, check:
  - Expanding `add-data-worker` opens only group 2.
  - Expanding `add-openspec-panel` shows every group collapsed and no "Workflow follow-up".
  - Expanding `add-view-switcher` shows "No tasks yet.".
  - At a narrow sidebar width, the artifact strip wraps and the view labels shorten.

  Verify that every scenario in both delta specs has either been observed or is covered by a passing test.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once the person has reviewed the panel.
- The data change replaces the sample changes with what the worker loads. Later changes remove the gallery and define what pressing a change's name does.
